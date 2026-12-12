/**
 * ╔ PINGUIN NEXT — PRIVATE ACCOUNTS
 * ╠ ПРИЗНАЧЕННЯ: Читає чинні акаунти V5 через приватний Users sheet.
 * ║ ЗАЛЕЖНОСТІ: Google Service Account, sheet-columns, bcrypt.
 * ║ ПУБЛІЧНИЙ API: createAccounts(), parseAccounts().
 * ║ ПРИНЦИП: Стабільні ключі колонок, жодного публічного доступу до Users.
 * ╚
 */
import { resolveSheetColumns } from '../../src/core/sheet-columns.js';
import { createServiceAccountToken, fetchSheetsRead } from '../integrations/glossary-source.js';
import bcrypt from 'bcryptjs';
import { canMutate } from '../../src/core/access-policy.js';
import { createSheetsActivityAudit } from '../integrations/activity-audit.js';
import { createHash } from 'node:crypto';

const required = ['id','username','password_hash','role','created_at','last_login','display_name','avatar','menu'];
const optional = ['status','auth_version'];
const writeOptional = ['status','auth_version','updated_at','updated_by','password_changed_at'];
const publicAccount = ({id,username,role,display_name,status,avatar})=>({id,username,role,display_name,status,avatar});
function reject(status,message){throw Object.assign(new Error(message),{accountStatus:status});}
function validName(value){return typeof value==='string' && value.trim().length>0 && value.trim().length<=128 && !/[\u0000-\u001f\u007f]/.test(value);}
const roles = new Set(['admin','editor','viewer']);
const dummyHash = '$2a$12$xewujj83nIrUng90T3MRDOEyobqVuxRX2MY2j/4BwtF3mHRGBgZKa';

export function parseAccounts(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length >= 1000) throw new Error('Invalid Users response');
  const normalize = value => String(value ?? '').trim().toLowerCase();
  const keys = [...required, ...optional.filter(key => rows[0].some(value => normalize(value) === key))];
  const schema = resolveSheetColumns(rows[0], keys, { allowUnknown: true, normalizeHeader: normalize });
  const ids = new Set(), usernames = new Set();
  return rows.slice(1).flatMap(row => {
    // Legacy sheet contains standalone notes outside the account records.
    // Only rows identified as accounts can participate in authentication.
    if (['id','username','password_hash'].every(key => !String(row[schema.index(key)]??'').trim())) return [];
    // A preallocated numeric ID alone is not an account. The live Users
    // sheet contains such a row; it must not deny service to real accounts.
    const idIndex = schema.index('id');
    if (/^\d+$/.test(String(row[idIndex]??'').trim()) &&
        row.every((value,index) => index===idIndex || !String(value??'').trim())) return [];
    const projected = schema.project(row);
    const account = Object.fromEntries(keys.map((key, index) => [key, projected[index]]));
    const id = String(account.id).trim(), username = String(account.username).trim();
    if (!id || !username || ids.has(id) || usernames.has(normalize(username))) throw new Error('Invalid Users identity');
    ids.add(id); usernames.add(normalize(username));
    const role = normalize(account.role);
    const status = normalize(account.status || 'active');
    const authVersion = Number(account.auth_version || 1);
    if (!Number.isSafeInteger(authVersion) || authVersion < 1 || !['active','disabled'].includes(status)) throw new Error('Invalid Users security schema');
    return [{ id, username, role, status, authVersion, passwordHash: String(account.password_hash), display_name: String(account.display_name || username), avatar: normalize(account.avatar) }];
  });
}

// Allocated IDs are permanent; include ID-only placeholders and retained
// atomic reservations, not just active accounts. Never wrap or recycle.
export function nextAccountId(rows,idIndex,namedRanges=[]){
  const reserved=namedRanges.flatMap(range=>[range.namedRangeId,range.name])
    .map(value=>/^pg_account_id_(\d{3})$/.exec(String(value??''))?.[1]).filter(Boolean);
  const occupied=[...rows.slice(1).map(row=>String(row[idIndex]??'').trim()),...reserved]
    .filter(value=>/^\d{3}$/.test(value)).map(Number);
  const next=Math.max(100,...occupied)+1;
  if(next>999)reject(409,'Three-digit account ID limit reached');
  return String(next);
}

