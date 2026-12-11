/* POST /api/tts  { lang:'hi', text:'...', gender:'female' } → { audio:<base64>, format:'wav' } */
import { send, body, onlyPost } from './_util.js';
import { tts, configured } from './_bhashini.js';

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return;
  if (!configured()) return send(res, 503, { error: 'Bhashini is not set up' });
  const b = await body(req);
  const text = String(b.text || '').trim().slice(0, 600);
  if (!text || !/^[a-z]{2,3}$/.test(b.lang || '')) return send(res, 400, { error: 'need lang and text' });
  try { send(res, 200, await tts(text, b.lang, b.gender)); }
  catch (e) { send(res, 502, { error: e.message }); }
}
