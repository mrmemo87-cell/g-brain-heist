// ---------- Part 2: captions, shots, scenes ----------
const CAPS = {
  n01: 'PEOPLE JUMP WHEN|PEOPLE LIE. <tspan fill="#ffd54d">PART 2.</tspan>', n02: 'MUM’S OFF THE ROOF NOW.|IT TOOK <tspan fill="#ffd54d">3 DAYS.</tspan>',
  n03: 'THE HAIRDRESSER: “I’LL JUST|TAKE A TINY BIT OFF.”', n04: '<tspan fill="#ffd54d">SCISSORS</tspan> AND ALL.',
  n05: '“DAD, CAN WE|GET A PUPPY?”', n06: '“WE’LL SEE.”', n07: 'DAD’S IN <tspan fill="#ffd54d">THE TREE.</tspan>',
  n08: '“SORRY, YOU’RE|BREAKING UP!”', n09: 'TOP OF THE PHONE MAST.|<tspan fill="#ffd54d">FULL SIGNAL.</tspan>',
  n10: 'ON TV: “9 OUT OF 10|DENTISTS RECOMMEND IT.”', n11: '<tspan fill="#ffd54d">NINE</tspan> DENTISTS GO UP.', n12: 'THE TENTH ONE|JUST <tspan fill="#ffd54d">WAVES.</tspan>',
  n13: 'IN THE LIFT,|SOMETHING <tspan fill="#7bd389">SMELLS.</tspan>', n14: '“WASN’T ME.”', n15: '<tspan fill="#ffd54d">BONK.</tspan>',
  n16: '“ONE MORE GAME,|THEN BED.”', n17: 'IT’S <tspan fill="#ffd54d">4 A.M.</tspan>|HE’S STILL BOUNCING.',
  n18: 'THE SHOP ASSISTANT: “IT|LOOKS AMAZING ON YOU!”', n19: 'STRAIGHT THROUGH THE|<tspan fill="#ffd54d">CHANGING ROOM ROOF.</tspan>',
  n20: 'THE CAT AT THE VET <tspan fill="#ffd54d">THINKS</tspan>:|“THEY’LL NEVER FIND|ME UNDER HERE.”', n21: '<tspan fill="#ff5f8f">FOUND.</tspan>',
  n22: 'THEN MUM ASKED ME: “DID YOU|EAT YOUR VEGETABLES?”', n23: 'I SAID: “YES.”', n24: 'NOW WE BOTH LIVE|ON <tspan fill="#ffd54d">THE ROOF.</tspan>', n25: 'FOLLOW FOR <tspan fill="#ffd54d">PART 3.</tspan>',
};
const JJ = (k) => J.find((q) => q.k === k);
const CUTS = [
  ['hook', -1], ['mumdown', s_('n02') - 0.05], ['hair', s_('n03') - 0.05], ['puppy', s_('n05') - 0.05], ['tree', s_('n07') - 0.1], ['phone', s_('n08') - 0.05], ['mast', s_('n09') - 0.1],
  ['tv', s_('n10') - 0.05], ['tenth', s_('n12') - 0.08], ['lift', s_('n13') - 0.05], ['game', s_('n16') - 0.05], ['game4', s_('n17') - 0.05], ['shop', s_('n18') - 0.05], ['vet', s_('n20') - 0.05], ['found', s_('n21') - 0.08],
  ['veg', s_('n22') - 0.05], ['roof', s_('n24') - 0.15], ['end', s_('n25') - 0.05],
];
const shotAt = (t) => { let c = CUTS[0]; for (const q of CUTS) if (t >= q[1]) c = q; return c; };
const ME = { skin: '#f6c9a0', shirt: '#ff8c69', pants: '#3d4a7a', hair: 'bowl', hairC: '#4a2f1c' };
const MUM = { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22' };
const TOWN = [{ shirt: '#7bd389', hair: 'curly', hairC: '#2f2a24', skin: '#c98d62' }, { shirt: '#ff6f91', hair: 'short' }, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#e0a33a' }, { shirt: '#ffd166', hair: 'spiky', skin: '#e8b48a' }];
const MEH = (o) => Object.assign({ meh: 1 }, o);
const TABLE = (x0, x1, y, c = '#b77b4e') => BLK(x0, y, x1, y + 30, c, 14) + BLK(x0 + 20, y + 30, x0 + 44, GROUND, c, 8) + BLK(x1 - 44, y + 30, x1 - 20, GROUND, c, 8);
const airFace = (j, o) => Object.assign({}, o, { j, mouth: j.air ? 'o' : o.mouth, wide: j.air || o.wide });
// a rocketing liar: after take-off he is drawn from the jump state; above the ceiling he is hidden by the ceiling layer
const SCISSORS = (x, y, r = 0) => `<g transform="translate(${n(x)},${n(y)}) rotate(${r})"><path d="M 0 0 L 70 -14 L 70 -6 Z M 0 0 L 70 14 L 70 6 Z" fill="#cfd6e6" stroke="${OUT}" stroke-width="3"/><circle cx="-14" cy="-12" r="12" fill="none" stroke="#e94b5f" stroke-width="7"/><circle cx="-14" cy="12" r="12" fill="none" stroke="#e94b5f" stroke-width="7"/></g>`;
function CEILING(y, hole) { let g = `<rect x="0" y="0" width="1080" height="${y}" fill="#f4efe6" stroke="${OUT}" stroke-width="${LW}"/>`; if (hole != null) g += `<path d="M ${hole - 90} ${y} L ${hole - 70} ${y - 60} L ${hole - 40} ${y - 30} L ${hole - 10} ${y - 80} L ${hole + 30} ${y - 40} L ${hole + 70} ${y} Z" fill="${OUT}"/>`; return g; }
function TREEBLK(x, t) {
  let g = BLK(x - 50, 700, x + 50, GROUND - 30, '#8a5a3c', 12);
  for (const [dx, dy, w, h] of [[-260, 520, 520, 200], [-200, 380, 400, 160], [-120, 270, 240, 130]]) g += BLK(x + dx, dy, x + dx + w, dy + h, '#4cb36a', 18);
  return g;
}
const LEAVES = (x) => BLK(x - 260, 520, x + 260, 720, '#4cb36a', 18) + [[-200, 560], [-60, 600], [80, 570], [190, 620]].map(([dx, dy]) => `<rect x="${x + dx}" y="${dy}" width="40" height="22" fill="#3a9a58"/>`).join('');
function MAST(x) {
  let g = BLK(x - 70, 700, x + 70, GROUND - 30, '#c8ccd8', 10);
  g = '';
  g += `<path d="M ${x - 110} ${GROUND - 30} L ${x - 30} 640 M ${x + 110} ${GROUND - 30} L ${x + 30} 640" stroke="${OUT}" stroke-width="16"/><path d="M ${x - 110} ${GROUND - 30} L ${x - 30} 640 M ${x + 110} ${GROUND - 30} L ${x + 30} 640" stroke="#e94b5f" stroke-width="9"/>`;
  for (let k = 0; k < 6; k++) { const y0 = 660 + k * 110, w0 = 30 + (k * 80) / 6, w1 = 30 + ((k + 1) * 80) / 6; g += `<path d="M ${x - w0} ${y0} L ${x + w1} ${y0 + 110} M ${x + w0} ${y0} L ${x - w1} ${y0 + 110}" stroke="#ffffff" stroke-width="6"/>`; }
  g += BLK(x - 90, 620, x + 90, 650, '#c8ccd8', 10) + BLK(x - 14, 500, x + 14, 620, '#c8ccd8', 6) + BLK(x - 60, 520, x - 34, 600, '#ffffff', 8) + BLK(x + 34, 520, x + 60, 600, '#ffffff', 8);
  return g;
}
function BARS(x, y, k, t) {
  let g = `<g transform="translate(${x},${y}) scale(${n(k)})"><rect x="-90" y="-110" width="180" height="140" rx="18" fill="#fff" stroke="${OUT}" stroke-width="5"/>`;
  for (let i = 0; i < 4; i++) g += `<rect x="${-66 + i * 36}" y="${10 - (i + 1) * 26}" width="24" height="${(i + 1) * 26}" fill="${Math.floor(t * 4) % 2 || i < 3 ? '#4cc38a' : '#9fe6c1'}" stroke="${OUT}" stroke-width="3"/>`;
  return g + `</g>`;
}

const SC = {
  hook(t) {
    let g = STREET(t);
    g += CAT(130, GROUND + 6, 0.55, t, MEH({ c: 'orange', look: [0.6, -0.6] })) + CAT(980, GROUND + 6, 0.5, t, MEH({ c: 'grey', look: [-0.6, -0.6] }));
    g += JP('hA', 250, GROUND, 0.8, TOWN[0], t) + JP('hB', 830, GROUND, 0.78, TOWN[2], t);
    g += JP('hero', 540, GROUND + 70, 1.05, Object.assign({}, ME), t);
    return g;
  },
  mumdown(t) {
    // mum carefully climbing down a ladder from the roof; me holding it
    let g = SKY(t) + `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#8fd18b"/>`;
    g += HOUSE(200, 640, 520, 0, t, '');
    const roofTop = GROUND - 40 - 520 - 3 * 34;
    g += LADDER(840, roofTop - 40, GROUND + 40, 0);
    const u = es(t, s_('n02') + 0.2, e_('n02') + 0.4);
    g += PERSON(840, lerp(roofTop + 120, GROUND - 120, u), 0.85, Object.assign({}, MUM, { mouth: 'worry', sweat: 1, look: [0.4, 0.8], armL: 40, armR: -40 }), t);
    g += PERSON(980, GROUND + 70, 0.85, Object.assign({}, ME, { mouth: 'grin', look: [-0.8, -0.8], armL: 70 }), t);
    // a calendar of three crossed-out days
    g += `<g transform="translate(300,${GROUND - 280})"><rect x="-120" y="-90" width="240" height="150" fill="#fff" stroke="${OUT}" stroke-width="4"/><rect x="-120" y="-90" width="240" height="36" fill="#e94b5f"/>` + [0, 1, 2].map((i) => `<path d="M ${-96 + i * 72} -40 l 50 50 m -50 0 l 50 -50" stroke="#e94b5f" stroke-width="7"/>`).join('') + `</g>`;
    g += CAT(560, roofTop + 30, 0.42, t, MEH({ c: 'orange', look: [0.8, 0.6] }));
    g += CAT(130, GROUND + 70, 0.55, t, MEH({ c: 'grey', look: [0.8, -0.8] }));
    return g;
  },
  hair(t) {
    const CEIL = 300, jh = JJ('hair'), up = t > jh.t0, cut = t > jh.t0 + 0.05;
    let g = ROOM(t, '#d9f4f0', '#e6ecf7', { ceil: CEIL });
    // mirror + chair
    g += BLK(200, 520, 640, 1000, '#bfe3ff', 14) + `<path d="M 260 560 L 330 520 M 260 640 L 400 540" stroke="#fff" stroke-width="10" opacity=".7"/>`;
    g += BLK(300, 1180, 560, 1230, '#3b3350', 10) + BLK(410, 1230, 450, GROUND, '#888ea8', 8);
    // customer under a cape: hair before, a bare stripe after
    g += PERSON(430, 1230, 0.95, { shirt: '#ffffff', hair: cut ? 'bald' : 'curly', hairC: '#2f2a24', skin: '#c98d62', mouth: cut ? 'o' : 'smile', wide: cut, look: cut ? [0.6, -1] : [0.6, 0], sweat: cut }, t);
    g += `<path d="M 330 1000 L 530 1000 L 600 1230 L 260 1230 Z" fill="#ffffff" stroke="${OUT}" stroke-width="4"/>`;
    if (cut) for (let k = 0; k < 7; k++) { const a = t - jh.t0, x = 380 + k * 18, y = 860 + a * 600 + k * 20; if (y < GROUND) g += `<rect x="${x}" y="${n(y)}" width="12" height="12" fill="#2f2a24"/>`; }
    // the hairdresser: lies, rockets up with the scissors and sticks to the ceiling
    const j = jumpState('hair', t, 585);
    g += PERSON(780, GROUND + 70, 1.1, airFace(j, { shirt: '#ff6f91', apron: 1, hair: 'spiky', hairC: '#e0a33a', mouth: 'grin', look: [-0.7, 0], armL: up ? 0 : 50, stars: j.flat }), t);
    g += j.air || j.flat ? SCISSORS(780 + 131 * 1.1, GROUND + 70 - (329 + j.dy) * 1.1, -70) : SCISSORS(780 - 160 * 1.1, GROUND + 70 - 164 * 1.1, 200);
    g += CEILING(CEIL);
    g += CAT(880, 1180, 0.45, t, MEH({ c: 'black', look: [-0.6, up ? -1 : 0] }));
    if (t > s_('n03') && t < jh.t0 + 0.1) g += BUB(640, 640, 'I’ll just take|a tiny bit off.', t, s_('n03') + 0.9, 160, 62);
    return g;
  },
  puppy(t) {
    const jd = JJ('dad'), gone = t > jd.t0 + 0.6;
    let g = ROOM(t, '#fff1c9', '#c7a07a');
    g += BLK(380, 560, 700, 820, '#dff4ff', 12) + `<line x1="540" y1="560" x2="540" y2="820" stroke="${OUT}" stroke-width="3"/>`;
    // a puppy poster
    g += `<g transform="translate(860,700) rotate(4)"><rect x="-110" y="-120" width="220" height="230" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + T(0, -70, 'PUPPY!', 40, '#e94b5f', { flat: 1 }) + BLK(-50, -40, 50, 50, '#c98d62', 10) + `<rect x="-26" y="-14" width="12" height="14" fill="${OUT}"/><rect x="14" y="-14" width="12" height="14" fill="${OUT}"/><rect x="-10" y="14" width="20" height="12" fill="${OUT}"/></g>`;
    const j = jumpState('dad', t);
    if (!gone) g += PERSON(700, GROUND + 70, 1.12, airFace(j, { shirt: '#3b82c4', tie: '#ffd166', hair: 'short', hairC: '#3a2a1a', mouth: t > s_('n06') ? 'flat' : 'smile', look: [-0.7, 0.6], glasses: 1 }), t);
    g += PERSON(330, GROUND + 70, 0.78, { shirt: '#c9b8ff', hair: 'long', hairC: '#7a4a2a', mouth: t > jd.t0 ? 'o' : 'smile', wide: 1, look: [0.7, t > jd.t0 ? -1 : -0.6], armL: 30, armR: -30 }, t);
    g += CAT(140, GROUND + 70, 0.5, t, MEH({ c: 'orange', look: [0.6, t > jd.t0 ? -1 : -0.3] }));
    if (t > s_('n05') && t < s_('n06')) g += BUB(380, 820, 'Dad, can we|get a puppy?', t, s_('n05') + 0.05, -60, 62);
    if (t > s_('n06') && t < jd.t0 + 0.1) g += BUB(700, 640, 'We’ll see.', t, s_('n06') + 0.02, 60, 70);
    return g;
  },
  tree(t) {
    let g = SKY(t) + `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#8fd18b"/>`;
    g += TREEBLK(560, t);
    const land = es(t, s_('n07') - 0.1, s_('n07') + 0.15);
    g += PERSON(560, lerp(-200, 650, land), 0.8, { shirt: '#3b82c4', tie: '#ffd166', hair: 'short', hairC: '#3a2a1a', glasses: 1, mouth: land < 1 ? 'o' : 'worry', wide: 1, sweat: land >= 1, look: [0, 0.6], armL: 120, armR: -120 }, t);
    g += LEAVES(560);
    g += CAT(760, 540, 0.42, t, MEH({ c: 'grey', look: [-1, 0.3] }));
    g += PERSON(260, GROUND + 70, 0.75, { shirt: '#c9b8ff', hair: 'long', hairC: '#7a4a2a', mouth: 'flat', look: [0.6, -1] }, t);
    g += CAT(120, GROUND + 70, 0.5, t, MEH({ c: 'orange', look: [0.6, -1] }));
    return g;
  },
  phone(t) {
    const jp = JJ('phone');
    let g = STREET(t);
    const j = jumpState('phone', t);
    g += PERSON(540, GROUND + 70, 1.15, airFace(j, { shirt: '#7bd389', hair: 'spiky', hairC: '#2b2b2b', mouth: 'grin', look: [0.6, 0], armR: -150 }), t);
    // phone at the ear
    const py = GROUND + 70 - (330 + j.dy) * 1.15;
    g += BLK(600, n(py - 40), 640, n(py + 40), '#2b2540', 6);
    g += CAT(250, GROUND + 70, 0.55, t, MEH({ c: 'black', look: [0.6, t > jp.t0 ? -1 : 0] })) + CAT(850, GROUND + 70, 0.5, t, MEH({ c: 'calico', look: [-0.6, t > jp.t0 ? -1 : 0] }));
    if (t > s_('n08') && t < jp.t0 + 0.1) g += BUB(540, 700, 'Sorry, you’re|breaking up!', t, s_('n08') + 0.05, 80, 66);
    return g;
  },
  mast(t) {
    let g = SKY(t, '#7cc8ff', '#d6f0ff') + `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#8fd18b"/>`;
    g += MAST(540);
    const land = es(t, s_('n09') - 0.1, s_('n09') + 0.15);
    g += PERSON(540, lerp(-300, 620, land), 0.62, { shirt: '#7bd389', hair: 'spiky', hairC: '#2b2b2b', mouth: land < 1 ? 'o' : 'grin', wide: land < 1, look: [0.4, -0.2], armR: -150, armL: 40 }, t);
    g += BLK(560, n(lerp(-300, 620, land) - 230), 584, n(lerp(-300, 620, land) - 180), '#2b2540', 4);
    g += BARS(820, 430, pop(t, s_('n09') + 1.0, 0.2), t);
    // a bird lands next to him
    g += `<g transform="translate(${n(lerp(1200, 640, es(t, s_('n09') + 0.4, s_('n09') + 1.6)))},${600})">` + BLK(-26, -26, 26, 10, '#ffd166', 8) + `<rect x="10" y="-18" width="8" height="8" fill="${OUT}"/><path d="M 26 -10 l 16 4 l -16 4 Z" fill="#e0973a"/></g>`;
    g += CAT(200, GROUND + 70, 0.55, t, MEH({ c: 'grey', look: [0.6, -1] }));
    return g;
  },
  tv(t) {
    let g = ROOM(t, '#2f4f7a', '#3b3350', { ceil: 260 });
    g += BLK(140, 400, 940, 640, '#7ed1a6', 16) + T(540, 500, '9 OUT OF 10', 80, '#fff', { sw: 9 }) + T(540, 590, 'DENTISTS RECOMMEND IT', 50, '#ffd166', { sw: 7 });
    // a giant toothpaste tube on the desk
    g += `<g transform="translate(860,820) rotate(-20)">` + BLK(-120, -40, 100, 40, '#ffffff', 10) + BLK(100, -20, 140, 20, '#3b82c4', 6) + `<rect x="-80" y="-14" width="120" height="28" fill="#e94b5f"/></g>`;
    g += `<rect x="110" y="300" width="120" height="50" fill="#e94b5f"/>` + T(170, 338, 'LIVE', 36, '#fff', { flat: 1 });
    // ten dentists in white coats; nine rocket up, the tenth stays and waves
    for (let i = 0; i < 10; i++) {
      const x = 120 + i * 92, last = i === 9;
      if (last) { const wv = t > s_('n12'); g += PERSON(x, GROUND + 40, 0.5, { coat: 1, shirt: '#ffffff', hair: 'short', hairC: '#3a2a1a', mouth: wv ? 'grin' : 'smile', look: wv ? [0, 0] : [0, -1], armR: wv ? -140 + Math.sin(t * 9) * 25 : 0 }, t); continue; }
      const j = jumpState('d' + i, t);
      if (j.dy < 2400) g += PERSON(x, GROUND + 40 + (i % 2) * 20, 0.5, airFace(j, { coat: 1, shirt: '#ffffff', hair: ['short', 'bald', 'long', 'curly', 'spiky'][i % 5], hairC: ['#3a2a1a', '#888', '#e0a33a', '#2f2a24', '#5a3a22'][i % 5], skin: ['#f6c9a0', '#c98d62', '#e8b48a'][i % 3], mouth: 'smile', glasses: i % 3 === 0 }), t);
    }
    g += CEILING(260, t > JJ('d0').t0 + 0.3 ? 400 : null);
    g += CAT(960, GROUND + 200, 0.5, t, MEH({ c: 'orange', look: [-0.6, t > s_('n11') ? -1 : 0] }));
    return g;
  },
  lift(t) {
    const CEIL = 520, jl = JJ('lift');
    let g = `<rect width="1080" height="1920" fill="#9aa3b8"/>` + BLK(120, CEIL, 960, GROUND + 60, '#cfd6e6', 0) + `<line x1="540" y1="${CEIL}" x2="540" y2="${GROUND + 60}" stroke="${OUT}" stroke-width="4"/>`;
    g += `<rect x="0" y="${GROUND + 60}" width="1080" height="1920" fill="#6b7088"/>` + BLK(860, 680, 930, 900, '#e6ecf7', 8) + [0, 1, 2, 3].map((k) => `<circle cx="895" cy="${720 + k * 46}" r="14" fill="${k === 1 ? '#ffd166' : '#fff'}" stroke="${OUT}" stroke-width="3"/>`).join('');
    const smell = t > s_('n13') + 0.3;
    if (smell) for (let k = 0; k < 3; k++) { const u = ((t * 0.7 + k / 3) % 1); g += `<path d="M ${n(500 + k * 40)} ${n(1300 - u * 400)} q 20 -30 0 -60 q -20 -30 0 -60" stroke="#7bd389" stroke-width="9" fill="none" opacity="${n(1 - u)}"/>`; }
    const j = jumpState('lift', t, (GROUND + 40 - CEIL - 410) / 1.0);
    g += PERSON(260, GROUND + 40, 0.9, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#e0a33a', mouth: smell ? 'flat' : 'smile', look: [0.8, 0], brow: smell }, t);
    g += PERSON(540, GROUND + 40, 1.0, airFace(j, { shirt: '#ffd166', tie: '#3b82c4', hair: 'bald', hairC: '#888', mouth: t > s_('n14') ? 'smile' : 'flat', look: [0, 0], sweat: smell, stars: t > jl.t0 + 0.2 && t < jl.t0 + 2.5 }), t);
    g += PERSON(800, GROUND + 40, 0.9, { shirt: '#7bd389', hair: 'curly', hairC: '#2f2a24', skin: '#c98d62', mouth: smell ? 'worry' : 'smile', look: [-0.8, 0], brow: smell }, t);
    g += CAT(380, GROUND + 50, 0.45, t, MEH({ c: 'white', look: [0.8, -0.6] }));
    g += BLK(120, CEIL - 60, 960, CEIL, '#b9c2d6', 10) + BLK(470, CEIL - 50, 610, CEIL - 10, '#2b2540', 6) + T(540, CEIL - 18, '▲ 3', 32, '#ffd166', { flat: 1 });
    if (t > s_('n14') && t < jl.t0 + 0.1) g += BUB(560, 820, 'Wasn’t me.', t, s_('n14') + 0.02, -20, 70);
    return g;
  },
  game(t, late) {
    let g = ROOM(t, late ? '#1f2a4a' : '#3a3f6a', '#5a4a6a');
    // TV with a block game on it
    g += BLK(560, 720, 1000, 1000, '#2b2540', 12) + `<rect x="580" y="740" width="400" height="240" fill="${late ? '#5fd3ff' : '#7ed1a6'}"/>` + BLK(640, 900, 700, 960, '#e94b5f', 6) + BLK(820, 850, 900, 930, '#ffd166', 6) + T(780, 790, late ? 'LEVEL 87' : 'LEVEL 12', 32, '#fff', { flat: 1 });
    g += BLK(600, 1000, 960, 1060, '#8a5a3c', 10);
    // clock
    g += `<g transform="translate(250,560)"><circle r="90" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>` + T(0, 20, late ? '4:00' : '9:58', 54, '#e94b5f', { flat: 1 }) + `</g>`;
    if (late) g += `<rect width="1080" height="1920" fill="#0b0d2a" opacity=".25"/>`;
    const j = jumpState('gamer', t);
    g += PERSON(360, GROUND + 70, 0.95, airFace(j, { shirt: '#ff6f91', hair: 'spiky', hairC: '#3a2a1a', mouth: late ? 'flat' : 'grin', look: [0.8, 0], armL: 40, armR: -40, airMouth: late ? 'flat' : 'o', keepFace: late }), t);
    // controller in both hands
    g += BLK(300, n(GROUND + 70 - (150 + j.dy) * 0.95), 420, n(GROUND + 70 - (110 + j.dy) * 0.95), '#3b3350', 8);
    if (late) for (const i of [-1, 1]) g += `<rect x="${360 + i * 23 - 12}" y="${n(GROUND + 70 - (306 + j.dy) * 0.95)}" width="24" height="10" fill="#8a7aa8" opacity=".8"/>`;
    g += CAT(850, GROUND + 70, 0.45, t, late ? { c: 'orange', sleep: 1 } : MEH({ c: 'orange', look: [-0.8, -0.2] }));
    if (!late && t > s_('n16') && t < JJ('gamer').t0 + 0.1) g += BUB(440, 860, 'One more game,|then bed.', t, s_('n16') + 0.05, -60, 62);
    return g;
  },
  shop(t) {
    const CEIL = 300, ja = JJ('assist'), gone = t > ja.t0 + 0.3;
    let g = ROOM(t, '#ffe1f0', '#d6c2a8', { ceil: CEIL });
    // changing room booth with a curtain
    g += BLK(620, 560, 1000, GROUND - 20, '#7a62d6', 14) + `<path d="M 640 600 q 30 40 0 80 q -30 40 0 80 q 30 40 0 80 q -30 40 0 80 q 30 40 0 80 q -30 40 0 80" stroke="#c9b8ff" stroke-width="16" fill="none"/>` + T(810, 620, 'FITTING ROOM', 34, '#fff', { flat: 1 });
    // mirror
    g += BLK(110, 560, 250, 1240, '#bfe3ff', 10);
    // the customer in a truly terrible jumper
    g += PERSON(360, GROUND + 70, 1.0, { shirt: '#e0a33a', stripes: '#7a4a2a', hair: 'bun', hairC: '#2f2a24', skin: '#c98d62', mouth: gone ? 'flat' : 'smile', look: gone ? [0.6, -1] : [0.6, 0], tophat: 1 }, t);
    const j = jumpState('assist', t);
    g += PERSON(800, GROUND + 70, 1.05, airFace(j, { shirt: '#3b82c4', hair: 'short', hairC: '#c46a2a', mouth: 'grin', look: [-0.7, 0], armL: 60 }), t);
    g += CEILING(CEIL, gone ? 800 : null);
    g += CAT(560, GROUND + 70, 0.5, t, MEH({ c: 'calico', look: [0.6, gone ? -1 : 0] }));
    if (t > s_('n18') && t < ja.t0 + 0.1) g += BUB(660, 640, 'It looks amazing|on you!', t, s_('n18') + 0.9, 120, 64);
    return g;
  },
  vet(t, found) {
    const jv = JJ('vetcat'), up = t > jv.t0;
    let g = ROOM(t, '#e0f4ff', '#cfd6e6');
    g += `<g transform="translate(220,620)"><rect x="-110" y="-100" width="220" height="200" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + T(0, -40, 'VET', 50, '#3b82c4', { flat: 1 }) + BLK(-20, 0, 20, 80, '#e94b5f', 6) + BLK(-50, 20, 50, 60, '#e94b5f', 6) + `</g>`;
    // the bench the cat hides under; it rises with the jump
    const j = jumpState('vetcat', t), lift = found ? 0 : Math.min(j.dy, 340);
    const by = 1090 - (found ? 0 : lift);
    g += BLK(500, by, 960, by + 40, '#b77b4e', 14) + BLK(520, by + 40, 550, by + 260, '#b77b4e', 8) + BLK(910, by + 40, 940, by + 260, '#b77b4e', 8);
    if (found) g += CAT(730, 1090, 0.6, t, { c: 'orange', look: [-0.6, 0], meh: 1 });
    else g += SHADOW(730, GROUND + 60, 0.7, j.dy) + `<g transform="translate(730,${n(GROUND + 60 - j.dy)}) scale(${n(j.sx)},${n(j.sy)})">` + CAT(0, 0, 0.7, t, { c: 'orange', look: up ? [0, -1] : [0.7, 0.2] }) + `</g>` + DUST(730, GROUND + 60, t, j.land, 0.7);
    if (!found && j.flat === 0 && j.air && j.dy > 300) g += T(730, by - 40, '★', 60, '#ffd166', { sw: 4 });
    g += PERSON(300, GROUND + 70, 1.05, { coat: 1, shirt: '#ffffff', hair: 'bun', hairC: '#5a3a22', glasses: 1, mouth: found ? 'grin' : 'smile', look: found ? [0.8, 0] : [0.8, 0.4], armR: found ? -60 : 0 }, t);
    g += PEEK(980, 0.5, t, 'grey', GROUND + 70);
    const ta = s_('n20') + 1.4;
    if (!found && t > ta && t < jv.t0 + 0.05) {
      const k = pop(t, ta, 0.2);
      g += `<g transform="translate(600,640) scale(${n(k)})">`;
      for (const [x, y, r] of [[-250, -10, 110], [-120, -90, 120], [40, -100, 130], [200, -60, 120], [260, 50, 100], [130, 110, 110], [-40, 120, 115], [-200, 90, 105]]) g += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>`;
      for (const [x, y, r] of [[-250, -10, 106], [-120, -90, 116], [40, -100, 126], [200, -60, 116], [260, 50, 96], [130, 110, 106], [-40, 120, 111], [-200, 90, 101], [0, 0, 220]]) g += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
      g += T(0, -40, 'They’ll never', 62, OUT, { flat: 1 }) + T(0, 30, 'find me', 62, OUT, { flat: 1 }) + T(0, 100, 'under here.', 62, OUT, { flat: 1 }) + `</g>`;
      for (const [x, y, r] of [[700, 880, 34], [715, 960, 24], [725, 1030, 15]]) g += `<circle cx="${x}" cy="${y}" r="${n(r * k)}" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>`;
    }
    if (found) { const k = pop(t, s_('n21') - 0.02, 0.15); g += `<g transform="translate(560,640) rotate(-10) scale(${n(k * 1.1)})"><rect x="-260" y="-90" width="520" height="180" rx="14" fill="none" stroke="#e94b5f" stroke-width="16"/>` + T(0, 50, 'FOUND!', 140, '#e94b5f', { flat: 1 }) + `</g>`; }
    return g;
  },
  veg(t) {
    const jm = JJ('me'), gone = t > jm.t0 + 0.5;
    let g = ROOM(t, '#ffe9c7', '#7a5a4a');
    g += BLK(300, 560, 520, 800, '#dff4ff', 12);
    g += PERSON(800, GROUND + 70, 1.1, Object.assign({}, MUM, { mouth: t > s_('n22') && t < e_('n22') ? 'talk' : 'flat', brow: 1, look: [-0.7, gone ? -1 : 0.2] }), t);
    const j = jumpState('me', t);
    if (!gone) g += PERSON(280, GROUND + 70, 0.95, airFace(j, Object.assign({}, ME, { mouth: 'grin', look: [0.7, 0] })), t);
    g += TABLE(160, 700, 1210, '#ffffff');
    // plate with untouched green vegetables
    g += `<ellipse cx="330" cy="1204" rx="90" ry="18" fill="#fff" stroke="${OUT}" stroke-width="4"/>` + [[-40, 0], [-10, -8], [20, 0], [45, -6]].map(([dx, dy]) => BLK(330 + dx - 14, 1180 + dy, 330 + dx + 14, 1198 + dy, '#4cb36a', 6)).join('');
    g += CAT(560, 1210, 0.45, t, MEH({ c: 'black', look: [-0.6, gone ? -1 : 0] }));
    if (t > s_('n22') && t < s_('n23')) g += BUB(600, 640, 'Did you eat your|vegetables?', t, s_('n22') + 0.9, 80, 62);
    if (t > s_('n23') && t < jm.t0 + 0.1) g += BUB(300, 640, 'Yes.', t, s_('n23') + 0.4, -20, 80);
    return g;
  },
  roof(t) {
    let g = SKY(t) + `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#8fd18b"/>`;
    g += HOUSE(200, 640, 520, 0, t, '');
    const roofTop = GROUND - 40 - 520 - 3 * 34, land = es(t, s_('n24') - 0.15, s_('n24') + 0.1);
    g += PERSON(420, roofTop + 2, 0.7, Object.assign({}, MUM, { mouth: 'flat', brow: 1, look: [0.8, 0.2] }), t);
    g += PERSON(640, lerp(roofTop - 900, roofTop + 2, land), 0.7, Object.assign({}, ME, { mouth: land < 1 ? 'o' : 'grin', wide: land < 1, sweat: land >= 1, look: [-0.6, 0], j: { dy: 0, sx: land < 1 ? 0.9 : 1, sy: land < 1 ? 1.12 : 1, air: land < 1 } }), t);
    g += DUST(640, roofTop, t, s_('n24') + 0.1, 0.7);
    g += CAT(760, roofTop + 30, 0.42, t, MEH({ c: 'orange', look: [-1, 0] }));
    // the ladder is still leaning there
    g += LADDER(880, roofTop, GROUND + 40, 8);
    return g;
  },
  end(t) {
    let g = STREET(t);
    g += `<rect width="1080" height="1920" fill="#fff8e7" opacity=".5"/>`;
    g += JP('end', 540, GROUND + 40, 0.9, Object.assign({}, ME, { mouth: 'grin', airMouth: 'grin' }), t);
    g += CAT(230, GROUND + 40, 0.65, t, MEH({ c: 'orange', look: [0.6, -0.6] })) + CAT(850, GROUND + 40, 0.65, t, MEH({ c: 'grey', look: [-0.6, -0.6] })) + CAT(380, GROUND + 160, 0.45, t, MEH({ c: 'black' })) + CAT(700, GROUND + 160, 0.45, t, MEH({ c: 'calico' }));
    return g;
  },
};
SC.game4 = (t) => SC.game(t, 1);
SC.tenth = (t) => SC.tv(t);
SC.found = (t) => SC.vet(t, 1);
function LADDER(x, y0, y1, ang) {
  let g = `<g transform="rotate(${ang},${x},${y1})">` + BLK(x - 50, y0, x - 36, y1, '#e0a33a', 6) + BLK(x + 36, y0, x + 50, y1, '#e0a33a', 6);
  for (let y = y0 + 40; y < y1; y += 70) g += BLK(x - 40, y, x + 40, y + 12, '#e0a33a', 4);
  return g + `</g>`;
}
const OV = {
  hook(t) {
    const k = 1 + Math.sin(t * 3) * 0.015, b = pop(t, 0.6, 0.2);
    return `<g transform="translate(540,320) scale(${n(k)})"><rect x="-505" y="-215" width="1010" height="360" rx="28" fill="#fff8e7" stroke="${OUT}" stroke-width="5"/>`
      + T(0, -125, 'IN THIS TOWN,', 80, '#2b2540', { flat: 1 }) + T(0, -20, 'PEOPLE JUMP', 112, '#ff5f8f', { sw: 8 }) + T(0, 95, 'WHEN PEOPLE LIE.', 88, '#3b82c4', { sw: 7 })
      + `<g transform="translate(380,150) rotate(-8) scale(${n(b)})"><rect x="-150" y="-60" width="300" height="110" rx="20" fill="#ffd54d" stroke="${OUT}" stroke-width="6"/>` + T(0, 30, 'PART 2', 76, '#2b2540', { flat: 1 }) + `</g></g>`;
  },
};
const CAM = { hook: [1.2, 540, 1010], mumdown: [1.1, 560, 980], hair: [1.3, 560, 1000], puppy: [1.3, 540, 1000], tree: [1.1, 540, 900], phone: [1.25, 540, 1000], mast: [1.3, 600, 780], tv: [1.15, 540, 980], tenth: [1.7, 900, 1180], lift: [1.25, 540, 1000], game: [1.3, 560, 1000], game4: [1.3, 560, 1000], shop: [1.25, 560, 1000], vet: [1.25, 600, 1000], found: [1.25, 600, 1000], veg: [1.3, 520, 1000], roof: [1.15, 600, 900], end: [1.15, 540, 1060] };
// big comic "BOING!" pop on each real jump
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
