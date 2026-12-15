// Shared vertical-Short engine (Part 1 approach): graded plate (bg canvas) -> Bo SVG -> front FX + UI (fg canvas).
// A part provides: LOOK, ACT, FXB (behind Bo), FXF (in front), TICKS, gaugeLevel(t), gaugeLabel, endCard lines, rainAlpha(t).
const W = 1080, H = 1920, PI = Math.PI;
const bg = document.getElementById('bg').getContext('2d'), fg = document.getElementById('fg').getContext('2d'), SV = document.getElementById('bo');
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, ease = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
const seg = (t, a, b) => cl((t - a) / (b - a)), es = (t, a, b) => ease(seg(t, a, b)), n = (v) => (+v).toFixed(1);
const blink = (t, ph) => ((t + ph) % 3.1) < 0.12 ? 0.08 : 1;
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const KF = (k, u) => { if (u <= k[0][0]) return k[0].slice(1); for (let i = 0; i < k.length - 1; i++) if (u <= k[i + 1][0]) { const v = ease((u - k[i][0]) / (k[i + 1][0] - k[i][0])); return k[i].slice(1).map((x, j) => lerp(x, k[i + 1][j + 1], v)); } return k[k.length - 1].slice(1); };
const TL = window.TL, TT = TL.T, V = window.EP.V;
const R1 = rng(7), DROPS = []; for (let i = 0; i < 2600; i++) DROPS.push({ x: R1(), y: R1(), z: R1(), o: R1() });
const RP = rng(19), RIP = []; for (let i = 0; i < 80; i++) RIP.push({ x: RP(), y: RP(), ph: RP() });
const PT = rng(31), PART = []; for (let i = 0; i < 160; i++) PART.push({ x: PT(), y: PT(), z: PT(), ph: PT() });
const IM = {};
function rain(c, t, n0, n1, ang, len, alpha, spd, wid) { const a0 = window.rainAlpha ? rainAlpha(t) : 0; if (a0 <= 0) return; c.save(); c.lineCap = 'round';
  for (let i = n0; i < n1; i++) { const d = DROPS[i], sp = (1.6 + d.z * 2.4) * spd; const yy = ((d.y + t * sp * 0.4 + d.o) % 1) * (H + 400) - 200, xx = ((d.x + t * 0.04 * ang) % 1) * (W + 400) - 200 + yy * ang * 0.25, l = len * (0.5 + d.z);
    c.strokeStyle = `rgba(215,228,245,${a0 * alpha * (0.3 + d.z * 0.7)})`; c.lineWidth = wid * (0.6 + d.z); c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx - ang * l * 0.35, yy - l); c.stroke(); } c.restore(); }
