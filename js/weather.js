/* ------------------------------------------------------------------
   weather.js — alerts for the farmer's own village.

   Data: Open-Meteo (free, no key). Weather models that take in
   satellite and ground observations, plus a soil-moisture estimate
   and the GloFAS river model for floods. Everything here is a rule a
   person can read: "below 2 °C at night in January = frost risk".
   Pest-risk rules follow the weather conditions each pest or disease
   is known to like; they say "risk", never "you have it".
   ------------------------------------------------------------------ */

const Weather = (() => {
  'use strict';
  const L = (en, hi) => ({ en, hi });
  const CACHE = 'jaanch.weather.v2';

  const WMO = (c) => {
    if (c === 0) return { i: '☀️', t: L('Clear', 'साफ़') };
    if (c <= 3) return { i: '⛅', t: L('Some clouds', 'कुछ बादल') };
    if (c === 45 || c === 48) return { i: '🌫️', t: L('Fog', 'कोहरा') };
    if (c >= 51 && c <= 57) return { i: '🌦️', t: L('Drizzle', 'बूँदाबाँदी') };
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { i: '🌧️', t: L('Rain', 'बारिश') };
    if (c >= 71 && c <= 77) return { i: '🌨️', t: L('Snow / hail', 'ओले') };
    if (c >= 95) return { i: '⛈️', t: L('Thunderstorm', 'आँधी-तूफ़ान') };
    return { i: '🌤️', t: L('Mixed', 'मिला-जुला') };
  };

  async function fetchJSON(url, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || 12000);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }

  async function load(lat, lon) {
    const base = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&timezone=Asia%2FKolkata&forecast_days=7&past_days=3' +
      '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code' +
      '&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,soil_moisture_3_to_9cm' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,et0_fao_evapotranspiration';
    const flood = 'https://flood-api.open-meteo.com/v1/flood?latitude=' + lat + '&longitude=' + lon + '&daily=river_discharge&past_days=60&forecast_days=7';
    try {
      const [w, f] = await Promise.all([fetchJSON(base), fetchJSON(flood).catch(() => null)]);
      const data = { w, f, at: Date.now(), lat, lon };
      try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch (e) {}
      return data;
    } catch (e) {
      try {
        const old = JSON.parse(localStorage.getItem(CACHE));
        if (old && Math.abs(old.lat - lat) < 0.2 && Math.abs(old.lon - lon) < 0.2) { old.stale = true; return old; }
      } catch (e2) {}
      throw e;
    }
  }

  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- spray window: today, daylight hours ---------- */
  function sprayWindow(w) {
    const H = w.hourly, now = new Date(), day = todayISO();
    const hours = [];
    for (let i = 0; i < H.time.length; i++) {
      if (!H.time[i].startsWith(day)) continue;
      const hr = +H.time[i].slice(11, 13);
      if (hr < 6 || hr > 18) continue;
      if (hr < now.getHours()) continue;
      const rainSoon = Math.max(...H.precipitation_probability.slice(i, i + 5).map(x => x || 0));
      const ok = (H.wind_speed_10m[i] || 0) < 15 && rainSoon < 40 && (H.temperature_2m[i] || 0) < 33 && (H.precipitation[i] || 0) < 0.2;
      hours.push({ hr, ok, wind: H.wind_speed_10m[i], rain: rainSoon, temp: H.temperature_2m[i] });
    }
    const good = hours.filter(h => h.ok);
    if (!hours.length) return { ok: false, when: L('–', '–'), why: L('Daylight is over. Check again tomorrow morning.', 'आज का दिन खत्म। कल सुबह फिर देखें।'), hours };
    if (!good.length) {
      const h = hours[0];
      const why = h.rain >= 40 ? L('rain is likely within 4 hours – it will wash the spray off.', '4 घंटे में बारिश की संभावना – दवा धुल जाएगी।')
        : h.wind >= 15 ? L('wind is too strong – spray will drift onto you and other fields.', 'हवा बहुत तेज़ – दवा उड़कर आप पर और दूसरे खेतों पर जाएगी।')
        : L('it is too hot – spray dries and loses strength.', 'बहुत गर्मी – दवा सूखकर असर खो देगी।');
      return { ok: false, when: L('not today', 'आज नहीं'), why, hours };
    }
    /* prefer the earliest stretch of good hours */
    let s = good[0].hr, e = good[0].hr;
    for (const h of good.slice(1)) { if (h.hr === e + 1) e = h.hr; else break; }
    const fmt = n => (n > 12 ? n - 12 : n) + (n >= 12 ? ' pm' : ' am');
    const fmtHi = n => (n < 12 ? 'सुबह ' : n < 16 ? 'दोपहर ' : 'शाम ') + (n > 12 ? n - 12 : n) + ' बजे';
    return { ok: true, when: L(fmt(s) + ' – ' + fmt(e + 1), fmtHi(s) + ' से ' + fmtHi(e + 1) + ' तक'), why: L('', ''), hours };
  }

  /* ---------- the alert rules ---------- */
  function analyse(data, crops, month) {
    const w = data.w, D = w.daily, H = w.hourly;
    month = month || (new Date().getMonth() + 1);
    const t0 = D.time.indexOf(todayISO());
    const i0 = t0 < 0 ? 0 : t0;
    const next = (arr, n) => arr.slice(i0, i0 + n).map(x => x == null ? 0 : x);
    const alerts = [];
    const add = (id, level, icon, title, text, extra) => alerts.push(Object.assign({ id, level, icon, title, text }, extra || {}));

    const rain3 = next(D.precipitation_sum, 3), rain7 = next(D.precipitation_sum, 7);
    const tmin = next(D.temperature_2m_min, 5), tmax = next(D.temperature_2m_max, 5);
    const gust = next(D.wind_gusts_10m_max, 3);
    const maxDayRain = Math.max(...rain3), sum3 = rain3.reduce((a, b) => a + b, 0);
    const dayName = k => { const d = new Date(D.time[i0 + k]); return L(d.toLocaleDateString('en-IN', { weekday: 'short' }), d.toLocaleDateString('hi-IN', { weekday: 'long' })); };
    const firstIdx = (arr, f) => arr.findIndex(f);

    /* rain and flood */
    if (maxDayRain >= 115.6 || sum3 >= 150) {
      add('flood', 'red', '🌊', L('Very heavy rain – flood risk', 'बहुत भारी बारिश – बाढ़ का खतरा'),
        L('About ' + Math.round(sum3) + ' mm in 3 days. Open drains so water does not stand in the field. Move harvested crop, seed and fertiliser to a high, covered place. Do not spray.',
          '3 दिन में लगभग ' + Math.round(sum3) + ' मिमी। खेत से पानी निकलने का रास्ता खोलें। कटी फसल, बीज और खाद ऊँची, ढकी जगह रखें। छिड़काव न करें।'));
    } else if (maxDayRain >= 64.5 || sum3 >= 100) {
      add('heavy_rain', 'red', '🌧️', L('Heavy rain coming', 'भारी बारिश आने वाली'),
        L('Up to ' + Math.round(maxDayRain) + ' mm in a day. Clear field drains, delay spraying and urea, cover harvested crop.',
          'एक दिन में ' + Math.round(maxDayRain) + ' मिमी तक। नालियाँ साफ़ करें, छिड़काव और यूरिया टालें, कटी फसल ढकें।'));
    } else if (maxDayRain >= 5) {
      const k = firstIdx(rain3, r => r >= 5);
      add('rain', 'amber', '🌦️', L('Rain on ' + dayName(k).en, dayName(k).hi + ' को बारिश'),
        L('Do not spray just before it – the rain will wash it off. ' + (month >= 6 && month <= 7 ? 'Good moisture for sowing kharif crops.' : ''),
          'बारिश से ठीक पहले छिड़काव न करें – दवा धुल जाएगी। ' + (month >= 6 && month <= 7 ? 'खरीफ़ की बुवाई के लिए अच्छी नमी।' : '')));
    }

    /* river model */
    if (data.f && data.f.daily && data.f.daily.river_discharge) {
      const q = data.f.daily.river_discharge.map(x => x || 0);
      const past = q.slice(0, Math.max(1, q.length - 7)).sort((a, b) => a - b);
      const med = past[Math.floor(past.length / 2)] || 0;
      const fut = Math.max(...q.slice(-7));
      if (fut > 5 && fut > med * 4) {
        add('river', 'red', '🌊', L('Nearby stream/river rising', 'पास की नदी/नाले में पानी बढ़ रहा'),
          L('The river model shows water about ' + Math.round(fut / Math.max(med, 0.1)) + '× above normal. Keep animals and stored crop away from low land.',
            'नदी मॉडल में पानी सामान्य से लगभग ' + Math.round(fut / Math.max(med, 0.1)) + ' गुना। पशु और रखी फसल निचली ज़मीन से दूर रखें।'));
      }
    }

    /* frost and cold */
    const minT = Math.min(...tmin);
    if ([11, 12, 1, 2].includes(month)) {
      const k = firstIdx(tmin, x => x <= 2.5);
      if (k >= 0) add('frost', 'red', '❄️', L('Frost risk on ' + dayName(k).en + ' night', dayName(k).hi + ' की रात पाले का खतरा'),
        L('Night temperature may fall to ' + Math.round(minT) + ' °C. Give a light irrigation in the evening. Mustard, gram and vegetables are most at risk.',
          'रात का तापमान ' + Math.round(minT) + ' °C तक गिर सकता है। शाम को हल्की सिंचाई करें। सरसों, चना और सब्ज़ियों को सबसे ज़्यादा खतरा।'), { problem: 'frost' });
      else if (minT <= 5) add('cold', 'amber', '🥶', L('Very cold nights', 'बहुत ठंडी रातें'),
        L('Nights down to ' + Math.round(minT) + ' °C. Watch for frost; keep irrigation ready.', 'रात ' + Math.round(minT) + ' °C तक। पाले पर नज़र रखें, सिंचाई तैयार रखें।'));
    }

    /* heat */
    const maxT = Math.max(...tmax);
    if (maxT >= 45) add('heat', 'red', '🔥', L('Severe heat', 'भीषण गर्मी'),
      L('Up to ' + Math.round(maxT) + ' °C. Work in the field only early morning and evening. Water for animals. Light irrigation for standing crops.', Math.round(maxT) + ' °C तक। खेत में सिर्फ़ सुबह-शाम काम करें। पशुओं को पानी दें। खड़ी फसल में हल्की सिंचाई।'));
    else if (maxT >= 40) add('heat', 'amber', '🌡️', L('Hot days', 'गर्म दिन'),
      L('Up to ' + Math.round(maxT) + ' °C. Do not spray in the afternoon.', Math.round(maxT) + ' °C तक। दोपहर में छिड़काव न करें।'));
    else if (month === 3 && maxT >= 34 && crops.includes('wheat')) add('heat_wheat', 'amber', '🌾', L('Heat during wheat grain filling', 'गेहूँ में दाना भरते समय गर्मी'),
      L('Days up to ' + Math.round(maxT) + ' °C shrink the grain. A light irrigation helps.', Math.round(maxT) + ' °C तक के दिन दाना पतला करते हैं। हल्की सिंचाई से मदद मिलती है।'));

    /* wind */
    const maxGust = Math.max(...gust);
    if (maxGust >= 50) add('storm', 'amber', '🌪️', L('Strong wind / dust storm', 'तेज़ हवा / आँधी'),
      L('Gusts up to ' + Math.round(maxGust) + ' km/h. Do not irrigate just before it (tall crops fall over). Do not spray.', Math.round(maxGust) + ' किमी/घंटा तक के झोंके। ठीक पहले सिंचाई न करें (ऊँची फसल गिर जाती है)। छिड़काव न करें।'));

    /* pest and disease risk by crop + weather */
    const h72 = (key) => { const s = H.time.findIndex(t => t.startsWith(todayISO())); return H[key].slice(Math.max(0, s), Math.max(0, s) + 72).map(x => x == null ? 0 : x); };
    const tMean = avg(h72('temperature_2m')), rhMean = avg(h72('relative_humidity_2m')), rhMax = Math.max(...h72('relative_humidity_2m'));
    const wet = sum3 >= 2 || rhMax >= 92;
    const dry7 = rain7.reduce((a, b) => a + b, 0) < 2;
    const pastRain = D.precipitation_sum.slice(Math.max(0, i0 - 3), i0).reduce((a, b) => a + (b || 0), 0);
    const has = c => crops.includes(c);
    const risk = (problem, level, title, text) => add('risk_' + problem, level, '🐛', title, text, { problem, kind: 'pest' });

    if (has('mustard') && [12, 1, 2].includes(month) && tMean >= 8 && tMean <= 22 && (rhMean >= 70 || wet))
      risk('mustard_aphid', 'amber', L('Mustard: aphid (mahu) weather', 'सरसों: माहू का मौसम'), L('Cool, humid days help aphids multiply fast. Check flower heads every 2–3 days.', 'ठंडे, नम दिनों में माहू तेज़ी से बढ़ता है। हर 2–3 दिन फूल देखें।'));
    if (has('mustard') && [12, 1, 2].includes(month) && minT >= 3 && minT <= 15 && (rhMax >= 90 || wet))
      risk('mustard_white_rust', 'amber', L('Mustard: white rust risk', 'सरसों: सफेद रतुआ का खतरा'), L('Cool nights with fog or dew. Look under leaves for white blisters.', 'कोहरे या ओस वाली ठंडी रातें। पत्तों के नीचे सफेद फफोले देखें।'));
    if (has('mustard') && [12, 1, 2].includes(month) && tMean >= 12 && tMean <= 25 && rhMean >= 75 && wet)
      risk('mustard_alternaria', 'amber', L('Mustard: blight (jhulsa) risk', 'सरसों: झुलसा का खतरा'), L('Warm-humid with rain or dew. Watch for brown ring spots.', 'गर्म-नम मौसम, बारिश या ओस। भूरे छल्लेदार धब्बे देखें।'));
    if (has('wheat') && [1, 2, 3].includes(month) && tMean >= 10 && tMean <= 22 && (rhMax >= 90 || wet))
      risk('wheat_rust', 'amber', L('Wheat: rust risk', 'गेहूँ: रतुआ का खतरा'), L('Cool, damp weather. Rub leaves – yellow or orange powder means rust.', 'ठंडा, नम मौसम। पत्ता रगड़ें – पीला/नारंगी पाउडर मतलब रतुआ।'));
    if (has('gram') && [1, 2, 3].includes(month) && Math.max(...tmax) >= 24)
      risk('gram_pod_borer', month === 1 ? 'info' : 'amber', L('Gram: pod borer season', 'चना: फली छेदक का समय'), L('Warm days at flowering bring moths. Check pheromone traps and pods.', 'फूल के समय गर्म दिन पतंगे लाते हैं। फेरोमोन ट्रैप और फलियाँ देखें।'));
    if ((has('wheat') || has('gram') || has('groundnut')) && [10, 11, 12, 2, 3].includes(month) && dry7 && Math.max(...tmax) >= 25)
      risk('wheat_termite', 'info', L('Dry spell: termite watch', 'सूखा मौसम: दीमक पर नज़र'), L('Dry, warm soil makes termites active. Irrigate on time.', 'सूखी, गर्म मिट्टी में दीमक बढ़ती है। समय पर सिंचाई करें।'));
    if (has('bajra') && [7, 8, 9].includes(month) && rhMean >= 80 && wet && tMean >= 20 && tMean <= 32)
      risk('bajra_downy_mildew', 'amber', L('Bajra: green ear (jogia) risk', 'बाजरा: हरित बाली (जोगिया) का खतरा'), L('Humid, rainy days. Pull out sick plants early.', 'नम, बारिश वाले दिन। बीमार पौधे जल्दी उखाड़ें।'));
    if (has('bajra') && [8, 9].includes(month) && wet)
      risk('bajra_ergot', 'amber', L('Bajra: ergot risk at flowering', 'बाजरा: फूल के समय अरगट का खतरा'), L('Rain during flowering spreads ergot. Check ears for sticky drops.', 'फूल के समय बारिश से अरगट फैलता है। बाली पर चिपचिपी बूँदें देखें।'));
    if ((has('moong') || has('guar')) && [7, 8, 9].includes(month) && Math.max(...tmax) >= 32 && dry7)
      risk('moong_yellow_mosaic', 'amber', L('Hot dry spell: whitefly risk', 'गर्म सूखा मौसम: सफेद मक्खी का खतरा'), L('Whitefly spreads yellow mosaic in moong and harms guar. Put up yellow traps.', 'सफेद मक्खी मूँग में पीला मोज़ेक फैलाती है और ग्वार को नुकसान करती है। पीले ट्रैप लगाएँ।'));
    if (has('guar') && [7, 8, 9].includes(month) && rhMean >= 80 && wet && Math.max(...tmax) >= 28)
      risk('guar_blight', 'amber', L('Guar: bacterial blight risk', 'ग्वार: जीवाणु झुलसा का खतरा'), L('Warm, wet weather. Look for wet-looking spots on leaves.', 'गर्म, नम मौसम। पत्तों पर गीले-से धब्बे देखें।'));
    if ((has('groundnut') || has('moong') || has('guar')) && [8, 9, 10].includes(month) && rhMean >= 80 && wet)
      risk('groundnut_tikka', 'info', L('Leaf-spot weather', 'पत्ती धब्बा का मौसम'), L('Humid rainy spell favours leaf spots in groundnut, moong and guar.', 'नम बारिश का मौसम मूँगफली, मूँग और ग्वार में पत्ती धब्बा बढ़ाता है।'));
    if ((has('groundnut') || has('bajra')) && [6, 7].includes(month) && (pastRain >= 20 || maxDayRain >= 20))
      risk('white_grub', 'red', L('White grub beetles out tonight', 'आज रात सफेद लट के भृंग निकलेंगे'), L('After the first good rain, beetles fly to khejri, neem and ber trees at dusk. Collect and destroy them for 3–4 nights.', 'पहली अच्छी बारिश के बाद शाम को भृंग खेजड़ी, नीम, बेर के पेड़ों पर आते हैं। 3–4 रात इन्हें इकट्ठा कर नष्ट करें।'));

    /* soil moisture data point */
    const sm = h72('soil_moisture_3_to_9cm').slice(0, 24);
    const smNow = sm.length ? avg(sm) : null;
    const et0 = next(D.et0_fao_evapotranspiration, 3);

    const order = { red: 0, amber: 1, info: 2 };
    alerts.sort((a, b) => order[a.level] - order[b.level]);

    const days = D.time.slice(i0, i0 + 7).map((t, k) => ({
      date: t, tmax: D.temperature_2m_max[i0 + k], tmin: D.temperature_2m_min[i0 + k],
      rain: D.precipitation_sum[i0 + k], pop: D.precipitation_probability_max[i0 + k], wmo: WMO(D.weather_code[i0 + k])
    }));

    return {
      alerts, days, spray: sprayWindow(w),
      now: w.current ? { t: w.current.temperature_2m, rh: w.current.relative_humidity_2m, wind: w.current.wind_speed_10m, wmo: WMO(w.current.weather_code) } : null,
      soil: smNow == null ? null : {
        v: smNow, et0: avg(et0),
        word: smNow < 0.08 ? L('Dry', 'सूखी') : smNow < 0.18 ? L('Some moisture', 'थोड़ी नमी') : smNow < 0.30 ? L('Moist', 'नम') : L('Very wet', 'बहुत गीली')
      },
      at: data.at, stale: !!data.stale
    };
  }

  return { load, analyse, WMO };
})();
