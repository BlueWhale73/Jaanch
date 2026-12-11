/* POST /api/asr  { lang:'hi', audio:<base64 wav 16 kHz mono> } → { text } */
import { send, body, onlyPost } from './_util.js';
import { asr, configured } from './_bhashini.js';

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return;
  if (!configured()) return send(res, 503, { error: 'Bhashini is not set up' });
  const b = await body(req);
  if (!b.audio || !/^[a-z]{2,3}$/.test(b.lang || '')) return send(res, 400, { error: 'need lang and audio' });
  if (b.audio.length > 3_000_000) return send(res, 413, { error: 'audio too long' });
  try { send(res, 200, { text: await asr(b.audio, b.lang) }); }
  catch (e) { send(res, 502, { error: e.message }); }
}