function glow(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); }
function grain(c, t, a = 0.06) { const r = rng((t * 30) | 0); c.save(); c.globalAlpha = a; for (let i = 0; i < 1400; i++) { c.fillStyle = r() < 0.5 ? '#fff' : '#000'; c.fillRect(r() * W, r() * H, 2, 2); } c.restore(); }
function vignette(c, k = 0.55) { const g = c.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function fogLayer(c, t, a, col = '220,222,226') { if (a <= 0) return; for (let k = 0; k < 4; k++) { const x = ((t * (14 + k * 9) + k * 420) % (W + 1000)) - 500, y = H * (0.25 + k * 0.18); const g = c.createRadialGradient(x, y, 0, x, y, 700); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H); } c.fillStyle = `rgba(${col},${a * 0.55})`; c.fillRect(0, 0, W, H); }
const shotAt = (t) => TL.shots.find((s) => t >= s.a && t < s.b) || TL.shots[TL.shots.length - 1];
function plateBox(s, t) {
  const im = IM[s.img], u = (t - s.a) / (s.b - s.a);
  let [cx, cy, z] = KF([[0, ...s.cam[0]], [1, ...s.cam[1]]], u);
  for (const k of TL.push || []) { const d = t - k; if (d > 0 && d < 1.4 && k >= s.a && k < s.b) z *= 1 + 0.05 * Math.sin(Math.min(1, d / 0.35) * PI / 2); }
  const sc = Math.max(W / im.width, H / im.height) * z, dw = im.width * sc, dh = im.height * sc;
  let x = W / 2 - cx * dw, y = H / 2 - cy * dh; x = Math.min(0, Math.max(W - dw, x)); y = Math.min(0, Math.max(H - dh, y));
  return { x, y, dw, dh };
}
function pin(s, t, X, Y) { const b0 = plateBox(s, s.a), b = plateBox(s, t), px = (X - b0.x) / b0.dw, py = (Y - b0.y) / b0.dh; return [b.x + px * b.dw, b.y + py * b.dh, b.dh / b0.dh]; }
function defs(L, dim = 1) {
  const m = L.m.map((v) => v * dim);
  return `<defs><radialGradient id="hg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#4a4685"/><stop offset=".6" stop-color="#2d2a55"/><stop offset="1" stop-color="#211f42"/></radialGradient>
<filter id="lit" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix in="SourceGraphic" type="matrix" values="${m[0]} 0 0 0 ${L.add[0]} 0 ${m[1]} 0 0 ${L.add[1]} 0 0 ${m[2]} 0 ${L.add[2]} 0 0 0 1 0" result="g"/>
<feOffset in="SourceAlpha" dx="${L.rx}" dy="${L.ry}" result="o"/><feComposite in="SourceAlpha" in2="o" operator="out" result="e"/><feGaussianBlur in="e" stdDeviation="1.6" result="eb"/>
<feFlood flood-color="${L.rim}" flood-opacity="${L.ra * Math.min(1, dim * 1.4)}"/><feComposite in2="eb" operator="in" result="rim"/><feMerge><feMergeNode in="g"/><feMergeNode in="rim"/></feMerge></filter>
<filter id="refl" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.09" numOctaves="1" seed="3" result="nz"/><feDisplacementMap in="SourceGraphic" in2="nz" scale="22"/><feGaussianBlur stdDeviation="2.5"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="9"/></filter></defs>`;
}
let _bid = 0;
function bo(o, X, Y, Hp, opt = {}) {
  const s = Hp / 480, str = BO(Object.assign({}, o, { x: X, y: Y, s })), id = 'c' + (_bid++);
  let g = '';
  if (opt.shadow !== 0) g += `<ellipse cx="${n(X)}" cy="${n(Y + 4 * s)}" rx="${n(105 * s)}" ry="${n(18 * s)}" fill="#000" opacity="${opt.shadowA ?? 0.5}" filter="url(#soft)"/>`;
  if (opt.refl) g += `<defs><clipPath id="r${id}"><rect x="0" y="${n(Y)}" width="${W}" height="${H}"/></clipPath></defs><g opacity="${opt.refl}" filter="url(#refl)" clip-path="url(#r${id})"><g transform="translate(0,${n(2 * Y)}) scale(1,-1)" filter="url(#lit)">${str}</g></g>`;
  g += `<g filter="url(#lit)" opacity="${opt.op ?? 1}">${str}</g>`;
  return g;
}
const PROP = {
  parapet: (X, Y, w, col = '#3a3f4a') => `<g filter="url(#lit)"><path d="M ${n(X - w)} ${n(Y - 10)} L ${n(X + w)} ${n(Y - 26)} L ${n(X + w)} ${n(H + 50)} L ${n(X - w)} ${n(H + 50)} Z" fill="${col}" stroke="#1b1936" stroke-width="5"/><path d="M ${n(X - w)} ${n(Y - 10)} L ${n(X + w)} ${n(Y - 26)}" stroke="#c9d3de" stroke-width="5" opacity=".5"/></g>`,
  raft: (X, Y, w) => { let g = `<g filter="url(#lit)">`; for (let i = -3; i <= 3; i++) g += `<rect x="${n(X + i * w / 3.5 - w / 7.5)}" y="${n(Y - 8)}" width="${n(w / 3.8)}" height="${n(w * 0.16)}" rx="6" fill="#7a5638" stroke="#1b1936" stroke-width="4"/>`; return g + `</g>`; },
};
function ripplesAt(c, t, y, x0, x1, a = 0.3) { for (const r of RIP) { const p = (t * 0.9 + r.ph) % 1, xx = lerp(x0, x1, r.x), yy = y + r.y * (H - y), rad = 6 + p * (20 + r.y * 50); c.strokeStyle = `rgba(230,238,250,${a * (1 - p)})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(xx, yy, rad, rad * 0.3, 0, 0, 7); c.stroke(); } }
// ---------- UI ----------
function counter(c, t) {
  let lab = TL.counter[0].label, pop = 0;
  for (const j of TL.counter) if (t >= j.t) { lab = j.label; const d = t - j.t; if (j.t > 0 && d < 0.55) { const seq = TICKS[j.label] || [j.label], i = Math.min(seq.length - 1, Math.floor(d / 0.55 * seq.length)); lab = seq[i]; } pop = Math.max(0, 1 - (t - j.t) / 0.5); }
  if (!lab) return;
  c.save(); c.translate(W / 2 - 60, 190); c.scale(1 + pop * 0.25, 1 + pop * 0.25); const fs = lab.length > 10 ? 52 : 64; c.font = `900 ${fs}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(lab).width + 80; c.fillStyle = 'rgba(8,14,24,.72)'; c.beginPath(); c.roundRect(-w / 2, -50, w, 100, 50); c.fill(); c.strokeStyle = '#ffd34d'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#ffd34d'; c.fillText(lab, 0, 4); c.restore();
}
function gauge(c, t) {
  const lvl = cl(gaugeLevel(t)), x = 46, y0 = 560, y1 = 1440;
  c.save(); c.fillStyle = 'rgba(8,14,24,.55)'; c.beginPath(); c.roundRect(x - 13, y0 - 13, 26, y1 - y0 + 26, 13); c.fill();
  const yl = lerp(y1, y0, lvl); const g = c.createLinearGradient(0, yl, 0, y1); g.addColorStop(0, GAUGE_COL[0]); g.addColorStop(1, GAUGE_COL[1]); c.fillStyle = g; c.beginPath(); c.roundRect(x - 7, yl, 14, Math.max(0, y1 - yl), 7); c.fill();
  c.fillStyle = '#e8f4ff'; c.beginPath(); c.arc(x, yl, 9 + Math.sin(t * 6) * 1.5, 0, 7); c.fill();
  c.font = '800 22px Inter'; c.textAlign = 'center'; c.fillStyle = '#9fd3ff'; c.fillText(GAUGE_LABEL, x + 6, y1 + 46); c.restore();
}
function caption(c, t) {
  const s0 = shotAt(t), cap = TL.caps.find((q, i) => (i === 0 ? t >= 0 : t >= q.a) && t < q.b); if (!cap) return;
  const words = cap.text.split(' '), nW = words.length, span = Math.max(0.2, Math.min(cap.b - cap.a, 1.2) * 0.6);
  const shown = Math.max(1, Math.min(nW, 1 + Math.floor(((t - cap.a) / span) * nW)));
  const size = cap.text.length > 14 ? 92 : 108;
  const capY = s0.capY || (s0.close || s0.medium ? 1400 : 800);
  c.save(); c.font = `900 ${size}px Inter`; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const gap = size * 0.42, lines = [[]]; for (const w of words) { const L = lines[lines.length - 1]; const wd = [...L, w].reduce((q, x) => q + c.measureText(x).width, 0) + L.length * gap; if (wd > 860 && L.length) lines.push([w]); else L.push(w); }
  let wi = 0; const cx = 470, cy0 = capY - (lines.length - 1) * size * 0.55;
  lines.forEach((L, li) => { const lw = L.reduce((q, w) => q + c.measureText(w).width, 0) + (L.length - 1) * gap; let x = cx - lw / 2; const y = cy0 + li * size * 1.1;
    for (const w of L) { const ww = c.measureText(w).width + gap; if (wi < shown) { const age = t - (cap.a + (wi / nW) * span), k = 1 + 0.14 * Math.max(0, 1 - age / 0.12);
        c.save(); c.translate(x + c.measureText(w).width / 2, y); c.scale(k, k); c.lineWidth = size * 0.2; c.strokeStyle = 'rgba(0,0,0,.92)'; c.textAlign = 'center'; c.strokeText(w, 0, 0); c.fillStyle = cap.hl && w === cap.hl ? '#ffd34d' : '#ffffff'; c.fillText(w, 0, 0); c.restore(); }
      x += ww; wi++; } });
  c.restore();
}
function endCard(c, t) { const u = seg(t, TT.end, TT.end + 0.4); c.fillStyle = `rgba(5,8,12,${0.88 * u})`; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = u; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const k = 1 + 0.06 * Math.sin(t * 4); c.translate(470, 760); c.scale(k, k);
  c.font = `900 ${END_SIZE}px Inter`; c.lineWidth = 26; c.strokeStyle = '#000'; c.strokeText(END_TEXT, 0, 0); c.fillStyle = '#ffd34d'; c.fillText(END_TEXT, 0, 0);
  if (END_BTN) { c.font = '900 84px Inter'; c.beginPath(); c.roundRect(-250, 150, 500, 130, 65); c.fillStyle = '#e53935'; c.fill(); c.fillStyle = '#fff'; c.fillText(END_BTN, 0, 218); }
  c.restore(); }
function draw(t) {
  const s = shotAt(t);
  bg.globalAlpha = 1; bg.filter = 'none'; bg.fillStyle = '#000'; bg.fillRect(0, 0, W, H); fg.clearRect(0, 0, W, H); let svg = '';
  if (!s.card) {
    const b = plateBox(s, t), L = LOOK[s.img] || LOOK.def;
    const gr = (window.GRADE && GRADE(s, t)) || { f: 'saturate(0.9) contrast(1.05)', tint: null };
    if (window.SHIMMER && SHIMMER(s, t) > 0) { const a = SHIMMER(s, t); for (let yy = 0; yy < H; yy += 12) { const dx = Math.sin(yy * 0.045 + t * 7) * 5 * a; bg.filter = gr.f; bg.drawImage(IM[s.img], (0 - b.x) / b.dw * IM[s.img].width, ((yy - b.y) / b.dh) * IM[s.img].height, W / b.dw * IM[s.img].width, 12 / b.dh * IM[s.img].height, dx, yy, W, 12); } }
    else { bg.filter = gr.f; bg.drawImage(IM[s.img], b.x, b.y, b.dw, b.dh); }
    bg.filter = 'none';
    if (gr.tint) { bg.fillStyle = gr.tint; bg.fillRect(0, 0, W, H); }
    s._b = b;
    if (FXB[s.act]) FXB[s.act](t, s, b);
    rain(bg, t, 0, 1300, 0.18, 70, 0.4, 0.75, 1.1);
    let dim = (window.DIM && DIM(s, t)) || 1;
    if (ACT[s.act]) svg = defs(L, dim) + ACT[s.act](t, s, b);
    if (FXF[s.act]) FXF[s.act](t, s, b);
    rain(fg, t, 1300, 1680, 0.22, 150, 0.55, 1.5, 2.6);
  } else { bg.fillStyle = '#05080c'; bg.fillRect(0, 0, W, H); }
  SV.innerHTML = svg;
  vignette(fg); grain(fg, t);
  for (const j of TL.counter) { const d = t - j.t; if (j.t > 0 && d > -0.05 && d < 0.25) { fg.fillStyle = `rgba(255,255,255,${0.7 * (1 - Math.abs(d - 0.05) / 0.2)})`; fg.fillRect(0, 0, W, H); } }
  if (window.OVER) OVER(fg, t, s);
  if (t > TT.end) endCard(fg, t);
  if (t < TT.end) { if (window.gaugeLevel) gauge(fg, t); counter(fg, t); }
  caption(fg, t);
  if (t > TL.dur - 0.5) { fg.fillStyle = `rgba(0,0,0,${seg(t, TL.dur - 0.5, TL.dur)})`; fg.fillRect(0, 0, W, H); }
}
window.renderAt = draw;
window.DATA = { fps: 30, total: TL.dur };
window.ready = (async () => { for (const k of PLATES) { const im = new Image(); im.src = 'work/plates/' + k + '.jpg'; await im.decode(); IM[k] = im; } await document.fonts.load('900 80px Inter'); await document.fonts.load('800 22px Inter'); })();
