/**
 * ╔ PINGUIN NEXT — AUTH HANDLER
 * ╠ ПРИЗНАЧЕННЯ: Вхід, перевірка сесії, вихід.
 * ║ ЗАЛЕЖНОСТІ: account session.
 * ║ ПУБЛІЧНИЙ API: createAuthHandler().
 * ║ ПРИНЦИП: Same-origin, обмежені запити, секрети не повертаються в клієнт.
 * ╚
 */
import { session as defaultSession } from './session.js';
import { canMutate } from '../../src/core/access-policy.js';
import { createAccounts } from './accounts.js';

export function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','private, no-store');
  res.end(JSON.stringify(data));
}
export function sameOrigin(req) {
  return typeof req.headers?.host === 'string' && req.headers.origin === 'https://' + req.headers.host &&
    (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin');
}
export function createAuthHandler({ session=defaultSession, accounts=createAccounts(), now=Date.now }={}) {
  const attempts = new Map();
  return async function auth(req,res) {
    if (req.method !== 'POST') return sendJson(res,405,{error:'Method not allowed'});
    if (!sameOrigin(req) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return sendJson(res,403,{error:'Forbidden'});
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(res,400,{error:'Invalid request'});
      if (body.action === 'logout') { session.clear(res); return sendJson(res,200,{success:true}); }
      if (body.action === 'verify') {
        const user = await session.read(req,res);
        if (!user) { session.clear(res); return sendJson(res,401,{error:'Authentication required'}); }
        return sendJson(res,200,{user});
      }
      if (['listUsers','createUser','updateName','setUserStatus'].includes(body.action)) {
        const actor=await session.read(req,res);
        if(!actor)return sendJson(res,401,{error:'Authentication required'});
        if(body.action==='updateName'?!canMutate(actor.role):actor.role!=='admin')return sendJson(res,403,{error:'Forbidden'});
        const allowed=body.action==='listUsers'?['action']:body.action==='createUser'?['action','draft']:body.action==='setUserStatus'?['action','id','enabled']:['action','display_name'];
        if(Object.keys(body).some(k=>!allowed.includes(k)))return sendJson(res,400,{error:'Invalid request'});
        if(body.action==='listUsers')return sendJson(res,200,{users:await accounts.listUsers(actor),currentUserId:actor.id});
        if(body.action==='createUser')return sendJson(res,201,{user:await accounts.createUser(actor,body.draft)});
        if(body.action==='setUserStatus')return sendJson(res,200,{user:await accounts.setUserStatus(actor,body.id,body.enabled)});
        return sendJson(res,200,{user:await accounts.updateName(actor,body.display_name)});
      }
      if (body.action !== 'login' || typeof body.username !== 'string' || typeof body.password !== 'string' ||
        !body.username.trim() || !body.password || body.username.length > 128 || body.password.length > 256) return sendJson(res,400,{error:'Invalid credentials'});
      const time=now();
      for (const [key,value] of attempts) if (value.until <= time) attempts.delete(key);
      const ip = String(req.headers['x-real-ip'] ?? req.socket?.remoteAddress ?? 'unknown');
      const key = ip + ':' + body.username.trim().toLowerCase();
      const previous = attempts.get(key);
      if (previous?.count >= 8 || (!previous && attempts.size >= 10000)) return sendJson(res,429,{error:'Too many attempts'});
      const attempt = previous ?? {count:0,until:time+15*60*1000};
      attempt.count++; attempts.set(key,attempt);
      const user = await session.login(body.username,body.password,res);
      if (!user) return sendJson(res,401,{error:'Invalid username or password'});
      attempts.delete(key);
      return sendJson(res,200,{user});
    } catch (error) {
      if([400,401,403,409].includes(error?.accountStatus))return sendJson(res,error.accountStatus,{error:error.message});
      if(error?.status===503&&['Журнал дій недоступний. Зміна не виконана.','Дані змінено, але журнал не підтвердив завершення. Оновіть стан.'].includes(error.message))return sendJson(res,503,{error:error.message});
      // Only fixed, non-sensitive classifications reach runtime logs.
      // Never log credentials, sheet values, error stacks or token bodies.
      const reason = ({
        'Invalid Users response':'users-response',
        'Invalid Users identity':'users-identity',
        'Invalid Users security schema':'users-security-schema',
        'Users source not configured':'users-config',
        'Users source unavailable':'users-read',
        'Users write unavailable':'users-write',
        'Users write schema unavailable':'users-write-schema',
        'Google credentials not configured':'google-config',
        'Google authorization failed':'google-authorization',
        'Invalid Google token response':'google-token-response',
        'JWT not configured':'jwt-config',
        'Data in unnamed sheet column':'users-unnamed-column',
      })[error?.message];
      console.warn('Auth unavailable:', typeof reason==='string' ? reason : 'unclassified');
      return sendJson(res,503,{error:'Authentication service unavailable'});
    }
  };
}
