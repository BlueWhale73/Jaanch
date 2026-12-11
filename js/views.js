/* ------------------------------------------------------------------
   views.js — every screen.
   Order a farmer meets them: crop problem first (doctor), then the
   pack at the shop (check), then how much (dose). Alerts and the
   chemical list sit beside them so everything is in one place.
   ------------------------------------------------------------------ */

(() => {
  'use strict';
  const { $, $$, esc, icon, S, VIEWS, go, paint, toast, sheet, crop, problem } = App;
  const { tx, pick } = I18N;
  const month = () => new Date().getMonth() + 1;
  const pressed = (b, v) => b.setAttribute('aria-pressed', String(v));
  const unverified = () => '<span class="pill seed">🧪 ' + esc(tx('Seed data · not yet checked by expert', 'शुरुआती डेटा · विशेषज्ञ से जाँचना बाकी')) + '</span>';
  const typeIcon = t => t === 'insect' ? '🐛' : t === 'disease' ? '🍂' : t === 'weather' ? '❄️' : '🌿';
  const stateFace = s => s === 'good' ? '✅' : s === 'bad' ? '⛔' : '⚠️';
  const KCC = '18001801551';

  /* ==============================================================
     WELCOME — language, crops, place
     ============================================================== */
  VIEWS.welcome = {
    noNav: true,
    async render(el) {
      let step = 0;
      const draw = () => {
        if (step === 0) {
          paint(el, '<div class="stack"><div class="hero center"><div style="display:grid;place-items:center;margin-bottom:10px"><div class="brand-mark" style="width:64px;height:64px;border-radius:20px;background:linear-gradient(135deg,#12827E,#A983BE)">' + App.MARK + '</div></div>' +
            '<h1 data-say>' + esc(tx('Welcome to Jaanch', 'जाँच में आपका स्वागत है')) + '</h1><p class="muted" data-say style="margin-top:6px">' +
            esc(tx('Find what is wrong with your crop, check the pack before you buy, spray the right amount, and get weather warnings – all in one place.', 'फसल की बीमारी पहचानें, खरीदने से पहले पैक जाँचें, सही मात्रा छिड़कें और मौसम की चेतावनी पाएँ – सब एक जगह।')) + '</p></div>' +
            '<div class="section-title">🌐 ' + esc(tx('Choose your language', 'अपनी भाषा चुनें')) + '</div>' +
            '<div class="langs" data-notr>' + I18N.LANGS.map(l => '<button class="lang" data-l="' + l.code + '" aria-pressed="' + (l.code === I18N.lang) + '"><b>' + esc(l.name) + '</b><small>' + esc(l.en) + '</small></button>').join('') + '</div>' +
            '<button class="btn primary block" id="next">' + esc(tx('Next', 'आगे')) + ' →</button></div>');
          el.querySelector('.langs').onclick = e => {
            const b = e.target.closest('[data-l]'); if (!b) return;
            S.prefs.lang = b.dataset.l; App.savePrefs(); I18N.setLang(S.prefs.lang); App.render();
          };
        } else if (step === 1) {
          const sel = new Set(S.prefs.crops);
          paint(el, '<div class="stack"><div><h1 data-say>' + esc(tx('Which crops do you grow?', 'आप कौन सी फसलें उगाते हैं?')) + '</h1><p class="muted" data-say>' + esc(tx('Tap all that apply. You can change this later.', 'जो-जो उगाते हैं, सब पर दबाएँ। बाद में बदल सकते हैं।')) + '</p></div>' +
            '<div class="choices">' + S.data.local.crops.map(c => '<button class="choice" data-c="' + c.id + '" aria-pressed="' + sel.has(c.id) + '"><span class="em">' + c.icon + '</span><b>' + esc(pick(c)) + '</b><small>' + esc(c.season === 'rabi' ? tx('Rabi', 'रबी') : tx('Kharif', 'खरीफ़')) + '</small></button>').join('') + '</div>' +
            '<div class="btn-row"><button class="btn soft" id="prev">← ' + esc(tx('Back', 'पीछे')) + '</button><button class="btn primary" id="next">' + esc(tx('Next', 'आगे')) + ' →</button></div></div>');
          el.querySelector('.choices').onclick = e => {
            const b = e.target.closest('[data-c]'); if (!b) return;
            sel.has(b.dataset.c) ? sel.delete(b.dataset.c) : sel.add(b.dataset.c); pressed(b, sel.has(b.dataset.c));
            S.prefs.crops = [...sel]; App.savePrefs();
          };
        } else {
          paint(el, '<div class="stack"><div><h1 data-say>' + esc(tx('Where is your field?', 'आपका खेत कहाँ है?')) + '</h1><p class="muted" data-say>' + esc(tx('Pick the nearest town in Jhunjhunu. We use it for weather and local advice.', 'झुंझुनूं में सबसे पास का कस्बा चुनें। इससे मौसम और स्थानीय सलाह मिलती है।')) + '</p></div>' +
            '<button class="btn soft-mauve block" id="gps">' + icon('pin') + esc(tx('Use my location', 'मेरी जगह इस्तेमाल करें')) + '</button>' +
            '<div class="chips">' + S.data.local.places.map(p => '<button class="chip" data-p="' + p.id + '" aria-pressed="' + (!S.prefs.gps && S.prefs.place === p.id) + '">' + esc(pick(p)) + '</button>').join('') + '</div>' +
            '<div class="note small">🔒 ' + esc(tx('Your location stays on your phone. Only the weather service sees the rough position to send the forecast.', 'आपकी जगह आपके फ़ोन में ही रहती है। सिर्फ़ मौसम सेवा को अनुमानित जगह भेजी जाती है।')) + '</div>' +
            '<div class="btn-row"><button class="btn soft" id="prev">← ' + esc(tx('Back', 'पीछे')) + '</button><button class="btn primary" id="done">' + esc(tx('Start', 'शुरू करें')) + ' ✓</button></div></div>');
          el.querySelector('.chips').onclick = e => {
            const b = e.target.closest('[data-p]'); if (!b) return;
            S.prefs.place = b.dataset.p; S.prefs.gps = null; App.savePrefs();
            $$('.chip', el).forEach(x => pressed(x, x === b));
          };
          $('#gps', el).onclick = () => locate(() => { $$('.chip', el).forEach(x => pressed(x, false)); toast(tx('Location saved', 'जगह सेव हुई')); });
          $('#done', el).onclick = () => { S.prefs.onboarded = true; App.savePrefs(); go('home'); };
        }
        const n = $('#next', el); if (n) n.onclick = () => { step++; draw(); window.scrollTo(0, 0); };
        const p = $('#prev', el); if (p) p.onclick = () => { step--; draw(); };
      };
      draw();
    }
  };

  function locate(ok) {
    if (!navigator.geolocation) return toast(tx('Location not available on this phone', 'इस फ़ोन पर लोकेशन उपलब्ध नहीं'));
    navigator.geolocation.getCurrentPosition(pos => {
      S.prefs.gps = { lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3) };
      App.savePrefs(); S.weather = null; ok && ok();
    }, () => toast(tx('Could not get location. Pick a town instead.', 'जगह नहीं मिली। कस्बा चुनें।')), { timeout: 10000, maximumAge: 600000 });
  }

  /* ==============================================================
     HOME — everything in one place
     ============================================================== */
  VIEWS.home = {
    async render(el) {
      const hr = new Date().getHours();
      const greet = hr < 12 ? tx('Good morning', 'सुप्रभात') : hr < 17 ? tx('Namaste', 'नमस्ते') : tx('Good evening', 'शुभ संध्या');
      const crops = App.myCrops().map(crop).filter(Boolean);
      el.innerHTML =
        '<div class="hero"><div class="hello">' + esc(greet) + ' 🙏</div><h1 data-say>' + esc(tx('What do you want to do today?', 'आज क्या करना है?')) + '</h1>' +
        '<div class="chips" style="margin-top:12px">' + crops.map(c => '<span class="chip" style="cursor:default">' + c.icon + ' ' + esc(pick(c)) + '</span>').join('') +
        '<button class="chip" id="editCrops">✏️ ' + esc(tx('Change', 'बदलें')) + '</button></div></div>' +
        '<div id="todayBox" style="margin-top:14px"><div class="card flat center small muted">⏳ ' + esc(tx('Getting today\'s weather…', 'आज का मौसम ला रहे हैं…')) + '</div></div>' +
        '<div class="tiles" style="margin-top:14px">' +
          tile('doctor', 'b-teal', '🩺', tx('Crop doctor', 'फसल डॉक्टर'), tx('What is wrong with my crop?', 'मेरी फसल को क्या हुआ?'), true) +
          tile('check', 'b-mauve', '📦', tx('Check the pack', 'पैक जाँचें'), tx('Before you buy pesticide', 'दवा खरीदने से पहले')) +
          tile('dose', 'b-sky', '💧', tx('Safe dose', 'सही मात्रा'), tx('How much in one pump', 'एक पंप में कितनी')) +
          tile('alerts', 'b-amber', '🔔', tx('Weather & pest alerts', 'मौसम व कीट चेतावनी'), tx('Rain, frost, flood, pests', 'बारिश, पाला, बाढ़, कीट')) +
          tile('chemicals', 'b-red', '☠️', tx('Harmful chemicals', 'हानिकारक रसायन'), tx('Banned and very toxic', 'प्रतिबंधित व बहुत ज़हरीले')) +
          tile('records', 'b-green', '🗂️', tx('My records', 'मेरे रिकॉर्ड'), tx('Saved checks, share', 'सेव जाँचें, शेयर')) +
        '</div>' +
        '<a class="card teal row" href="tel:' + KCC + '" style="margin-top:14px;text-decoration:none;color:inherit"><span class="bub b-teal" style="width:48px;height:48px;border-radius:16px;display:grid;place-items:center">' + icon('phone') + '</span><div class="grow"><b>' + esc(tx('Talk to an expert – free', 'विशेषज्ञ से बात करें – मुफ़्त')) + '</b><div class="small muted">' + esc(tx('Kisan Call Centre', 'किसान कॉल सेंटर')) + ' · <span data-notr>1800-180-1551</span></div></div></a>' +
        '<div class="foot">' + esc(tx('Jaanch · Project Continuum, BITS Pilani · KRITI', 'जाँच · प्रोजेक्ट कंटिन्युअम, बिट्स पिलानी · KRITI')) + '<br><a href="#/about">' + esc(tx('How we work and our limits', 'हम कैसे काम करते हैं और हमारी सीमाएँ')) + '</a></div>';
      $('#editCrops', el).onclick = () => cropSheet();
      todayBox($('#todayBox', el));
    }
  };

  function tile(r, b, em, t, s, wide) {
    return '<button class="tile' + (wide ? ' wide' : '') + '" onclick="location.hash=\'#/' + r + '\'"><div class="bub ' + b + '">' + em + '</div><div><b>' + esc(t) + '</b><br><span>' + esc(s) + '</span></div></button>';
  }

  async function todayBox(box) {
    try {
      const w = await App.getWeather();
      const top = w.alerts.find(a => a.level === 'red') || w.alerts.find(a => a.level === 'amber');
      const sp = w.spray;
      let html = '';
      if (top) html += '<button class="banner ' + (top.level === 'red' ? 'red' : 'amber') + '" onclick="location.hash=\'#/alerts\'"><span class="ai">' + top.icon + '</span><div class="grow"><b data-say>' + esc(pick(top.title)) + '</b><span>' + esc(pick(top.text)).slice(0, 110) + '…</span></div></button>';
      html += '<button class="banner ok" style="margin-top:' + (top ? 10 : 0) + 'px" onclick="location.hash=\'#/alerts\'"><span class="ai">' + (w.now ? w.now.wmo.i : '🌤️') + '</span><div class="grow"><b data-say>' +
        (w.now ? Math.round(w.now.t) + '°C · ' : '') + esc(sp.ok ? tx('Good time to spray: ', 'छिड़काव का अच्छा समय: ') + pick(sp.when) : tx('Do not spray now', 'अभी छिड़काव न करें')) + '</b><span>' +
        esc(sp.ok ? tx('Low wind, no rain expected', 'हवा कम, बारिश की संभावना नहीं') : pick(sp.why)) + '</span></div></button>';
      paint(box, html);
    } catch (e) {
      paint(box, '<div class="card flat small muted center">📡 ' + esc(tx('No weather now – check your internet.', 'अभी मौसम नहीं मिला – इंटरनेट देखें।')) + '</div>');
    }
  }

  function cropSheet(after) {
    const sel = new Set(S.prefs.crops);
    sheet('<h2>' + esc(tx('My crops', 'मेरी फसलें')) + '</h2><div class="choices" style="margin:14px 0">' + S.data.local.crops.map(c => '<button class="choice" data-c="' + c.id + '" aria-pressed="' + sel.has(c.id) + '"><span class="em">' + c.icon + '</span><b>' + esc(pick(c)) + '</b></button>').join('') + '</div><button class="btn primary block" data-close>' + esc(tx('Done', 'हो गया')) + '</button>', (s, close) => {
      s.querySelector('.choices').onclick = e => {
        const b = e.target.closest('[data-c]'); if (!b) return;
        sel.has(b.dataset.c) ? sel.delete(b.dataset.c) : sel.add(b.dataset.c); pressed(b, sel.has(b.dataset.c));
        S.prefs.crops = [...sel]; App.savePrefs(); S.weather = null;
      };
      s.querySelector('[data-close]').addEventListener('click', () => after ? after() : App.render());
    });
  }

  /* ==============================================================
     CROP DOCTOR
     ============================================================== */
  VIEWS.doctor = {
    title: () => tx('Crop doctor', 'फसल डॉक्टर'), backTo: 'home',
    async render(el) {
      const h = await I18N.getHealth();
      const cur = S.ctx.crop || App.myCrops()[0];
      const all = S.data.local.crops, mine = App.myCrops();
      const ordered = [...all.filter(c => mine.includes(c.id)), ...all.filter(c => !mine.includes(c.id))];
      el.innerHTML =
        '<div class="stack"><div><h2 data-say>' + esc(tx('1. Which crop has the problem?', '1. किस फसल में समस्या है?')) + '</h2></div>' +
        '<div class="choices" id="cropPick">' + ordered.map(c => '<button class="choice" data-c="' + c.id + '" aria-pressed="' + (c.id === cur) + '"><span class="em">' + c.icon + '</span><b>' + esc(pick(c)) + '</b></button>').join('') + '</div>' +
        '<h2 data-say>' + esc(tx('2. How do you want to tell us?', '2. आप कैसे बताना चाहेंगे?')) + '</h2>' +
        '<button class="tile wide" id="mPick"><div class="bub b-teal">👆</div><div><b>' + esc(tx('Pick what you see', 'जो दिखे वो चुनें')) + '</b><br><span>' + esc(tx('Tap pictures of the signs. Works without internet.', 'निशानों की तस्वीरें दबाएँ। बिना इंटरनेट चलता है।')) + '</span></div></button>' +
        '<button class="tile wide" id="mPhoto"><div class="bub b-mauve">📷</div><div><b>' + esc(tx('Take a photo', 'फोटो लें')) + ' <span class="pill info">AI</span></b><br><span>' + esc(h.gemini ? tx('Photo of the sick plant, checked by AI. Needs internet.', 'बीमार पौधे की फोटो, AI जाँचेगा। इंटरनेट चाहिए।') : tx('AI is not switched on yet in this app.', 'इस ऐप में AI अभी चालू नहीं है।')) + '</span></div></button>' +
        '<button class="tile wide" id="mSpeak"><div class="bub b-amber">🎤</div><div><b>' + esc(tx('Speak the problem', 'बोलकर बताइए')) + '</b><br><span>' + esc(tx('Say what you see in your own language.', 'अपनी भाषा में बताइए क्या दिख रहा है।')) + '</span></div></button>' +
        '<div class="note small">ℹ️ ' + esc(tx('Jaanch helps you guess. For a sure answer, show the plant to the KVK or Agriculture Supervisor.', 'जाँच अंदाज़ा लगाने में मदद करता है। पक्के जवाब के लिए पौधा KVK या कृषि पर्यवेक्षक को दिखाएँ।')) + '</div></div>';
      $('#cropPick', el).onclick = e => {
        const b = e.target.closest('[data-c]'); if (!b) return;
        S.ctx.crop = b.dataset.c; App.saveCtx(); $$('#cropPick .choice', el).forEach(x => pressed(x, x === b));
      };
      if (!S.ctx.crop) { S.ctx.crop = cur; App.saveCtx(); }
      $('#mPick', el).onclick = () => go('pick');
      $('#mPhoto', el).onclick = () => h.gemini ? go('photo') : toast(tx('AI photo check is not set up yet. Use "Pick what you see".', 'AI फोटो जाँच अभी चालू नहीं। "जो दिखे वो चुनें" इस्तेमाल करें।'), 3500);
      $('#mSpeak', el).onclick = () => go('photo/speak');
    }
  };

  /* ---------- pick what you see ---------- */
  VIEWS.pick = {
    section: 'doctor', title: () => tx('What do you see?', 'क्या दिख रहा है?'),
    async render(el) {
      const c = crop(S.ctx.crop) || S.data.local.crops[0];
      const probs = S.data.problems.filter(p => p.crops.includes(c.id));
      const tagsUsed = new Set(probs.flatMap(p => p.tags));
      const partsUsed = new Set(probs.flatMap(p => p.parts));
      const syms = S.data.local.symptoms.filter(s => tagsUsed.has(s.id));
      const parts = S.data.local.parts.filter(p => partsUsed.has(p.id));
      const selT = new Set(), selP = new Set();
      el.innerHTML = '<div class="stack"><div class="row"><span style="font-size:34px">' + c.icon + '</span><div><h2>' + esc(pick(c)) + '</h2><a href="#/doctor" class="small">' + esc(tx('Change crop', 'फसल बदलें')) + '</a></div></div>' +
        '<h3 data-say>' + esc(tx('Where is the problem?', 'समस्या कहाँ है?')) + '</h3><div class="chips" id="parts">' + parts.map(p => '<button class="chip mauve" data-p="' + p.id + '" aria-pressed="false">' + p.icon + ' ' + esc(pick(p)) + '</button>').join('') + '</div>' +
        '<h3 data-say>' + esc(tx('What do you see? Tap all that match.', 'क्या दिख रहा है? जो-जो मिले, सब दबाएँ।')) + '</h3>' +
        '<div class="choices" id="syms">' + syms.map(s => '<button class="choice" data-t="' + s.id + '" aria-pressed="false"><span class="em">' + s.icon + '</span><b>' + esc(pick(s)) + '</b></button>').join('') + '</div>' +
        '<button class="btn primary block" id="find" disabled>' + icon('sparkle') + esc(tx('Find the problem', 'समस्या पहचानें')) + '</button></div>';
      const upd = () => { $('#find', el).disabled = !selT.size; };
      $('#syms', el).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; selT.has(b.dataset.t) ? selT.delete(b.dataset.t) : selT.add(b.dataset.t); pressed(b, selT.has(b.dataset.t)); upd(); };
      $('#parts', el).onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; selP.has(b.dataset.p) ? selP.delete(b.dataset.p) : selP.add(b.dataset.p); pressed(b, selP.has(b.dataset.p)); };
      $('#find', el).onclick = async () => {
        let riskIds = [];
        try { riskIds = (await App.getWeather()).alerts.filter(a => a.problem).map(a => a.problem); } catch (e) {}
        S.doctor = { crop: c.id, source: 'pick', tags: [...selT], matches: scoreProblems(c.id, [...selT], [...selP], riskIds) };
        go('diagnosis');
      };
    }
  };

  function scoreProblems(cropId, tags, parts, riskIds) {
    const m = month();
    return S.data.problems.filter(p => p.crops.includes(cropId)).map(p => {
      const hits = p.tags.filter(t => tags.includes(t)).length;
      if (!hits) return null;
      const partHit = parts.length ? p.parts.some(x => parts.includes(x)) : false;
      const season = p.months.includes(m);
      const wx = (riskIds || []).includes(p.id);
      const score = hits * 3 + (partHit ? 1.2 : 0) + (season ? 1.5 : 0) + (wx ? 1 : 0) - (parts.length && !partHit ? 1 : 0);
      const max = 3 * Math.min(Math.max(tags.length, 1), p.tags.length) + 1.2 + 1.5 + 1;
      const why = [];
      if (season) why.push(tx('common this month', 'इस महीने आम'));
      if (wx) why.push(tx('weather favours it now', 'अभी मौसम इसके अनुकूल'));
      return { id: p.id, conf: Math.max(0.05, Math.min(0.95, score / max)), why: why.join(', ') };
    }).filter(Boolean).sort((a, b) => b.conf - a.conf).slice(0, 4);
  }

  /* ---------- photo / speak with AI ---------- */
  VIEWS.photo = {
    section: 'doctor', title: (a) => a === 'speak' ? tx('Speak the problem', 'बोलकर बताइए') : tx('Photo check', 'फोटो जाँच'),
    async render(el, arg) {
      const h = await I18N.getHealth();
      const c = crop(S.ctx.crop) || S.data.local.crops[0];
      let photo = null;
      el.innerHTML = '<div class="stack"><div class="row"><span style="font-size:34px">' + c.icon + '</span><div><h2>' + esc(pick(c)) + '</h2><a href="#/doctor" class="small">' + esc(tx('Change crop', 'फसल बदलें')) + '</a></div></div>' +
        (arg === 'speak' ? '' : '<div class="shot" id="shot"><div class="ph"><div class="em">🌿</div><b data-say>' + esc(tx('Take a close, clear photo of the sick part', 'बीमार हिस्से की पास से, साफ़ फोटो लें')) + '</b><div class="small">' + esc(tx('In daylight. Leaf, ear or pod filling the photo.', 'दिन की रोशनी में। पत्ता, बाली या फली फोटो में भरी हो।')) + '</div></div></div>' +
        '<div class="btn-row"><button class="btn primary" id="cam">' + icon('camera') + esc(tx('Camera', 'कैमरा')) + '</button><button class="btn soft" id="gal">' + icon('image') + esc(tx('Gallery', 'गैलरी')) + '</button></div>') +
        '<div class="card tint"><h3 data-say>' + esc(arg === 'speak' ? tx('Tap the mic and tell us what you see', 'माइक दबाएँ और बताइए क्या दिख रहा है') : tx('Anything else? (optional)', 'और कुछ? (ज़रूरी नहीं)')) + '</h3>' +
        '<div style="margin:14px 0"><button class="mic" id="mic" aria-label="Speak">' + icon('mic') + '</button><div class="tiny center" id="micNote" style="margin-top:8px">' + esc(tx('Tap to speak, tap again to stop', 'बोलने के लिए दबाएँ, रोकने के लिए फिर दबाएँ')) + '</div></div>' +
        '<textarea class="input" id="desc" placeholder="' + esc(tx('e.g. small green insects on the flowers, leaves sticky', 'जैसे: फूलों पर छोटे हरे कीड़े, पत्ते चिपचिपे')) + '"></textarea></div>' +
        '<button class="btn mauve block" id="ask" disabled>' + icon('sparkle') + esc(tx('Check with AI', 'AI से जाँचें')) + '</button>' +
        (h.gemini ? '' : '<div class="note warn small">' + esc(tx('AI is not switched on yet, so we can only save your note. Try "Pick what you see".', 'AI अभी चालू नहीं, इसलिए सिर्फ़ नोट सेव होगा। "जो दिखे वो चुनें" आज़माएँ।')) + '</div>') +
        '<p class="tiny">🔒 ' + esc(tx('The photo is sent to Google Gemini through our server only to check it. We do not keep it.', 'फोटो सिर्फ़ जाँच के लिए हमारे सर्वर से Google Gemini को भेजी जाती है। हम इसे नहीं रखते।')) + '</p></div>';
      const desc = $('#desc', el), ask = $('#ask', el);
      const upd = () => { ask.disabled = !(photo || desc.value.trim().length > 3); };
      desc.oninput = upd;
      const take = async cap => {
        const f = await App.pickPhoto(cap); if (!f) return;
        const img = await App.fileToImage(f);
        photo = App.toJpeg(img, 1024, 0.8);
        $('#shot', el).innerHTML = '<img src="' + photo + '" alt="">'; upd();
      };
      if ($('#cam', el)) { $('#cam', el).onclick = () => take(true); $('#gal', el).onclick = () => take(false); }
      micButton($('#mic', el), $('#micNote', el), text => { desc.value = (desc.value + ' ' + text).trim(); upd(); });
      ask.onclick = async () => {
        if (!h.gemini) { App.addRecord({ type: 'note', crop: c.id, title: tx('Crop note', 'फसल नोट'), detail: desc.value }); return; }
        ask.disabled = true; ask.innerHTML = '<span class="spinner" style="width:22px;height:22px;border-width:3px;margin:0"></span> ' + esc(tx('Checking…', 'जाँच रहे हैं…'));
        try {
          const probs = S.data.problems.filter(p => p.crops.includes(c.id));
          const body = { crop: { id: c.id, en: c.en }, month: month(), place: 'Jhunjhunu, Rajasthan', description: desc.value.trim(), lang: I18N.lang,
            candidates: probs.map(p => ({ id: p.id, name: p.en, signs: p.what.en })) };
          if (photo) { body.image = photo.split(',')[1]; body.mime = 'image/jpeg'; }
          const r = await fetch('/api/diagnose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          const j = await r.json();
          if (!r.ok) throw new Error(j.error || 'AI error');
          S.doctor = { crop: c.id, source: 'ai', photo, status: j.status, matches: (j.matches || []).filter(m => problem(m.id)).map(m => ({ id: m.id, conf: m.confidence, why: m.why })), other: j.other, advice: j.advice, note: desc.value.trim() };
          go('diagnosis');
        } catch (e) {
          toast(tx('AI check failed. Try "Pick what you see".', 'AI जाँच नहीं हो पाई। "जो दिखे वो चुनें" आज़माएँ।'), 3500);
          ask.disabled = false; ask.innerHTML = icon('sparkle') + esc(tx('Check with AI', 'AI से जाँचें'));
        }
      };
    }
  };

  function micButton(btn, note, onText) {
    let ctl = null;
    btn.onclick = async () => {
      if (ctl) { ctl.stop(); return; }
      try {
        ctl = await I18N.listen(lv => { btn.style.transform = 'scale(' + (1 + lv * 0.25) + ')'; });
        btn.classList.add('live'); note.textContent = tx('Listening… tap to stop', 'सुन रहे हैं… रोकने के लिए दबाएँ');
        const text = await ctl.result;
        if (text) onText(text); else toast(tx('Did not catch that. Try again.', 'सुनाई नहीं दिया। फिर कोशिश करें।'));
      } catch (e) {
        toast(e.message === 'no-mic' ? tx('Voice input is not available on this phone. Please type.', 'इस फ़ोन पर बोलकर लिखना उपलब्ध नहीं। लिखकर बताइए।') : tx('Could not hear. Please type instead.', 'सुन नहीं पाए। लिखकर बताइए।'), 3500);
      }
      ctl = null; btn.classList.remove('live'); btn.style.transform = ''; note.textContent = tx('Tap to speak, tap again to stop', 'बोलने के लिए दबाएँ, रोकने के लिए फिर दबाएँ');
    };
  }

  /* ---------- diagnosis result ---------- */
  VIEWS.diagnosis = {
    section: 'doctor', title: () => tx('Likely problem', 'संभावित समस्या'), backTo: 'doctor',
    async render(el) {
      const d = S.doctor;
      if (!d) return go('doctor');
      const c = crop(d.crop);
      let html = '<div class="stack">';
      if (d.photo) html += '<div class="shot" style="min-height:0"><img src="' + d.photo + '" alt=""></div>';
      if (d.status === 'unclear') html += '<div class="note warn" data-say>📷 ' + esc(tx('The photo is not clear enough. Take it closer, in daylight.', 'फोटो साफ़ नहीं है। पास से, दिन की रोशनी में लें।')) + '</div>';
      if (d.status === 'healthy') html += '<div class="note" data-say>🌱 ' + esc(tx('The plant looks healthy in this photo.', 'इस फोटो में पौधा स्वस्थ दिखता है।')) + '</div>';
      if (d.status === 'not_plant') html += '<div class="note warn" data-say>' + esc(tx('This does not look like a crop plant. Please try again.', 'यह फसल का पौधा नहीं लगता। फिर कोशिश करें।')) + '</div>';
      if (d.matches && d.matches.length) {
        html += '<h2 data-say>' + esc(tx('Most likely for your ' + c.en.toLowerCase(), 'आपकी ' + c.hi + ' में सबसे संभावित')) + '</h2>';
        d.matches.forEach((m, i) => {
          const p = problem(m.id);
          html += '<button class="card prob" style="width:100%;text-align:left;border:0" data-p="' + p.id + '"><div class="em ' + (i === 0 ? 'b-mauve' : 'b-teal') + '">' + typeIcon(p.type) + '</div><div class="grow"><b' + (i === 0 ? ' data-say' : '') + '>' + esc(pick(p)) + '</b><div class="small muted">' + esc(pick(p.what)).slice(0, 90) + '…</div>' +
            '<div class="meter"><i style="width:' + Math.round(m.conf * 100) + '%"></i></div><div class="tiny">' + esc(m.conf > 0.6 ? tx('Strong match', 'मज़बूत मिलान') : m.conf > 0.35 ? tx('Possible', 'संभव') : tx('Less likely', 'कम संभावना')) + (m.why ? ' · ' + esc(m.why) : '') + '</div></div><span style="font-size:22px">›</span></button>';
        });
      } else if (!d.other) {
        html += '<div class="card center"><div style="font-size:42px">🤔</div><h2 data-say>' + esc(tx('No clear match', 'साफ़ मिलान नहीं')) + '</h2><p class="muted" data-say>' + esc(tx('Show the plant to the KVK or call the Kisan Call Centre.', 'पौधा KVK को दिखाएँ या किसान कॉल सेंटर पर फ़ोन करें।')) + '</p></div>';
      }
      if (d.other && d.other.name) html += '<div class="card tint"><div class="card-h"><span style="font-size:26px">🔎</span><div><div class="tiny">' + esc(tx('AI also suggests (not in our guide)', 'AI का एक और सुझाव (हमारी गाइड में नहीं)')) + '</div><b data-notr>' + esc(d.other.name) + '</b></div></div><p class="small muted" data-notr>' + esc(d.other.why || '') + '</p><p class="small" style="margin-top:8px">' + esc(tx('We have no checked advice for this. Ask the KVK before buying anything.', 'इसके लिए हमारे पास जाँची हुई सलाह नहीं। कुछ खरीदने से पहले KVK से पूछें।')) + '</p></div>';
      if (d.advice) html += '<div class="note small" data-notr>💬 ' + esc(d.advice) + '</div>';
      html += '<div class="btn-row"><a class="btn soft" href="tel:' + KCC + '">' + icon('phone') + esc(tx('Call expert', 'विशेषज्ञ को फ़ोन')) + '</a><button class="btn soft-mauve" id="again">↺ ' + esc(tx('Try again', 'फिर से')) + '</button></div>';
      html += '<p class="tiny center">' + esc(d.source === 'ai' ? tx('Checked by AI (Google Gemini). AI can be wrong.', 'AI (Google Gemini) द्वारा जाँचा गया। AI गलत भी हो सकता है।') : tx('Matched from the signs you picked, the month and the weather.', 'आपके चुने निशानों, महीने और मौसम से मिलान।')) + '</p></div>';
      paint(el, html);
      el.onclick = e => { const b = e.target.closest('[data-p]'); if (b) go('problem/' + b.dataset.p); };
      $('#again', el).onclick = () => go('doctor');
    }
  };

  /* ---------- problem detail ---------- */
  VIEWS.problem = {
    section: 'doctor', title: (id) => { const p = problem(id); return p ? pick(p) : ''; },
    async render(el, id) {
      const p = problem(id);
      if (!p) return go('doctor');
      const c = crop(S.ctx.crop && p.crops.includes(S.ctx.crop) ? S.ctx.crop : p.crops[0]);
      let risk = null;
      try { risk = (await App.getWeather()).alerts.find(a => a.problem === p.id); } catch (e) {}
      paint(el, '<div class="stack"><div class="hero"><div class="row"><div style="font-size:44px">' + typeIcon(p.type) + '</div><div class="grow"><div class="tiny">' + esc(p.crops.map(x => pick(crop(x))).join(' · ')) + '</div><h1 data-say>' + esc(pick(p)) + '</h1></div></div>' +
        '<p data-say style="margin-top:10px">' + esc(pick(p.what)) + '</p></div>' +
        (risk ? '<div class="alert ' + risk.level + '"><span class="ai">🌦️</span><div><b data-say>' + esc(pick(risk.title)) + '</b><p>' + esc(pick(risk.text)) + '</p></div></div>' : '') +
        '<div class="section-title">🌱 ' + esc(tx('Do this first (no chemicals)', 'पहले यह करें (बिना दवा)')) + '</div><div class="card"><ol class="steps" data-say>' + (I18N.lang === 'hi' ? p.steps.hi : p.steps.en).map(s => '<li>' + esc(s) + '</li>').join('') + '</ol></div>' +
        (p.threshold ? '<div class="section-title">📏 ' + esc(tx('When is spraying needed?', 'दवा कब ज़रूरी है?')) + '</div><div class="card teal"><p data-say>' + esc(pick(p.threshold)) + '</p></div>' : '') +
        '<div class="section-title">🧪 ' + esc(tx('Chemicals to ask for', 'कौन सी दवा माँगें')) + '</div><div class="card">' +
        (p.actives.length ? '<div class="ais" data-notr>' + p.actives.map(a => '<span class="ai-tag">' + esc(a) + '</span>').join('') + '</div>' : '') +
        (p.activesNote ? '<p class="small" style="margin-top:10px" data-say>' + esc(pick(p.activesNote)) + '</p>' : '') +
        '<p class="tiny" style="margin-top:10px">' + esc(tx('Names of the chemical inside, not brands. Any brand with this chemical, registered for ' + c.en + ', is fine. Read the label for the dose.', 'ये अंदर के रसायन के नाम हैं, ब्रांड नहीं। ' + c.hi + ' के लिए पंजीकृत इस रसायन वाला कोई भी ब्रांड ठीक है। मात्रा लेबल पर पढ़ें।')) + '</p><div style="margin-top:8px">' + unverified() + '</div></div>' +
        (p.actives.length ? '<button class="btn primary block" id="toCheck">' + icon('scan') + esc(tx('At the shop: check the pack', 'दुकान पर: पैक जाँचें')) + '</button><button class="btn soft block" id="toDose">💧 ' + esc(tx('How much to spray', 'कितना छिड़कें')) + '</button>' : '') +
        '<div class="btn-row"><a class="btn soft-mauve" href="tel:' + KCC + '">' + icon('phone') + esc(tx('Ask expert', 'विशेषज्ञ से पूछें')) + '</a><button class="btn soft-mauve" id="save">' + icon('save') + esc(tx('Save', 'सेव करें')) + '</button></div></div>');
      const setCtx = () => { S.ctx = { crop: c.id, problem: p.id }; App.saveCtx(); };
      if ($('#toCheck', el)) { $('#toCheck', el).onclick = () => { setCtx(); go('check'); }; $('#toDose', el).onclick = () => { setCtx(); go('dose'); }; }
      $('#save', el).onclick = () => App.addRecord({ type: 'diagnosis', crop: c.id, problem: p.id, title: p.en + ' – ' + c.en, titleHi: p.hi + ' – ' + c.hi });
    }
  };

  /* ==============================================================
     CHECK THE PACK
     ============================================================== */
  let ocrWorker = null;

  function ctxCard() {
    const c = crop(S.ctx.crop), p = problem(S.ctx.problem);
    return '<div class="card teal row" id="ctxCard"><div style="font-size:30px">' + (c ? c.icon : '🌾') + '</div><div class="grow"><div class="tiny">' + esc(tx('Checking for', 'किसके लिए जाँच')) + '</div><b>' + esc(c ? pick(c) : tx('Crop not chosen', 'फसल नहीं चुनी')) + (p ? ' · ' + esc(pick(p)) : '') + '</b></div><button class="btn ghost sm" id="ctxEdit">' + esc(tx('Change', 'बदलें')) + '</button></div>';
  }

  function ctxSheet(after) {
    const cur = S.ctx.crop;
    const draw = (s) => {
      const probs = S.ctx.crop ? S.data.problems.filter(p => p.crops.includes(S.ctx.crop) && p.actives.length) : [];
      s.innerHTML = '<div class="grab"></div><h2>' + esc(tx('Your crop', 'आपकी फसल')) + '</h2><div class="choices" style="margin:12px 0">' + S.data.local.crops.map(c => '<button class="choice" data-c="' + c.id + '" aria-pressed="' + (c.id === S.ctx.crop) + '"><span class="em">' + c.icon + '</span><b>' + esc(pick(c)) + '</b></button>').join('') + '</div>' +
        (probs.length ? '<h3>' + esc(tx('Problem (optional)', 'समस्या (ज़रूरी नहीं)')) + '</h3><div class="chips" style="margin:10px 0 16px"><button class="chip" data-pr="" aria-pressed="' + !S.ctx.problem + '">' + esc(tx('Not sure', 'पता नहीं')) + '</button>' + probs.map(p => '<button class="chip" data-pr="' + p.id + '" aria-pressed="' + (p.id === S.ctx.problem) + '">' + esc(pick(p)) + '</button>').join('') + '</div>' : '') +
        '<button class="btn primary block" data-close>' + esc(tx('Done', 'हो गया')) + '</button>';
      App.translate(s);
    };
    sheet('', (s) => {
      draw(s);
      s.addEventListener('click', e => {
        const c = e.target.closest('[data-c]'), pr = e.target.closest('[data-pr]');
        if (c) { S.ctx.crop = c.dataset.c; if (S.ctx.crop !== cur) S.ctx.problem = null; App.saveCtx(); draw(s); }
        if (pr) { S.ctx.problem = pr.dataset.pr || null; App.saveCtx(); draw(s); }
        if (e.target.closest('[data-close]')) after ? after() : App.render();
      });
    });
  }

  VIEWS.check = {
    title: () => tx('Check the pack', 'पैक जाँचें'), backTo: 'home',
    async render(el) {
      el.innerHTML = '<div class="stack">' + ctxCard() +
        '<div class="shot" id="shot"><div class="ph"><div class="em">📦</div><b data-say>' + esc(tx('Photo of the front of the pack', 'पैक के सामने की फोटो')) + '</b><div class="small">' + esc(tx('Whole label in the photo, colour band visible, no glare.', 'पूरा लेबल फोटो में, रंगीन पट्टा दिखे, चमक न हो।')) + '</div></div></div>' +
        '<div class="btn-row"><button class="btn primary" id="cam">' + icon('camera') + esc(tx('Camera', 'कैमरा')) + '</button><button class="btn soft" id="gal">' + icon('image') + esc(tx('Gallery', 'गैलरी')) + '</button></div>' +
        '<div id="prog" hidden><div class="row" style="justify-content:space-between"><span class="small" id="progL">…</span><span class="small" id="progP" data-notr>0%</span></div><div class="progress" style="margin-top:6px"><i id="progF"></i></div><p class="tiny" style="margin-top:6px">' + esc(tx('Reading happens on your phone. The photo is not uploaded.', 'पढ़ाई आपके फ़ोन पर ही होती है। फोटो अपलोड नहीं होती।')) + '</p></div>' +
        '<button class="btn ghost block" id="type">' + icon('keyboard') + esc(tx('No photo? Type the details instead', 'फोटो नहीं? जानकारी लिखकर जाँचें')) + '</button>' +
        '<div class="card tint"><h3>' + esc(tx('We answer three questions', 'हम तीन सवालों का जवाब देते हैं')) + '</h3><ul class="reasons"><li><i>⚖️</i>' + esc(tx('Is the label lawful?', 'क्या लेबल कानूनी है?')) + '</li><li><i>🛡️</i>' + esc(tx('Is it safe?', 'क्या यह सुरक्षित है?')) + '</li><li><i>📍</i>' + esc(tx('Does it suit our area and your crop?', 'क्या यह हमारे इलाके और आपकी फसल के लिए सही है?')) + '</li></ul>' +
        '<p class="tiny" style="margin-top:8px">' + esc(tx('A photo can check the label, not what is inside the bottle. Only a lab can test that. Keep your bill.', 'फोटो से लेबल जाँचा जा सकता है, बोतल के अंदर क्या है यह नहीं। वह सिर्फ़ लैब जाँच सकती है। बिल संभालकर रखें।')) + '</p></div></div>';
      $('#ctxEdit', el).onclick = () => ctxSheet();
      const run = async cap => {
        const f = await App.pickPhoto(cap); if (!f) return;
        const img = await App.fileToImage(f);
        const photo = App.toJpeg(img, 1600, 0.85);
        $('#shot', el).innerHTML = '<img id="capImg" src="' + photo + '" alt="">';
        const capImg = $('#capImg', el);
        await new Promise(r => capImg.complete ? r() : capImg.onload = r);
        let vision = {};
        try { vision = Vision.analyse(capImg); } catch (e) {}
        S.check = { photo, vision, ocrText: '' };
        await readLabel(capImg, el);
        go('confirm');
      };
      $('#cam', el).onclick = () => run(true);
      $('#gal', el).onclick = () => run(false);
      $('#type', el).onclick = () => { S.check = { photo: null, vision: {}, ocrText: '' }; go('confirm'); };
    }
  };

  async function readLabel(img, el) {
    const prog = $('#prog', el), fill = $('#progF', el), pct = $('#progP', el), lab = $('#progL', el);
    prog.hidden = false;
    const set = (p, t) => { fill.style.width = Math.round(p * 100) + '%'; pct.textContent = Math.round(p * 100) + '%'; if (t) lab.textContent = t; };
    if (typeof Tesseract === 'undefined') {
      set(0.02, tx('Loading the text reader', 'टेक्स्ट रीडर लोड हो रहा है'));
      await new Promise(res => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; sc.onload = res; sc.onerror = res; document.head.appendChild(sc); });
    }
    if (typeof Tesseract === 'undefined') { toast(tx('Text reader needs internet the first time. Type the details.', 'टेक्स्ट रीडर को पहली बार इंटरनेट चाहिए। जानकारी लिखें।'), 3500); return; }
    set(0.03, tx('Starting the reader', 'रीडर शुरू हो रहा है'));
    try {
      if (!ocrWorker) {
        /* Hindi is not decoration: Rule 19(7) requires it, so without
           the Devanagari model that check could only ever fail. */
        ocrWorker = await Tesseract.createWorker(['eng', 'hin'], 1, {
          logger: m => {
            const base = m.status === 'recognizing text' ? 0.55 : 0.05, span = m.status === 'recognizing text' ? 0.45 : 0.5;
            set(Math.min(0.99, base + (m.progress || 0) * span), m.status === 'recognizing text' ? tx('Reading the label', 'लेबल पढ़ रहे हैं') : tx('Getting ready (first time downloads language data)', 'तैयारी (पहली बार भाषा डेटा डाउनलोड होगा)'));
          }
        });
      }
      const out = await ocrWorker.recognize(img);
      S.check.ocrText = (out && out.data && out.data.text) || '';
      set(1, tx('Done', 'हो गया'));
    } catch (e) {
      toast(tx('Could not read the label. Type the details on the next screen.', 'लेबल नहीं पढ़ पाए। अगली स्क्रीन पर जानकारी लिखें।'), 3500);
    }
  }

  VIEWS.confirm = {
    section: 'check', title: () => tx('Check what we read', 'जो पढ़ा उसे जाँचें'), backTo: 'check',
    async render(el) {
      if (!S.check) return go('check');
      const f = Rules.extract(S.check.ocrText || '');
      const band = S.check.vision.band || '';
      const field = (id, en, hi, v, ph) => '<div class="field"><label for="' + id + '">' + esc(tx(en, hi)) + '</label><input class="input" id="' + id + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '" data-notr></div>';
      const bands = [['red', '🟥', 'Red', 'लाल'], ['yellow', '🟨', 'Yellow', 'पीला'], ['blue', '🟦', 'Blue', 'नीला'], ['green', '🟩', 'Green', 'हरा']];
      const sigs = [['POISON', 'POISON / विष'], ['DANGER', 'DANGER / खतरा'], ['CAUTION', 'CAUTION / सावधान']];
      el.innerHTML = '<div class="stack">' + (S.check.photo ? '<div class="shot" style="min-height:0"><img src="' + S.check.photo + '" alt=""></div>' : '') +
        '<p class="muted small" data-say>' + esc(S.check.ocrText ? tx('Please fix anything we read wrong. Empty means we did not find it.', 'जो गलत पढ़ा उसे ठीक करें। खाली मतलब हमें नहीं मिला।') : tx('Type what is printed on the pack. Leave empty if it is not printed.', 'पैक पर जो छपा है वह लिखें। न छपा हो तो खाली छोड़ें।')) + '</p>' +
        '<div class="card"><div class="stack">' +
        field('fProduct', 'Chemical name and strength (e.g. Imidacloprid 17.8% SL)', 'रसायन का नाम और ताकत (जैसे Imidacloprid 17.8% SL)', Rules.guessProductLine(S.check.ocrText, f), 'Chlorpyriphos 20% EC') +
        field('fRegno', 'Registration no. (CIR…)', 'पंजीकरण संख्या (CIR…)', f.regno) +
        '<div class="btn-row">' + field('fBatch', 'Batch no.', 'बैच नंबर', f.batch) + field('fNet', 'Net content', 'कुल मात्रा', f.netContent, '500 ml') + '</div>' +
        '<div class="btn-row">' + field('fMfg', 'Made on', 'बनने की तारीख', f.mfgDate, '03/2026') + field('fExp', 'Expiry', 'एक्सपायरी', f.expDate, '02/2028') + '</div>' +
        field('fMaker', 'Made / marketed by', 'निर्माता / विक्रेता', f.maker) + '</div></div>' +
        '<div class="card"><h3>' + esc(tx('Colour band on the pack', 'पैक पर रंगीन पट्टा')) + '</h3><p class="tiny" style="margin:4px 0 10px">' + esc(band ? tx('We read ' + band + ' from the photo (' + S.check.vision.bandConfidence + ' confidence). Change it if wrong.', 'फोटो से ' + Rules.COLOR_HI[band] + ' पढ़ा। गलत हो तो बदलें।') : tx('Look at the pack and tap the colour you see.', 'पैक देखकर जो रंग दिखे उस पर दबाएँ।')) + '</p>' +
        '<div class="chips" id="bandPick">' + bands.map(b => '<button class="chip" data-b="' + b[0] + '" aria-pressed="' + (band === b[0]) + '">' + b[1] + ' ' + esc(tx(b[2], b[3])) + '</button>').join('') + '</div>' +
        '<h3 style="margin-top:16px">' + esc(tx('Warning word', 'चेतावनी शब्द')) + '</h3><div class="chips" id="sigPick" style="margin-top:8px" data-notr>' + sigs.map(s => '<button class="chip mauve" data-s="' + s[0] + '" aria-pressed="' + (f.signal === s[0]) + '">' + s[1] + '</button>').join('') + '</div></div>' +
        '<div class="card"><h3>' + esc(tx('Is this printed on the pack?', 'क्या यह पैक पर छपा है?')) + '</h3>' +
        tg('fHindi', f.hasHindi, 'Hindi text (and English)', 'हिंदी (और अंग्रेज़ी) में लिखा') + tg('fChildren', f.children, '"Keep out of reach of children"', '"बच्चों की पहुँच से दूर रखें"') +
        tg('fAntidote', f.antidote, 'First aid / antidote', 'प्राथमिक उपचार / इलाज') + tg('fDiamond', false, 'Big diamond-shaped poison mark', 'बड़ा चौकोर (डायमंड) ज़हर का निशान') + '</div>' +
        ctxCard() + '<button class="btn primary block" id="go">' + icon('check') + esc(tx('Check now', 'अभी जाँचें')) + '</button></div>';
      $('#ctxEdit', el).onclick = () => ctxSheet(() => { $('#ctxCard', el).outerHTML = ctxCard(); $('#ctxEdit', el).onclick = () => ctxSheet(); App.translate(el); });
      ['bandPick', 'sigPick'].forEach(id => $('#' + id, el).onclick = e => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') !== 'true'; $$('#' + id + ' button', el).forEach(x => pressed(x, false)); pressed(b, on); });
      $('#go', el).onclick = () => {
        const v = id => $('#' + id, el).value.trim();
        const chosen = id => { const b = $$('#' + id + ' button', el).find(x => x.getAttribute('aria-pressed') === 'true'); return b ? (b.dataset.b || b.dataset.s) : null; };
        const productLine = v('fProduct');
        const fields = Object.assign({}, f, {
          regno: v('fRegno') || null, batch: v('fBatch') || null, mfgDate: v('fMfg') || null, expDate: v('fExp') || null,
          netContent: v('fNet') || null, maker: v('fMaker') || null,
          hasHindi: $('#fHindi', el).checked, hasEnglish: true, children: $('#fChildren', el).checked, antidote: $('#fAntidote', el).checked
        });
        const sig = chosen('sigPick');
        fields.signal = sig; fields.signalsFound = sig ? [sig] : [];
        const st = productLine.match(/([0-9]+(?:\.[0-9]+)?)\s*%\s*(?:w\/w|w\/v)?\s*([A-Z]{2,3})\b/i);
        if (st) { fields.strength = st[1] + '%'; fields.form = st[2].toUpperCase(); }
        fields.expiryDate = Rules.parseLabelDate(fields.expDate);
        fields.raw = (S.check.ocrText || '') + '\n' + productLine;
        fields._match = Rules.matchProduct(fields, S.data.reg, productLine);
        const vis = Object.assign({}, S.check.vision, { band: chosen('bandPick'), bandConfidence: chosen('bandPick') === S.check.vision.band ? S.check.vision.bandConfidence || 'high' : 'high', diamond: $('#fDiamond', el).checked ? true : undefined });
        const res = Rules.run(fields, vis, S.data.reg);
        S.check.fields = fields; S.check.productLine = productLine; S.check.result = res;
        go('result');
      };
    }
  };

  const tg = (id, on, en, hi) => '<label class="toggle"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span>' + esc(tx(en, hi)) + '</span></label>';

  VIEWS.result = {
    section: 'check', title: () => tx('Result', 'नतीजा'), backTo: 'check',
    async render(el) {
      const ck = S.check;
      if (!ck || !ck.result) return go('check');
      const res = ck.result, reg = S.data.reg;
      const prob = problem(S.ctx.problem);
      let w = null; try { w = await App.getWeather(); } catch (e) {}
      const A = Rules.threeAnswers(res, { crop: S.ctx.crop, problem: prob }, reg, S.data.local, w);
      const p = res.product;
      const cat = A.safe.cat;
      const ppe = cat ? reg.ppe[cat] : reg.ppe['2'];
      const answer = (q, a, extra) => '<div class="answer ' + a.state + '"><div class="face">' + stateFace(a.state) + '</div><div class="grow"><div class="q">' + esc(q) + '</div><div class="a" data-say>' + esc(pick(a.word)) + '</div>' + extra + '</div></div>';
      let html = '<div class="stack">' +
        (p ? '<div class="card tint row"><div style="font-size:30px">🧴</div><div class="grow"><div class="tiny">' + esc(tx('We think this is', 'हमारे हिसाब से यह है')) + '</div><b data-notr>' + esc(p.ai + ' ' + p.strength + ' ' + p.form) + '</b><div class="tiny" data-notr>' + esc((p.trade || []).join(', ')) + '</div></div></div>' : '') +
        answer(tx('Is the label lawful?', 'क्या लेबल कानूनी है?'), A.lawful, '<p class="small" data-say>' + esc(pick(A.lawful.line)) + '</p>') +
        answer(tx('Is it safe?', 'क्या यह सुरक्षित है?'), A.safe, '<p class="small" data-say>' + esc(pick(A.safe.line)) + '</p>' + (A.safe.flags || []).map(fl => reg.flags[fl] ? '<span class="flag">⚠ ' + esc(pick(reg.flags[fl])) + '</span>' : '').join('') + (p && p.flag_note ? '<p class="tiny" style="margin-top:6px">' + esc(I18N.lang === 'hi' && p.flag_note_hi ? p.flag_note_hi : p.flag_note) + '</p>' : '')) +
        answer(tx('Does it suit our area and your crop?', 'क्या यह हमारे इलाके और आपकी फसल के लिए सही है?'), A.local, '<ul class="reasons">' + A.local.reasons.map(r => '<li><i>' + (r.ok === true ? '✅' : r.ok === false ? '❌' : 'ℹ️') + '</i><span>' + esc(pick(r.t)) + '</span></li>').join('') + '</ul>') +
        '<div class="section-title">🧤 ' + esc(tx('Wear this when you spray', 'छिड़काव करते समय यह पहनें')) + '</div><div class="ppe">' + (I18N.lang === 'hi' ? ppe.hi : ppe.en).map(x => '<div>🛡️ ' + esc(x) + '</div>').join('') + '</div>' +
        '<div class="btn-row">' + (p ? '<button class="btn primary" id="dose">💧 ' + esc(tx('Safe dose', 'सही मात्रा')) + '</button>' : '') + '<button class="btn soft" id="save">' + icon('save') + esc(tx('Save', 'सेव')) + '</button></div>' +
        '<div class="btn-row"><button class="btn soft-mauve" id="share">' + icon('share') + esc(tx('Share', 'शेयर')) + '</button><button class="btn danger" id="report">🚩 ' + esc(tx('Report bad pack', 'खराब पैक की शिकायत')) + '</button></div>' +
        '<details class="card"><summary style="cursor:pointer;font-weight:700">📋 ' + esc(tx('All ' + res.checks.length + ' label checks', 'लेबल की सभी ' + res.checks.length + ' जाँचें')) + ' <span class="pill pass">' + res.counts.pass + ' ✓</span> <span class="pill fail">' + res.counts.fail + ' ✗</span> <span class="pill warn">' + res.counts.warn + ' !</span></summary><ul class="checks" style="margin-top:10px">' +
        res.checks.map(c => '<li><span class="ic ' + c.state + '">' + ({ pass: '✓', fail: '✗', warn: '!', skip: '–' }[c.state]) + '</span><div class="grow"><b>' + esc(pick(c.label)) + '</b><span>' + esc(pick(c.detail)) + '</span><div class="rule" data-notr>' + esc(c.rule) + '</div></div></li>').join('') + '</ul></details>' +
        '<p class="tiny center">' + esc(tx('A label check cannot prove what is inside the bottle – only a lab can. Keep the bill and the empty pack until harvest.', 'लेबल जाँच से बोतल के अंदर का सच साबित नहीं होता – वह सिर्फ़ लैब कर सकती है। कटाई तक बिल और खाली पैक संभालें।')) + '</p>' + unverified() + '</div>';
      paint(el, html);
      const text = () => [tx('Jaanch pack check', 'जाँच – पैक जाँच'), p ? p.ai + ' ' + p.strength + ' ' + p.form : ck.productLine,
        '⚖️ ' + pick(A.lawful.word) + ' – ' + pick(A.lawful.line), '🛡️ ' + pick(A.safe.word), '📍 ' + pick(A.local.word), tx('Checked on ', 'जाँच की तारीख ') + new Date().toLocaleDateString('en-IN')].join('\n');
      if ($('#dose', el)) $('#dose', el).onclick = () => { S.ctx.product = p.id; App.saveCtx(); go('dose'); };
      $('#save', el).onclick = () => App.addRecord({ type: 'check', crop: S.ctx.crop, product: p ? p.id : null, title: (p ? p.ai + ' ' + p.strength + ' ' + p.form : ck.productLine || 'Pack') + ' – ' + A.lawful.word.en, titleHi: (p ? p.ai + ' ' + p.strength + ' ' + p.form : ck.productLine || 'पैक') + ' – ' + A.lawful.word.hi, verdict: res.verdict.code, batch: ck.fields.batch, regno: ck.fields.regno });
      $('#share', el).onclick = () => App.share('Jaanch', text());
      $('#report', el).onclick = () => sheet('<h2>' + esc(tx('Report a bad pack', 'खराब पैक की शिकायत')) + '</h2><ol class="steps" style="margin:12px 0"><li>' + esc(tx('Keep the pack, the bill and this photo.', 'पैक, बिल और यह फोटो संभालें।')) + '</li><li>' + esc(tx('Go to the Agriculture Officer / Quality Control Inspector of your block.', 'अपने ब्लॉक के कृषि अधिकारी / गुण नियंत्रण निरीक्षक के पास जाएँ।')) + '</li><li>' + esc(tx('Or call the Kisan Call Centre – it is free.', 'या किसान कॉल सेंटर पर फ़ोन करें – मुफ़्त है।')) + '</li></ol><a class="btn primary block" href="tel:' + KCC + '">' + icon('phone') + ' 1800-180-1551</a><button class="btn soft block" style="margin-top:10px" data-close>' + esc(tx('Close', 'बंद करें')) + '</button>');
    }
  };

  /* ==============================================================
     SAFE DOSE
     ============================================================== */
  VIEWS.dose = {
    title: () => tx('Safe dose', 'सही मात्रा'), backTo: 'home', section: 'home',
    async render(el) {
      const reg = S.data.reg, local = S.data.local;
      const localRegs = local.crops.map(c => c.reg);
      const prob = problem(S.ctx.problem);
      const cropRec = crop(S.ctx.crop);
      const st = { pid: S.ctx.product || null, crop: cropRec ? cropRec.reg : null, pest: null, tank: 15, area: 1, unit: 'bigha' };
      if (!st.pid && prob && cropRec) {
        const cand = reg.products.find(p => p.claims.some(c => c.crop === cropRec.reg && c.pests.some(x => prob.regPests.some(y => x.toLowerCase().includes(y.toLowerCase())))));
        if (cand) st.pid = cand.id;
      }
      const prods = reg.products.filter(p => p.claims.some(c => localRegs.includes(c.crop)));
      const other = reg.products.filter(p => !prods.includes(p));
      const draw = () => {
        const p = reg.products.find(x => x.id === st.pid);
        const claims = p ? p.claims : [];
        if (p && (!st.crop || !claims.find(c => c.crop === st.crop))) st.crop = (claims.find(c => localRegs.includes(c.crop)) || claims[0] || {}).crop || null;
        const claim = claims.find(c => c.crop === st.crop);
        if (claim && (!st.pest || !claim.pests.includes(st.pest))) st.pest = (prob && claim.pests.find(x => prob.regPests.some(y => x.toLowerCase().includes(y.toLowerCase())))) || claim.pests[0];
        const d = Rules.dose(claim, st.tank);
        const haPer = { bigha: 1 / Rules.BIGHA_PER_HA, acre: 1 / Rules.ACRE_PER_HA, ha: 1 }[st.unit];
        const ha = (+st.area || 0) * haPer;
        let out = '';
        if (p && claim && d) {
          const tot = [claim.dose[0] * ha, claim.dose[1] * ha].map(x => Math.round(x));
          const water = [claim.water[0] * ha, claim.water[1] * ha];
          const pumps = water.map(x => Math.max(1, Math.round(x / st.tank)));
          const rng = a => a[0] === a[1] ? a[0] : a[0] + '–' + a[1];
          out = '<div class="dose-big"><div class="pump">🎒</div><div class="tiny" style="color:#fff;opacity:.9">' + esc(tx('In one ' + st.tank + '-litre pump, mix', 'एक ' + st.tank + ' लीटर पंप में मिलाएँ')) + '</div><div class="n" data-say data-notr>' + esc(d.perTank) + '</div><div class="u">' + esc(d.unit === 'ml' ? tx('ml of medicine', 'मिली दवा') : tx('grams of medicine', 'ग्राम दवा')) + '</div>' +
            '<div class="tiny" style="color:#fff;opacity:.9;margin-top:8px">' + esc(tx('Never more than ' + d.perTankMax + ' ' + d.unit + ' – more does not work better, it harms you and the soil.', 'कभी ' + d.perTankMax + ' ' + (d.unit === 'ml' ? 'मिली' : 'ग्राम') + ' से ज़्यादा नहीं – ज़्यादा दवा बेहतर काम नहीं करती, आपको और मिट्टी को नुकसान करती है।')) + '</div></div>' +
            '<div class="card"><dl class="kv"><dt>' + esc(tx('For your field', 'आपके खेत के लिए')) + ' (' + esc(st.area + ' ' + unitName(st.unit)) + ')</dt><dd data-notr>' + rng(tot) + ' ' + d.unit + '</dd>' +
            '<dt>' + esc(tx('Number of pumps', 'पंप की संख्या')) + '</dt><dd data-notr>' + rng(pumps) + '</dd>' +
            '<dt>' + esc(tx('Water in total', 'कुल पानी')) + '</dt><dd data-notr>' + rng(water.map(x => Math.round(x))) + ' L</dd>' +
            '<dt>' + esc(tx('Label dose', 'लेबल मात्रा')) + '</dt><dd data-notr>' + d.perHa + ' ' + d.unit + '/ha</dd>' +
            '<dt>' + esc(tx('Wait before harvest', 'कटाई से पहले रुकें')) + '</dt><dd>' + (d.phi ? d.phi + ' ' + esc(tx('days', 'दिन')) : esc(tx('see label', 'लेबल देखें'))) + '</dd></dl>' +
            '<p class="tiny" style="margin-top:10px">' + esc(tx('1 bigha taken as ¼ hectare (pakka bigha). Bigha size differs by village – check yours.', '1 बीघा = ¼ हेक्टेयर (पक्का बीघा) माना है। बीघा का माप गाँव-गाँव अलग होता है – अपना जाँच लें।')) + '</p></div>' +
            '<div class="ppe">' + (I18N.lang === 'hi' ? reg.ppe[p.cat].hi : reg.ppe[p.cat].en).map(x => '<div>🛡️ ' + esc(x) + '</div>').join('') + '</div>' +
            '<div class="btn-row"><button class="btn soft-mauve" id="slip">' + icon('share') + esc(tx('Share dose slip', 'मात्रा पर्ची शेयर करें')) + '</button><button class="btn soft" id="save">' + icon('save') + esc(tx('Save', 'सेव')) + '</button></div>' + unverified();
        } else if (p && claim) {
          out = '<div class="card center"><div style="font-size:40px">📖</div><h2 data-say>' + esc(tx('Read the label for the dose', 'मात्रा लेबल पर पढ़ें')) + '</h2><p class="muted" data-say>' + esc(tx('We do not have a checked dose for this product on this crop yet. Follow the leaflet inside the pack, or ask the KVK.', 'इस फसल पर इस दवा की जाँची हुई मात्रा अभी हमारे पास नहीं है। पैक के अंदर का पर्चा देखें या KVK से पूछें।')) + '</p><a class="btn soft block" style="margin-top:12px" href="tel:' + KCC + '">' + icon('phone') + esc(tx('Ask expert', 'विशेषज्ञ से पूछें')) + '</a></div>';
        } else if (p) {
          out = '<div class="note warn">' + esc(tx('This product has no use listed for the chosen crop.', 'चुनी गई फसल के लिए इस दवा का उपयोग दर्ज नहीं है।')) + '</div>';
        }
        const opt = (x, sel) => '<option value="' + x.id + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.ai + ' ' + x.strength + ' ' + x.form) + '</option>';
        paint(el, '<div class="stack"><div class="card"><div class="stack">' +
          '<div class="field"><label>' + esc(tx('Medicine (chemical on the pack)', 'दवा (पैक पर लिखा रसायन)')) + '</label><select class="input" id="pid" data-notr><option value="">' + esc(tx('— choose —', '— चुनें —')) + '</option><optgroup label="Jhunjhunu crops">' + prods.map(x => opt(x, st.pid)).join('') + '</optgroup><optgroup label="Other">' + other.map(x => opt(x, st.pid)).join('') + '</optgroup></select></div>' +
          (p ? '<div class="field"><label>' + esc(tx('Crop', 'फसल')) + '</label><div class="chips" id="crops">' + claims.map(c => { const lc = local.crops.find(x => x.reg === c.crop); return '<button class="chip" data-c="' + esc(c.crop) + '" aria-pressed="' + (c.crop === st.crop) + '">' + (lc ? lc.icon + ' ' + esc(pick(lc)) : '<span data-notr>' + esc(c.crop) + '</span>') + '</button>'; }).join('') + '</div></div>' : '') +
          (claim ? '<div class="field"><label>' + esc(tx('For which pest/disease', 'किस कीट/रोग के लिए')) + '</label><div class="chips" id="pests" data-notr>' + claim.pests.map(x => '<button class="chip mauve" data-x="' + esc(x) + '" aria-pressed="' + (x === st.pest) + '">' + esc(pestName(x)) + '</button>').join('') + '</div></div>' : '') +
          '<div class="field"><label>' + esc(tx('Pump size', 'पंप का आकार')) + '</label><div class="chips" id="tank">' + [10, 15, 16, 20].map(t => '<button class="chip" data-t="' + t + '" aria-pressed="' + (t === st.tank) + '">' + t + ' L</button>').join('') + '</div></div>' +
          '<div class="field"><label>' + esc(tx('Your field size', 'आपके खेत का आकार')) + '</label><div class="row"><input class="input" id="area" type="number" min="0" step="0.5" inputmode="decimal" value="' + st.area + '" style="max-width:110px" data-notr><div class="chips" id="unit">' + ['bigha', 'acre', 'ha'].map(u => '<button class="chip" data-u="' + u + '" aria-pressed="' + (u === st.unit) + '">' + esc(unitName(u)) + '</button>').join('') + '</div></div></div>' +
          '</div></div>' + out + '</div>');
        $('#pid', el).onchange = e => { st.pid = e.target.value || null; st.crop = null; st.pest = null; draw(); };
        const on = (id, fn) => { const x = $('#' + id, el); if (x) x.onclick = e => { const b = e.target.closest('button'); if (b) { fn(b); draw(); } }; };
        on('crops', b => { st.crop = b.dataset.c; st.pest = null; });
        on('pests', b => st.pest = b.dataset.x);
        on('tank', b => st.tank = +b.dataset.t);
        on('unit', b => st.unit = b.dataset.u);
        $('#area', el).onchange = e => { st.area = Math.max(0, +e.target.value || 0); draw(); };
        if ($('#slip', el)) {
          const lines = () => ['💧 ' + tx('Jaanch dose slip', 'जाँच मात्रा पर्ची'), p.ai + ' ' + p.strength + ' ' + p.form + ' · ' + st.crop + ' · ' + st.pest,
            tx('Per ' + st.tank + ' L pump: ', 'हर ' + st.tank + ' लीटर पंप में: ') + d.perTank + ' ' + d.unit,
            tx('Wait before harvest: ', 'कटाई से पहले: ') + (d.phi ? d.phi + tx(' days', ' दिन') : tx('see label', 'लेबल देखें')),
            tx('Wear gloves and mask. Do not spray in wind or before rain.', 'दस्ताने और मास्क पहनें। हवा में या बारिश से पहले छिड़काव न करें।')].join('\n');
          $('#slip', el).onclick = () => App.share('Jaanch', lines());
          $('#save', el).onclick = () => App.addRecord({ type: 'dose', product: p.id, title: p.ai + ' ' + p.strength + ' – ' + d.perTank + ' ' + d.unit + '/' + st.tank + 'L', titleHi: p.ai + ' ' + p.strength + ' – ' + d.perTank + ' ' + (d.unit === 'ml' ? 'मिली' : 'ग्राम') + '/' + st.tank + 'ली', crop: (local.crops.find(c => c.reg === st.crop) || {}).id });
        }
      };
      draw();
    }
  };
  const pestName = x => (I18N.lang === 'hi' && S.data.reg.pest_hi && S.data.reg.pest_hi[x]) || x;
  const unitName = u => ({ bigha: tx('bigha', 'बीघा'), acre: tx('acre', 'एकड़'), ha: tx('hectare', 'हेक्टेयर') }[u]);

  /* ==============================================================
     ALERTS
     ============================================================== */
  VIEWS.alerts = {
    title: () => tx('Weather & pest alerts', 'मौसम व कीट चेतावनी'), backTo: 'home',
    async render(el) {
      el.innerHTML = '<div class="center" style="padding:40px"><div class="spinner"></div><p class="muted small" style="margin-top:12px">' + esc(tx('Getting the forecast…', 'मौसम का पूर्वानुमान ला रहे हैं…')) + '</p></div>';
      App.translate(el);
      let w;
      try { w = await App.getWeather(true); }
      catch (e) { return paint(el, '<div class="card center"><div style="font-size:42px">📡</div><h2>' + esc(tx('No forecast right now', 'अभी पूर्वानुमान नहीं मिला')) + '</h2><p class="muted">' + esc(tx('Connect to the internet and try again.', 'इंटरनेट जोड़कर फिर कोशिश करें।')) + '</p><button class="btn primary block" style="margin-top:12px" onclick="App.render()">↺ ' + esc(tx('Try again', 'फिर से')) + '</button></div>'); }
      const dn = d => new Date(d).toLocaleDateString(I18N.lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' });
      const sp = w.spray;
      let html = '<div class="stack"><div class="row"><span class="pill info">' + icon('pin', '') + ' ' + esc(App.placeName()) + '</span><button class="chip" id="chg">✏️ ' + esc(tx('Change', 'बदलें')) + '</button><span class="tiny grow" style="text-align:right">' + esc(tx('Updated', 'अपडेट')) + ' ' + new Date(w.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + (w.stale ? ' · ' + esc(tx('offline copy', 'पुरानी कॉपी')) : '') + '</span></div>';
      if (w.now) html += '<div class="card"><div class="now"><div style="font-size:46px">' + w.now.wmo.i + '</div><div class="big" data-notr>' + Math.round(w.now.t) + '°</div><div class="grow"><b data-say>' + esc(pick(w.now.wmo.t)) + '</b><div class="small muted">' + esc(tx('Humidity', 'नमी')) + ' ' + Math.round(w.now.rh) + '% · ' + esc(tx('Wind', 'हवा')) + ' ' + Math.round(w.now.wind) + ' km/h</div></div></div></div>';
      html += '<div class="card ' + (sp.ok ? 'teal' : 'tint') + '"><div class="card-h"><span style="font-size:30px">' + (sp.ok ? '✅' : '🚫') + '</span><div><div class="tiny">' + esc(tx('Spraying today', 'आज छिड़काव')) + '</div><b data-say>' + esc(sp.ok ? tx('Good time: ', 'अच्छा समय: ') + pick(sp.when) : tx('Do not spray now', 'अभी छिड़काव न करें')) + '</b></div></div>' +
        (sp.ok ? '' : '<p class="small" data-say>' + esc(tx('Because ', 'क्योंकि ') + pick(sp.why)) + '</p>') +
        (sp.hours.length ? '<div class="hours" style="margin-top:10px" data-notr>' + sp.hours.map(h => '<div><i class="' + (h.ok ? 'ok' : 'no') + '"></i>' + (h.hr > 12 ? h.hr - 12 : h.hr) + '</div>').join('') + '</div><p class="tiny">' + esc(tx('Green = OK to spray (wind under 15 km/h, no rain for 4 hours, under 33°C)', 'हरा = छिड़काव ठीक (हवा 15 किमी/घंटा से कम, 4 घंटे बारिश नहीं, 33°C से कम)')) + '</p>' : '') + '</div>';
      html += '<div class="section-title">🔔 ' + esc(tx('Alerts for you', 'आपके लिए चेतावनियाँ')) + '</div>';
      if (!w.alerts.length) html += '<div class="card center"><div style="font-size:36px">😊</div><b data-say>' + esc(tx('No warnings for the next days', 'अगले दिनों के लिए कोई चेतावनी नहीं')) + '</b></div>';
      w.alerts.forEach(a => {
        html += '<div class="alert ' + a.level + '"' + (a.problem ? ' data-p="' + a.problem + '" style="cursor:pointer"' : '') + '><span class="ai">' + a.icon + '</span><div class="grow"><b data-say>' + esc(pick(a.title)) + '</b><p data-say>' + esc(pick(a.text)) + '</p>' + (a.problem ? '<div class="tiny" style="margin-top:6px;color:var(--teal-700);font-weight:600">' + esc(tx('What to do →', 'क्या करें →')) + '</div>' : '') + '</div></div>';
      });
      html += '<div class="section-title">📅 ' + esc(tx('Next 7 days', 'अगले 7 दिन')) + '</div><div class="wx">' + w.days.map(d => '<div><div class="d">' + esc(dn(d.date)) + '</div><div class="e">' + d.wmo.i + '</div><div data-notr>' + Math.round(d.tmax) + '°/' + Math.round(d.tmin) + '°</div><div class="r" data-notr>' + (d.rain >= 0.5 ? Math.round(d.rain) + 'mm' : (d.pop || 0) + '%') + '</div></div>').join('') + '</div>';
      if (w.soil) html += '<div class="section-title">🛰️ ' + esc(tx('Field data', 'खेत का डेटा')) + '</div><div class="stat-row"><div class="stat"><b>' + esc(pick(w.soil.word)) + '</b><span>' + esc(tx('Topsoil moisture', 'ऊपरी मिट्टी की नमी')) + '</span></div><div class="stat"><b data-notr>' + (w.soil.et0 ? w.soil.et0.toFixed(1) : '–') + ' mm</b><span>' + esc(tx('Water lost per day', 'रोज़ पानी का नुकसान')) + '</span></div><div class="stat"><b data-notr>' + Math.round(w.days.slice(0, 3).reduce((a, d) => a + (d.rain || 0), 0)) + ' mm</b><span>' + esc(tx('Rain, 3 days', 'बारिश, 3 दिन')) + '</span></div></div>' +
        '<p class="tiny">' + esc(tx('From weather and soil models that use satellite and ground data (Open-Meteo, GloFAS for rivers). Rough guide for your area, not your exact field.', 'उपग्रह और ज़मीनी डेटा वाले मौसम व मिट्टी मॉडल से (Open-Meteo, नदियों के लिए GloFAS)। आपके इलाके का अनुमान, आपके खेत का सटीक नाप नहीं।')) + '</p>';
      html += '<div class="note small">🦗 ' + esc(tx('Locust alerts come from the Locust Warning Organisation (Jodhpur) and the Agriculture Department. Report swarms to the Agriculture Supervisor at once.', 'टिड्डी की चेतावनी टिड्डी चेतावनी संगठन (जोधपुर) और कृषि विभाग देते हैं। टिड्डी दल दिखे तो तुरंत कृषि पर्यवेक्षक को बताएँ।')) + '</div></div>';
      paint(el, html);
      el.onclick = e => { const a = e.target.closest('[data-p]'); if (a) go('problem/' + a.dataset.p); };
      $('#chg', el).onclick = () => placeSheet();
    }
  };

  function placeSheet() {
    sheet('<h2>' + esc(tx('Your place', 'आपकी जगह')) + '</h2><button class="btn soft-mauve block" id="gps2" style="margin:12px 0">' + icon('pin') + esc(tx('Use my location', 'मेरी जगह इस्तेमाल करें')) + '</button><div class="chips">' + S.data.local.places.map(p => '<button class="chip" data-p="' + p.id + '" aria-pressed="' + (!S.prefs.gps && S.prefs.place === p.id) + '">' + esc(pick(p)) + '</button>').join('') + '</div><button class="btn primary block" style="margin-top:16px" data-close>' + esc(tx('Done', 'हो गया')) + '</button>', (s, close) => {
      s.addEventListener('click', e => {
        const b = e.target.closest('[data-p]');
        if (b) { S.prefs.place = b.dataset.p; S.prefs.gps = null; S.weather = null; App.savePrefs(); $$('[data-p]', s).forEach(x => pressed(x, x === b)); }
        if (e.target.closest('#gps2')) locate(() => { close(); App.render(); });
        if (e.target.closest('[data-close]')) App.render();
      });
    });
  }

  /* ==============================================================
     HARMFUL CHEMICALS
     ============================================================== */
  VIEWS.chemicals = {
    title: () => tx('Harmful chemicals', 'हानिकारक रसायन'), backTo: 'home', section: 'home',
    async render(el) {
      const reg = S.data.reg;
      const toxic = reg.products.filter(p => p.cat <= 2 || (p.flags || []).includes('hhp'));
      let tab = 'banned', q = '';
      const draw = () => {
        const f = s => !q || s.toLowerCase().includes(q.toLowerCase());
        let list = '';
        if (tab === 'banned' || tab === 'restricted') {
          const arr = reg.banned[tab === 'banned' ? 'banned_for_use' : 'restricted'].filter(f).sort();
          list = '<div class="note small" data-say>' + esc(pick(reg.banned.why[tab === 'banned' ? 'banned_for_use' : 'restricted'])) + '</div><div class="card"><div class="chips" data-notr>' + (arr.map(n => '<span class="chip" style="cursor:default">' + (tab === 'banned' ? '⛔ ' : '⚠️ ') + esc(n) + '</span>').join('') || '<span class="muted">–</span>') + '</div></div>';
        } else {
          list = '<div class="note small" data-say>' + esc(tx('These are legal but very poisonous (red or yellow band). Use only if the KVK says so, with full protection. Ask if a safer option works.', 'ये कानूनी हैं पर बहुत ज़हरीले (लाल या पीला पट्टा)। सिर्फ़ KVK की सलाह पर, पूरी सुरक्षा के साथ इस्तेमाल करें। पूछें कि कम ज़हरीला विकल्प चलेगा या नहीं।')) + '</div>' +
            toxic.filter(p => f(p.ai + ' ' + (p.trade || []).join(' '))).map(p => '<div class="card"><div class="row"><span style="width:16px;height:40px;border-radius:6px;background:' + reg.categories[p.cat].hex + ';flex:none"></span><div class="grow"><b data-notr>' + esc(p.ai + ' ' + p.strength + ' ' + p.form) + '</b><div class="tiny" data-notr>' + esc((p.trade || []).join(', ')) + '</div><div>' + (p.flags || []).map(fl => reg.flags[fl] ? '<span class="flag">' + esc(pick(reg.flags[fl])) + '</span>' : '').join('') + '</div></div><span class="pill bad">' + esc(I18N.lang === 'hi' ? reg.categories[p.cat].hi : reg.categories[p.cat].label) + '</span></div>' + (p.flag_note ? '<p class="small muted" style="margin-top:8px">' + esc(I18N.lang === 'hi' && p.flag_note_hi ? p.flag_note_hi : p.flag_note) + '</p>' : '') + '</div>').join('');
        }
        paint(el, '<div class="stack"><div class="hero"><h2 data-say>☠️ ' + esc(tx('Know what not to buy', 'जानिए क्या न खरीदें')) + '</h2><p class="small muted" style="margin-top:6px">' + esc(tx('Look for these names on the pack – in small print under the brand name.', 'पैक पर ब्रांड के नीचे छोटे अक्षरों में ये नाम देखें।')) + '</p></div>' +
          '<div class="chips" id="tabs"><button class="chip" data-t="banned" aria-pressed="' + (tab === 'banned') + '">⛔ ' + esc(tx('Banned', 'प्रतिबंधित')) + '</button><button class="chip" data-t="restricted" aria-pressed="' + (tab === 'restricted') + '">⚠️ ' + esc(tx('Restricted', 'सीमित')) + '</button><button class="chip" data-t="toxic" aria-pressed="' + (tab === 'toxic') + '">☠️ ' + esc(tx('Very poisonous', 'बहुत ज़हरीले')) + '</button></div>' +
          '<input class="input" id="q" placeholder="' + esc(tx('Search a chemical name', 'रसायन का नाम खोजें')) + '" value="' + esc(q) + '" data-notr>' + list +
          '<div class="section-title">🗑️ ' + esc(tx('Old or banned stock at home?', 'घर में पुरानी या प्रतिबंधित दवा?')) + '</div><div class="card"><ol class="steps"><li>' + esc(tx('Do not burn it, bury it or pour it near water.', 'इसे न जलाएँ, न गाड़ें, न पानी के पास डालें।')) + '</li><li>' + esc(tx('Keep it locked, away from food and children.', 'इसे खाने और बच्चों से दूर, ताले में रखें।')) + '</li><li>' + esc(tx('Ask the KVK or Agriculture Supervisor how to hand it in.', 'KVK या कृषि पर्यवेक्षक से पूछें कि कहाँ जमा करें।')) + '</li><li>' + esc(tx('Never reuse empty packs for water, milk or food.', 'खाली डिब्बे कभी पानी, दूध या खाने के लिए इस्तेमाल न करें।')) + '</li></ol></div>' +
          '<p class="tiny">' + esc(reg.banned.note) + '</p></div>');
        $('#tabs', el).onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; draw(); } };
        const qi = $('#q', el); qi.oninput = () => { q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { draw(); const n = $('#q', el); n.focus(); n.setSelectionRange(q.length, q.length); }, 300); };
      };
      draw();
    }
  };

  /* ==============================================================
     MY RECORDS
     ============================================================== */
  VIEWS.records = {
    title: () => tx('My records', 'मेरे रिकॉर्ड'), backTo: 'more', section: 'more',
    async render(el) {
      const rs = App.records();
      const em = t => ({ check: ['📦', 'b-mauve'], diagnosis: ['🩺', 'b-teal'], dose: ['💧', 'b-sky'], note: ['📝', 'b-amber'] }[t] || ['📄', 'b-teal']);
      const fail = rs.filter(r => r.type === 'check' && (r.verdict === 'DEFECT' || r.verdict === 'STOP')).length, checks = rs.filter(r => r.type === 'check').length;
      paint(el, '<div class="stack">' +
        (checks ? '<div class="stat-row"><div class="stat"><b data-notr>' + checks + '</b><span>' + esc(tx('Packs checked', 'पैक जाँचे')) + '</span></div><div class="stat"><b data-notr>' + fail + '</b><span>' + esc(tx('With label problems', 'लेबल में कमी')) + '</span></div><div class="stat"><b data-notr>' + Math.round(100 * fail / checks) + '%</b><span>' + esc(tx('Problem rate', 'कमी की दर')) + '</span></div></div>' : '') +
        '<div class="card">' + (rs.length ? rs.map(r => { const e = em(r.type); return '<div class="rec"><div class="em ' + e[1] + '">' + e[0] + '</div><div class="grow"><b' + (r.titleHi ? '' : ' data-notr') + '>' + esc(I18N.lang === 'hi' && r.titleHi ? r.titleHi : r.title) + '</b><div class="tiny" data-notr>' + new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) + (r.place ? ' · ' + esc(r.place) : '') + '</div>' + (r.detail ? '<div class="small muted" data-notr>' + esc(r.detail) + '</div>' : '') + '</div>' + (r.problem ? '<a class="btn ghost sm" href="#/problem/' + r.problem + '">›</a>' : '') + '</div>'; }).join('')
          : '<div class="center muted" style="padding:20px"><div style="font-size:40px">🗂️</div><p data-say>' + esc(tx('Nothing saved yet. Tap "Save" after a check.', 'अभी कुछ सेव नहीं। जाँच के बाद "सेव" दबाएँ।')) + '</p></div>') + '</div>' +
        (rs.length ? '<div class="btn-row"><button class="btn soft" id="csv">' + icon('download') + esc(tx('Download (Excel)', 'डाउनलोड (Excel)')) + '</button><button class="btn soft-mauve" id="share">' + icon('share') + esc(tx('Share', 'शेयर')) + '</button></div><button class="btn ghost block" id="clear" style="color:var(--bad)">' + icon('trash') + esc(tx('Delete all records', 'सभी रिकॉर्ड मिटाएँ')) + '</button>' : '') +
        '<p class="tiny center">' + esc(tx('Records stay on this phone. Download or share them so they are not lost.', 'रिकॉर्ड इसी फ़ोन में रहते हैं। खोने से बचाने के लिए डाउनलोड या शेयर करें।')) + '</p></div>');
      if (!rs.length) return;
      $('#csv', el).onclick = () => {
        const cols = ['at', 'type', 'title', 'crop', 'product', 'problem', 'verdict', 'batch', 'regno', 'place', 'detail'];
        const csv = '﻿' + cols.join(',') + '\n' + rs.map(r => cols.map(c => '"' + String(r[c] == null ? '' : r[c]).replace(/"/g, '""') + '"').join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'jaanch-records-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
      };
      $('#share', el).onclick = () => App.share('Jaanch records', rs.slice(0, 30).map(r => '• ' + new Date(r.at).toLocaleDateString('en-IN') + ' – ' + r.title).join('\n'));
      $('#clear', el).onclick = async () => { if (await App.confirmSheet(tx('Delete all records?', 'सभी रिकॉर्ड मिटाएँ?'), tx('This cannot be undone. Download them first if you need them.', 'यह वापस नहीं होगा। ज़रूरत हो तो पहले डाउनलोड करें।'), tx('Delete', 'मिटाएँ'))) { App.setRecords([]); App.render(); } };
    }
  };

  /* ==============================================================
     MORE — settings, about
     ============================================================== */
  VIEWS.more = {
    async render(el) {
      const h = await I18N.getHealth();
      const ok = b => b ? '<span class="pill good">✓ ' + esc(tx('On', 'चालू')) + '</span>' : '<span class="pill warn">' + esc(tx('Not set up', 'चालू नहीं')) + '</span>';
      paint(el, '<div class="stack">' +
        '<div class="tiles">' + tile('records', 'b-green', '🗂️', tx('My records', 'मेरे रिकॉर्ड'), tx('Saved checks', 'सेव जाँचें')) + tile('chemicals', 'b-red', '☠️', tx('Harmful chemicals', 'हानिकारक रसायन'), tx('Banned list', 'प्रतिबंधित सूची')) + tile('dose', 'b-sky', '💧', tx('Safe dose', 'सही मात्रा'), tx('Per pump', 'प्रति पंप')) + tile('about', 'b-mauve', 'ℹ️', tx('About Jaanch', 'जाँच के बारे में'), tx('Trust and limits', 'भरोसा और सीमाएँ')) + '</div>' +
        '<div class="section-title">⚙️ ' + esc(tx('Settings', 'सेटिंग')) + '</div><div class="card">' +
        '<div class="toggle" id="sLang">🌐 <span class="grow">' + esc(tx('Language', 'भाषा')) + '</span><b data-notr>' + esc(I18N.meta.name) + '</b></div>' +
        '<div class="toggle" id="sCrops">🌾 <span class="grow">' + esc(tx('My crops', 'मेरी फसलें')) + '</span><b>' + App.myCrops().map(id => crop(id).icon).join(' ') + '</b></div>' +
        '<div class="toggle" id="sPlace">📍 <span class="grow">' + esc(tx('My place', 'मेरी जगह')) + '</span><b>' + esc(App.placeName()) + '</b></div>' +
        '<label class="toggle"><input type="checkbox" id="sBig"' + (S.prefs.big ? ' checked' : '') + '><span class="grow">🔠 ' + esc(tx('Bigger text', 'बड़े अक्षर')) + '</span></label>' +
        '<label class="toggle"><span class="grow">🗣️ ' + esc(tx('Voice', 'आवाज़')) + '</span><select class="input" id="sVoice" style="max-width:150px;min-height:42px"><option value="female"' + (S.prefs.gender === 'female' ? ' selected' : '') + '>' + esc(tx('Woman', 'महिला')) + '</option><option value="male"' + (S.prefs.gender === 'male' ? ' selected' : '') + '>' + esc(tx('Man', 'पुरुष')) + '</option></select></label></div>' +
        '<div class="section-title">🔌 ' + esc(tx('App services', 'ऐप सेवाएँ')) + '</div><div class="card"><dl class="kv"><dt>📷 ' + esc(tx('AI photo check (Gemini)', 'AI फोटो जाँच (Gemini)')) + '</dt><dd>' + ok(h.gemini) + '</dd><dt>🌐 ' + esc(tx('22 languages (Bhashini)', '22 भाषाएँ (भाषिणी)')) + '</dt><dd>' + ok(h.translate) + '</dd><dt>🔊 ' + esc(tx('Voice (Bhashini)', 'आवाज़ (भाषिणी)')) + '</dt><dd>' + ok(h.tts) + '</dd><dt>🌦️ ' + esc(tx('Weather (Open-Meteo)', 'मौसम (Open-Meteo)')) + '</dt><dd>' + ok(true) + '</dd></dl></div>' +
        '<a class="card teal row" href="tel:' + KCC + '" style="text-decoration:none;color:inherit"><span class="bub b-teal" style="width:48px;height:48px;border-radius:16px;display:grid;place-items:center">' + icon('phone') + '</span><div class="grow"><b>' + esc(tx('Kisan Call Centre', 'किसान कॉल सेंटर')) + '</b><div class="tiny" data-notr>1800-180-1551</div></div></a></div>');
      $('#sLang', el).onclick = () => App.languageSheet();
      $('#sCrops', el).onclick = () => cropSheet();
      $('#sPlace', el).onclick = () => placeSheet();
      $('#sBig', el).onchange = e => { S.prefs.big = e.target.checked; App.savePrefs(); document.documentElement.classList.toggle('big', S.prefs.big); };
      $('#sVoice', el).onchange = e => { S.prefs.gender = e.target.value; App.savePrefs(); };
    }
  };

  VIEWS.about = {
    title: () => tx('About Jaanch', 'जाँच के बारे में'), backTo: 'more', section: 'more',
    async render(el) {
      paint(el, '<div class="stack"><div class="hero"><h2 data-say>' + esc(tx('Made by students, checked by experts – step by step', 'छात्रों ने बनाया, विशेषज्ञों से जाँच – कदम दर कदम')) + '</h2><p class="small" style="margin-top:8px" data-say>' + esc(tx('Jaanch is made by Project Continuum (Karthik Tenneti and V. S. Siddharth), BITS Pilani, under the KRITI Social Venture Creation programme. Pilot area: Jhunjhunu.', 'जाँच को प्रोजेक्ट कंटिन्युअम (कार्तिक तेनेटी और वी. एस. सिद्धार्थ), बिट्स पिलानी ने KRITI सोशल वेंचर क्रिएशन कार्यक्रम में बनाया है। पायलट क्षेत्र: झुंझुनूं।')) + '</p></div>' +
        '<div class="section-title">🤝 ' + esc(tx('Our promises', 'हमारे वादे')) + '</div><div class="card"><ol class="steps"><li>' + esc(tx('The farmer app is free.', 'किसान के लिए ऐप मुफ़्त है।')) + '</li><li>' + esc(tx('No company can pay to have its brand recommended.', 'कोई कंपनी पैसे देकर अपना ब्रांड नहीं बिकवा सकती।')) + '</li><li>' + esc(tx('Every result shows the rule behind it.', 'हर नतीजे के पीछे का नियम दिखाया जाता है।')) + '</li><li>' + esc(tx('We never call a pack "fake" – only a lab can prove that.', 'हम किसी पैक को "नकली" नहीं कहते – यह सिर्फ़ लैब साबित कर सकती है।')) + '</li></ol></div>' +
        '<div class="section-title">⚠️ ' + esc(tx('Limits', 'सीमाएँ')) + '</div><div class="card"><ul class="reasons"><li><i>🧪</i>' + esc(tx('Our product list and pest guide are seed data, not yet checked line by line by an expert. The printed label and the KVK always decide.', 'हमारी दवा सूची और कीट गाइड शुरुआती डेटा है, अभी विशेषज्ञ ने पूरी तरह नहीं जाँचा। अंतिम फ़ैसला छपा लेबल और KVK का।')) + '</li><li><i>🤖</i>' + esc(tx('AI photo answers can be wrong. Use them as a hint.', 'AI फोटो जवाब गलत हो सकते हैं। इन्हें इशारा मानें।')) + '</li><li><i>🌦️</i>' + esc(tx('Weather is a forecast for the area, not your exact field.', 'मौसम इलाके का पूर्वानुमान है, आपके खेत का सटीक नहीं।')) + '</li></ul></div>' +
        '<div class="section-title">🔒 ' + esc(tx('Your data', 'आपका डेटा')) + '</div><div class="card"><ul class="reasons"><li><i>📦</i>' + esc(tx('Pack photos are read on your phone and are not uploaded.', 'पैक की फोटो आपके फ़ोन पर पढ़ी जाती है, अपलोड नहीं होती।')) + '</li><li><i>🌿</i>' + esc(tx('Crop photos for AI check go to Google Gemini through our server, only for that check.', 'AI जाँच के लिए फसल की फोटो हमारे सर्वर से सिर्फ़ उसी जाँच के लिए Google Gemini को जाती है।')) + '</li><li><i>🗣️</i>' + esc(tx('Text for translation and voice goes to Bhashini (Government of India).', 'अनुवाद और आवाज़ के लिए लिखा भाषिणी (भारत सरकार) को जाता है।')) + '</li><li><i>🗂️</i>' + esc(tx('Your records stay on your phone.', 'आपके रिकॉर्ड आपके फ़ोन में रहते हैं।')) + '</li></ul></div>' +
        '<div class="section-title">📚 ' + esc(tx('Sources', 'स्रोत')) + '</div><div class="card small" data-notr><p>Insecticides Act, 1968 and Insecticides Rules, 1971 (Rule 19 – labelling)</p><p style="margin-top:6px">CIB&RC – ppqs.gov.in (registered uses, ban orders)</p><p style="margin-top:6px">Weather: Open-Meteo · Floods: GloFAS · Languages and voice: Bhashini · AI: Google Gemini · Text reading: Tesseract</p></div>' +
        '<p class="tiny center">v2.0 · ' + esc(tx('Feedback? Tell the team at BITS Pilani.', 'सुझाव? बिट्स पिलानी की टीम को बताएँ।')) + '</p></div>');
    }
  };

  App.boot();
})();
