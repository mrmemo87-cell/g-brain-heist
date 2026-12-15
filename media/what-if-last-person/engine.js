// Landscape long-form engine: graded painted plate (bg canvas) -> Bo/Queue SVG -> FX + UI (fg canvas).
// Shots come from shots.js MAKE(V, WD); everything is anchored in plate coordinates so camera moves carry the characters.
const Q = new URLSearchParams(location.search), VERT = Q.has('vert'), PI = Math.PI;
const W = VERT ? 1080 : 1920, H = VERT ? 1920 : 1080;
const SHORT = Q.has('a') ? { a: +Q.get('a'), b: +Q.get('b'), part: Q.get('part') || '', hook: Q.get('hook') || '' } : null;
{ const wr = document.getElementById('wrap'); wr.style.width = W + 'px'; wr.style.height = H + 'px'; for (const id of ['bg', 'fg']) { const cv = document.getElementById(id); cv.width = W; cv.height = H; } const sv = document.getElementById('bo'); sv.setAttribute('width', W); sv.setAttribute('height', H); sv.setAttribute('viewBox', `0 0 ${W} ${H}`); }
const bg = document.getElementById('bg').getContext('2d'), fg = document.getElementById('fg').getContext('2d'), SV = document.getElementById('bo');
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, ease = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
const seg = (t, a, b) => cl((t - a) / (b - a)), es = (t, a, b) => ease(seg(t, a, b)), n = (v) => (+v).toFixed(1);
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const EP = window.EP, MK = MAKE(EP.V, EP.WD), TL = MK, TT = MK.T;
const IM = {};
// ---------- keyframes ----------
function kf(K, d) { // K = [[time, {params}], ...] -> merged params at time d (numbers eased, others stepped)
  if (!K || !K.length) return {};
  let o = Object.assign({}, K[0][1]);
  for (let i = 0; i < K.length; i++) {
    const [ti, pi] = K[i];
    if (d >= ti) { Object.assign(o, pi); const nx = K[i + 1]; if (nx && d < nx[0]) { const u = ease((d - ti) / Math.max(0.001, nx[0] - ti)); for (const k in nx[1]) { const a = o[k], b = nx[1][k]; if (typeof a === 'number' && typeof b === 'number') o[k] = lerp(a, b, u); else if (Array.isArray(a) && Array.isArray(b)) o[k] = a.map((x, j) => lerp(x, b[j], u)); } } }
  }
  return o;
}
// ---------- plate camera ----------
function plateBox(s, t) {
  const im = IM[s.img], u = ease((t - s.a) / (s.b - s.a));
  let cx = lerp(s.cam[0][0], s.cam[1][0], u), cy = lerp(s.cam[0][1], s.cam[1][1], u), z = lerp(s.cam[0][2], s.cam[1][2], u);
  cx += 0.004 * Math.sin(t * 0.53 + s.a) / z; cy += 0.004 * Math.sin(t * 0.71 + 1.3 * s.a) / z; // handheld drift
  if (s.shake) { const k = typeof s.shake === 'function' ? s.shake(t) : s.shake; cx += k * 0.006 * Math.sin(t * 37); cy += k * 0.006 * Math.sin(t * 29 + 1); }
  for (const p of TL.push) { const d = t - p; if (d > 0 && d < 1.2 && p >= s.a && p < s.b) z *= 1 + 0.06 * Math.sin(Math.min(1, d / 0.3) * PI / 2); }
  if (VERT) { z = 1 + (z - 1) * 0.45; if (s._fx == null) { const xs = []; const D = s.b - s.a; for (const sp of [s.bo, s.cat]) if (sp) for (const u of [0.2, 0.5, 0.8]) { const o = kf(sp, D * u); if (!o.hide && o.op !== 0) xs.push(o.px ?? 0.5); } s._fx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : -1; } if (s._fx >= 0) cx = lerp(cx, s._fx, 0.85); }
  const sc = Math.max(W / im.width, H / im.height) * z, dw = im.width * sc, dh = im.height * sc;
  let x = W / 2 - cx * dw, y = H / 2 - cy * dh; x = Math.min(0, Math.max(W - dw, x)); y = Math.min(0, Math.max(H - dh, y));
  return { x, y, dw, dh };
}
const PP = (b) => (px, py) => [b.x + px * b.dw, b.y + py * b.dh];
// ---------- drawing helpers ----------
function glow(c, x, y, r, col, a) { if (a <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); }
function grain(c, t, a = 0.05) { const r = rng((t * 30) | 0); c.save(); c.globalAlpha = a; for (let i = 0; i < 1600; i++) { c.fillStyle = r() < 0.5 ? '#fff' : '#000'; c.fillRect(r() * W, r() * H, 2, 2); } c.restore(); }
function vignette(c, k = 0.5) { const M = Math.max(W, H); const g = c.createRadialGradient(W / 2, H / 2, M * 0.33, W / 2, H / 2, M * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function pill(c, x, y, txt, size, fill, col, stroke) { c.save(); c.font = `900 ${size}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(txt).width + size * 1.1; c.fillStyle = fill; c.beginPath(); c.roundRect(x - w / 2, y - size * 0.8, w, size * 1.6, size * 0.8); c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 5; c.stroke(); } c.fillStyle = col; c.fillText(txt, x, y + size * 0.05); c.restore(); return w; }
function bigText(c, x, y, txt, size, col = '#fff', a = 1, sc = 1, font = '900') { if (a <= 0) return; c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(sc, sc); c.font = `${font} ${size}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.22; c.strokeStyle = 'rgba(0,0,0,.9)'; c.strokeText(txt, 0, 0); c.fillStyle = col; c.fillText(txt, 0, 0); c.restore(); }
const R5 = rng(5), STARS = []; for (let i = 0; i < 900; i++) STARS.push({ x: R5(), y: R5(), r: R5(), ph: R5() * 7 });
const R6 = rng(9), MOTES = []; for (let i = 0; i < 120; i++) MOTES.push({ x: R6(), y: R6(), z: R6(), ph: R6() * 7 });
function stars(c, t, a, y1 = 0.7) { if (a <= 0) return; c.save(); for (const s of STARS) { if (s.y > y1) continue; const tw = 0.55 + 0.45 * Math.sin(t * (1 + s.r * 3) + s.ph); c.globalAlpha = a * tw * (0.3 + 0.7 * s.r); c.fillStyle = s.r > 0.93 ? '#ffe9c4' : '#ffffff'; const r = 0.8 + s.r * s.r * 2.6; c.beginPath(); c.arc(s.x * W, s.y * H, r, 0, 7); c.fill(); } c.restore(); }
function motes(c, t, a, col = '255,240,200') { if (a <= 0) return; c.save(); for (const m of MOTES) { const x = ((m.x + t * 0.006 * (0.3 + m.z)) % 1) * W, y = ((m.y + Math.sin(t * 0.3 + m.ph) * 0.02) % 1) * H; c.fillStyle = `rgba(${col},${a * (0.2 + 0.5 * m.z)})`; c.beginPath(); c.arc(x, y, 1 + m.z * 2.5, 0, 7); c.fill(); } c.restore(); }
function flies(c, t, cx, cy, rad, k, a = 1) { c.save(); c.fillStyle = `rgba(20,20,24,${a})`; for (let i = 0; i < k; i++) { const p = t * (2.2 + i * 0.37) + i * 1.7, x = cx + Math.cos(p) * rad * (0.6 + 0.4 * Math.sin(p * 1.9)), y = cy + Math.sin(p * 1.3) * rad * 0.5; c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); c.globalAlpha = 0.5; c.beginPath(); c.ellipse(x - 3, y - 3, 3, 1.6, 0.6, 0, 7); c.ellipse(x + 3, y - 3, 3, 1.6, -0.6, 0, 7); c.fill(); c.globalAlpha = 1; } c.restore(); }
// phone UI card (screen space)
function phoneUI(c, x, y, sc, st, t) {
  c.save(); c.translate(x, y); c.scale(sc, sc);
  c.fillStyle = '#111318'; c.beginPath(); c.roundRect(-150, -290, 300, 580, 40); c.fill(); c.strokeStyle = '#3a3f4c'; c.lineWidth = 6; c.stroke();
  const gr = c.createLinearGradient(0, -260, 0, 260); gr.addColorStop(0, st.dead ? '#20242c' : '#1d3a5f'); gr.addColorStop(1, st.dead ? '#0c0e12' : '#0d1726'); c.fillStyle = gr; c.beginPath(); c.roundRect(-134, -272, 268, 544, 28); c.fill();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
  // status bar
  c.font = '700 20px Inter'; c.textAlign = 'left'; c.fillText(st.time || '21:47', -112, -246); c.textAlign = 'right';
  if (st.dead) { c.fillStyle = '#ff6b6b'; c.fillText('No Service', 112, -246); } else { for (let i = 0; i < 4; i++) { c.fillStyle = '#fff'; c.fillRect(70 + i * 10, -240 - i * 5, 6, 8 + i * 5); } }
  c.textAlign = 'center'; c.fillStyle = '#fff';
  c.beginPath(); c.arc(0, -120, 62, 0, 7); c.fillStyle = '#e9a0b4'; c.fill(); c.font = '900 56px Inter'; c.fillStyle = '#fff'; c.fillText('M', 0, -116);
  c.font = '800 44px Inter'; c.fillText('Mum ♥', 0, -20);
  c.font = '600 24px Inter'; c.fillStyle = st.dead ? '#ff8a8a' : '#b9cbe0';
  c.fillText(st.line || '', 0, 26);
  if (st.ring) { for (let k = 0; k < 3; k++) { const p = (t * 0.9 + k / 3) % 1; c.strokeStyle = `rgba(160,210,255,${0.6 * (1 - p)})`; c.lineWidth = 4; c.beginPath(); c.arc(0, -120, 62 + p * 70, 0, 7); c.stroke(); } }
  if (st.wave) { c.fillStyle = '#8fd0ff'; for (let i = -8; i <= 8; i++) { const h = 8 + Math.abs(Math.sin(t * 9 + i * 0.9) * Math.sin(t * 3.1 + i)) * 46 * st.wave; c.fillRect(i * 13 - 4, 110 - h / 2, 8, h); } }
  if (st.count) { c.font = '900 40px Inter'; c.fillStyle = '#ffd34d'; c.fillText(st.count, 0, 196); }
  if (st.dead) { c.strokeStyle = '#ff6b6b'; c.lineWidth = 8; c.beginPath(); c.moveTo(-40, 90); c.lineTo(40, 170); c.moveTo(40, 90); c.lineTo(-40, 170); c.stroke(); }
  c.restore();
}
// ---------- Bo / Queue layer ----------
function wordActive(t) { for (const id in EP.WD) { const L = EP.WD[id]; if (!L.length || t < L[0].a - 0.05 || t > L[L.length - 1].b + 0.05) continue; for (const w of L) if (t >= w.a && t <= w.b) return 1; return 0; } return 0; }
function boSVG(s, t, b) {
  const P = PP(b), d = t - s.a; let g = '';
  const one = (spec, isCat) => {
    const o = kf(spec, d); if (o.hide) return '';
    const ox = (o['px~'] ? o['px~'][0] * Math.sin(2 * PI * o['px~'][1] * t) : 0), oy = (o['py~'] ? -Math.abs(o['py~'][0] * Math.sin(PI * o['py~'][1] * t)) : 0);
    delete o['px~']; delete o['py~'];
    const [x, y] = P((o.px ?? 0.5) + ox, (o.py ?? 0.9) + oy), hp = (o.h ?? 0.5) * b.dh;
    if (isCat) { for (const k of Object.keys(o)) if (k.endsWith('~')) { const [amp, f, ph] = o[k]; const bk = k.slice(0, -1); o[bk] = (o[bk] || 0) + amp * Math.sin(2 * PI * f * t + (ph || 0)); } const sc = hp / 200; const st = Object.assign({}, o, { x, y, s: sc, t, walk: (o.wk || 0) * t * 2 * PI }); let sh = `<ellipse cx="${n(x)}" cy="${n(y + 3)}" rx="${n(80 * sc)}" ry="${n(14 * sc)}" fill="#000" opacity=".4" filter="url(#soft)"/>`; return sh + `<g filter="url(#lit)">${QUEUE(st)}</g>`; }
    const q = Object.assign({ hd: 1 }, o, { tt: t });
    for (const k of Object.keys(o)) if (k.endsWith('~')) { const [amp, f, ph] = o[k]; const bk = k.slice(0, -1); q[bk] = (q[bk] ?? ({ sqy: 1, open: 1 })[bk] ?? 0) + amp * Math.sin(2 * PI * f * t + (ph || 0)); }
    if (o.wk) { q.walk = t * o.wk * 2 * PI; q.bob = -Math.abs(Math.sin(q.walk)) * 10 * hp / 480; }
    if (o.talk) q.mouth = wordActive(t) ? 0.25 + 0.35 * Math.abs(Math.sin(t * 17)) : (o.mouth || 0);
    if (o.shiver) { q.tilt = (q.tilt || 0) + Math.sin(t * 31) * o.shiver * 1.5; }
    if (o.blink !== 0 && (q.open ?? 1) > 0.5 && ((t + (o.bph || 0)) % 3.3) < 0.12) q.open = 0.06;
    const sc = hp / 480; let sh = o.shadow === 0 ? '' : `<ellipse cx="${n(x)}" cy="${n(y + 4 * sc)}" rx="${n(110 * sc)}" ry="${n(18 * sc)}" fill="#000" opacity="${o.shA ?? 0.45}" filter="url(#soft)"/>`;
    return sh + `<g filter="url(#lit)" opacity="${o.op ?? 1}">${BO(Object.assign(q, { x, y, s: sc }))}</g>`;
  };
  if (s.svgB) g += s.svgB(t, b, P, d);
  const catS = s.cat ? one(s.cat, 1) : '', boS = s.bo ? one(s.bo, 0) : '';
  g += s.catFront ? boS + catS : catS + boS;
  if (s.svgF) g += s.svgF(t, b, P, d);
  return g;
}
function defs(L) {
  const m = L.m;
  return `<defs><radialGradient id="hg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#4a4685"/><stop offset=".6" stop-color="#2d2a55"/><stop offset="1" stop-color="#211f42"/></radialGradient>
<radialGradient id="pg" cx=".5" cy=".75" r=".7"><stop offset="0" stop-color="#cfe8ff" stop-opacity=".9"/><stop offset="1" stop-color="#cfe8ff" stop-opacity="0"/></radialGradient>
<filter id="lit" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix in="SourceGraphic" type="matrix" values="${m[0]} 0 0 0 ${L.add[0]} 0 ${m[1]} 0 0 ${L.add[1]} 0 0 ${m[2]} 0 ${L.add[2]} 0 0 0 1 0" result="g"/>
<feOffset in="SourceAlpha" dx="${L.rx}" dy="${L.ry}" result="o"/><feComposite in="SourceAlpha" in2="o" operator="out" result="e"/><feGaussianBlur in="e" stdDeviation="1.6" result="eb"/>
<feFlood flood-color="${L.rim}" flood-opacity="${L.ra}"/><feComposite in2="eb" operator="in" result="rim"/><feMerge><feMergeNode in="g"/><feMergeNode in="rim"/></feMerge></filter>
<filter id="soft"><feGaussianBlur stdDeviation="9"/></filter><filter id="blur4"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
}
// ---------- captions / labels / cards ----------
function caption(c, t) {
  const cap = TL.caps.find((q) => t >= q.a && t < q.b); if (!cap) return;
  const ws = cap.words, nW = ws.length, size = VERT ? (cap.text.length > 26 ? 72 : cap.text.length > 16 ? 82 : 94) : cap.text.length > 26 ? 66 : cap.text.length > 16 ? 76 : 88;
  c.save(); c.font = `900 ${size}px Inter`; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const gap = size * 0.36, lines = [[]];
  for (const w of ws) { const L = lines[lines.length - 1]; const wd = [...L, w].reduce((q, x) => q + c.measureText(x.w).width, 0) + L.length * gap; if (wd > (VERT ? 900 : 1500) && L.length) lines.push([w]); else L.push(w); }
  const y0 = (VERT ? 1580 : cap.y || 960) - (lines.length - 1) * size * 0.55;
  lines.forEach((L, li) => { const lw = L.reduce((q, w) => q + c.measureText(w.w).width, 0) + (L.length - 1) * gap; let x = W / 2 - lw / 2; const y = y0 + li * size * 1.1;
    for (const w of L) { const ww = c.measureText(w.w).width; if (t >= w.a - 0.04) { const age = t - w.a, k = 1 + 0.16 * Math.max(0, 1 - age / 0.12);
        c.save(); c.translate(x + ww / 2, y); c.scale(k, k); c.lineWidth = size * 0.22; c.strokeStyle = 'rgba(0,0,0,.92)'; c.textAlign = 'center'; c.strokeText(w.w, 0, 0); c.fillStyle = w.hl ? '#ffd34d' : cap.col || '#ffffff'; c.fillText(w.w, 0, 0); c.restore(); }
      x += ww + gap; } });
  c.restore();
}
function dayLabel(c, t) {
  let cur = null; for (const L of TL.labels) if (t >= L.t) cur = L; if (!cur || t > TT.end) return;
  const age = t - cur.t, mv = es(age, 1.9, 2.4), pop = 1 + 0.35 * Math.max(0, 1 - age / 0.25);
  const x = lerp(W / 2, VERT ? 140 : 150, mv), y = VERT ? lerp(330, 240, mv) : lerp(150, 70, mv), size = lerp(92, 40, mv) * (mv < 1 ? pop : 1);
  pill(c, x, y, cur.text, size, 'rgba(10,12,20,.78)', '#ffd34d', '#ffd34d');
}
function titleCard(c, t) {
  if (t > TT.title + 0.5) return; const a = 1 - seg(t, TT.title, TT.title + 0.5), u = es(t, 0.1, 0.6);
  c.fillStyle = `rgba(0,0,0,${0.45 * a})`; c.fillRect(0, 0, W, H);
  const Y = VERT ? [640, 780, 920] : [380, 500, 630], S2 = VERT ? 112 : 132;
  bigText(c, W / 2, Y[0], 'WHAT IF YOU WERE', 70, '#ffffff', a * u, 0.9 + 0.1 * u);
  bigText(c, W / 2, Y[1], 'THE LAST PERSON', S2, '#ffd34d', a * es(t, 0.35, 0.8), 0.9 + 0.1 * es(t, 0.35, 0.8));
  bigText(c, W / 2, Y[2], 'ON EARTH?', S2, '#ffd34d', a * es(t, 0.6, 1.05), 0.9 + 0.1 * es(t, 0.6, 1.05));
}
function endCard(c, t, t0 = TT.end) { const u = seg(t, t0, t0 + 0.5); c.fillStyle = `rgba(5,8,12,${0.9 * u})`; c.fillRect(0, 0, W, H); const k = 1 + 0.04 * Math.sin(t * 4); if (VERT) { bigText(c, W / 2, H / 2 - 90, 'FOLLOW', 170, '#ffd34d', u, k); bigText(c, W / 2, H / 2 + 90, 'FOR MORE', 170, '#ffd34d', u, k); } else bigText(c, W / 2, H / 2 - 20, 'FOLLOW FOR MORE', 150, '#ffd34d', u, k); }
const shotAt = (t) => TL.shots.find((s) => t >= s.a && t < s.b) || TL.shots[TL.shots.length - 1];
function draw(t) {
  const s = shotAt(t);
  bg.globalAlpha = 1; bg.filter = 'none'; bg.fillStyle = '#000'; bg.fillRect(0, 0, W, H); fg.clearRect(0, 0, W, H); let svg = '';
  if (!s.card) {
    const b = plateBox(s, t), L = Object.assign({}, LOOK[s.img] || LOOK.def, s.look || {});
    bg.filter = (typeof s.grade === 'function' ? s.grade(t) : s.grade) || GRADE[s.img] || 'saturate(0.95) contrast(1.05)';
    bg.drawImage(IM[s.img], b.x, b.y, b.dw, b.dh); bg.filter = 'none';
    if (s.fxB) s.fxB(bg, t, b, PP(b), t - s.a);
    svg = defs(L) + boSVG(s, t, b);
    if (s.fxF) s.fxF(fg, t, b, PP(b), t - s.a);
  } else { bg.fillStyle = '#05070b'; bg.fillRect(0, 0, W, H); if (s.fxF) s.fxF(fg, t, null, null, t - s.a); }
  SV.innerHTML = svg;
  vignette(fg, s.vig ?? 0.5); grain(fg, t);
  if (s.fin && t - s.a < s.fin) { fg.fillStyle = `rgba(0,0,0,${1 - (t - s.a) / s.fin})`; fg.fillRect(0, 0, W, H); }
  if (s.fout && s.b - t < s.fout) { fg.fillStyle = `rgba(0,0,0,${1 - (s.b - t) / s.fout})`; fg.fillRect(0, 0, W, H); }
  if (s.ui) { fg.save(); if (VERT) { fg.translate(0, 300); fg.scale(W / 1920, W / 1920); } s.ui(fg, t, t - s.a); fg.restore(); }
  if (!SHORT || SHORT.a < 1) titleCard(fg, t);
  dayLabel(fg, t);
  const endT = SHORT ? SHORT.b : TT.end;
  if (SHORT) {
    const r = t - SHORT.a;
    if (t < endT) pill(fg, W / 2, 110, 'LAST PERSON ON EARTH · PART ' + SHORT.part, 34, 'rgba(10,12,20,.75)', '#ffffff', 'rgba(255,255,255,.5)');
    if (SHORT.hook && r < 2.8 && SHORT.a >= 1) { const a = Math.min(1, r / 0.15) * (1 - seg(r, 2.4, 2.8)); const words = SHORT.hook.split(' '); const lines = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).trim().length > 14 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } lines.push(cur);
      fg.fillStyle = `rgba(0,0,0,${0.35 * a})`; fg.fillRect(0, 0, W, H); lines.forEach((L, i) => bigText(fg, W / 2, 620 + (i - (lines.length - 1) / 2) * 140, L, 120, i === lines.length - 1 ? '#ffd34d' : '#ffffff', a, 1 + 0.12 * Math.max(0, 1 - r / 0.2))); }
  }
  if (t > endT) endCard(fg, t, endT); else caption(fg, t);
  if (!SHORT && t > TL.dur - 0.6) { fg.fillStyle = `rgba(0,0,0,${seg(t, TL.dur - 0.6, TL.dur)})`; fg.fillRect(0, 0, W, H); }
}
window.renderAt = SHORT ? (t) => draw(SHORT.a + t) : draw;
window.DATA = { fps: 30, total: SHORT ? +(SHORT.b - SHORT.a + 1.8).toFixed(2) : TL.dur };
window.ready = (async () => { for (const k of new Set(TL.shots.filter((s) => s.img).map((s) => s.img))) { const im = new Image(); im.src = 'work/plates/' + k + '.jpg'; await im.decode(); IM[k] = im; } await document.fonts.load('900 80px Inter'); await document.fonts.load('600 24px Inter'); })();
