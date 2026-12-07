// ---------- Part 2 (December): captions, shots, scenes ----------
const Y_ = (txt) => `<tspan fill="#ffd54d">${txt}</tspan>`;
const CAPS = {
  n01: 'PEOPLE JUMP WHEN|THEY LIE. ' + Y_('PART 2.'), n02: 'AND IT’S ' + Y_('DECEMBER.') + '|THE WORST MONTH|TO BE A LIAR.',
  n03: 'A KID SITS ON|' + Y_('SANTA’S') + ' LAP.', n04: '“I’VE BEEN GOOD|ALL YEAR.”', n05: 'SANTA GOES|' + Y_('UP WITH HIM.'),
  n06: 'CHRISTMAS DINNER.|AUNTIE PUTS DOWN|THE TURKEY.', n07: '“I MADE IT ALL|FROM SCRATCH.”', n08: 'THE ' + Y_('SUPERMARKET BAG') + '|FALLS OUT OF HER COAT…|ON THE WAY UP.',
  n09: 'OPENING PRESENTS.|DAD UNWRAPS ' + Y_('A TIE.'), n10: '“OH. IT’S EXACTLY|WHAT I WANTED.”', n11: 'THE WHOLE FAMILY JUST|LOOKS AT ' + Y_('THE CEILING.'),
  n12: 'HIS SON GETS|' + Y_('A ROBOT.'), n13: '“I’LL SHARE IT|WITH MY SISTER.”', n14: Y_('ROBOT') + ' AND ALL.',
  n15: Y_('SECRET SANTA') + '|AT THE OFFICE.', n16: '“I PUT A LOT OF|THOUGHT INTO THIS.”', n17: 'IT’S A MUG.|' + Y_('THE MUG JUMPS TOO.'),
  n18: 'AT THE ' + Y_('DOCTOR’S.'), n19: '“HOW MUCH WATER|DO YOU DRINK?”', n20: '“EIGHT GLASSES|A DAY.”', n21: 'THE DOCTOR JUST|WRITES: ' + '<tspan fill="#ff5f8f">LIAR.</tspan>',
  n22: '“SORRY, YOU’RE BREAKING UP,|I CAN’T HEAR YOU…”', n23: 'NOW HE ACTUALLY IS|BREAKING UP. ' + Y_('BAD SIGNAL|UP THERE.'),
  n24: 'SOMEONE RINGS|THE ' + Y_('DOORBELL.'), n25: '“WE’RE NOT HOME!”', n26: 'THE WHOLE FAMILY|' + Y_('FLIES PAST THE WINDOW.'),
  n27: 'THE ' + Y_('DRIVING TEST.'), n28: '“OH YES, I’VE DEFINITELY|DRIVEN BEFORE.”', n29: Y_('CAR AND ALL.') + '|THE EXAMINER IS STILL|IN THE PASSENGER SEAT.',
  n30: 'A SELFIE.|“NO FILTER.”', n31: 'THE ' + Y_('PHONE') + ' GOES UP FIRST.',
  n32: 'AND THE ' + Y_('CAT?') + '|THE CAT NEVER|SAYS A WORD.', n33: 'BUT IN HER HEAD SHE ' + Y_('THINKS') + ':|“I WANT TO GO OUTSIDE.”', n34: 'DOOR OPENS.|“…I WANT TO COME INSIDE.”',
  n35: 'SHE’S BEEN BOUNCING IN THAT|DOORWAY SINCE ' + Y_('TUESDAY.'), n36: Y_('5 A.M.') + ' SHE THINKS:|“I HAVEN’T EATEN|IN YEARS.”', n37: 'THE BOWL IS FULL.|SHE’S ON ' + Y_('TOP OF THE FRIDGE.'),
  n38: 'THEN IT’S ' + Y_('MIDNIGHT.') + '|NEW YEAR’S EVE.', n39: 'EVERYONE MAKES|THEIR ' + Y_('RESOLUTIONS.'), n40: '“THIS YEAR, I’M GOING|TO THE GYM EVERY|SINGLE DAY.”',
  n41: 'AND THAT’S WHY,|IN THIS TOWN…', n42: 'THE FIREWORKS|' + Y_('ARE PEOPLE.'),
  n43: 'AND ME? I SAID:', n44: '“THERE DEFINITELY|WON’T BE A PART THREE.”', n45: '…SEE YOU IN|' + Y_('PART THREE.'), n46: 'FOLLOW FOR MORE.',
};
const JJ = (k) => J.find((q) => q.k === k);
const CUTS = [
  ['hook', -1], ['dec', s_('n02') - 0.05], ['santa', s_('n03') - 0.05], ['turkey', s_('n06') - 0.05], ['tie', s_('n09') - 0.05], ['robot', s_('n12') - 0.05],
  ['office', s_('n15') - 0.05], ['doctor', s_('n18') - 0.05], ['clip', s_('n21') - 0.05], ['phone', s_('n22') - 0.05], ['phsky', s_('n23') - 0.08],
  ['door', s_('n24') - 0.05], ['window', s_('n26') - 0.05], ['drive', s_('n27') - 0.05], ['carsky', s_('n29') - 0.08], ['selfie', s_('n30') - 0.05],
  ['catdoor', s_('n32') - 0.05], ['fridge', s_('n36') - 0.05], ['nye', s_('n38') - 0.05], ['fw', s_('n42') - 0.05], ['me', s_('n43') - 0.05], ['mesky', s_('n45') - 0.1], ['end', s_('n46') - 0.05],
];
const shotAt = (t) => { let c = CUTS[0]; for (const q of CUTS) if (t >= q[1]) c = q; return c; };
const ME = { skin: '#f6c9a0', shirt: '#ff8c69', pants: '#3d4a7a', hair: 'bowl', hairC: '#4a2f1c' };
const TOWN = [{ shirt: '#7bd389', hair: 'curly', hairC: '#2f2a24', skin: '#c98d62' }, { shirt: '#ff6f91', hair: 'short' }, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#e0a33a' }, { shirt: '#ffd166', hair: 'spiky', skin: '#e8b48a' }, { shirt: '#3b82c4', hair: 'bun', hairC: '#5a3a22' }, { shirt: '#e94b5f', hair: 'bald', hairC: '#888', skin: '#8d5a3b' }, { shirt: '#4cc38a', hair: 'long', hairC: '#2b2540', dress: 1, skin: '#e8b48a' }];
const MEH = (o) => Object.assign({ meh: 1 }, o);
const TABLE = (x0, x1, y, c = '#b77b4e') => BLK(x0, y, x1, y + 30, c, 14) + BLK(x0 + 20, y + 30, x0 + 44, GROUND, c, 8) + BLK(x1 - 44, y + 30, x1 - 20, GROUND, c, 8);
const airFace = (j, o) => Object.assign({}, o, { j, mouth: j.air ? 'o' : o.mouth, wide: j.air || o.wide });
function CEILING(y, hole) { let g = `<rect x="0" y="0" width="1080" height="${y}" fill="#f4efe6" stroke="${OUT}" stroke-width="${LW}"/>`; if (hole != null) g += `<path d="M ${hole - 90} ${y} L ${hole - 70} ${y - 60} L ${hole - 40} ${y - 30} L ${hole - 10} ${y - 80} L ${hole + 30} ${y - 40} L ${hole + 70} ${y} Z" fill="${OUT}"/>`; return g + LIGHTS(y + 24, 0); }
// ---------- December props ----------
const BULB = ['#e94b5f', '#ffd166', '#4cc38a', '#5fb3ff', '#ff8fd0'];
function LIGHTS(y, t) {
  let g = `<path d="M -20 ${y} ` + Array.from({ length: 12 }, (_, i) => `Q ${i * 100 + 50} ${y + 40} ${i * 100 + 100} ${y}`).join(' ') + `" stroke="#2f5a3a" stroke-width="5" fill="none"/>`;
  for (let i = 0; i < 24; i++) { const x = i * 50 + 25, yy = y + 20 - Math.abs(((i % 2) ? 1 : 0)) * 6, on = Math.floor(t * 3 + i) % 3 !== 0; g += `<rect x="${x - 8}" y="${n(yy)}" width="16" height="22" rx="4" fill="${BULB[i % 5]}" stroke="${OUT}" stroke-width="2.5" opacity="${on ? 1 : 0.45}"/>`; }
  return g;
}
function XTREE(x, y, s, t) {
  let g = `<g transform="translate(${x},${y}) scale(${s})">` + BLK(-26, -90, 26, 0, '#8a5a3c', 8);
  [[-190, -230, 190, -90], [-150, -350, 150, -230], [-105, -450, 105, -350], [-60, -530, 60, -450]].forEach(([a, b, c, d]) => { g += BLK(a, b, c, d, '#2f9a58', 14); });
  for (let i = 0; i < 14; i++) { const bx = -150 + ((i * 97) % 300), by = -120 - ((i * 53) % 380); if (Math.abs(bx) < 190 - (-by - 90) * 0.33) g += `<rect x="${bx - 10}" y="${by - 10}" width="20" height="20" fill="${BULB[i % 5]}" stroke="${OUT}" stroke-width="2.5" opacity="${Math.floor(t * 2 + i) % 3 ? 1 : 0.5}"/>`; }
  g += `<polygon points="0,-610 18,-570 60,-570 26,-545 40,-505 0,-530 -40,-505 -26,-545 -60,-570 -18,-570" fill="#ffd166" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>`;
  return g + `</g>`;
}
const GIFT = (x, y, w, h, c, r = '#ffd166') => BLK(x, y - h, x + w, y, c, 10) + `<rect x="${x + w / 2 - 7}" y="${y - h}" width="14" height="${h}" fill="${r}"/><rect x="${x}" y="${y - h / 2 - 6}" width="${w}" height="12" fill="${r}"/>`;
function SNOW(t, dens = 40) { let g = ''; for (let i = 0; i < dens; i++) { const x = ((i * 137) % 1080) + Math.sin(t * 1.3 + i) * 20, y = ((i * 211 + t * (60 + (i % 5) * 18)) % 1980) - 40, r = 5 + (i % 4) * 2; g += `<rect x="${n(x)}" y="${n(y)}" width="${r * 2}" height="${r * 2}" fill="#fff" opacity=".9" stroke="#c9d6e8" stroke-width="1.5"/>`; } return g; }
function NIGHTSKY(t) {
  let g = `<defs><linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1236"/><stop offset="1" stop-color="#2a3566"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#nsky)"/>`;
  for (let i = 0; i < 40; i++) g += `<rect x="${(i * 211) % 1080}" y="${(i * 97) % 1200}" width="6" height="6" fill="#fff" opacity="${n(0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)))}"/>`;
  return g + BLK(820, 200, 900, 280, '#fff4c9', 10);
}
function NIGHTSTREET(t) {
  let g = NIGHTSKY(t);
  const H = [[10, 200, 560, 0], [230, 230, 640, 1], [480, 200, 520, 2], [700, 180, 600, 3], [900, 200, 560, 4]];
  for (const [x, w, h, c] of H) g += HOUSE(x, w, h, c, t, '');
  g += `<rect width="1080" height="${GROUND - 40}" fill="#0b1236" opacity=".35"/>`;
  for (const [x, w, h] of H) for (const wy of [GROUND - 40 - h + h * 0.12, GROUND - 40 - h + h * 0.36]) for (const wx of [x + w * 0.12, x + w * 0.62]) g += `<rect x="${n(wx)}" y="${n(wy)}" width="${n(w * 0.26)}" height="${n(h * 0.16)}" fill="#ffd98a" stroke="${OUT}" stroke-width="3"/>`;
  g += LIGHTS(GROUND - 640, t);
  g += `<rect x="0" y="${GROUND - 40}" width="1080" height="70" fill="#c9cde0" stroke="${OUT}" stroke-width="3"/><rect x="0" y="${GROUND + 30}" width="1080" height="1920" fill="#eef4ff"/><line x1="0" y1="${GROUND + 30}" x2="1080" y2="${GROUND + 30}" stroke="${OUT}" stroke-width="3"/>`;
  for (let r = 0; r < 4; r++) for (let x = 30 + (r % 2) * 45; x < 1080; x += 90) g += STUD(x, GROUND + 80 + r * 60, '#dfe8f7', 12);
  return g + SNOW(t, 30);
}
function SPARKS(x, y, t, a, c) {
  if (a < 0) return '';
  let g = '';
  // trail
  for (let k = 0; k < 8; k++) { const yy = y + 60 + k * 45, op = 1 - k / 8; g += `<rect x="${n(x - 6 + Math.sin(t * 30 + k) * 8)}" y="${n(yy)}" width="12" height="12" fill="${BULB[(k + 1) % 5]}" opacity="${n(op)}"/>`; }
  // burst after 0.9 s
  const b = a - 0.9;
  if (b > 0 && b < 1.4) { const r = 60 + b * 280, op = 1 - b / 1.4; for (let i = 0; i < 16; i++) { const ang = (i / 16) * 2 * PI; g += `<rect x="${n(x + Math.cos(ang) * r - 9)}" y="${n(y - 150 + Math.sin(ang) * r - 9)}" width="18" height="18" fill="${c}" opacity="${n(op)}" transform="rotate(45,${n(x + Math.cos(ang) * r)},${n(y - 150 + Math.sin(ang) * r)})"/>`; } }
  return g;
}
function ROBOT(x, y, s) { return `<g transform="translate(${n(x)},${n(y)}) scale(${s})">` + BLK(-30, -60, 30, 0, '#9aa3b8', 8) + BLK(-24, -100, 24, -60, '#cfd6e6', 8) + `<rect x="-14" y="-88" width="10" height="10" fill="#5fb3ff"/><rect x="4" y="-88" width="10" height="10" fill="#5fb3ff"/><rect x="-3" y="-120" width="6" height="20" fill="${OUT}"/><rect x="-8" y="-128" width="16" height="10" fill="#e94b5f"/></g>`; }
function MUGB(x, y, s = 1) { return `<g transform="translate(${n(x)},${n(y)}) scale(${s})">` + BLK(-30, -60, 30, 0, '#ffffff', 8) + `<path d="M 30 -46 q 26 0 26 18 q 0 18 -26 18" stroke="${OUT}" stroke-width="5" fill="none"/>` + T(0, -20, '#1', 26, '#e94b5f', { flat: 1 }) + `</g>`; }
function CARB(x, y, s, o = {}) {
  let g = `<g transform="translate(${n(x)},${n(y)}) scale(${s})">`;
  g += BLK(-260, -170, 260, -40, o.c || '#e94b5f', 16) + BLK(-150, -270, 140, -170, o.c || '#e94b5f', 14);
  g += `<rect x="-130" y="-255" width="120" height="75" fill="#dff4ff" stroke="${OUT}" stroke-width="3"/><rect x="5" y="-255" width="120" height="75" fill="#dff4ff" stroke="${OUT}" stroke-width="3"/>`;
  g += (o.inside || '');
  for (const wx of [-170, 170]) g += BLK(wx - 50, -60, wx + 50, 20, '#2b2540', 10) + `<rect x="${wx - 18}" y="-38" width="36" height="36" fill="#9aa3b8"/>`;
  g += `<rect x="-260" y="-130" width="60" height="30" fill="#fff" stroke="${OUT}" stroke-width="3"/>` + `<rect x="190" y="-200" width="60" height="44" fill="#ffd166" stroke="${OUT}" stroke-width="3"/>` + T(220, -168, 'L', 34, '#e94b5f', { flat: 1 });
  return g + `</g>`;
}
function THINK(x, y, k, lines) {
  let g = `<g transform="translate(${x},${y}) scale(${n(k)})">`;
  for (const [cx, cy, r] of [[-250, -10, 110], [-120, -90, 120], [40, -100, 130], [200, -60, 120], [260, 50, 100], [130, 110, 110], [-40, 120, 115], [-200, 90, 105]]) g += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>`;
  for (const [cx, cy, r] of [[-250, -10, 106], [-120, -90, 116], [40, -100, 126], [200, -60, 116], [260, 50, 96], [130, 110, 106], [-40, 120, 111], [-200, 90, 101], [0, 0, 220]]) g += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`;
  lines.forEach((l, i) => { g += T(0, -40 + i * 70 - (lines.length - 3) * 35, l, 62, OUT, { flat: 1 }); });
  return g + `</g>`;
}
const DOTS = (pts, k) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${n(r * k)}" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>`).join('');
const XROOM = (t, wall, floor, o = {}) => ROOM(t, wall, floor, o) + (o.ceil ? '' : LIGHTS(330, t));

const SC = {
  hook(t) {
    let g = STREET(t);
    g += CAT(130, GROUND + 6, 0.55, t, MEH({ c: 'orange', look: [0.6, -0.6] })) + CAT(980, GROUND + 6, 0.5, t, MEH({ c: 'grey', look: [-0.6, -0.6] }));
    g += JP('hA', 250, GROUND, 0.8, Object.assign({ scarf: '#e94b5f' }, TOWN[0]), t) + JP('hB', 830, GROUND, 0.78, Object.assign({ scarf: '#4cc38a' }, TOWN[2]), t);
    g += JP('hero', 540, GROUND + 70, 1.05, Object.assign({ scarf: '#ffd166' }, ME), t);
    return g;
  },
  dec(t) {
    let g = STREET(t) + XTREE(540, GROUND + 10, 1.25, t);
    g += JP('hA', 230, GROUND + 60, 0.85, Object.assign({ scarf: '#e94b5f', santa: 1 }, TOWN[3]), t) + JP('hB', 860, GROUND + 60, 0.85, Object.assign({ scarf: '#4cc38a' }, TOWN[4]), t);
    g += GIFT(420, GROUND + 20, 90, 70, '#e94b5f') + GIFT(560, GROUND + 20, 110, 90, '#5fb3ff') + CAT(700, GROUND + 30, 0.5, t, MEH({ c: 'calico', look: [-0.5, -0.6] }));
    return g;
  },
  santa(t) {
    const CEIL = 300, js = JJ('santa'), gone = t > js.t0 + 0.35;
    let g = ROOM(t, '#ffe1d1', '#c7a07a', { ceil: CEIL }) + XTREE(860, GROUND - 10, 0.9, t);
    g += GIFT(120, GROUND - 10, 100, 80, '#4cc38a') + GIFT(230, GROUND - 10, 80, 60, '#e94b5f', '#fff');
    const j = jumpState('santa', t);
    // throne behind Santa (stays put)
    g += BLK(330, 900, 750, GROUND - 10, '#b8323f', 16) + BLK(310, 1160, 770, 1200, '#ffd166', 10);
    g += `<g transform="translate(0,${n(-j.dy * 1.1)})">`;
    g += PERSON(540, GROUND + 70, 1.12, { j: { dy: 0, sx: j.sx, sy: j.sy, air: j.air }, shirt: '#e94b5f', pants: '#e94b5f', skin: '#f2d0b5', hair: 'bald', hairC: '#fff', santa: 1, beard: 1, look: [-0.3, 0.6], mouth: 'smile' }, t);
    g += PERSON(500, GROUND + 70 - 120 * 1.12, 0.62, { j: { dy: 0, sx: j.sx, sy: j.sy, air: j.air }, shirt: '#5fb3ff', hair: 'spiky', hairC: '#3a2a1a', mouth: j.air ? 'o' : 'grin', wide: j.air, look: [0.4, -0.6] }, t);
    g += `</g>`;
    g += CEILING(CEIL, gone ? 520 : null);
    g += CAT(950, GROUND + 70, 0.5, t, MEH({ c: 'black', look: [-0.6, gone ? -1 : 0] }));
    if (t > s_('n04') && t < js.t0 + 0.1) g += BUB(400, 700, 'I’ve been good|all year.', t, s_('n04') + 0.05, 80, 62);
    return g;
  },
  turkey(t) {
    const CEIL = 300, ja = JJ('aunt'), gone = t > ja.t0 + 0.3, ta = s_('n08') + 0.5;
    let g = ROOM(t, '#ffe9c7', '#7a5a4a', { ceil: CEIL }) + XTREE(930, GROUND - 10, 0.7, t);
    g += PERSON(250, GROUND + 70, 0.95, Object.assign({ mouth: 'smile', look: [0.6, gone ? -1 : 0], party: '#5fb3ff' }, TOWN[0]), t);
    const j = jumpState('aunt', t);
    g += PERSON(700, GROUND + 70, 1.05, airFace(j, { shirt: '#7a62d6', hair: 'bun', hairC: '#c46a2a', mouth: 'grin', look: [-0.6, 0.4], apron: 1 }), t);
    g += TABLE(160, 900, 1150, '#ffffff');
    // the turkey
    g += `<ellipse cx="470" cy="1146" rx="130" ry="20" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + BLK(380, 1070, 560, 1140, '#c9803e', 14) + BLK(560, 1086, 600, 1104, '#fff4d6', 6) + BLK(340, 1086, 380, 1104, '#fff4d6', 6);
    // the supermarket bag falls back down through the hole, onto the table
    if (t > ta) { const u = es(t, ta, ta + 0.7); g += `<g transform="translate(700,${n(lerp(260, 1080, u))}) rotate(${n(lerp(-30, 6, u))})">` + BLK(-70, -120, 70, 0, '#f3efe6', 10) + T(0, -50, 'SUPER', 30, '#e94b5f', { flat: 1 }) + T(0, -18, 'MARKET', 26, '#e94b5f', { flat: 1 }) + `</g>`; if (u >= 1) g += DUST(700, 1150, t, ta + 0.7, 0.6); }
    g += CEILING(CEIL, gone ? 700 : null);
    g += CAT(530, GROUND + 70, 0.5, t, MEH({ c: 'orange', look: [0.2, t > ta ? -1 : -0.4] }));
    if (t > s_('n07') && t < ja.t0 + 0.1) g += BUB(660, 640, 'I made it all|from scratch.', t, s_('n07') + 0.05, 60, 64);
    return g;
  },
  tie(t) {
    const CEIL = 300, jd = JJ('dad'), gone = t > jd.t0 + 0.3, look = gone ? [0, -1] : [0.5, 0];
    let g = ROOM(t, '#d9f4e8', '#c7a07a', { ceil: CEIL }) + XTREE(170, GROUND - 10, 0.85, t);
    g += GIFT(320, GROUND - 10, 90, 70, '#e94b5f') + `<path d="M 360 ${GROUND - 4} l 60 -14 l 40 18 l 50 -10" stroke="#5fb3ff" stroke-width="10" fill="none"/>`;
    const j = jumpState('dad', t);
    g += PERSON(560, GROUND + 70, 1.1, airFace(j, { shirt: '#3b82c4', hair: 'short', hairC: '#3a2a1a', glasses: 1, mouth: t > s_('n10') ? 'flat' : 'smile', look: [0, 0.3], armR: -60 }), t);
    // the tie he holds up
    g += `<g transform="translate(${n(560 + 150 * 1.1)},${n(GROUND + 70 - (300 + j.dy) * 1.1)})"><path d="M -12 0 L 12 0 L 18 120 L 0 150 L -18 120 Z" fill="#ff8fd0" stroke="${OUT}" stroke-width="4"/><path d="M -14 40 L 14 30 M -16 80 L 16 70 M -17 115 L 17 105" stroke="#7bd389" stroke-width="6"/></g>`;
    g += PERSON(820, GROUND + 70, 1.0, { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22', mouth: gone ? 'o' : 'smile', look: gone ? look : [-0.6, 0] }, t);
    g += PERSON(330, GROUND + 80, 0.7, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a', mouth: gone ? 'o' : 'grin', look }, t);
    g += CEILING(CEIL, gone ? 560 : null);
    g += CAT(960, GROUND + 70, 0.45, t, MEH({ c: 'grey', look: gone ? [0, -1] : [-0.6, 0] }));
    if (t > s_('n10') && t < jd.t0 + 0.1) g += BUB(560, 620, 'Oh. It’s exactly|what I wanted.', t, s_('n10') + 0.05, 0, 62);
    return g;
  },
  robot(t) {
    const CEIL = 300, js = JJ('son'), gone = t > js.t0 + 0.3;
    let g = ROOM(t, '#d9f4e8', '#c7a07a', { ceil: CEIL }) + XTREE(880, GROUND - 10, 0.85, t);
    const j = jumpState('son', t);
    g += PERSON(420, GROUND + 70, 0.9, airFace(j, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a', mouth: 'grin', look: [0.6, 0], armL: 30, armR: -30 }), t);
    g += ROBOT(420, GROUND + 70 - (120 + j.dy) * 0.9, 1.1);
    g += PERSON(680, GROUND + 70, 0.8, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#7a4a2a', mouth: gone ? 'flat' : 'smile', brow: gone ? 1 : 0, look: gone ? [-0.3, -1] : [-0.7, 0] }, t);
    g += CEILING(CEIL, gone ? 420 : null);
    g += CAT(180, GROUND + 70, 0.5, t, MEH({ c: 'orange', look: [0.6, gone ? -1 : 0] }));
    if (t > s_('n13') && t < js.t0 + 0.1) g += BUB(460, 640, 'I’ll share it|with my sister.', t, s_('n13') + 0.05, -40, 62);
    return g;
  },
  office(t) {
    const CEIL = 300, js = JJ('secret'), gone = t > js.t0 + 0.3, opened = t > s_('n17') - 0.05;
    let g = ROOM(t, '#eef0f5', '#9aa3b8', { ceil: CEIL });
    g += BLK(200, 480, 560, 600, '#3b4a7a', 10) + T(380, 556, 'SECRET SANTA', 38, '#ffd166', { flat: 1 }) + XTREE(930, 1080, 0.45, t);
    g += BLK(620, 1080, 1040, 1120, '#8a5a3c', 12) + BLK(640, 1120, 1020, GROUND, '#9b6a45', 10);
    const j = jumpState('secret', t);
    g += PERSON(300, GROUND + 70, 1.0, airFace(j, { shirt: '#7bd389', tie: '#e94b5f', hair: 'curly', hairC: '#2f2a24', skin: '#c98d62', mouth: 'grin', look: [0.6, 0], santa: 1 }), t);
    g += PERSON(620, GROUND + 70, 1.0, { shirt: '#ff6f91', hair: 'short', hairC: '#c46a2a', mouth: opened ? 'flat' : 'smile', look: opened ? [0.2, 0.6] : [-0.6, 0], armL: 40, armR: -40 }, t);
    // the present / open box with the mug
    const bx = 620, by = GROUND + 70 - 150;
    if (!opened) g += GIFT(bx - 60, by + 20, 120, 90, '#e94b5f');
    else { g += BLK(bx - 60, by - 50, bx + 60, by + 20, '#c7a07a', 8); const jm = jumpState('mug', t); g += MUGB(bx, by - 40 - jm.dy * 0.8, 1); }
    g += CEILING(CEIL, gone ? 300 : null);
    g += CAT(880, 1080, 0.45, t, MEH({ c: 'black', look: [-0.6, opened ? -0.4 : 0] }));
    if (t > s_('n16') && t < js.t0 + 0.1) g += BUB(440, 640, 'I put a LOT of|thought into this.', t, s_('n16') + 0.05, -60, 62);
    return g;
  },
  doctor(t) {
    const CEIL = 300, jp = JJ('patient');
    let g = ROOM(t, '#e0f4ff', '#cfd6e6', { ceil: CEIL });
    g += `<g transform="translate(820,620)"><rect x="-110" y="-100" width="220" height="200" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + BLK(-20, -60, 20, 60, '#e94b5f', 6) + BLK(-60, -20, 60, 20, '#e94b5f', 6) + `</g>` + `<rect x="700" y="510" width="240" height="20" fill="#4cc38a"/>`;
    g += PERSON(760, GROUND + 70, 1.05, { coat: 1, shirt: '#ffffff', hair: 'bun', hairC: '#5a3a22', glasses: 1, mouth: t > s_('n19') && t < e_('n19') ? 'talk' : 'flat', look: [-0.8, t > jp.t0 ? -1 : 0], armL: 40 }, t);
    g += BLK(600, 1110, 680, 1210, '#8a5a3c', 6) + `<rect x="608" y="1120" width="64" height="80" fill="#fff"/>`;
    const j = jumpState('patient', t, (GROUND + 70 - CEIL - 420) / 1.05);
    g += PERSON(330, GROUND + 70, 1.05, airFace(j, { shirt: '#ffd166', hair: 'spiky', hairC: '#2b2b2b', mouth: 'grin', look: [0.7, 0], stars: t > jp.t0 + 0.3 && t < jp.t0 + 2.5 }), t);
    g += CEILING(CEIL);
    g += CAT(120, GROUND + 70, 0.45, t, MEH({ c: 'white', look: [0.6, t > jp.t0 ? -1 : 0] }));
    if (t > s_('n19') && t < e_('n19') + 0.3) g += BUB(700, 640, 'How much water|do you drink?', t, s_('n19') + 0.05, 100, 62);
    if (t > s_('n20') && t < jp.t0 + 0.1) g += BUB(380, 660, 'Eight glasses|a day.', t, s_('n20') + 0.05, -40, 66);
    return g;
  },
  clip(t) {
    let g = `<rect width="1080" height="1920" fill="#e0f4ff"/>` + BLK(240, 560, 840, 1400, '#b77b4e', 18) + `<rect x="280" y="620" width="520" height="740" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + BLK(440, 540, 640, 600, '#9aa3b8', 10);
    g += T(320, 700, 'PATIENT NOTES', 38, '#889', { flat: 1, anchor: 'start' });
    for (let k = 0; k < 4; k++) g += `<rect x="320" y="${740 + k * 50}" width="${380 - k * 40}" height="10" fill="#d8dde8"/>`;
    const word = 'LIAR', u = seg(t, s_('n21') + 0.6, e_('n21') + 0.2), nL = Math.floor(u * 4.99);
    g += T(540, 1120, word.slice(0, nL), 190, '#e94b5f', { flat: 1 });
    // pen
    const px = 380 + nL * 95; g += `<g transform="translate(${px},${u < 1 ? 1060 + Math.sin(t * 40) * 10 : 1100}) rotate(30)">` + BLK(-10, -200, 10, 0, '#3b82c4', 6) + `<polygon points="-10,0 10,0 0,24" fill="${OUT}"/></g>`;
    g += PEEK(900, 0.6, t, 'white', 1920);
    return g;
  },
  phone(t) {
    const jp = JJ('phone');
    let g = STREET(t);
    const j = jumpState('phone', t);
    g += PERSON(540, GROUND + 70, 1.15, airFace(j, { shirt: '#7bd389', hair: 'spiky', hairC: '#2b2b2b', mouth: 'grin', look: [0.6, 0], armR: -150, scarf: '#e94b5f' }), t);
    const py = GROUND + 70 - (330 + j.dy) * 1.15;
    g += BLK(600, n(py - 40), 640, n(py + 40), '#2b2540', 6);
    g += CAT(250, GROUND + 70, 0.55, t, MEH({ c: 'black', look: [0.6, t > jp.t0 ? -1 : 0] })) + CAT(850, GROUND + 70, 0.5, t, MEH({ c: 'calico', look: [-0.6, t > jp.t0 ? -1 : 0] }));
    if (t > s_('n22') && t < jp.t0 + 0.1) g += BUB(540, 680, 'Sorry, you’re breaking|up, I can’t hear you…', t, s_('n22') + 0.05, 80, 56);
    return g;
  },
  phsky(t) {
    let g = SKY(0, '#7cc8ff', '#d6f0ff');
    const u = t - s_('n23');
    for (const [x, y0, sc] of [[200, 0, 1.2], [820, 700, 1], [420, 1300, 1.4], [900, 1800, 0.9]]) { const y = ((y0 + u * 500) % 2500) - 300; g += `<g transform="translate(${x},${n(y)}) scale(${sc})">` + BLK(-120, -40, 120, 30, '#ffffff', 16) + BLK(-60, -80, 70, -40, '#ffffff', 12) + `</g>`; }
    g += SNOW(t, 30);
    g += PERSON(540, 1200 + Math.sin(t * 3) * 14, 1.0, { j: { dy: 0, sx: 0.95, sy: 1.06, air: 1 }, shirt: '#7bd389', hair: 'spiky', hairC: '#2b2b2b', scarf: '#e94b5f', mouth: 'worry', sweat: 1, look: [0.5, -0.4] }, t);
    // one flickering bar, then none: "...breaking up"
    const one = Math.floor(t * 5) % 3 !== 0;
    g += `<g transform="translate(820,560)"><rect x="-90" y="-110" width="180" height="140" rx="18" fill="#fff" stroke="${OUT}" stroke-width="5"/>`;
    for (let i = 0; i < 4; i++) g += `<rect x="${-66 + i * 36}" y="${10 - (i + 1) * 26}" width="24" height="${(i + 1) * 26}" fill="${i === 0 && one ? '#e94b5f' : '#e5e0f0'}" stroke="${OUT}" stroke-width="3"/>`;
    g += `</g>` + BUB(400, 700, 'Hello? …Hel…', t, s_('n23') + 0.9, 80, 56);
    g += `<g transform="translate(220,${n(((1500 + u * 500) % 2400) - 200)})">` + BLK(-120, 0, 120, 50, '#ffffff', 14) + CAT(0, 0, 0.5, t, MEH({ c: 'grey', look: [1, -0.3] })) + `</g>`;
    return g;
  },
  door(t) {
    let g = NIGHTSKY(t) + `<rect x="0" y="${GROUND + 30}" width="1080" height="1920" fill="#eef4ff"/>`;
    g += BLK(160, 340, 980, GROUND + 30, '#ffb5a7', 16);
    for (const [wx, wy] of [[240, 420], [700, 420]]) g += `<rect x="${wx}" y="${wy}" width="200" height="200" fill="#ffd98a" stroke="${OUT}" stroke-width="4"/><line x1="${wx + 100}" y1="${wy}" x2="${wx + 100}" y2="${wy + 200}" stroke="${OUT}" stroke-width="3"/>`;
    g += BLK(450, 860, 690, GROUND + 30, '#2f5a3a', 12) + `<circle cx="570" cy="940" r="60" fill="none" stroke="#2f9a58" stroke-width="22"/><rect x="552" y="990" width="36" height="22" fill="#e94b5f"/><rect x="650" y="1120" width="16" height="16" fill="#ffd166"/>`;
    g += LIGHTS(330, t);
    // visitor rings
    const ring = t > s_('n24') + 0.1 && t < s_('n24') + 0.6;
    g += PERSON(860, GROUND + 70, 1.0, { shirt: '#3b82c4', hair: 'short', hairC: '#c46a2a', scarf: '#ffd166', mouth: t > s_('n25') ? 'o' : 'smile', look: [-0.6, t > s_('n25') ? -1 : 0], armL: ring ? 80 : 0 }, t);
    if (ring) g += T(720, 1010, 'DING', 46, '#ffd166', { sw: 6 });
    // shouted from the upstairs window
    if (t > s_('n25')) g += BUB(420, 330, 'We’re not home!', t, s_('n25') + 0.02, -60, 66);
    g += CAT(250, GROUND + 70, 0.5, t, MEH({ c: 'orange', look: [0.6, t > s_('n25') ? -1 : 0] })) + SNOW(t, 30);
    return g;
  },
  window(t) {
    let g = NIGHTSKY(t) + BLK(0, 200, 1080, 1920, '#ffb5a7', 0);
    g += `<defs><clipPath id="win"><rect x="240" y="560" width="600" height="700"/></clipPath></defs><rect x="240" y="560" width="600" height="700" fill="#ffd98a" stroke="${OUT}" stroke-width="6"/>`;
    g += `<g clip-path="url(#win)">` + XTREE(720, 1300, 0.6, t);
    const P = [{ shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22' }, { shirt: '#3b82c4', hair: 'short', hairC: '#3a2a1a', glasses: 1 }, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a' }];
    P.forEach((o, i) => { const a = t - s_('n26') - 0.15 - i * 0.4; const y = 1950 - a * 1150; g += PERSON(380 + i * 160, y, 0.8, Object.assign({ j: { dy: 0, sx: 0.9, sy: 1.12, air: 1 }, mouth: 'o', wide: 1 }, o), t); });
    g += `</g>` + `<line x1="540" y1="560" x2="540" y2="1260" stroke="${OUT}" stroke-width="6"/><line x1="240" y1="910" x2="840" y2="910" stroke="${OUT}" stroke-width="6"/>`;
    for (let k = 0; k < 6; k++) g += `<rect x="${300 + k * 90}" y="${n(1300 + ((t * 900 + k * 70) % 300))}" width="8" height="80" fill="#fff" opacity=".8"/>`;
    g += PEEK(140, 0.6, t, 'orange', 1500) + SNOW(t, 30);
    return g;
  },
  drive(t) {
    const jc = JJ('car'), j = jumpState('car', t);
    let g = STREET(t) + `<rect x="0" y="${GROUND - 40}" width="1080" height="160" fill="#6b7088"/>` + [0, 1, 2, 3, 4].map((k) => `<rect x="${k * 240 + 40}" y="${GROUND + 34}" width="120" height="14" fill="#fff"/>`).join('');
    g += `<rect x="40" y="980" width="180" height="70" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + T(130, 1030, 'TEST', 44, '#e94b5f', { flat: 1 });
    const inside = PERSON(-70, -150, 0.45, { shirt: '#ff6f91', hair: 'short', hairC: '#5a3a22', mouth: j.air ? 'o' : 'grin', wide: j.air, look: [0.6, 0] }, t) + PERSON(65, -150, 0.45, { shirt: '#3b4a7a', tie: '#e94b5f', hair: 'bald', hairC: '#888', glasses: 1, mouth: j.air ? 'o' : 'flat', wide: j.air, look: [-0.6, 0] }, t);
    g += CARB(540, GROUND + 90 - j.dy, 1.15, { inside });
    g += CAT(950, GROUND + 70, 0.45, t, MEH({ c: 'grey', look: [-0.6, t > jc.t0 ? -1 : 0] }));
    if (t > s_('n28') && t < jc.t0 + 0.1) g += BUB(520, 760, 'Oh yes, I’ve definitely|driven before.', t, s_('n28') + 0.05, -60, 56);
    return g;
  },
  carsky(t) {
    let g = SKY(0, '#7cc8ff', '#d6f0ff');
    const u = t - s_('n29');
    for (const [x, y0, sc] of [[200, 0, 1.2], [820, 700, 1], [420, 1300, 1.4], [900, 1800, 0.9]]) { const y = ((y0 + u * 700) % 2500) - 300; g += `<g transform="translate(${x},${n(y)}) scale(${sc})">` + BLK(-120, -40, 120, 30, '#ffffff', 16) + BLK(-60, -80, 70, -40, '#ffffff', 12) + `</g>`; }
    const inside = PERSON(-70, -150, 0.45, { shirt: '#ff6f91', hair: 'short', hairC: '#5a3a22', mouth: 'grin', look: [0.6, 0] }, t) + PERSON(65, -150, 0.45, { shirt: '#3b4a7a', tie: '#e94b5f', hair: 'bald', hairC: '#888', glasses: 1, mouth: 'worry', sweat: 1, wide: 1, look: [0, 0.6] }, t);
    g += `<g transform="rotate(${n(Math.sin(t * 2) * 4)},540,1100)">` + CARB(540, 1150 + Math.sin(t * 3) * 12, 1.3, { inside }) + `</g>`;
    g += BUB(760, 700, 'Mirror, signal…', t, s_('n29') + 1.6, 100, 54);
    for (let k = 0; k < 6; k++) g += `<rect x="${400 + k * 50}" y="${n(1350 + ((u * 1400 + k * 90) % 300))}" width="6" height="90" fill="#fff" opacity=".8"/>`;
    return g + SNOW(t, 25);
  },
  selfie(t) {
    const jp = JJ('selphone'), jsf = JJ('selfie');
    let g = STREET(t) + XTREE(860, GROUND - 30, 0.75, t);
    const jph = jumpState('selphone', t), j = jumpState('selfie', t);
    g += PERSON(470, GROUND + 70, 1.1, airFace(j, { shirt: '#c9b8ff', hair: 'long', hairC: '#e0a33a', scarf: '#ff8fd0', mouth: 'grin', look: [0.4, -0.6], armR: t < jp.t0 ? -150 : -40 }), t);
    // the phone on its own little jump, ahead of her
    g += `<g transform="translate(${n(470 + 131 * 1.1)},${n(GROUND + 70 - 360 * 1.1 - jph.dy)}) rotate(-10)">` + BLK(-34, -60, 34, 60, '#2b2540', 6) + `<rect x="-26" y="-50" width="52" height="96" fill="#9fe6ff"/></g>`;
    g += CAT(200, GROUND + 70, 0.55, t, MEH({ c: 'calico', look: [0.6, t > jp.t0 ? -1 : -0.4] }));
    if (t > s_('n30') && t < jp.t0 + 0.1) g += BUB(420, 720, 'No filter.', t, s_('n30') + 0.6, -40, 70);
    return g;
  },
  catdoor(t) {
    let g = XROOM(t, '#fff1c9', '#c7a07a');
    // back door: closed until n34, then open to the snowy garden
    const open = t > s_('n34') - 0.05;
    g += `<rect x="560" y="620" width="300" height="${GROUND - 20 - 620}" fill="${open ? '#dfeaff' : '#8a5a3c'}" stroke="${OUT}" stroke-width="${LW}"/>`;
    if (open) { g += `<rect x="560" y="1160" width="300" height="140" fill="#fff"/>` + `<polygon points="860,620 960,580 960,${GROUND + 10} 860,${GROUND - 20}" fill="#8a5a3c" stroke="${OUT}" stroke-width="${LW}"/>`; for (let i = 0; i < 10; i++) g += `<rect x="${570 + ((i * 53 + t * 20) % 280)}" y="${n(640 + ((i * 97 + t * 90) % 500))}" width="10" height="10" fill="#fff" stroke="#c9d6e8"/>`; }
    else g += `<rect x="820" y="940" width="20" height="20" fill="#ffd166" stroke="${OUT}" stroke-width="2"/>`;
    // calendar
    g += `<g transform="translate(250,700)"><rect x="-110" y="-90" width="220" height="180" fill="#fff" stroke="${OUT}" stroke-width="4"/><rect x="-110" y="-90" width="220" height="40" fill="#e94b5f"/>` + T(0, -58, 'DEC', 30, '#fff', { flat: 1 }) + T(0, 40, 'TUE', 56, OUT, { flat: 1 }) + (t > s_('n35') ? `<circle cx="0" cy="22" r="62" fill="none" stroke="#e94b5f" stroke-width="7"/>` : '') + `</g>`;
    // the cat: bounces in the doorway, in and out
    const j = jumpState('cat', t);
    let side = 0; for (const q of J) if (q.k === 'cat' && t > q.t0 + q.dur / 2) side ^= 1;
    const cx = t > s_('n34') - 0.05 ? (side ? 760 : 660) : 680;
    g += SHADOW(cx, GROUND + 60, 0.7, j.dy) + `<g transform="translate(${cx},${n(GROUND + 60 - j.dy)}) scale(${n(j.sx)},${n(j.sy)})">` + CAT(0, 0, 0.7, t, { c: 'orange', look: j.air ? [0, -1] : [side ? -0.6 : 0.6, -0.4] }) + `</g>` + DUST(cx, GROUND + 60, t, j.land, 0.7);
    // thought bubbles
    const tb = (id, lines, d) => { const ta = s_(id) + d; if (t > ta && t < e_(id) + 0.45) { const k = pop(t, ta, 0.2); return `<g>${THINK(560, 480, k * 0.8, lines)}${DOTS([[640, 690, 30], [660, 780, 22], [675, 850, 14]], k)}</g>`; } return ''; };
    g += tb('n33', ['I want to', 'go outside.'], 1.2) + tb('n34', ['…I want to', 'come inside.'], 0.7);
    g += PEEK(140, 0.55, t, 'grey', GROUND + 70);
    return g;
  },
  fridge(t) {
    let g = XROOM(t, '#2f3a6a', '#5a4a6a') + `<rect width="1080" height="1920" fill="#0b1236" opacity=".2"/>`;
    g += `<g transform="translate(820,470)"><circle r="90" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>` + T(0, 20, '5:00', 54, '#e94b5f', { flat: 1 }) + `</g>`;
    g += BLK(640, 720, 940, GROUND - 20, '#e6ecf7', 14) + `<line x1="640" y1="960" x2="940" y2="960" stroke="${OUT}" stroke-width="3"/><rect x="900" y="800" width="14" height="100" fill="#9aa3b8"/><rect x="900" y="1000" width="14" height="120" fill="#9aa3b8"/>`;
    // the full bowl, on top of the fridge
    const BOWL = (x, y) => `<ellipse cx="${x}" cy="${y - 34}" rx="54" ry="16" fill="#c98d62"/>` + [[-30, -44], [-8, -50], [14, -46], [32, -40]].map(([dx, dy]) => BLK(x + dx - 10, y + dy, x + dx + 10, y + dy + 12, '#a0522d', 4)).join('') + BLK(x - 58, y - 34, x + 58, y, '#5fb3ff', 8);
    g += BOWL(700, 712);
    // cat: sits on the floor thinking, then one big jump to the top of the fridge
    const ta = s_('n37') + 0.15, tb = ta + 0.8, u = seg(t, ta, tb);
    let cx = 330, cy = GROUND + 60, air = 0;
    if (t > ta) { cx = lerp(330, 840, u); cy = lerp(GROUND + 60, 712, u) - Math.sin(u * PI) * 360; air = u < 1; }
    g += SHADOW(cx, t > tb ? 712 : GROUND + 60, 0.65, air ? 300 : 0) + `<g transform="translate(${n(cx)},${n(cy)}) scale(${air ? 0.92 : 1},${air ? 1.1 : 1})">` + CAT(0, 0, 0.65, t, { c: 'orange', look: t > tb ? [-0.8, 0.2] : t > ta ? [1, -0.6] : [0.4, -0.6], meh: t > tb }) + `</g>`;
    if (t > tb) g += DUST(840, 712, t, tb, 0.6);
    const tt = s_('n36') + 0.9;
    if (t > tt && t < ta) { const k = pop(t, tt, 0.2); g += THINK(400, 560, k * 0.7, ['I haven’t', 'eaten in', 'years.']) + DOTS([[380, 800, 28], [360, 900, 20], [345, 980, 13]], k); }
    return g;
  },
  nye(t) {
    const jg = JJ('gym');
    let g = NIGHTSTREET(t);
    // town clock
    const mid = t > s_('n38') + 1.3;
    g += `<g transform="translate(540,420)"><rect x="-150" y="-80" width="300" height="160" rx="16" fill="#2b2540" stroke="#ffd166" stroke-width="6"/>` + T(0, 30, mid ? '00:00' : '23:59', 90, mid ? '#ffd166' : '#fff', { flat: 1 }) + `</g>`;
    const xs = [130, 300, 470, 640, 810, 960];
    xs.forEach((x, i) => {
      const k = 'fw' + i, j = i === 2 ? jumpState('gym', t) : jumpState(k, t);
      const o = Object.assign({ party: BULB[i % 5], scarf: BULB[(i + 2) % 5], mouth: 'grin', look: [i < 3 ? 0.5 : -0.5, 0] }, TOWN[i]);
      g += PERSON(x, GROUND + 70 + (i % 2) * 30, 0.72, airFace(j, o), t);
      if (j.air) g += SPARKS(x, GROUND + 70 + (i % 2) * 30 - (j.dy + 300) * 0.72, t, 0.2, BULB[i % 5]);
    });
    g += CAT(560, GROUND + 180, 0.5, t, MEH({ c: 'black', look: [0, t > jg.t0 ? -1 : 0] }));
    if (t > s_('n40') && t < jg.t0 + 0.1) g += BUB(520, 840, 'This year, I’m going|to the gym every|single day.', t, s_('n40') + 0.05, -60, 54);
    return g;
  },
  fw(t) {
    let g = NIGHTSKY(t);
    g += `<rect x="0" y="1700" width="1080" height="300" fill="#141b44"/>` + [80, 260, 440, 620, 800, 960].map((x, i) => BLK(x, 1580 - (i % 3) * 60, x + 140, 1720, '#1c2554', 10) + `<rect x="${x + 30}" y="${1620 - (i % 3) * 60}" width="30" height="30" fill="#ffd98a"/>`).join('');
    // people-rockets: each rises with a sparkle trail and bursts
    for (let i = 0; i < 7; i++) {
      const jq = JJ('fw' + i), a = t - jq.t0 + (s_('n42') - JJ('fw0').t0) - 1.4 + i * 0.05;
      if (a < 0) continue;
      const x = 140 + ((i * 271) % 800), y = 1700 - 1100 * ease(Math.min(1, a / 1.1)) - a * 60;
      g += SPARKS(x, y - 140, t, a, BULB[i % 5]);
      g += PERSON(x, y, 0.5, Object.assign({ j: { dy: 0, sx: 0.9, sy: 1.12, air: 1 }, party: BULB[(i + 1) % 5], mouth: 'grin', wide: 1 }, TOWN[i % 7]), t);
    }
    g += `<g transform="translate(540,1840)">` + CAT(-120, 0, 0.5, t, { c: 'orange', look: [0, -1], back: 1 }) + CAT(120, 0, 0.5, t, { c: 'grey', look: [0, -1], back: 1 }) + `</g>`;
    return g;
  },
  me(t) {
    const jm = JJ('me'), j = jumpState('me', t);
    let g = NIGHTSTREET(t) + XTREE(820, GROUND - 30, 0.7, t);
    g += PERSON(460, GROUND + 70, 1.1, airFace(j, Object.assign({}, ME, { party: '#ffd166', scarf: '#e94b5f', mouth: t > s_('n44') ? 'grin' : 'smile', look: [0.4, -0.2] })), t);
    if (j.air) g += SPARKS(460, GROUND + 70 - (j.dy + 300) * 1.1, t, 0.2, '#ffd166');
    g += CAT(200, GROUND + 70, 0.55, t, MEH({ c: 'orange', look: [0.6, t > jm.t0 ? -1 : 0] }));
    if (t > s_('n44') && t < jm.t0 + 0.1) g += BUB(480, 720, 'There definitely won’t|be a part three.', t, s_('n44') + 0.05, -40, 58);
    return g;
  },
  mesky(t) {
    let g = NIGHTSKY(t);
    const u = t - s_('n45');
    // fireworks bursting around him
    for (let i = 0; i < 5; i++) { const a = ((u + i * 0.5) % 2.2); g += SPARKS(150 + ((i * 233) % 800), 700 + ((i * 197) % 700), t, 0.9 + a * 0.6, BULB[i % 5]).replace(/<rect x="[^"]*" y="[^"]*" width="12"[^>]*>/g, ''); }
    g += SPARKS(540, 1150 + Math.sin(t * 3) * 12 - 300, t, 0.2, '#ffd166');
    g += PERSON(540, 1150 + Math.sin(t * 3) * 12, 1.05, Object.assign({}, ME, { j: { dy: 0, sx: 0.95, sy: 1.06, air: 1 }, party: '#ffd166', scarf: '#e94b5f', mouth: 'grin' }), t);
    for (let k = 0; k < 5; k++) g += `<rect x="${430 + k * 50}" y="${n(1250 + ((u * 1400 + k * 90) % 300))}" width="6" height="80" fill="#fff" opacity=".6"/>`;
    return g;
  },
  end(t) {
    let g = STREET(t) + XTREE(540, GROUND - 30, 0.8, t);
    g += `<rect width="1080" height="1920" fill="#fff8e7" opacity=".35"/>`;
    g += JP('end', 540, GROUND + 60, 0.9, Object.assign({}, ME, { mouth: 'grin', airMouth: 'grin', party: '#ffd166', scarf: '#e94b5f' }), t);
    g += CAT(230, GROUND + 40, 0.65, t, MEH({ c: 'orange', look: [0.6, -0.6] })) + CAT(850, GROUND + 40, 0.65, t, MEH({ c: 'grey', look: [-0.6, -0.6] })) + CAT(380, GROUND + 160, 0.45, t, MEH({ c: 'black' })) + CAT(700, GROUND + 160, 0.45, t, MEH({ c: 'calico' }));
    return g;
  },
};
const OV = {
  hook(t) {
    const k = 1 + Math.sin(t * 3) * 0.015, b = pop(t, 0.6, 0.2);
    return `<g transform="translate(540,320) scale(${n(k)})"><rect x="-505" y="-215" width="1010" height="360" rx="28" fill="#fff8e7" stroke="${OUT}" stroke-width="5"/>`
      + T(0, -125, 'IN THIS TOWN,', 80, '#2b2540', { flat: 1 }) + T(0, -20, 'PEOPLE JUMP', 112, '#ff5f8f', { sw: 8 }) + T(0, 95, 'WHEN THEY LIE', 92, '#3b82c4', { sw: 7 })
      + `<g transform="translate(380,150) rotate(-8) scale(${n(b)})"><rect x="-150" y="-60" width="300" height="110" rx="20" fill="#ffd54d" stroke="${OUT}" stroke-width="6"/>` + T(0, 30, 'PART 2', 76, '#2b2540', { flat: 1 }) + `</g></g>`;
  },
};
const CAM = { hook: [1.2, 540, 1010], dec: [1.15, 540, 980], santa: [1.25, 560, 1000], turkey: [1.25, 540, 1000], tie: [1.25, 560, 1000], robot: [1.3, 540, 1000], office: [1.25, 560, 1000], doctor: [1.25, 560, 1000], clip: [1.0, 540, 960], phone: [1.25, 540, 1000], phsky: [1.0, 540, 960], door: [1.1, 560, 900], window: [1.0, 540, 960], drive: [1.2, 540, 1040], carsky: [1.0, 540, 960], selfie: [1.25, 560, 1000], catdoor: [1.2, 560, 1000], fridge: [1.2, 560, 1000], nye: [1.0, 540, 960], fw: [1.0, 540, 960], me: [1.2, 540, 1000], mesky: [1.0, 540, 960], end: [1.15, 540, 1060] };
function BOINGS(t) {
  let g = '', i = 0;
  for (const j of J) { if (!j.sfx) continue; i++; const a = t - j.t0; if (a < 0 || a > 0.55) continue; const k = pop(t, j.t0, 0.14) * (1 - seg(a, 0.42, 0.55)); const x = i % 2 ? 760 : 320, r = i % 2 ? 10 : -10; g += `<g transform="translate(${x},${i % 3 ? 900 : 760}) rotate(${r}) scale(${n(k)})">` + T(0, 0, 'BOING!', 120, '#ffd54d', { sw: 18 }) + `</g>`; }
  return g;
}
function renderAt(t) {
  const [name, t0] = shotAt(t);
  const u = t - t0, z = 1 + Math.min(u, 4) * 0.01;
  let sx = 0, sy = 0;
  for (const j of J) if (j.sfx && j.dur < 50) { const a = t - (j.t0 + j.dur); if (a > 0 && a < 0.3) { const m = 12 * (1 - a / 0.3); sx += Math.sin(a * 90) * m; sy += Math.cos(a * 70) * m; } }
  for (const j of J) if (j.sfx) { const a = t - j.t0; if (a > 0 && a < 0.2) { const m = 8 * (1 - a / 0.2); sy += Math.sin(a * 80) * m; } }
  const [cz, cx, cy] = CAM[name] || [1, 540, 960];
  let g = `<g transform="translate(${n(540 + sx)},${n(960 + sy)}) scale(${(z * cz).toFixed(4)}) translate(${-cx},${-cy})">` + SC[name](t) + `</g>`;
  if (OV[name]) g += OV[name](t);
  const f = 1 - seg(u, 0, 0.1);
  if (f > 0 && t0 > 0) g += `<rect width="1080" height="1920" fill="#fff" opacity="${n(f * 0.6)}"/>`;
  g += BOINGS(t) + CAPTION(t);
  g += `<rect width="1080" height="1920" fill="#000" opacity="${n(es(t, D.total - 0.4, D.total - 0.05))}"/>`;
  document.getElementById('s').innerHTML = g;
}
window.renderAt = renderAt;
window.DATA = { fps: D.fps, total: D.total };
window.ready = document.fonts.ready;
