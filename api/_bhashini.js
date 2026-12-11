/* ------------------------------------------------------------------
   Bhashini (Digital India BHASHINI, MeitY) client.

   Two ways to log in – set ONE in Vercel → Settings → Environment
   Variables:

   A) Classic ULCA keys (from bhashini.gov.in → profile → API key)
        BHASHINI_USER_ID
        BHASHINI_ULCA_API_KEY
        BHASHINI_PIPELINE_ID   (optional, default MeitY pipeline)
      We ask Bhashini which model serves each language, then call it.

   B) Inference key only (from the Bhashini developer dashboard)
        BHASHINI_INFERENCE_API_KEY
        BHASHINI_INFERENCE_URL (optional)
      We use the standard AI4Bharat service IDs below.

   Keys stay on the server. The browser only talks to /api/*.
   ------------------------------------------------------------------ */

const CONFIG_URL = 'https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline';
const DEFAULT_PIPELINE = '64392f96daac500b55c543cd';
const DEFAULT_INFER = 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';

const env = k => (process.env[k] || '').trim();
const classic = () => env('BHASHINI_USER_ID') && env('BHASHINI_ULCA_API_KEY');
const direct = () => env('BHASHINI_INFERENCE_API_KEY');
export const configured = () => !!(classic() || direct());

/* Fallback service IDs for mode B. */
const TTS_GROUP = {
  indo_aryan: ['hi', 'bn', 'gu', 'mr', 'or', 'pa', 'as', 'raj'],
  dravidian: ['ta', 'te', 'kn', 'ml'],
  misc: ['en', 'brx', 'mni']
};
const ttsService = l => {
  for (const g in TTS_GROUP) if (TTS_GROUP[g].includes(l)) return 'ai4bharat/indic-tts-coqui-' + g + '-gpu--t4';
  return null;
};

async function post(url, headers, body, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 20000);
  try {
    const r = await fetch(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json' }, headers), body: JSON.stringify(body), signal: ctl.signal });
    const text = await r.text();
    if (!r.ok) throw new Error('Bhashini ' + r.status + ': ' + text.slice(0, 200));
    return JSON.parse(text);
  } finally { clearTimeout(t); }
}

/* ---------- pipeline config (mode A), cached in memory ---------- */
const cache = new Map();

async function configFor(task, src, tgt) {
  const key = task + '|' + (src || '*') + '|' + (tgt || '');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.v;
  const lang = src ? { sourceLanguage: src } : undefined;
  if (lang && tgt) lang.targetLanguage = tgt;
  const body = {
    pipelineTasks: [lang ? { taskType: task, config: { language: lang } } : { taskType: task }],
    pipelineRequestConfig: { pipelineId: env('BHASHINI_PIPELINE_ID') || DEFAULT_PIPELINE }
  };
  const j = await post(CONFIG_URL, { userID: env('BHASHINI_USER_ID'), ulcaApiKey: env('BHASHINI_ULCA_API_KEY') }, body, 12000);
  const ep = j.pipelineInferenceAPIEndPoint || {};
  const v = {
    url: ep.callbackUrl || DEFAULT_INFER,
    auth: ep.inferenceApiKey ? { [ep.inferenceApiKey.name || 'Authorization']: ep.inferenceApiKey.value } : {},
    configs: ((j.pipelineResponseConfig || [])[0] || {}).config || []
  };
  cache.set(key, { at: Date.now(), v });
  return v;
}

async function route(task, src, tgt) {
  if (classic()) {
    const c = await configFor(task, src, tgt);
    const conf = c.configs[0];
    if (!conf) throw new Error('No Bhashini model for ' + task + ' ' + src + (tgt ? '→' + tgt : ''));
    return { url: c.url, auth: c.auth, serviceId: conf.serviceId, lang: conf.language || {}, genders: conf.supportedVoices || conf.voices || null };
  }
  const auth = { Authorization: env('BHASHINI_INFERENCE_API_KEY') };
  const url = env('BHASHINI_INFERENCE_URL') || DEFAULT_INFER;
  if (task === 'translation') return { url, auth, serviceId: env('BHASHINI_NMT_SERVICE') || 'ai4bharat/indictrans-v2-all-gpu--t4', lang: {} };
  if (task === 'tts') { const s = env('BHASHINI_TTS_SERVICE') || ttsService(src); if (!s) throw new Error('No TTS for ' + src); return { url, auth, serviceId: s, lang: {} }; }
  if (task === 'asr') { const s = env('BHASHINI_ASR_SERVICE'); if (!s) throw new Error('Set BHASHINI_ASR_SERVICE for speech input'); return { url, auth, serviceId: s, lang: {} }; }
  throw new Error('bad task');
}

const langObj = (r, src, tgt) => {
  const o = { sourceLanguage: src };
  if (r.lang.sourceScriptCode) o.sourceScriptCode = r.lang.sourceScriptCode;
  if (tgt) { o.targetLanguage = tgt; if (r.lang.targetScriptCode) o.targetScriptCode = r.lang.targetScriptCode; }
  return o;
};

export async function translate(texts, src, tgt) {
  const r = await route('translation', src, tgt);
  const j = await post(r.url, r.auth, {
    pipelineTasks: [{ taskType: 'translation', config: { language: langObj(r, src, tgt), serviceId: r.serviceId } }],
    inputData: { input: texts.map(source => ({ source })) }
  }, 25000);
  const out = ((j.pipelineResponse || [])[0] || {}).output || [];
  return texts.map((_, i) => (out[i] && out[i].target) || '');
}

export async function tts(text, lang, gender) {
  const r = await route('tts', lang);
  let g = gender === 'male' ? 'male' : 'female';
  if (Array.isArray(r.genders) && r.genders.length && !r.genders.includes(g)) g = r.genders[0];
  const j = await post(r.url, r.auth, {
    pipelineTasks: [{ taskType: 'tts', config: { language: langObj(r, lang), serviceId: r.serviceId, gender: g, samplingRate: 22050 } }],
    inputData: { input: [{ source: text }] }
  }, 30000);
  const p = (j.pipelineResponse || [])[0] || {};
  const audio = ((p.audio || [])[0] || {}).audioContent;
  if (!audio) throw new Error('No audio from Bhashini');
  return { audio, format: (p.config && p.config.audioFormat) || 'wav' };
}

export async function asr(audioB64, lang) {
  const r = await route('asr', lang);
  const j = await post(r.url, r.auth, {
    pipelineTasks: [{ taskType: 'asr', config: { language: langObj(r, lang), serviceId: r.serviceId, audioFormat: 'wav', samplingRate: 16000 } }],
    inputData: { audio: [{ audioContent: audioB64 }] }
  }, 30000);
  const out = ((j.pipelineResponse || [])[0] || {}).output || [];
  return (out[0] && out[0].source) || '';
}

/* Which languages each task supports (for the app's health check). */
export async function languages() {
  if (!configured()) return { translate: false, tts: false, asr: false };
  if (!classic()) {
    return { translate: true, tts: Object.values(TTS_GROUP).flat(), asr: env('BHASHINI_ASR_SERVICE') ? true : false };
  }
  const list = async task => {
    try {
      const c = await configFor(task);
      const s = new Set(c.configs.map(x => x.language && x.language.sourceLanguage).filter(Boolean));
      return s.size ? [...s] : false;
    } catch (e) { return false; }
  };
  const [tr, tt, as] = await Promise.all([list('translation'), list('tts'), list('asr')]);
  return { translate: !!tr, tts: tt, asr: as };
}
