/**
 * ╔ PINGUIN NEXT — ACTIVITY AUDIT
 * ╠ ПРИЗНАЧЕННЯ: Спільна серверна атрибуція підтверджених мутацій.
 * ║ ЗАЛЕЖНОСТІ: Node crypto, приватний Google Sheets ActivityLog.
 * ║ ПУБЛІЧНИЙ API: createActivityAudit(), createSheetsActivityAudit(), ACTIVITY_COLUMNS.
 * ║ ПРИНЦИП: Durable intent перед зміною, тільки мінімальні дозволені метадані.
 * ╚
 */
import { randomUUID } from 'node:crypto';
import { fetchSheetsRead } from './glossary-source.js';

export const ACTIVITY_BOOK_ID='1XE9C6eByiQOoJ_3WNewlMO4QjUpSR-eXI-M6eDn20ls';
export const ACTIVITY_COLUMNS=Object.freeze(['event_id','actor_id','timestamp','module','action','entity_id','changes','status']);
const fail=(status,message)=>Object.assign(new Error(message),{status});
const validId=value=>typeof value==='string'&&value.length>0&&value.length<=128&&!/[\u0000-\u001f\u007f]/u.test(value);
const editors=['admin','editor'];
const registries=['Terms','Units','Invariants','ScientificNames','BrandedIngredients'];
const changed={changed:value=>value===true};
const policies=Object.freeze({
  'catalog.audit.set':{module:'catalog-review',roles:editors,fields:{audit:value=>value===true}},
  'catalog.audit.clear':{module:'catalog-review',roles:editors,fields:{audit:value=>value===false}},
  'glossary.entry.add':{module:'glossary',roles:editors,fields:changed},
  'glossary.entry.edit':{module:'glossary',roles:editors,fields:changed},
  'glossary.entry.delete':{module:'glossary',roles:editors,fields:changed},
  'glossary.entry.move':{module:'glossary',roles:editors,fields:{from_registry:value=>registries.includes(value),to_registry:value=>registries.includes(value)}},
  'glossary.form.edit':{module:'glossary',roles:editors,fields:changed},
  'glossary.e_additive.edit':{module:'glossary',roles:editors,fields:changed},
  'account.create':{module:'accounts',roles:['admin'],fields:{role:value=>['admin','editor','viewer'].includes(value)}},
  'account.status':{module:'accounts',roles:['admin'],fields:{enabled:value=>typeof value==='boolean'}},
  'account.name':{module:'accounts',roles:['admin','editor','viewer'],fields:changed,self:true},
  'account.login':{module:'accounts',roles:['admin','editor','viewer'],fields:{last_login:value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value},self:true},
});
function project(actor,operation){
  if(!validId(actor?.id))throw fail(403,'Для запису потрібен підтверджений акаунт.');
  const policy=Object.hasOwn(policies,operation?.action)?policies[operation.action]:null;
  if(!policy||!policy.roles.includes(actor.role))throw fail(403,'Дію не дозволено.');
  const keys=Object.keys(policy.fields);
  if(operation.module!==policy.module||!validId(operation.entityId)||(policy.self&&operation.entityId!==actor.id)||
    !operation.changes||Object.keys(operation.changes).length!==keys.length||
    !keys.every(key=>Object.hasOwn(operation.changes,key)&&policy.fields[key](operation.changes[key])))
    throw fail(400,'Некоректна подія аудиту.');
  return {actor_id:actor.id,module:policy.module,action:operation.action,entity_id:operation.entityId,
    changes:JSON.stringify(Object.fromEntries(keys.map(key=>[key,operation.changes[key]])))};
}
export function createActivityAudit({append,now=()=>new Date(),uuid=randomUUID}){
  return Object.freeze({
    async run(actor,operation,mutate){
      const event={...project(actor,operation),event_id:uuid()};
      const record=status=>append({...event,timestamp:now().toISOString(),status});
      try{await record('intent');}
      catch{throw fail(503,'Журнал дій недоступний. Зміна не виконана.');}
      let result;
      try{result=await mutate(event.event_id);}
      catch(error){
        // A remote timeout is ambiguous. Never retry the mutation automatically.
        try{await record('uncertain');}catch{/* Durable intent remains for reconciliation. */}
        throw error;
      }
      try{await record('committed');}
      catch{throw fail(503,'Дані змінено, але журнал не підтвердив завершення. Оновіть стан.');}
      return result;
    }
  });
}
export function createSheetsActivityAudit({getAccessToken,fetcher=globalThis.fetch}){
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+ACTIVITY_BOOK_ID;
  const range=encodeURIComponent("'ActivityLog'!A:H");
  return createActivityAudit({append:async event=>{
    const token=await getAccessToken();
    if(typeof token!=='string'||!token)throw Error('Activity token unavailable');
    const headers={Authorization:'Bearer '+token,Accept:'application/json'};
    const check=await fetchSheetsRead(fetcher,base+'/values/'+encodeURIComponent("'ActivityLog'!A1:H1"),{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!check.ok)throw Error('Activity schema unavailable');
    const row=(await check.json()).values?.[0];
    if(!Array.isArray(row)||row.length!==ACTIVITY_COLUMNS.length||!ACTIVITY_COLUMNS.every((key,i)=>row[i]===key))
      throw Error('Invalid ActivityLog schema');
    const response=await fetcher(base+'/values/'+range+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{
      method:'POST',headers:{...headers,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),
      body:JSON.stringify({values:[ACTIVITY_COLUMNS.map(key=>event[key])]})
    });
    if(!response.ok||(await response.json()).updates?.updatedRows!==1)throw Error('Activity append unconfirmed');
  }});
}
