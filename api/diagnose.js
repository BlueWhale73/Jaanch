/* ------------------------------------------------------------------
   POST /api/diagnose — crop photo / description → likely problem.

   Uses Google Gemini (key in Vercel env GEMINI_API_KEY). The model
   may only pick from the app's own pest/disease list for that crop,
   plus one free-text "other". It is told never to name chemicals or
   doses: all advice shown to the farmer comes from Jaanch's own,
   reviewable guide, not from the model.
   ------------------------------------------------------------------ */
import { send, body, onlyPost } from './_util.js';

const MODELS = () => [process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash'].filter(Boolean);

const LANG_NAMES = { hi: 'Hindi', en: 'English', pa: 'Punjabi', gu: 'Gujarati', mr: 'Marathi', bn: 'Bengali', or: 'Odia', as: 'Assamese', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', ml: 'Malayalam', ur: 'Urdu', ks: 'Kashmiri', sd: 'Sindhi', ne: 'Nepali', mai: 'Maithili', doi: 'Dogri', gom: 'Konkani', sa: 'Sanskrit', brx: 'Bodo', sat: 'Santali', mni: 'Manipuri' };

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    status: { type: 'STRING', enum: ['ok', 'unclear', 'not_plant', 'healthy'] },
    matches: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, confidence: { type: 'NUMBER' }, why: { type: 'STRING' } }, required: ['id', 'confidence', 'why'] } },
    other: { type: 'OBJECT', nullable: true, properties: { name: { type: 'STRING' }, why: { type: 'STRING' } } },
    advice: { type: 'STRING' }
  },
  required: ['status', 'matches', 'advice']
};

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return;
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return send(res, 503, { error: 'AI is not set up (GEMINI_API_KEY missing)' });

  const b = await body(req);
  const cands = (Array.isArray(b.candidates) ? b.candidates : []).slice(0, 40)
    .map(c => ({ id: String(c.id).slice(0, 60), name: String(c.name || '').slice(0, 80), signs: String(c.signs || '').slice(0, 300) }));
  const note = String(b.description || '').slice(0, 800);
  const img = typeof b.image === 'string' ? b.image : null;
  if (!img && note.length < 4) return send(res, 400, { error: 'Send a photo or a description' });
  if (img && img.length > 4_000_000) return send(res, 413, { error: 'Photo too large' });
  const crop = (b.crop && b.crop.en) || 'crop';
  const lang = LANG_NAMES[b.lang] || 'Hindi';

  const prompt = [
    'You help small farmers in ' + (b.place || 'Jhunjhunu, Rajasthan, India') + ' find out what is wrong with their crop.',
    'Crop: ' + crop + '. Month: ' + (b.month || '?') + '.',
    note ? 'What the farmer says: "' + note + '"' : 'The farmer gave no description.',
    img ? 'A photo of the plant is attached.' : 'There is no photo – decide only from the description.',
    '',
    'Known problems for this crop (id: name – signs):',
    ...cands.map(c => '- ' + c.id + ': ' + c.name + ' – ' + c.signs),
    '',
    'Rules:',
    '1. Pick up to 3 ids from the list above that best fit. Give confidence 0 to 1. Be honest: if the signs are weak, use low numbers.',
    '2. If what you see is clearly something NOT in the list, put its common name in other.name (local name in brackets if you know it) and why in other.why. Otherwise other = null.',
    '3. status: "unclear" if the photo is too blurry, dark or far; "not_plant" if it is not a crop plant; "healthy" if the plant looks healthy; else "ok".',
    '4. NEVER name any pesticide, chemical, brand or dose anywhere. The app gives treatment advice itself.',
    '5. "why" and "advice": one short, simple sentence each, max 20 words, written in ' + lang + ' for a farmer with little schooling.',
    '6. advice = what to look at next in the field to be more sure (no chemicals).'
  ].join('\n');

  const parts = [{ text: prompt }];
  if (img) parts.push({ inlineData: { mimeType: b.mime || 'image/jpeg', data: img } });
  const payload = { contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: SCHEMA } };

  let lastErr = null;
  for (const model of MODELS()) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(payload)
      });
      const j = await r.json();
      if (r.status === 404 || (r.status === 400 && /not found|not supported/i.test(JSON.stringify(j)))) { lastErr = model + ' unavailable'; continue; }
      if (!r.ok) throw new Error((j.error && j.error.message) || 'Gemini ' + r.status);
      const text = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('') || '';
      const out = JSON.parse(text);
      const ids = new Set(cands.map(c => c.id));
      const matches = (out.matches || []).filter(m => ids.has(m.id)).slice(0, 3)
        .map(m => ({ id: m.id, confidence: Math.max(0, Math.min(1, +m.confidence || 0)), why: String(m.why || '').slice(0, 200) }));
      const other = out.other && out.other.name ? { name: String(out.other.name).slice(0, 80), why: String(out.other.why || '').slice(0, 200) } : null;
      return send(res, 200, { status: out.status || 'ok', matches, other, advice: String(out.advice || '').slice(0, 220), model });
    } catch (e) { lastErr = e.message; }
  }
  send(res, 502, { error: lastErr || 'AI failed' });
}
