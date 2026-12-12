import test from 'node:test';
import assert from 'node:assert/strict';
import {createActivityAudit,createSheetsActivityAudit,ACTIVITY_COLUMNS,ACTIVITY_BOOK_ID} from './activity-audit.js';

const actor={id:'acct-1',role:'editor'};
const operation={module:'catalog-review',action:'catalog.audit.set',entityId:'10000001',changes:{audit:true}};
test('activity requires server actor and allowlisted fields; intent precedes effect',async()=>{
  const events=[],order=[];
  const audit=createActivityAudit({append:async event=>{events.push(event);order.push(event.status);}});
  await assert.rejects(audit.run(null,operation,()=>assert.fail()),{status:403});
  await assert.rejects(audit.run({...actor,role:'viewer'},operation,()=>assert.fail()),{status:403});
  await assert.rejects(audit.run(actor,{...operation,changes:{audit:true,password:'secret'}},()=>assert.fail()),{status:400});
  await audit.run({...actor,passwordHash:'secret'},operation,async id=>{assert.equal(id,events[0].event_id);order.push('mutation');});
  assert.deepEqual(order,['intent','mutation','committed']);
  assert.equal(events[0].event_id,events[1].event_id);
  assert.equal(events[0].actor_id,actor.id);
  assert.equal(events[0].changes,'{"audit":true}');
  assert.ok(!JSON.stringify(events).includes('secret'));
});
test('failed intent blocks mutation, unknown outcome preserves intent; no retry',async()=>{
  const blocked=createActivityAudit({append:async()=>{throw Error('offline');}});
  await assert.rejects(blocked.run(actor,operation,()=>assert.fail()),{status:503});
  const events=[];let writes=0;
  const audit=createActivityAudit({append:async event=>events.push(event)});
  await assert.rejects(audit.run(actor,operation,async()=>{writes++;throw Error('timeout');}),/timeout/);
  assert.equal(writes,1);
  assert.deepEqual(events.map(e=>e.status),['intent','uncertain']);
  const terminal=createActivityAudit({append:async e=>{if(e.status==='committed')throw Error('offline');}});
  await assert.rejects(terminal.run(actor,operation,async()=>{writes++;}),{status:503});
  assert.equal(writes,2);
});
test('private Sheets append uses exact schema and RAW values',async()=>{
  const rows=[];
  const audit=createSheetsActivityAudit({getAccessToken:async()=> 'token',fetcher:async(url,options)=>{
    assert.ok(url.includes(ACTIVITY_BOOK_ID));
    if(options.method==='POST'){
      assert.match(url,/valueInputOption=RAW/);
      rows.push(JSON.parse(options.body).values[0]);
      return Response.json({updates:{updatedRows:1}});
    }
    return Response.json({values:[ACTIVITY_COLUMNS]});
  }});
  await audit.run(actor,operation,async()=>{});
  assert.equal(rows.length,2);
  assert.equal(rows[0][1],actor.id);
  assert.equal(rows[1][7],'committed');
});

test('shared policies enforce own profile, admin account changes and minimal glossary payloads',async()=>{
  const events=[];const audit=createActivityAudit({append:async event=>events.push(event)});
  const profile={module:'accounts',action:'account.name',entityId:'acct-1',changes:{changed:true}};
  await assert.rejects(audit.run({...actor,role:'viewer'},profile,()=>assert.fail()),{status:403});
  await audit.run(actor,profile,async()=>{});
  await assert.rejects(audit.run(actor,{...profile,entityId:'other'},()=>assert.fail()),{status:400});
  await assert.rejects(audit.run(actor,{module:'accounts',action:'account.status',entityId:'other',changes:{enabled:false}},()=>assert.fail()),{status:403});
  await assert.rejects(audit.run(actor,{module:'glossary',action:'glossary.entry.edit',entityId:'Terms:1',changes:{changed:true,html:'secret'}},()=>assert.fail()),{status:400});
  assert.equal(events.length,2);
});

test('explicit login records only the server timestamp for the authenticated account',async()=>{
  const events=[];const audit=createActivityAudit({append:async event=>events.push(event)});
  const event={module:'accounts',action:'account.login',entityId:'acct-1',changes:{last_login:'2026-12-12T20:00:00.000Z'}};
  await audit.run({...actor,role:'viewer'},event,async()=>{});
  await assert.rejects(audit.run(actor,{...event,entityId:'another-account'},()=>assert.fail()),{status:400});
  await assert.rejects(audit.run(actor,{...event,changes:{last_login:'not-a-date'}},()=>assert.fail()),{status:400});
  assert.deepEqual(events.map(e=>e.status),['intent','committed']);
});
