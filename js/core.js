/* ------------------------------------------------------------------
   core.js — state, router, header, nav, voice button, storage.
   No framework, no build step: it has to open on a cheap phone over
   a village connection.
   ------------------------------------------------------------------ */

const App = (() => {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const { tx, pick } = I18N;

  const PREFS = 'jaanch.prefs.v2', RECS = 'jaanch.records.v2', CTX = 'jaanch.ctx.v2';
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  const S = {
    prefs: Object.assign({ lang: 'hi', crops: [], place: 'pilani', gps: null, big: false, gender: 'female', onboarded: false }, read(PREFS, {})),
    ctx: read(CTX, { crop: null, problem: null }),
    data: { local: null, problems: null, reg: null },
    weather: null, weatherAt: 0,
    check: null, doctor: null
  };

  const savePrefs = () => write(PREFS, S.prefs);
  const saveCtx = () => write(CTX, S.ctx);

  /* ---------- icons ---------- */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
    doctor: '<path d="M12 21s-7-4.4-7-11a7 7 0 0 1 14 0c0 6.6-7 11-7 11z"/><path d="M12 7v6M9 10h6"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="8" y="7" width="8" height="10" rx="1.5"/><path d="M8 10h8"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    speaker: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    skull: '<path d="M12 3a8 8 0 0 0-5 14.2V20h10v-2.8A8 8 0 0 0 12 3z"/><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="11" r="1.5"/><path d="M10 20v-2M14 20v-2"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    pin: '<path d="M12 21s-6-5.4-6-11a6 6 0 0 1 12 0c0 5.6-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
    save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19l8-8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'
  };
  const icon = (n, cls) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>';
  const MARK = '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M16 4c6 3 9 8 9 13a9 9 0 0 1-18 0c0-5 3-10 9-13z" fill="#fff" opacity=".95"/><path d="M11.5 17.5l3 3 6-7" fill="none" stroke="#0F6E6B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- small UI helpers ---------- */
  function toast(msg, ms) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    I18N.translateDom(t);
    setTimeout(() => t.remove(), ms || 2600);
  }

  function sheet(html, onMount) {
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
    const close = () => bg.remove();
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
    document.body.appendChild(bg);
    I18N.translateDom(bg);
    onMount && onMount(bg.firstChild, close);
    return close;
  }

  function confirmSheet(title, body, okLabel) {
    return new Promise(res => {
      sheet('<h2>' + esc(title) + '</h2><p class="muted" style="margin:8px 0 18px">' + esc(body) + '</p>' +
        '<div class="btn-row"><button class="btn soft" data-close data-a="no">' + esc(tx('Cancel', 'रद्द करें')) + '</button>' +
        '<button class="btn primary" data-a="yes">' + esc(okLabel || tx('Yes', 'हाँ')) + '</button></div>', (el, close) => {
        el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); res(b.dataset.a === 'yes'); });
      });
    });
  }

  /* ---------- data ---------- */
  async function loadData() {
    const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
    const [local, problems, reg] = await Promise.all([get('/data/local.json'), get('/data/problems.json'), get('/data/register.json')]);
    S.data = { local, problems: problems.problems, problemsMeta: problems.meta, reg };
  }
  const crop = id => S.data.local.crops.find(c => c.id === id);
  const problem = id => S.data.problems.find(p => p.id === id);
  const place = () => S.data.local.places.find(p => p.id === S.prefs.place) || S.data.local.places[0];
  const coords = () => S.prefs.gps || { lat: place().lat, lon: place().lon };
  const placeName = () => S.prefs.gps ? tx('My location', 'मेरी जगह') : pick(place());
  const myCrops = () => S.prefs.crops.length ? S.prefs.crops : S.data.local.crops.filter(c => c.months.includes(new Date().getMonth() + 1)).map(c => c.id);

  /* ---------- weather (shared by home, alerts, check) ---------- */
  async function getWeather(force) {
    if (!force && S.weather && Date.now() - S.weatherAt < 20 * 60000) return S.weather;
    const c = coords();
    const raw = await Weather.load(c.lat, c.lon);
    S.weather = Weather.analyse(raw, myCrops());
    S.weatherAt = Date.now();
    return S.weather;
  }

  /* ---------- records ---------- */
  const records = () => read(RECS, []);
  function addRecord(r) {
    const all = records();
    r.id = 'r' + Date.now().toString(36);
    r.at = new Date().toISOString();
    r.place = placeName();
    all.unshift(r);
    write(RECS, all.slice(0, 500));
    toast(tx('Saved to My records', 'मेरे रिकॉर्ड में सेव हुआ'));
    return r;
  }
  const setRecords = rs => write(RECS, rs);

  /* ---------- images ---------- */
  function fileToImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => res(img); img.onerror = rej; img.src = url;
    });
  }
  function toJpeg(img, maxEdge, q) {
    const sw = img.naturalWidth, sh = img.naturalHeight, sc = Math.min(1, (maxEdge || 1280) / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * sc); c.height = Math.round(sh * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q || 0.82);
  }
  function pickPhoto(capture) {
    return new Promise(res => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      if (capture) inp.setAttribute('capture', 'environment');
      inp.onchange = () => res(inp.files && inp.files[0] ? inp.files[0] : null);
      inp.click();
    });
  }

  /* ---------- router ---------- */
  const VIEWS = {};
  const NAV = [
    { r: 'home', i: 'home', en: 'Home', hi: 'होम' },
    { r: 'doctor', i: 'doctor', en: 'Crop doctor', hi: 'फसल डॉक्टर' },
    { r: 'check', i: 'scan', en: 'Check pack', hi: 'पैक जाँचें', fab: true },
    { r: 'alerts', i: 'bell', en: 'Alerts', hi: 'चेतावनी' },
    { r: 'more', i: 'more', en: 'More', hi: 'और' }
  ];
  let current = { name: null, arg: null };

  function go(path) { location.hash = '#/' + path; }
  function back() { history.length > 1 ? history.back() : go('home'); }

  function parse() {
    const h = (location.hash || '#/').slice(2).split('/');
    return { name: h[0] || 'home', arg: h.slice(1).map(decodeURIComponent).join('/') || null };
  }

  function renderNav(name) {
    const v = VIEWS[name] || {};
    const sect = v.section || name;
    $('#nav').innerHTML = NAV.map(n => '<a href="#/' + n.r + '" class="' + (n.fab ? 'fab ' : '') + (sect === n.r ? 'on' : '') + '">' +
      (n.fab ? '<span class="c">' + icon(n.i) + '</span><b>' + esc(tx(n.en, n.hi)) + '</b>' : icon(n.i) + '<span>' + esc(tx(n.en, n.hi)) + '</span>') + '</a>').join('');
    $('#nav').hidden = !!v.noNav;
  }

  function renderTop(name) {
    const v = VIEWS[name] || {};
    const sayBtn = '<button class="icon-btn" id="sayBtn" aria-label="Listen">' + icon(I18N.isSpeaking() ? 'stop' : 'speaker') + '<span>' + esc(tx('Listen', 'सुनें')) + '</span></button>';
    const langBtn = '<button class="icon-btn" id="langBtn" aria-label="Language">' + icon('globe') + '<span data-notr>' + esc(I18N.meta.name) + '</span></button>';
    if (!v.title) {
      $('#top').innerHTML = '<div class="top-row"><div class="brand"><div class="brand-mark">' + MARK + '</div><div><div class="brand-name">' +
        esc(tx('Jaanch', 'जाँच')) + '</div><div class="brand-sub">' + esc(tx('Farmer\'s helper · ', 'किसान का साथी · ')) + esc(placeName()) + '</div></div></div>' + langBtn + sayBtn + '</div><div id="trChip"></div>';
    } else {
      $('#top').innerHTML = '<div class="top-row"><button class="back" id="backBtn" aria-label="Back">' + icon('back') + '</button><div class="title">' +
        esc(typeof v.title === 'function' ? v.title(current.arg) : v.title) + '</div>' + sayBtn + '</div><div id="trChip"></div>';
      $('#backBtn').onclick = () => v.backTo ? go(v.backTo) : back();
    }
    $('#sayBtn').onclick = sayView;
    const lb = $('#langBtn'); if (lb) lb.onclick = () => languageSheet();
  }

  function trState(s) {
    const el = $('#trChip'); if (!el) return;
    el.innerHTML = s === 'busy' ? '<span class="tr-chip">⏳ ' + esc(I18N.meta.name) + '…</span>'
      : s === 'unavailable' ? '<span class="tr-chip">' + esc(I18N.meta.en) + ': needs internet + Bhashini setup – showing English</span>'
      : s === 'error' ? '<span class="tr-chip">Translation failed – showing English</span>' : '';
  }

  async function render() {
    I18N.stop();
    const { name, arg } = parse();
    if (!S.prefs.onboarded && name !== 'welcome') return go('welcome');
    const v = VIEWS[name] || VIEWS.home;
    current = { name, arg };
    renderTop(name); renderNav(name);
    const el = $('#view');
    el.className = 'view';
    el.innerHTML = '';
    void el.offsetWidth;
    try { await v.render(el, arg); }
    catch (e) { console.error(e); el.innerHTML = '<div class="card"><h2>' + esc(tx('Something went wrong', 'कुछ गड़बड़ हुई')) + '</h2><p class="muted small" data-notr>' + esc(e.message) + '</p><button class="btn primary block" style="margin-top:12px" onclick="location.hash=\'#/home\'">' + esc(tx('Go home', 'होम पर जाएँ')) + '</button></div>'; }
    window.scrollTo(0, 0);
    translate();
  }

  function translate(root) { I18N.translateDom(root || document.getElementById('app'), trState); I18N.translateDom($('#nav')); }

  /* Re-draw only part of a view, then translate that part. */
  function paint(el, html) { el.innerHTML = html; translate(el); }

  async function sayView() {
    if (I18N.isSpeaking()) { I18N.stop(); $('#sayBtn').innerHTML = icon('speaker') + '<span>' + esc(tx('Listen', 'सुनें')) + '</span>'; return; }
    const view = $('#view');
    let parts = $$('[data-say]', view).map(e => e.innerText.trim());
    if (!parts.length) parts = $$('h1,h2,h3,p,.a,.answer .q,li', view).filter(e => e.offsetParent).map(e => e.innerText.trim());
    const text = parts.filter(Boolean).join('. ').slice(0, 1600);
    $('#sayBtn').innerHTML = icon('stop') + '<span>' + esc(tx('Stop', 'रोकें')) + '</span>';
    $('#sayBtn').classList.add('on');
    const how = await I18N.speak(text, { gender: S.prefs.gender });
    const b = $('#sayBtn');
    if (b) { b.innerHTML = icon('speaker') + '<span>' + esc(tx('Listen', 'सुनें')) + '</span>'; b.classList.remove('on'); translate(b); }
    if (how === 'none') toast(tx('No voice for this language on this phone yet.', 'इस फ़ोन पर इस भाषा की आवाज़ अभी नहीं है।'));
  }

  function languageSheet(after) {
    const html = '<h2>' + esc(tx('Choose language', 'भाषा चुनें')) + '</h2><p class="muted small" style="margin:4px 0 12px">' +
      esc(tx('Hindi and English are built in. Other languages are translated by Bhashini (Government of India) and need internet the first time.', 'हिंदी और अंग्रेज़ी पहले से हैं। बाकी भाषाओं का अनुवाद भाषिणी (भारत सरकार) करता है, पहली बार इंटरनेट चाहिए।')) +
      '</p><div class="langs" data-notr>' + I18N.LANGS.map(l => '<button class="lang" data-l="' + l.code + '" aria-pressed="' + (l.code === I18N.lang) + '"><b>' + esc(l.name) + '</b><small>' + esc(l.en) + '</small></button>').join('') + '</div>';
    sheet(html, (el, close) => {
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-l]'); if (!b) return;
        S.prefs.lang = b.dataset.l; savePrefs(); I18N.setLang(S.prefs.lang);
        close(); after ? after() : render();
      });
    });
  }

  /* ---------- share ---------- */
  async function share(title, text) {
    if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const url = 'https://wa.me/?text=' + encodeURIComponent(text);
    window.open(url, '_blank');
  }

  /* ---------- boot ---------- */
  async function boot() {
    I18N.setLang(S.prefs.lang);
    document.documentElement.classList.toggle('big', !!S.prefs.big);
    try { await loadData(); }
    catch (e) { $('#view').innerHTML = '<div class="view"><div class="card"><h2>Could not load data</h2><p class="muted">Check your internet and open the app again.</p></div></div>'; return; }
    window.addEventListener('hashchange', render);
    render();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    I18N.getHealth();
  }

  return {
    $, $$, esc, icon, MARK, S, VIEWS, go, back, render, paint, translate, toast, sheet, confirmSheet, languageSheet,
    savePrefs, saveCtx, crop, problem, place, placeName, coords, myCrops, getWeather,
    records, addRecord, setRecords, fileToImage, toJpeg, pickPhoto, share, boot
  };
})();
