// Study Tricks ep01 — flat explainer, 1080x1920. One icon per beat, word-by-word headline, karaoke pill.
const D = window.EP, V = D.V, W = window.WORDS || {}, PI = Math.PI;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
const seg = (t, a, b) => cl((t - a) / (b - a));
const es = (t, a, b) => ease(seg(t, a, b));
const n = (v) => (+v).toFixed(1);
const s_ = (id) => V[id].s, e_ = (id) => V[id].e, at = (id, f) => V[id].s + f * (V[id].e - V[id].s);
const OUT = '#1f1a17', OR = '#F07A1A', RED = '#e2343f', GRN = '#2fb36b', CREAM = '#F3EBDD', SKIN = '#f6cfa6', HAIR = '#2a211c';
const SW = 8;
// pop-in scale with overshoot
const pop = (t, a, d = 0.3) => { const u = seg(t, a, a + d); if (u <= 0) return 0; return u >= 1 ? 1 : 1 + Math.sin(u * PI) * 0.22 * (1 - u) + (ease(u) - 1); };
const G = (x, y, k, inner, r = 0) => k <= 0 ? '' : `<g transform="translate(${n(x)},${n(y)}) rotate(${r}) scale(${n(k)})">${inner}</g>`;
function T(x, y, txt, size, col, o = {}) { return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${col}" text-anchor="${o.anchor || 'middle'}" font-weight="${o.w || 800}"${o.op != null ? ` opacity="${n(o.op)}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${txt}</text>`; }

// real text widths, measured once per (text, size, weight) in an off-screen SVG
const _MW = {}; let _mt = null;
function MW(txt, size, w = 800) {
  const key = txt + '|' + size + '|' + w; if (_MW[key] != null) return _MW[key];
  if (!_mt) { const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('style', 'position:absolute;left:-9999px;top:0'); _mt = document.createElementNS('http://www.w3.org/2000/svg', 'text'); sv.appendChild(_mt); document.body.appendChild(sv); }
  _mt.setAttribute('font-size', size); _mt.setAttribute('font-weight', w); _mt.setAttribute('style', "font-family:'Inter Display','Inter',sans-serif"); _mt.textContent = txt;
  return (_MW[key] = _mt.getComputedTextLength());
}
// ---------- icons (flat, thick outlines) ----------
function STUDENT(x, y, s, t, o = {}) {
  const m = o.mood || 'calm', bob = o.bob ? Math.sin(t * 6) * 6 : 0;
  let g = `<g transform="translate(${n(x)},${n(y + bob)}) scale(${s})">`;
  // shirt (shoulders) — cut off at the desk line like the reference
  g += `<path d="M -170 160 Q -170 30 -60 10 L 60 10 Q 170 30 170 160 Z" fill="${OR}" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  g += `<path d="M -40 12 Q 0 50 40 12" fill="none" stroke="${OUT}" stroke-width="6"/>`;
  if (o.book) g += `<g transform="translate(70,70) rotate(-12)"><rect x="-60" y="-80" width="120" height="150" rx="10" fill="#3b6fd8" stroke="${OUT}" stroke-width="${SW}"/><rect x="-46" y="-80" width="14" height="150" fill="#2a54ad"/></g>`;
  // head
  const tilt = m === 'sleep' ? 14 : m === 'stress' ? -4 : 0;
  g += `<g transform="rotate(${tilt},0,-90)">`;
  g += `<rect x="-26" y="-20" width="52" height="40" fill="${SKIN}" stroke="${OUT}" stroke-width="${SW}"/>`;
  g += `<circle cx="0" cy="-110" r="112" fill="${SKIN}" stroke="${OUT}" stroke-width="${SW}"/>`;
  g += `<path d="M -112 -110 Q -118 -236 0 -232 Q 118 -236 112 -110 Q 96 -170 40 -176 Q 10 -150 -30 -170 Q -90 -170 -112 -110 Z" fill="${HAIR}" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  for (const i of [-1, 1]) g += `<ellipse cx="${i * 112}" cy="-100" rx="16" ry="24" fill="${SKIN}" stroke="${OUT}" stroke-width="6"/>`;
  // face
  const ey = -100, lk = o.look || [0, 0];
  for (const i of [-1, 1]) {
    const ex = i * 42 + lk[0] * 8;
    if (m === 'sleep' || m === 'tired') g += `<path d="M ${ex - 20} ${ey} q 20 ${m === 'sleep' ? 12 : -2} 40 0" stroke="${OUT}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    else if (m === 'shock') g += `<circle cx="${ex}" cy="${ey}" r="17" fill="#fff" stroke="${OUT}" stroke-width="6"/><circle cx="${ex}" cy="${ey}" r="7" fill="${OUT}"/>`;
    else if (m === 'happy') g += `<path d="M ${ex - 18} ${ey + 6} q 18 -22 36 0" stroke="${OUT}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    else g += `<ellipse cx="${ex}" cy="${ey + lk[1] * 6}" rx="10" ry="${(Math.floor(t * 0.7 + x) % 4 === 0 && (t * 0.7 + x) % 1 < 0.08) ? 2 : 13}" fill="${OUT}"/>`;
    if (m === 'stress' || m === 'sad' || m === 'tired') g += `<path d="M ${ex - 22} ${ey - 30 - (i < 0 ? 0 : 0)} L ${ex + 20} ${ey - 40 + (i < 0 ? 12 : -2) * 0}" stroke="${OUT}" stroke-width="7" stroke-linecap="round" transform="rotate(${i * -14},${ex},${ey - 34})"/>`;
    g += `<ellipse cx="${i * 66}" cy="-62" rx="18" ry="10" fill="#f29a8a" opacity=".6"/>`;
  }
  const my = -48;
  if (m === 'happy' || m === 'calm') g += `<path d="M -34 ${my - 6} Q 0 ${my + (m === 'happy' ? 34 : 22)} 34 ${my - 6}" stroke="${OUT}" stroke-width="8" fill="${m === 'happy' ? '#fff' : 'none'}" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if (m === 'talk') { const k = Math.abs(Math.sin(t * 14)); g += `<ellipse cx="0" cy="${my + 4}" rx="${n(20 - k * 4)}" ry="${n(6 + k * 16)}" fill="#8a2c33" stroke="${OUT}" stroke-width="6"/>`; }
  else if (m === 'shock') g += `<ellipse cx="0" cy="${my + 6}" rx="16" ry="20" fill="#8a2c33" stroke="${OUT}" stroke-width="6"/>`;
  else if (m === 'sleep') g += `<ellipse cx="0" cy="${my + 6}" rx="10" ry="7" fill="#8a2c33"/>`;
  else g += `<path d="M -28 ${my + 12} Q 0 ${my - 10} 28 ${my + 12}" stroke="${OUT}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
  if (o.sweat) g += `<path d="M 100 -190 q 16 26 0 38 q -16 -12 0 -38 Z" fill="#7cc7ff" stroke="${OUT}" stroke-width="5"/>`;
  g += `</g>`;
  if (o.hands) for (const i of [-1, 1]) g += `<circle cx="${i * 128}" cy="-150" r="42" fill="${SKIN}" stroke="${OUT}" stroke-width="${SW}"/>`;
  return g + `</g>`;
}
const DESK = (y, x0 = 110, x1 = 970) => `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="30" rx="15" fill="#d99a5b" stroke="${OUT}" stroke-width="${SW}"/>`;
function CLOCK(x, y, s, t, o = {}) {
  const sp = o.spin ? t * 6 : (o.h || 2), a = sp * PI / 6, m = sp * 2 * PI;
  let g = `<circle r="110" fill="#fff" stroke="${OUT}" stroke-width="${SW + 2}"/>`;
  for (let i = 0; i < 12; i++) g += `<line x1="0" y1="-92" x2="0" y2="-78" stroke="${OUT}" stroke-width="6" transform="rotate(${i * 30})"/>`;
  g += `<line x1="0" y1="0" x2="${n(Math.sin(a) * 52)}" y2="${n(-Math.cos(a) * 52)}" stroke="${OUT}" stroke-width="10" stroke-linecap="round"/><line x1="0" y1="0" x2="${n(Math.sin(m) * 80)}" y2="${n(-Math.cos(m) * 80)}" stroke="${OR}" stroke-width="7" stroke-linecap="round"/><circle r="9" fill="${OUT}"/>`;
  if (o.label) g += `<rect x="-120" y="128" width="240" height="64" rx="32" fill="#fff" stroke="${OUT}" stroke-width="6"/>` + T(0, 172, o.label, 36, OUT);
  return G(x, y, s, g);
}
function PAPER(x, y, s, o = {}) {
  let g = `<path d="M -150 -190 L 100 -190 L 150 -140 L 150 190 L -150 190 Z" fill="#fff" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M 100 -190 L 100 -140 L 150 -140" fill="none" stroke="${OUT}" stroke-width="6"/>`;
  for (let k = 0; k < 4; k++) g += `<rect x="-100" y="${20 + k * 40}" width="${180 - k * 30}" height="10" rx="5" fill="#d8d2c6"/>`;
  if (o.mark) g += T(0, -50, o.mark, o.mark.length > 2 ? 96 : 130, o.markC || RED);
  if (o.star) g += `<path d="M 0 -150 L 22 -96 L 80 -92 L 36 -56 L 50 0 L 0 -30 L -50 0 L -36 -56 L -80 -92 L -22 -96 Z" fill="#ffc531" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>`;
  return G(x, y, s, g, o.rot || 0);
}
// red cross-out drawn stroke by stroke
function XOUT(x, y, s, t, a) {
  if (t < a) return '';
  const u1 = es(t, a, a + 0.12), u2 = es(t, a + 0.1, a + 0.22), r = 140;
  return G(x, y, s, `<line x1="${-r}" y1="${-r}" x2="${n(-r + 2 * r * u1)}" y2="${n(-r + 2 * r * u1)}" stroke="${RED}" stroke-width="26" stroke-linecap="round"/>` + (u2 > 0 ? `<line x1="${r}" y1="${-r}" x2="${n(r - 2 * r * u2)}" y2="${n(-r + 2 * r * u2)}" stroke="${RED}" stroke-width="26" stroke-linecap="round"/>` : ''));
}
function CHECK(x, y, s, t, a) {
  const k = pop(t, a, 0.28);
  return G(x, y, s * k, `<circle r="64" fill="${GRN}" stroke="${OUT}" stroke-width="${SW}"/><path d="M -30 2 L -8 26 L 34 -24" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
}
const BADGE = (x, y, s, t, a, num) => G(x, y, s * pop(t, a), `<circle r="54" fill="${OR}" stroke="${OUT}" stroke-width="${SW}"/>` + T(0, 24, num, 70, '#fff'));
function SPARK(x, y, s, t) { const k = 0.8 + 0.3 * Math.sin(t * 8 + x); return G(x, y, s * k, `<path d="M 0 -40 Q 6 -6 40 0 Q 6 6 0 40 Q -6 6 -40 0 Q -6 -6 0 -40 Z" fill="#ffc531" stroke="${OUT}" stroke-width="5"/>`); }
function BULB(x, y, s, o = {}) {
  let g = (o.on ? `<circle cx="0" cy="-40" r="150" fill="#ffe08a" opacity=".55"/>` : '') + `<path d="M -80 -50 A 95 95 0 1 1 80 -50 Q 60 0 55 50 L -55 50 Q -60 0 -80 -50 Z" fill="${o.on ? '#ffd23f' : '#fff'}" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  g += `<rect x="-56" y="50" width="112" height="30" rx="6" fill="#bfc4cc" stroke="${OUT}" stroke-width="6"/><rect x="-46" y="80" width="92" height="26" rx="6" fill="#bfc4cc" stroke="${OUT}" stroke-width="6"/>`;
  if (o.label) g += `<rect x="-120" y="130" width="240" height="64" rx="32" fill="#fff" stroke="${OUT}" stroke-width="6"/>` + T(0, 174, o.label, 36, OUT);
  return G(x, y, s, g);
}
function BOOK(x, y, s, t, o = {}) {
  let g;
  if (o.open) {
    g = `<path d="M 0 -110 Q -90 -140 -200 -110 L -200 110 Q -90 80 0 110 Z" fill="#fff" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M 0 -110 Q 90 -140 200 -110 L 200 110 Q 90 80 0 110 Z" fill="#fff" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`;
    for (let k = 0; k < 4; k++) g += `<rect x="-170" y="${-70 + k * 38}" width="130" height="9" rx="4" fill="#d8d2c6"/><rect x="40" y="${-70 + k * 38}" width="130" height="9" rx="4" fill="#d8d2c6"/>`;
  } else g = `<rect x="-140" y="-170" width="280" height="340" rx="16" fill="${o.c || '#3b6fd8'}" stroke="${OUT}" stroke-width="${SW}"/><rect x="-118" y="-170" width="26" height="340" fill="rgba(0,0,0,.18)"/><rect x="-60" y="-110" width="160" height="50" rx="10" fill="#fff" stroke="${OUT}" stroke-width="5"/>`;
  return G(x, y, s, g, o.rot || 0);
}
function CAL(x, y, s, t, o = {}) {
  let g = `<rect x="-200" y="-170" width="400" height="360" rx="22" fill="#fff" stroke="${OUT}" stroke-width="${SW}"/><path d="M -200 -90 L 200 -90 L 200 -148 Q 200 -170 178 -170 L -178 -170 Q -200 -170 -200 -148 Z" fill="${RED}" stroke="${OUT}" stroke-width="${SW}"/>`;
  for (const i of [-1, 1]) g += `<rect x="${i * 110 - 12}" y="-200" width="24" height="60" rx="12" fill="#bfc4cc" stroke="${OUT}" stroke-width="5"/>`;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const d = r * 4 + c + 1, cx = -150 + c * 100, cy = -40 + r * 80; g += T(cx, cy + 14, d, 40, '#9a948a', { w: 700 }); }
  (o.hi || []).forEach(([d, a]) => { const r = Math.floor((d - 1) / 4), c = (d - 1) % 4, k = pop(t, a); if (k > 0) g += `<g transform="translate(${-150 + c * 100},${-40 + r * 80}) scale(${n(k)})"><circle r="40" fill="${OR}" stroke="${OUT}" stroke-width="6"/>` + T(0, 14, d, 42, '#fff') + `</g>`; });
  if (o.label) g += T(0, -112, o.label, 44, '#fff');
  return G(x, y, s, g);
}
function CAT(x, y, s, t, o = {}) {
  const C = '#f29a3c', D = '#c96f1e', yawn = o.yawn || 0, tail = Math.sin(t * 2.5) * 12;
  let g = `<path d="M 90 60 Q 190 ${40 + tail} 170 ${-60 + tail}" stroke="${OUT}" stroke-width="34" fill="none" stroke-linecap="round"/><path d="M 90 60 Q 190 ${40 + tail} 170 ${-60 + tail}" stroke="${C}" stroke-width="20" fill="none" stroke-linecap="round"/>`;
  g += `<path d="M -110 110 Q -120 -40 0 -50 Q 120 -40 110 110 Z" fill="${C}" stroke="${OUT}" stroke-width="${SW}"/><ellipse cx="0" cy="40" rx="50" ry="60" fill="#fbe0c2"/>`;
  g += `<g transform="translate(0,-110)"><path d="M -90 -30 L -80 -120 L -20 -80 Z M 90 -30 L 80 -120 L 20 -80 Z" fill="${C}" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/><ellipse rx="110" ry="92" fill="${C}" stroke="${OUT}" stroke-width="${SW}"/>`;
  for (const k of [-30, 0, 30]) g += `<path d="M ${k} -88 l ${k / 6} 26" stroke="${D}" stroke-width="9" stroke-linecap="round"/>`;
  const lk = o.look || [0, 0];
  for (const i of [-1, 1]) {
    if (yawn > 0.3 || o.sleepy) g += `<path d="M ${i * 40 - 20} -6 q 20 ${o.sleepy ? 0 : 12} 40 0" stroke="${OUT}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    else g += `<ellipse cx="${i * 40}" cy="-6" rx="18" ry="22" fill="#b5e35a" stroke="${OUT}" stroke-width="5"/><ellipse cx="${n(i * 40 + lk[0] * 6)}" cy="${n(-6 + lk[1] * 6)}" rx="6" ry="16" fill="${OUT}"/>`;
  }
  g += `<path d="M -10 22 L 10 22 L 0 34 Z" fill="#ff8fab" stroke="${OUT}" stroke-width="4"/>`;
  if (yawn > 0.1) g += `<ellipse cx="0" cy="56" rx="${n(16 + yawn * 10)}" ry="${n(6 + yawn * 24)}" fill="#8a2c33" stroke="${OUT}" stroke-width="5"/>`;
  else g += `<path d="M 0 34 q -10 14 -22 6 M 0 34 q 10 14 22 6" stroke="${OUT}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  for (const i of [-1, 1]) for (const k of [-1, 1]) g += `<line x1="${i * 50}" y1="${30 + k * 8}" x2="${i * 120}" y2="${24 + k * 16}" stroke="${OUT}" stroke-width="4"/>`;
  g += `</g>`;
  return G(x, y, s, g);
}
function PEEKCAT(x, y, s, t, k) { return G(x, y + (1 - k) * 160, s, `<g transform="translate(0,-60)">${CAT(0, 0, 1, t, { look: [-0.6, -0.4] }).replace(/^<g[^>]*>|<\/g>$/g, '')}</g>`); }
function BUBBLE(x, y, s, txt, o = {}) {
  const w = o.w || Math.max(260, MW(txt, o.size || 60, 800) + 90), h = 130, tx = o.tail ?? -60;
  let g = `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="40" fill="${o.fill || '#fff'}" stroke="${OUT}" stroke-width="${SW}"/>`;
  g += o.think ? `<circle cx="${tx}" cy="${h / 2 + 34}" r="20" fill="#fff" stroke="${OUT}" stroke-width="6"/><circle cx="${tx - 26}" cy="${h / 2 + 74}" r="12" fill="#fff" stroke="${OUT}" stroke-width="6"/>` : `<path d="M ${tx - 24} ${h / 2 - 4} L ${tx} ${h / 2 + 46} L ${tx + 24} ${h / 2 - 4}" fill="${o.fill || '#fff'}" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/><rect x="${tx - 22}" y="${h / 2 - 14}" width="44" height="14" fill="${o.fill || '#fff'}"/>`;
  g += T(0, 22, txt, o.size || 60, o.tc || OUT);
  return G(x, y, s, g);
}
function LABEL(x, y, s, txt, o = {}) { const w = MW(txt, o.size || 64, 800) + 80; return G(x, y, s, `<rect x="${-w / 2}" y="-56" width="${w}" height="112" rx="24" fill="${o.fill || '#fff'}" stroke="${OUT}" stroke-width="${SW}"/>` + T(0, 24, txt, o.size || 64, o.tc || OUT), o.rot || 0); }
const WARN = (x, y, s) => G(x, y, s, `<path d="M 0 -150 L 160 130 L -160 130 Z" fill="#ffc531" stroke="${OUT}" stroke-width="${SW + 2}" stroke-linejoin="round"/>` + T(0, 90, '!', 170, OUT));
function HOURGLASS(x, y, s, t, f) {
  const top = 1 - f;
  let g = `<rect x="-120" y="-190" width="240" height="30" rx="12" fill="#d99a5b" stroke="${OUT}" stroke-width="${SW}"/><rect x="-120" y="160" width="240" height="30" rx="12" fill="#d99a5b" stroke="${OUT}" stroke-width="${SW}"/>`;
  g += `<path d="M -90 -160 L 90 -160 L 10 0 L 90 160 L -90 160 L -10 0 Z" fill="#e8f4ff" stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  g += `<path d="M ${n(-80 * top)} ${n(-150 + 140 * (1 - top))} L ${n(80 * top)} ${n(-150 + 140 * (1 - top))} L 0 -6 Z" fill="${OR}"/>`;
  g += `<path d="M -80 150 L 80 150 L ${n(80 - 70 * f)} ${n(150 - 120 * f)} L ${n(-80 + 70 * f)} ${n(150 - 120 * f)} Z" fill="${OR}"/>` + (f < 1 ? `<rect x="-4" y="0" width="8" height="150" fill="${OR}"/>` : '');
  return G(x, y, s, g);
}
function EYE(x, y, s, o = {}) {
  let g = `<path d="M -170 0 Q 0 -150 170 0 Q 0 150 -170 0 Z" fill="#fff" stroke="${OUT}" stroke-width="${SW + 2}"/><circle r="62" fill="#3b6fd8" stroke="${OUT}" stroke-width="6"/><circle r="28" fill="${OUT}"/><circle cx="-18" cy="-20" r="12" fill="#fff"/>`;
  if (o.slash) g += `<line x1="-170" y1="-150" x2="170" y2="150" stroke="${RED}" stroke-width="26" stroke-linecap="round"/>`;
  return G(x, y, s, g);
}
function BRAIN(x, y, s, o = {}) {
  const c = o.c || '#ff9bb3';
  let g = `<path d="M -150 20 Q -190 -60 -120 -110 Q -110 -180 -30 -170 Q 10 -210 70 -170 Q 150 -180 160 -100 Q 210 -40 160 30 Q 170 110 90 120 Q 40 170 -20 130 Q -100 160 -130 90 Q -190 70 -150 20 Z" fill="${c}" stroke="${OUT}" stroke-width="${SW + 2}" stroke-linejoin="round"/>`;
  g += `<path d="M -90 -90 q 40 20 10 60 M 30 -130 q -20 50 30 70 M -60 40 q 40 -30 80 10 M 90 -30 q -40 20 -10 60" stroke="#d6607f" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  return G(x, y, s, g);
}
function PENCIL(x, y, s, r = 35) { return G(x, y, s, `<rect x="-22" y="-190" width="44" height="170" fill="#ffc531" stroke="${OUT}" stroke-width="6"/><rect x="-22" y="-210" width="44" height="26" fill="#ff8fab" stroke="${OUT}" stroke-width="6"/><path d="M -22 -20 L 22 -20 L 0 30 Z" fill="${SKIN}" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/><path d="M -7 14 L 7 14 L 0 30 Z" fill="${OUT}"/>`, r); }
function BAG(x, y, s) { return G(x, y, s, `<path d="M -70 -150 Q -70 -220 0 -220 Q 70 -220 70 -150" stroke="${OUT}" stroke-width="18" fill="none"/><rect x="-160" y="-160" width="320" height="320" rx="50" fill="${OR}" stroke="${OUT}" stroke-width="${SW + 2}"/><rect x="-110" y="20" width="220" height="110" rx="24" fill="#ffb066" stroke="${OUT}" stroke-width="${SW}"/><rect x="-20" y="-30" width="40" height="40" rx="8" fill="#ffc531" stroke="${OUT}" stroke-width="6"/>`); }
function MEMBAR(x, y, s, lvl, rings) {
  let g = `<rect x="-60" y="-260" width="120" height="520" rx="60" fill="#fff" stroke="${OUT}" stroke-width="${SW + 2}"/>`;
  const h = 500 * cl(lvl);
  g += `<rect x="-48" y="${n(248 - h)}" width="96" height="${n(h)}" rx="44" fill="${GRN}"/>`;
  (rings || []).forEach((r) => { g += `<line x1="-80" y1="${n(250 - 500 * r)}" x2="80" y2="${n(250 - 500 * r)}" stroke="${OR}" stroke-width="8" stroke-dasharray="14 10"/>`; });
  return G(x, y, s, g);
}
function SAVEB(x, y, s) { return G(x, y, s, `<path d="M -110 -160 L 110 -160 L 110 170 L 0 80 L -110 170 Z" fill="${OR}" stroke="${OUT}" stroke-width="${SW + 2}" stroke-linejoin="round"/>` + T(0, -40, 'SAVE', 64, '#fff')); }
function CARD(x, y, s, inner) { return G(x, y, s, `<rect x="-150" y="-170" width="300" height="340" rx="34" fill="#fff" stroke="${OUT}" stroke-width="${SW}"/>` + inner); }
const ZZZ = (x, y, t) => [0, 1, 2].map((i) => { const u = ((t * 0.5 + i / 3) % 1); return T(x + u * 70, y - u * 130, 'z', 50 + i * 12, OUT, { op: 1 - u }); }).join('');

// ---------- headline (builds word by word) ----------
const HL = {
  n01: 'Study for hours…|still [forget?]', n02: 'Walk in [calm]', n03: 'Not [all night]', n04: 'Not a [genius]', n05: 'Not how [long]', n06: 'It’s [HOW]',
  n07: '[3] simple tricks', n08: 'Start [today]', n09: 'The [mistake]|wasting your hours', n10: 'Read it [5] times', n11: 'Feels [easy]', n12: 'Not [understanding]',
  n13: 'Just [familiar]', n14: 'Eyes: [yes]|Brain: [no]', n15: 'Trick 1:|[Close] the book', n16: 'Write what you|[remember]', n17: 'No [peeking]', n18: 'Study the [gaps]',
  n19: 'Trick 2:|Study it [3 times]', n20: 'Day [1] · [3] · [7]', n21: 'Almost forget…|it [sticks]', n22: 'Trick 3:|Teach your [cat]', n23: 'Out loud,|[simple] words',
  n24: 'Stuck? [Found it]', n25: 'You’ll [remember] it', n26: 'Close · Space · [Teach]', n27: '[Save] this',
};
function HEADLINE(t, id) {
  const src = HL[id]; if (!src) return '';
  const lines = src.split('|').map((l) => { const out = []; let orange = false; for (const tok of l.split(/(\[|\])/)) { if (tok === '[') orange = true; else if (tok === ']') orange = false; else for (const w of tok.split(' ').filter(Boolean)) out.push({ w, o: orange }); } return out; });
  const all = lines.flat(), q = V[id], span = Math.max(0.3, Math.min(q.e - q.s, 2.6) * 0.8);
  let g = '', idx = 0;
  const size = 96;
  lines.forEach((ws, li) => {
    const widths = ws.map((w) => MW(w.w, size, 900) + 26), tot = widths.reduce((a, b) => a + b, 0);
    let x = 540 - tot / 2; const y = 300 + li * 112 - (lines.length - 1) * 56;
    ws.forEach((w, i) => {
      const ta = q.s - 0.05 + (idx / all.length) * span, k = pop(t, ta, 0.22);
      if (k > 0) g += `<g transform="translate(${n(x + widths[i] / 2)},${y}) scale(${n(k)})">` + T(0, 0, w.w.replace(/&/g, '&amp;'), size, w.o ? OR : OUT, { w: 900 }) + `</g>`;
      x += widths[i]; idx++;
    });
  });
  return g;
}
// ---------- karaoke caption pill (auto-fits: max ~960 px; 4 words, else 3, else 2, else smaller font) ----------
const PILLMAX = 960, PAD = 34, _CH = {};
function chunksFor(id) {
  if (_CH[id]) return _CH[id];
  const ws = W[id], out = []; let i = 0;
  while (i < ws.length) {
    let n0 = Math.min(4, ws.length - i), size = 62;
    const width = (k, sz) => ws.slice(i, i + k).reduce((a, w) => a + MW(w.w, sz, 800) + PAD, 0) + 70;
    while (n0 > 2 && width(n0, size) > PILLMAX) n0--;
    while (width(n0, size) > PILLMAX && size > 34) size -= 2;
    out.push({ i0: i, n: n0, size }); i += n0;
  }
  return (_CH[id] = out);
}
function PILL(t) {
  let id = null; for (const k of Object.keys(V)) if (t >= V[k].s - 0.05 && t < V[k].e + 0.25) id = k;
  if (!id || !W[id]) return '';
  const ws = W[id];
  let cur = ws.findIndex((w) => t >= w.a && t < w.b); if (cur < 0) cur = t < ws[0].a ? 0 : ws.length - 1;
  const ch = chunksFor(id).find((c) => cur >= c.i0 && cur < c.i0 + c.n), size = ch.size, chunk = ws.slice(ch.i0, ch.i0 + ch.n);
  const widths = chunk.map((w) => MW(w.w, size, 800) + PAD), tot = widths.reduce((a, b) => a + b, 0);
  const pw = Math.min(PILLMAX, Math.max(420, tot + 70)), bh = Math.round(size * 1.3);
  let g = `<rect x="${n(540 - pw / 2)}" y="1440" width="${n(pw)}" height="120" rx="34" fill="#fff" stroke="${OUT}" stroke-width="7"/>`;
  let x = 540 - tot / 2;
  chunk.forEach((w, i) => {
    const on = ch.i0 + i === cur;
    if (on) g += `<rect x="${n(x + 2)}" y="${n(1500 - bh / 2)}" width="${n(widths[i] - 4)}" height="${bh}" rx="14" fill="${OR}"/>`;
    g += T(x + widths[i] / 2, 1500 + size * 0.36, w.w.replace(/&/g, '&amp;'), size, on ? '#fff' : OUT, { w: 800 });
    x += widths[i];
  });
  return g;
}
window.PILLSCAN = () => Object.keys(W).flatMap((id) => chunksFor(id).map((c) => { const ws = W[id].slice(c.i0, c.i0 + c.n); return { id, words: ws.map((w) => w.w).join(' '), size: c.size, width: Math.round(ws.reduce((a, w) => a + MW(w.w, c.size, 800) + PAD, 0) + 70) }; }));
// ---------- beats ----------
const BEATS = {
  n01(t, u) {
    let g = DESK(1080);
    g += STUDENT(430, 960, 1, t, { mood: u < 0.5 ? 'sleep' : 'sad' }) + (u < 0.5 ? ZZZ(560, 720, t) : '');
    g += CLOCK(800, 640, 0.75 * pop(t, s_('n01') + 0.2), t, { spin: 1 });
    if (u > 0.5) g += PAPER(800, 880, 0.75 * pop(t, at('n01', 0.5)), { mark: '?', rot: 6 }) + LABEL(800, 1180, pop(t, at('n01', 0.7)) * 0.7, 'EXAM', { fill: RED, tc: '#fff' });
    return g;
  },
  n02(t, u) {
    let g = DESK(1080) + STUDENT(430, 960, 1, t, { mood: u < 0.35 ? 'calm' : 'happy', look: [0.6, 0] });
    g += PAPER(800, 820, 0.75 * pop(t, at('n02', 0.35)), { star: 1, rot: 6 }) + CHECK(870, 1010, 1, t, at('n02', 0.6));
    g += PEEKCAT(160, 1330, 0.55, t, es(t, at('n02', 0.4), at('n02', 0.7)));
    return g;
  },
  n03(t, u) { return CLOCK(540, 860, 1.6 * pop(t, s_('n03')), t, { spin: 1, label: 'ALL NIGHT' }) + XOUT(540, 860, 1.5, t, at('n03', 0.72)); },
  n04(t, u) { return BULB(540, 880, 1.5 * pop(t, s_('n04')), { on: 1, label: 'GENIUS' }) + XOUT(540, 860, 1.5, t, at('n04', 0.7)); },
  n05(t, u) { return CLOCK(540, 760, 1.0 * pop(t, s_('n05')), t, { spin: 1 }) + LABEL(540, 1080, pop(t, at('n05', 0.3)), 'HOW LONG?', { size: 76 }) + XOUT(540, 900, 1.6, t, at('n05', 0.72)); },
  n06(t, u) { return LABEL(540, 880, 1.3 * pop(t, s_('n06') + 0.15), 'HOW?', { fill: OR, tc: '#fff', size: 120, rot: -4 }) + SPARK(330, 700, pop(t, at('n06', 0.5)), t) + SPARK(760, 1060, pop(t, at('n06', 0.6)), t); },
  n07(t, u) {
    const ic = [BOOK(0, 10, 0.55, t, {}), CAL(0, 10, 0.5, t, {}), CAT(0, 60, 0.6, t, {})];
    let g = ''; [250, 540, 830].forEach((x, i) => { const a = at('n07', 0.35 + i * 0.18), k = pop(t, a); if (k > 0) g += G(x, 880, k * 0.9, CARD(0, 0, 1, ic[i])) + BADGE(x - 110, 720, 0.8, t, a + 0.1, i + 1); });
    return g;
  },
  n08(t, u) { return BAG(540, 880, 1.2 * pop(t, s_('n08'))) + CHECK(720, 700, 1.1, t, at('n08', 0.6)) + SPARK(300, 680, pop(t, at('n08', 0.5)), t); },
  n09(t, u) {
    if (u < 0.45) return WARN(540, 880, 1.5 * pop(t, s_('n09')));
    const f = es(t, at('n09', 0.45), e_('n09') + 0.2);
    return HOURGLASS(400, 880, 1.15 * pop(t, at('n09', 0.45)), t, f) + LABEL(760, 880, pop(t, at('n09', 0.72)) * 0.85, 'RESULT: 0', { fill: RED, tc: '#fff', rot: -6 });
  },
  n10(t, u) {
    let g = BOOK(540, 980, 1.3 * pop(t, s_('n10')), t, { open: 1 });
    for (let i = 0; i < 5; i++) g += G(220 + i * 160, 720, pop(t, at('n10', 0.3 + i * 0.12)) * 0.9, `<circle r="54" fill="${OR}" stroke="${OUT}" stroke-width="${SW}"/>` + T(0, 24, i + 1, 70, '#fff'));
    return g;
  },
  n11(t, u) { return DESK(1080) + BOOK(780, 1040, 0.5, t, { open: 1 }) + STUDENT(400, 960, 1, t, { mood: 'happy' }) + BUBBLE(640, 600, pop(t, at('n11', 0.25)), 'I get it ✓', { tail: -120, think: 1 }) + PEEKCAT(930, 1330, 0.5, t, es(t, at('n11', 0.3), at('n11', 0.6))); },
  n12(t, u) { return DESK(1080) + STUDENT(400, 960, 1, t, { mood: 'calm' }) + LABEL(640, 620, pop(t, s_('n12') + 0.1), 'UNDERSTOOD', { size: 70 }) + `<line x1="390" y1="626" x2="${n(390 + 500 * es(t, at('n12', 0.6), at('n12', 0.8)))}" y2="614" stroke="${RED}" stroke-width="20" stroke-linecap="round"/>`; },
  n13(t, u) { return DESK(1080) + STUDENT(400, 960, 1, t, { mood: 'shock' }) + LABEL(640, 620, pop(t, s_('n13')) * 1.1, 'FAMILIAR', { fill: OR, tc: '#fff', size: 80, rot: -3 }); },
  n14(t, u) {
    return EYE(300, 860, 0.85 * pop(t, s_('n14')), {}) + CHECK(420, 1010, 0.9, t, at('n14', 0.3)) + BRAIN(780, 860, 0.85 * pop(t, at('n14', 0.5)), {}) + XOUT(780, 860, 1.0, t, at('n14', 0.82));
  },
  n15(t, u) { const shut = t > at('n15', 0.62); return BADGE(220, 620, 1, t, s_('n15'), 1) + BOOK(540, 920, (shut ? 1.15 : 1.3) * pop(t, s_('n15') + 0.1), t, { open: !shut, rot: shut ? -4 : 0 }) + (shut ? T(780, 700, 'SLAM!', 70, RED, { op: 1 - seg(t, at('n15', 0.62) + 0.5, at('n15', 0.62) + 0.9) }) : ''); },
  n16(t, u) {
    let g = PAPER(520, 900, 1.25 * pop(t, s_('n16')), {});
    const k = es(t, at('n16', 0.35), e_('n16'));
    for (let i = 0; i < 5; i++) { const w = 280 * cl(k * 5 - i); if (w > 0) g += `<path d="M 380 ${790 + i * 52} q ${n(w / 4)} -16 ${n(w / 2)} 0 t ${n(w / 2)} 0" stroke="#3b6fd8" stroke-width="9" fill="none" stroke-linecap="round"/>`; }
    const pi = Math.min(4, Math.floor(k * 5)), px = 380 + 280 * cl(k * 5 - pi);
    if (k > 0 && k < 1) g += PENCIL(px + 20, 790 + pi * 52 - 30, 1, 30);
    return g;
  },
  n17(t, u) { return EYE(540, 880, 1.2 * pop(t, s_('n17')), { slash: t > s_('n17') + 0.25 }); },
  n18(t, u) {
    let g = PAPER(420, 900, 1.1, {});
    for (let i = 0; i < 5; i++) { const gap = i === 1 || i === 3; g += `<rect x="${290 + (gap ? 60 : 0)}" y="${790 + i * 56}" width="${gap ? 120 : 250}" height="14" rx="7" fill="#3b6fd8"/>`; if (gap) g += `<rect x="290" y="${780 + i * 56}" width="${n(250 * es(t, at('n18', 0.15 + i * 0.08), at('n18', 0.3 + i * 0.08)))}" height="34" rx="10" fill="${OR}" opacity=".55"/>`; }
    if (u > 0.55) g += `<path d="M 600 900 L 700 900" stroke="${OUT}" stroke-width="14" stroke-linecap="round"/><path d="M 690 870 L 730 900 L 690 930" stroke="${OUT}" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` + BOOK(860, 900, 0.6 * pop(t, at('n18', 0.6)), t, {}) + LABEL(860, 1160, pop(t, at('n18', 0.7)) * 0.7, 'NEXT', { fill: OR, tc: '#fff' });
    return g;
  },
  n19(t, u) {
    let g = BADGE(220, 620, 1, t, s_('n19'), 2);
    g += LABEL(380, 900, 1.2 * pop(t, at('n19', 0.2)), '1×', { size: 110 }) + XOUT(380, 900, 0.9, t, at('n19', 0.45));
    g += LABEL(720, 900, 1.2 * pop(t, at('n19', 0.6)), '3×', { size: 110, fill: OR, tc: '#fff' }) + CHECK(860, 1030, 1, t, at('n19', 0.85));
    return g;
  },
  n20(t, u) { return CAL(540, 900, 1.6 * pop(t, s_('n20') - 0.1), t, { hi: [[1, at('n20', 0.05)], [3, at('n20', 0.38)], [7, at('n20', 0.78)]], label: 'DECEMBER' }); },
  n21(t, u) {
    // memory bar: drains and refills higher each time
    const cyc = [[0.0, 0.25, 0.5], [0.33, 0.58, 0.72], [0.66, 0.9, 0.95]];
    let lvl = 0.5, rings = [];
    for (const [a, b, top] of cyc) { if (u > a) { const d = es(u, a, a + 0.12), r = es(u, a + 0.14, b); lvl = top * (1 - 0.6 * d * (1 - r)) ; if (u > b) rings.push(top); } }
    return MEMBAR(380, 900, 1.05 * pop(t, s_('n21')), lvl, rings) + BRAIN(760, 860, 0.7 * pop(t, at('n21', 0.6)), {}) + SPARK(860, 700, pop(t, at('n21', 0.85)), t) + SPARK(640, 1020, pop(t, at('n21', 0.9)), t);
  },
  n22(t, u) { return BADGE(220, 620, 1, t, s_('n22'), 3) + DESK(1120) + STUDENT(370, 1000, 0.9, t, { mood: 'happy', look: [0.8, 0] }) + CAT(760, 1040, 0.85 * pop(t, at('n22', 0.5)), t, { look: [-0.6, 0] }); },
  n23(t, u) { return DESK(1120) + STUDENT(370, 1000, 0.9, t, { mood: 'talk', look: [0.8, 0] }) + CAT(760, 1040, 0.85, t, { look: [-0.6, -0.2] }) + BUBBLE(560, 640, pop(t, at('n23', 0.2)), 'Plants eat light!', { size: 52, tail: -140 }); },
  n24(t, u) { return DESK(1120) + STUDENT(370, 1000, 0.9, t, { mood: u < 0.35 ? 'talk' : 'shock', look: [0.4, -0.4], sweat: u > 0.35 }) + CAT(760, 1040, 0.85, t, { look: [-0.6, -0.2] }) + G(370, 690, pop(t, at('n24', 0.3)) * 1.4, T(0, 60, '?', 200, OR, { w: 900 })) + LABEL(640, 560, pop(t, at('n24', 0.62)) * 0.9, 'FOUND IT!', { fill: OR, tc: '#fff', rot: -5 }); },
  n25(t, u) {
    if (u < 0.5) { const y = es(t, s_('n25') + 0.2, s_('n25') + 0.7) * (1 - es(t, at('n25', 0.4), at('n25', 0.5))); return CAT(540, 1000, 1.5, t, { yawn: y, sleepy: u > 0.42 }) + T(540, 620, '…meh', 70, '#9a948a', { op: es(t, s_('n25') + 0.3, s_('n25') + 0.5) }); }
    return BRAIN(540, 880, 1.2 * pop(t, at('n25', 0.5)), {}) + CHECK(740, 1060, 1.2, t, at('n25', 0.72)) + SPARK(320, 700, pop(t, at('n25', 0.8)), t) + PEEKCAT(160, 1330, 0.5, t, 1);
  },
  n26(t, u) {
    const ic = [BOOK(0, 10, 0.55, t, {}), CAL(0, 10, 0.5, t, {}), CAT(0, 60, 0.6, t, { look: [0, -0.3] })];
    let g = ''; [250, 540, 830].forEach((x, i) => { const a = at('n26', 0.05 + i * 0.3), k = pop(t, a); if (k > 0) g += G(x, 880, k * 0.9, CARD(0, 0, 1, ic[i])) + CHECK(x + 100, 1030, 0.75, t, a + 0.25); });
    return g;
  },
  n27(t, u) {
    if (u < 0.5) return SAVEB(540, 880, 1.3 * pop(t, s_('n27')) * (1 + 0.04 * Math.sin(t * 10))) + SPARK(330, 700, pop(t, at('n27', 0.2)), t) + SPARK(760, 1060, pop(t, at('n27', 0.3)), t);
    return CAT(540, 1080, 1.0 * pop(t, at('n27', 0.5)), t, { look: [0, -0.4] }) + LABEL(540, 700, pop(t, at('n27', 0.55)) * 1.05, 'FOLLOW FOR MORE', { fill: OR, tc: '#fff', size: 72 });
  },
};

function BG() { return `<defs><radialGradient id="vg" cx=".5" cy=".45" r=".75"><stop offset=".6" stop-color="${CREAM}"/><stop offset="1" stop-color="#e2d6c2"/></radialGradient></defs><rect width="1080" height="1920" fill="url(#vg)"/>`; }
const IDS = Object.keys(V).sort((a, b) => V[a].s - V[b].s);
function lineAt(t) { let id = IDS[0]; for (const k of IDS) if (t >= V[k].s - 0.08) id = k; return id; }
function renderAt(t) {
  const id = lineAt(t), q = V[id], nx = IDS[IDS.indexOf(id) + 1], end = nx ? V[nx].s - 0.08 : D.total;
  const u = cl((t - q.s) / Math.max(0.2, q.e - q.s));
  // gentle camera breathing; a quick punch on each new beat
  const pu = seg(t, q.s - 0.08, q.s + 0.12), z = 1 + 0.03 * (1 - pu) + 0.006 * Math.sin(t * 1.3);
  let g = BG() + `<g transform="translate(540,960) scale(${z.toFixed(4)}) translate(-540,-960)">` + (BEATS[id] ? BEATS[id](t, u) : '') + `</g>`;
  g += HEADLINE(t, id) + PILL(t);
  g += `<rect width="1080" height="1920" fill="#000" opacity="${n(es(t, D.total - 0.35, D.total - 0.05))}"/>`;
  document.getElementById('s').innerHTML = g;
}
window.renderAt = renderAt;
window.DATA = { fps: D.fps, total: D.total };
window.ready = document.fonts.ready;
