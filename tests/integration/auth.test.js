/**
 * ╔ PINGUIN NEXT — AUTH INTEGRATION TESTS
 * ╠ ПРИЗНАЧЕННЯ: Перевіряє фактичні server handlers і сумісність Users.
 * ║ ЗАЛЕЖНОСТІ: Node test, bcrypt, JWT, mocked Google transport.
 * ║ ПУБЛІЧНИЙ API: npm test.
 * ║ ПРИНЦИП: Тестові акаунти, жодних реальних секретів.
 * ╚
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { createActivityAudit } from '../../server/integrations/activity-audit.js';
import { parseAccounts, createAccounts, nextAccountId } from '../../server/auth/accounts.js';
import { createSession } from '../../server/auth/session.js';
import { createAuthHandler } from '../../server/auth/handler.js';
import { createHostedSheetsHandler } from '../../server/integrations/hosted-sheets.js';
import { isWorkPreview } from '../../server/integrations/release-mode.js';
import { publicSheetBooks } from '../../src/core/sheet-access.js';
import { E_ADDITIVE_COLUMNS } from '../../src/core/e-additives.js';

const environment={JWT_SECRET:'test-only-secret-no-production',SPREADSHEET_ID_USERS:'test-users',SPREADSHEET_ID_TRANSLATIONS:'test-translations'};
const header=['id','username','password_hash','role','created_at','last_login','display_name','avatar ','menu','pasword','status','auth_version'];
const hash=await bcrypt.hash('test-password',4);
const row=['1','test-user',hash,'editor','','','Test User','penguin',false,'','active',2];
function response(){
  return {statusCode:0,headers:{},setHeader(key,value){this.headers[key]=value;},end(body){this.body=JSON.parse(body);}};
}
const headers={host:'test.example',origin:'https://test.example','content-type':'application/json','sec-fetch-site':'same-origin'};
const req=(action,body={},cookies='')=>({method:'POST',headers:{...headers,cookie:cookies},body:{action,...body}});
function cookieHeader(res){return [res.headers['Set-Cookie']].flat().map(x=>x.split(';')[0]).join('; ');}
test('Users schema handles current legacy header, reordered columns, disabled and auth versions',()=>{
  assert.equal(parseAccounts([header.slice(0,10),row.slice(0,10)])[0].authVersion,1);
  const order=[11,3,10,1,0,7,8,5,9,2,4,6];
  const reordered=parseAccounts([order.map(i=>header[i]),order.map(i=>row[i])]);
  assert.equal(reordered[0].authVersion,2);
  assert.equal(reordered[0].passwordHash,hash);
  assert.equal(reordered[0].role,'editor');
  assert.throws(()=>parseAccounts([header,[...row,'unnamed private value']]),/unnamed/);
  assert.equal(parseAccounts([header,row,[...Array(12).fill(''),'standalone note']]).length,1);
  assert.throws(()=>parseAccounts([header.filter(x=>x!=='password_hash'),row]),/Missing/);
  assert.throws(()=>parseAccounts([header,row,row]),/identity/);
  // Reproduce the live legacy shape: ID-only placeholder and standalone notes.
  const legacyHeader=header.slice(0,10);
  const legacyRow=row.slice(0,10);
  const placeholder=['4'];
  const note=[...Array(14).fill(''),'note'];
  assert.equal(parseAccounts([legacyHeader,legacyRow,placeholder,[],note,note]).length,1);
  assert.throws(()=>parseAccounts([legacyHeader,legacyRow,['4','','','editor']]),/identity/);
});
test('real login handler uses private Users, validates bcrypt and denies revoked/disabled session',async()=>{
  let current=[...row],calls=0,loginWrites=0,failLoginWrite=false;
  const events=[];
  const accounts=createAccounts({environment,getAccessToken:async()=> 'test-google-token',getWriteToken:async()=> 'test-write-token',
    activity:createActivityAudit({append:async event=>events.push(event)}),fetcher:async(url,opts)=>{
    calls++;
    if(url.includes('?fields=')){
      assert.equal(opts.headers.Authorization,'Bearer test-write-token');
      return Response.json({sheets:[{properties:{sheetId:0,title:'Users'}}]});
    }
    if(url.endsWith(':batchUpdate')){
      assert.equal(opts.headers.Authorization,'Bearer test-write-token');
      const [request]=JSON.parse(opts.body).requests;
      const update=request.updateCells;
      assert.deepEqual(update.start,{sheetId:0,rowIndex:1,columnIndex:5});
      assert.equal(update.fields,'userEnteredValue');
      if(failLoginWrite)return new Response('',{status:503});
      current[5]=update.rows[0].values[0].userEnteredValue.stringValue;
      loginWrites++;
      return Response.json({});
    }
    assert.match(url,/sheets.googleapis.com\/v4\/spreadsheets\/test-users\/values\/Users$/);
    assert.ok(['Bearer test-google-token','Bearer test-write-token'].includes(opts.headers.Authorization));
    return {ok:true,json:async()=>({values:[header,current,['4'],[],[...Array(14).fill(''),'note']]})};
  }});
  const session=createSession({environment,accounts});
  const handler=createAuthHandler({session});
  const bad=response();await handler(req('login',{username:'test-user',password:'bad'}),bad);assert.equal(bad.statusCode,401);
  const cross=response();await handler({...req('login',{username:'test-user',password:'test-password'}),headers:{...headers,origin:'https://attacker.example'}},cross);
  assert.equal(cross.statusCode,403);
  assert.equal(loginWrites,0);assert.equal(events.length,0);
  const res=response();await handler(req('login',{username:'TEST-USER',password:'test-password'}),res);
  assert.equal(res.statusCode,200); assert.deepEqual(res.body.user,{id:'1',username:'test-user',role:'editor',display_name:'Test User',avatar:'penguin'});
  for(const cookie of res.headers['Set-Cookie']) assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/);
  assert.ok(!JSON.stringify(res.body).includes(hash));
  assert.equal(loginWrites,1);
  assert.equal(new Date(current[5]).toISOString(),current[5]);
  assert.deepEqual(events.map(e=>[e.action,e.actor_id,e.status]),[['account.login','1','intent'],['account.login','1','committed']]);
  assert.equal(JSON.parse(events[1].changes).last_login,current[5]);
  const cookies=cookieHeader(res);
  const verified=response();await handler(req('verify',{},cookies),verified);assert.equal(verified.statusCode,200);
  const refreshed=response();await handler(req('verify',{},cookies.split('; ')[1]),refreshed);assert.equal(refreshed.statusCode,200);assert.match(refreshed.headers['Set-Cookie'],/^__Host-pg-access=/);
  assert.equal(loginWrites,1);assert.equal(events.length,2);
  failLoginWrite=true;
  const unavailable=response();await handler(req('login',{username:'test-user',password:'test-password'}),unavailable);
  assert.equal(unavailable.statusCode,503);assert.equal(unavailable.headers['Set-Cookie'],undefined);
  assert.equal(loginWrites,1);assert.equal(events.at(-1).status,'uncertain');
  failLoginWrite=false;
  const sheet=createHostedSheetsHandler('sheet',{environment,session,getAccessToken:async()=> 'test-token',fetcher:async(url)=>{
    assert.match(url.pathname,/test-translations\/values\//);
    return {ok:true,json:async()=>({values:[['id'],['1']]})};
  }});
  const previewSheet=createHostedSheetsHandler('sheet',{environment:{...environment,VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'work'},session,getAccessToken:async()=> 'test-token',fetcher:async()=>({ok:true,json:async()=>({values:[['id'],['1']]})})});
  const previewDenied=response();await previewSheet({method:'GET',headers:{},url:'/api/sheets-read?source=translationBrands'},previewDenied);assert.equal(previewDenied.statusCode,401);
  const previewAllowed=response();await previewSheet({method:'GET',headers:{cookie:cookies},url:'/api/sheets-read?source=translationBrands'},previewAllowed);assert.equal(previewAllowed.statusCode,200);
  const denied=response();await sheet({method:'GET',headers:{},url:'/api/sheets-read?source=translationBrands'},denied);assert.equal(denied.statusCode,401);
  const privateSheet=response();await sheet({method:'GET',headers:{cookie:cookies},url:'/api/sheets-read?source=users.Users'},privateSheet);assert.equal(privateSheet.statusCode,404);
  const allowed=response();await sheet({method:'GET',headers:{cookie:cookies},url:'/api/sheets-read?source=translationBrands'},allowed);assert.equal(allowed.statusCode,200);
  const write=response();await sheet({method:'POST',headers:{cookie:cookies},url:'/api/sheets-read'},write);assert.equal(write.statusCode,405);
  current[11]=3;
  const revoked=response();await handler(req('verify',{},cookies),revoked);assert.equal(revoked.statusCode,401);
  current[11]=2;current[10]='disabled';
  const disabled=response();await handler(req('verify',{},cookies),disabled);assert.equal(disabled.statusCode,401);
  const logout=response();await handler(req('logout',{},cookies),logout);assert.equal(logout.statusCode,200);
  assert.ok(logout.headers['Set-Cookie'].every(x=>x.endsWith('Max-Age=0')));
  assert.ok(calls>3);
});
test('bad credentials never issue cookies and repeated login attempts are throttled',async()=>{
  const session={login:async()=>null};
  const handler=createAuthHandler({session,now:()=>100});
  for(let i=0;i<8;i++){const res=response();await handler(req('login',{username:'u',password:'p'}),res);assert.equal(res.statusCode,401);assert.equal(res.headers['Set-Cookie'],undefined);}
  const res=response();await handler(req('login',{username:'u',password:'p'}),res);assert.equal(res.statusCode,429);
});

test('production cannot enable demo; work preview can be explicitly selected for release acceptance',()=>{
  assert.equal(isWorkPreview({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'work'}),false);
  assert.equal(isWorkPreview({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'work'}),true);
  assert.equal(isWorkPreview({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'work',PG_RELEASE_MODE:'release'}),false);
  assert.equal(isWorkPreview({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'main'}),false);
});

test('hosted glossary writes require same origin, active writer role, and an explicit server flag',async()=>{
  let role='viewer',calls=0;
  const options={
    environment:{...environment, GLOSSARY_WRITE_ENABLED:'1'},
    session:{read:async()=>({id:'1',role})},
    getAccessToken:async()=> 'read-token',
    getWriteAccessToken:async()=>{calls++;return 'write-token';},
    fetcher:async()=>{assert.fail('No unauthorized requests to Google');},
  };
  const write=createHostedSheetsHandler('glossary',options);
  const request={method:'POST',url:'/api/glossary',headers,body:{action:'editEAdditive'}};
  const denied=response();await write(request,denied);assert.equal(denied.statusCode,403);
  role='editor';
  const cross=response();await write({...request,headers:{...headers,origin:'https://attacker.example'}},cross);
  assert.equal(cross.statusCode,403);
  const disabled=createHostedSheetsHandler('glossary',{...options,environment:{...environment}});
  const off=response();await disabled(request,off);assert.equal(off.statusCode,403);
  const invalid=response();await write({...request,body:{action:'arbitrary'}},invalid);assert.equal(invalid.statusCode,400);
  const oversized=response();await write({...request,body:{action:'edit',data:'x'.repeat(65000)}},oversized);assert.equal(oversized.statusCode,413);
  const unauthenticated=createHostedSheetsHandler('glossary',{...options,session:{read:async()=>null}});
  const noSession=response();await unauthenticated(request,noSession);assert.equal(noSession.statusCode,401);
  assert.equal(calls,0);
});

test('authenticated editor uses the existing glossary writer and stable record identity',async()=>{
  const expected=['E100','Куркумін','Куркумин','Curcumin','','','','','барвник','','',''];
  const data=[...expected];data[1]='Куркумін новий';
  const calls=[],events=[];
  const handler=createHostedSheetsHandler('glossary',{
    activity:createActivityAudit({append:async e=>events.push(e)}),
    environment:{...environment,SPREADSHEET_ID_TRANSLATIONS:publicSheetBooks.translations.id,GLOSSARY_WRITE_ENABLED:'1'},
    session:{read:async()=>({id:'test',role:'editor'})},
    getAccessToken:async()=> 'readonly',
    getWriteAccessToken:async()=> 'write-scoped-token',
    fetcher:async(url,opts)=>{
      calls.push({url:String(url),method:opts.method,body:opts.body});
      assert.equal(opts.headers.Authorization,'Bearer write-scoped-token');
      return {ok:true,json:async()=>opts.method==='GET'?{values:[E_ADDITIVE_COLUMNS,expected]}:{}};
    },
  });
  const res=response();
  await handler({method:'POST',url:'/api/glossary',headers,body:{action:'editEAdditive',expected,data}},res);
  assert.equal(res.statusCode,200);
  assert.deepEqual(res.body,{saved:true});
  assert.equal(calls.length,2);
  assert.deepEqual(events.map(e=>[e.actor_id,e.action,e.status]),[['test','glossary.e_additive.edit','intent'],['test','glossary.e_additive.edit','committed']]);
  assert.match(calls[1].url,/:batchUpdate$/);
  const changes=JSON.parse(calls[1].body).requests;
  assert.ok(changes.every(item=>item.updateCells.start.sheetId===publicSheetBooks.translations.sheets.EAdditives));
  assert.ok(changes.some(item=>item.updateCells.rows[0].values[0].userEnteredValue.stringValue===data[1]));
  assert.ok(changes.every(item=>item.updateCells.start.columnIndex!==0));
});


test('authenticated E guide returns ordinary document paragraphs from a fixed source',async()=>{
  let principal=null,calls=0;
  const handler=createHostedSheetsHandler('sheet',{
    environment,session:{read:async()=>principal},
    getDocumentAccessToken:async()=> 'document-reader',
    fetcher:async(url,opts)=>{
      calls++;
      assert.equal(url,'https://docs.googleapis.com/v1/documents/1BD4709CLFkX-tX3bznmzdd3te8Bp_KBOWGNFpL9hEfA');
      assert.equal(opts.headers.Authorization,'Bearer document-reader');
      return {ok:true,json:async()=>({body:{content:[
        {paragraph:{paragraphStyle:{namedStyleType:'HEADING_2'},elements:[{textRun:{content:'Група\n'}}]}},
        {paragraph:{elements:[{textRun:{content:'Опис\n'}}]}},
      ]}})};
    },
  });
  const request={method:'GET',headers:{},url:'/api/sheets-read?source=eAdditiveGuide'};
  const denied=response();await handler(request,denied);assert.equal(denied.statusCode,401);assert.equal(calls,0);
  principal={id:'test',role:'viewer'};
  const allowed=response();await handler(request,allowed);assert.equal(allowed.statusCode,200);
  assert.deepEqual(allowed.body,{paragraphs:[{text:'Група',heading:true},{text:'Опис',heading:false}]});
  assert.equal(calls,1);
});

test('admin-only user operations and self-name-only updates enforce session and payload allowlists',async()=>{
  let actor=null,calls=[];
  const accounts={
    listUsers:async a=>{calls.push(['list',a.id]);return [{id:'1',role:'admin'}];},
    createUser:async(a,d)=>{calls.push(['create',a.id,d.role]);return {id:'new',role:d.role};},
    updateName:async(a,n)=>{calls.push(['name',a.id,n]);return {id:a.id,display_name:n};},
    setUserStatus:async(a,id,enabled)=>{calls.push(['status',a.id,id,enabled]);return {id,status:enabled?'active':'disabled'};},
  };
  const handler=createAuthHandler({session:{read:async()=>actor},accounts});
  const invoke=async(action,body={})=>{const res=response();await handler(req(action,body),res);return res;};
  for(const action of ['listUsers','createUser','updateName','setUserStatus'])assert.equal((await invoke(action)).statusCode,401);
  for(const role of ['editor','viewer']){
    actor={id:'2',role};
    assert.equal((await invoke('listUsers')).statusCode,403);
    assert.equal((await invoke('createUser',{draft:{role:'admin'}})).statusCode,403);
    assert.equal((await invoke('setUserStatus',{id:'1',enabled:false})).statusCode,403);
    assert.equal((await invoke('updateName',{display_name:'New',id:'1',role:'admin'})).statusCode,role==='viewer'?403:400);
    assert.equal((await invoke('updateName',{display_name:'New'})).statusCode,role==='viewer'?403:200);
  }
  actor={id:'1',role:'admin'};
  assert.equal((await invoke('listUsers')).statusCode,200);
  assert.equal((await invoke('createUser',{draft:{role:'viewer'}})).statusCode,201);
  assert.equal((await invoke('setUserStatus',{id:'2',enabled:false})).statusCode,200);
  assert.equal((await invoke('setUserStatus',{id:'2',enabled:false,role:'admin'})).statusCode,400);
  assert.deepEqual(calls,[['name','2','New'],['list','1'],['create','1','viewer'],['status','1','2',false]]);
  const cross=response();await handler({...req('createUser',{draft:{}}),headers:{...headers,origin:'https://attacker.example'}},cross);
  assert.equal(cross.statusCode,403);
});

test('account writes use current admin, column identity, bcrypt and only a single self-name cell',async()=>{
  const admin=[...row];admin[3]='admin';
  const rows=[header,admin];
  let batch=[];const events=[];
  const accounts=createAccounts({environment,activity:createActivityAudit({append:async e=>events.push(e)}),getAccessToken:async()=> 'read',getWriteToken:async()=> 'write',fetcher:async(url,opts)=>{
    if(url.endsWith('/values/Users'))return {ok:true,json:async()=>({values:rows})};
    if(url.includes('?fields='))return {ok:true,json:async()=>({sheets:[{properties:{sheetId:0,title:'Users'}}]})};
    assert.match(url,/:batchUpdate$/);assert.equal(opts.headers.Authorization,'Bearer write');
    batch.push(JSON.parse(opts.body).requests);
    return {ok:true};
  }});
  const actor={id:'1',role:'admin'};
  await assert.rejects(accounts.createUser({...actor,role:'viewer'},{}),e=>e.accountStatus===403);
  await assert.rejects(accounts.createUser(actor,{username:'TEST-USER',display_name:'Duplicate',role:'viewer',password:'valid-password'}),e=>e.accountStatus===409);
  await assert.rejects(accounts.createUser(actor,{username:'short-user',display_name:'Short',role:'editor',password:'abc12'}),e=>e.accountStatus===400);
  await assert.rejects(accounts.createUser(actor,{username:'long-user',display_name:'Long',role:'editor',password:'ї'.repeat(37)}),e=>e.accountStatus===400);
  const created=await accounts.createUser(actor,{username:'new-user',display_name:'New User',role:'editor',password:'abc123'});
  assert.equal(created.role,'editor');assert.equal(created.passwordHash,undefined);assert.equal(created.id,'101');
  assert.match(batch[0][0].addNamedRange.namedRange.namedRangeId,/^pg_user_[0-9a-f]{64}$/);
  assert.equal(batch[0][1].appendCells.rows[0].values[0].userEnteredValue.numberValue,101);
  assert.equal(batch[0][2].addNamedRange.namedRange.namedRangeId,'pg_account_id_101');
  const cells=batch[0][1].appendCells.rows[0].values.map(v=>v.userEnteredValue.stringValue);
  assert.equal(cells[1],'new-user');assert.equal(cells[3],'editor');assert.ok(await bcrypt.compare('abc123',cells[2]));
  assert.equal(cells[9],'');assert.equal(cells[10],'active');assert.equal(cells[11],'1');
  await assert.rejects(accounts.updateName({...actor,role:'viewer'},'Denied'),e=>e.accountStatus===403);
  await accounts.updateName(actor,'Renamed');
  assert.deepEqual(batch[1],[{updateCells:{start:{sheetId:0,rowIndex:1,columnIndex:6},rows:[{values:[{userEnteredValue:{stringValue:'Renamed'}}]}],fields:'userEnteredValue'}}]);
  admin[3]='editor';
  await assert.rejects(accounts.listUsers(actor),e=>e.accountStatus===403);
  await assert.rejects(accounts.createUser(actor,{username:'other',display_name:'Other',role:'viewer',password:'valid-password'}),e=>e.accountStatus===403);
  assert.equal(batch.length,2);
  assert.deepEqual(events.map(e=>e.action),['account.create','account.create','account.name','account.name']);
  assert.ok(!JSON.stringify(events).includes('abc123')&&!JSON.stringify(events).includes('Renamed'));
});

test('disabled accounts cannot log in or restore old sessions; reactivation needs a new login',async()=>{
  const admin=[...row];admin[3]='admin';
  const member=[...row];member[0]='2';member[1]='member';member[3]='viewer';
  const rows=[header,admin,member];
  let writes=0;const events=[];
  const accounts=createAccounts({environment,activity:createActivityAudit({append:async e=>events.push(e)}),getAccessToken:async()=> 'read',getWriteToken:async()=> 'write',fetcher:async(url,opts)=>{
    if(url.endsWith('/values/Users'))return {ok:true,json:async()=>({values:rows})};
    if(url.includes('?fields='))return {ok:true,json:async()=>({sheets:[{properties:{sheetId:0,title:'Users'}}]})};
    assert.match(url,/:batchUpdate$/);
    const requests=JSON.parse(opts.body).requests;
    for(const {updateCells} of requests){const {rowIndex,columnIndex}=updateCells.start;assert.equal(rowIndex,2);assert.ok([10,11].includes(columnIndex));rows[rowIndex][columnIndex]=updateCells.rows[0].values[0].userEnteredValue.stringValue;}
    writes++;return {ok:true};
  }});
  const actor={id:'1',role:'admin'};
  const original=await accounts.login('member','test-password');assert.ok(original);
  const claims={id:original.id,authVersion:original.authVersion};
  assert.ok(await accounts.resolve(claims));
  await assert.rejects(accounts.setUserStatus(actor,'1',false),e=>e.accountStatus===409);
  await assert.rejects(accounts.setUserStatus({...actor,role:'viewer'},'2',false),e=>e.accountStatus===403);
  assert.equal((await accounts.setUserStatus(actor,'2',false)).status,'disabled');
  assert.equal(await accounts.login('member','test-password'),null);
  assert.equal(await accounts.resolve(claims),null);
  assert.equal((await accounts.setUserStatus(actor,'2',true)).status,'active');
  assert.equal(await accounts.resolve(claims),null);
  const restored=await accounts.login('member','test-password');assert.ok(restored);
  assert.equal(restored.authVersion,original.authVersion+2);
  assert.equal(writes,2);
  assert.deepEqual(events.map(e=>[e.action,e.entity_id,e.changes]),[['account.status','2','{"enabled":false}'],['account.status','2','{"enabled":false}'],['account.status','2','{"enabled":true}'],['account.status','2','{"enabled":true}']]);
});

test('simultaneous Users reads are coalesced without stale authorization',async()=>{
  let calls=0,current=[...row],release;
  const gate=new Promise(resolve=>{release=resolve;});
  const accounts=createAccounts({environment,getAccessToken:async()=> 'test-token',fetcher:async()=>{
    calls++;await gate;return {ok:true,json:async()=>({values:[header,[...current]]})};
  }});
  const actor={id:'1',role:'editor',authVersion:2};
  const first=accounts.resolve(actor),second=accounts.resolve(actor);
  release();await Promise.all([first,second]);assert.equal(calls,1);
  current[11]=3;assert.equal(await accounts.resolve(actor),null);assert.equal(calls,2);
});

test('three-digit account IDs advance past existing rows, placeholders and durable reservations',()=>{
  const rows=[['username','id'],['first',101],['second','105'],['','106'],['legacy','old-uuid']];
  assert.equal(nextAccountId(rows,1),'107');
  assert.equal(nextAccountId(rows,1,[{namedRangeId:'pg_account_id_112'}]),'113');
  assert.equal(nextAccountId([['id']],0),'101');
  assert.throws(()=>nextAccountId([['id'],[999]],0),{accountStatus:409});
  assert.throws(()=>nextAccountId([['id'],[105]],0,[{name:'pg_account_id_999'}]),{accountStatus:409});
});
