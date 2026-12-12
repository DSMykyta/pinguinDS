/**
 * ╔ PINGUIN NEXT — HOSTED SHEETS
 * ╠ ПРИЗНАЧЕННЯ: Спільний авторизований transport для hosted API.
 * ║ ЗАЛЕЖНОСТІ: account session, sheet transport, glossary source.
 * ║ ПУБЛІЧНИЙ API: createHostedSheetsHandler().
 * ║ ПРИНЦИП: Лише allowlist; запис із серверною роллю та явним прапорцем, без public fallback.
 * ╚
 */
import { session as accountSession } from '../auth/session.js';
import { sameOrigin, sendJson } from '../auth/handler.js';
import { createServiceAccountToken, createGlossarySource } from './glossary-source.js';
import { createSheetTransport } from './sheet-transport.js';
import { createGlossaryWriter } from './glossary-writer.js';
import { createSheetsActivityAudit } from './activity-audit.js';
import { resolveSheetOperation } from '../../src/core/sheet-access.js';
import { E_ADDITIVE_GUIDE_ID } from '../../src/core/e-additives.js';

export function createHostedSheetsHandler(kind,{environment=process.env,session=accountSession,
  getAccessToken=createServiceAccountToken(environment),fetcher=globalThis.fetch,
  getDocumentAccessToken=createServiceAccountToken(environment,fetcher,{scope:'https://www.googleapis.com/auth/documents.readonly'}),
  getWriteAccessToken=createServiceAccountToken(environment,fetcher,{scope:'https://www.googleapis.com/auth/spreadsheets'}),
  activity=createSheetsActivityAudit({getAccessToken:getWriteAccessToken,fetcher})}={}) {
  const authorize = account => ['admin','editor','viewer'].includes(account?.role);
  const options = {mode:'authenticated',environment,authorize,getAccessToken,fetcher};
  const transport = createSheetTransport(options);
  const glossary = createGlossarySource(options);
  const authorizeWrite = account => ['admin','editor'].includes(account?.role);
  const writer = kind==='glossary'?createGlossaryWriter({environment,authorize:authorizeWrite,getAccessToken:getWriteAccessToken,fetcher,activity}):null;
  return async (req,res) => {
    const writing = req.method === 'POST' && kind === 'glossary';
    if (req.method !== 'GET' && !writing) return sendJson(res,405,{error:'Method not allowed'});
    if (writing && (!sameOrigin(req) || !/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')))
      return sendJson(res,403,{error:'Forbidden'});
    try {
      const account = await session.read(req,res);
      if (!account) return sendJson(res,401,{error:'Authentication required'});
      if (!authorize(account)) return sendJson(res,403,{error:'Insufficient permissions'});
      if (writing) {
        if (!authorizeWrite(account) || environment.GLOSSARY_WRITE_ENABLED !== '1')
          return sendJson(res,403,{error:'Запис не налаштовано або заборонено.'});
        let payload;
        try {
          const body=typeof req.body==='string'?req.body:JSON.stringify(req.body);
          if (!body || Buffer.byteLength(body)>64000) return sendJson(res,413,{error:'Завеликий запит.'});
          payload=JSON.parse(body);
        } catch { return sendJson(res,400,{error:'Некоректний JSON.'}); }
        if (!payload || typeof payload!=='object' || Array.isArray(payload) ||
          !['add','edit','delete','editServingForm','editEAdditive'].includes(payload.action))
          return sendJson(res,400,{error:'Невідома операція.'});
        const result=await writer(account,payload);
        if (result.snapshot) glossary.acceptSnapshot(result.snapshot);
        return sendJson(res,200,result);
      }
      if (kind === 'glossary') return sendJson(res,200,await glossary(account,{force:req.headers['x-pg-refresh']==='1'}));
      const key = new URL(req.url,'https://localhost').searchParams.get('source');
      // Fixed document identity; the existing session guard above applies.
      // No arbitrary Drive document ID, HTML or public fallback.
      if(key==='eAdditiveGuide'){
        const token=await getDocumentAccessToken();
        const response=await fetcher('https://docs.googleapis.com/v1/documents/'+E_ADDITIVE_GUIDE_ID,{
          headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),
        });
        if(!response.ok)throw new Error('Google Docs unavailable');
        const doc=await response.json();
        const paragraphs=(doc.body?.content??[]).flatMap(item=>{
          const p=item.paragraph;
          if(!p)return [];
          const text=(p.elements??[]).map(e=>e.textRun?.content??'').join('').trim();
          return text?[{text,heading:/^(TITLE|HEADING_[1-6])$/.test(p.paragraphStyle?.namedStyleType??'')}]:[];
        });
        if(!paragraphs.length||paragraphs.length>500||paragraphs.reduce((n,p)=>n+p.text.length,0)>50000)
          throw new Error('Invalid guide');
        return sendJson(res,200,{paragraphs});
      }
      try { resolveSheetOperation(key); } catch { return sendJson(res,404,{error:'Unsupported sheet source'}); }
      return sendJson(res,200,await transport.read(key,account));
    } catch (error) {
      if (writing && [400,403,409,503].includes(error?.status))
        return sendJson(res,error.status,{error:error.message});
      return sendJson(res,503,{error:'Google Sheets unavailable',retryable:false,reason:'Авторизоване джерело недоступне.'});
    }
  };
}
