/* GET /api/health – tells the app which services are switched on.
   Never returns keys, only true/false and language lists. */
import { send } from './_util.js';
import { languages } from './_bhashini.js';

export default async function handler(req, res) {
  let langs = { translate: false, tts: false, asr: false };
  try { langs = await languages(); } catch (e) {}
  send(res, 200, { gemini: !!(process.env.GEMINI_API_KEY || '').trim(), ...langs, v: '2.0' });
}
