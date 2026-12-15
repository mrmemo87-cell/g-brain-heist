// Part 2 scenes: what Bo does in each beat, plus effects behind (FXB) and in front of him (FXF).
const PLATES = ['f_sun', 'e_village', 'g_fog', 'h_stilts', 'i_mudstreet', 'j_window'];
function rainAlpha() { return 0; } // the rain has stopped
const TICKS = { 'DAY 1 OF SILENCE': ['DAY 1 OF SILENCE'], 'WEEK 1': ['DAY 3', 'DAY 5', 'WEEK 1'], 'MONTH 2': ['WEEK 3', 'WEEK 6', 'MONTH 2'], 'MONTH 6': ['MONTH 3', 'MONTH 4', 'MONTH 6'] };
const GAUGE_COL = ['#7fd6ff', '#2a6fd6'], GAUGE_LABEL = 'WATER';
const END_TEXT = 'PART 3 →', END_SIZE = 150, END_BTN = 'FOLLOW';
const J = window.TL.counter.map((c) => c.t);
function gaugeLevel(t) { // full, then drains — fast once the fog lifts
  if (t < J[3]) return lerp(1, 0.86, seg(t, J[1], J[3]));
  if (t < J[4]) return lerp(0.86, 0.3, es(t, J[3], J[3] + 2.2));
  return lerp(0.3, 0.06, es(t, J[4], J[4] + 6));
}
const LOOK = {
  def: { m: [0.9, 0.9, 0.92], add: [0, 0, 0], rim: '#ffffff', rx: 5, ry: 5, ra: 0.6 },
  f_sun: { m: [0.98, 0.92, 0.86], add: [0.03, 0.02, 0], rim: '#ffd27a', rx: 6, ry: 6, ra: 0.9 },
  e_village: { m: [1.05, 1.0, 0.9], add: [0.06, 0.05, 0.02], rim: '#fff2c0', rx: -6, ry: 6, ra: 1 },
  g_fog: { m: [0.95, 0.92, 0.88], add: [0.04, 0.03, 0.02], rim: '#fff4dc', rx: 5, ry: 6, ra: 0.8 },
  h_stilts: { m: [0.95, 0.9, 0.85], add: [0.03, 0.02, 0], rim: '#ffe7b0', rx: 6, ry: 5, ra: 0.8 },
  i_mudstreet: { m: [0.92, 0.87, 0.8], add: [0.03, 0.02, 0], rim: '#ffe2a8', rx: -6, ry: 5, ra: 0.8 },
  j_window: { m: [0.55, 0.55, 0.62], add: [0, 0, 0.02], rim: '#ffb35c', rx: 0, ry: 6, ra: 0.9 },
};
function DIM(s, t) { return s.img === 'j_window' ? 0.75 : 1; }
function GRADE(s, t) {
  if (s.img === 'f_sun') return s.act === 'dread' ? { f: 'saturate(0.35) brightness(0.55) contrast(1.2)', tint: 'rgba(20,30,50,.25)' } : { f: 'saturate(1.1) contrast(1.05) brightness(1.05)' };
  if (s.img === 'e_village') return { f: 'brightness(1.75) contrast(1.15) saturate(0.7) sepia(0.25)', tint: 'rgba(255,240,200,.18)' }; // harsh over-bright sun
  if (s.img === 'g_fog') return { f: 'saturate(0.8) contrast(1.0) brightness(1.08) sepia(0.15)' };
  if (s.img === 'j_window') return { f: 'saturate(0.6) brightness(0.72) contrast(1.15)', tint: 'rgba(5,8,20,.2)' };
  return { f: 'saturate(0.9) contrast(1.06)' };
}
function SHIMMER(s, t) { return s.shimmer ? 0.6 + 0.4 * seg(t, s.a, s.b) : 0; }
const PAIR = (s, t, X, Y, Hp) => { const [x, y, k] = pin(s, t, X, Y); return [x, y, Hp * k]; };
const eyeGlints = (x, y, hp, f, col, a) => { const s = hp / 480, hy = y - 362 * s; return [-1, 1].map((i) => `<circle cx="${n(x + (f * 36 + i * 40 + 3) * s)}" cy="${n(hy - 16 * s)}" r="${n(7 * s)}" fill="${col}" opacity="${a}"/>`).join(''); };
const ACT = {
  cheer(t, s) { // everyone celebrates on the bright water
    let X = 540, Y = 1520, Hp = 520; if (s.close) { Y = 1660; Hp = 1000; }
    const [x, y, hp] = PAIR(s, t, X, Y, Hp), hop = Math.abs(Math.sin(t * 7)) * (s.close ? 18 : 30);
    let g = PROP.raft(x, y, 270 * hp / 520);
    if (!s.close) { const [x2, y2] = pin(s, t, 300, 1560), [x3, y3] = pin(s, t, 800, 1580);
      g += PROP.raft(x2, y2, 150) + PROP.raft(x3, y3, 150);
      g += bo({ kid: 1, hd: 1, aL: 160, aR: 160, mouth: 0.7, smile: 1, open: 1, look: [0.4, -0.6], bob: -Math.abs(Math.sin(t * 8 + 1)) * 20 }, x2, y2, 260, { refl: 0.25 });
      g += bo({ hd: 1, aL: 150 + Math.sin(t * 9) * 20, aR: 150 - Math.sin(t * 9) * 20, mouth: 0.6, smile: 1, open: 1, look: [-0.4, -0.6], bob: -Math.abs(Math.sin(t * 7 + 2)) * 22 }, x3, y3, 300, { refl: 0.25 }); }
    return g + bo({ hd: 1, aL: 160 + Math.sin(t * 8) * 12, aR: 160 - Math.sin(t * 8) * 12, mouth: 0.75, smile: 1, open: 1.05, look: [0, -0.7], head: -6, bob: -hop }, x, y, hp, { refl: 0.3 });
  },
  dread(t, s) { const [x, y, hp] = PAIR(s, t, 540, 1660, 1000); const u = es(t, s.a, s.a + 0.6);
    return bo({ hd: 1, aL: lerp(160, 20, u), aR: lerp(160, 20, u), mouth: lerp(0.7, 0.1, u), smile: lerp(1, -0.6, u), open: 1.12, brow: lerp(0, 1.3, u), look: [0.5 * Math.sin(t * 3), lerp(-0.7, 0.4, u)] }, x, y, hp, { refl: 0.2 }); },
  sunboat(t, s) {
    let X = 590, Y = 1560, Hp = 340, kx = 720, ky = 1575, kh = 230; if (s.close) { X = 330; Y = 1700; Hp = 820; kx = 700; ky = 1640; kh = 560; } if (s.shield) { X = 470; Y = 1660; Hp = 880; kx = 720; ky = 1660; kh = 560; }
    const [x, y, k] = pin(s, t, X, Y), [x2, y2] = pin(s, t, kx, ky), cover = es(t, TL.T.scream - 0.4, TL.T.scream + 0.1), shake = Math.sin(t * 40) * 2;
    const kid = { sit: 1, kid: 1, hd: 1, face: -0.1, aL: lerp(-25, 10, cover), aR: lerp(-25, 10, cover), open: lerp(1, 0.08, cover), brow: 1.2, mouth: lerp(0, 0.9, cover) * (0.8 + 0.2 * Math.sin(t * 20)), smile: -0.6, head: 6, tilt: shake * cover * 0.5 };
    const big = { sit: s.shield ? 0 : 1, hd: 1, face: 0.45, look: [0.8, 0.1], aL: s.shield ? 150 : -25, aR: s.shield ? 120 : -25, open: blink(t, 0.6) * 0.75, brow: 1, smile: -0.4, head: s.shield ? 8 : 0, tilt: s.shield ? 10 : 0 };
    let g = bo(big, x, y, Hp * k, { shadow: 0 }) + bo(kid, x2, y2, kh * k, { shadow: 0 });
    if (cover > 0.3) { const ks = kh * k / 480, hy = y2 - 362 * ks - 12 * ks; g += `<g filter="url(#lit)" opacity="${n(cl((cover - 0.3) / 0.4))}">` + [-1, 1].map((i) => `<line x1="${n(x2 + i * 64 * ks)}" y1="${n(y2 - 228 * ks)}" x2="${n(x2 + i * 42 * ks + shake)}" y2="${n(hy + 10 * ks)}" stroke="#1b1936" stroke-width="${n(46 * ks)}" stroke-linecap="round"/><line x1="${n(x2 + i * 64 * ks)}" y1="${n(y2 - 228 * ks)}" x2="${n(x2 + i * 42 * ks + shake)}" y2="${n(hy + 10 * ks)}" stroke="#f3efe6" stroke-width="${n(36 * ks)}" stroke-linecap="round"/><circle cx="${n(x2 + i * 40 * ks + shake)}" cy="${n(hy)}" r="${n(30 * ks)}" fill="#2d2a55" stroke="#1b1936" stroke-width="${n(5 * ks)}"/>`).join('') + `</g>`; }
    const bw = (s.close || s.shield ? 1100 : 420) * k, by = Math.max(y, y2) - (s.close || s.shield ? 90 : 40) * k, cx = (x + x2) / 2;
    return g + `<g filter="url(#lit)"><path d="M ${n(cx - bw / 2)} ${n(by)} Q ${n(cx)} ${n(by + 60 * k)} ${n(cx + bw / 2)} ${n(by)} L ${n(cx + bw / 2 - 30)} ${n(by + 140 * k)} L ${n(cx - bw / 2 + 30)} ${n(by + 140 * k)} Z" fill="#6b4a2f" stroke="#1b1936" stroke-width="5"/></g>`;
  },
  fog(t, s) {
    let X = 540, Y = 1560, Hp = 440; if (s.medium) { Y = 1560; Hp = 700; } if (s.close) { Y = 1660; Hp = 1000; }
    const [x, y, hp] = PAIR(s, t, X, Y, Hp), look = s.medium || s.close ? es(t, s.a, s.a + 0.6) : 0, sweat = s.medium || s.close;
    const o = { hd: 1, face: 0, aL: lerp(12, 150, look), aR: lerp(12, 150, look), look: [0, lerp(-0.2, 0.6, look)], open: blink(t, 1.1), brow: 0.8, smile: -0.4, mouth: s.close ? 0.25 : 0, sqy: 1 + Math.sin(t * 1.6) * 0.012 };
    let g = PROP.parapet(x, y + 8, 600, '#6a6e78') + bo(o, x, y, hp);
    if (sweat) { const sc = hp / 480; for (let i = 0; i < 3; i++) { const p = (t * 0.7 + i / 3) % 1; g += `<path d="M ${n(x + (70 - i * 60) * sc)} ${n(y - 400 * sc + p * 70 * sc)} q ${n(8 * sc)} ${n(14 * sc)} 0 ${n(20 * sc)} q ${n(-8 * sc)} ${n(-6 * sc)} 0 ${n(-20 * sc)} Z" fill="#cfefff" opacity="${n(1 - p)}"/>`; } }
    return g;
  },
  edge(t, s) {
    let X = 540, Y = 1600, Hp = 460; if (s.close) { Y = 1680; Hp = 1000; }
    const [x, y, hp] = PAIR(s, t, X, Y, Hp), lean = s.peer ? es(t, s.a, s.a + 0.8) : es(t, s.a + 0.8, s.b);
    return PROP.parapet(x, y + 8, 600, '#6a6e78') + bo({ hd: 1, face: 0.1, tilt: lean * 12, head: lean * 14, look: [0, lerp(0, 1, lean)], open: blink(t, 0.4) * (1 + lean * 0.12), brow: 0.6 + lean * 0.6, mouth: s.close ? lean * 0.35 : 0, smile: -0.3, aL: 20, aR: 20 }, x, y, hp);
  },
  stilts(t, s, b) {
    // Bo tiny on a balcony high on the stilt village; a rope ladder dangles; something drops a long way
    const [x, y] = [b.x + 0.6 * b.dw, b.y + 0.335 * b.dh], hp = 0.055 * b.dh;
    let g = '';
    const lx = b.x + 0.565 * b.dw; let lad = `<g stroke="#5a4028" stroke-width="3" fill="none"><path d="M ${n(lx)} ${n(y)} Q ${n(lx + Math.sin(t) * 6)} ${n(y + 0.2 * b.dh)} ${n(lx + Math.sin(t * 0.8) * 10)} ${n(y + 0.38 * b.dh)}"/><path d="M ${n(lx + 18)} ${n(y)} Q ${n(lx + 18 + Math.sin(t) * 6)} ${n(y + 0.2 * b.dh)} ${n(lx + 18 + Math.sin(t * 0.8) * 10)} ${n(y + 0.38 * b.dh)}"/>`;
    for (let i = 1; i < 26; i++) { const yy = y + i * 0.0145 * b.dh, sw = Math.sin(t) * 6 * (i / 26); lad += `<line x1="${n(lx + sw)}" y1="${n(yy)}" x2="${n(lx + 18 + sw)}" y2="${n(yy)}"/>`; }
    g += lad + '</g>';
    g += bo({ hd: 1, face: 0.3, look: [0.3, 1], head: 12, tilt: 8, open: blink(t, 0.7), brow: 1, smile: -0.4, aL: 30, aR: 60 }, x, y, hp, { shadow: 0 });
    if (s.fall) { const u = seg(t, TL.T.drop, TL.T.drop + 2.0); if (u > 0 && u < 1) { const fy = y - 40 + u * u * 0.62 * b.dh, fx = x + 30 + u * 20; g += `<g filter="url(#lit)" transform="translate(${n(fx)},${n(fy)}) rotate(${n(u * 720)})"><rect x="-14" y="-12" width="28" height="24" fill="#8a5a3c" stroke="#1b1936" stroke-width="3"/></g>`; } }
    return g;
  },
  mud(t, s) {
    let X = 540, Y = 1660, Hp = 480; if (s.medium) { X = 440; Y = 1620; Hp = 720; }
    const [x0, y, k] = pin(s, t, X, Y), u = seg(t, s.a, s.b), x = x0 + (s.walk ? (s.walk[1] - s.walk[0]) * u * 600 * k : 0), wt = t * 5.5;
    return bo({ hd: 1, face: 0.55, walk: wt, bob: -Math.abs(Math.sin(wt)) * 6, aL: 20 + Math.sin(wt) * 18, aR: 20 - Math.sin(wt) * 18, look: [0.6, 0.2], open: blink(t, 1.9), brow: 0.6, smile: -0.2, wet: 0.3 }, x, y, Hp * k)
      + [0, 1].map((i) => { const p = ((t * 2.75 + i * 0.5) % 1); return `<ellipse cx="${n(x + (i ? 1 : -1) * 30 * Hp * k / 480)}" cy="${n(y + 6)}" rx="${n(40 * (1 + p) * Hp * k / 480)}" ry="${n(8 * Hp * k / 480)}" fill="#5a4630" opacity="${n(0.35 * (1 - p))}"/>`; }).join('');
  },
  door(t, s, b) { // he tries the car door: locked
    const [hx, hy] = [b.x + 0.445 * b.dw, b.y + 0.675 * b.dh];
    const rattle = t > TL.T.locked ? Math.sin(t * 60) * 3 * Math.exp(-(t - TL.T.locked) * 3) : 0, reach = es(t, s.a + 0.2, s.a + 0.8);
    let g = `<rect x="${n(hx - 16 + rattle)}" y="${n(hy - 5)}" width="32" height="10" rx="4" fill="#b8b0a0" stroke="#1b1936" stroke-width="3"/>`;
    const [x, y, k] = pin(s, t, 760, 1700);
    g += bo({ hd: 1, face: -0.8, look: [-1, 0.1], aL: lerp(15, 100, reach), aR: 15, open: blink(t, 0.3), brow: t > TL.T.locked ? 1.1 : 0.6, smile: -0.3, mouth: t > TL.T.locked ? 0.2 : 0, tilt: rattle * 0.5 }, x, y, 760 * k);
    return g;
  },
  window(t, s) { return ''; },
  eyes(t, s) { const [x, y, hp] = PAIR(s, t, 540, 1700, 1050); const fl = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 3.3);
    return bo({ hd: 1, face: 0, look: [0, -0.1], open: 1.1, brow: 1.2, smile: -0.3, mouth: 0.15, aL: 12, aR: 12 }, x, y, hp, { shadow: 0 }) + eyeGlints(x, y, hp, 0, '#ffb347', n(fl)); },
  shadow(t, s) { return ''; },
};
// the window: one low window glows and flickers; a shadow passes behind it
const WIN = [0.5, 0.72], OTHER = [[0.33, 0.29], [0.44, 0.26], [0.67, 0.27], [0.34, 0.52], [0.67, 0.52], [0.34, 0.73], [0.67, 0.73]];
function windowFX(c, t, s, b, shadow) {
  for (const [ox, oy] of OTHER) { const g = c.createRadialGradient(b.x + ox * b.dw, b.y + oy * b.dh, 0, b.x + ox * b.dw, b.y + oy * b.dh, 0.06 * b.dw); g.addColorStop(0, 'rgba(14,14,18,.95)'); g.addColorStop(0.6, 'rgba(14,14,18,.85)'); g.addColorStop(1, 'rgba(14,14,18,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  const [wx, wy] = [b.x + WIN[0] * b.dw, b.y + WIN[1] * b.dh], fl = 0.8 + 0.2 * Math.sin(t * 11) * Math.sin(t * 3.7);
  glow(c, wx, wy, 0.09 * b.dw + 120, 'rgba(255,176,80,A)', 0.75 * fl);
  glow(c, wx, wy, 0.035 * b.dw + 30, 'rgba(255,230,160,A)', 0.9 * fl);
  if (shadow) { const u = seg(t, s.a + 0.5, s.b - 0.3); if (u > 0 && u < 1) { const sx = wx + lerp(-0.05, 0.05, u) * b.dw; c.save(); c.fillStyle = 'rgba(10,6,4,.85)'; c.beginPath(); c.ellipse(sx, wy - 0.006 * b.dh, 0.014 * b.dw, 0.012 * b.dh, 0, 0, 7); c.fill(); c.fillRect(sx - 0.018 * b.dw, wy + 0.002 * b.dh, 0.036 * b.dw, 0.03 * b.dh); c.restore(); } }
}
const FXB = {
  cheer(t, s, b) { glow(bg, b.x + 0.62 * b.dw, b.y + 0.2 * b.dh, 900, 'rgba(255,210,120,A)', 0.4); },
  sunboat(t, s, b) { glow(bg, W * 0.7, -100, 1400, 'rgba(255,250,225,A)', 0.55); },
  fog(t, s, b) { for (const p of PART) { const age = (t * 0.15 + p.ph) % 1, x = p.x * W + Math.sin(t + p.ph * 9) * 30, y = H - age * H * 1.1; bg.fillStyle = `rgba(240,240,240,${0.12 * (1 - age)})`; bg.beginPath(); bg.arc(x, y, 30 + p.z * 60, 0, 7); bg.fill(); } },
  edge(t, s, b) { },
  window(t, s, b) { windowFX(bg, t, s, b, 0); },
  eyes(t, s, b) { },
  shadow(t, s, b) { windowFX(bg, t, s, b, 1); },
  mud(t, s, b) { }, door(t, s, b) { },
};
const FXF = {
  fog(t, s, b) { // fog thickens until he can't see his own hands
    const a = s.hands ? lerp(0.35, 0.97, es(t, TL.T.hands - 0.2, TL.T.hands + 1.2)) : lerp(0.15, 0.4, seg(t, TL.T.heat, TL.T.hands));
    fogLayer(fg, t, a, '232,232,228'); },
  edge(t, s, b) { fogLayer(fg, t, lerp(0.6, 0.05, es(t, TL.T.lifts - 0.3, TL.T.lifts + 1.5)), '232,232,228'); },
  sunboat(t, s, b) { fg.fillStyle = 'rgba(255,252,235,.12)'; fg.fillRect(0, 0, W, H); },
  stilts(t, s, b) { fogLayer(fg, t, 0.06, '235,230,220'); },
  eyes(t, s, b) { glow(fg, 540, 2000, 1200, 'rgba(255,160,70,A)', 0.18); },
  window(t, s, b) { }, shadow(t, s, b) { },
};
function OVER(c, t, s) { if (s.act === 'dread') { const a = 1 - seg(t, s.a, s.a + 0.15); if (a > 0) { c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, W, H); } } }
