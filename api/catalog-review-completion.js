/**
 * ╔ PINGUIN NEXT — HOSTED CATALOG REVIEW
 * ╠ ПРИЗНАЧЕННЯ: Спільні галочки у production та захищеному Vercel Preview.
 * ║ ЗАЛЕЖНОСТІ: Vercel Deployment Protection, Google Sheets ReviewStore.
 * ║ ПУБЛІЧНИЙ API: GET/PUT /api/catalog-review-completion.
 * ║ ПРИНЦИП: Реальна сесія, ролі та серверний Service Account.
 * ╚
 */
import { createSheetsReviewStore, reviewError } from '../server/integrations/catalog-review-store.js';
import { createServiceAccountToken } from '../server/integrations/glossary-source.js';
import { session } from '../server/auth/session.js';
import { createSheetsActivityAudit } from '../server/integrations/activity-audit.js';
import { serveReviewCompletion } from '../server/integrations/catalog-review-handler.js';

export function createHostedReviewHandler({environment=process.env,accountSession=session,
  getWriteToken=createServiceAccountToken(environment,globalThis.fetch,{scope:'https://www.googleapis.com/auth/spreadsheets'}),
  store=createSheetsReviewStore({getAccessToken:getWriteToken,activity:createSheetsActivityAudit({getAccessToken:getWriteToken})})}={}){
  return function handler(req,res){
    const host=req.headers.host,env=environment;
    const production=env.VERCEL_ENV==='production'&&env.VERCEL_GIT_COMMIT_REF==='main'&&
      typeof host==='string'&&['pinguin-v5.vercel.app','pinguinds.vercel.app',env.VERCEL_URL,env.VERCEL_BRANCH_URL].includes(host);
    const preview=env.VERCEL_ENV==='preview'&&env.CATALOG_REVIEW_SYNC_ENABLED==='1'&&env.VERCEL_GIT_COMMIT_REF==='work'&&
      typeof host==='string'&&host.endsWith('.vercel.app')&&[env.VERCEL_URL,env.VERCEL_BRANCH_URL].includes(host);
    const enabled=production||preview;
    let writable=false;
    const scopedStore={
      snapshot:async options=>{const data=await store.snapshot(options);return {...data,writable:writable&&data.writable};},
      originals:id=>store.originals(id),
      detail:id=>store.detail(id),
      set:(id,completed,actor)=>store.set(id,completed,actor)
    };
    return serveReviewCompletion(req,res,{
      store:enabled?scopedStore:null,
      authorize:async(request,response)=>{
        let account;
        try{account=await accountSession.read(request,response);}
        catch{throw reviewError(503,'Сервіс авторизації тимчасово недоступний. Повторіть дію.');}
        writable=['admin','editor'].includes(account?.role);
        return (request.method==='GET'?writable||account?.role==='viewer':writable)?account:false;
      },
      origin:enabled?'https://'+host:null
    });
  };
}
export default createHostedReviewHandler();
