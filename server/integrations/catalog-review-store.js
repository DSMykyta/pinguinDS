/**
 * ╔ PINGUIN NEXT — CATALOG REVIEW STORE
 * ╠ ПРИЗНАЧЕННЯ: Читає приватну чергу та записує тільки audit; JSON — тестовий архів.
 * ║ ЗАЛЕЖНОСТІ: Node fs/crypto, jsonc-parser, GitHub Contents API.
 * ║ ПУБЛІЧНИЙ API: createSheetsReviewStore(), createLocalReviewStore(), createGitHubReviewStore(), completedIds().
 * ║ ПРИНЦИП: Зберігає тексти й форматування; повторює запис після конфлікту.
 * ╚
 */
import { getSafetyIssue, safetyVisibleText } from '../../src/core/product-safety.js';
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import jsonc from 'jsonc-parser';
import { resolveSheetColumns } from '../../src/core/sheet-columns.js';
import { parseSheetCsv } from '../../src/core/sheet-access.js';
import { fetchSheetsRead } from './glossary-source.js';

const path = 'src/features/catalog-review/reviews.json';
const githubUrl = 'https://api.github.com/repos/DSMykyta/pinguinV5/contents/' + path;
export const catalogReviewFile = new URL('../../' + path, import.meta.url);
export const reviewError = (status, message) => Object.assign(new Error(message), { status });

function paired(review) {
  return typeof review?.ua === 'string' && review.ua.trim() && typeof review?.ru === 'string' && review.ru.trim();
}
export function completedIds(reviews) {
  return Object.keys(reviews).filter(id => paired(reviews[id]) && reviews[id].completed === true);
}
function setFlag(source, id, completed) {
  if (typeof id !== 'string' || !/^[0-9]{1,24}$/.test(id) || typeof completed !== 'boolean') {
    throw reviewError(400, 'Неправильний ID або стан галочки.');
  }
  const reviews = JSON.parse(source);
  if (!Object.hasOwn(reviews, id) || !paired(reviews[id])) {
    throw reviewError(404, 'Немає двох готових описів для цього ID.');
  }
  if (reviews[id].completed === completed) return source;
  return jsonc.applyEdits(source, jsonc.modify(source, [id, 'completed'], completed, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: source.includes('\r\n') ? '\r\n' : '\n' },
  }));
}

let localQueue = Promise.resolve();
export function createLocalReviewStore(file = catalogReviewFile) {
  return {
    async read() { return JSON.parse(await readFile(file, 'utf8')); },
    set(id, completed) {
      const next = localQueue.then(async () => {
        const source = await readFile(file, 'utf8');
        const updated = setFlag(source, id, completed);
        if (updated === source) return;
        const target = file instanceof URL ? file : pathToFileURL(file);
        const temp = new URL('reviews-' + randomUUID() + '.tmp', target);
        try { await writeFile(temp, updated, { flag: 'wx' }); await rename(temp, file); }
        finally { await unlink(temp).catch(() => {}); }
      });
      localQueue = next.catch(() => {});
      return next;
    },
  };
}

