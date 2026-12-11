/* ------------------------------------------------------------------
   rules.js — the deterministic half of Jaanch.

   Nothing in this file guesses. OCR extracts text; every decision
   below is a rule from the Insecticides Rules, 1971 applied to that
   text, plus arithmetic. A farmer told to return a bottle deserves a
   reason that can be read off a statute, not a model's confidence.

     GROUP A  decided from the label alone.
     GROUP B  cross-checks against our copy of the register.

   This file never says "fake" or "counterfeit". The Insecticides Act,
   1968 has no such category. Section 3(k) has "misbranded", a
   label-content test, and that is the strongest thing we may say.

   Every message is { en, hi }. Other languages are translated on the
   fly by the i18n layer.
   ------------------------------------------------------------------ */

const Rules = (() => {
  'use strict';

  const L = (en, hi) => ({ en, hi });
  const DEVANAGARI = /[ऀ-ॿ]/;
  const LATIN = /[A-Za-z]{4,}/;
  const FORM_CODES = 'EC|SC|SL|WP|WG|SP|SG|WS|DS|GR|CS|ME|OD|FS|EW|DP|AS|RB|TB|WDG|SE|ZC';
  const UNITS = 'ML|LITRES|LITRE|LTR|L|KG|GRAMS|GRAM|GMS|GM|G';

  /* ---------- field extraction ------------------------------------ */

  const PATTERNS = {
    regno: [
      /(C\.?\s?I\.?\s?R\.?\s?[-\/\s:]*[0-9][0-9,\s]{1,8}\/\s?\d{4}(?:\s?[-\/]\s?[A-Za-z0-9()\s.]{1,32})?)/i,
      /\bREG(?:N|D|ISTRATION)?\.?\s*(?:NO|NUMBER|#)?\.?\s*[:\-]?\s*((?:C\.?I\.?R\.?|U)?[-\/\s]?[0-9][A-Za-z0-9,\/()\-.\s]{3,32})/i,
      /\b(CIR[-\/][A-Za-z0-9,\/()\-.]{4,32})/i
    ],
    batch: [
      /\bBATCH\s*(?:NO|NUMBER|#)?\.?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\/\-]{1,24})/i,
      /\bB\.?\s?NO\.?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\/\-]{1,24})/i,
      /\b(?:LOT|BN)\s*(?:NO)?\.?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\/\-]{1,24})/i
    ],
    mfgDate: [
      /\b(?:DATE\s+OF\s+)?(?:MFG|MFD|MANUFACTUR\w*)\.?\s*(?:DATE|ON)?\s*[:\-]?\s*([0-9A-Za-z][0-9A-Za-z\/\-.\s]{3,18})/i,
      /\bMFG\.?\s*[:\-]?\s*([0-9]{1,2}\s?[\/\-.]\s?[0-9]{1,4}(?:\s?[\/\-.]\s?[0-9]{2,4})?)/i
    ],
    expDate: [
      /\b(?:DATE\s+OF\s+)?(?:EXP(?:IRY|IRES)?|USE\s*BEFORE|BEST\s*BEFORE|VALID\s*(?:UP\s*TO|TILL|UNTIL))\.?\s*(?:DATE)?\s*[:\-]?\s*([0-9A-Za-z][0-9A-Za-z\/\-.\s]{3,18})/i
    ],
    /* Units longest-first and anchored with \b: with L before LTR,
       "1 LTR" captured as "1 L" and net content came out wrong. */
    netContent: [
      new RegExp('\\bNET\\s*(?:CONTENT|CONTENTS|WT|WEIGHT|VOL|VOLUME|QTY|QUANTITY)\\.?\\s*[:\\-]?\\s*([0-9]+(?:\\.[0-9]+)?\\s*(?:' + UNITS + ')\\b)', 'i'),
      new RegExp('\\bCONTENTS?\\.?\\s*[:\\-]?\\s*([0-9]+(?:\\.[0-9]+)?\\s*(?:' + UNITS + ')\\b)', 'i'),
      new RegExp('(?:^|\\s)([0-9]+(?:\\.[0-9]+)?\\s*(?:ML|LITRES|LITRE|LTR|KG|GRAMS|GRAM|GMS|GM)\\b)', 'i')
    ],
    maker: [
      /\b(?:MANUFACTURED|MFG|MARKETED|PACKED|IMPORTED)\s*(?:&|AND)?\s*(?:MARKETED)?\s*BY\s*[:\-]?\s*([A-Za-z][A-Za-z0-9&.,()\-\s]{4,60})/i
    ],
    strength: [
      new RegExp('([0-9]+(?:\\.[0-9]+)?)\\s*%\\s*(?:w\\/w|w\\/v)?\\s*(' + FORM_CODES + ')\\b', 'i')
    ]
  };

  /* OCR gives the whole label as one blob, so a capture that allows
     spaces can run into the next field. Clip at a newline or at the
     next known field keyword. */
  const FIELD_STOP = new RegExp(
    '\\b(?:BATCH|B\\.?\\s?NO|LOT|MFG|MFD|MANUFACTUR|MARKETED|PACKED|IMPORTED|EXP|EXPIRY|USE\\s*BEFORE|BEST\\s*BEFORE|VALID|NET\\s*(?:CONTENT|WT|WEIGHT|VOL|VOLUME|QTY)|CONTENTS?|ANTIDOTE|CAUTION|DANGER|POISON|WARNING|DIRECTIONS|KEEP\\s*OUT|READ\\s*THE|REG(?:N|D|ISTRATION)?\\.?\\s*NO)\\b', 'i');

  function clip(v) {
    if (!v) return null;
    let s = String(v).split(/[\r\n]/)[0];
    const stop = s.search(FIELD_STOP);
    if (stop > 0) s = s.slice(0, stop);
    s = s.replace(/\s+/g, ' ').trim().replace(/[\s.,;:\-|]+$/, '');
    return s || null;
  }

  function firstMatch(text, patterns) {
    for (const re of patterns) {
      const m = text.match(re);
      if (m && m[1]) { const v = clip(m[1]); if (v) return v; }
    }
    return null;
  }

  const DATE_TOKEN = /(\d{1,2}\s?[\/\-.]\s?\d{1,2}\s?[\/\-.]\s?\d{2,4}|\d{1,2}\s?[\/\-.]\s?\d{4}|\d{4}\s?[\/\-.]\s?\d{1,2}|[A-Za-z]{3,4}\s?[\-.\/]?\s?\d{2,4}|\d{1,2}\s?[\/\-.]\s?\d{2})/;

  function dateField(text, patterns) {
    for (const re of patterns) {
      const m = text.match(re);
      if (m && m[1]) {
        const tok = String(m[1]).match(DATE_TOKEN);
        if (tok) return tok[1].replace(/\s+/g, '').trim();
      }
    }
    return null;
  }

  /* "EXP 09/2026" means the END of September: expiring a product a
     month early costs a farmer money. */
  const MONTHS = { jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,sept:8,oct:9,nov:10,dec:11 };

  function parseLabelDate(raw) {
    if (!raw) return null;
    const s = String(raw).toUpperCase().replace(/[^0-9A-Z]+/g, ' ').trim();
    if (!s) return null;
    const endOf = (y, m) => new Date(y, m + 1, 0, 23, 59, 59);
    const yr = n => (n < 100 ? (n < 70 ? 2000 + n : 1900 + n) : n);
    let m = s.match(/^([A-Z]{3,4})\s*(\d{2,4})$/);
    if (m && MONTHS[m[1].toLowerCase()] !== undefined) return endOf(yr(+m[2]), MONTHS[m[1].toLowerCase()]);
    m = s.match(/^(\d{1,2})\s+(\d{1,2})\s+(\d{2,4})$/);
    if (m) {
      const d = +m[1], mo = +m[2], y = yr(+m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(y, mo - 1, d, 23, 59, 59);
    }
    m = s.match(/^(\d{1,2})\s+(\d{4})$/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return endOf(+m[2], +m[1] - 1);
    m = s.match(/^(\d{4})\s+(\d{1,2})$/);
    if (m && +m[2] >= 1 && +m[2] <= 12) return endOf(+m[1], +m[2] - 1);
    m = s.match(/^(\d{4})$/);
    if (m && +m[1] > 1990 && +m[1] < 2100) return endOf(+m[1], 11);
    return null;
  }

  function extract(text) {
    const t = (text || '').replace(/[–—]/g, '-');
    const f = {
      regno: firstMatch(t, PATTERNS.regno),
      batch: firstMatch(t, PATTERNS.batch),
      mfgDate: dateField(t, PATTERNS.mfgDate),
      expDate: dateField(t, PATTERNS.expDate),
      netContent: firstMatch(t, PATTERNS.netContent),
      maker: firstMatch(t, PATTERNS.maker),
      signal: null, strength: null, form: null,
      hasHindi: DEVANAGARI.test(t),
      hasEnglish: LATIN.test(t),
      children: /KEEP\s*(?:IT\s*)?(?:OUT\s*OF|AWAY\s*FROM)\s*(?:THE\s*)?REACH\s*OF\s*CHILDREN/i.test(t)
             || /बच्चों\s*(?:की|से)\s*(?:पहुँच|पहुंच|दूर)/.test(t),
      antidote: /ANTIDOTE|FIRST\s*AID|SYMPTOMS?\s+OF\s+POISONING|NOTE\s+TO\s+(?:THE\s+)?PHYSICIAN|ADVICE\s+TO\s+(?:THE\s+)?PHYSICIAN/i.test(t),
      raw: t
    };
    const found = [];
    if (/\bPOISON\b/i.test(t) || /विष/.test(t)) found.push('POISON');
    if (/\bDANGER\b/i.test(t) || /खतरा/.test(t)) found.push('DANGER');
    if (/\bCAUTION\b/i.test(t) || /सावधान/.test(t)) found.push('CAUTION');
    f.signalsFound = found;
    f.signal = found[0] || null;
    const st = t.match(PATTERNS.strength[0]);
    if (st) { f.strength = st[1] + '%'; f.form = st[2].toUpperCase(); }
    f.expiryDate = parseLabelDate(f.expDate);
    f.mfgParsed = parseLabelDate(f.mfgDate);
    return f;
  }

  /* The product line is the line carrying a strength and a form code:
     that is how Indian labels are laid out. */
  function guessProductLine(text, f) {
    if (!text) return '';
    const re = new RegExp('[0-9]+(?:\\.[0-9]+)?\\s*%\\s*(?:w\\/w|w\\/v)?\\s*(?:' + FORM_CODES + ')\\b', 'i');
    const line = text.split(/[\r\n]+/).map(l => l.trim()).filter(l => re.test(l))[0];
    if (line) return line.replace(/\s+/g, ' ').slice(0, 80);
    return f && f.strength && f.form ? f.strength + ' ' + f.form : '';
  }

  /* ---------- register matching ----------------------------------- */

  function norm(s) { return (s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  function nameRe(name) {
    const body = name.trim().split(/\s+/)
      .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('[\\s\\-.]*');
    return new RegExp('\\b' + body + '\\b', 'i');
  }

  /* Word-boundary scan on raw text: a ban notice must never fire on a
     substring coincidence. Runs on every label, independent of the
     product match. */
  function bannedScan(text, register) {
    const t = text || '';
    for (const name of register.banned.banned_for_use) if (nameRe(name).test(t)) return { name, status: 'banned_for_use' };
    for (const name of register.banned.restricted) if (nameRe(name).test(t)) return { name, status: 'restricted' };
    return null;
  }

  /* Match on chemical identity, never on the registration number –
     that is the one field a copier can lift perfectly off a genuine
     bottle. */
  function matchProduct(fields, register, hintText) {
    const rawText = (hintText || '') + ' ' + (fields.raw || '');
    const hit = bannedScan(rawText, register);
    const hay = norm(rawText);
    const banned = hit ? { banned: hit.name, bannedStatus: hit.status } : {};
    if (!hay.trim()) return Object.assign({ product: null, how: 'none' }, banned);
    let best = null;
    for (const p of register.products) {
      const parts = p.ai.split('+').map(x => norm(x.replace(/[0-9.]+%/g, ''))).filter(Boolean);
      const tradeHit = (p.trade || []).some(tn => tn.length > 3 && nameRe(tn).test(rawText));
      const aiHit = parts.every(x => x.length > 3 && hay.includes(x));
      if (!aiHit && !tradeHit) continue;
      const strengthHit = fields.strength && norm(p.strength) === norm(fields.strength);
      const formHit = fields.form && p.form.toUpperCase() === fields.form;
      const score = (aiHit ? 2 : 0) + (tradeHit ? 1 : 0) + (strengthHit ? 2 : 0) + (formHit ? 1 : 0) + norm(p.ai).length / 1000;
      if (!best || score > best.score) best = { product: p, score, strengthHit, formHit, aiHit };
    }
    if (best) {
      return Object.assign({
        product: best.product,
        how: best.aiHit && best.strengthHit && best.formHit ? 'exact'
           : best.strengthHit || best.formHit ? 'partial' : 'active-only'
      }, banned);
    }
    return Object.assign({ product: null, how: 'none' }, banned);
  }

  const BAND_SIGNAL = { 'red|POISON': 1, 'yellow|POISON': 2, 'blue|DANGER': 3, 'green|CAUTION': 4 };
  function categoryFrom(band, signal) {
    if (!band || !signal) return null;
    return BAND_SIGNAL[band + '|' + signal] || null;
  }

  /* ---------- the label checks ------------------------------------ */

  const PASS = 'pass', FAIL = 'fail', WARN = 'warn', SKIP = 'skip';
  const check = (id, group, rule, label, state, detail) => ({ id, group, rule, label, state, detail: detail || L('', '') });

  function run(fields, vision, reg, opts) {
    opts = opts || {};
    const today = opts.today || new Date();
    const v = vision || {};
    const checks = [];
    const val = s => L(s, s);

    checks.push(check('regno', 'A', 'Rule 19(1)', L('Registration number printed', 'पंजीकरण संख्या छपी है'),
      fields.regno ? PASS : FAIL,
      fields.regno ? val(fields.regno) : L('No registration number found on the label.', 'लेबल पर पंजीकरण संख्या नहीं मिली।')));

    checks.push(check('batch', 'A', 'Rule 19(1)', L('Batch number printed', 'बैच नंबर छपा है'),
      fields.batch ? PASS : FAIL,
      fields.batch ? val(fields.batch) : L('No batch number. A bad batch cannot be traced or recalled.', 'बैच नंबर नहीं है। खराब माल का पता नहीं लगाया जा सकता।')));

    checks.push(check('mfg', 'A', 'Rule 19(1)', L('Date of manufacture printed', 'बनने की तारीख छपी है'),
      fields.mfgDate ? PASS : FAIL,
      fields.mfgDate ? val(fields.mfgDate) : L('No manufacturing date found.', 'बनने की तारीख नहीं मिली।')));

    let expState = FAIL, expDetail = L('No expiry date found.', 'खत्म होने (एक्सपायरी) की तारीख नहीं मिली।');
    if (fields.expDate && fields.expiryDate) {
      if (fields.expiryDate < today) {
        const days = Math.round((today - fields.expiryDate) / 86400000);
        const ago = days > 60 ? Math.round(days / 30) : days;
        expDetail = L('EXPIRED ' + ago + (days > 60 ? ' months' : ' days') + ' ago (' + fields.expDate + '). Selling expired stock is an offence.',
                      'एक्सपायर हो चुकी – ' + ago + (days > 60 ? ' महीने' : ' दिन') + ' पहले (' + fields.expDate + ')। एक्सपायर माल बेचना अपराध है।');
      } else {
        const days = Math.round((fields.expiryDate - today) / 86400000);
        expState = days < 60 ? WARN : PASS;
        expDetail = days < 60
          ? L(fields.expDate + ' – only ' + days + ' days left. Do not buy more than you will use.', fields.expDate + ' – सिर्फ़ ' + days + ' दिन बचे। जितनी ज़रूरत हो उतनी ही खरीदें।')
          : L(fields.expDate + ' – ' + Math.round(days / 30) + ' months left.', fields.expDate + ' – ' + Math.round(days / 30) + ' महीने बचे।');
      }
    } else if (fields.expDate) {
      expState = WARN;
      expDetail = L('Expiry printed as "' + fields.expDate + '" but could not be read as a date. Check it yourself.', 'एक्सपायरी "' + fields.expDate + '" पढ़ी गई पर तारीख समझ नहीं आई। खुद जाँचें।');
    }
    checks.push(check('expiry', 'A', 'Rule 19(1)', L('Expiry date printed and not passed', 'एक्सपायरी तारीख छपी है और निकली नहीं'), expState, expDetail));

    checks.push(check('netcontent', 'A', 'Rule 19(1)', L('Net content printed', 'कुल मात्रा छपी है'),
      fields.netContent ? PASS : FAIL,
      fields.netContent ? val(fields.netContent) : L('No net content or weight found.', 'कुल मात्रा या वज़न नहीं मिला।')));

    checks.push(check('maker', 'A', 'Rule 19(1)', L('Maker named', 'बनाने वाली कंपनी का नाम'),
      fields.maker ? PASS : WARN,
      fields.maker ? val(fields.maker) : L('No "Manufactured by" line found. It may be on another side of the pack.', '"निर्माता" वाली लाइन नहीं मिली। शायद पैक के दूसरी तरफ़ हो।')));

    const nSignals = (fields.signalsFound || []).length;
    checks.push(check('signal', 'A', 'Rule 19(4)', L('Warning word printed (POISON / DANGER / CAUTION)', 'चेतावनी शब्द छपा है (विष / खतरा / सावधान)'),
      nSignals === 1 ? PASS : nSignals === 0 ? FAIL : WARN,
      nSignals === 1 ? val(fields.signal)
        : nSignals === 0 ? L('No POISON, DANGER or CAUTION found. Every pesticide label must carry one.', 'विष, खतरा या सावधान नहीं मिला। हर कीटनाशक लेबल पर एक होना ज़रूरी है।')
        : L('More than one warning word found (' + fields.signalsFound.join(', ') + '). Only one is allowed.', 'एक से ज़्यादा चेतावनी शब्द मिले (' + fields.signalsFound.join(', ') + ')। सिर्फ़ एक की अनुमति है।')));

    checks.push(check('band', 'A', 'Rule 19(5)', L('Toxicity colour band present', 'ज़हर का रंगीन पट्टा मौजूद'),
      v.band ? (v.bandConfidence === 'low' ? WARN : PASS) : SKIP,
      v.band ? L(v.band.toUpperCase() + ' band read from the photo' + (v.bandConfidence === 'low' ? ' – not sure, please confirm by eye.' : '.'),
                 COLOR_HI[v.band] + ' पट्टा फोटो से पढ़ा गया' + (v.bandConfidence === 'low' ? ' – पक्का नहीं, आँख से मिलाएँ।' : '।'))
             : L('No photo checked, or the band was not in the photo.', 'फोटो नहीं जाँची गई, या पट्टा फोटो में नहीं आया।')));

    const impliedCat = categoryFrom(v.band, fields.signal);
    if (v.band && fields.signal) {
      checks.push(check('band_signal', 'A', 'Rule 19(4)–(5)', L('Band colour matches warning word', 'पट्टे का रंग और चेतावनी शब्द मेल खाते हैं'),
        impliedCat ? PASS : FAIL,
        impliedCat ? L('Matches – Category ' + reg.categories[impliedCat].roman + ', ' + reg.categories[impliedCat].label.toLowerCase() + '.',
                       'मेल खाता है – श्रेणी ' + reg.categories[impliedCat].roman + ', ' + reg.categories[impliedCat].hi + '।')
          : L('A ' + v.band + ' band with the word ' + fields.signal + ' is not allowed. Red and yellow go with POISON, blue with DANGER, green with CAUTION. The label contradicts itself.',
              COLOR_HI[v.band] + ' पट्टे के साथ "' + fields.signal + '" शब्द की अनुमति नहीं। लाल और पीला = विष, नीला = खतरा, हरा = सावधान। लेबल खुद से मेल नहीं खाता।')));
    } else {
      checks.push(check('band_signal', 'A', 'Rule 19(4)–(5)', L('Band colour matches warning word', 'पट्टे का रंग और चेतावनी शब्द मेल खाते हैं'), SKIP,
        L('Needs both the band colour and the warning word.', 'इसके लिए पट्टे का रंग और चेतावनी शब्द दोनों चाहिए।')));
    }

    checks.push(check('diamond', 'A', 'Rule 19(3)', L('Toxicity diamond is big enough', 'ज़हर वाला चौकोर (डायमंड) काफ़ी बड़ा है'),
      v.diamond === true ? PASS : v.diamond === false ? FAIL : SKIP,
      v.diamond === true ? L('Diamond confirmed.', 'डायमंड मौजूद।')
        : v.diamond === false ? L('No diamond of the required size (at least 1/16 of the label face).', 'ज़रूरी आकार का डायमंड नहीं (लेबल का कम से कम 1/16 हिस्सा)।')
        : L('Not measured. Check by eye: the diamond must cover at least 1/16 of the label face.', 'नापा नहीं गया। आँख से देखें: डायमंड लेबल का कम से कम 1/16 हिस्सा हो।')));

    checks.push(check('children', 'A', 'Rule 19(1)', L('"Keep out of reach of children"', '"बच्चों की पहुँच से दूर रखें"'),
      fields.children ? PASS : FAIL,
      fields.children ? L('Present.', 'मौजूद।') : L('This warning was not found. It is required.', 'यह चेतावनी नहीं मिली। यह ज़रूरी है।')));

    checks.push(check('antidote', 'A', 'Rule 19 / leaflet', L('First aid / antidote printed', 'प्राथमिक उपचार / इलाज छपा है'),
      fields.antidote ? PASS : FAIL,
      fields.antidote ? L('Present.', 'मौजूद।') : L('No first-aid or antidote text found. This is what a doctor reads in an emergency.', 'प्राथमिक उपचार या इलाज की जानकारी नहीं मिली। आपात स्थिति में डॉक्टर यही पढ़ते हैं।')));

    checks.push(check('hindi', 'A', 'Rule 19(7)', L('Printed in Hindi and English', 'हिंदी और अंग्रेज़ी दोनों में छपा है'),
      fields.hasHindi && fields.hasEnglish ? PASS : FAIL,
      fields.hasHindi && fields.hasEnglish ? L('Both found.', 'दोनों मिले।')
        : !fields.hasHindi ? L('No Hindi text found. The law requires Hindi and English.', 'हिंदी नहीं मिली। कानून के अनुसार हिंदी और अंग्रेज़ी दोनों ज़रूरी हैं।')
        : L('No English text found.', 'अंग्रेज़ी नहीं मिली।')));

    /* ---- GROUP B ---- */
    const m = fields._match || { how: 'none' };
    if (m.banned) {
      const hard = m.bannedStatus === 'banned_for_use';
      checks.push(check('banned', 'B', 'CIB&RC order', L('Chemical is legal to use', 'रसायन इस्तेमाल के लिए कानूनी है'),
        hard ? FAIL : WARN,
        hard ? L(m.banned + ' is banned for use in India. Do not buy it. Do not use stock you already have.', m.banned + ' भारत में प्रतिबंधित है। न खरीदें। पहले से रखा माल भी न छिड़कें।')
             : L(m.banned + ' is restricted. Check it is allowed for your crop before you spray.', m.banned + ' सीमित उपयोग वाला है। छिड़कने से पहले पूछें कि आपकी फसल पर इसकी अनुमति है या नहीं।')));
    } else {
      checks.push(check('banned', 'B', 'CIB&RC order', L('Chemical is legal to use', 'रसायन इस्तेमाल के लिए कानूनी है'),
        m.product ? PASS : SKIP,
        m.product ? L(m.product.ai + ' is not on the ban list we hold.', m.product.ai + ' हमारी प्रतिबंध सूची में नहीं है।') : L('Could not identify the chemical.', 'रसायन पहचाना नहीं जा सका।')));
    }

    checks.push(check('in_register', 'B', 'Section 9', L('Product found in our register copy', 'उत्पाद हमारी रजिस्टर कॉपी में मिला'),
      m.how === 'exact' ? PASS : (m.how === 'partial' || m.how === 'active-only') ? WARN : SKIP,
      m.how === 'exact' ? L(m.product.ai + ' ' + m.product.strength + ' ' + m.product.form + ' – matched.', m.product.ai + ' ' + m.product.strength + ' ' + m.product.form + ' – मिल गया।')
        : m.how === 'partial' ? L('Chemical matched (' + m.product.ai + ') but the strength or form code differs from our record. Read those again.', 'रसायन मिला (' + m.product.ai + ') पर ताकत या फ़ॉर्म कोड हमारे रिकॉर्ड से अलग है। दोबारा पढ़ें।')
        : m.how === 'active-only' ? L('Recognised ' + m.product.ai + ' but not this strength and form. We hold only part of the ~500 registered products, so this proves nothing.', m.product.ai + ' पहचाना, पर यह ताकत और फ़ॉर्म नहीं। हमारे पास ~500 में से कुछ ही उत्पाद हैं, इसलिए इससे कुछ साबित नहीं होता।')
        : L('Could not identify the product. Our list is small, not the full register.', 'उत्पाद पहचाना नहीं गया। हमारी सूची छोटी है, पूरा रजिस्टर नहीं।')));

    if (m.product && impliedCat) {
      const same = m.product.cat === impliedCat;
      checks.push(check('cat_match', 'B', 'Rule 19(5)', L('Toxicity level matches our record', 'ज़हर का स्तर हमारे रिकॉर्ड से मेल खाता है'),
        same ? PASS : WARN,
        same ? L('Category ' + reg.categories[impliedCat].roman + ' on both.', 'दोनों में श्रेणी ' + reg.categories[impliedCat].roman + '।')
             : L('Label shows Category ' + reg.categories[impliedCat].roman + ' but our record says ' + reg.categories[m.product.cat].roman + '. Showing a lower poison level is misbranding – but our record is unverified, so check it.',
                 'लेबल पर श्रेणी ' + reg.categories[impliedCat].roman + ' है पर हमारे रिकॉर्ड में ' + reg.categories[m.product.cat].roman + '। ज़हर कम दिखाना गलत ब्रांडिंग है – पर हमारा रिकॉर्ड जाँचा नहीं गया, इसलिए पुष्टि करें।')));
    } else {
      checks.push(check('cat_match', 'B', 'Rule 19(5)', L('Toxicity level matches our record', 'ज़हर का स्तर हमारे रिकॉर्ड से मेल खाता है'), SKIP,
        L('Needs a product match and a readable band and warning word.', 'इसके लिए उत्पाद की पहचान और साफ़ पट्टा व चेतावनी शब्द चाहिए।')));
    }

    /* ---- verdict on the label ---- */
    const groupA = checks.filter(c => c.group === 'A');
    const failsA = groupA.filter(c => c.state === FAIL);
    const warnsA = groupA.filter(c => c.state === WARN);
    const bannedFail = checks.find(c => c.id === 'banned' && c.state === FAIL);
    const expired = fields.expiryDate && fields.expiryDate < today;
    const contradiction = checks.find(c => c.id === 'band_signal' && c.state === FAIL);

    let verdict;
    if (bannedFail) verdict = { code: 'STOP', word: L('Do not buy', 'न खरीदें'), line: L('This chemical is banned in India.', 'यह रसायन भारत में प्रतिबंधित है।') };
    else if (expired) verdict = { code: 'STOP', word: L('Do not buy', 'न खरीदें'), line: L('This pack is past its expiry date.', 'इस पैक की तारीख निकल चुकी है।') };
    else if (contradiction) verdict = { code: 'DEFECT', word: L('Label is not lawful', 'लेबल कानूनी नहीं'), line: L('The colour band and the warning word do not agree.', 'रंगीन पट्टा और चेतावनी शब्द मेल नहीं खाते।') };
    else if (failsA.length >= 3) verdict = { code: 'DEFECT', word: L('Label is not lawful', 'लेबल कानूनी नहीं'), line: L(failsA.length + ' required details are missing.', failsA.length + ' ज़रूरी जानकारियाँ गायब हैं।') };
    else if (failsA.length > 0) verdict = { code: 'DEFECT', word: L('Label has a gap', 'लेबल में कमी है'), line: L(failsA.length === 1 ? 'One required detail is missing.' : failsA.length + ' required details are missing.', failsA.length === 1 ? 'एक ज़रूरी जानकारी गायब है।' : failsA.length + ' ज़रूरी जानकारियाँ गायब हैं।') };
    else if (m.how !== 'exact') verdict = { code: 'CHECK', word: L('Label looks complete', 'लेबल पूरा दिखता है'), line: L('Everything we can read is present, but we could not match the product in our list.', 'जो पढ़ सके वह सब मौजूद है, पर उत्पाद हमारी सूची में नहीं मिला।') };
    else verdict = { code: 'OK', word: L('Label looks complete', 'लेबल पूरा दिखता है'), line: warnsA.length ? L('Nothing required is missing. ' + warnsA.length + ' point(s) to look at.', 'कुछ ज़रूरी गायब नहीं। ' + warnsA.length + ' बात(ें) देखें।') : L('Every check we can run passed.', 'हर जाँच पास हुई।') };

    const scored = checks.filter(c => c.state !== SKIP);
    return {
      checks, verdict, impliedCat,
      product: m.product || null, matchHow: m.how, banned: m.banned || null, bannedStatus: m.bannedStatus || null,
      counts: { pass: scored.filter(c => c.state === PASS).length, fail: scored.filter(c => c.state === FAIL).length,
                warn: scored.filter(c => c.state === WARN).length, total: checks.length }
    };
  }

  const COLOR_HI = { red: 'लाल', yellow: 'पीला', blue: 'नीला', green: 'हरा' };

  /* ---------- the three answers -----------------------------------
     What farmers actually ask first (mentor + field visits):
       1. Is the label lawful?   (Rule 19)
       2. Is it safe?            (ban list, poison level, hazard flags)
       3. Does it suit OUR area? (registered for my crop + my problem,
                                  crop grown here now, weather to spray)
     ---------------------------------------------------------------- */
  function threeAnswers(res, ctx, reg, local, weather) {
    ctx = ctx || {};
    const p = res.product;
    const out = {};

    /* 1. lawful */
    out.lawful = {
      state: res.verdict.code === 'OK' ? 'good' : res.verdict.code === 'CHECK' ? 'maybe' : 'bad',
      word: res.verdict.word, line: res.verdict.line
    };

    /* 2. safe */
    const cat = res.impliedCat || (p && p.cat) || null;
    const flags = (p && p.flags) || [];
    if (res.bannedStatus === 'banned_for_use') {
      out.safe = { state: 'bad', word: L('Banned', 'प्रतिबंधित'), line: L(res.banned + ' is banned in India.', res.banned + ' भारत में प्रतिबंधित है।') };
    } else if (res.bannedStatus === 'restricted' || flags.includes('hhp')) {
      out.safe = { state: 'bad', word: L('Very dangerous', 'बहुत खतरनाक'), line: L('Restricted or highly hazardous. Ask KVK for a safer option.', 'सीमित उपयोग या अत्यधिक खतरनाक। सुरक्षित विकल्प के लिए KVK से पूछें।') };
    } else if (cat === 1 || cat === 2) {
      out.safe = { state: 'maybe', word: L('Poison – handle with care', 'ज़हर – सावधानी से'), line: L('Category ' + reg.categories[cat].roman + ' (' + reg.categories[cat].label.toLowerCase() + '). Wear full protection.', 'श्रेणी ' + reg.categories[cat].roman + ' (' + reg.categories[cat].hi + ')। पूरी सुरक्षा पहनें।') };
    } else if (cat === 3 || cat === 4) {
      out.safe = { state: 'good', word: L('Lower poison level', 'कम ज़हरीला'), line: L('Category ' + reg.categories[cat].roman + ' (' + reg.categories[cat].label.toLowerCase() + '). Still wear gloves and a mask.', 'श्रेणी ' + reg.categories[cat].roman + ' (' + reg.categories[cat].hi + ')। फिर भी दस्ताने और मास्क पहनें।') };
    } else {
      out.safe = { state: 'maybe', word: L('Poison level unknown', 'ज़हर का स्तर पता नहीं'), line: L('Look at the colour band on the pack: red and yellow are the most poisonous.', 'पैक का रंगीन पट्टा देखें: लाल और पीला सबसे ज़हरीले।') };
    }
    out.safe.flags = flags;
    out.safe.cat = cat;

    /* 3. suits our area */
    const reasons = [];
    let state = 'maybe';
    const crop = ctx.crop ? local.crops.find(c => c.id === ctx.crop) : null;
    const month = (new Date()).getMonth() + 1;
    if (!p) {
      reasons.push({ ok: null, t: L('We could not identify the product, so we cannot match it to your crop.', 'उत्पाद पहचाना नहीं गया, इसलिए आपकी फसल से मिलान नहीं हो सकता।') });
    } else if (!crop) {
      const localNames = local.crops.map(c => c.reg);
      const localClaims = p.claims.filter(c => localNames.includes(c.crop));
      if (localClaims.length) {
        state = 'good';
        reasons.push({ ok: true, t: L('Registered for crops grown here: ' + localClaims.map(c => cropName(local, c.crop, 'en')).join(', ') + '.', 'यहाँ की फसलों के लिए पंजीकृत: ' + localClaims.map(c => cropName(local, c.crop, 'hi')).join(', ') + '।') });
      } else {
        state = 'bad';
        reasons.push({ ok: false, t: L('Our record shows no use on Jhunjhunu crops (' + p.claims.map(c => c.crop).join(', ') + ').', 'हमारे रिकॉर्ड में झुंझुनूं की फसलों पर इसका उपयोग नहीं (' + p.claims.map(c => c.crop).join(', ') + ')।') });
      }
      reasons.push({ ok: null, t: L('Choose your crop to check properly.', 'ठीक से जाँचने के लिए अपनी फसल चुनें।') });
    } else {
      const claim = p.claims.find(c => c.crop === crop.reg);
      if (!claim) {
        state = 'bad';
        reasons.push({ ok: false, t: L('Not registered for ' + crop.en + ' in our record. Using it on ' + crop.en + ' would be off-label.', 'हमारे रिकॉर्ड में ' + crop.hi + ' के लिए पंजीकृत नहीं। ' + crop.hi + ' पर इस्तेमाल लेबल के बाहर होगा।') });
      } else {
        state = 'good';
        reasons.push({ ok: true, t: L('Registered for ' + crop.en + '.', crop.hi + ' के लिए पंजीकृत।') });
        if (ctx.problem) {
          const pr = ctx.problem;
          const pestHit = claim.pests.some(x => (pr.regPests || []).some(y => x.toLowerCase().includes(y.toLowerCase()) || y.toLowerCase().includes(x.toLowerCase())));
          if (pestHit) reasons.push({ ok: true, t: L('Meant for ' + pr.en + '.', pr.hi + ' के लिए है।') });
          else { state = 'bad'; reasons.push({ ok: false, t: L('Not meant for ' + pr.en + ' (it is for ' + claim.pests.join(', ') + ').', pr.hi + ' के लिए नहीं (यह ' + claim.pests.map(x => (reg.pest_hi && reg.pest_hi[x]) || x).join(', ') + ' के लिए है)।') }); }
        }
      }
      if (!crop.months.includes(month)) reasons.push({ ok: false, t: L(crop.en + ' is not usually in the field this month.', 'इस महीने आमतौर पर खेत में ' + crop.hi + ' नहीं होती।') });
    }
    if (weather && weather.spray) {
      reasons.push({ ok: weather.spray.ok, t: weather.spray.ok ? L('Weather is fine to spray today (' + weather.spray.when.en + ').', 'आज छिड़काव का मौसम ठीक है (' + weather.spray.when.hi + ')।') : L('Not a good day to spray: ' + weather.spray.why.en, 'आज छिड़काव ठीक नहीं: ' + weather.spray.why.hi) });
    }
    if (out.safe.state === 'bad' && state === 'good') state = 'maybe';
    out.local = {
      state,
      word: state === 'good' ? L('Suits your crop', 'आपकी फसल के लिए सही') : state === 'bad' ? L('Not right for you', 'आपके लिए सही नहीं') : L('Cannot confirm', 'पक्का नहीं कह सकते'),
      reasons
    };
    return out;
  }

  function cropName(local, regName, lang) {
    const c = local.crops.find(x => x.reg === regName);
    return c ? c[lang] : regName;
  }

  /* ---------- dose arithmetic -------------------------------------
     Labels give the dose per hectare in a stated volume of water.
     Farmers carry a 15-litre pump. Work from concentration, never
     from a per-acre dose divided by a guess. Null dose = no figure:
     send the farmer to the label. */
  const ACRE_PER_HA = 2.4711;
  const BIGHA_PER_HA = 4;    /* Rajasthan pucca bigha ≈ 0.2529 ha */

  function dose(claim, tankLitres) {
    if (!claim || !claim.dose || !claim.water) return null;
    const tank = tankLitres || 15;
    const [d1, d2] = claim.dose, [w1, w2] = claim.water, unit = claim.unit;
    const c1 = d1 / w2, c2 = d2 / w1;
    const r = (n, p) => { const f = Math.pow(10, p === undefined ? (n < 10 ? 1 : 0) : p); return Math.round(n * f) / f; };
    const rng = (a, p) => (r(a[0], p) === r(a[1], p) ? String(r(a[0], p)) : r(a[0], p) + '–' + r(a[1], p));
    return {
      unit, tank,
      perTank: rng([c1 * tank, c2 * tank]),
      perTankMax: r(c2 * tank),
      perHa: rng([d1, d2], 0), waterHa: rng([w1, w2], 0),
      perAcre: rng([d1 / ACRE_PER_HA, d2 / ACRE_PER_HA]), waterAcre: rng([w1 / ACRE_PER_HA, w2 / ACRE_PER_HA], 0),
      tanksAcre: rng([w1 / ACRE_PER_HA / tank, w2 / ACRE_PER_HA / tank], 0),
      perBigha: rng([d1 / BIGHA_PER_HA, d2 / BIGHA_PER_HA]), waterBigha: rng([w1 / BIGHA_PER_HA, w2 / BIGHA_PER_HA], 0),
      tanksBigha: rng([w1 / BIGHA_PER_HA / tank, w2 / BIGHA_PER_HA / tank], 0),
      phi: claim.phi
    };
  }

  return { extract, guessProductLine, parseLabelDate, matchProduct, bannedScan, categoryFrom, run, threeAnswers, dose, PATTERNS, ACRE_PER_HA, BIGHA_PER_HA, COLOR_HI };
})();

if (typeof module !== 'undefined') module.exports = Rules;
