// "What If You Were the Last Person on Earth" — shot plan. MAKE(V, WD) -> { shots, caps, labels, push, sfx, amb, T, dur }.
// V: { l01: {s, e}, ... }  WD: { l01: [{w, a, b}, ...] } (script words with narration timing). Runs in the browser and in node (sound cues).
function MAKE(V, WD) {
  const id = (i) => 'l' + String(i).padStart(2, '0');
  const S = (i) => V[id(i)].s, E = (i) => V[id(i)].e;
  const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
  const wd = (i, k) => { const L = WD[id(i)]; return L[Math.max(0, Math.min(L.length - 1, k < 0 ? L.length + k : k))].a; };
  const wq = (i, w, nth = 0) => { const L = WD[id(i)]; let c = 0; for (const x of L) if (norm(x.w) === norm(w)) { if (c === nth) return x.a; c++; } console.warn('word not found', i, w, nth); return L[0].a; };
  const we = (i, w, nth = 0) => { const L = WD[id(i)]; let c = 0; for (const x of L) if (norm(x.w) === norm(w)) { if (c === nth) return x.b; c++; } return L[L.length - 1].b; };
  const r3 = (x) => +(+x).toFixed(3);
  // ---- plate anchors: [px, py(feet), h(Bo height as fraction of plate height)] ----
  const G = {
    '01_mannequin': [0.2, 1.0, 0.62], '02_city_morning': [0.56, 0.88, 0.27], '03_highway': [0.4, 0.95, 0.42], '04_hotel': [0.55, 0.97, 0.56],
    '05_supermarket_doors': [0.5, 0.95, 0.5], '06_checkout': [0.45, 0.98, 0.56], '07_noon_city': [0.18, 1.04, 0.55], '08_empty_room': [0.28, 0.86, 0.44],
    '09_phone_night': [0.42, 0.93, 0.55], '10_blackout': [0.16, 1.08, 0.55], '11_dark_kitchen': [0.38, 0.98, 0.6], '12_tap': [0.38, 1.14, 0.78],
    '13_rotten_market': [0.5, 0.97, 0.5], '14_doors': [0.5, 0.97, 0.5], '15_home_cat': [0.36, 0.96, 0.44], '16_pavement': [0.52, 0.95, 0.46],
    '17_birthday': [0.42, 0.98, 0.48], '18_dinner': [0.42, 0.9, 0.42], '19_pharmacy': [0.45, 0.96, 0.5], '20_stairs': [0.5, 0.96, 0.45],
    '21_dead_cars': [0.42, 0.95, 0.42], '22_mall_deer': [0.35, 0.95, 0.36], '23_stars': [0.3, 1.08, 0.5], '24_far_light': [0.24, 1.1, 0.62],
    '25_run_road': [0.4, 0.93, 0.36], '26_lamp': [0.56, 0.95, 0.42], '27_writing': [0.5, 0.9, 0.2], '28_queue': [0.5, 0.96, 0.5], '29_sunrise': [0.33, 1.07, 0.56],
  };
  const at = (img, dx = 0, dy = 0, hk = 1) => ({ px: G[img][0] + dx, py: G[img][1] + dy, h: G[img][2] * hk });
  // camera helpers: wide plate view, or framed on Bo's anchor (body centre)
  const WIDE = (z0 = 1.0, z1 = 1.06, x0 = 0.5, y0 = 0.5, x1 = x0, y1 = y0) => [[x0, y0, z0], [x1, y1, z1]];
  const ON = (img, z0, z1, dx = 0, dy = 0, dx1 = dx, dy1 = dy) => { const [px, py, h] = G[img]; const cy = py - h * 0.55; return [[px + dx, cy + dy, z0], [px + dx1, cy + dy1, z1]]; };
  const FACE = (img, z0, z1, dx = 0, dx1 = dx) => { const [px, py, h] = G[img]; const cy = py - h * 0.78; return [[px + dx, cy, z0], [px + dx1, cy, z1]]; };
  // expressions
  const JOY = { smile: 1, mouth: 0.6, brow: 0 }, GRIN = { smile: 1, mouth: 0, brow: 0 }, SAD = { smile: -0.6, mouth: 0, brow: 1, look: [0, 0.5] }, WOW = { mouth: 0.75, open: 1.15, brow: 0.6, smile: 0 };
  const CRY = { cry: 1, smile: -0.9, brow: 1.3, open: 0.45, mouth: 0 }, CALM = { smile: 0.3, mouth: 0, brow: 0.2, open: 1 }, HOPE = { smile: 0.5, mouth: 0, brow: 0.7, open: 1.1 }, FLAT = { smile: 0, mouth: 0, brow: 0, open: 0.75 };
  const SHOTS = [], CAPS = [], LABELS = [], PUSH = [], SFX = [], AMB = [], MUS = [];
  let cur = 0;
  const go = (b, img, cam, o = {}) => { const a = cur, D = b - a; const s = Object.assign({ a: r3(a), b: r3(b), img, cam }, o); for (const k of ['bo', 'cat']) if (typeof s[k] === 'function') s[k] = s[k](D, a); SHOTS.push(s); cur = b; return s; };
  const lab = (t, text) => LABELS.push({ t: r3(t), text });
  const X = (name, t, vol = 0.5, extra = '') => SFX.push([name, r3(t), vol, extra]);
  const amb = (name, a, b, vol, fi = 0.5, fo = 0.5) => AMB.push({ name, a: r3(a), b: r3(b), vol, fi, fo });
  const mus = (name, t, vol = 0.5) => MUS.push([name, r3(t), vol]);
  const T = { title: 2.4 };
  // ---- canvas FX helpers ----
  const lampGlow = (px, py, r, col = 'rgba(255,190,110,A)', a = 0.8) => (c, t, b, P) => { const [x, y] = P(px, py); const f = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 3.3); glow(c, x, y, r * b.dw, col, a * f); glow(c, x, y, r * 0.3 * b.dw, 'rgba(255,240,200,A)', a * f); };
  const Zs = (c, t, x, y, a = 1) => { for (let k = 0; k < 3; k++) { const p = (t * 0.45 + k / 3) % 1; bigText(c, x + p * 90 + Math.sin(p * 6) * 12, y - p * 160, 'Z', 40 + p * 40, '#e8ecff', a * (1 - p) * Math.min(1, p * 5)); } };
  const notes = (c, t, x, y, a = 1) => { for (let k = 0; k < 4; k++) { const p = (t * 0.5 + k / 4) % 1; bigText(c, x + Math.sin(p * 7 + k) * 60 + k * 20, y - p * 220, k % 2 ? '♪' : '♫', 60, '#ffe7a3', a * (1 - p) * Math.min(1, p * 5)); } };
  const pop = (c, t, t0, x, y, txt, size = 64, col = '#ffffff', dur = 1.1, rot = 0) => { const d = t - t0; if (d < 0 || d > dur) return; const k = 1 + 0.5 * Math.max(0, 1 - d / 0.15); c.save(); c.translate(x, y); c.rotate(rot); bigText(c, 0, 0, txt, size, col, Math.min(1, (dur - d) / 0.25), k); c.restore(); };
  const lower3 = (c, t, t0, t1, l1, l2) => { const u = es(t, t0, t0 + 0.4) * (1 - es(t, t1 - 0.4, t1)); if (u <= 0) return; c.save(); c.globalAlpha = u; c.translate(lerp(-500, 0, u), 0); c.fillStyle = 'rgba(10,12,20,.82)'; c.beginPath(); c.roundRect(70, 640, 720, 130, 18); c.fill(); c.fillStyle = '#ffd34d'; c.fillRect(70, 640, 12, 130); c.font = '900 52px Inter'; c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(l1, 110, 685); c.font = '700 30px Inter'; c.fillStyle = '#b9c3d6'; c.fillText(l2, 110, 738); c.restore(); };
  const boxNum = (c, x, y, txt, sub, k = 1, col = '#ffd34d') => { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = 'rgba(10,12,20,.82)'; c.beginPath(); c.roundRect(-190, -95, 380, 190, 26); c.fill(); c.strokeStyle = col; c.lineWidth = 6; c.stroke(); c.font = '900 92px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(txt, 0, -12); c.font = '800 28px Inter'; c.fillStyle = '#d7dbe6'; c.fillText(sub, 0, 58); c.restore(); };
  const flash = (c, t, t0, a = 0.85, d = 0.25, col = '255,255,255') => { const u = t - t0; if (u < 0 || u > d) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(${col},${a * (1 - u / d)})`; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); };
  const zap = (x, y, s, t) => { let g = ''; const r = rng(((t * 30) | 0) + 3); for (let k = 0; k < 7; k++) { const a0 = r() * 6.28; let px = x + Math.cos(a0) * 60 * s, py = y + Math.sin(a0) * 60 * s, d = `M ${n(px)} ${n(py)}`; for (let j = 0; j < 4; j++) { px += Math.cos(a0) * 45 * s + (r() - 0.5) * 50 * s; py += Math.sin(a0) * 45 * s + (r() - 0.5) * 50 * s; d += ` L ${n(px)} ${n(py)}`; } g += `<path d="${d}" stroke="#fff6a0" stroke-width="${n(9 * s)}" fill="none" stroke-linejoin="round"/><path d="${d}" stroke="#7fd3ff" stroke-width="${n(4 * s)}" fill="none"/>`; } return g; };
  // simple SVG props in plate space
  const carSVG = (x, y, s, t, spin) => { const wh = (cx) => `<g transform="translate(${n(cx)},${n(y - 30 * s)}) rotate(${n(spin)})"><circle r="${n(44 * s)}" fill="#22232b" stroke="#1b1936" stroke-width="${n(5 * s)}"/><circle r="${n(20 * s)}" fill="#c9ccd6"/><rect x="${n(-4 * s)}" y="${n(-20 * s)}" width="${n(8 * s)}" height="${n(40 * s)}" fill="#7d8190"/></g>`;
    return `<path d="M ${n(x - 260 * s)} ${n(y - 40 * s)} L ${n(x - 250 * s)} ${n(y - 110 * s)} Q ${n(x - 120 * s)} ${n(y - 130 * s)} ${n(x - 60 * s)} ${n(y - 180 * s)} L ${n(x + 90 * s)} ${n(y - 180 * s)} Q ${n(x + 150 * s)} ${n(y - 130 * s)} ${n(x + 250 * s)} ${n(y - 115 * s)} L ${n(x + 265 * s)} ${n(y - 40 * s)} Z" fill="#e63b3b" stroke="#1b1936" stroke-width="${n(6 * s)}" stroke-linejoin="round"/><path d="M ${n(x - 40 * s)} ${n(y - 172 * s)} L ${n(x + 80 * s)} ${n(y - 172 * s)} L ${n(x + 120 * s)} ${n(y - 128 * s)} L ${n(x - 70 * s)} ${n(y - 128 * s)} Z" fill="#a9dcff" stroke="#1b1936" stroke-width="${n(5 * s)}"/>` + wh(x - 150 * s) + wh(x + 160 * s); };
  const carFront = (x, y, s) => `<path d="M ${n(x - 260 * s)} ${n(y - 40 * s)} L ${n(x - 250 * s)} ${n(y - 120 * s)} L ${n(x + 255 * s)} ${n(y - 120 * s)} L ${n(x + 265 * s)} ${n(y - 40 * s)} Z" fill="#e63b3b" stroke="#1b1936" stroke-width="${n(6 * s)}" stroke-linejoin="round"/><circle cx="${n(x + 225 * s)}" cy="${n(y - 85 * s)}" r="${n(14 * s)}" fill="#fff3b0" stroke="#1b1936" stroke-width="${n(4 * s)}"/>`;
  const papers = (x, y, s, d) => { let g = ''; for (let k = 0; k < 7; k++) { const u = Math.max(0, d - k * 0.05), vx = (k - 3) * 70, vy = -420 + (k % 3) * 60; const px = x + vx * u * s, py = y - 300 * s + (vy * u + 260 * u * u) * s; g += `<g transform="translate(${n(px)},${n(py)}) rotate(${n(u * 300 * (k % 2 ? 1 : -1))})"><rect x="${n(-26 * s)}" y="${n(-34 * s)}" width="${n(52 * s)}" height="${n(68 * s)}" fill="#fff" stroke="#1b1936" stroke-width="${n(3 * s)}"/><path d="M ${n(-16 * s)} ${n(-14 * s)} h ${n(32 * s)} M ${n(-16 * s)} 0 h ${n(32 * s)} M ${n(-16 * s)} ${n(14 * s)} h ${n(22 * s)}" stroke="#7a8aa6" stroke-width="${n(3 * s)}"/></g>`; } return g; };
  const stack = (x, y, s) => { const C = ['#f2b134', '#e5554f', '#58a4e0', '#7bc96f', '#c58be0']; let g = ''; for (let k = 0; k < 5; k++) g += `<rect x="${n(x - (60 - k * 4) * s)}" y="${n(y - (k + 1) * 46 * s)}" width="${n((120 - k * 8) * s)}" height="${n(44 * s)}" rx="${n(6 * s)}" fill="${C[k]}" stroke="#1b1936" stroke-width="${n(4 * s)}"/>`; return g; };
  const dog = (x, y, s, d) => `<g transform="translate(${n(x)},${n(y)}) scale(${n(s)})"><ellipse cx="0" cy="-60" rx="70" ry="34" fill="#c89458" stroke="#1b1936" stroke-width="5"/><circle cx="66" cy="-96" r="34" fill="#c89458" stroke="#1b1936" stroke-width="5"/><ellipse cx="50" cy="-120" rx="12" ry="24" fill="#8a5a2e" stroke="#1b1936" stroke-width="4"/><circle cx="76" cy="-100" r="5" fill="#17152e"/><circle cx="98" cy="-90" r="7" fill="#17152e"/>${[-45, -20, 25, 50].map((lx, i) => `<rect x="${lx - 8}" y="-40" width="16" height="40" rx="7" fill="#a87640" stroke="#1b1936" stroke-width="4" transform="rotate(${n(Math.sin(d * 18 + i * 1.6) * 25)} ${lx} -40)"/>`).join('')}<path d="M -66 -70 Q -100 -${n(100 + 10 * Math.sin(d * 20))} -96 -110" stroke="#1b1936" stroke-width="10" fill="none" stroke-linecap="round"/></g>`;
  const cake = (x, y, s, lit, t) => `<g transform="translate(${n(x)},${n(y)}) scale(${n(s)})"><ellipse cx="0" cy="0" rx="150" ry="26" fill="#e8e3da" stroke="#1b1936" stroke-width="5"/><rect x="-110" y="-110" width="220" height="104" rx="18" fill="#f2d6a8" stroke="#1b1936" stroke-width="5"/><path d="M -110 -84 Q -80 -60 -55 -84 Q -27 -60 0 -84 Q 27 -60 55 -84 Q 80 -60 110 -84 L 110 -96 Q 110 -110 92 -110 L -92 -110 Q -110 -110 -110 -96 Z" fill="#fff" stroke="#1b1936" stroke-width="4"/><rect x="-8" y="-170" width="16" height="62" rx="4" fill="#9fd3ff" stroke="#1b1936" stroke-width="4"/>${lit > 0 ? `<path d="M 0 -176 C -14 -192 -7 -214 0 ${n(-228 - 6 * Math.sin(t * 20))} C 7 -214 14 -192 0 -176 Z" fill="#ffb347" opacity="${n(lit)}"/><path d="M 0 -180 C -6 -190 -3 -200 0 -206 C 3 -200 6 -190 0 -180 Z" fill="#fff3b0" opacity="${n(lit)}"/>` : `<path d="M 0 -178 Q -14 -210 6 -240 Q 22 -270 0 -300" stroke="#cfd3da" stroke-width="6" fill="none" opacity="${n(0.6)}"/>`}</g>`;
  const tag = (x, y, s, l1, l2) => `<g transform="translate(${n(x)},${n(y)}) scale(${n(s)}) rotate(-6)"><rect x="-120" y="-62" width="240" height="124" rx="14" fill="#fff" stroke="#e0383e" stroke-width="10"/><rect x="-120" y="-62" width="240" height="44" rx="10" fill="#e0383e"/><text x="0" y="-32" font-family="Inter" font-weight="800" font-size="22" text-anchor="middle" fill="#fff">${l1}</text><text x="0" y="34" font-family="Inter" font-weight="900" font-size="46" text-anchor="middle" fill="#1b1936">${l2}</text></g>`;
  const wordTag = (x, y, s, txt) => `<g transform="translate(${n(x)},${n(y)}) scale(${n(s)})"><path d="M -110 -46 L 110 -46 L 110 26 L 16 26 L 0 50 L -16 26 L -110 26 Z" fill="#ffd34d" stroke="#1b1936" stroke-width="6" stroke-linejoin="round"/><text x="0" y="5" font-family="Inter" font-weight="900" font-size="48" text-anchor="middle" fill="#1b1936">${txt}</text></g>`;
  const bird = (x, y, s, t) => `<path d="M ${n(x - 30 * s)} ${n(y)} Q ${n(x - 14 * s)} ${n(y - (14 + 12 * Math.sin(t * 14)) * s)} ${n(x)} ${n(y)} Q ${n(x + 14 * s)} ${n(y - (14 + 12 * Math.sin(t * 14)) * s)} ${n(x + 30 * s)} ${n(y)}" stroke="#1b1936" stroke-width="${n(5 * s)}" fill="none" stroke-linecap="round"/>`;
  // =====================================================================================
  // TITLE + COLD OPEN (day 41, the mannequin)
  go(T.title, '02_city_morning', WIDE(1.0, 1.08), { bo: [[0, { ...at('02_city_morning', 0, 0, 0.6), back: 1, aL: 6, aR: 6 }]] });
  X('wind', 0, 0.35); mus('note', 0.15, 0.45);
  lab(S(1), 'DAY 41');
  go(wq(1, 'I'), '01_mannequin', WIDE(1.0, 1.08, 0.48, 0.55), { bo: [[0, { ...at('01_mannequin'), face: 0.6, look: [1, -0.2], ...CALM }]] });
  go(wq(1, 'to'), '01_mannequin', ON('01_mannequin', 1.35, 1.45, 0.1), { bo: (D) => [[0, { ...at('01_mannequin'), face: 0.7, look: [1, -0.3], ...JOY, talk: 1, aR: 150, 'aR~': [18, 2.2] }], [D - 0.3, { aR: 150 }]] });
  go(wq(1, 'And'), '01_mannequin', WIDE(1.5, 1.6, 0.6, 0.5), { bo: [[0, { ...at('01_mannequin', -0.04), face: 0.7, look: [1, -0.3], ...JOY, aR: 120 }]] });
  go(E(1) + 0.5, '01_mannequin', FACE('01_mannequin', 1.9, 2.15, 0.05), { bo: (D) => [[0, { ...at('01_mannequin'), face: 0.6, look: [1, -0.3], ...HOPE }], [D * 0.55, { ...HOPE }], [D * 0.8, { smile: 0, brow: 0.9, open: 0.9 }]] });
  // l02 — the empty city
  go(wq(2, 'And'), '02_city_morning', WIDE(1.25, 1.0, 0.5, 0.6, 0.5, 0.55), { bo: (D) => [[0, { ...at('02_city_morning', -0.08, 0, 0.8), wk: 0.9, face: 0.3, ...CALM }], [D, { px: G['02_city_morning'][0] + 0.02 }]] });
  go(E(2) + 0.35, '02_city_morning', ON('02_city_morning', 2.2, 2.35, 0.02), { bo: [[0, { ...at('02_city_morning', 0.02, 0, 0.8), face: 0, ...CALM, 'face~': [0.6, 1.6], talk: 1 }]] });
  // l03 — DAY 1 joy
  lab(S(3), 'DAY 1');
  go(E(3) + 0.3, '02_city_morning', ON('02_city_morning', 1.9, 1.7, 0.02), { bo: (D) => [[0, { ...at('02_city_morning', 0.02, 0, 0.8), ...GRIN, aL: 20, aR: 20 }], [0.5, { ...JOY, aL: 140, aR: 140, 'py~': [0.06, 2.2] }]] });
  mus('joy', S(3) + 0.3, 0.55);
  // l04 — everyone gone
  go(wq(4, 'and'), '15_home_cat', WIDE(1.2, 1.28, 0.45, 0.6), { grade: 'brightness(1.05) saturate(0.9)', bo: [[0, { ...at('15_home_cat'), ...FLAT, open: 0.3, aL: 200, 'aL~': [8, 2], aR: 10 }], [0.7, { open: 0.7 }]] });
  go(wq(4, 'No'), '02_city_morning', WIDE(1.0, 1.08, 0.5, 0.5), { bo: [[0, { ...at('02_city_morning', 0, 0, 0.7), ...WOW, 'face~': [0.8, 0.7] }]] });
  go(wq(4, 'No', 1), '03_highway', WIDE(1.25, 1.32, 0.52, 0.6), { bo: [[0, { ...at('03_highway'), ...JOY, aL: 95, aR: 95 }]] });
  go(wq(4, 'No', 2), '02_city_morning', ON('02_city_morning', 1.6, 1.75, -0.1), { bo: [[0, { ...at('02_city_morning', -0.1, 0, 0.8), ...JOY, aL: 150, 'aL~': [30, 2.4], aR: 150, 'aR~': [30, 2.4, 3.1], 'tilt~': [6, 1.2] }]] });
  go(wq(4, 'No', 3), '02_city_morning', ON('02_city_morning', 1.6, 1.75, 0.1), { bo: [[0, { ...at('02_city_morning', 0.1, 0, 0.8), ...JOY, aL: 30, aR: 30 }], [0.2, { aL: 145, aR: 145 }]], svgF: (t, b, P, d) => papers(...P(G['02_city_morning'][0] + 0.1, G['02_city_morning'][1]), b.dh / 700, Math.max(0, d - 0.2)) });
  X('whoosh', wq(4, 'No', 3) + 0.2, 0.4);
  go(E(4) + 0.35, '02_city_morning', ON('02_city_morning', 1.7, 1.85, 0, -0.02), { bo: [[0, { ...at('02_city_morning', 0, -0.02, 0.8), tilt: -90, ...JOY, mouth: 0, aL: 40, 'aL~': [45, 1.4], aR: 40, 'aR~': [45, 1.4], shadow: 0 }]] });
  // l05 — car / ice cream / bed
  const carT0 = S(5) - 0.1;
  go(wq(5, 'I', 1), '02_city_morning', [[0.2, 0.62, 1.5], [0.8, 0.62, 1.5]], { shake: 0.8, grade: 'saturate(1.1) contrast(1.08)',
    svgF: (t, b, P, d) => { const s = b.dh / 1100, x = lerp(-500, 2400, (t - carT0) / (wq(5, 'I', 1) - carT0)), y = 930; return `<g filter="url(#lit)">${carSVG(x, y, s, t, t * 900)}${BO({ x: x - 10 * s, y: y + 10 * s, s: s * 0.72, hd: 1, ...JOY, aL: 140, aR: 150, sit: 1, tt: t, face: 0.5 })}${carFront(x, y, s)}</g>`; },
    fxF: (c, t) => { c.save(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; for (let k = 0; k < 14; k++) { const yy = 560 + k * 26, xx = ((t * 2600 + k * 397) % 2400) - 300; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx - 180, yy); c.stroke(); } c.restore(); } });
  X('engine', carT0, 0.55);
  go(wq(5, 'I', 2), '04_hotel', ON('04_hotel', 1.5, 1.62, -0.12), { bo: [[0, { ...at('04_hotel', -0.12), ...GRIN, open: 0.06, blink: 0, prop: 'cone', aR: 155, propL: 'cone', aL: 140, 'head~': [5, 0.8] }]] });
  go(E(5) + 0.3, '04_hotel', WIDE(1.15, 1.22, 0.35, 0.55), { bo: [[0, { px: 0.17, py: 0.8, h: 0.42, ...JOY, aL: 140, aR: 140, 'py~': [0.12, 1.6], 'aL~': [15, 1.6], 'aR~': [15, 1.6] }]] });
  for (let k = 0; k < 4; k++) X('boing', wq(5, 'I', 2) + 0.35 + k * 0.625, 0.35);
  // l06 — asleep smiling
  go(wq(6, 'That'), '04_hotel', [[0.2, 0.68, 1.6], [0.2, 0.68, 1.75]], { grade: 'brightness(0.62) saturate(0.85) sepia(0.2)', look: { m: [0.6, 0.6, 0.72] },
    bo: [[0, { px: 0.3, py: 0.69, h: 0.36, tilt: -90, smile: 0.9, open: 0.05, blink: 0, aL: 20, aR: 20, shadow: 0, 'sqy~': [0.015, 0.25] }]], fxF: (c, t, b, P) => { const [x, y] = P(0.14, 0.62); Zs(c, t, x, y); } });
  go(E(6) + 0.6, '04_hotel', [[0.2, 0.68, 1.75], [0.2, 0.68, 1.85]], { grade: 'brightness(0.55) saturate(0.8) sepia(0.2)', look: { m: [0.55, 0.55, 0.68] }, fout: 0.7,
    bo: [[0, { px: 0.3, py: 0.69, h: 0.36, tilt: -90, smile: 0.9, open: 0.05, blink: 0, aL: 20, aR: 20, shadow: 0 }]], fxF: (c, t, b, P) => { const [x, y] = P(0.14, 0.62); Zs(c, t, x, y); } });
  // =====================================================================================
  // DAY 2 — supermarket, money on the counter, noon
  lab(S(7), 'DAY 2'); mus('mid', S(7) - 0.3, 0.35);
  go(wq(7, 'The', 1), '05_supermarket_doors', WIDE(1.0, 1.12, 0.5, 0.6), { fin: 0.5, bo: (D) => [[0, { ...at('05_supermarket_doors', 0.25, 0.06, 1.3), wk: 0.9, face: -0.3, ...CALM }], [D, { ...at('05_supermarket_doors', 0.04, 0.01, 1.05) }]] });
  go(E(7) + 0.35, '05_supermarket_doors', ON('05_supermarket_doors', 1.6, 1.7, 0.0), { bo: [[0, { ...at('05_supermarket_doors'), back: 1 }], [0.5, { back: 0, face: -0.6, look: [-1, -0.5], ...WOW }], [1.6, { ...CALM, face: 0, look: [0, 0] }]] });
  X('door', wq(7, 'The', 1) + 0.2, 0.4);
  go(wq(8, 'I'), '06_checkout', WIDE(1.0, 1.08, 0.5, 0.55), { bo: (D) => [[0, { ...at('06_checkout', 0.3, 0, 0.8), wk: 0.9, face: -0.4, ...CALM }], [D, { ...at('06_checkout', 0.1, 0, 0.85) }], [D * 0.55, { 'face~': [0.5, 0.9] }]] });
  go(wq(8, 'And'), '06_checkout', ON('06_checkout', 1.3, 1.4, 0.05), { bo: [[0, { ...at('06_checkout', 0.05), ...GRIN, aL: 70, aR: 70 }]], svgF: (t, b, P) => { const [x, y] = P(G['06_checkout'][0] + 0.05, G['06_checkout'][1] - G['06_checkout'][2] * 0.3); return `<g filter="url(#lit)">${stack(x, y, b.dh / 1000)}</g>`; } });
  go(wq(8, 'I', 3), '06_checkout', ON('06_checkout', 1.3, 1.36, 0.05), { bo: (D) => [[0, { ...at('06_checkout', 0.05), ...FLAT, aL: 10, aR: 10, look: [0.6, 0.6] }], [D * 0.5, { look: [-0.4, 0.2], brow: 0.6 }]] });
  go(E(8) + 0.4, '06_checkout', ON('06_checkout', 1.6, 1.7, 0.1, 0.05), { bo: (D) => [[0, { ...at('06_checkout', 0.02), ...CALM, prop: 'note', aR: 60, face: 0.4, look: [1, 0.7] }], [D * 0.6, { aR: 75, propA: 1 }], [D * 0.75, { prop: '', aR: 15, face: -0.5, look: [-1, 0], brow: 0.7 }]] });
  go(wq(9, 'I', 1), '06_checkout', ON('06_checkout', 1.8, 1.9, 0.0), { bo: [[0, { ...at('06_checkout', 0.0), face: 0.5, look: [0.8, 0.8], ...SAD, smile: 0.1 }]] });
  go(E(9) + 0.5, '06_checkout', WIDE(1.1, 1.25, 0.55, 0.62), { bo: (D) => [[0, { ...at('06_checkout', -0.02, 0, 0.9), face: -0.5, wk: 0.7, ...SAD }], [D, { ...at('06_checkout', -0.4, 0, 0.9) }]] });
  // l10/l11 — noon, the call to prayer never comes
  go(wq(10, 'I'), '07_noon_city', WIDE(1.0, 1.1, 0.55, 0.45), { bo: [[0, { ...at('07_noon_city', 0, 0, 0.8), back: 1, aL: 8, aR: 8 }]], ui: (c, t) => { const u = es(t, S(10) + 0.4, S(10) + 0.8); if (u > 0) boxNum(c, 1600, 210, '12:05', 'NOON', 0.8 + 0.2 * u); } });
  go(wq(10, 'Noon'), '07_noon_city', ON('07_noon_city', 1.4, 1.55, 0.02), { bo: [[0, { ...at('07_noon_city'), face: 0.7, look: [1, -0.4], ...CALM }], [1.0, { brow: 0.6, smile: 0 }]] });
  go(wq(10, 'and'), '07_noon_city', FACE('07_noon_city', 1.9, 2.0, 0.03), { bo: [[0, { ...at('07_noon_city'), face: 0.7, look: [1, -0.4], ...CALM, smile: 0, brow: 0.6, 'head~': [5, 0.4] }]], ui: (c, t) => boxNum(c, 1600, 210, '12:05', 'NOON', 0.8) });
  go(E(10) + 0.5, '07_noon_city', WIDE(1.5, 1.85, 0.7, 0.4, 0.72, 0.35), { ui: (c, t) => boxNum(c, 1600, 210, '12:05', 'NOON', 0.8) });
  X('tick', wq(10, 'never') + 0.5, 0.25); X('tick', wq(10, 'never') + 1.5, 0.25);
  go(wq(11, 'five'), '07_noon_city', FACE('07_noon_city', 1.8, 1.9, 0.03), { bo: [[0, { ...at('07_noon_city'), face: 0.6, look: [1, -0.3], ...CALM, smile: 0, brow: 0.5 }]] });
  go(wq(11, 'since'), '07_noon_city', WIDE(1.0, 1.1, 0.45, 0.45), { bo: [[0, { ...at('07_noon_city', 0, 0, 0.8), back: 1 }]], svgF: (t, b, P, d) => bird(...P(0.3 + d * 0.05, 0.2), b.dh / 900, t) + bird(...P(0.36 + d * 0.05, 0.24), b.dh / 1100, t + 0.3) });
  go(wq(11, 'And'), '07_noon_city', ON('07_noon_city', 1.5, 1.6, 0.03), { bo: [[0, { ...at('07_noon_city'), face: 0.3, look: [0, 0.8], head: -6, smile: 0.2, brow: 0.7, aR: 200 }]] });
  go(wq(11, 'every'), '07_noon_city', FACE('07_noon_city', 2.0, 2.15, 0.05), { bo: (D) => [[0, { ...at('07_noon_city'), face: 0.5, look: [0.6, -0.2], ...CALM, brow: 0.6 }], [D * 0.6, { look: [0.2, 0.3], smile: 0.1 }]] });
  go(wq(11, 'There'), '07_noon_city', WIDE(1.25, 1.12, 0.6, 0.45), { bo: [[0, { ...at('07_noon_city', 0, 0, 0.8), back: 1 }]], svgF: (t, b, P, d) => bird(...P(0.55 + d * 0.05, 0.22), b.dh / 1000, t) });
  go(E(11) - 0.2, '07_noon_city', FACE('07_noon_city', 2.4, 2.6, 0.05), { bo: (D) => [[0, { ...at('07_noon_city'), face: 0.2, look: [0.3, 0.2], ...SAD, cry: 0.15 }], [D, { cry: 0.35 }]] });
  go(E(11) + 0.8, '07_noon_city', WIDE(1.6, 1.0, 0.5, 0.5), { bo: [[0, { ...at('07_noon_city', 0, 0, 0.8), back: 1 }]] });
  // l12 — the quiet
  go(wq(12, 'Not'), '16_pavement', WIDE(1.05, 1.15), { bo: [[0, { ...at('16_pavement'), ...FLAT, face: 0.3 }]] });
  go(wq(12, 'Not', 1), '16_pavement', ON('16_pavement', 1.6, 1.65), { bo: [[0, { ...at('16_pavement'), ...FLAT, smile: -0.2, aL: 45, aR: 45, 'face~': [0.5, 1.8] }]] });
  go(wq(12, 'The', 1), '16_pavement', ON('16_pavement', 1.6, 1.65, 0.03), { grade: 'brightness(1.1) saturate(1.1) sepia(0.25)', bo: [[0, { ...at('16_pavement', 0.03), ...FLAT, smile: -0.2, aR: 150, 'aR~': [20, 3], 'face~': [0.5, 1.8] }]] });
  go(E(12) + 0.9, '16_pavement', FACE('16_pavement', 1.8, 2.6), { grade: (t) => `saturate(${n(1 - 0.8 * es(t, wq(12, 'The', 1), E(12) + 0.6))}) brightness(0.9)`, bo: [[0, { ...at('16_pavement'), ...WOW, mouth: 0, open: 1.1, brow: 1, look: [0, 0] }]] });
  // =====================================================================================
  // THE EXPERIMENT (Wilson 2014)
  mus('tense', S(13) - 0.4, 0.3);
  const ROOM = '08_empty_room', BTN = [0.4, 0.86];
  go(wq(13, 'named'), ROOM, WIDE(1.15, 1.2, 0.5, 0.5), { ui: (c, t) => lower3(c, t, S(13) + 0.6, wq(14, 'He') + 0.4, 'TIMOTHY WILSON, 2014', 'the "just think" experiment') });
  go(wq(13, 'ran'), ROOM, WIDE(1.0, 1.08), { bo: (D) => [[0, { ...at(ROOM, 0.32, 0, 0.95), wk: 0.8, face: -0.4, ...CALM }], [D, { ...at(ROOM, 0.12, 0, 0.95) }]], ui: (c, t) => lower3(c, t, S(13) + 0.6, wq(14, 'He') + 0.4, 'TIMOTHY WILSON, 2014', 'the "just think" experiment') });
  go(wq(14, 'No'), ROOM, WIDE(1.08, 1.14), { bo: [[0, { ...at(ROOM), sit: 1, ...CALM, face: 0.2 }]], ui: (c, t) => lower3(c, t, S(13) + 0.6, wq(14, 'He') + 0.4, 'TIMOTHY WILSON, 2014', 'the "just think" experiment') });
  const timer = (c, t) => { const u = es(t, wq(14, 'Just'), wq(14, 'Just') + 0.3); if (u <= 0) return; const left = Math.max(0, 900 - (t - wq(14, 'Just')) * 9); boxNum(c, 1600, 200, `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(Math.floor(left % 60)).padStart(2, '0')}`, '15 MINUTES', 0.75 * u); };
  go(wq(14, 'Just'), ROOM, ON(ROOM, 1.4, 1.48), { bo: [[0, { ...at(ROOM), sit: 1, ...FLAT, aL: 30, aR: 30, 'aR~': [12, 2.5] }], [0.9, { face: -0.4, aR: 10, smile: -0.2 }]] });
  go(wq(14, 'and'), ROOM, ON(ROOM, 1.3, 1.4), { bo: [[0, { ...at(ROOM), sit: 1, ...FLAT, look: [0.5, 0.5], 'head~': [4, 0.3] }]], ui: timer });
  go(E(14) + 0.4, ROOM, [[BTN[0], BTN[1] - 0.12, 2.2], [BTN[0], BTN[1] - 0.12, 2.6]], { ui: timer, fxB: (c, t, b, P) => { const [x, y] = P(BTN[0], BTN[1] - 0.17); glow(c, x, y, 160, 'rgba(255,60,60,A)', 0.35 + 0.25 * Math.sin(t * 6)); } });
  const ZAP1 = wq(15, 'painful');
  go(wq(15, 'They', 2), ROOM, ON(ROOM, 1.45, 1.5), { shake: (t) => (t > ZAP1 && t < ZAP1 + 0.5 ? 3 : 0),
    bo: (D, a) => [[0, { ...at(ROOM), sit: 1, ...CALM, face: 0.4, look: [1, 0.6], aR: 30 }], [ZAP1 - a - 0.4, { aR: 55 }], [ZAP1 - a, { ...WOW, aR: 160, aL: 160, sqy: 1.08, 'tilt~': [4, 12] }], [ZAP1 - a + 0.6, { sqy: 1, 'tilt~': [0, 1], aR: 20, aL: 20, open: 0.5, mouth: 0, smile: -0.4, brow: 0.8 }]],
    svgF: (t, b, P) => (t > ZAP1 && t < ZAP1 + 0.55 ? zap(...P(G[ROOM][0], G[ROOM][1] - G[ROOM][2] * 0.6), b.dh / 900, t) : ''), ui: (c, t) => { timer(c, t); flash(c, t, ZAP1, 0.7, 0.3, '200,230,255'); } });
  X('zap', ZAP1, 0.5);
  go(wq(15, 'They', 3), ROOM, FACE(ROOM, 2.0, 2.1), { bo: [[0, { ...at(ROOM), sit: 1, open: 0.55, smile: -0.4, brow: 0.9, look: [0.4, 0.4], 'head~': [3, 0.4] }]], ui: timer });
  go(E(15) + 0.3, ROOM, ON(ROOM, 1.45, 1.5), { bo: [[0, { ...at(ROOM), sit: 1, ...FLAT, smile: -0.3, prop: 'note', aR: 70, 'face~': [0.6, 1.6] }]], ui: timer });
  const MEN = (c, t) => { const u = es(t, S(16), S(16) + 0.3); if (u <= 0) return; c.save(); c.globalAlpha = u; c.fillStyle = 'rgba(10,12,20,.8)'; c.beginPath(); c.roundRect(1380, 120, 460, 250, 26); c.fill(); for (let k = 0; k < 3; k++) { const on = k < 2 && t > S(16) + 0.5 + k * 0.3, x = 1480 + k * 130; c.fillStyle = on ? '#ffd34d' : '#5a6070'; c.beginPath(); c.arc(x, 195, 28, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - 36, 232, 72, 86, 26); c.fill(); } c.font = '800 28px Inter'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('2 OUT OF 3 MEN', 1610, 350); c.restore(); };
  go(wq(16, 'One'), ROOM, WIDE(1.1, 1.18), { bo: (D) => [[0, { ...at(ROOM), sit: 1, ...FLAT, face: 0.4, look: [1, 0.6], aR: 30 }], [D * 0.5, { aR: 55 }]], ui: (c, t) => { timer(c, t); MEN(c, t); } });
  const P0 = wq(16, 'One'), P1 = E(16);
  const presses = (t) => Math.min(190, Math.max(1, Math.floor(1 + 189 * Math.pow(seg(t, P0 + 0.3, P1), 1.6))));
  go(E(16) + 0.5, ROOM, ON(ROOM, 1.35, 1.55), { shake: 1.2,
    bo: [[0, { ...at(ROOM), sit: 1, face: 0.4, look: [1, 0.6], open: 1.1, mouth: 0.3, brow: 0.8, aR: 55, 'aR~': [10, 4.5], 'tilt~': [3, 9] }]],
    svgF: (t, b, P) => ((t * 4.5) % 1 < 0.35 ? zap(...P(G[ROOM][0], G[ROOM][1] - G[ROOM][2] * 0.6), b.dh / 1000, t) : ''),
    ui: (c, t) => { const k = presses(t); boxNum(c, 1600, 200, String(k), 'PRESSES', 0.85 + (k === 190 ? 0.12 * Math.max(0, 1 - (t - P1) / 0.3) : 0), k === 190 ? '#ff6b6b' : '#ffd34d'); } });
  for (let k = 0; k < 9; k++) X('zap', P0 + 0.3 + k * ((P1 - P0) / 9), 0.25);
  go(wq(17, 'And'), ROOM, FACE(ROOM, 1.7, 1.85), { bo: [[0, { ...at(ROOM), sit: 1, ...SAD, open: 0.6, head: -8, look: [0, 1] }]] });
  go(wq(17, 'I'), ROOM, ON(ROOM, 1.4, 1.5), { bo: [[0, { ...at(ROOM), sit: 1, ...SAD, open: 0.6 }]], ui: (c, t) => boxNum(c, 1600, 200, '15:00', 'MINUTES', 0.8) });
  go(E(17) + 0.7, '02_city_morning', WIDE(1.3, 1.0, 0.5, 0.55), { grade: 'saturate(0.6) brightness(0.8) sepia(0.2)', bo: [[0, { ...at('02_city_morning', 0, 0, 0.6), back: 1 }]], ui: (c, t) => boxNum(c, 1600, 200, '∞', 'FOREVER', 0.8 + 0.2 * es(t, wq(17, 'forever') - 0.1, wq(17, 'forever') + 0.2)) });
  // =====================================================================================
  // THE CALL — mum's voicemail
  const BED = '09_phone_night', LOOKN = { m: [0.55, 0.62, 0.85], add: [0, 0.01, 0.04] };
  amb('room', S(18) - 0.5, wq(23, 'stopped') + 0.1, 0.35);
  go(wq(18, 'I', 1), BED, WIDE(1.0, 1.1, 0.5, 0.6), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 50, propA: 1, glowF: 0.35, face: 0.2, look: [0.5, 0.8], ...SAD, smile: 0 }]], fxB: lampGlow(0.045, 0.69, 0.12, 'rgba(255,190,110,A)', 0.5) });
  const RING0 = wq(18, 'It');
  go(wq(18, 'It'), BED, ON(BED, 1.5, 1.6, 0.0), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 50, glowF: 0.4, face: 0.3, look: [0.5, 0.8], ...SAD, smile: 0, brow: 0.6 }]], ui: (c, t) => phoneUI(c, 1580, 540, 1, { line: 'calling...', ring: 1 }, t) });
  go(E(18) + 0.35, BED, FACE(BED, 1.9, 2.05), { look: LOOKN, bo: (D) => [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 162, phoneR: 10, glowF: 0.3, face: 0.2, look: [0, 0.3], ...HOPE, smile: 0 }], [D - 0.6, { open: 1.15, brow: 1 }]], ui: (c, t) => phoneUI(c, 1580, 540, 1, { line: 'calling...', ring: 1 }, t) });
  for (let k = 0; k < 3; k++) X('ring', RING0 + k * 1.5, 0.4);
  go(wq(19, 'Leave'), BED, FACE(BED, 2.0, 2.1), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 162, phoneR: 10, glowF: 0.3, face: 0.1, look: [0, 0.2], smile: 0.6, open: 0.25, brow: 1, cry: 0.1 }]] });
  go(E(19) + 0.3, BED, FACE(BED, 2.05, 2.3), { look: LOOKN, bo: (D) => [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 162, phoneR: 10, glowF: 0.3, face: 0.1, look: [0, 0.2], smile: 0.5, open: 0.3, brow: 1, cry: 0.15 }], [D, { cry: 0.4, open: 0.2 }]], ui: (c, t) => phoneUI(c, 1580, 540, 1, { line: 'voicemail', wave: 1, time: '21:48' }, t) });
  X('beep', E(19) + 0.05, 0.3);
  go(wq(20, 'I'), BED, ON(BED, 1.5, 1.6, 0.0, 0.05), { look: LOOKN, bo: [[0, { ...at(BED, 0, -0.05), tilt: -90, prop: 'phone', aR: 175, phoneR: 180, glowF: 0.5, ...SAD, smile: 0.2, cry: 0.3, shadow: 0, blink: 0, open: 0.6 }]], ui: (c, t) => phoneUI(c, 1580, 540, 1, { line: 'voicemail', wave: 0.5, time: '23:16' }, t) });
  go(E(20) + 0.6, BED, FACE(BED, 1.8, 1.95), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 162, phoneR: 10, glowF: 0.35, ...SAD, smile: 0.2, cry: 0.4, open: 0.4 }]],
    ui: (c, t) => { const k = Math.min(31, Math.max(1, Math.floor(1 + 30 * seg(t, wq(20, 'I'), wq(20, 'times') + 0.2)))); phoneUI(c, 1580, 540, 1, { line: 'voicemail', wave: 0.5, count: '× ' + k, time: '03:02' }, t); } });
  // =====================================================================================
  // DAY 3 — blackout, the fridge, no signal, the first cry
  lab(S(21), 'DAY 3');
  const BO10 = '10_blackout';
  const blocks = (t0, t1) => (c, t, b) => { const k = 12; for (let i = 0; i < k; i++) { const tt = lerp(t0, t1, i / (k - 1)) + (i % 3) * 0.13; if (t < tt) continue; const u = Math.min(1, (t - tt) / 0.12), fl = (t - tt < 0.3 && ((t * 30) | 0) % 2) ? 0.4 : 1; c.fillStyle = `rgba(2,4,10,${0.68 * u * fl})`; const x0 = b.x + (i / k) * b.dw, w = b.dw / k + 2; c.fillRect(x0, b.y, w, b.dh * 0.82); } };
  go(wq(21, 'Power'), BO10, WIDE(1.0, 1.08), { bo: [[0, { ...at(BO10), back: 1 }]], fxB: blocks(wq(21, 'go') + 0.2, wq(21, 'Power') + 6) });
  go(wq(21, 'Without'), BO10, WIDE(1.15, 1.25, 0.62, 0.45), { fxB: blocks(wq(21, 'Power') - 1.0, E(21) + 3) });
  go(E(21) + 0.3, BO10, ON(BO10, 1.6, 1.7), { bo: [[0, { ...at(BO10), face: 0.5, look: [1, -0.3], ...SAD, smile: 0, brow: 0.6 }]], fxB: blocks(wq(21, 'Power') - 1.0, E(21) + 2) });
  go(wq(22, 'One'), BO10, WIDE(1.2, 1.3, 0.55, 0.45), { fxB: (c, t, b) => { blocks(E(21) - 3, E(21) + 1.5)(c, t, b); const bl = wq(22, 'blinked'); if (t > bl && t < bl + 0.5 && ((t * 20) | 0) % 2) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); } } });
  for (const [w, nn] of [['One', 0], ['Then', 0], ['Then', 1]]) X('clunk', wq(22, w, nn) + 0.15, 0.55);
  go(wq(22, 'Then', 1), BO10, WIDE(1.45, 1.55, 0.35, 0.4), { fxB: (c, t, b) => { c.fillStyle = 'rgba(2,4,10,.68)'; c.fillRect(0, 0, c.canvas.width, c.canvas.height * 0.8); } });
  go(E(22) + 0.4, '11_dark_kitchen', ON('11_dark_kitchen', 1.3, 1.35), { look: { m: [0.7, 0.62, 0.5], add: [0.03, 0.01, 0] },
    grade: (t) => `brightness(${n(t < wq(22, 'mine') + 0.15 ? 1.15 : 0.6)}) saturate(0.8)`, bo: (D, a) => [[0, { ...at('11_dark_kitchen'), face: 0.3, ...CALM }], [wq(22, 'mine') - a + 0.15, { ...WOW, mouth: 0.2 }]] });
  // l23 — the fridge stops humming (ambience drops here)
  const HUM = wq(23, 'stopped');
  const humFX = (c, t, b, P) => { if (t > HUM + 0.1) return; const [x, y] = P(0.8, 0.4); c.save(); c.strokeStyle = 'rgba(200,220,255,.5)'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = 0; i < 40; i++) { const xx = x + 40 + k * 26, yy = y - 60 + i * 3; c[i ? 'lineTo' : 'moveTo'](xx + Math.sin(i * 0.8 + t * 30) * 6, yy); } c.stroke(); } c.restore(); };
  go(HUM + 0.6, '11_dark_kitchen', WIDE(1.1, 1.18, 0.55, 0.5), { look: { m: [0.85, 0.7, 0.5], add: [0.04, 0.01, 0] }, bo: [[0, { ...at('11_dark_kitchen'), prop: 'candle', aR: 60, face: 0.2, ...CALM }]], fxF: humFX, fxB: (c, t, b, P) => { const [x, y] = P(G['11_dark_kitchen'][0] + 0.06, G['11_dark_kitchen'][1] - G['11_dark_kitchen'][2] * 0.42); glow(c, x, y, 380, 'rgba(255,180,90,A)', 0.55); } });
  go(wq(23, 'until'), '11_dark_kitchen', FACE('11_dark_kitchen', 1.7, 1.8, 0.06), { look: { m: [0.85, 0.7, 0.5], add: [0.04, 0.01, 0] }, bo: [[0, { ...at('11_dark_kitchen'), prop: 'candle', aR: 60, face: 0.5, look: [1, 0], ...CALM, brow: 0.6 }]], fxB: (c, t, b, P) => { const [x, y] = P(G['11_dark_kitchen'][0] + 0.06, G['11_dark_kitchen'][1] - G['11_dark_kitchen'][2] * 0.42); glow(c, x, y, 500, 'rgba(255,180,90,A)', 0.5); } });
  go(E(23) + 0.6, '11_dark_kitchen', FACE('11_dark_kitchen', 1.9, 2.1, 0.06), { look: { m: [0.85, 0.7, 0.5], add: [0.04, 0.01, 0] }, bo: [[0, { ...at('11_dark_kitchen'), prop: 'candle', aR: 60, face: 0.8, look: [1, 0], ...WOW, mouth: 0, brow: 0.9 }], [2.0, { head: 6 }]], fxB: (c, t, b, P) => { const [x, y] = P(G['11_dark_kitchen'][0] + 0.06, G['11_dark_kitchen'][1] - G['11_dark_kitchen'][2] * 0.42); glow(c, x, y, 600, 'rgba(255,180,90,A)', 0.5); } });
  X('humstop', HUM, 0.6);
  // l24 — no signal, first cry
  go(wq(24, 'No'), BED, ON(BED, 1.45, 1.5), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 50, glowF: 0.4, face: 0.3, look: [0.5, 0.8], ...HOPE, smile: 0 }]], ui: (c, t) => phoneUI(c, 1580, 540, 1, { line: 'connecting...', time: '00:12' }, t) });
  go(wq(24, 'Her'), BED, ON(BED, 1.6, 1.68), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 50, glowF: 0.4, face: 0.3, look: [0.5, 0.8], ...SAD, smile: -0.3 }]], ui: (c, t) => phoneUI(c, 1580, 540, 1, { line: 'No signal', dead: 1, time: '00:12' }, t) });
  X('err', wq(24, 'No') + 0.1, 0.35);
  go(wq(24, 'That'), BED, FACE(BED, 1.9, 2.0), { look: LOOKN, bo: [[0, { ...at(BED), sit: 1, prop: 'phone', aR: 50, propA: 0, face: 0.1, look: [0, 0.8], ...SAD, smile: -0.6, cry: 0.3 }]] });
  mus('cry', wq(24, 'That') - 0.3, 0.5);
  go(E(24) + 1.4, BED, FACE(BED, 2.0, 2.6), { look: LOOKN, bo: (D) => [[0, { ...at(BED), sit: 1, ...CRY, cry: 0.5, face: 0, look: [0, 0.6], aL: 20, aR: 20 }], [1.0, { cry: 1, shiver: 1, head: -6 }]] });
  // =====================================================================================
  // DAY 6 — tap; WEEK 3 — the smell, the pets
  lab(S(25), 'DAY 6');
  go(wq(25, 'The', 1), '12_tap', ON('12_tap', 1.2, 1.3, 0.1, -0.1), { fin: 0.3, bo: (D, a) => [[0, { ...at('12_tap'), face: 0.6, look: [1, 0.4], ...CALM, aR: 70 }], [wq(25, 'coughed') - a, { aR: 85, ...WOW }], [wq(25, 'gave') - a, { aR: 70, smile: -0.4, mouth: 0, brow: 0.6 }]],
    fxF: (c, t, b, P) => { const t0 = wq(25, 'coughed'); for (const k of [0, 0.45]) { const d = t - t0 - k; if (d > 0 && d < 0.5) { const [x, y] = P(0.555, 0.62); c.fillStyle = 'rgba(170,200,230,.9)'; for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(x + (j - 2) * 8, y + d * 500 + j * 9, 6, 0, 7); c.fill(); } } } } });
  X('cough', wq(25, 'coughed') + 0.05, 0.5); X('cough', wq(25, 'coughed') + 0.5, 0.45);
  go(E(25) + 0.4, '12_tap', FACE('12_tap', 1.6, 1.7, 0.05), { bo: [[0, { ...at('12_tap'), face: 0.5, look: [1, 0.3], smile: -0.5, brow: 0.8, aR: 75, 'aR~': [6, 3] }]] });
  lab(S(26), 'WEEK 3'); amb('flies', S(26), E(26) + 0.6, 0.25);
  go(wq(26, 'Every'), '13_rotten_market', WIDE(1.0, 1.1, 0.5, 0.55), { bo: (D) => [[0, { ...at('13_rotten_market', 0.2), wk: 0.6, face: -0.4, ...FLAT }], [D * 0.6, { ...at('13_rotten_market', 0.1), wk: 0, aL: 213, open: 0.4, smile: -0.6, brow: -0.4 }]], fxF: (c, t, b, P) => flies(c, t, ...P(0.5, 0.55), 220, 14) });
  go(E(26) + 0.4, '13_rotten_market', ON('13_rotten_market', 1.5, 1.6, 0.1), { bo: [[0, { ...at('13_rotten_market', 0.1), aL: 213, open: 0.3, smile: -0.7, brow: -0.6, face: 0.2, 'sqy~': [0.03, 3] }]], fxF: (c, t, b, P) => { flies(c, t, ...P(0.6, 0.45), 160, 10); c.save(); c.strokeStyle = 'rgba(150,200,90,.55)'; c.lineWidth = 7; for (let k = 0; k < 3; k++) { const [x, y] = P(0.7 + k * 0.05, 0.75); c.beginPath(); for (let i = 0; i < 30; i++) c[i ? 'lineTo' : 'moveTo'](x + Math.sin(i * 0.5 + t * 4 + k) * 14, y - i * 9 - ((t * 60) % 40)); c.stroke(); } c.restore(); } });
  // l27/l28 — the doors
  const DOOR = '14_doors';
  go(wq(27, 'Barking.'), DOOR, WIDE(1.0, 1.08, 0.5, 0.55), { bo: [[0, { ...at(DOOR), back: 1 }], [0.8, { back: 0, face: -0.6, look: [-1, 0], ...WOW, mouth: 0 }]] });
  go(wq(27, 'pets,'), DOOR, WIDE(1.2, 1.3, 0.5, 0.55), { bo: [[0, { ...at(DOOR), face: 0.6, look: [1, 0], ...WOW, mouth: 0 }]], ui: (c, t) => { const t0 = wq(27, 'Barking.'); pop(c, t, t0 + 0.05, 420, 330, 'WOOF!', 80, '#ffffff', 1.2, -0.15); pop(c, t, t0 + 0.4, 1450, 300, 'WOOF!', 70, '#ffffff', 1.1, 0.12); pop(c, t, wq(27, 'Scratching.') + 0.05, 1300, 520, 'scratch scratch', 54, '#ffd34d', 1.2, -0.05); } });
  for (let k = 0; k < 4; k++) X('bark', wq(27, 'Barking.') + k * 0.42, 0.35);
  X('scratch', wq(27, 'Scratching.'), 0.4);
  go(E(27) + 0.3, DOOR, WIDE(1.3, 1.55, 0.5, 0.5), {});
  go(wq(28, 'Door'), DOOR, ON(DOOR, 1.25, 1.35), { bo: [[0, { ...at(DOOR), face: -0.2, ...SAD, smile: 0.1 }]] });
  go(wq(28, 'after', 1), DOOR, ON(DOOR, 1.5, 1.6, -0.18), { bo: [[0, { ...at(DOOR, -0.18), face: -0.6, aL: 100, ...CALM }]], svgF: (t, b, P, d) => `<g filter="url(#lit)">${dog(...P(G[DOOR][0] - 0.25 + d * 0.25, G[DOOR][1] + 0.02), b.dh / 1400, d)}</g>` });
  go(wq(28, 'I', 0), DOOR, ON(DOOR, 1.5, 1.6, 0.18), { bo: [[0, { ...at(DOOR, 0.18), face: 0.6, aR: 100, ...JOY, mouth: 0.3 }]], svgF: (t, b, P, d) => `<g filter="url(#lit)">${dog(...P(G[DOOR][0] + 0.2 - d * 0.3, G[DOOR][1] + 0.03), b.dh / 1500, d)}</g>` });
  go(wq(28, 'I', 1), DOOR, ON(DOOR, 1.35, 1.4), { bo: [[0, { ...at(DOOR), ...SAD, tilt: -4, aL: 5, aR: 5, open: 0.6 }]] });
  go(E(28) + 0.6, DOOR, WIDE(1.6, 1.8, 0.5, 0.45), { grade: 'brightness(0.7) saturate(0.7)' });
  // =====================================================================================
  // QUEUE — the cat
  const PAV = '16_pavement', HOME = '15_home_cat';
  const catAt = (img, dx = 0, dy = 0, hk = 1) => ({ px: G[img][0] + dx, py: G[img][1] + dy, h: G[img][2] * 0.33 * hk });
  mus('warm', S(29) - 0.2, 0.45);
  go(wq(29, 'A'), PAV, WIDE(1.05, 1.15), { bo: (D) => [[0, { ...at(PAV, -0.1), wk: 0.8, face: 0.4, ...CALM }], [D * 0.55, { ...at(PAV, 0.05), wk: 0, face: -0.6, look: [-1, 0.5], ...WOW, mouth: 0 }]],
    cat: (D) => [[0, { ...catAt(PAV, -0.3), pose: 'walk', wk: 1.3, dir: 1 }], [D * 0.6, { ...catAt(PAV, -0.12), pose: 'sit', wk: 0 }]] });
  go(wq(29, 'I'), PAV, ON(PAV, 1.6, 1.7, -0.1, 0.12), { cat: [[0, { ...catAt(PAV, -0.12), pose: 'sit', dir: 1, look: [0.5, -0.6] }]] });
  go(wq(29, 'because'), HOME, ON(HOME, 1.3, 1.38, 0.05), { bo: [[0, { ...at(HOME), sit: 1, ...JOY, mouth: 0.2, face: 0.4, look: [1, 0.6] }]], cat: [[0, { ...catAt(HOME, 0.15), pose: 'sit', dir: -1, look: [-0.6, -0.5] }]], catFront: 1,
    svgF: (t, b, P) => { const u = es(t, wq(29, 'Queue...') - 0.1, wq(29, 'Queue...') + 0.25); return u > 0 ? wordTag(...P(G[HOME][0] + 0.15, G[HOME][1] - G[HOME][2] * 0.45), (b.dh / 1000) * u, 'QUEUE') : ''; } });
  go(E(29) + 0.4, HOME, FACE(HOME, 1.8, 1.9), { bo: [[0, { ...at(HOME), sit: 1, ...CALM, smile: 0.6, brow: 0.8, face: 0.3, look: [0.6, 0.6] }]] });
  go(wq(30, 'And'), HOME, ON(HOME, 1.25, 1.3, 0.05), { bo: [[0, { ...at(HOME), sit: 1, ...GRIN, face: 0.4, look: [1, 0.6] }]], cat: [[0, { ...catAt(HOME, 0.15), pose: 'sit', dir: -1, look: [-0.6, -0.5] }]], catFront: 1 });
  go(wq(30, 'Not'), HOME, ON(HOME, 1.35, 1.4, 0.05), { bo: (D) => [[0, { ...at(HOME), sit: 1, ...JOY, talk: 1, face: 0.4, look: [1, 0.6], aL: 120, aR: 120, 'aR~': [20, 1.5] }], [D - 0.25, { aL: 120, aR: 120 }]], cat: [[0, { ...catAt(HOME, 0.15), pose: 'sit', dir: -1, look: [-0.6, -0.5], open: 0.5 }]], catFront: 1 });
  go(E(30) + 0.6, HOME, ON(HOME, 1.6, 1.68, 0.1), { bo: [[0, { ...at(HOME), sit: 1, ...GRIN, face: 0.4, look: [1, 0.6], aL: 90, aR: 90 }], [0.6, { smile: 0, aL: 20, aR: 20, open: 0.7 }]], cat: (D) => [[0, { ...catAt(HOME, 0.15), pose: 'sit', dir: -1, open: 0.5 }], [0.4, { yawn: 1, open: 0.1 }], [1.0, { yawn: 0, open: 0.5 }]], catFront: 1 });
  // =====================================================================================
  // MONTH 2 — the trip, nobody saw; the birthday; the mannequin
  lab(S(31), 'MONTH 2');
  const TRIP = wq(31, 'fell');
  go(wq(31, 'And'), PAV, ON(PAV, 1.2, 1.3, 0, 0, 0.06), { bo: (D, a) => [[0, { ...at(PAV, -0.12), wk: 0.9, face: 0.5, ...CALM }], [TRIP - a - 0.45, { ...at(PAV, -0.02), wk: 0.9 }], [TRIP - a - 0.15, { tilt: 30, ...WOW, wk: 0, aL: 140, aR: 140 }], [TRIP - a + 0.05, { tilt: 88, px: G[PAV][0] + 0.03, shadow: 0, open: 0.05, blink: 0, mouth: 0 }]], cat: [[0, { ...catAt(PAV, 0.22), pose: 'sit', dir: -1, look: [-0.6, 0] }]] });
  X('thud', TRIP + 0.05, 0.7);
  go(wq(31, 'to'), PAV, ON(PAV, 1.45, 1.5, 0.03), { bo: [[0, { ...at(PAV, 0.03), ...WOW, mouth: 0, 'face~': [1, 1.6], aL: 20, aR: 20 }]], cat: [[0, { ...catAt(PAV, 0.22), pose: 'sit', dir: -1, look: [-0.6, 0] }]] });
  go(E(31) + 0.3, PAV, ON(PAV, 1.8, 1.9, 0.22, 0.08), { cat: [[0, { ...catAt(PAV, 0.22), pose: 'sit', dir: -1, look: [-0.8, 0], open: 0.6 }]], ui: (c, t) => pop(c, t, E(31) - 0.5, 1460, 300, '...', 90, '#ffffff', 1.0) });
  go(wq(32, 'And'), PAV, WIDE(1.6, 1.0, 0.45, 0.6), { bo: [[0, { ...at(PAV, 0.03), ...FLAT }]], cat: [[0, { ...catAt(PAV, 0.22), pose: 'sit', dir: -1 }]] });
  go(E(32) + 0.6, PAV, FACE(PAV, 2.0, 2.15, 0.03), { bo: [[0, { ...at(PAV, 0.03), ...SAD, smile: -0.2, open: 0.8 }]] });
  // l33/34 — birthday
  const BD = '17_birthday', BLOW = wq(34, 'blew');
  mus('happy', wq(33, 'I', 2) + 0.2, 0.3);
  go(wq(33, 'I', 1), BD, WIDE(1.0, 1.06), { grade: 'brightness(0.85)', bo: [[0, { ...at(BD, -0.2), ...CALM, face: 0.4 }]], cat: [[0, { ...catAt(BD, 0.3), pose: 'sit', dir: -1 }]] });
  const cakeAt = (P, b, lit, t) => `<g filter="url(#lit)">${cake(...P(G[BD][0] + 0.11, G[BD][1] - 0.04), b.dh / 1150, lit, t)}</g>`;
  go(wq(33, 'I', 2), BD, ON(BD, 1.4, 1.55, 0.04), { grade: 'brightness(0.75)', bo: (D, a) => [[0, { ...at(BD, -0.06), ...CALM, face: 0.5, look: [1, 0.7], prop: 'candle', aR: 70 }], [wq(33, 'lit') - a + 0.4, { prop: '', aR: 15, ...JOY, mouth: 0.2 }]], svgF: (t, b, P) => cakeAt(P, b, t > wq(33, 'lit') + 0.4 ? 1 : 0, t), fxB: (c, t, b, P) => { if (t > wq(33, 'lit') + 0.4) { const [x, y] = P(G[BD][0] + 0.08, G[BD][1] - 0.2); glow(c, x, y, 500, 'rgba(255,180,90,A)', 0.4); } } });
  X('match', wq(33, 'lit') - 0.05, 0.45);
  go(E(33) + 0.3, BD, FACE(BD, 1.6, 1.75, 0.0), { grade: 'brightness(0.75)', bo: [[0, { ...at(BD, -0.06), smile: 0.6, mouth: 0.4, 'mouth~': [0.3, 1.6], face: 0.3, look: [1, 0.6], 'head~': [6, 0.8], brow: 0.6 }]], svgF: (t, b, P) => cakeAt(P, b, 1, t), fxB: (c, t, b, P) => { const [x, y] = P(G[BD][0] + 0.08, G[BD][1] - 0.2); glow(c, x, y, 600, 'rgba(255,180,90,A)', 0.45); }, fxF: (c, t, b, P) => { const [x, y] = P(G[BD][0] - 0.02, G[BD][1] - G[BD][2] * 0.95); notes(c, t, x, y); } });
  go(wq(34, 'nobody'), BD, ON(BD, 1.5, 1.55, 0.04), { grade: (t) => `brightness(${t < BLOW + 0.3 ? 0.75 : 0.5})`, bo: (D, a) => [[0, { ...at(BD, -0.06), face: 0.5, look: [1, 0.7], mouth: 0.15, smile: 0, open: 0.6, sqy: 1.03 }], [BLOW - a + 0.3, { mouth: 0, smile: 0.2, open: 1 }]], svgF: (t, b, P) => cakeAt(P, b, t < BLOW + 0.3 ? 1 : 0, t), fxB: (c, t, b, P) => { if (t < BLOW + 0.3) { const [x, y] = P(G[BD][0] + 0.08, G[BD][1] - 0.2); glow(c, x, y, 600, 'rgba(255,180,90,A)', 0.45); } } });
  X('blow', BLOW + 0.2, 0.5);
  go(wq(34, 'I', 1), BD, WIDE(1.0, 1.04), { grade: 'brightness(0.5)', bo: [[0, { ...at(BD, -0.06), face: 0.3, smile: 0.2, aL: 80, aR: 80 }], [0.5, { aL: 60, aR: 60 }], [0.7, { aL: 80, aR: 80 }], [1.1, { aL: 10, aR: 10, smile: 0, ...FLAT }]], svgF: (t, b, P) => cakeAt(P, b, 0, t), cat: [[0, { ...catAt(BD, 0.3), pose: 'sit', dir: -1, open: 0.6 }]] });
  X('clap', wq(34, 'I', 1) + 0.5, 0.35); X('clap', wq(34, 'I', 1) + 0.9, 0.25);
  go(E(34) + 0.9, BD, FACE(BD, 1.9, 2.05, -0.02), { grade: 'brightness(0.5)', bo: [[0, { ...at(BD, -0.06), ...SAD, smile: 0, open: 0.8 }]] });
  // l35/36 — the mannequin moves in
  const DIN = '18_dinner';
  go(wq(35, 'I'), DIN, WIDE(1.0, 1.08), { bo: [[0, { ...at(DIN), sit: 1, ...JOY, mouth: 0.2, face: 0.6, look: [1, 0] }]] });
  go(wq(35, 'I', 1), DIN, ON(DIN, 1.3, 1.36, 0.15), { bo: [[0, { ...at(DIN), sit: 1, ...GRIN, face: 0.6, look: [1, -0.2] }]], svgF: (t, b, P) => { const u = es(t, wq(35, 'name.') - 0.2, wq(35, 'name.') + 0.2); return u > 0 ? tag(...P(0.78, 0.6), (b.dh / 1100) * u, 'HELLO, MY NAME IS', 'PENNY') : ''; } });
  go(wq(35, 'I', 2), DIN, ON(DIN, 1.2, 1.25, 0.1), { bo: [[0, { ...at(DIN), sit: 1, ...CALM, face: 0.6, look: [1, 0.4], aR: 60 }]], svgF: (t, b, P) => tag(...P(0.78, 0.6), b.dh / 1100, 'HELLO, MY NAME IS', 'PENNY') });
  go(E(35) + 0.4, DIN, ON(DIN, 1.4, 1.5, 0.05), { bo: [[0, { ...at(DIN), sit: 1, ...JOY, talk: 1, face: 0.6, look: [1, -0.1], aL: 100, 'aL~': [25, 1.3], aR: 110, 'aR~': [25, 1.1, 1] }]], svgF: (t, b, P) => tag(...P(0.78, 0.6), b.dh / 1100, 'HELLO, MY NAME IS', 'PENNY') });
  go(wq(36, 'Sailors'), DIN, FACE(DIN, 1.7, 1.8), { bo: [[0, { ...at(DIN), sit: 1, face: 0, look: [0, 0], smile: 0.3, brow: -0.3, talk: 1, aL: 60, aR: 60 }], [0.6, { aL: 75, aR: 75, sqy: 1.02 }]] });
  go(wq(36, 'A'), DIN, ON(DIN, 1.3, 1.35), { bo: [[0, { ...at(DIN), sit: 1, face: 0, look: [0, 0], ...CALM, talk: 1, aL: 30, aR: 70 }]] });
  go(E(36) + 0.5, DIN, WIDE(1.8, 2.1, 0.76, 0.55), { fxB: lampGlow(0.5, 0.45, 0.2, 'rgba(255,170,90,A)', 0.35), svgF: (t, b, P) => tag(...P(0.78, 0.6), b.dh / 1100, 'HELLO, MY NAME IS', 'PENNY') });
  // =====================================================================================
  // MONTH 5 — toothache, the pharmacy, the stairs
  lab(S(37), 'MONTH 5'); mus('low', S(37) - 0.2, 0.35);
  go(wq(37, 'Before,'), HOME, ON(HOME, 1.4, 1.5), { grade: 'brightness(0.7) saturate(0.8)', bo: [[0, { ...at(HOME), sit: 1, swell: 1, aL: 200, ...SAD, smile: -0.6, brow: 1, 'head~': [4, 0.8] }]], cat: [[0, { ...catAt(HOME, 0.15), pose: 'sit', dir: -1, look: [-0.6, -0.5] }]], catFront: 1 });
  go(E(37) + 0.4, HOME, FACE(HOME, 1.9, 2.15), { grade: 'brightness(0.6) saturate(0.7)', bo: [[0, { ...at(HOME), sit: 1, swell: 1, aL: 200, ...SAD, smile: -0.6, brow: 1.2, open: 0.7, look: [0, 0] }]] });
  const PH = '19_pharmacy';
  go(wq(38, 'No', 1), PH, WIDE(1.0, 1.1), { bo: [[0, { ...at(PH), prop: 'torch', aR: 80, face: 0.5, look: [1, -0.3], ...SAD, smile: 0, swell: 0.8 }]], fxB: (c, t, b, P) => { const [x, y] = P(G[PH][0] + 0.25, 0.4); glow(c, x, y, 260, 'rgba(255,240,200,A)', 0.4); } });
  go(wq(38, 'No', 2), PH, WIDE(1.5, 1.6, 0.68, 0.4), { fxB: (c, t, b, P) => { const [x, y] = P(0.66, 0.4); glow(c, x, y, 300, 'rgba(255,240,200,A)', 0.45); } });
  go(wq(38, 'One'), PH, WIDE(1.5, 1.6, 0.3, 0.45), { fxB: (c, t, b, P) => { const [x, y] = P(0.3, 0.45); glow(c, x, y, 300, 'rgba(255,240,200,A)', 0.45); } });
  go(wq(38, 'and'), PH, ON(PH, 1.5, 1.6), { bo: [[0, { ...at(PH), prop: 'torch', aR: 40, face: 0.1, look: [0, 0.5], ...SAD, open: 0.7, swell: 0.6 }]] });
  go(E(38) + 1.0, PH, ON(PH, 1.6, 1.0), { grade: 'brightness(0.6) saturate(0.6)', fout: 1.2, bo: [[0, { ...at(PH), prop: 'torch', aR: 20, propA: 0, back: 1 }]] });
  const ST = '20_stairs';
  go(wq(39, 'I', 1), ST, WIDE(1.0, 1.1, 0.5, 0.5), { fin: 0.6, bo: (D) => [[0, { ...at(ST, -0.05, -0.05), wk: 0.35, face: 0.3, tilt: 8, head: -8, aR: 60, ...SAD, smile: 0 }], [D, { ...at(ST, 0.05) }]] });
  go(E(39) + 0.6, ST, ON(ST, 1.5, 1.6, 0.05), { bo: [[0, { ...at(ST, 0.05), wk: 0.3, face: 0.3, tilt: 10, head: -10, aR: 60, ...SAD, smile: 0, open: 0.6 }]] });
  // =====================================================================================
  // YEAR 1 — dead cars, deer in the mall, the stars
  lab(S(40), 'YEAR 1');
  const DC = '21_dead_cars';
  go(wq(40, 'Petrol'), DC, WIDE(1.0, 1.08), { bo: [[0, { ...at(DC), ...FLAT, face: 0.3 }]], cat: [[0, { ...catAt(DC, 0.08), pose: 'sit', dir: -1 }]] });
  go(wq(40, 'did'), DC, ON(DC, 1.4, 1.5), { bo: [[0, { ...at(DC), prop: 'can', aR: 120, face: 0.5, look: [1, -0.6], open: 0.4, smile: -0.7, brow: -0.6, 'head~': [4, 2] }]] });
  go(wq(40, 'My'), DC, FACE(DC, 1.7, 1.8), { bo: [[0, { ...at(DC), face: 0, look: [0, 0], smile: 0.2, brow: 0.5, talk: 1 }]] });
  go(E(40) + 0.5, DC, WIDE(1.3, 1.0), { bo: [[0, { ...at(DC), wk: 0.6, face: 0.4 }]], cat: [[0, { ...catAt(DC, 0.08), pose: 'walk', wk: 1, dir: 1 }]], fxF: (c, t, b, P) => { const [x, y] = P(G[DC][0], G[DC][1] - 0.03); const r = lerp(900, 170, es(t, wq(40, 'shrank') - 0.2, E(40))); c.save(); c.strokeStyle = 'rgba(255,211,77,.85)'; c.setLineDash([22, 16]); c.lineWidth = 6; c.beginPath(); c.ellipse(x, y, r, r * 0.35, 0, 0, 7); c.stroke(); c.restore(); } });
  go(wq(41, 'Deer'), DC, WIDE(1.6, 1.75, 0.5, 0.82), {});
  const deer = (x, y, s, d) => `<g transform="translate(${n(x)},${n(y)}) scale(${n(-s)},${n(s)})" filter="url(#lit)"><ellipse cx="0" cy="-150" rx="95" ry="48" fill="#9a6a3e" stroke="#1b1936" stroke-width="6"/><ellipse cx="-60" cy="-140" rx="22" ry="18" fill="#f1e3c8"/>${[-60, -35, 45, 70].map((lx, i) => `<rect x="${lx - 9}" y="-118" width="18" height="118" rx="8" fill="#86592f" stroke="#1b1936" stroke-width="5" transform="rotate(${n(Math.sin(d * 5 + i * 1.7) * 14)} ${lx} -118)"/>`).join('')}<path d="M 70 -180 L 110 -270" stroke="#1b1936" stroke-width="40" stroke-linecap="round"/><path d="M 70 -180 L 110 -270" stroke="#9a6a3e" stroke-width="28" stroke-linecap="round"/><ellipse cx="130" cy="-285" rx="42" ry="28" fill="#9a6a3e" stroke="#1b1936" stroke-width="6"/><circle cx="142" cy="-292" r="6" fill="#17152e"/><circle cx="170" cy="-280" r="7" fill="#17152e"/><path d="M 108 -305 L 90 -360 M 96 -340 L 70 -350 M 120 -308 L 128 -365 M 126 -345 L 150 -360" stroke="#5a3d22" stroke-width="8" stroke-linecap="round"/><ellipse cx="92" cy="-300" rx="10" ry="20" fill="#9a6a3e" stroke="#1b1936" stroke-width="5" transform="rotate(-40 92 -300)"/></g>`;
  const MALL = '22_mall_deer';
  go(wq(41, 'The', 2), MALL, WIDE(1.0, 1.1), { bo: [[0, { ...at(MALL), face: 0.5, look: [1, -0.2], ...CALM }]], cat: [[0, { ...catAt(MALL, 0.06), pose: 'sit', dir: 1 }]], svgB: (t, b, P, d) => deer(...P(0.62 + d * 0.025, 0.82), b.dh / 1500, d) + deer(...P(0.75 + d * 0.02, 0.79), b.dh / 1800, d + 0.7) });
  go(wq(41, 'Not'), MALL, WIDE(1.25, 1.35, 0.55, 0.5), { bo: [[0, { ...at(MALL), face: 0.5, look: [1, -0.4], smile: 0.5, brow: 0.6 }]], cat: [[0, { ...catAt(MALL, 0.06), pose: 'sit', dir: 1 }]], svgF: (t, b, P, d) => bird(...P(0.2 + d * 0.12, 0.25 - d * 0.02), b.dh / 900, t) });
  go(E(41) + 0.5, MALL, ON(MALL, 1.6, 1.7), { bo: [[0, { ...at(MALL), face: 0.4, look: [1, -0.3], smile: 0.4, brow: 0.8, open: 0.9 }]], cat: [[0, { ...catAt(MALL, 0.06), pose: 'sit', dir: 1 }]] });
  const SKY = '23_stars', BOOM = wq(42, 'exploded.');
  mus('stars', S(42) - 0.3, 0.45);
  go(wq(42, 'the', 1), SKY, WIDE(1.2, 1.1, 0.5, 0.55), { bo: [[0, { ...at(SKY), back: 1 }]], fxB: (c, t) => stars(c, t, 0.3, 0.6) });
  go(wq(42, 'The', 2), SKY, WIDE(1.0, 1.15, 0.5, 0.4, 0.5, 0.3), { fxB: (c, t) => { stars(c, t, 0.4 + 0.6 * es(t, BOOM - 0.2, BOOM + 0.8), 0.7); const d = t - BOOM; if (d > 0 && d < 0.8) { c.save(); c.strokeStyle = `rgba(255,255,255,${1 - d / 0.8})`; c.lineWidth = 4; c.beginPath(); c.moveTo(500 + d * 900, 120 + d * 300); c.lineTo(500 + d * 900 - 220, 120 + d * 300 - 70); c.stroke(); c.restore(); } } });
  X('shimmer', BOOM - 0.1, 0.4);
  go(E(42) + 0.1, SKY, FACE(SKY, 2.0, 2.2), { bo: [[0, { ...at(SKY), face: 0.1, look: [0.2, -1], head: -6, smile: 0.5, mouth: 0.15, brow: 0.6, open: 1.15 }]], fxB: (c, t) => stars(c, t, 1, 0.7) });
  go(E(42) + 0.9, SKY, WIDE(1.3, 1.4, 0.5, 0.45), { bo: [[0, { ...at(SKY), back: 1 }]], cat: [[0, { ...catAt(SKY, 0.35, 0, 0.9), pose: 'lie', dir: -1, open: 0.05 }]], fxB: (c, t) => stars(c, t, 1, 0.7) });
  // l43 — "look!" — no one
  const LOOK_T = wq(43, 'look!');
  go(wq(43, 'And', 1), SKY, ON(SKY, 1.5, 1.6, 0.06), { bo: (D, a) => [[0, { ...at(SKY), face: 0.3, look: [0.5, -1], ...JOY, mouth: 0.2, aR: 160 }], [LOOK_T - a - 0.35, { face: -0.9, look: [-1, 0], mouth: 0.7, aR: 175 }]], fxB: (c, t) => stars(c, t, 1, 0.7) });
  go(E(43) + 0.6, SKY, WIDE(1.0, 1.06), { bo: (D) => [[0, { ...at(SKY), face: -0.9, look: [-1, 0], ...FLAT, aR: 165 }], [D * 0.75, { aR: 15, smile: -0.3, brow: 0.8 }]], cat: [[0, { ...catAt(SKY, 0.35, 0, 0.9), pose: 'lie', dir: -1, open: 0.05 }]], fxB: (c, t) => stars(c, t, 1, 0.7) });
  go(wq(44, 'A'), SKY, FACE(SKY, 1.9, 2.0), { bo: [[0, { ...at(SKY), face: 0.1, look: [0, 0.3], ...SAD, smile: 0, cry: 0.15 }]], fxB: (c, t) => stars(c, t, 1, 0.7) });
  go(E(44) + 0.9, SKY, FACE(SKY, 2.1, 2.5), { bo: (D) => [[0, { ...at(SKY), face: 0.05, look: [0, 0.3], ...SAD, smile: -0.2, cry: 0.3 }], [D, { cry: 0.6 }]], fxB: (c, t) => stars(c, t, 1, 0.7) });
  // =====================================================================================
  // YEAR 2 — the light, the run, the lamp
  lab(S(45), 'YEAR 2');
  const FAR = '24_far_light', LIGHT = [0.63, 0.76];
  const farGlow = (k = 1) => (c, t, b, P) => { const [x, y] = P(...LIGHT); glow(c, x, y, 80 * k, 'rgba(255,200,110,A)', 0.8 + 0.2 * Math.sin(t * 5)); };
  go(wq(45, 'I'), FAR, WIDE(1.0, 1.05), { fin: 0.5, bo: [[0, { ...at(FAR), back: 1 }]], fxB: farGlow() });
  go(wq(45, 'Far'), FAR, FACE(FAR, 1.8, 1.9), { bo: [[0, { ...at(FAR), face: 0.7, look: [1, -0.3], ...WOW, mouth: 0.5 }]] , fxB: farGlow() });
  go(wq(45, 'A', 1), FAR, WIDE(1.4, 1.6, LIGHT[0], LIGHT[1]), { fxB: farGlow(1.3) });
  go(E(45) + 0.3, FAR, WIDE(2.4, 2.8, LIGHT[0], LIGHT[1]), { fxB: farGlow(2) });
  mus('run', S(46) - 0.2, 0.55);
  const RUN = '25_run_road', FALL = wq(46, 'fell,');
  const runBo = (dx = 0) => ({ ...at(RUN, dx), wk: 2.2, tilt: 10, face: 0.6, look: [1, -0.2], ...HOPE, mouth: 0.3, aL: 40, 'aL~': [40, 2.2], aR: 40, 'aR~': [40, 2.2, PI] });
  go(wq(46, 'I', 1), RUN, [[0.35, 0.6, 1.3], [0.55, 0.55, 1.3]], { bo: (D) => [[0, { ...runBo(-0.15) }], [D, { px: G[RUN][0] + 0.05 }]] });
  go(wq(46, 'I', 2), RUN, ON(RUN, 1.6, 1.7), { shake: 0.6, bo: [[0, { ...runBo() }]] });
  go(wq(46, 'I', 4), RUN, ON(RUN, 1.4, 1.45), { bo: (D, a) => [[0, { ...runBo(-0.08) }], [FALL - a + 0.2, { tilt: 85, wk: 0, px: G[RUN][0], shadow: 0, open: 0.05, blink: 0, mouth: 0, 'aL~': [0, 1], 'aR~': [0, 1] }], [wq(46, 'got') - a, { tilt: 0, ...HOPE, open: 1, face: 0.6, aL: 20, aR: 20 }]] });
  X('thud', FALL + 0.25, 0.6);
  go(wq(46, 'I', 5), RUN, [[0.6, 0.55, 1.6], [0.4, 0.55, 1.6]], { bo: [[0, { ...runBo() }]], shake: 0.8 });
  go(wq(46, 'Hello.'), RUN, FACE(RUN, 1.8, 1.9), { shake: 0.5, bo: [[0, { ...runBo(), talk: 1, ...JOY, cry: 0.4 }]] });
  go(E(46) + 0.3, RUN, ON(RUN, 1.35, 1.25), { shake: 0.6, bo: [[0, { ...runBo(), ...JOY, mouth: 0.8, cry: 0.5, aL: 140, aR: 140 }]] });
  const LMP = '26_lamp', LAMP = [0.668, 0.545];
  const lampFX = (k = 1) => (c, t, b, P) => { const [x, y] = P(...LAMP); glow(c, x, y, 160 * k, 'rgba(255,225,150,A)', 0.7); };
  go(wq(47, 'A', 1), LMP, WIDE(1.0, 1.08), { grade: 'brightness(0.8) saturate(0.85)', bo: (D) => [[0, { ...at(LMP, -0.2), wk: 0.7, ...HOPE, face: 0.6, look: [1, 0.3] }], [D * 0.6, { ...at(LMP, -0.1), wk: 0, sqy: 1, 'sqy~': [0.03, 1.6], ...WOW, mouth: 0.4 }]], fxB: lampFX() });
  go(wq(47, 'for'), LMP, WIDE(2.0, 2.3, LAMP[0], LAMP[1] - 0.08), { grade: 'brightness(0.8) saturate(0.85)', fxB: lampFX(2) });
  X('stop', S(47) - 0.05, 0.4);
  go(E(47) + 0.5, LMP, FACE(LMP, 1.8, 1.9, -0.1), { grade: 'brightness(0.8) saturate(0.85)', bo: [[0, { ...at(LMP, -0.1), face: 0.5, look: [1, 0.6], ...SAD, smile: 0, open: 0.7, cry: 0.3 }]], fxB: lampFX() });
  go(wq(48, 'I', 1), LMP, WIDE(1.1, 1.2, 0.5, 0.6), { grade: (t) => `brightness(${n(lerp(0.75, 1.0, es(t, S(48), wq(48, 'I', 1))))}) saturate(0.9) sepia(${n(0.25 * es(t, S(48), wq(48, 'I', 1)))})`, bo: [[0, { ...at(LMP, -0.05), sit: 1, face: 0.4, look: [1, 0.5], ...CALM, smile: 0.1, open: 0.8 }]], cat: [[0, { ...catAt(LMP, -0.17), pose: 'lie', dir: 1, open: 0.05 }]], fxB: lampFX() });
  mus('dawn', S(48) + 0.5, 0.4);
  go(E(48) + 0.7, LMP, FACE(LMP, 1.9, 2.0, -0.05), { grade: 'brightness(1.0) sepia(0.25)', bo: [[0, { ...at(LMP, -0.05), sit: 1, face: 0.3, look: [1, 0.4], smile: 0.4, brow: 0.8, open: 0.8 }]], fxB: lampFX(0.6) });
  // =====================================================================================
  // I WAS HERE / what I miss / the ending
  const WR = '27_writing', WRITE_T = wq(49, 'I', 1);
  const paint = (c, t, b, P, t0, t1, x, y, size, rot = 0) => { const txt = 'I WAS HERE', u = seg(t, t0, t1); const [px, py] = P(x, y); c.save(); c.translate(px, py); c.rotate(rot); c.font = `900 ${size * b.dw / 1920}px Inter`; c.textAlign = 'left'; c.textBaseline = 'middle'; const full = c.measureText(txt).width; c.beginPath(); c.rect(-full / 2, -size, full * u, size * 2); c.clip(); c.fillStyle = 'rgba(250,250,245,.92)'; c.fillText(txt, -full / 2, 0); c.restore(); };
  go(wq(49, 'On'), PAV, ON(PAV, 1.3, 1.35, -0.12), { bo: [[0, { ...at(PAV, -0.12), prop: 'roller', aR: 150, 'aR~': [20, 1.3], face: -0.6, look: [-1, -0.5], ...CALM }]], fxB: (c, t, b, P) => paint(c, t, b, P, S(49) + 0.3, wq(49, 'On') + 0.2, 0.33, 0.43, 90, -0.05) });
  go(wq(49, 'On', 2), '21_dead_cars', WIDE(1.2, 1.3, 0.5, 0.7), { fxB: (c, t, b, P) => paint(c, t, b, P, wq(49, 'On', 1) - 0.4, wq(49, 'On', 1) + 0.6, 0.55, 0.7, 130, -0.04), bo: [[0, { ...at('21_dead_cars', -0.25), prop: 'roller', aR: 60, back: 1 }]] });
  go(wq(49, 'I', 1), WR, WIDE(1.0, 1.15, 0.5, 0.5), { fxB: (c, t, b, P) => paint(c, t, b, P, wq(49, 'On', 2) + 0.2, wq(49, 'read.'), 0.5, 0.5, 200, -0.12) });
  go(E(49) + 0.7, WR, WIDE(1.15, 0.95, 0.5, 0.5), { fxB: (c, t, b, P) => paint(c, t, b, P, 0, 1, 0.5, 0.5, 200, -0.12) });
  X('roll', S(49) + 0.3, 0.3); X('roll', wq(49, 'On', 1), 0.3);
  mus('end', WRITE_T - 0.2, 0.45);
  const icon = (c, t, t0, x, txt, cross) => { const u = es(t, t0, t0 + 0.2); if (u <= 0) return; c.save(); c.globalAlpha = u; c.fillStyle = 'rgba(10,12,20,.8)'; c.beginPath(); c.arc(x, 250, 110 * (0.8 + 0.2 * u), 0, 7); c.fill(); c.font = '96px "Noto Color Emoji", Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, 256); if (t > cross) { const k = es(t, cross, cross + 0.2); c.strokeStyle = '#ff5b5b'; c.lineWidth = 12; c.beginPath(); c.moveTo(x - 80, 170); c.lineTo(x - 80 + 160 * k, 170 + 160 * k); c.stroke(); } c.restore(); };
  go(wq(50, 'Films.'), HOME, WIDE(1.05, 1.12, 0.45, 0.55), { bo: [[0, { ...at(HOME), sit: 1, ...CALM, face: 0.2, look: [0.3, -0.6], 'head~': [3, 0.5] }]], cat: [[0, { ...catAt(HOME, 0.15), pose: 'lie', dir: -1, open: 0.05 }]], catFront: 1 });
  go(E(50) + 0.4, HOME, ON(HOME, 1.25, 1.35), { bo: [[0, { ...at(HOME), sit: 1, ...CALM, face: 0.2, look: [0.3, -0.6] }]], cat: [[0, { ...catAt(HOME, 0.15), pose: 'lie', dir: -1, open: 0.05 }]], catFront: 1,
    ui: (c, t) => { const X0 = S(51) + 0.05; icon(c, t, wq(50, 'Films.'), 660, '🎬', X0); icon(c, t, wq(50, 'Football.'), 960, '⚽', X0 + 0.1); icon(c, t, wq(50, 'internet.') - 0.1, 1260, '📶', X0 + 0.2); } });
  const QU = '28_queue';
  go(wq(51, 'I', 1), HOME, FACE(HOME, 1.7, 1.8), { bo: [[0, { ...at(HOME), sit: 1, face: 0, look: [0, 0], ...CALM, 'face~': [0.3, 1.2] }]], ui: (c, t) => { const X0 = S(51) + 0.05; icon(c, t, 0, 660, '🎬', X0); icon(c, t, 0, 960, '⚽', X0 + 0.1); icon(c, t, 0, 1260, '📶', X0 + 0.2); } });
  go(wq(51, 'I', 2), QU, WIDE(1.0, 1.08), { bo: [[0, { ...at(QU), ...CALM, face: 0.3, aR: 10 }]], cat: [[0, { ...catAt(QU, 0.1), pose: 'sit', dir: -1 }]] });
  go(wq(51, 'I', 3), QU, ON(QU, 1.45, 1.5), { bo: [[0, { ...at(QU), smile: 0.6, brow: 0.8, face: 0.3, look: [0.6, -0.4] }]] });
  const YOU = wq(51, 'no,');
  go(E(51) + 0.5, QU, ON(QU, 1.25, 1.3, 0.05), { bo: (D, a) => [[0, { ...at(QU), ...CALM, face: 0.5, look: [1, 0], aR: 10 }], [YOU - a, { aR: 70, smile: 0.7, talk: 1 }], [YOU - a + 0.8, { aR: 95 }]], cat: (D, a) => [[0, { ...catAt(QU, -0.12), pose: 'walk', wk: 1, dir: 1, op: 0 }], [YOU - a + 0.6, { op: 1, ...catAt(QU, -0.06) }], [D, { ...catAt(QU, 0.25) }]] });
  const SUN = '29_sunrise';
  go(wq(52, 'in'), SUN, WIDE(1.15, 1.05), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), back: 1 }]], cat: [[0, { ...catAt(SUN, 0.07), pose: 'sit', dir: 1 }]] });
  go(wq(52, 'I', 1), SUN, ON(SUN, 1.4, 1.5), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), face: 0.4, look: [1, 0], smile: 0.2, brow: 0.6 }]], cat: [[0, { ...catAt(SUN, 0.07), pose: 'sit', dir: 1 }]] });
  go(E(52) + 0.4, SUN, FACE(SUN, 1.8, 1.95), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), face: 0.2, look: [0.2, 0], smile: 0.4, brow: 0.8, open: 0.9 }]] });
  go(wq(53, 'or', 1), SUN, ON(SUN, 1.5, 1.6), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), face: 0.3, look: [0.4, 0], smile: 0.4, brow: 0.4, talk: 1 }]], cat: [[0, { ...catAt(SUN, 0.07), pose: 'sit', dir: 1 }]] });
  go(wq(53, 'remember'), SUN, FACE(SUN, 1.7, 1.85), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), face: 0, look: [0, 0], smile: 0.5, brow: 0.3, talk: 1 }]] });
  go(E(53) + 0.5, SUN, FACE(SUN, 2.05, 2.2), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), face: 0, look: [0, 0], smile: 0.6, brow: 0.6, talk: 1 }]] });
  go(wq(54, "They're", 1), SUN, ON(SUN, 1.5, 1.4), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN), face: 0, look: [0, 0], smile: 0.6, talk: 1 }]], cat: [[0, { ...catAt(SUN, 0.07), pose: 'sit', dir: 1 }]] });
  T.end = r3(S(55) - 0.15);
  go(T.end, SUN, WIDE(1.3, 1.0, 0.5, 0.55), { grade: 'saturate(1.05) brightness(1.03)', bo: [[0, { ...at(SUN, 0, 0, 0.9), back: 1, sit: 1 }]], cat: [[0, { ...catAt(SUN, 0.07), pose: 'sit', dir: 1 }]] });
  T.quiet0 = r3(wq(12, 'The', 1)); T.quiet1 = r3(E(12) + 1.2); T.hum = r3(HUM); T.runEnd = r3(S(47) + 0.2); T.l19 = [S(19), E(19)];
  const dur = r3(E(55) + 2.2);
  go(dur, SUN, WIDE(1.0, 1.0), { card: 1 });
  const btnTable = (t, b, P) => { const [x, y] = P(...BTN), s = b.dh / 1300, lit = 0.6 + 0.4 * Math.sin(t * 5); return `<g filter="url(#lit)"><rect x="${n(x - 70 * s)}" y="${n(y - 190 * s)}" width="${n(140 * s)}" height="${n(16 * s)}" rx="${n(4 * s)}" fill="#8a5a3c" stroke="#1b1936" stroke-width="${n(4 * s)}"/><rect x="${n(-8 * s + x - 50 * s)}" y="${n(y - 176 * s)}" width="${n(14 * s)}" height="${n(176 * s)}" fill="#6e4630"/><rect x="${n(x + 36 * s)}" y="${n(y - 176 * s)}" width="${n(14 * s)}" height="${n(176 * s)}" fill="#6e4630"/><rect x="${n(x - 34 * s)}" y="${n(y - 214 * s)}" width="${n(68 * s)}" height="${n(26 * s)}" rx="${n(6 * s)}" fill="#2b2f3a" stroke="#1b1936" stroke-width="${n(4 * s)}"/><ellipse cx="${n(x)}" cy="${n(y - 216 * s)}" rx="${n(24 * s)}" ry="${n(11 * s)}" fill="#ff3b3b" stroke="#1b1936" stroke-width="${n(4 * s)}"/><ellipse cx="${n(x - 6 * s)}" cy="${n(y - 219 * s)}" rx="${n(8 * s)}" ry="${n(3 * s)}" fill="#fff" opacity="${n(0.5 * lit)}"/></g>`; };
  for (const sh0 of SHOTS) if (sh0.img === ROOM) { const prev = sh0.svgB; sh0.svgB = (t, b, P, d) => btnTable(t, b, P) + (prev ? prev(t, b, P, d) : ''); }
  const ledge = (t, b, P) => { const [x0, y0] = P(0, 0.985), [x1] = P(1, 1); return `<g filter="url(#lit)"><rect x="${n(x0 - 10)}" y="${n(y0)}" width="${n(x1 - x0 + 20)}" height="600" fill="#c9b59a" stroke="#1b1936" stroke-width="5"/><rect x="${n(x0 - 10)}" y="${n(y0)}" width="${n(x1 - x0 + 20)}" height="${n(b.dh * 0.02)}" fill="#e2d2b8" stroke="#1b1936" stroke-width="4"/></g>`; };
  for (const sh0 of SHOTS) if (sh0.img === '07_noon_city' && sh0.bo) { const prev = sh0.svgF; sh0.svgF = (t, b, P, d) => (prev ? prev(t, b, P, d) : '') + ledge(t, b, P); }
  const manq = (t, b, P) => { const [x, y] = P(0.78, 0.9), s = b.dh / 1000; return `<g filter="url(#lit)" transform="translate(${n(x)},${n(y)}) scale(${n(s)})"><ellipse cx="0" cy="0" rx="70" ry="14" fill="#2a2a2a"/><rect x="-6" y="-200" width="12" height="200" fill="#4a4a4a" stroke="#1b1936" stroke-width="4"/><path d="M -70 -200 Q -84 -330 -46 -420 L 46 -420 Q 84 -330 70 -200 Q 0 -180 -70 -200 Z" fill="#c8202c" stroke="#1b1936" stroke-width="6" stroke-linejoin="round"/><path d="M 0 -420 L 0 -210" stroke="#8f121c" stroke-width="5"/><circle cx="-10" cy="-360" r="7" fill="#f2d16b"/><circle cx="-10" cy="-310" r="7" fill="#f2d16b"/><rect x="-14" y="-450" width="28" height="34" fill="#e9dccb" stroke="#1b1936" stroke-width="4"/><ellipse cx="0" cy="-500" rx="46" ry="58" fill="#efe3d2" stroke="#1b1936" stroke-width="5"/><path d="M -46 -510 Q 0 -580 46 -510 Q 40 -560 0 -566 Q -40 -560 -46 -510 Z" fill="#3a2a22"/></g>`; };
  const posts = (t, b, P) => { let g = ''; const s = b.dh / 1000; const pts = [0.3, 0.7].map((px) => P(px, 0.97)); for (const [x, y] of pts) g += `<rect x="${n(x - 8 * s)}" y="${n(y - 190 * s)}" width="${n(16 * s)}" height="${n(190 * s)}" fill="#c9a24a" stroke="#1b1936" stroke-width="${n(4 * s)}"/><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(40 * s)}" ry="${n(10 * s)}" fill="#8a6a2a" stroke="#1b1936" stroke-width="${n(3 * s)}"/><circle cx="${n(x)}" cy="${n(y - 196 * s)}" r="${n(14 * s)}" fill="#e0bd5a" stroke="#1b1936" stroke-width="${n(4 * s)}"/>`;
    const [a, c] = pts; g += `<path d="M ${n(a[0])} ${n(a[1] - 175 * s)} Q ${n((a[0] + c[0]) / 2)} ${n(a[1] - 110 * s)} ${n(c[0])} ${n(c[1] - 175 * s)}" stroke="#b5202a" stroke-width="${n(14 * s)}" fill="none"/>`; return `<g filter="url(#lit)">${g}</g>`; };
  const roof = (col, top) => (t, b, P) => { const [x0, y0] = P(0, top), [x1] = P(1, 1); return `<g filter="url(#lit)"><rect x="${n(x0 - 10)}" y="${n(y0)}" width="${n(x1 - x0 + 20)}" height="800" fill="${col}" stroke="#1b1936" stroke-width="5"/></g>`; };
  const ADD = { '18_dinner': ['svgB', manq], '28_queue': ['svgF', posts], '23_stars': ['svgF', roof('#15161f', 0.985)], '29_sunrise': ['svgF', roof('#7a5a3e', 0.99)], '24_far_light': ['svgF', roof('#1a1712', 0.99)] };
  for (const sh0 of SHOTS) { const ad = ADD[sh0.img]; if (!ad || (['23_stars', '29_sunrise', '24_far_light'].includes(sh0.img) && !sh0.bo)) continue; const k = ad[0], prev = sh0[k]; sh0[k] = (t, b, P, d) => (k === 'svgB' ? ad[1](t, b, P) + (prev ? prev(t, b, P, d) : '') : (prev ? prev(t, b, P, d) : '') + ad[1](t, b, P)); }
  for (const sh0 of SHOTS) {
    if (sh0.img === '23_stars') { const prev = sh0.fxB; sh0.fxB = (c, t, b, P, d) => { const [, y0] = P(0, 0.72); const g = c.createLinearGradient(0, y0, 0, y0 + 0.2 * b.dh); g.addColorStop(0, 'rgba(4,6,12,0)'); g.addColorStop(0.35, 'rgba(4,6,12,.92)'); g.addColorStop(1, 'rgba(4,6,12,.98)'); c.fillStyle = g; c.fillRect(0, y0, c.canvas.width, c.canvas.height); if (prev) prev(c, t, b, P, d); }; }
    if (sh0.img === '26_lamp') { const prev = sh0.fxB; sh0.fxB = (c, t, b, P, d) => { for (const [px, py, r] of [[0.47, 0.45, 0.16], [0.415, 0.415, 0.05], [0.525, 0.405, 0.045]]) { const [x, y] = P(px, py); const g = c.createRadialGradient(x, y, 0, x, y, r * b.dw); g.addColorStop(0, 'rgba(6,10,16,.95)'); g.addColorStop(0.6, 'rgba(6,10,16,.7)'); g.addColorStop(1, 'rgba(6,10,16,0)'); c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height); } if (prev) prev(c, t, b, P, d); }; }
    if (sh0.img === '25_run_road') { const prev = sh0.fxB; sh0.fxB = (c, t, b, P, d) => { for (const [px, py, r] of [[0.647, 0.72, 0.045], [0.647, 0.74, 0.03]]) { const [x, y] = P(px, py); const g = c.createRadialGradient(x, y, 0, x, y, r * b.dw); g.addColorStop(0, 'rgba(8,12,18,.95)'); g.addColorStop(1, 'rgba(8,12,18,0)'); c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height); } const [wx, wy] = P(0.757, 0.715); glow(c, wx, wy, 0.03 * b.dw, 'rgba(255,200,110,A)', 0.6 + 0.2 * Math.sin(t * 4)); if (prev) prev(c, t, b, P, d); }; }
    if (sh0.img === '12_tap') { const prev = sh0.svgB; sh0.svgB = (t, b, P, d) => { const [x0, y0] = P(0.6, 0.83), [x1, y1] = P(0.6, 0.6), [x2, y2] = P(0.555, 0.6), s = b.dh / 1000; const pipe = `M ${n(x0)} ${n(y0)} L ${n(x1)} ${n(y1 + 20 * s)} Q ${n(x1)} ${n(y1 - 30 * s)} ${n((x1 + x2) / 2)} ${n(y1 - 30 * s)} Q ${n(x2)} ${n(y2 - 30 * s)} ${n(x2)} ${n(y2 + 10 * s)}`; return `<g filter="url(#lit)"><path d="${pipe}" stroke="#1b1936" stroke-width="${n(30 * s)}" fill="none" stroke-linecap="round"/><path d="${pipe}" stroke="#b8c0cc" stroke-width="${n(20 * s)}" fill="none" stroke-linecap="round"/><rect x="${n(x0 + 18 * s)}" y="${n(y0 - 70 * s)}" width="${n(44 * s)}" height="${n(18 * s)}" rx="${n(6 * s)}" fill="#b8c0cc" stroke="#1b1936" stroke-width="${n(4 * s)}"/></g>` + (prev ? prev(t, b, P, d) : ''); }; }
  }
  // ---- captions (script words, auto-chunked, phrases shown as numbers) ----
  const DISP = { l01: [['forty-one.', '41.']], l05: [['five star', '5-STAR']], l10: [['five past twelve,', '12:05,']], l13: [['twenty fourteen,', '2014,']], l14: [['fifteen minutes', '15 MINUTES']], l16: [['one hundred and ninety times.', '190 TIMES.'], ['Two out of three', '2 OUT OF 3']], l17: [['fifteen minutes.', '15 MINUTES.']], l20: [['thirty one times.', '31 TIMES.'], ['four words', '4 WORDS']] };
  const HL = { l01: ['mannequin.', 'answer.'], l03: ['best'], l04: ['gone.'], l05: ['sports', 'breakfast.', 'hotel.'], l06: ['two.'], l08: ['money'], l09: ['real.'], l10: ['never'], l11: ['people'], l12: ['quiet.'], l13: ['experiment.'], l14: ['button.'], l15: ['shock.'], l16: ['190', '3'], l17: ['nothing.', 'forever.'], l18: ['mum.'], l20: ['31'], l21: ['lights'], l22: ['blinked.', 'mine.'], l23: ['humming.'], l24: ['signal.', 'cried.'], l25: ['gave'], l26: ['rotting'], l27: ['Barking.', 'Scratching.', 'home.'], l28: ['door.', "didn't"], l29: ['cat.', 'Queue...'], l30: ['jokes.'], l31: ['face.', 'saw.'], l32: ['worse.'], l33: ['birthday', 'myself.'], l34: ['clapped.', 'quiet.'], l35: ['mannequin', 'day.'], l36: ['crazy?', 'someone.'], l37: ['threat.'], l38: ['Quietly.'], l39: ['old'], l40: ['legs'], l41: ['miss'], l42: ['stars.'], l43: ['look!', 'no'], l44: ['hurts.'], l45: ['light.'], l46: ['ran.', "here!"], l47: ['lamp.', 'nobody.'], l48: ['understood'], l49: ['here.'], l50: ['big'], l51: ['queue.', 'first.'], l52: ['stranger.'], l53: ['remember'], l54: ['silence'] };
  const CAPS_OUT = [];
  for (const k of Object.keys(WD)) {
    if (k === 'l55') continue;
    let toks = WD[k].map((x) => ({ w: x.w, a: x.a, b: x.b }));
    for (const [ph, rep] of DISP[k] || []) { const pw = ph.split(' '); for (let i = 0; i + pw.length <= toks.length; i++) { if (pw.every((p, j) => norm(toks[i + j].w) === norm(p))) { toks.splice(i, pw.length, { w: rep, a: toks[i].a, b: toks[i + pw.length - 1].b, num: 1 }); break; } } }
    const hl = new Set((HL[k] || []).map(norm));
    const chunks = []; let curc = [];
    for (const tk of toks) { curc.push(tk); const len = curc.reduce((q, x) => q + x.w.length + 1, 0); if (/[.,?!…]$/.test(tk.w) || curc.length >= 4 || len > 22) { chunks.push(curc); curc = []; } }
    if (curc.length) chunks.push(curc);
    // merge 1-word tails into previous chunk when short
    for (let i = chunks.length - 1; i > 0; i--) if (chunks[i].length === 1 && chunks[i - 1].length <= 2 && !/[.?!]$/.test(chunks[i - 1][chunks[i - 1].length - 1].w)) { chunks[i - 1].push(...chunks[i]); chunks.splice(i, 1); }
    chunks.forEach((c, i) => { const a = c[0].a - 0.05, nb = i < chunks.length - 1 ? chunks[i + 1][0].a - 0.06 : c[c.length - 1].b + 0.45;
      const words = c.map((x) => ({ w: x.w.toUpperCase().replace(/…/g, '...'), a: r3(x.a), hl: hl.has(norm(x.w)) || !!x.num }));
      CAPS_OUT.push({ text: words.map((x) => x.w).join(' '), words, a: r3(a), b: r3(nb), col: k === 'l19' ? '#cfe8ff' : undefined }); });
  }
  for (let i = 0; i < CAPS_OUT.length - 1; i++) CAPS_OUT[i].b = Math.min(CAPS_OUT[i].b, CAPS_OUT[i + 1].a - 0.01);
  // voicemail: quoted, italic-blue
  PUSH.push(LOOK_T, BOOM, ZAP1, TRIP, wq(24, 'cried.'), wq(45, 'light.'));
  return { shots: SHOTS, caps: CAPS_OUT, labels: LABELS, push: PUSH.map(r3), sfx: SFX, amb: AMB, mus: MUS, T, dur };
}
const LOOK = {
  def: { m: [0.95, 0.95, 0.97], add: [0, 0, 0], rim: '#ffffff', rx: 5, ry: 5, ra: 0.5 },
};
const GRADE = {};
if (typeof module !== 'undefined') module.exports = { MAKE };
