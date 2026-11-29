// Part 3 scenes: down to the glowing window, the knock, the old man's garden, the flower — and one drop.
const PLATES = ['j_window', 'd_roofs', 'c_stairs', 'k_door', 'l_garden', 'm_flower', 'a_hook_city'];
function rainAlpha() { return 0; }
const TICKS = { 'THE BOTTOM': ['GOING DOWN', 'THE BOTTOM'] };
const GAUGE_COL = ['#ffcf7a', '#c46a1e'], GAUGE_LABEL = 'DEPTH';
const END_TEXT = 'WATCH PART 1 →', END_SIZE = 96, END_BTN = '';
const TT0 = window.TL.T;
function gaugeLevel(t) { return lerp(0.08, 1, es(t, 0, TT0.basement + 1)); }
const LOOK = {
  def: { m: [0.9, 0.9, 0.92], add: [0, 0, 0], rim: '#ffffff', rx: 5, ry: 5, ra: 0.6 },
  j_window: { m: [0.55, 0.55, 0.62], add: [0, 0, 0.02], rim: '#ffb35c', rx: 0, ry: 6, ra: 0.9 },
  d_roofs: { m: [0.85, 0.82, 0.8], add: [0.02, 0.01, 0], rim: '#ffb35c', rx: -7, ry: 3, ra: 0.8 },
  c_stairs: { m: [0.75, 0.74, 0.76], add: [0.02, 0.01, 0], rim: '#ffd9a0', rx: 0, ry: 7, ra: 0.8 },
  k_door: { m: [0.7, 0.66, 0.62], add: [0.03, 0.01, 0], rim: '#ffb35c', rx: 0, ry: -7, ra: 1 },
  l_garden: { m: [1.0, 0.92, 0.8], add: [0.05, 0.03, 0], rim: '#ffcf7a', rx: -6, ry: 5, ra: 1 },
  m_flower: { m: [1.0, 0.95, 0.86], add: [0.04, 0.03, 0.01], rim: '#ffe2a0', rx: 6, ry: 6, ra: 0.9 },
  a_hook_city: { m: [0.8, 0.84, 0.92], add: [0, 0.01, 0.03], rim: '#cfe2ff', rx: -6, ry: 5, ra: 0.8 },
};
function DIM(s, t) { return s.img === 'j_window' ? 0.75 : 1; }
function SHIMMER() { return 0; }
function GRADE(s, t) {
  const warm = es(t, 3, TT0.garden); // warmth grows until the garden
  if (s.img === 'j_window') return { f: 'saturate(0.6) brightness(0.72) contrast(1.15)', tint: 'rgba(5,8,20,.2)' };
  if (s.img === 'a_hook_city') return { f: 'saturate(0.35) brightness(0.8) contrast(1.05)', tint: 'rgba(20,30,45,.2)' };
  if (s.img === 'l_garden' || s.img === 'm_flower') return { f: 'saturate(1.08) contrast(1.05)' };
  return { f: `saturate(${n(0.7 + warm * 0.25)}) sepia(${n(warm * 0.35)}) contrast(1.06) brightness(${s.img === 'c_stairs' ? 0.8 : 0.95})` };
}
const PAIR = (s, t, X, Y, Hp) => { const [x, y, k] = pin(s, t, X, Y); return [x, y, Hp * k]; };
const WIN = [0.5, 0.72], OTHER = [[0.33, 0.29], [0.44, 0.26], [0.67, 0.27], [0.34, 0.52], [0.67, 0.52], [0.34, 0.73], [0.67, 0.73]];
function windowFX(c, t, b) {
  for (const [ox, oy] of OTHER) { const g = c.createRadialGradient(b.x + ox * b.dw, b.y + oy * b.dh, 0, b.x + ox * b.dw, b.y + oy * b.dh, 0.06 * b.dw); g.addColorStop(0, 'rgba(14,14,18,.95)'); g.addColorStop(0.6, 'rgba(14,14,18,.85)'); g.addColorStop(1, 'rgba(14,14,18,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  const [wx, wy] = [b.x + WIN[0] * b.dw, b.y + WIN[1] * b.dh], fl = 0.8 + 0.2 * Math.sin(t * 11) * Math.sin(t * 3.7);
  glow(c, wx, wy, 0.09 * b.dw + 120, 'rgba(255,176,80,A)', 0.75 * fl); glow(c, wx, wy, 0.035 * b.dw + 30, 'rgba(255,230,160,A)', 0.9 * fl);
}
const DOOR = [0.49, 0.705]; // the steel door at the end of the corridor (plate coords, bottom-centre)
function doorRect(b, open = 0) { const w = 0.1 * b.dw, h = 0.15 * b.dh, x = b.x + DOOR[0] * b.dw, y = b.y + DOOR[1] * b.dh; return { x, y, w, h, open }; }
const shells = (x, y, s, seed) => { const r = rng(seed); let g = ''; for (let i = 0; i < 9; i++) { const sx = x + (r() - 0.5) * 120 * s, sy = y + (r() - 0.5) * 30 * s, rr = (6 + r() * 9) * s; g += `<path d="M ${n(sx - rr)} ${n(sy)} A ${n(rr)} ${n(rr)} 0 0 1 ${n(sx + rr)} ${n(sy)} Z" fill="#efe6d6" stroke="#8a7a66" stroke-width="2"/><path d="M ${n(sx)} ${n(sy)} L ${n(sx)} ${n(sy - rr)} M ${n(sx)} ${n(sy)} L ${n(sx - rr * 0.6)} ${n(sy - rr * 0.7)} M ${n(sx)} ${n(sy)} L ${n(sx + rr * 0.6)} ${n(sy - rr * 0.7)}" stroke="#b8a88f" stroke-width="1.5"/>`; } return g; };
const ACT = {
  window(t, s) { let X = 540, Y = 1760, Hp = 300; if (s.near) { Y = 1820; Hp = 420; } const [x, y, hp] = PAIR(s, t, X, Y, Hp);
    return bo({ back: 1, hd: 0, aL: 10, aR: 10, head: Math.sin(t * 0.7) * 2, sqy: 1 + Math.sin(t * 2) * 0.01 }, x, y, hp, { shadowA: 0.6 }); },
  climb(t, s, b) { // climbing down a rope ladder past the rooftops
    const u = seg(t, s.a, s.b), [lx] = [b.x + 0.5 * b.dw], y = b.y + lerp(0.38, 0.8, u) * b.dh, hp = 0.13 * b.dh, ph = t * 4;
    let g = `<g stroke="#6b4a2f" stroke-width="5" fill="none"><line x1="${n(lx - 40)}" y1="${n(b.y)}" x2="${n(lx - 40)}" y2="${n(b.y + b.dh)}"/><line x1="${n(lx + 40)}" y1="${n(b.y)}" x2="${n(lx + 40)}" y2="${n(b.y + b.dh)}"/>`;
    for (let yy = b.y; yy < b.y + b.dh; yy += 0.025 * b.dh) g += `<line x1="${n(lx - 40)}" y1="${n(yy)}" x2="${n(lx + 40)}" y2="${n(yy)}"/>`;
    return g + '</g>' + bo({ back: 1, hd: 0, aL: 165 + Math.sin(ph) * 10, aR: 165 - Math.sin(ph) * 10, walk: ph, bob: Math.sin(ph * 2) * 4 }, lx, y + hp * 0.25, hp, { shadow: 0 });
  },
  down(t, s, b) { // walking down the same stairs toward us; mud, shells and an old high-water line
    const u = es(t, s.a, s.b), [x, y, k] = pin(s, t, 540, lerp(1250, 1560, u)), hp = lerp(380, 600, u) * k, wt = t * 4.5;
    let g = '';
    const hl = b.y + 0.3 * b.dh; g += `<rect x="0" y="${n(hl)}" width="${W}" height="${n(0.012 * b.dh)}" fill="#5a4630" opacity=".55"/>` + [0.18, 0.31, 0.72, 0.84].map((q) => `<rect x="${n(q * W)}" y="${n(hl)}" width="6" height="${n(30 + q * 60)}" fill="#5a4630" opacity=".4"/>`).join('');
    for (let i = 0; i < 4; i++) { const sy = b.y + (0.62 + i * 0.09) * b.dh; g += `<ellipse cx="${n(540 + (i % 2 ? 90 : -110))}" cy="${n(sy)}" rx="${n(160)}" ry="${n(12)}" fill="#4a3a28" opacity=".55"/>` + shells(540 + (i % 2 ? -120 : 140), sy, 0.8, 11 + i); }
    g += bo({ face: 0, walk: wt, bob: -Math.abs(Math.sin(wt)) * 6, aL: 20 + Math.sin(wt) * 12, aR: 20 - Math.sin(wt) * 12, look: [0, 0.8], open: blink(t, 0.5), brow: 0.7, smile: -0.3 }, x, y, hp);
    return g;
  },
  torch(t, s) {
    if (s.close) { const [x, y] = pin(s, t, 540, 1300); const reach = es(t, s.b - 0.8, s.b);
      let g = `<g filter="url(#lit)"><g transform="translate(${n(x)},${n(y)}) rotate(-12) scale(1.8)"><rect x="-90" y="-22" width="150" height="44" rx="10" fill="#5a5f6a" stroke="#1b1936" stroke-width="5"/><rect x="60" y="-30" width="40" height="60" rx="6" fill="#7a808c" stroke="#1b1936" stroke-width="5"/></g>` + shells(x - 40, y - 10, 1.8, 5) + shells(x + 110, y + 10, 1.5, 9) + `</g>`;
      // Bo's hand comes in to take it
      g += `<g filter="url(#lit)"><line x1="${n(x + 520)}" y1="${n(y - 420)}" x2="${n(lerp(x + 520, x + 40, reach))}" y2="${n(lerp(y - 420, y - 40, reach))}" stroke="#1b1936" stroke-width="86" stroke-linecap="round"/><line x1="${n(x + 520)}" y1="${n(y - 420)}" x2="${n(lerp(x + 520, x + 40, reach))}" y2="${n(lerp(y - 420, y - 40, reach))}" stroke="#f3efe6" stroke-width="70" stroke-linecap="round"/><circle cx="${n(lerp(x + 520, x + 40, reach))}" cy="${n(lerp(y - 420, y - 40, reach))}" r="48" fill="#2d2a55" stroke="#1b1936" stroke-width="6"/></g>`;
      return g; }
    const [x, y, hp] = PAIR(s, t, 540, 1560, 720), fl = t > TT0.pick + 0.35 && t < TT0.pick + 0.6 ? (Math.sin(t * 80) > 0 ? 1 : 0.2) : 0;
    return bo({ prop: 'torch', propA: fl, aR: 70, aL: 15, look: [0.6, 0.6], open: blink(t, 0.9) * (1 + fl * 0.1), brow: 0.4, smile: 0.1, face: 0.2 }, x, y, hp);
  },
  corridor(t, s, b) { // walking toward the steel door; light leaks under it; his long shadow comes toward us
    const u = es(t, s.a, s.b), d = doorRect(b);
    let g = doorSVG(d, t);
    const [x, y, k] = pin(s, t, 540, s.near ? lerp(1700, 1620, u) : lerp(1800, 1700, u)), hp = (s.near ? 640 : 520) * k * lerp(1, 0.94, u), wt = t * 4;
    g += `<path d="M ${n(x - 40 * hp / 480)} ${n(y)} L ${n(x + 40 * hp / 480)} ${n(y)} L ${n(x + 260)} ${n(H + 40)} L ${n(x - 260)} ${n(H + 40)} Z" fill="#000" opacity=".5" filter="url(#soft)"/>`;
    return g + bo({ back: 1, walk: wt, bob: -Math.abs(Math.sin(wt)) * 5, aL: 12 + Math.sin(wt) * 10, aR: 12 - Math.sin(wt) * 10 }, x, y, hp, { shadow: 0 });
  },
  knock(t, s, b) {
    const d = doorRect(b);
    if (s.close) { // his face when the knocks answer
      const jump = TT0.K2 - 0.05 < t ? Math.exp(-(t - TT0.K2) * 2.5) * Math.abs(Math.sin((t - TT0.K2) * 9)) : 0; const [x, y, hp] = PAIR(s, t, 540, 1700, 1050);
      return doorSVG(d, t) + bo({ face: 0.1, look: [-0.3, -0.1], open: 1.15, brow: 1.4, mouth: 0.45, smile: -0.6, aL: 40 + jump * 60, aR: 40 + jump * 60, bob: -jump * 60, sqy: 1 - jump * 0.05 }, x, y, hp, { shadow: 0 });
    }
    let g = doorSVG(d, t); const [x, y, hp] = PAIR(s, t, 540, 1720, 820);
    let k = 0; for (let i = 0; i < 3; i++) { const a = t - (TT0.K1 + i * 0.36); if (a > -0.15 && a < 0.2) k = Math.max(k, Math.sin(cl((a + 0.15) / 0.35) * PI)); }
    return g + bo({ back: 1, aR: 120 + k * 25, aL: 12, tilt: k * 2 }, x, y, hp, { shadow: 0 });
  },
  open(t, s, b) { const u = es(t, s.a, s.a + 1.1), d = doorRect(b, u); const [x, y, hp] = PAIR(s, t, 540, 1720, 820);
    return doorSVG(d, t) + bo({ back: 1, aL: 12, aR: 12, sqy: 1 + u * 0.02 }, x, y, hp, { shadow: 0, op: 1 - u * 0.25 }); },
  garden(t, s, b) {
    const talk = t > TT0.says && t < TT0.home + 1.5 ? Math.abs(Math.sin(t * 9)) : 0;
    const old = { beard: 1, hd: 1, face: -0.35, look: [-0.6, 0], prop: 'lantern', aR: 55, aL: 15, open: blink(t, 1.3) * 0.85, brow: -0.2, smile: 0.8, head: Math.sin(t * 0.8) * 3 + talk * 2, sqy: 0.96 + Math.sin(t * 1.5) * 0.01 };
    const bo0 = { hd: 1, face: 0.4, look: [0.7, -0.1], open: blink(t, 0.4) * 1.06, brow: 0.3, smile: s.boc ? 0.5 : 0.2, mouth: 0, aL: 12, aR: 12 };
    let g = '';
    if (s.oldc) { const [x, y, hp] = PAIR(s, t, 560, 1700, 1000); return bo(old, x, y, hp) + lanternGlow(x, y, hp); }
    if (s.boc) { const [x, y, hp] = PAIR(s, t, 520, 1700, 1000); return bo(bo0, x, y, hp) + `<circle cx="${n(x + (0.4 * 36 + 40 + 6) * hp / 480)}" cy="${n(y - 362 * hp / 480 + 8 * hp / 480)}" r="${n(6 * hp / 480)}" fill="#bfe8ff" opacity=".9"/>`; }
    let bx = 380, ox = 720, by = 1700, H0 = 520; if (s.two) { bx = 300; ox = 760; by = 1720; H0 = 760; }
    const [x1, y1, h1] = PAIR(s, t, bx, by, H0), [x2, y2, h2] = PAIR(s, t, ox, by + 10, H0 * 0.94);
    return bo(bo0, x1, y1, h1) + bo(old, x2, y2, h2) + lanternGlow(x2, y2, h2);
  },
  flower(t, s, b) { const [x1, y1, h1] = PAIR(s, t, 250, 1780, 380), [x2, y2, h2] = PAIR(s, t, 840, 1790, 360);
    return bo({ hd: 1, face: 0.5, look: [0.6, -0.6], smile: 0.6, open: blink(t, 0.4), aL: 12, aR: 12 }, x1, y1, h1) + bo({ beard: 1, hd: 1, face: -0.5, look: [-0.6, -0.6], smile: 0.8, prop: 'lantern', aR: 50, aL: 12, open: 0.85 }, x2, y2, h2); },
  drop(t, s) { // one drop, slow motion, onto his hood
    const [x, y, hp] = PAIR(s, t, 540, 1760, 900), sc = hp / 480, hoodTop = y - 362 * sc - 134 * sc;
    const u = seg(t, TT0.drop - 2.6, TT0.drop), dy = lerp(-80, hoodTop, u * u * 0.4 + u * 0.6);
    let g = bo({ hd: 0, face: 0, look: [0, -1], head: -6, open: 1.08, brow: 0.9, smile: -0.2, aL: 12, aR: 12 }, x, y, hp, { shadow: 0 });
    if (t < TT0.drop) g += `<path d="M ${n(x)} ${n(dy - 92)} C ${n(x - 12)} ${n(dy - 40)} ${n(x - 44)} ${n(dy)} ${n(x)} ${n(dy + 36)} C ${n(x + 44)} ${n(dy)} ${n(x + 12)} ${n(dy - 40)} ${n(x)} ${n(dy - 92)} Z" fill="#cfe6ff" stroke="#ffffff" stroke-width="3" opacity=".95"/>`;
    return g;
  },
};
function doorSVG(d, t) { const leak = 0.7 + 0.3 * Math.sin(t * 5) * Math.sin(t * 1.7), ow = d.w * (1 - d.open * 0.85);
  return `<g filter="url(#lit)"><rect x="${n(d.x - d.w / 2)}" y="${n(d.y - d.h)}" width="${n(d.w)}" height="${n(d.h)}" fill="#ffd27a" opacity="${n(d.open)}"/><rect x="${n(d.x - d.w / 2)}" y="${n(d.y - d.h)}" width="${n(ow)}" height="${n(d.h)}" fill="#4a4e56" stroke="#1b1936" stroke-width="4"/><rect x="${n(d.x - d.w / 2 + ow * 0.12)}" y="${n(d.y - d.h * 0.85)}" width="${n(ow * 0.76)}" height="${n(d.h * 0.3)}" fill="none" stroke="#2c3036" stroke-width="3"/><circle cx="${n(d.x - d.w / 2 + ow * 0.85)}" cy="${n(d.y - d.h * 0.45)}" r="${n(d.w * 0.05)}" fill="#8a8f98"/></g><rect x="${n(d.x - d.w / 2)}" y="${n(d.y - 3)}" width="${n(d.w)}" height="6" fill="#ffcf70" opacity="${n(leak)}"/>`; }
const lanternGlow = (x, y, hp) => '';
const FXB = {
  window(t, s, b) { windowFX(bg, t, b); },
  k(t) { },
  corridor(t, s, b) { const d = doorRect(b); glow(bg, d.x, d.y, 420, 'rgba(255,180,90,A)', 0.35); bg.fillStyle = 'rgba(0,0,0,.25)'; bg.fillRect(0, 0, W, H); },
  knock(t, s, b) { const d = doorRect(b); glow(bg, d.x, d.y, 420, 'rgba(255,180,90,A)', 0.35); bg.fillStyle = 'rgba(0,0,0,.25)'; bg.fillRect(0, 0, W, H); },
  open(t, s, b) { const d = doorRect(b); glow(bg, d.x, d.y, 420, 'rgba(255,180,90,A)', 0.35); },
  garden(t, s, b) { for (const [lx, ly] of [[0.17, 0.09], [0.45, 0.22], [0.86, 0.24], [0.2, 0.36], [0.33, 0.52], [0.04, 0.6], [0.92, 0.6], [0.7, 0.4]]) glow(bg, b.x + lx * b.dw, b.y + ly * b.dh, 0.12 * b.dw, 'rgba(255,190,90,A)', 0.35 + 0.1 * Math.sin(t * 4 + lx * 9)); },
  flower(t, s, b) { // hide the painted flower head, then our petals open
    const [fx, fy] = [b.x + 0.47 * b.dw, b.y + 0.51 * b.dh], R = 0.17 * b.dw, u = es(t, TT0.flower - 0.2, TT0.flower + 1.6);
    const g = bg.createRadialGradient(fx, fy, 0, fx, fy, R * 1.15); g.addColorStop(0, 'rgba(150,135,118,1)'); g.addColorStop(0.75, 'rgba(150,135,118,.95)'); g.addColorStop(1, 'rgba(150,135,118,0)'); bg.fillStyle = g; bg.fillRect(fx - R * 1.3, fy - R * 1.3, R * 2.6, R * 2.6);
    glow(bg, W * 0.55, 0, 1200, 'rgba(255,225,150,A)', 0.25 + 0.25 * u);
    bg.save(); bg.translate(fx, fy); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI + 0.1, L = R * (0.25 + 0.75 * u); bg.save(); bg.rotate(a); bg.fillStyle = i % 2 ? '#ffd23a' : '#ffc61a'; bg.strokeStyle = '#c98a10'; bg.lineWidth = 2; bg.beginPath(); bg.ellipse(L * 0.55, 0, L * 0.55, R * 0.13 * (0.5 + 0.5 * u), 0, 0, 7); bg.fill(); bg.stroke(); bg.restore(); }
    bg.fillStyle = '#c47a12'; bg.beginPath(); bg.arc(0, 0, R * 0.22, 0, 7); bg.fill(); bg.restore(); },
  drop(t, s, b) { },
};
const FXF = {
  corridor(t, s, b) { }, knock(t, s, b) { },
  open(t, s, b) { const u = es(t, s.a + 0.3, s.a + 1.5); const d = doorRect(b); glow(fg, d.x, d.y - d.h / 2, 300 + u * 1800, 'rgba(255,215,140,A)', 0.4 + 0.6 * u); fg.fillStyle = `rgba(255,236,190,${0.75 * u})`; fg.fillRect(0, 0, W, H); },
  garden(t, s, b) { if (s.oldc || s.two) { const [x, y, hp] = s.oldc ? pin(s, t, 560, 1700).slice(0, 2).concat([1000]) : pin(s, t, 760, 1730).slice(0, 2).concat([760 * 0.94]); const sc = hp / 480; glow(fg, x + 110 * sc, y - 220 * sc, 220 * sc + 60, 'rgba(255,190,90,A)', 0.5 + 0.08 * Math.sin(t * 9)); }
    if (t < s.a + 0.4 && s.act === 'garden' && !s.oldc && !s.two && !s.boc) { fg.fillStyle = `rgba(255,236,190,${0.75 * (1 - seg(t, s.a, s.a + 0.4))})`; fg.fillRect(0, 0, W, H); } },
  flower(t, s, b) { },
  drop(t, s, b) { if (t > TT0.drop - 0.02) { fg.fillStyle = '#000'; fg.fillRect(0, 0, W, H); } },
};
function OVER(c, t, s) { }
