/* ------------------------------------------------------------------
   vision.js — reads the statutory colour band off a photograph.

   Rule 19(5) puts a solid band of one of four colours across the
   label face. We are not asked "what colour is this photo" but "is
   there a horizontal run of rows dominated by one of exactly four
   hues". The row-run test stops a green leaf in the artwork being
   read as a Category IV band. No model, no network.
   ------------------------------------------------------------------ */

const Vision = (() => {
  'use strict';

  const HUES = [
    { band: 'red', centre: 358, tol: 20 }, { band: 'red', centre: 8, tol: 18 },
    { band: 'yellow', centre: 50, tol: 22 }, { band: 'green', centre: 140, tol: 42 },
    { band: 'blue', centre: 215, tol: 40 }
  ];
  const MIN_SAT = 0.42, MIN_VAL = 0.22, MAX_VAL = 0.98;
  const ROW_DOMINANCE = 0.34, MIN_BAND_ROWS = 0.035;

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, max === 0 ? 0 : d / max, max];
  }

  function classifyHue(h) {
    for (const s of HUES) {
      let dist = Math.abs(h - s.centre); if (dist > 180) dist = 360 - dist;
      if (dist <= s.tol) return s.band;
    }
    return null;
  }

  function detectBand(img) {
    const { data, width: w, height: h } = img;
    const rowLabel = new Array(h).fill(null), rowCover = new Array(h).fill(0);
    const totals = { red: 0, yellow: 0, green: 0, blue: 0 };
    let vividTotal = 0;
    for (let y = 0; y < h; y++) {
      const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
      let vivid = 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 128) continue;
        const [hue, s, v] = rgbToHsv(data[i], data[i + 1], data[i + 2]);
        if (s < MIN_SAT || v < MIN_VAL || v > MAX_VAL) continue;
        const band = classifyHue(hue);
        if (!band) continue;
        counts[band]++; vivid++; totals[band]++; vividTotal++;
      }
      if (vivid > w * 0.08) {
        let top = null, topN = 0;
        for (const k in counts) if (counts[k] > topN) { topN = counts[k]; top = k; }
        const coverage = topN / w;
        if (top && coverage >= ROW_DOMINANCE) { rowLabel[y] = top; rowCover[y] = coverage; }
      }
    }
    /* Rank runs on width coverage (artwork rarely spans the face),
       edge position and span. Span alone picks the artwork. */
    const runs = [];
    let cur = null;
    for (let y = 0; y <= h; y++) {
      const lab = y < h ? rowLabel[y] : null;
      if (cur && lab === cur.band) { cur.to = y; cur.cover.push(rowCover[y]); continue; }
      if (cur) { runs.push(cur); cur = null; }
      if (lab) cur = { band: lab, from: y, to: y, cover: [rowCover[y]] };
    }
    let best = null;
    for (const r of runs) {
      const span = (r.to - r.from + 1) / h;
      if (span < MIN_BAND_ROWS) continue;
      const meanCover = r.cover.reduce((a, b) => a + b, 0) / r.cover.length;
      const mid = (r.from + r.to) / 2 / h;
      const edgeBonus = (mid > 0.60 || mid < 0.18) ? 1.35 : 0.8;
      r.span = span; r.meanCover = meanCover; r.mid = mid;
      r.score = Math.sqrt(span) * Math.pow(meanCover, 1.5) * edgeBonus;
      if (!best || r.score > best.score) best = r;
    }
    const shares = {};
    for (const k in totals) shares[k] = vividTotal ? +(totals[k] / vividTotal).toFixed(3) : 0;
    if (best) {
      const strong = best.meanCover >= 0.62 && (best.mid > 0.60 || best.mid < 0.18);
      const conf = strong && best.span >= 0.06 ? 'high' : best.meanCover >= 0.50 && best.span >= 0.05 ? 'medium' : 'low';
      return { band: best.band, bandConfidence: conf, rows: { from: best.from, to: best.to }, coverage: +best.meanCover.toFixed(2), shares };
    }
    let top = null, topShare = 0;
    for (const k in shares) if (shares[k] > topShare) { topShare = shares[k]; top = k; }
    if (top && topShare >= 0.55 && vividTotal > w * h * 0.01) return { band: top, bandConfidence: 'low', rows: null, shares };
    return { band: null, bandConfidence: 'low', rows: null, shares };
  }

  function imageDataFrom(source, maxEdge) {
    const max = maxEdge || 420;
    const sw = source.naturalWidth || source.videoWidth || source.width;
    const sh = source.naturalHeight || source.videoHeight || source.height;
    const scale = Math.min(1, max / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }

  function analyse(source) { return detectBand(imageDataFrom(source)); }

  return { analyse, detectBand, imageDataFrom, rgbToHsv, classifyHue };
})();

if (typeof module !== 'undefined') module.exports = Vision;
