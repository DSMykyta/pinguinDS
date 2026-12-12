/**
 * ╔ PINGUIN NEXT — CATALOG REVIEW ENDPOINT
 * ╠ ПРИЗНАЧЕННЯ: Читає й змінює галочки, захищає запити запису.
 * ║ ЗАЛЕЖНОСТІ: ReviewStore, Node HTTP.
 * ║ ПУБЛІЧНИЙ API: serveReviewCompletion().
 * ║ ПРИНЦИП: Допускає лише запити зі свого сайту та булеві значення.
 * ╚
 */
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
      const id = new URL(req.url ?? '/', 'http://localhost').searchParams.get('id');
      if (id !== null && store.detail) return send(200, await store.detail(id));
      return send(200, store.snapshot ? await store.snapshot() : { completed: completedIds(await store.read()) });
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