export function createGitHubReviewStore({ token, fetcher = globalThis.fetch }) {
  const headers = { Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' };
  async function getText() {
    const response = await fetcher(githubUrl + '?ref=work', {
      headers: { ...headers, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw reviewError(503, 'Сховище описів тимчасово недоступне.');
    return Buffer.from(await response.arrayBuffer());
  }
  return {
    async read() { return JSON.parse((await getText()).toString('utf8')); },
    async set(id, completed) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const bytes = await getText();
        const source = bytes.toString('utf8');
        const updated = setFlag(source, id, completed);
        if (updated === source) return;
        const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
        const response = await fetcher(githubUrl, {
          method: 'PUT',
          headers: { ...headers, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            message: 'Update catalog-review completion [skip ci]', branch: 'work', sha,
            content: Buffer.from(updated).toString('base64'),
          }),
        });
        if (response.ok) return;
        if (response.status !== 409 && response.status !== 422) {
          throw reviewError(503, 'Сховище описів не прийняло запис.');
        }
      }
      throw reviewError(409, 'Описи одночасно оновлюються. Повтори дію.');
    },
  };
}


// Live review queue: one fixed private spreadsheet, one opaque local_id per row.
// Never infer ID/extID from numeric-looking or comma-separated local_id values.
export const REVIEW_SPREADSHEET_ID = '1UlpAydvbdoAxSZ9jCAtvHdN6QpywYzUlwEQcfoDr30w';
export const REVIEW_SHEET_ID = 1643675198;
const REVIEW_TAB = 'test_clean_grouped_etalon_legal_levels.csv';
const REVIEW_KEYS = ['local_id','etalon_id','product_url','available','violation_level','name_ua','new_description_ua','new_description_ru','audit'];
const METADATA = ['offer_ids','category_id','violation','name','vendor_code','stock_quantity','barcode','identifiers','audit_by','author'];
const ORIGINALS = ['description_ua','description'];
function reviewKeys(header,originals=false){
  const present=new Set(header?.map(value=>String(value).trim()));
  return [...REVIEW_KEYS,...METADATA,...(originals?ORIGINALS:[])].filter(key=>REVIEW_KEYS.includes(key)||present.has(key));
}
const columnLetter = index => {
  let n=index+1, label='';
  while(n>0){n--;label=String.fromCharCode(65+n%26)+label;n=Math.floor(n/26);}
  return label;
};
const textValue = value => typeof value==='string'?value:'';
const validReviewId = id => typeof id==='string' && id.length>0 && id.length<=256 && !/[\u0000-\u001f\u007f]/u.test(id);
function safeProductUrl(value){
  try {
    const url=new URL(value);
    return url.origin==='https://etalon.sport-atlet.ua' && url.pathname.startsWith('/p/run/') && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
export function createSheetsReviewStore({getAccessToken,fetcher=globalThis.fetch,activity}){
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+REVIEW_SPREADSHEET_ID;
  const tab="'"+REVIEW_TAB+"'";
  async function request(path,options={}){
    const token=await getAccessToken();
    if(typeof token!=='string'||!token)throw reviewError(503,'Google Sheets не налаштовано.');
    const config={...options,headers:{Authorization:'Bearer '+token,Accept:'application/json',...(options.headers??{})},redirect:'error',signal:AbortSignal.timeout(30000)};
    const response=options.method&&options.method!=='GET'?await fetcher(base+path,config):await fetchSheetsRead(fetcher,base+path,config);
    if(!response.ok){
      console.warn('Sheets Catalog Review HTTP:',Number(response.status)||0);
      throw reviewError(503,response.status===429?'Google Sheets: перевищено ліміт запитів. Повторіть дію пізніше.':response.status===403?'Google Sheets відхилив доступ.':'Google Sheets тимчасово недоступний.');
    }
    return response.json();
  }
  async function readOriginals(row){
    const params=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});
    const n=row.rowIndex+1;
    params.append('ranges',tab+'!1:1');
    params.append('ranges',tab+'!'+n+':'+n);
    const {valueRanges}=await request('/values:batchGet?'+params);
    const header=valueRanges?.[0]?.values?.[0];
    const values=valueRanges?.[1]?.values?.[0];
    const schema=resolveSheetColumns(header,['local_id',...ORIGINALS],{allowUnknown:true});
    if(String(values?.[schema.index('local_id')]??'')!==row.id)
      throw reviewError(409,'Позиція товару змінилася. Оновіть таблицю.');
    return {id:row.id,originalUa:textValue(values[schema.index('description_ua')]),
      originalRu:textValue(values[schema.index('description')])};
  }
  async function load(){
    const header=await request('/values/'+encodeURIComponent(tab+'!1:1')+'?valueRenderOption=UNFORMATTED_VALUE');
    const keys=reviewKeys(header.values?.[0]);
    const schema=resolveSheetColumns(header.values?.[0],keys,{allowUnknown:true});
    const params=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE',majorDimension:'COLUMNS'});
    for(const key of keys){const letter=columnLetter(schema.index(key));params.append('ranges',tab+'!'+letter+'1:'+letter);}
    const data=await request('/values:batchGet?'+params);
    if(!Array.isArray(data.valueRanges)||data.valueRanges.length!==keys.length)
      throw reviewError(503,'Неповний знімок таблиці.');
    const cols=Object.fromEntries(keys.map((key,i)=>{
      const values=data.valueRanges[i].values?.[0];
      if(!Array.isArray(values)||String(values[0]??'').trim()!==key)throw reviewError(409,'Шапка таблиці змінилася. Повторіть дію.');
      return [key,values.slice(1)];
    }));
    return projectReviewColumns(cols,schema.index('audit'),keys.includes('audit_by')?schema.index('audit_by'):null);
  }
  return createReviewOperations(load,async(row,completed,data,actor,eventId)=>{
    const note='pinguin_activity:'+eventId;
    await request(':batchUpdate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests:[
      {updateCells:{start:{sheetId:REVIEW_SHEET_ID,rowIndex:row.rowIndex,columnIndex:data.auditIndex},
        rows:[{values:[{userEnteredValue:{boolValue:completed}}]}],fields:'userEnteredValue'}},
      {updateCells:{start:{sheetId:REVIEW_SHEET_ID,rowIndex:row.rowIndex,columnIndex:data.auditByIndex},
        rows:[{values:[{...(completed?{userEnteredValue:{stringValue:actor.id}}:{}),note}]}],fields:'userEnteredValue,note'}}
    ]})});
    return async(confirmed,index)=>{
      const range=tab+'!'+columnLetter(index)+(confirmed.rowIndex+1);
      const params=new URLSearchParams({ranges:range,fields:'sheets(properties(sheetId),data(startRow,startColumn,rowData(values(note))))'});
      const evidence=await request('?'+params);
      const sheet=evidence.sheets?.find(s=>s.properties?.sheetId===REVIEW_SHEET_ID);
      const cell=sheet?.data?.find(d=>(d.startRow??0)===confirmed.rowIndex&&(d.startColumn??0)===index)?.rowData?.[0]?.values?.[0];
      if(cell?.note!==note)throw reviewError(409,'Google Sheets не підтвердив ідентифікатор події аудиту.');
    };
  },{detailTtl:10000,activity,readOriginals});
}
function projectReviewColumns(cols,auditIndex,auditByIndex=null){
    const rows=[],ids=new Set();
    for(let i=0;i<cols.local_id.length;i++){
      const raw=cols.local_id[i];
      if(raw===undefined||raw==='') {
        if(REVIEW_KEYS.some(key=>key!=='local_id'&&cols[key][i]!==undefined&&cols[key][i]!==''))throw reviewError(503,'Рядок без local_id.');
        continue;
      }
      const id=String(raw);
      if(!validReviewId(id)||ids.has(id))throw reviewError(503,'Некоректний або дубльований local_id.');
      ids.add(id);
      const audit=cols.audit[i];
      if(audit!==true&&audit!==false&&audit!==undefined&&audit!=='')throw reviewError(503,'Некоректне значення audit.');
      const ua=textValue(cols.new_description_ua[i]),ru=textValue(cols.new_description_ru[i]);
      const metadata=Object.fromEntries(METADATA.map(key=>[key==='name'?'nameRu':key,String(cols[key]?.[i]??'')]));
      rows.push({metadata,originalUa:textValue(cols.description_ua?.[i]),originalRu:textValue(cols.description?.[i]),
        id,rowIndex:i+1,name:String(cols.name_ua[i]??''),etalonId:String(cols.etalon_id[i]??''),
        productUrl:safeProductUrl(cols.product_url[i]),available:cols.available[i]===true,
        level:textValue(cols.violation_level[i]),ua,ru,ready:Boolean(ua.trim()&&ru.trim()),completed:audit===true,auditBy:String(cols.audit_by?.[i]??'')});
    }
    return {rows,auditIndex,auditByIndex};
}
function p0Reason(...values){
  for(const value of values){const hit=getSafetyIssue(safetyVisibleText(value));if(hit)return hit.reason;}
  return '';
}
function createReviewOperations(load,writeAudit,{detailTtl=0,activity,readOriginals}={}){
  let queue=Promise.resolve(), pending=null, cached=null, generation=0;
  function invalidate(){generation++;cached=null;pending=null;}
  function read(allowCached=false){
    if(allowCached&&cached&&Date.now()<cached.until)return Promise.resolve(cached.data);
    if(pending)return pending;
    const started=generation;
    const task=load().then(data=>{if(detailTtl&&started===generation)cached={data,until:Date.now()+detailTtl};return data;}).finally(()=>{if(pending===task)pending=null;});
    pending=task;return task;
  }
  const find=(data,id)=>{
    if(!validReviewId(id))throw reviewError(400,'Некоректний local_id.');
    const row=data.rows.find(item=>item.id===id);
    if(!row)throw reviewError(404,'Товар відсутній у таблиці.');
    return row;
  };
  return {
    async snapshot({continuation=false}={}){
      const {rows,auditByIndex}=await read(continuation);
      return {writable:Boolean(writeAudit&&activity&&auditByIndex!==null),completed:rows.filter(r=>r.completed).map(r=>r.id),rows:rows.map(({metadata,id,name,etalonId,productUrl,available,level,ready,ua,ru})=>({
        ...metadata,ids:[id],name,etalonId,productUrl,available,level,ready,hasUa:Boolean(ua.trim()),hasRu:Boolean(ru.trim()),
        ...(p0Reason(name,metadata.nameRu)?{safetyReason:p0Reason(name,metadata.nameRu)}:{})
      }))};
    },
    async originals(id){
      if(!validReviewId(id))throw reviewError(400,'Некоректний local_id.');
      const row=find(await read(true),id);
      if(readOriginals)return readOriginals(row);
      const {originalUa,originalRu}=row;
      return {id,originalUa,originalRu};
    },
    async detail(id){
      const row=find(await read(true),id),{ua,ru}=row;
      const originals=readOriginals?await readOriginals(row):row;
      const safetyReason=p0Reason(row.name,row.metadata.nameRu,ua,ru,originals.originalUa,originals.originalRu);
      return {id,ua,ru,...(safetyReason?{safetyReason}:{})};
    },
    set(id,completed,actor){
      if(!validReviewId(id)||typeof completed!=='boolean')throw reviewError(400,'Неправильний local_id або стан галочки.');
      if(!writeAudit||!activity)throw reviewError(503,'Запис audit потребує Service Account і журналу дій.');
      if(!actor?.id||!['admin','editor'].includes(actor.role))throw reviewError(403,'Для запису потрібен підтверджений акаунт.');
      const next=queue.then(async()=>{
        invalidate();
        const data=await load(),row=find(data,id);
        if(completed&&!row.ready)throw reviewError(409,'Спочатку підготуйте обидва описи.');
        if(completed){
          const originals=readOriginals?await readOriginals(row):row;
          const reason=p0Reason(row.name,row.metadata.nameRu,row.ua,row.ru,originals.originalUa,originals.originalRu);
          if(reason)throw reviewError(409,reason);
        }
        if(row.completed===completed)return;
        if(data.auditByIndex===null)throw reviewError(503,'Не налаштовано колонку audit_by.');
        try{
          await activity.run(actor,{module:'catalog-review',action:completed?'catalog.audit.set':'catalog.audit.clear',entityId:id,changes:{audit:completed}},async eventId=>{
            const verifyEvent=await writeAudit(row,completed,data,actor,eventId);
            const fresh=await load(),confirmed=find(fresh,id);
            if(confirmed.completed!==completed||confirmed.auditBy!==(completed?actor.id:''))
              throw reviewError(409,'Google Sheets не підтвердив audit та автора.');
            await verifyEvent(confirmed,fresh.auditByIndex);
          });
        }finally{invalidate();}
      });
      queue=next.catch(()=>{});
      return next;
    }
  };
}


