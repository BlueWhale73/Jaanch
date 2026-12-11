/* ------------------------------------------------------------------
   i18n.js — 22 scheduled languages + English, and voice.

   How it works:
   • Hindi and English are written by hand into the app.
   • Every other language: the screen is drawn in English, then each
     English sentence is translated by Bhashini (through our own
     /api/translate) and kept on the phone, so each sentence is
     translated only once.
   • Voice: Bhashini speech where the language has a voice; else the
     phone's own voice; else we say so.
   • Speaking in: Bhashini speech-to-text, else the phone's own.
   ------------------------------------------------------------------ */

const I18N = (() => {
  'use strict';

  const LANGS = [
    { code: 'hi',  name: 'हिन्दी',      en: 'Hindi',     bcp: 'hi-IN' },
    { code: 'en',  name: 'English',    en: 'English',   bcp: 'en-IN' },
    { code: 'pa',  name: 'ਪੰਜਾਬੀ',      en: 'Punjabi',   bcp: 'pa-IN' },
    { code: 'gu',  name: 'ગુજરાતી',     en: 'Gujarati',  bcp: 'gu-IN' },
    { code: 'mr',  name: 'मराठी',       en: 'Marathi',   bcp: 'mr-IN' },
    { code: 'bn',  name: 'বাংলা',       en: 'Bengali',   bcp: 'bn-IN' },
    { code: 'or',  name: 'ଓଡ଼ିଆ',       en: 'Odia',      bcp: 'or-IN' },
    { code: 'as',  name: 'অসমীয়া',     en: 'Assamese',  bcp: 'as-IN' },
    { code: 'ta',  name: 'தமிழ்',       en: 'Tamil',     bcp: 'ta-IN' },
    { code: 'te',  name: 'తెలుగు',      en: 'Telugu',    bcp: 'te-IN' },
    { code: 'kn',  name: 'ಕನ್ನಡ',       en: 'Kannada',   bcp: 'kn-IN' },
    { code: 'ml',  name: 'മലയാളം',     en: 'Malayalam', bcp: 'ml-IN' },
    { code: 'ur',  name: 'اردو',        en: 'Urdu',      bcp: 'ur-IN', rtl: true },
    { code: 'ks',  name: 'کٲشُر',       en: 'Kashmiri',  bcp: 'ks-IN', rtl: true },
    { code: 'sd',  name: 'سنڌي',        en: 'Sindhi',    bcp: 'sd-IN', rtl: true },
    { code: 'ne',  name: 'नेपाली',      en: 'Nepali',    bcp: 'ne-NP' },
    { code: 'mai', name: 'मैथिली',      en: 'Maithili',  bcp: 'hi-IN' },
    { code: 'doi', name: 'डोगरी',       en: 'Dogri',     bcp: 'hi-IN' },
    { code: 'gom', name: 'कोंकणी',      en: 'Konkani',   bcp: 'hi-IN' },
    { code: 'sa',  name: 'संस्कृतम्',    en: 'Sanskrit',  bcp: 'hi-IN' },
    { code: 'brx', name: 'बड़ो',         en: 'Bodo',      bcp: 'hi-IN' },
    { code: 'sat', name: 'ᱥᱟᱱᱛᱟᱲᱤ',     en: 'Santali',   bcp: 'hi-IN' },
    { code: 'mni', name: 'মৈতৈলোন্',    en: 'Manipuri',  bcp: 'bn-IN' }
  ];

  let lang = 'hi';
  let health = null;
  const TR_KEY = l => 'jaanch.tr.' + l;
  let mem = {};

  function load() {
    try { mem = JSON.parse(localStorage.getItem(TR_KEY(lang))) || {}; } catch (e) { mem = {}; }
  }
  function save() { try { localStorage.setItem(TR_KEY(lang), JSON.stringify(mem)); } catch (e) {} }

  function setLang(code) {
    lang = code || 'hi';
    const meta = LANGS.find(l => l.code === lang) || LANGS[0];
    document.documentElement.lang = lang === 'raj' ? 'hi' : lang;
    document.documentElement.dir = meta.rtl ? 'rtl' : 'ltr';
    load();
  }

  /* tx('English', 'हिन्दी'): the string for this language before translation. */
  const tx = (en, hi) => (lang === 'hi' || lang === 'raj') && hi ? hi : en;
  const pick = o => o == null ? '' : typeof o === 'string' ? o : tx(o.en, o.hi);

  async function getHealth() {
    if (health) return health;
    try {
      const r = await fetch('/api/health', { cache: 'no-store' });
      health = r.ok ? await r.json() : {};
    } catch (e) { health = {}; }
    return health;
  }

  /* ---------- translating the drawn screen ---------- */
  const LATIN_ONLY = /^[\x00-\x7F–—‘’“”•°₹×…]+$/;
  const HAS_WORD = /[A-Za-z]{3,}/;

  function needsTranslation(s) {
    const t = s.trim();
    if (t.length < 2 || !HAS_WORD.test(t)) return false;
    if (lang === 'en') return false;
    return LATIN_ONLY.test(t);
  }

  function collect(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || p.closest('[data-notr],script,style,textarea,code')) return NodeFilter.FILTER_REJECT;
        return needsTranslation(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    while (walker.nextNode()) nodes.push(walker.currentNode);
    root.querySelectorAll('[placeholder]').forEach(el => { if (needsTranslation(el.placeholder)) nodes.push({ attr: el }); });
    return nodes;
  }

  let busy = 0;
  async function translateDom(root, onState) {
    if (lang === 'en') return;
    const nodes = collect(root);
    if (!nodes.length) return;
    const text = n => (n.attr ? n.attr.placeholder : n.nodeValue).trim();
    const apply = () => nodes.forEach(n => {
      const src = text(n), got = mem[src];
      if (!got) return;
      if (n.attr) n.attr.placeholder = got;
      else n.nodeValue = n.nodeValue.replace(src, got);
    });
    apply();
    const missing = [...new Set(nodes.map(text).filter(s => !mem[s]))];
    if (!missing.length) return;
    const h = await getHealth();
    if (!h.translate) { if (lang !== 'hi') onState && onState('unavailable'); return; }
    const target = lang === 'raj' ? 'hi' : lang;
    busy++; if (lang !== 'hi') onState && onState('busy');
    try {
      for (let i = 0; i < missing.length; i += 30) {
        const batch = missing.slice(i, i + 30);
        const r = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'en', target, texts: batch }) });
        if (!r.ok) throw new Error('translate ' + r.status);
        const j = await r.json();
        (j.texts || []).forEach((t, k) => { if (t) mem[batch[k]] = t; });
        save();
        if (root.isConnected) apply();
      }
    } catch (e) { if (lang !== 'hi') onState && onState('error'); else onState && onState('done'); }
    finally { busy--; if (!busy) onState && onState('done'); }
  }

  /* ---------- voice out ---------- */
  let audio = null;
  const audioCache = new Map();
  let speaking = false;

  function stop() {
    speaking = false;
    if (audio) { audio.pause(); audio = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  function chunks(text) {
    const parts = text.replace(/\s+/g, ' ').split(/(?<=[.!?।॥])\s+/);
    const out = []; let cur = '';
    for (const p of parts) { if ((cur + ' ' + p).length > 280 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; }
    if (cur) out.push(cur);
    return out.filter(s => s.trim());
  }

  function browserVoice(bcp) {
    if (!window.speechSynthesis) return null;
    const vs = speechSynthesis.getVoices();
    return vs.find(v => v.lang === bcp) || vs.find(v => v.lang && v.lang.slice(0, 2) === bcp.slice(0, 2)) || null;
  }

  async function speak(text, opts) {
    stop();
    if (!text || !text.trim()) return 'empty';
    opts = opts || {};
    speaking = true;
    const meta = LANGS.find(l => l.code === lang) || LANGS[0];
    const code = lang === 'raj' ? 'hi' : lang;
    const h = await getHealth();
    const rate = opts.rate || 1;
    if (h.tts && (h.tts === true || (Array.isArray(h.tts) && h.tts.includes(code)))) {
      try {
        for (const c of chunks(text)) {
          if (!speaking) return 'stopped';
          const key = code + '|' + (opts.gender || 'female') + '|' + c;
          let src = audioCache.get(key);
          if (!src) {
            const r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: code, text: c, gender: opts.gender || 'female' }) });
            if (!r.ok) throw new Error('tts');
            const j = await r.json();
            src = 'data:audio/' + (j.format || 'wav') + ';base64,' + j.audio;
            audioCache.set(key, src);
          }
          await new Promise((res, rej) => { audio = new Audio(src); audio.playbackRate = rate; audio.onended = res; audio.onerror = rej; audio.play().catch(rej); });
        }
        speaking = false;
        return 'server';
      } catch (e) { /* fall through to phone voice */ }
    }
    const v = browserVoice(meta.bcp);
    if (v && window.SpeechSynthesisUtterance) {
      for (const c of chunks(text)) {
        if (!speaking) return 'stopped';
        await new Promise(res => { const u = new SpeechSynthesisUtterance(c); u.voice = v; u.lang = v.lang; u.rate = 0.95 * rate; u.onend = res; u.onerror = res; speechSynthesis.speak(u); });
      }
      speaking = false;
      return 'phone';
    }
    speaking = false;
    return 'none';
  }

  /* ---------- voice in ---------- */
  async function recordWav(maxMs, onLevel) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const an = ac.createAnalyser(); ac.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    let raf;
    const tick = () => { an.getByteTimeDomainData(buf); let m = 0; for (const b of buf) m = Math.max(m, Math.abs(b - 128)); onLevel && onLevel(m / 128); raf = requestAnimationFrame(tick); };
    tick();
    const done = new Promise(res => rec.onstop = res);
    rec.start();
    const ctl = { stop: () => rec.state !== 'inactive' && rec.stop() };
    const timer = setTimeout(ctl.stop, maxMs || 15000);
    ctl.result = (async () => {
      await done;
      clearTimeout(timer); cancelAnimationFrame(raf);
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(parts, { type: rec.mimeType });
      const decoded = await ac.decodeAudioData(await blob.arrayBuffer());
      ac.close();
      const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
      const s = off.createBufferSource(); s.buffer = decoded; s.connect(off.destination); s.start();
      const pcm = (await off.startRendering()).getChannelData(0);
      return wavBase64(pcm, 16000);
    })();
    return ctl;
  }

  function wavBase64(f32, rate) {
    const n = f32.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, f32[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7FFF, true); }
    let bin = ''; const u8 = new Uint8Array(b);
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  /* Phone speech recognition, used when the server has no speech key. */
  function phoneListen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const meta = LANGS.find(l => l.code === lang) || LANGS[0];
    const r = new SR(); r.lang = meta.bcp; r.interimResults = false; r.maxAlternatives = 1;
    const ctl = { stop: () => r.stop() };
    ctl.result = new Promise((res, rej) => { r.onresult = e => res(e.results[0][0].transcript); r.onerror = e => rej(e.error); r.onend = () => res(''); });
    r.start();
    return ctl;
  }

  async function listen(onLevel) {
    const h = await getHealth();
    const code = lang === 'raj' ? 'hi' : lang;
    if (h.asr && (h.asr === true || (Array.isArray(h.asr) && h.asr.includes(code))) && window.MediaRecorder) {
      const ctl = await recordWav(15000, onLevel);
      const textP = ctl.result.then(async b64 => {
        const r = await fetch('/api/asr', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: code, audio: b64 }) });
        if (!r.ok) throw new Error('asr');
        return (await r.json()).text || '';
      });
      return { stop: ctl.stop, result: textP };
    }
    const p = phoneListen();
    if (p) return p;
    throw new Error('no-mic');
  }

  return {
    LANGS, setLang, tx, pick, translateDom, getHealth, speak, stop, listen,
    get lang() { return lang; },
    get meta() { return LANGS.find(l => l.code === lang) || LANGS[0]; },
    isSpeaking: () => speaking
  };
})();
