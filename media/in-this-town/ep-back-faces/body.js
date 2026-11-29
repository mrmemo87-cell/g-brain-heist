// In This Town — back-faces that say the truth. Shots, gags, captions.
const CAPS = {
  c02: 'THE FRONT SAYS|WHAT\'S <tspan fill="#ffd54d">POLITE.</tspan>', c03: 'THE BACK SAYS|WHAT\'S <tspan fill="#ffd54d">REAL.</tspan>',
  d1: 'FEWER THAN SIX LIES|IN YOUR WHOLE LIFE?|YOUR BACK-FACE IS <tspan fill="#ffd54d">BEAUTIFUL.</tspan>', d2: 'LIE A LOT… AND IT GETS UGLY.|<tspan fill="#ffd54d">VERY UGLY.</tspan>',
  c04: '“SO NICE TO SEE YOU!”', c05: 'THE BACK: “I CROSSED THE|STREET TO <tspan fill="#ffd54d">AVOID YOU.</tspan>”',
  c06: '“I LOVE THE GIFT!”', c07: 'THE BACK: “IT’S GOING IN|THE CUPBOARD. <tspan fill="#ffd54d">FOREVER.</tspan>”',
  c08: 'THE TEACHER: “THERE ARE|NO STUPID QUESTIONS.”', c09: 'HER BACK: “THAT|WAS <tspan fill="#ffd54d">ONE.</tspan>”',
  c10: 'THE WAITER:|“EXCELLENT CHOICE!”', c11: 'HIS BACK: “NOBODY|<tspan fill="#ffd54d">ORDERS THAT.</tspan>”',
  c12: 'EVERYONE LEAVES ROOMS|<tspan fill="#ffd54d">WALKING BACKWARDS.</tspan>', c13: 'HATS GO ON THE|<tspan fill="#ffd54d">WRONG WAY ROUND.</tspan>', c14: 'HOODIES SELL OUT|<tspan fill="#ffd54d">EVERY WINTER.</tspan>',
  c15: 'JOB INTERVIEW:|“I’M A REAL TEAM PLAYER.”', c16: 'THE BACK: “I WORK ALONE.|AND I <tspan fill="#ffd54d">BITE.</tspan>”',
  c17: 'FIRST DATES: TWO PEOPLE|<tspan fill="#ffd54d">SPINNING IN CIRCLES.</tspan>', c18: 'UNTIL THEY GET DIZZY…|AND <tspan fill="#ffd54d">FALL OVER.</tspan>',
  c19: 'HER BACK:|“I LIKE <tspan fill="#ffd54d">YOU.</tspan>”', c20: 'HIS BACK: “I LIKE|YOU <tspan fill="#ffd54d">TOO.</tspan>”',
  c21: 'THE MAYOR ONLY SPEAKS|<tspan fill="#ffd54d">AGAINST A WALL.</tspan>', d3: 'NOBODY HAS EVER SEEN HIS BACK.|<tspan fill="#ffd54d">NOBODY WANTS TO.</tspan>',
  c23: 'EVEN THE CATS HAVE ONE.|FRONT: <tspan fill="#ffd54d">PURR.</tspan>', c24: 'BACK: “I KNOCKED IT OFF.|AND I’D <tspan fill="#ffd54d">DO IT AGAIN.</tspan>”',
  d4: 'THE MOST BEAUTIFUL BACK-FACES|BELONG TO <tspan fill="#ffd54d">BABIES.</tspan>', d5: 'AND MY GRANDAD, WHO SAYS|EVERYTHING <tspan fill="#ffd54d">OUT LOUD.</tspan>',
  c25: 'MY MUM LOOKED AT MY DRAWING:|“IT’S BEAUTIFUL, SWEETIE.”', c26: 'I CHECKED|HER <tspan fill="#ffd54d">BACK.</tspan>', c27: 'IT SAID…|“IT <tspan fill="#ffd54d">REALLY IS.</tspan>”',
  c28: '“THE DOG LOOKS LIKE|A <tspan fill="#ffd54d">POTATO</tspan>, THOUGH.”', d6: '…AND HER COUNTER|STAYED AT <tspan fill="#ffd54d">FIVE.</tspan>', c29: 'FOLLOW FOR MORE.',
};
const JJ = () => null;
const WH = (id) => e_(id) + 0.3; // whip turn starts ~0.3 s after the polite line
const spinU = (t, id) => es(t, WH(id), WH(id) + 0.28);
const ME = { skin: '#f6c9a0', shirt: '#ff8c69', pants: '#3d4a7a', hair: 'bowl', hairC: '#4a2f1c' };
const TOWN = [{ shirt: '#7bd389', hair: 'curly', hairC: '#2f2a24', skin: '#c98d62' }, { shirt: '#ff6f91', hair: 'short' }, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#e0a33a' }, { shirt: '#ffd166', hair: 'spiky', skin: '#e8b48a' }, { shirt: '#7fb8ff', hair: 'bun', hairC: '#7a4a2a', dress: 1 }];
const MEH = (o) => Object.assign({ meh: 1 }, o);
const TABLE = (x0, x1, y, c = '#b77b4e') => BLK(x0, y, x1, y + 30, c, 14) + BLK(x0 + 20, y + 30, x0 + 44, GROUND, c, 8) + BLK(x1 - 44, y + 30, x1 - 20, GROUND, c, 8);
// a person who whip-turns to show the back-face (u: 0 front … 1 back)
function SP(x, y, s, o, t, u, warm) {
  const c = Math.cos(u * PI), back = u > 0.5, sx = Math.max(0.06, Math.abs(c));
  let g = `<g transform="translate(${n(x)},0) scale(${n(sx)},1) translate(${n(-x)},0)">` + PERSON(x, y, s, Object.assign({}, o, back ? { backFace: 1, warm, mouth: 'flat', look: [0, 0] } : {}), t) + `</g>`;
  if (u > 0.05 && u < 0.95) for (let i = 0; i < 3; i++) g += `<path d="M ${n(x - 110 * s)} ${n(y - (300 + i * 40) * s)} q ${n(110 * s)} ${n(-30 * s)} ${n(220 * s)} 0" stroke="${OUT}" stroke-width="5" fill="none" opacity=".5"/>`;
  return g;
}
const YB = (x, y, txt, t, ta, tail, size = 56) => BUB(x, y, txt, t, ta, tail, Math.min(size, 50), undefined, '#ffd54d');
const DING = (t, ta, x, y) => { const k = pop(t, ta, 0.18); if (t < ta || t > ta + 0.5) return ''; return `<g transform="translate(${n(x)},${n(y)}) scale(${n(k)})" opacity="${n(1 - seg(t, ta + 0.3, ta + 0.5))}">` + [0, 1, 2, 3, 4, 5].map((i) => `<rect x="-4" y="-70" width="8" height="26" fill="#ffd54d" stroke="${OUT}" stroke-width="2" transform="rotate(${i * 60})"/>`).join('') + `</g>`; };
const CUTS = [
  ['title', -1], ['intro', s_('c02') - 0.05], ['beauty', s_('d1') - 0.05], ['ugly', s_('d2') - 0.05], ['neigh', s_('c04') - 0.05], ['gift', s_('c06') - 0.05], ['cupboard', WH('c06') + 0.35 + (e_('c07') - s_('c07')) * 0.55],
  ['class', s_('c08') - 0.05], ['waiter', s_('c10') - 0.05], ['backdoor', s_('c12') - 0.05], ['caps', s_('c13') - 0.05], ['hoodies', s_('c14') - 0.05],
  ['interview', s_('c15') - 0.05], ['date', s_('c17') - 0.05], ['floor', s_('c19') - 0.15], ['mayor', s_('c21') - 0.05], ['cat', s_('c23') - 0.05], ['baby', s_('d4') - 0.05], ['grandad', s_('d5') - 0.05],
  ['mum', s_('c25') - 0.05], ['mumback', s_('c26') - 0.05], ['potato', s_('c28') - 0.05], ['counter', s_('d6') - 0.05], ['end', s_('c29') - 0.05],
];
const shotAt = (t) => { let c = CUTS[0]; for (const q of CUTS) if (t >= q[1]) c = q; return c; };
const SC = {
  title(t) { let g = STREET(t); const u = (Math.sin(t * 2.2) + 1) / 2;
    g += SP(540, GROUND + 60, 1.0, Object.assign({ mouth: 'grin', tag: 0, lies: 40 }, TOWN[1]), t, ease(cl((u - 0.3) * 2.5)));
    g += CAT(170, GROUND + 60, 0.55, t, MEH({ c: 'orange', look: [0.6, -0.4] })) + CAT(920, GROUND + 60, 0.55, t, MEH({ c: 'grey', look: [-0.6, -0.4] })); return g; },
  intro(t) { let g = STREET(t); const u = es(t, s_('c03') - 0.25, s_('c03') + 0.05);
    g += SP(540, GROUND + 80, 1.25, Object.assign({ mouth: 'grin', lies: 23 }, TOWN[2]), t, u) + CAT(180, GROUND + 80, 0.55, t, MEH({ c: 'black' })); return g; },
  neigh(t) { let g = STREET(t); const u = spinU(t, 'c04'), wave = Math.sin(t * 9) * 15;
    g += PERSON(780, GROUND + 40, 0.95, Object.assign({ mouth: 'grin', armR: -150 + wave, look: [-0.7, 0] }, TOWN[3]), t);
    g += SP(300, GROUND + 40, 0.95, Object.assign({ mouth: 'grin', armR: u > 0.5 ? 0 : -150 + wave, look: [0.7, 0], lies: 412 }, TOWN[1]), t, u);
    g += CAT(540, GROUND + 140, 0.55, t, MEH({ c: 'orange', look: [-0.6, 0] }));
    if (t < WH('c04')) g += BUB(330, 560, 'So nice to|see you!', t, s_('c04'), -40, 62);
    if (t > s_('c05') + 0.2) g += YB(330, 560, 'I crossed the street|to avoid you.', t, s_('c05') + 0.35, -40) + DING(t, s_('c05') + 0.35, 330, 400);
    return g; },
  gift(t) { let g = ROOM(t, '#ffe9c7', '#c7a07a'); const u = spinU(t, 'c06');
    g += SP(520, GROUND + 70, 1.2, Object.assign({ mouth: 'grin', armR: -40, armL: 40, lies: 96 }, TOWN[4]), t, u);
    // the ugly jumper
    if (u < 0.5) g += `<g transform="translate(520,${GROUND - 140})">` + BLK(-110, -60, 110, 80, '#8bc34a', 10) + [-80, -40, 0, 40, 80].map((x) => `<path d="M ${x - 18} 0 l 18 -24 l 18 24" stroke="#e53935" stroke-width="7" fill="none"/>`).join('') + `<rect x="-14" y="18" width="28" height="28" fill="#ffeb3b" stroke="${OUT}" stroke-width="3"/></g>`;
    g += CAT(900, GROUND + 70, 0.55, t, MEH({ c: 'calico', look: [-0.7, 0] }));
    if (t < WH('c06')) g += BUB(520, 580, 'I love|the gift!', t, s_('c06'), 0, 66);
    if (t > s_('c07') + 0.2) g += YB(520, 580, 'It\'s going in the|cupboard. Forever.', t, s_('c07') + 0.35, 0) + DING(t, s_('c07') + 0.35, 520, 420);
    return g; },
  cupboard(t) { let g = ROOM(t, '#ffe9c7', '#c7a07a'); const op = es(t, shotAt(t)[1], shotAt(t)[1] + 0.4);
    g += BLK(220, 420, 860, GROUND, '#9b6a45', 18);
    g += `<rect x="250" y="450" width="580" height="${GROUND - 480}" fill="#5a3d26"/>`;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) { const x = 290 + c * 185, y = 500 + r * 130; g += BLK(x, y, x + 150, y + 90, '#8bc34a', 6) + `<path d="M ${x + 20} ${y + 50} l 20 -22 l 20 22 l 20 -22 l 20 22 l 20 -22 l 20 22" stroke="#e53935" stroke-width="6" fill="none"/>`; }
    g += `<g transform="translate(250,450) scale(${n(1 - op * 0.9)},1)">` + BLK(0, 0, 290, GROUND - 480, '#b77b4e', 8) + `</g><g transform="translate(830,450) scale(${n(-(1 - op * 0.9))},1)">` + BLK(0, 0, 290, GROUND - 480, '#b77b4e', 8) + `</g>`;
    g += CAT(960, GROUND + 70, 0.5, t, MEH({ c: 'grey', look: [-0.8, -0.4] }));
    return g; },
  class(t) { let g = ROOM(t, '#fff1c9', '#d8a36f'); const u = spinU(t, 'c08');
    g += BLK(110, 480, 970, 760, '#2f5d50', 10) + T(540, 640, '2 + 2 = ?', 90, '#fff', { flat: 1 });
    g += SP(700, GROUND + 40, 1.0, { shirt: '#e94b5f', dress: 1, hair: 'bun', hairC: '#5a3a22', glasses: 1, mouth: 'smile', look: [-0.6, 0], lies: 1204 }, t, u);
    const lower = es(t, s_('c09') + 0.6, e_('c09') + 0.6);
    g += `<rect x="90" y="1240" width="300" height="30" fill="#b77b4e" stroke="${OUT}" stroke-width="3"/>` + PERSON(240, GROUND + 250, 0.8, Object.assign({}, ME, { armR: lerp(-178, -20, lower), mouth: lower > 0.3 ? 'worry' : 'smile', sweat: lower > 0.3, look: [0.7, -0.4] }), t);
    g += CAT(420, 1246, 0.42, t, MEH({ c: 'black', look: [0.6, -0.6] }));
    if (t < WH('c08')) g += BUB(660, 560, 'There are no|stupid questions.', t, s_('c08') + 0.6, 40, 58);
    if (t > s_('c09') + 0.2) g += YB(700, 560, 'That was one.', t, s_('c09') + 0.4, 0, 62) + DING(t, s_('c09') + 0.4, 700, 420);
    return g; },
  waiter(t) { let g = ROOM(t, '#ffd6dc', '#8a5a3c'); const u = spinU(t, 'c10');
    g += PERSON(280, GROUND + 70, 1.0, { shirt: '#3b82c4', hair: 'spiky', hairC: '#3a2a1a', mouth: 'smile', look: [0.7, -0.3] }, t);
    g += TABLE(330, 650, 1110, '#fff');
    // the dusty plate
    g += `<ellipse cx="490" cy="1102" rx="100" ry="22" fill="#d9d4c8" stroke="${OUT}" stroke-width="3"/><ellipse cx="490" cy="1094" rx="60" ry="12" fill="#a89878"/>` + [0, 1, 2, 3].map((i) => `<circle cx="${430 + i * 40}" cy="${1088 + (i % 2) * 8}" r="5" fill="#bbb"/>`).join('') + `<path d="M 400 1080 q 30 -40 60 -6 M 520 1080 q 30 -36 60 -4" stroke="#ddd" stroke-width="2" fill="none"/>`;
    g += SP(780, GROUND + 70, 1.05, { shirt: '#ffffff', tie: '#2b2540', pants: '#2b2540', hair: 'short', hairC: '#2b2b2b', mouth: 'grin', look: [-0.6, 0], lies: 9999, lieLabel: '9,999+' }, t, u);
    if (u > 0.9) { const land = es(t, s_('c11') + 1.0, s_('c11') + 1.5); g += `<g transform="translate(${n(lerp(900, 790, land))},${n(lerp(700, GROUND + 70 - 1.05 * 300, land))})"><ellipse cx="-7" cy="-6" rx="8" ry="5" fill="#dfe8f5" transform="rotate(${n(land < 1 ? Math.sin(t * 60) * 30 : -20)})"/><ellipse cx="7" cy="-6" rx="8" ry="5" fill="#dfe8f5"/><rect x="-6" y="-4" width="12" height="10" fill="#222"/></g>`; }
    g += CAT(980, GROUND + 70, 0.45, t, MEH({ c: 'orange', look: [-0.6, 0] }));
    if (t < WH('c10')) g += BUB(740, 560, 'Excellent|choice!', t, s_('c10') + 0.5, 40, 64);
    if (t > s_('c11') + 0.2) g += YB(760, 560, 'Nobody|orders that.', t, s_('c11') + 0.4, 20, 62) + DING(t, s_('c11') + 0.4, 760, 400);
    return g; },
  backdoor(t) { let g = ROOM(t, '#e8ecf5', '#9aa3b8'); g += BLK(380, 560, 700, GROUND, '#8a5a3c', 14) + `<rect x="400" y="580" width="280" height="${GROUND - 600}" fill="#2b2540"/>`;
    const u = seg(t, s_('c12'), e_('c12') + 0.4);
    [0, 1, 2].forEach((i) => { const x = lerp(250 + i * 260, 540, cl(u * 1.3 - i * 0.15)), bump = Math.max(0, Math.sin(u * 12 + i)) * 10; g += PERSON(x - bump, GROUND + 60 + i * 10, 0.8, Object.assign({ backFace: 1, mouth: 'flat', tag: 0, lies: 300 }, TOWN[i]), t); });
    g += CAT(900, GROUND + 70, 0.5, t, MEH({ c: 'grey' })); return g; },
  caps(t) { let g = STREET(t);
    [220, 540, 860].forEach((x, i) => { g += PERSON(x, GROUND + 40, 0.8, Object.assign({ backFace: 1, mouth: 'flat', tag: 0, lies: 120 }, TOWN[i + 1]), t);
      // cap on backwards over the back-face, with eye holes cut out
      g += `<g transform="translate(${x},${GROUND + 40}) scale(0.8)">` + BLK(-70, -400, 70, -340, '#e53935', 12) + BLK(-90, -350, 90, -336, '#c62828', 6) + `<rect x="-34" y="-318" width="20" height="16" fill="#1b1936"/><rect x="14" y="-318" width="20" height="16" fill="#1b1936"/></g>`; });
    g += CAT(380, GROUND + 160, 0.5, t, MEH({ c: 'black' })) + CAT(700, GROUND + 160, 0.5, t, MEH({ c: 'orange' })); return g; },
  hoodies(t) { let g = ROOM(t, '#f2f7ff', '#d9d4e3');
    for (let r = 0; r < 3; r++) { g += BLK(140, 640 + r * 220, 940, 660 + r * 220, '#9aa3b8', 8); }
    g += `<g transform="translate(540,760) rotate(-8) scale(${n(pop(t, s_('c14') + 0.3, 0.2))})"><rect x="-300" y="-80" width="600" height="160" rx="10" fill="#e53935" stroke="${OUT}" stroke-width="6"/>` + T(0, 34, 'SOLD OUT', 100, '#fff', { flat: 1 }) + `</g>`;
    g += PERSON(300, GROUND + 70, 0.95, Object.assign({ mouth: 'worry', sweat: 1, look: [0.6, -0.4] }, TOWN[0]), t) + CAT(820, GROUND + 70, 0.5, t, MEH({ c: 'calico' })); return g; },
  interview(t) { let g = ROOM(t, '#eef0f5', '#9aa3b8'); const u = spinU(t, 'c15');
    g += BLK(300, 380, 780, 470, '#3b4a7a', 10) + T(540, 440, 'JOB INTERVIEW', 50, '#fff', { flat: 1 });
    g += PERSON(800, GROUND + 10, 1.0, { shirt: '#3b4a7a', tie: '#e94b5f', hair: 'bald', hairC: '#888', glasses: 1, mouth: 'flat', look: [-0.7, 0] }, t);
    // clipboard: "BITES"
    const wr = seg(t, s_('c16') + 0.8, e_('c16') + 0.3);
    g += `<g transform="translate(690,${GROUND - 210}) rotate(-8)">` + BLK(-70, -90, 70, 90, '#b77b4e', 6) + `<rect x="-56" y="-70" width="112" height="150" fill="#fff"/>` + (wr > 0 ? `<text x="0" y="10" font-size="40" text-anchor="middle" fill="#e53935" font-family="Fredoka" font-weight="700">${'BITES'.slice(0, Math.ceil(wr * 5))}</text>` : '') + `</g>`;
    g += BLK(620, 1060, 1060, 1110, '#8a5a3c', 14) + BLK(640, 1110, 1040, GROUND, '#9b6a45', 10);
    g += SP(320, GROUND + 70, 1.1, { shirt: '#ff6f91', hair: 'short', hairC: '#5a3a22', tie: '#3b82c4', mouth: 'grin', look: [0.7, 0], lies: 37 }, t, u);
    g += CAT(960, 1060, 0.45, t, MEH({ c: 'black', look: [-0.6, 0] }));
    if (t < WH('c15')) g += BUB(360, 580, 'I\'m a real|team player.', t, s_('c15') + 0.6, -40, 60);
    if (t > s_('c16') + 0.2) g += YB(360, 580, 'I work alone.|And I bite.', t, s_('c16') + 0.35, -40, 62) + DING(t, s_('c16') + 0.35, 360, 420);
    return g; },
  date(t) { let g = ROOM(t, '#ffd6dc', '#8a5a3c');
    for (const [x, y] of [[180, 520], [540, 440], [900, 520]]) g += `<g transform="translate(${x},${y})">` + BLK(-34, -20, 0, 14, '#ff5f8f', 6) + BLK(0, -20, 34, 14, '#ff5f8f', 6) + BLK(-20, 14, 20, 40, '#ff5f8f', 6) + `</g>`;
    const a0 = s_('c17'), sp = (t - a0) * (2.2 + Math.min(t - a0, 2.5) * 0.9), fall = es(t, s_('c18') + 0.9, s_('c18') + 1.3);
    const spinP = (x, o, ph) => { const u = ((sp + ph) % 2) / 2, c = Math.cos(u * 2 * PI); return `<g transform="translate(${x},0) scale(${n(Math.max(0.06, Math.abs(c), fall))},1) translate(${-x},0)">` + PERSON(x, GROUND + 70, 1.0, Object.assign({}, o, Math.abs((u * 2) % 2 - 1) < 0.5 ? { backFace: 1, tag: 0, lies: x < 500 ? 11 : 8 } : {}), t) + `</g>`; };
    { g += `<g transform="rotate(${n(-fall * 85)},300,${GROUND + 70})">` + spinP(300, { shirt: '#3b82c4', hair: 'spiky', hairC: '#3a2a1a', mouth: 'grin' }, 0) + `</g><g transform="rotate(${n(fall * 85)},780,${GROUND + 70})">` + spinP(780, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#7a4a2a', mouth: 'grin' }, 1) + `</g>`; }
    if (t > s_('c18')) for (let i = 0; i < 4; i++) { const a = t * 4 + i * 1.6; for (const cx of [300, 780]) g += `<g transform="translate(${n(cx + Math.cos(a) * 90)},${n(GROUND - 470 + Math.sin(a) * 20 + fall * 300)}) rotate(45)"><rect x="-11" y="-11" width="22" height="22" fill="#ffd166" stroke="${OUT}" stroke-width="3"/></g>`; }
    g += CAT(540, GROUND + 90, 0.55, t, MEH({ c: 'orange', look: [Math.sin(t * 6), -0.6] }));
    return g; },
  floor(t) { let g = ROOM(t, '#ffd6dc', '#8a5a3c');
    // lying on the floor, back-faces up, smiling at each other
    g += `<g transform="translate(150,${GROUND + 60}) rotate(90)">` + PERSON(0, 0, 0.9, { shirt: '#3b82c4', hair: 'spiky', hairC: '#3a2a1a', backFace: 1, warm: 1, lies: 11 }, t) + `</g>`;
    g += `<g transform="translate(930,${GROUND + 60}) rotate(-90)">` + PERSON(0, 0, 0.9, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#7a4a2a', backFace: 1, warm: 1, lies: 8 }, t) + `</g>`;
    g += YB(380, 760, 'I like you.', t, s_('c19') + 0.3, 0, 62) + DING(t, s_('c19') + 0.3, 380, 600);
    if (t > s_('c20')) g += YB(720, 980, 'I like you too.', t, s_('c20') + 0.3, 0, 58) + DING(t, s_('c20') + 0.3, 720, 820);
    if (t > s_('c20') + 0.9) { const k = pop(t, s_('c20') + 0.9); g += `<g transform="translate(540,${GROUND - 60}) scale(${n(k * 1.4)})">` + BLK(-34, -20, 0, 14, '#ff5f8f', 6) + BLK(0, -20, 34, 14, '#ff5f8f', 6) + BLK(-20, 14, 20, 40, '#ff5f8f', 6) + `</g>`; }
    g += CAT(960, GROUND + 70, 0.5, t, MEH({ c: 'grey', look: [-0.6, 0.4] }));
    return g; },
  mayor(t) { let g = SKY(t); g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#8fd18b"/>`;
    g += BLK(140, 420, 940, GROUND - 40, '#c9b8a0', 16);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) g += `<rect x="${150 + c * 132 + (r % 2) * 66}" y="${430 + r * 100}" width="126" height="92" fill="none" stroke="#a8977e" stroke-width="3"/>`;
    // crack with a kitty peeking through
    g += `<path d="M 760 560 L 790 610 L 770 650 L 800 700 L 780 760" stroke="${OUT}" stroke-width="5" fill="none"/><rect x="768" y="640" width="34" height="40" fill="#1b1936"/><rect x="774" y="650" width="8" height="10" fill="#c8f06a"/><rect x="788" y="650" width="8" height="10" fill="#c8f06a"/>`;
    if (t > s_('d3') + 0.3) { const fa = es(t, s_('d3') + 0.6, s_('d3') + 1.0); g += `<rect x="766" y="638" width="38" height="44" fill="#1b1936"/>` + (fa < 0.5 ? '' : `<path d="M 774 650 l 8 10 M 782 650 l -8 10 M 788 650 l 8 10 M 796 650 l -8 10" stroke="#c8f06a" stroke-width="3"/>`); }
    g += `<rect x="0" y="${GROUND - 60}" width="1080" height="80" fill="#8a5a3c" stroke="${OUT}" stroke-width="4"/>`;
    if (t > s_('d3') - 0.2) { const k = es(t, s_('d3'), s_('d3') + 0.5); g += `<g transform="translate(${n(lerp(560, 660, k))},${GROUND - 330}) rotate(-8)"><rect x="-70" y="-24" width="140" height="48" rx="10" fill="#fff" stroke="${OUT}" stroke-width="4"/><text x="0" y="12" font-size="32" text-anchor="middle" fill="#c62828" font-family="Fredoka" font-weight="700">LIES: ∞</text></g>`;
      for (let k2 = 0; k2 < 5; k2++) { const a = t * (5 + k2) + k2 * 2; g += `<g transform="translate(${n(540 + Math.cos(a) * 150)},${n(GROUND - 420 + Math.sin(a * 1.3) * 90)})"><ellipse cx="-6" cy="-5" rx="6" ry="4" fill="#dfe8f5"/><ellipse cx="6" cy="-5" rx="6" ry="4" fill="#dfe8f5"/><rect x="-5" y="-3" width="10" height="8" fill="#222"/></g>`; } }
    const flat = 0.72 + Math.sin(t * 3) * 0.02;
    g += `<g transform="translate(540,0) scale(1,1) translate(-540,0)">` + PERSON(540, GROUND - 60, 1.0, { shirt: '#3b4a7a', tie: '#e94b5f', sash: 1, hair: 'bald', hairC: '#888', tophat: 1, mouth: 'talk', look: [0, 0], j: { dy: 0, sx: 1.12, sy: flat > 0 ? 0.98 : 1, air: 0 } }, t) + `</g>`;
    g += BLK(400, GROUND - 260, 680, GROUND - 60, '#8a5a3c', 12) + T(540, GROUND - 150, 'MAYOR', 52, '#ffd166', { flat: 1 });
    for (const [x, c] of [[120, '#5a3a22'], [960, '#2f2a24']]) g += BLK(x - 60, GROUND + 60, x + 60, GROUND + 180, c, 12);
    g += CAT(320, GROUND + 200, 0.5, t, MEH({ c: 'orange', look: [0.3, -1] })) + CAT(760, GROUND + 200, 0.5, t, MEH({ c: 'white', look: [-0.3, -1] }));
    return g; },
  cat(t) { let g = ROOM(t, '#fff1c9', '#c7a07a'); const u = es(t, WH('c23'), WH('c23') + 0.28), c = Math.cos(u * PI);
    g += TABLE(560, 1000, 1060);
    g += `<g transform="translate(700,${GROUND + 30}) rotate(70)">` + BLK(-30, -40, 30, 20, '#ffffff', 8) + `</g><ellipse cx="760" cy="${GROUND + 50}" rx="90" ry="16" fill="#8fc7e8" opacity=".7"/>`;
    g += `<g transform="translate(420,0) scale(${n(Math.max(0.06, Math.abs(c), fall))},1) translate(-420,0)">` + CAT(420, GROUND + 60, 1.2, t, u > 0.5 ? { c: 'orange', meh: 1, look: [0, 0] } : { c: 'orange', look: [0.3, -0.2] }) + `</g>`;
    if (u > 0.5) { for (let k2 = 0; k2 < 5; k2++) { const a = t * 2 + k2 * 1.3; g += `<g transform="translate(${n(420 + Math.cos(a) * 140)},${n(GROUND - 200 + Math.sin(a) * 80)}) rotate(45) scale(${n(0.7 + 0.3 * Math.sin(t * 6 + k2))})"><rect x="-10" y="-10" width="20" height="20" fill="#fff59d" stroke="#f9a825" stroke-width="2"/></g>`; } g += `<g transform="translate(420,${GROUND + 110})"><rect x="-80" y="-22" width="160" height="44" rx="10" fill="#fff59d" stroke="${OUT}" stroke-width="4"/><text x="0" y="11" font-size="30" text-anchor="middle" fill="#2e7d32" font-family="Fredoka" font-weight="700">LIES: 0</text></g>`; }
    if (u < 0.5 && t > s_('c23') + 0.6) for (let i = 0; i < 3; i++) { const p = (t * 0.8 + i / 3) % 1; g += T(420 + (i - 1) * 90, 760 - p * 120, 'purr', 44, '#ff8fab', { op: n(1 - p), sw: 6 }); }
    if (t > s_('c24') + 0.1) g += YB(440, 560, 'I knocked it off|the table. And I\'d|do it again.', t, s_('c24') + 0.25, -20, 54) + DING(t, s_('c24') + 0.25, 440, 380);
    g += CAT(960, GROUND + 70, 0.45, t, MEH({ c: 'black', look: [-0.7, 0] }));
    return g; },
  beauty(t) { let g = STREET(t); const u = es(t, s_('d1') + 1.2, s_('d1') + 1.5);
    g += SP(540, GROUND + 80, 1.25, Object.assign({ mouth: 'grin', lies: 2 }, TOWN[4]), t, u) + CAT(180, GROUND + 80, 0.55, t, MEH({ c: 'white' })); return g; },
  ugly(t) { let g = STREET(t); const u = es(t, s_('d2') + 0.6, s_('d2') + 0.9);
    g += SP(540, GROUND + 80, 1.25, Object.assign({ mouth: 'grin', lies: 4000 }, TOWN[3]), t, u) + CAT(900, GROUND + 80, 0.55, t, MEH({ c: 'grey', look: [-0.6, -0.3] })); return g; },
  baby(t) { let g = ROOM(t, '#fff1f8', '#c7a07a'); const u = es(t, s_('d4') + 0.8, s_('d4') + 1.1);
    g += SP(540, 1200, 0.85, { shirt: '#ffffff', pants: '#ffffff', sleeve: '#f6c9a0', hair: 'bald', hairC: '#f6c9a0', mouth: 'grin', lies: 0 }, t, u);
    g += BLK(260, 1200, 820, 1240, '#ffd166', 12); for (let x = 280; x <= 800; x += 74) g += BLK(x, 1080, x + 14, 1200, '#ffd166', 4); g += BLK(260, 1060, 820, 1084, '#ffd166', 8);
    g += CAT(150, GROUND + 70, 0.55, t, MEH({ c: 'calico', look: [0.8, 0] })); return g; },
  grandad(t) { let g = ROOM(t, '#e8f4e8', '#b9c2d6'); const u = es(t, s_('d5') + 1.8, s_('d5') + 2.1), nod = u > 0.9 ? Math.max(0, Math.sin((t - s_('d5') - 2.1) * 8)) * 8 : 0;
    g += PERSON(780, GROUND + 70, 1.0, Object.assign({ mouth: 'smile', look: [-0.6, 0] }, TOWN[0]), t) + `<g transform="translate(780,${GROUND - 170})">` + BLK(-62, -60, 62, 70, '#8bc34a', 8) + [-40, 0, 40].map((x) => `<path d="M ${x - 14} 0 l 14 -18 l 14 18" stroke="#e53935" stroke-width="6" fill="none"/>`).join('') + `</g>`;
    g += `<g transform="rotate(${n(nod * 0.3)},330,${GROUND - 300})">` + SP(330, GROUND + 70, 1.1, { shirt: '#8a9a5b', pants: '#5a5a6a', hair: 'bald', hairC: '#cfcfcf', glasses: 1, mouth: 'flat', look: [0.7, 0], lies: 3 }, t, u, 1) + `</g>`;
    if (t > s_('d5') + 0.5 && t < s_('d5') + 1.8) g += BUB(330, 560, 'That jumper|is hideous.', t, s_('d5') + 0.5, -40, 64);
    g += CAT(560, GROUND + 90, 0.5, t, MEH({ c: 'orange', look: [0.6, -0.3] })); return g; },
  counter(t) { let g = ROOM(t, '#ffe1d1', '#b9c2d6'); g += easel(t, 1);
    g += SP(760, GROUND + 70, 1.2, { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22', lies: 5, tagWob: t < s_('d6') + 1.6 }, t, 1, 1);
    g += PERSON(420, GROUND + 70, 0.95, Object.assign({}, ME, { mouth: 'grin', look: [0.9, -0.4] }), t); return g; },
  mum(t) { let g = ROOM(t, '#ffe1d1', '#b9c2d6'); g += easel(t, 1); g += PERSON(540, GROUND + 70, 1.0, Object.assign({}, ME, { mouth: 'grin', look: [0.6, -0.4] }), t);
    g += PERSON(800, GROUND + 70, 1.1, { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22', mouth: 'smile', look: [-0.8, 0] }, t);
    g += CAT(960, 620, 0.42, t, MEH({ c: 'calico', look: [-0.8, 0.4] }));
    if (t > s_('c25') + 1.4) g += BUB(640, 560, 'It\'s beautiful,|sweetie.', t, s_('c25') + 1.5, 140, 62);
    return g; },
  mumback(t) { let g = ROOM(t, '#ffe1d1', '#b9c2d6'); g += easel(t, 1);
    const u = es(t, s_('c26') + 0.5, s_('c26') + 0.8);
    g += SP(760, GROUND + 70, 1.2, { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22', mouth: 'smile', look: [-0.8, 0], lies: 5 }, t, u, 1);
    g += PERSON(420, GROUND + 70, 0.95, Object.assign({}, ME, { mouth: 'o', look: [0.9, -0.4] }), t);
    if (t > s_('c27') + 0.5) g += YB(700, 560, 'It really is.', t, s_('c27') + 0.6, 40, 64) + DING(t, s_('c27') + 0.6, 700, 420) + [0, 1, 2].map((i) => { const p = (t * 0.6 + i / 3) % 1; return `<g transform="translate(${n(620 + i * 80)},${n(900 - p * 200)}) scale(${n(0.8 + p * 0.4)})" opacity="${n(1 - p)}">` + BLK(-14, -10, 0, 4, '#ff5f8f', 4) + BLK(0, -10, 14, 4, '#ff5f8f', 4) + BLK(-8, 4, 8, 14, '#ff5f8f', 4) + `</g>`; }).join('');
    return g; },
  potato(t) { let g = ROOM(t, '#ffe1d1', '#b9c2d6'); g += easel(t, 1, 1); return g; },
  end(t) { let g = STREET(t); g += `<rect width="1080" height="1920" fill="#fff8e7" opacity=".5"/>`;
    g += SP(540, GROUND + 40, 0.9, Object.assign({ mouth: 'grin', lies: 2 }, TOWN[1]), t, ease(cl(((Math.sin(t * 2.5) + 1) / 2 - 0.3) * 2.5)));
    g += CAT(230, GROUND + 40, 0.65, t, MEH({ c: 'orange' })) + CAT(850, GROUND + 40, 0.65, t, MEH({ c: 'grey' })); return g; },
};
// the drawing: a kid and a potato-shaped dog
function easel(t, big, zoom) {
  let g = BLK(120, 640, 160, 1300, '#9b6a45', 8) + BLK(420, 640, 460, 1300, '#9b6a45', 8);
  g += `<g transform="rotate(-3,290,820)"><rect x="110" y="620" width="360" height="320" fill="#fff" stroke="${OUT}" stroke-width="${LW}"/>`;
  g += `<circle cx="200" cy="740" r="28" fill="none" stroke="#3b82c4" stroke-width="6"/><path d="M 200 768 L 200 850 M 200 790 L 170 820 M 200 790 L 232 815 M 200 850 L 180 900 M 200 850 L 222 900" stroke="#3b82c4" stroke-width="6" fill="none"/>`;
  g += `<ellipse cx="350" cy="860" rx="72" ry="44" fill="#c8a165" stroke="#7a5a2a" stroke-width="5"/><circle cx="330" cy="850" r="5" fill="#333"/><circle cx="352" cy="846" r="5" fill="#333"/><path d="M 300 900 l -6 20 M 400 900 l 6 20 M 420 850 l 22 -10" stroke="#7a5a2a" stroke-width="5"/>` + `<path d="M 300 840 q 10 -8 18 0" stroke="#7a5a2a" stroke-width="3" fill="none"/>`;
  return g + `</g>`;
}
const OV = {
  potato(t) { if (t < s_('c28') + 0.2) return ''; BUBCLAMP = 0; const g = YB(480, 520, 'The dog looks like|a potato, though.', t, s_('c28') + 0.3, 0, 60) + DING(t, s_('c28') + 0.3, 480, 360); BUBCLAMP = 1; return g; },
  title(t) { const k = 1 + Math.sin(t * 3) * 0.012;
    return `<g transform="translate(540,330) scale(${n(k)})"><rect x="-505" y="-250" width="1010" height="450" rx="28" fill="#fff8e7" stroke="${OUT}" stroke-width="5"/>`
      + T(0, -170, 'IN THIS TOWN,', 76, '#2b2540', { flat: 1 }) + T(0, -75, 'PEOPLE HAVE', 86, '#2b2540', { flat: 1 }) + T(0, 30, 'BACK-FACES', 112, '#ff5f8f', { sw: 8 }) + T(0, 140, 'THAT SAY THE TRUTH', 74, '#3b82c4', { sw: 6 }) + `</g>`; },
  end(t) { const k = pop(t, s_('c29') - 0.05);
    return `<g transform="translate(540,470) scale(${n(k)})"><rect x="-420" y="-110" width="840" height="200" rx="28" fill="#fff" stroke="${OUT}" stroke-width="5"/>` + T(0, 30, 'FOLLOW FOR MORE', 92, '#ff5f8f', { sw: 8 }) + `</g>`; },
};
const CAM = { title: [1.15, 540, 1060], intro: [1.35, 540, 1000], neigh: [1.25, 540, 1060], gift: [1.3, 540, 1000], cupboard: [1.2, 540, 940], class: [1.25, 540, 1000], waiter: [1.3, 540, 1000], backdoor: [1.2, 540, 1000], caps: [1.25, 540, 1080], hoodies: [1.2, 540, 1000], interview: [1.25, 540, 1000], date: [1.25, 540, 1000], floor: [1.2, 540, 1040], mayor: [1.15, 540, 980], cat: [1.3, 560, 1000], beauty: [1.35, 540, 1000], ugly: [1.35, 540, 1000], baby: [1.35, 540, 1000], grandad: [1.25, 540, 1000], counter: [1.5, 700, 980], mum: [1.25, 480, 1000], mumback: [1.3, 560, 1000], potato: [2.6, 330, 840], end: [1.15, 540, 1080] };
function renderAt(t) {
  const [name, t0] = shotAt(t);
  const u = t - t0, z = 1 + Math.min(u, 4) * 0.01;
  let [cz, cx, cy] = CAM[name] || [1, 540, 960];
  const FOC = { neigh: [300, WH('c04')], gift: [520, WH('c06')], class: [700, WH('c08')], waiter: [780, WH('c10')], interview: [320, WH('c15')], intro: [540, s_('c03') - 0.25], beauty: [540, s_('d1') + 1.2], ugly: [540, s_('d2') + 0.6], baby: [540, s_('d4') + 0.8], grandad: [330, s_('d5') + 1.8], mumback: [760, s_('c26') + 0.5] }[name];
  if (FOC) { const k = es(t, FOC[1] + 0.15, FOC[1] + 0.7); cz *= 1 + 0.32 * k; cx = lerp(cx, Math.max(400, Math.min(700, FOC[0])), k); cy = lerp(cy, 960, k); }
  { const hw = 540 / (z * cz), vis0 = cx - hw, vis1 = Math.min(cx + hw, cx + (920 - 540) / (z * cz)); VIS = [vis0, vis1]; }
  if (name === 'potato') { const k = es(t, s_('c28') - 0.05, s_('c28') + 0.8); cz = lerp(1.25, 2.6, k); cx = lerp(480, 330, k); cy = lerp(1000, 840, k); }
  let g = `<g transform="translate(540,960) scale(${(z * cz).toFixed(4)}) translate(${-cx},${-cy})">` + SC[name](t) + `</g>`;
  if (OV[name]) g += OV[name](t);
  const f = 1 - seg(u, 0, 0.1);
  if (f > 0 && t0 > 0) g += `<rect width="1080" height="1920" fill="#fff" opacity="${n(f * 0.6)}"/>`;
  g += CAPTION(t);
  document.getElementById('s').innerHTML = g;
}
window.renderAt = renderAt;
window.DATA = { fps: D.fps, total: D.total };
window.ready = document.fonts.ready;