// Only the explicitly link-readable audit book; no public writer or other book.
export function createPublicReviewStore({fetcher=globalThis.fetch}={}){
  let pending=null;
  const load=()=>{
    if(pending)return pending;
    pending=(async()=>{
      const url=new URL('https://docs.google.com/spreadsheets/d/'+REVIEW_SPREADSHEET_ID+'/export');
      url.searchParams.set('format','csv');
      url.searchParams.set('gid',String(REVIEW_SHEET_ID));
      const response=await fetcher(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(60000)});
      if(!response.ok||!/^((text|application)\/csv|application\/octet-stream)(?:;|$)/i.test(response.headers.get('content-type')??''))
        throw reviewError(503,'Не вдалося прочитати CSV таблиці «Перевірка текстів».');
      // One export keeps identities, descriptions and audit aligned even if
      // columns are reordered. Keep long text out of the snapshot.
      const rows=parseSheetCsv(await response.text(),{maxChars:48_000_000});
      if(rows.length>10000)throw reviewError(503,'Перевищено ліміт рядків таблиці.');
      const keys=reviewKeys(rows[0],true);
      const schema=resolveSheetColumns(rows[0],keys,{allowUnknown:true});
      const cols=Object.fromEntries(keys.map(key=>[key,rows.slice(1).map(row=>row[schema.index(key)]??'')]));
      const bool=(value)=>{
        const s=String(value).trim().toUpperCase();
        if(s==='TRUE')return true;
        if(s==='FALSE')return false;
        if(!s)return '';
        throw reviewError(503,'Некоректне булеве значення таблиці.');
      };
      cols.audit=cols.audit.map(bool);cols.available=cols.available.map(bool);
      return projectReviewColumns(cols,schema.index('audit'));
    })().finally(()=>{pending=null;});
    return pending;
  };
  return createReviewOperations(load,null);
}
