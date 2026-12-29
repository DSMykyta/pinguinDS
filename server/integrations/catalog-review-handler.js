/**
 * ╔ PINGUIN NEXT — CATALOG REVIEW ENDPOINT
 * ╠ ПРИЗНАЧЕННЯ: Читає й змінює галочки, захищає запити запису.
 * ║ ЗАЛЕЖНОСТІ: ReviewStore, Node HTTP.
 * ║ ПУБЛІЧНИЙ API: serveReviewCompletion().
 * ║ ПРИНЦИП: Допускає лише запити зі свого сайту та булеві значення.
 * ╚
 */
import { createHash } from 'node:crypto';
import { completedIds, reviewError } from './catalog-review-store.js';

export async function serveReviewCompletion(req, res, { store, origin, authorize }) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  const send = (status, data) => { res.statusCode = status; res.end(JSON.stringify(data)); };
  if (!store || !origin) return send(503, { error: 'Спільне збереження не підключено.' });
  const site = req.headers['sec-fetch-site'];
  if ((site && site !== 'same-origin' && site !== 'none') ||
      (req.headers.origin && req.headers.origin !== origin)) return send(403, { error: 'Доступ заборонено.' });
  try {
    const principal=authorize?await authorize(req,res):null;
    if (authorize && !principal) return send(403, { error: 'Доступ заборонено.' });
    if (req.method === 'GET') {
      const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
      const id = params.get('id');
      if (id !== null && params.get('original') === '1' && store.originals) return send(200, await store.originals(id));
      if (id !== null && store.detail) return send(200, await store.detail(id));
      if(!store.snapshot)return send(200,{completed:completedIds(await store.read())});
      const cursor=params.get('cursor');
      const data=await store.snapshot({continuation:Boolean(cursor)});
      if(!params.has('paged'))return send(200,data);
      // Reject mixed snapshots when different instances serve consecutive pages.
      const digest=createHash('sha256').update(JSON.stringify(data)).digest('hex');
      const start=cursor?Number(cursor.split('.')[1]):0;
      if(cursor&&(cursor!==digest+'.'+start||!Number.isSafeInteger(start)||start<=0||start>=data.rows.length))
        return send(409,{error:'Таблиця змінилася під час завантаження. Оновіть дані.'});
      let end=start,bytes=0;
      while(end<data.rows.length){
        bytes+=Buffer.byteLength(JSON.stringify(data.rows[end]))+1;
        if(bytes>3000000&&end>start)break;
        end++;
      }
      return send(200,{...data,rows:data.rows.slice(start,end),next:end<data.rows.length?digest+'.'+end:null});
    }
    if (req.method !== 'PUT') return send(405, { error: 'Непідтримувана дія.' });
    if (req.headers.origin !== origin ||
        !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
      return send(403, { error: 'Доступ заборонено.' });
    }
    let payload = req.body;
    if (payload === undefined || typeof payload === 'string') {
      if (payload === undefined) {
        const parts = [];
        let size = 0;
        for await (const part of req) {
          const bytes = Buffer.from(part);
          size += bytes.length;
          if (size > 1024) throw reviewError(413, 'Завеликий запит.');
          parts.push(bytes);
        }
        payload = Buffer.concat(parts).toString('utf8');
      }
      if (Buffer.byteLength(payload) > 1024) throw reviewError(413, 'Завеликий запит.');
      try { payload = JSON.parse(payload); }
      catch { throw reviewError(400, 'Неправильний JSON.'); }
    }
    if (!payload || typeof payload !== 'object' || Object.keys(payload).length !== 2 ||
        !Object.hasOwn(payload, 'id') || !Object.hasOwn(payload, 'completed')) {
      throw reviewError(400, 'Потрібні лише ID та стан галочки.');
    }
    await store.set(payload.id, payload.completed,typeof principal==='object'?principal:null);
    return send(200, { id: payload.id, completed: payload.completed });
  } catch (error) {
    return send(error.status ?? 503, { error: error.status ? error.message : 'Не вдалося звернутися до сховища.' });
  }
}