export function createAccounts({ environment = process.env, fetcher = globalThis.fetch, getAccessToken = createServiceAccountToken(environment, fetcher), getWriteToken = createServiceAccountToken(environment,fetcher,{scope:'https://www.googleapis.com/auth/spreadsheets'}), activity=createSheetsActivityAudit({getAccessToken:getWriteToken,fetcher}) } = {}) {
  let pendingRead=null;
  async function readRowsFresh(tokenOverride) {
    const id = environment.SPREADSHEET_ID_USERS;
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('Users source not configured');
    const token = tokenOverride ?? await getAccessToken();
    const response = await fetchSheetsRead(fetcher,'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id) + '/values/Users', {
      headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {console.warn('Sheets Users read HTTP:',Number(response.status)||0);throw new Error('Users source unavailable');}
    return (await response.json()).values;
  }
  function readRows(tokenOverride){
    if(tokenOverride!==undefined)return readRowsFresh(tokenOverride);
    if(pendingRead)return pendingRead;
    pendingRead=readRowsFresh().finally(()=>{pendingRead=null;});return pendingRead;
  }
  async function load(){return parseAccounts(await readRows());}
  const base=()=> 'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(environment.SPREADSHEET_ID_USERS);
  function writeSchema(rows){
    const normalizeHeader=value=>String(value??'').trim().toLowerCase();
    return resolveSheetColumns(rows[0],[...required,...writeOptional.filter(k=>rows[0].some(v=>normalizeHeader(v)===k))],{allowUnknown:true,normalizeHeader});
  }
  async function writeBatch(token,requests){
    const response=await fetcher(base()+':batchUpdate',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({requests}),redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('Users write unavailable');
  }
  // The Users tab is the verified gid 0. Revalidate its identity before writes.
  async function verifySheet(token){
    const response=await fetcher(base()+'?fields=sheets.properties(sheetId,title),namedRanges(namedRangeId,name)',{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('Users write schema unavailable');
    const data=await response.json();
    if(!data.sheets?.some(s=>s.properties?.sheetId===0&&s.properties?.title==='Users'))throw new Error('Users write schema unavailable');
    return data.namedRanges??[];
  }
  let mutations=Promise.resolve();
  function serialize(task){const result=mutations.then(task);mutations=result.catch(()=>{});return result;}
  async function mutationContext(actor,admin=false){
    const token=await getWriteToken();
    const rows=await readRows(token), accounts=parseAccounts(rows);
    const current=accounts.find(a=>a.id===actor.id);
    if(!active(current))reject(401,'Authentication required');
    if(admin&&current.role!=='admin')reject(403,'Forbidden');
    const namedRanges=await verifySheet(token);
    return {token,rows,accounts,current,schema:writeSchema(rows),namedRanges};
  }
  const active = account => account?.status === 'active' && roles.has(account.role);
  return Object.freeze({
    async listUsers(actor){
      if(actor?.role!=='admin')reject(403,'Forbidden');
      const accounts=await load();
      if(!accounts.some(a=>a.id===actor.id&&active(a)&&a.role==='admin'))reject(403,'Forbidden');
      return accounts.map(publicAccount);
    },
    async createUser(actor,draft){
      if(actor?.role!=='admin')reject(403,'Forbidden');
      if(!draft||typeof draft!=='object'||Array.isArray(draft)||
        Object.keys(draft).some(k=>!['username','display_name','role','password'].includes(k))||
        typeof draft.username!=='string'||! /^[a-zA-Z0-9._-]{3,64}$/.test(draft.username.trim())||
        !validName(draft.display_name)||!roles.has(draft.role)||
        typeof draft.password!=='string'||[...draft.password].length<6||Buffer.byteLength(draft.password,'utf8')>72)
        reject(400,'Invalid account data');
      const username=draft.username.trim(), display_name=draft.display_name.trim(), role=draft.role;
      const passwordHash=await bcrypt.hash(draft.password,12);
      return serialize(async()=>{
        const {token,rows,accounts,schema,current,namedRanges}=await mutationContext(actor,true);
        if(accounts.some(a=>a.username.toLowerCase()===username.toLowerCase()))reject(409,'Username already exists');
        if(rows.length>=999)reject(409,'Users limit reached');
        const id=nextAccountId(rows,schema.index('id'),namedRanges), now=new Date().toISOString();
        const record={id,username,password_hash:passwordHash,role,created_at:now,last_login:'',display_name,avatar:'penguin',menu:'FALSE',status:'active',auth_version:'1',updated_at:now,updated_by:current.id,password_changed_at:now};
        const values=Array.from({length:rows[0].length},()=>({userEnteredValue:{stringValue:''}}));
        for(const key of schema.keys)values[schema.index(key)]={userEnteredValue:key==='id'?{numberValue:Number(id)}:{stringValue:record[key]??''}};
        // Atomic creation: reserve a deterministic, non-secret username digest
        // using a unique named-range ID in the same batch as appending the row.
        const reservation='pg_user_'+createHash('sha256').update(username.toLowerCase()).digest('hex');
        const idReservation='pg_account_id_'+id;
        await activity.run(current,{module:'accounts',action:'account.create',entityId:id,changes:{role}},async()=>{
          try{
            await writeBatch(token,[
              {addNamedRange:{namedRange:{namedRangeId:reservation,name:reservation,range:{sheetId:0,startRowIndex:0,endRowIndex:1,startColumnIndex:schema.index('username'),endColumnIndex:schema.index('username')+1}}}},
              {appendCells:{sheetId:0,rows:[{values}],fields:'userEnteredValue'}},
              {addNamedRange:{namedRange:{namedRangeId:idReservation,name:idReservation,range:{sheetId:0,startRowIndex:0,endRowIndex:1,startColumnIndex:schema.index('id'),endColumnIndex:schema.index('id')+1}}}}
            ]);
          }catch(error){
            const latest=await load();
            if(latest.some(a=>a.username.toLowerCase()===username.toLowerCase()))reject(409,'Username already exists');
            if(latest.some(a=>a.id===id))reject(409,'Account ID reserved concurrently. Retry creation.');
            throw error;
          }
        });
        return publicAccount({id,username,display_name,role,status:'active',avatar:'penguin'});
      });
    },
    async setUserStatus(actor,id,enabled){
      if(actor?.role!=='admin')reject(403,'Forbidden');
      if(typeof id!=='string'||!id.trim()||id.length>128||typeof enabled!=='boolean')reject(400,'Invalid account data');
      if(id===actor.id&&!enabled)reject(409,'Cannot disable own account');
      return serialize(async()=>{
        const {token,rows,accounts,schema,current}=await mutationContext(actor,true);
        if(id===current.id&&!enabled)reject(409,'Cannot disable own account');
        const target=accounts.find(a=>a.id===id);
        if(!target)reject(400,'Unknown account');
        if(!schema.keys.includes('status')||!schema.keys.includes('auth_version'))throw new Error('Users write schema unavailable');
        const status=enabled?'active':'disabled';
        if(target.status===status)return publicAccount(target);
        if(target.authVersion>=Number.MAX_SAFE_INTEGER)throw new Error('Invalid Users security schema');
        const rowIndex=rows.findIndex((r,i)=>i>0&&String(r[schema.index('id')]??'').trim()===target.id&&String(r[schema.index('username')]??'').trim().toLowerCase()===target.username.toLowerCase());
        if(rowIndex<1)throw new Error('Users write schema unavailable');
        const changes={status,auth_version:String(target.authVersion+1),updated_at:new Date().toISOString(),updated_by:current.id};
        await activity.run(current,{module:'accounts',action:'account.status',entityId:id,changes:{enabled}},()=>writeBatch(token,Object.entries(changes).filter(([key])=>schema.keys.includes(key)).map(([key,value])=>({updateCells:{start:{sheetId:0,rowIndex,columnIndex:schema.index(key)},rows:[{values:[{userEnteredValue:{stringValue:value}}]}],fields:'userEnteredValue'}}))));
        return publicAccount({...target,status});
      });
    },
    async updateName(actor,display_name){
      if(!actor?.id)reject(401,'Authentication required');
      if(!canMutate(actor.role))reject(403,'Forbidden');
      if(!validName(display_name))reject(400,'Invalid display name');
      return serialize(async()=>{
        const {token,rows,schema,current}=await mutationContext(actor);
        if(!canMutate(current.role))reject(403,'Forbidden');
        const name=display_name.trim();
        if(current.display_name===name)return publicAccount(current);
        const rowIndex=rows.findIndex((r,i)=>i>0&&String(r[schema.index('id')]??'').trim()===current.id&&String(r[schema.index('username')]??'').trim().toLowerCase()===current.username.toLowerCase());
        if(rowIndex<1)throw new Error('Users write schema unavailable');
        // Only the single display_name cell is writable through this action.
        await activity.run(current,{module:'accounts',action:'account.name',entityId:current.id,changes:{changed:true}},()=>writeBatch(token,[{updateCells:{start:{sheetId:0,rowIndex,columnIndex:schema.index('display_name')},rows:[{values:[{userEnteredValue:{stringValue:name}}]}],fields:'userEnteredValue'}}]));
        return publicAccount({...current,display_name:name});
      });
    },
    async login(username, password) {
      const account = (await load()).find(item => item.username.toLowerCase() === username.trim().toLowerCase());
      const valid = await bcrypt.compare(password, active(account) ? account.passwordHash : dummyHash);
      return valid && active(account) ? account : null;
    },
    async recordLogin(account) {
      return serialize(async()=>{
        const {token,rows,schema,current}=await mutationContext(account);
        if(current.authVersion!==account.authVersion||current.passwordHash!==account.passwordHash)
          reject(401,'Authentication required');
        const rowIndex=rows.findIndex((r,i)=>i>0&&String(r[schema.index('id')]??'').trim()===current.id&&String(r[schema.index('username')]??'').trim().toLowerCase()===current.username.toLowerCase());
        if(rowIndex<1)throw new Error('Users write schema unavailable');
        const lastLogin=new Date().toISOString();
        await activity.run(current,{module:'accounts',action:'account.login',entityId:current.id,changes:{last_login:lastLogin}},()=>writeBatch(token,[{
          updateCells:{start:{sheetId:0,rowIndex,columnIndex:schema.index('last_login')},rows:[{values:[{userEnteredValue:{stringValue:lastLogin}}]}],fields:'userEnteredValue'}
        }]));
        return current;
      });
    },
    async resolve(claims) {
      const account = (await load()).find(item => item.id === claims.id);
      return active(account) && account.authVersion === claims.authVersion ? account : null;
    },
  });
}
