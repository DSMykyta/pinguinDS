/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LOCAL GLOSSARY DEVELOPMENT
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Локальна серверна інтеграція для dev/preview.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: Vite config.
 * ║ ПРИНЦИП: Server only, fail closed.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { defineConfig, loadEnv } from 'vite';
import { createGlossarySource,createServiceAccountToken } from './server/integrations/glossary-source.js';
import { createGlossaryWriter } from './server/integrations/glossary-writer.js';
import { createSheetTransport } from './server/integrations/sheet-transport.js';
import { createLocalReviewStore,createSheetsReviewStore,createPublicReviewStore } from './server/integrations/catalog-review-store.js';
import { serveReviewCompletion } from './server/integrations/catalog-review-handler.js';
import { createSheetsActivityAudit } from './server/integrations/activity-audit.js';
import { SHEETS_ACCESS_MODE } from './src/core/sheet-access.js';
import { isWorkPreview } from './server/integrations/release-mode.js';
import { createLocalApiProxy,verifyLocalApiSession } from './server/integrations/local-api-proxy.js';

const loopback=address=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
const localHost=host=>/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host??'');
function glossaryPlugin(environment, uiTest, localWork){
  const proxy = createLocalApiProxy();
  const hasReviewCredentials=Boolean(environment.GOOGLE_APPLICATION_CREDENTIALS||
    environment.GOOGLE_SERVICE_ACCOUNT_EMAIL&&environment.GOOGLE_PRIVATE_KEY);
  const reviewToken=createServiceAccountToken(environment,globalThis.fetch,{scope:'https://www.googleapis.com/auth/spreadsheets'});
  const reviewStore=uiTest?createLocalReviewStore():localWork&&!hasReviewCredentials?createPublicReviewStore():
    createSheetsReviewStore({getAccessToken:reviewToken,activity:createSheetsActivityAudit({getAccessToken:reviewToken})});
  const authorize=principal=>principal?.local===true;
  const read=createGlossarySource({environment,authorize,mode:'public'});
  const write=createGlossaryWriter({environment,authorize,getAccessToken:createServiceAccountToken(environment,globalThis.fetch,{scope:'https://www.googleapis.com/auth/spreadsheets'})});
  const transportOptions={environment,authorize,mode:'public',getAccessToken:createServiceAccountToken(environment)};
  const transport=createSheetTransport(transportOptions);
  function install(server){
    server.middlewares.use(async(req,res,next)=>{
      const url=new URL(req.url??'/', 'http://localhost');
      if(localWork && (!loopback(req.socket.remoteAddress)||!localHost(req.headers.host))){
        res.statusCode=403;res.end('Local work is loopback only');return;
      }
      if (url.pathname === '/api/catalog-review-completion') {
        const local = loopback(req.socket.remoteAddress) && localHost(req.headers.host);
        let actor=null;
        const scopedStore=uiTest?reviewStore:{
          snapshot:async options=>{const data=await reviewStore.snapshot(options);return {...data,writable:data.writable&&['admin','editor'].includes(actor?.role)};},
          originals:id=>reviewStore.originals(id),
          detail:id=>reviewStore.detail(id),
          set:(id,completed,principal)=>reviewStore.set(id,completed,principal)
        };
        return serveReviewCompletion(req, res, {
          store: local ? scopedStore : null,
          authorize: uiTest ? undefined : async (request,response)=>{
            actor=await verifyLocalApiSession(request,response);
            if(request.method==='GET'&&localWork)return actor||true;
            return (request.method==='GET'?['admin','editor','viewer'].includes(actor?.role):['admin','editor'].includes(actor?.role))?actor:false;
          },
          origin: local ? (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host : null,
        });
      }
      // Local work can read only the same public allowlist as UI-test. All
      // privileged operations retain the authenticated production proxy.
      if (!uiTest && (!localWork || req.method!=='GET' || url.searchParams.get('source')==='eAdditiveGuide')) return proxy(req,res,next);
      if(!['/api/glossary','/api/sheets-read'].includes(url.pathname))return next();
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
      const writing=req.method==='POST'&&url.pathname==='/api/glossary';
      if(req.method!=='GET'&&!writing)return send(405,{error:'method'});
      if(!loopback(req.socket.remoteAddress)||!localHost(req.headers.host)||
        (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host&&req.headers.origin!=='https://'+req.headers.host)||
        (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site'])))
        return send(403,{error:'forbidden'});
      if(writing){
        if(environment.GLOSSARY_WRITE_ENABLED!=='1')return send(403,{error:'Запис вимкнено. У терміналі проєкту виконайте npm run glossary:connect -- --write та перезапустіть сервер.'});
        if(!req.headers.origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return send(403,{error:'forbidden'});
        try{
          const chunks=[];let size=0;
          for await(const chunk of req){
            size+=chunk.length;
            if(size>64000)return send(413,{error:'Завеликий запит.'});
            chunks.push(chunk);
          }
          const request=JSON.parse(Buffer.concat(chunks).toString('utf8'));
          const result=await write({local:true},request);
          if(result.snapshot)read.acceptSnapshot(result.snapshot);
          return send(200,result);
        }catch(error){
          return send(error.status??400,{error:error.status?error.message:'Не вдалося виконати запис у Google Sheets.'});
        }
      }
      if(SHEETS_ACCESS_MODE==='authenticated'&&!environment.SPREADSHEET_ID_TRANSLATIONS&&url.pathname==='/api/glossary')return send(200,{available:false,reason:'not-configured'});
      try{
        if(url.pathname==='/api/sheets-read'){
          // The dev client receives updated modules via HMR. Resolve the same
          // transport through Vite's server module graph, not a frozen copy
          // in its bundled config, so both sides share the current allowlist.
          const reader=typeof server.ssrLoadModule==='function'
            ?(await server.ssrLoadModule('/server/integrations/sheet-transport.js')).createSheetTransport(transportOptions)
            :transport;
          return send(200,await reader.read(url.searchParams.get('source'),{local:true}));
        }
        return send(200,await read({local:true},{force:req.headers['x-pg-refresh']==='1'}));
      }
      catch(error){
        // Do not log credentials or downloaded data. The class of failure is
        // needed to diagnose access, HTTP errors and invalid schema separately.
        const message=String(error?.message??'');
        // A stale Vite process may still have the previous allowlist after a pull.
        // Report the specific condition; never disguise it as a network outage.
        if(url.pathname==='/api/sheets-read'&&message==='Unsupported sheet read operation')
          return send(404,{error:'unsupported-source',reason:'Локальний сервер не розпізнав джерело. Оновіть work та перезапустіть npm run dev.',retryable:false});
        const reason=/Google Sheets public transport unavailable(?: \([A-Z_a-z0-9]+\))?/.exec(message)?.[0]??/Public Google Sheets read failed: \d+/.exec(message)?.[0]??
          (/Expected public CSV/.test(message)?'Expected public CSV':/Invalid glossary|Conflicting serving|Duplicate template|Invalid template|Correction collides|Conflicting glossary correction|Invalid serving form|Invalid invariant|Conflicting registry|Duplicate registry/.test(message)?'Invalid glossary schema':/range|CSV/i.test(message)?'Invalid CSV or range':'Google Sheets network or configuration error');
        const source=url.pathname==='/api/glossary'?'glossary':url.searchParams.get('source')==='translationEAdditives'?'EAdditives':'sheet';
        console.warn(source+' unavailable:',reason);
        return send(503,{error:'unavailable',reason,retryable:error.retryable===true});
      }
    });
  }
  return {name:'pg-local-glossary',configureServer:install,configurePreviewServer:install};
}
export default defineConfig(({mode,command})=>{
  const environment={...loadEnv(mode,process.cwd(),''),...process.env};
  const workPreview=isWorkPreview(environment);
  const release=mode==='release'||(mode==='production'&&!workPreview);
  const uiTest=command==='serve' && mode==='ui-test' && !environment.VERCEL;
  const localWork=command==='serve' && mode==='development' && !environment.VERCEL;
  return {define:{__PG_RELEASE__:JSON.stringify(release),__PG_UI_TEST__:JSON.stringify(uiTest),__PG_LOCAL_WORK__:JSON.stringify(localWork)},server:localWork?{host:'127.0.0.1'}:undefined,plugins:environment.VERCEL?[]:[glossaryPlugin(environment,uiTest,localWork)]};
});
