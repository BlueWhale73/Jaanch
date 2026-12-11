/* POST /api/translate  { source:'en', target:'ta', texts:[...] } → { texts:[...] } */
import { send, body, onlyPost } from './_util.js';
import { translate, configured } from './_bhashini.js';

const CODES = new Set(['as','bn','brx','doi','gu','hi','kn','ks','gom','mai','ml','mni','mr','ne','or','pa','sa','sat','sd','ta','te','ur','en']);

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return;
  if (!configured()) return send(res, 503, { error: 'Bhashini is not set up' });
  const b = await body(req);
  const src = b.source || 'en', tgt = b.target;
  if (!CODES.has(src) || !CODES.has(tgt)) return send(res, 400, { error: 'bad language' });
  const texts = (Array.isArray(b.texts) ? b.texts : []).slice(0, 40).map(t => String(t).slice(0, 600));
  if (!texts.length) return send(res, 200, { texts: [] });
  try { send(res, 200, { texts: await translate(texts, src, tgt) }); }
  catch (e) { send(res, 502, { error: e.message }); }
}
