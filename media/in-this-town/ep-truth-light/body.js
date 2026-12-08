// In This Town — when you tell the truth, your head lights up (a soft warm lamp glow, never fire). Lies stay dark.
const Y = (t) => `<tspan fill="#ffd54d">${t}</tspan>`;
const CAPS = {
  c01: `IN THIS TOWN, WHEN YOU|TELL THE TRUTH… YOUR|HEAD ${Y('LIGHTS UP.')}`, c02: `NOT FIRE. JUST A SOFT,|WARM GLOW. ${Y('LIKE A LAMP.')}`, c03: `A VERY ${Y('HONEST')} LAMP.`,
  c04: `LIE, AND YOU STAY ${Y('DARK.')}|AND EVERYBODY CAN SEE.`, c05: '“I LOVE YOUR HAIRCUT.”', c06: Y('DARK.'),
  c07: `“FINE. IT LOOKS|LIKE A ${Y('HELMET.')}”`, c08: `DING. BRIGHT AS|A ${Y('STREETLIGHT.')}`,
  c09: 'JOB INTERVIEW: “WHY DO|YOU WANT THIS JOB?”', c10: '“I’M PASSIONATE|ABOUT SPREADSHEETS.”', c11: Y('DARK.'), c12: `“…I NEED ${Y('MONEY.')}”`, c13: `HE LIT UP THE WHOLE|OFFICE. ${Y('HIRED.')}`,
  c14: 'THE TEACHER: “I MARKED ALL|YOUR TESTS VERY CAREFULLY.”', c15: `${Y('DARK.')} THE WHOLE|CLASS GASPS.`, c16: `“OKAY. I WATCHED|${Y('CAT VIDEOS.')}”`, c17: `GLOW. THE CLASS ${Y('CLAPS.')}`,
  c18: 'FIRST DATE. NO CANDLES.|IT DOESN’T NEED THEM.', c19: '“I’M HAVING A|GREAT TIME.”', c20: `BOTH OF THEM… ${Y('DARK.')}`, c21: `THE WAITER QUIETLY|BRINGS A ${Y('CANDLE.')}`,
  c22: `“HONESTLY? I’M NERVOUS.|AND I ${Y('REALLY LIKE YOU.')}”`, c23: `THEY READ THE MENU|BY THEIR ${Y('OWN FACES.')}`,
  c24: 'THE MAYOR, AT NIGHT:|“I NEVER TOOK THE MONEY.”', c25: `TOTAL DARKNESS. “WE|${Y('CAN’T SEE YOU,')} MAYOR.”`,
  c26: `POWER CUT. THE WHOLE|TOWN GOES ${Y('BLACK.')}`, c27: '“GRANDMA, QUICK, SAY|SOMETHING TRUE!”', c28: `“I ATE THE ${Y('LAST CAKE.')}”`, c29: `THE LIVING ROOM|${Y('LIGHTS UP.')}`,
  c30: 'HIDE AND SEEK: “I’M NOT|BEHIND THE CURTAIN.”', c31: Y('DARK.'), c32: `“…OKAY, I AM.” ONE|${Y('GLOWING CURTAIN.')}`,
  c33: 'AND THE CAT? “I DID NOT|PUSH THE VASE.”', c34: Y('DARK.'), c35: `“I DID. AND I’D DO IT AGAIN.”|${Y('BRIGHTEST LIGHT IN TOWN.')}`,
  c36: `BABIES GLOW ALL DAY.|THEY HAVEN’T ${Y('LEARNED YET.')}`, c37: `ONE NIGHT, A LITTLE BOY|GOT ${Y('LOST')} IN THE WOODS.`,
  c38: `THE WHOLE TOWN WALKED OUT…|AND STARTED ${Y('TELLING THE TRUTH.')}`, c39: '“I’M SCARED.”', c40: '“I MISS HIM.”', c41: '“I WAS MEAN TO HIM YESTERDAY,|AND I’M SORRY.”',
  c42: `A HUNDRED HEADS LIT UP|THE HILL. AND HE FOLLOWED|${Y('THE LIGHT HOME.')}`, c43: `THE TRUTH ISN’T|ALWAYS ${Y('PRETTY.')}`, c44: `BUT IT’S HOW PEOPLE FIND|EACH OTHER ${Y('IN THE DARK.')}`, c45: 'FOLLOW FOR MORE.',
};
const MEH = (o) => Object.assign({ meh: 1 }, o);
const TOWN = [{ shirt: '#7bd389', hair: 'curly', hairC: '#2f2a24', skin: '#c98d62' }, { shirt: '#ff6f91', hair: 'short' }, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#e0a33a' }, { shirt: '#ffd166', hair: 'spiky', skin: '#e8b48a' }, { shirt: '#7fb8ff', hair: 'bun', hairC: '#7a4a2a', dress: 1 }, { shirt: '#f4a261', hair: 'short', hairC: '#2b2b2b', skin: '#8d5a3b' }];
const TABLE = (x0, x1, y, c = '#b77b4e') => BLK(x0, y, x1, y + 30, c, 14) + BLK(x0 + 20, y + 30, x0 + 44, GROUND, c, 8) + BLK(x1 - 44, y + 30, x1 - 20, GROUND, c, 8);
// light-up curve: quick warm-up with a soft overshoot, then steady
const LIT = (t, ta, k = 1) => { if (t < ta) return 0; const u = es(t, ta, ta + 0.22), f = Math.max(0, 1 - (t - ta - 0.22) / 0.5); return k * u * (1 + 0.25 * f); };
const DIM = (t, ta) => es(t, ta, ta + 0.3);
const fr = (id, f) => s_(id) + (e_(id) - s_(id)) * f; // a moment inside a line
const YB = (x, y, txt, t, ta, tail, size = 56) => BUB(x, y, txt, t, ta, tail, Math.min(size, 54), undefined, '#ffd54d');
const DING = (t, ta, x, y) => { const k = pop(t, ta, 0.18); if (t < ta || t > ta + 0.55) return ''; return `<g transform="translate(${n(x)},${n(y)}) scale(${n(k)})" opacity="${n(1 - seg(t, ta + 0.3, ta + 0.55))}">` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="-4" y="-150" width="8" height="34" rx="4" fill="#fff2b3" transform="rotate(${i * 45})"/>`).join('') + `</g>`; };
const DOTS = (x, y, t, ta) => (t < ta ? '' : [0, 1, 2].map((i) => t < ta + i * 0.15 ? '' : BLK(x - 60 + i * 50, y - 14, x - 32 + i * 50, y + 14, '#ffffff', 6)).join(''));
// night: darkness with soft holes where heads glow, plus a warm screen-blend spill
let NID = 0;
function NIGHT(dark, lights, tint = '#0b1026') {
  if (dark <= 0) return ''; const id = 'nm' + (NID++);
  let m = `<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#000" stop-opacity="1"/><stop offset=".55" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><mask id="${id}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="6000" height="6000"><rect x="-2000" y="-2000" width="6000" height="6000" fill="#fff"/>`;
  for (const [x, y, r, k] of lights) if (k > 0.01) m += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * Math.min(1.3, k))}" fill="url(#${id}g)" opacity="${n(Math.min(1, k))}"/>`;
  m += `</mask></defs><rect x="-2000" y="-2000" width="6000" height="6000" fill="${tint}" opacity="${n(dark)}" mask="url(#${id})"/>`;
  for (const [x, y, r, k] of lights) if (k > 0.01) m += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.9 * Math.min(1.3, k))}" fill="url(#halo)" opacity="${n(0.5 * Math.min(1, k) * dark)}" style="mix-blend-mode:screen"/>`;
  return m;
}
const HEAD = (x, y, s) => [x, y - 305 * s]; // head centre of a PERSON at (x, y, s)
const DUSK = (t) => SKY(t, '#ffb38a', '#ffe3c2');
const NSKY = (t) => { let g = `<rect width="1080" height="1920" fill="#141a38"/>`; for (let i = 0; i < 40; i++) { const x = (i * 263) % 1080, y = (i * 151) % 900; g += `<rect x="${x}" y="${y}" width="5" height="5" fill="#fff" opacity="${n(0.4 + 0.4 * Math.sin(t * 2 + i))}"/>`; } return g + `<circle cx="860" cy="260" r="60" fill="#fff6d6" opacity=".9"/>`; };
function LAMP(x, y, on) { let g = ''; if (on) g += `<circle cx="${x}" cy="${y - 300}" r="230" fill="url(#halo)"/>`; g += BLK(x - 8, y - 280, x + 8, y, '#6b5a4a', 4) + BLK(x - 50, y - 16, x + 50, y, '#6b5a4a', 6) + BLK(x - 70, y - 380, x + 70, y - 280, on ? '#fff1c4' : '#e8dcc0', 10); if (on) g += `<rect x="${x - 64}" y="${y - 374}" width="128" height="88" fill="url(#bulb)"/>`; return g; }
function STREETLAMP(x, y, on) { let g = ''; if (on) g += `<circle cx="${x + 70}" cy="${y - 720}" r="260" fill="url(#halo)"/>`; g += BLK(x - 12, y - 740, x + 12, y, '#4a4f5e', 6) + BLK(x - 12, y - 760, x + 110, y - 740, '#4a4f5e', 6) + BLK(x + 40, y - 740, x + 110, y - 700, on ? '#fff1c4' : '#cfcfcf', 6); return g; }
const CURTAIN = (x0, x1, y0, y1, glow) => { let g = ''; const w = (x1 - x0) / 6; for (let i = 0; i < 6; i++) { const c = glow > 0 ? mixc('#c0392b', '#ffd27a', 0.6 * Math.min(1, glow)) : '#c0392b'; g += BLK(x0 + i * w, y0, x0 + (i + 1) * w - 4, y1, i % 2 ? c : mixc(c, '#000000', 0.12), 6); } if (glow > 0) g += `<circle cx="${(x0 + x1) / 2}" cy="${(y0 + y1) / 2 - 60}" r="420" fill="url(#halo)" opacity="${n(Math.min(1, glow))}" style="mix-blend-mode:screen"/>`; return g + BLK(x0 - 20, y0 - 30, x1 + 20, y0, '#8a5a3c', 8); };
const TREE = (x, y, s, c = '#1d3b2c') => BLK(x - 14 * s, y - 120 * s, x + 14 * s, y, '#3a2a20', 6) + BLK(x - 90 * s, y - 260 * s, x + 90 * s, y - 120 * s, c, 12) + BLK(x - 60 * s, y - 360 * s, x + 60 * s, y - 250 * s, c, 10) + BLK(x - 30 * s, y - 430 * s, x + 30 * s, y - 350 * s, c, 8);
const CUTS = [
  ['title', -1], ['notfire', s_('c02') - 0.05], ['lamp', s_('c03') - 0.05], ['dark', s_('c04') - 0.05], ['haircut', s_('c05') - 0.05], ['helmet', s_('c07') - 0.05],
  ['interview', s_('c09') - 0.05], ['hired', s_('c12') - 0.05], ['class', s_('c14') - 0.05], ['catvid', s_('c16') - 0.05],
  ['date', s_('c18') - 0.05], ['datedark', s_('c20') - 0.05], ['datelit', s_('c22') - 0.05], ['mayor', s_('c24') - 0.05], ['powercut', s_('c26') - 0.05], ['grandma', s_('c27') - 0.05],
  ['hide', s_('c30') - 0.05], ['vase', s_('c33') - 0.05], ['catlit', s_('c35') - 0.05], ['townbright', fr('c35', 0.72)], ['babies', s_('c36') - 0.05],
  ['woods', s_('c37') - 0.05], ['walk', s_('c38') - 0.05], ['scared', s_('c39') - 0.05], ['miss', s_('c40') - 0.05], ['sorry', s_('c41') - 0.05], ['hill', s_('c42') - 0.05], ['home', fr('c42', 0.55)],
  ['pretty', s_('c43') - 0.05], ['together', s_('c44') - 0.05], ['end', s_('c45') - 0.05],
];
const shotAt = (t) => { let c = CUTS[0]; for (const q of CUTS) if (t >= q[1]) c = q; return c; };
const SC = {
  title(t) { let g = STREET(t); const lu = LIT(t, fr('c01', 0.78));
    g += `<rect width="1080" height="1920" fill="#ff9a5a" opacity=".12"/>`;
    g += PERSON(540, GROUND + 70, 1.05, Object.assign({ mouth: lu > 0 ? 'grin' : 'smile', lit: lu, look: [0, -0.2] }, TOWN[1]), t) + DING(t, fr('c01', 0.78), 540, GROUND + 70 - 305 * 1.05);
    g += CAT(190, GROUND + 70, 0.55, t, MEH({ c: 'orange', look: [0.7, -0.4] })) + CAT(900, GROUND + 70, 0.55, t, { c: 'grey', look: [-0.7, -0.4] }); return g; },
  notfire(t) { let g = ROOM(t, '#f3dcc0', '#b98a5e'); const t0 = s_('c02');
    g += PERSON(560, GROUND + 70, 1.25, Object.assign({ mouth: 'smile', lit: 1, look: [-0.3, 0] }, TOWN[2]), t);
    const fx = 230, fy = 640, fk = pop(t, t0 + 0.05) * (1 - seg(t, t0 + 1.3, t0 + 1.6));
    if (fk > 0) g += `<g transform="translate(${fx},${fy}) scale(${n(fk)})">` + BLK(-50, -40, 50, 60, '#ff7a3d', 8) + BLK(-26, -100, 26, -40, '#ffb347', 8) + BLK(-10, -140, 14, -100, '#ffd166', 6) + `<path d="M -90 -150 L 90 90 M 90 -150 L -90 90" stroke="#e53935" stroke-width="22" stroke-linecap="round"/></g>`;
    if (t > fr('c02', 0.72)) g += LAMP(200, GROUND - 10, 1); g += CAT(900, GROUND + 70, 0.5, t, MEH({ c: 'black', look: [-0.6, -0.3] })); return g; },
  lamp(t) { let g = ROOM(t, '#f3dcc0', '#b98a5e'); g += LAMP(300, GROUND - 10, 1);
    g += PERSON(700, GROUND + 70, 1.1, Object.assign({ mouth: 'grin', lit: 1, look: [-0.5, 0] }, TOWN[2]), t);
    g += CAT(480, GROUND + 90, 0.55, t, { c: 'orange', look: [Math.sin(t * 3) > 0 ? 0.8 : -0.8, -0.4] }); return g; },
  dark(t) { let g = STREET(t); g += `<rect width="1080" height="1920" fill="#5a6aa0" opacity=".15"/>`;
    g += PERSON(540, GROUND + 70, 1.1, Object.assign({ mouth: 'worry', dull: 1, sweat: 1, look: [0, 0] }, TOWN[3]), t);
    g += PERSON(190, GROUND + 70, 0.85, Object.assign({ mouth: 'o', look: [0.8, -0.2] }, TOWN[0]), t) + PERSON(890, GROUND + 70, 0.85, Object.assign({ mouth: 'o', look: [-0.8, -0.2] }, TOWN[4]), t);
    g += CAT(370, GROUND + 140, 0.45, t, { c: 'grey', look: [0.6, -0.6] }) + CAT(710, GROUND + 140, 0.45, t, { c: 'calico', look: [-0.6, -0.6] }); return g; },
  haircut(t) { let g = ROOM(t, '#e6f2f0', '#c9b8a0');
    g += BLK(80, 420, 520, 900, '#bfe3f2', 10) + T(300, 520, 'BARBER', 60, '#2b2540', { flat: 1 });
    // the helmet haircut
    g += PERSON(330, GROUND + 70, 1.05, { shirt: '#3b82c4', hair: 'bald', hairC: '#f6c9a0', mouth: 'grin', look: [0.7, -0.2] }, t) + `<g transform="translate(330,${GROUND + 70}) scale(1.05)">` + BLK(-80, -420, 80, -330, '#3a2a1a', 16) + BLK(-86, -340, 86, -318, '#3a2a1a', 8) + `</g>`;
    const d = DIM(t, s_('c06') - 0.1);
    g += PERSON(760, GROUND + 70, 1.05, Object.assign({ mouth: d > 0.5 ? 'flat' : 'grin', dull: d, sweat: d > 0.5, look: [-0.7, -0.2] }, TOWN[4]), t);
    if (t < s_('c06')) g += BUB(720, 560, 'I love your|haircut.', t, s_('c05') + 0.1, 40, 60);
    g += DOTS(760, 600, t, s_('c06') + 0.3);
    g += CAT(560, GROUND + 100, 0.5, t, { c: 'orange', look: [0.8, -0.6] }); return g; },
  helmet(t) { let g = STREET(t); const ta = s_('c08') - 0.05, lu = LIT(t, ta, 1.25);
    g += STREETLAMP(80, GROUND - 20, 1);
    g += PERSON(360, GROUND + 70, 1.05, { shirt: '#3b82c4', hair: 'bald', hairC: '#f6c9a0', mouth: t > ta ? 'o' : 'grin', look: [0.7, -0.2] }, t) + `<g transform="translate(360,${GROUND + 70}) scale(1.05)">` + BLK(-80, -420, 80, -330, '#3a2a1a', 16) + BLK(-86, -340, 86, -318, '#3a2a1a', 8) + `</g>`;
    g += PERSON(760, GROUND + 70, 1.05, Object.assign({ mouth: 'flat', lit: lu, look: [-0.7, -0.2] }, TOWN[4]), t) + DING(t, ta, 760, GROUND + 70 - 320);
    if (t < ta) g += YB(720, 560, 'Fine. It looks|like a helmet.', t, s_('c07') + 0.1, 40, 58);
    if (t > ta) { const a = t * 5; g += `<g transform="translate(${n(760 + Math.cos(a) * 130)},${n(GROUND - 260 + Math.sin(a * 1.6) * 60)})"><ellipse cx="-9" cy="-4" rx="10" ry="6" fill="#efe9dc" stroke="${OUT}" stroke-width="2"/><ellipse cx="9" cy="-4" rx="10" ry="6" fill="#efe9dc" stroke="${OUT}" stroke-width="2"/><rect x="-4" y="-6" width="8" height="12" fill="#5a4a3a"/></g>`; }
    g += CAT(560, GROUND + 120, 0.5, t, { c: 'black', look: [0.8, -0.8] }); return g; },
  interview(t) { let g = ROOM(t, '#eef0f5', '#9aa3b8'); const d = DIM(t, s_('c11') - 0.1);
    g += BLK(300, 380, 780, 470, '#3b4a7a', 10) + T(540, 440, 'JOB INTERVIEW', 50, '#fff', { flat: 1 });
    g += PERSON(800, GROUND + 10, 1.0, { shirt: '#3b4a7a', tie: '#e94b5f', hair: 'bald', hairC: '#888', glasses: 1, mouth: 'flat', look: [-0.7, 0] }, t);
    g += BLK(620, 1060, 1060, 1110, '#8a5a3c', 14) + BLK(640, 1110, 1040, GROUND, '#9b6a45', 10);
    g += PERSON(320, GROUND + 70, 1.1, { shirt: '#ff6f91', hair: 'short', hairC: '#5a3a22', tie: '#3b82c4', mouth: d > 0.5 ? 'worry' : 'grin', dull: d, sweat: d > 0.5, look: [0.7, 0] }, t);
    if (t < s_('c10')) g += BUB(760, 560, 'Why do you want|this job?', t, fr('c09', 0.4), 40, 56);
    else if (t < s_('c11')) g += BUB(360, 560, 'I\'m passionate|about spreadsheets.', t, s_('c10') + 0.05, -40, 56);
    g += CAT(960, 1060, 0.45, t, MEH({ c: 'black', look: [-0.6, 0] })); return g; },
  hired(t) { let g = ROOM(t, '#eef0f5', '#9aa3b8'); const ta = fr('c12', 0.55), lu = LIT(t, ta, 1.3), room = es(t, s_('c13'), s_('c13') + 0.4);
    g += BLK(300, 380, 780, 470, '#3b4a7a', 10) + T(540, 440, 'JOB INTERVIEW', 50, '#fff', { flat: 1 });
    g += PERSON(800, GROUND + 10, 1.0, { shirt: '#3b4a7a', tie: '#e94b5f', hair: 'bald', hairC: '#888', glasses: 1, mouth: room > 0.5 ? 'grin' : 'o', look: [-0.7, 0], armR: room > 0.5 ? -110 + Math.sin(t * 10) * 10 : 0 }, t);
    g += BLK(620, 1060, 1060, 1110, '#8a5a3c', 14) + BLK(640, 1110, 1040, GROUND, '#9b6a45', 10);
    g += PERSON(320, GROUND + 70, 1.1, { shirt: '#ff6f91', hair: 'short', hairC: '#5a3a22', tie: '#3b82c4', mouth: lu > 0 ? 'grin' : 'flat', lit: lu, look: [0.7, 0] }, t) + DING(t, ta, 320, GROUND + 70 - 335);
    if (room > 0) g += `<rect width="1080" height="1920" fill="#fff3c4" opacity="${n(0.28 * room)}" style="mix-blend-mode:screen"/>`;
    if (t < ta) g += BUB(360, 560, '...I need money.', t, s_('c12') + 0.05, -40, 58);
    const hk = pop(t, fr('c13', 0.7), 0.2); if (hk > 0) g += `<g transform="translate(560,760) rotate(-10) scale(${n(hk)})"><rect x="-210" y="-70" width="420" height="140" rx="12" fill="none" stroke="#2e7d32" stroke-width="12"/>` + T(0, 34, 'HIRED', 110, '#2e7d32', { flat: 1 }) + `</g>`;
    g += CAT(960, 1060, 0.45, t, { c: 'black', look: [-0.6, 0] }); return g; },
  class(t) { let g = ROOM(t, '#fff1c9', '#d8a36f'); const d = DIM(t, s_('c15') - 0.1), gasp = t > s_('c15') + 0.4;
    g += BLK(110, 480, 970, 760, '#2f5d50', 10) + T(540, 640, 'TESTS: A+ A+ A+', 70, '#fff', { flat: 1 });
    g += PERSON(700, GROUND + 40, 1.0, { shirt: '#e94b5f', dress: 1, hair: 'bun', hairC: '#5a3a22', glasses: 1, mouth: d > 0.5 ? 'worry' : 'smile', dull: d, sweat: d > 0.5, look: [-0.6, 0] }, t);
    for (const [x, c] of [[150, 0], [330, 3], [510, 5]]) g += `<rect x="${x - 90}" y="1240" width="180" height="30" fill="#b77b4e" stroke="${OUT}" stroke-width="3"/>` + PERSON(x, GROUND + 250, 0.7, Object.assign({}, TOWN[c], { mouth: gasp ? 'o' : 'smile', look: [0.7, -0.5] }), t);
    if (t < s_('c15')) g += BUB(640, 560, 'I marked all your|tests very carefully.', t, fr('c14', 0.35), 60, 52);
    g += CAT(880, 1246, 0.42, t, { c: 'black', look: [-0.6, -0.6] }); return g; },
  catvid(t) { let g = ROOM(t, '#fff1c9', '#d8a36f'); const ta = fr('c16', 0.6), lu = LIT(t, ta, 1.1), clap = t > s_('c17') + 0.3;
    g += BLK(110, 480, 970, 760, '#2f5d50', 10);
    g += BLK(560, 980, 840, 1150, '#3a3f4a', 8) + `<rect x="576" y="996" width="248" height="138" fill="#bfe8ff"/>` + `<g transform="translate(700,1130)">` + CAT(0, 0, 0.42, t, { c: 'orange', look: [0, 0] }) + `</g>`;
    g += PERSON(420, GROUND + 40, 1.0, { shirt: '#e94b5f', dress: 1, hair: 'bun', hairC: '#5a3a22', glasses: 1, mouth: lu > 0 ? 'grin' : 'flat', lit: lu, look: [0.6, 0] }, t) + DING(t, ta, 420, GROUND + 40 - 320);
    for (const [x, c, i] of [[150, 0, 0], [800, 3, 1], [960, 5, 2]]) g += PERSON(x, GROUND + 250, 0.7, Object.assign({}, TOWN[c], { mouth: clap ? 'grin' : 'o', armR: clap ? -60 + Math.sin(t * 18 + i) * 25 : 0, armL: clap ? 60 - Math.sin(t * 18 + i) * 25 : 0, look: [i ? -0.7 : 0.7, -0.5] }), t);
    if (t < ta + 0.3) g += BUB(420, 560, 'Okay. I watched|cat videos.', t, s_('c16') + 0.05, 0, 58);
    return g; },
  date(t) { let g = ROOM(t, '#ffd6dc', '#8a5a3c'); const d = DIM(t, fr('c19', 0.9));
    g += BLK(200, 460, 880, 760, '#f7e6c8', 10) + T(540, 640, 'RESTAURANT', 64, '#8a5a3c', { flat: 1 }) + T(540, 720, 'NO CANDLES', 40, '#c0392b', { flat: 1 });
    g += PERSON(300, GROUND + 70, 1.0, { shirt: '#3b82c4', hair: 'spiky', hairC: '#3a2a1a', mouth: 'grin', dull: d, look: [0.7, 0] }, t) + PERSON(780, GROUND + 70, 1.0, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#7a4a2a', mouth: 'grin', dull: d, look: [-0.7, 0] }, t);
    g += TABLE(380, 700, 1110, '#fff');
    if (t > s_('c19')) g += BUB(540, 560, 'I\'m having a|great time.', t, s_('c19') + 0.05, 0, 58);
    g += CAT(960, GROUND + 70, 0.45, t, MEH({ c: 'grey', look: [-0.6, 0] })); return g; },
  datedark(t) { let g = ROOM(t, '#ffd6dc', '#8a5a3c'); const dk = es(t, s_('c20') + 0.2, s_('c20') + 0.9), cd = es(t, s_('c21') + 0.4, e_('c21')), cx = lerp(1150, 540, cd);
    g += PERSON(300, GROUND + 70, 1.0, { shirt: '#3b82c4', hair: 'spiky', hairC: '#3a2a1a', mouth: 'flat', dull: 1, look: [0.7, 0] }, t) + PERSON(780, GROUND + 70, 1.0, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#7a4a2a', mouth: 'flat', dull: 1, look: [-0.7, 0] }, t);
    g += TABLE(380, 700, 1110, '#fff');
    if (t > s_('c21')) { g += PERSON(cx + 160, GROUND + 70, 1.0, { shirt: '#ffffff', tie: '#2b2540', pants: '#2b2540', hair: 'short', hairC: '#2b2b2b', mouth: 'flat', dull: 1, look: [-0.7, 0], armL: -70 }, t);
      const ccx = cd < 1 ? cx + 60 : 540; g += BLK(ccx - 10, 1030, ccx + 10, 1100, '#f6efe0', 4) + `<ellipse cx="${ccx}" cy="1018" rx="9" ry="16" fill="#ffd27a"/>`; }
    g += NIGHT(0.82 * dk, t > s_('c21') ? [[cd < 1 ? cx + 60 : 540, 1015, 260, 1]] : []);
    return g; },
  datelit(t) { let g = ROOM(t, '#ffd6dc', '#8a5a3c'); const l1 = LIT(t, fr('c22', 0.45)), l2 = LIT(t, fr('c22', 0.85)), menus = es(t, s_('c23') + 0.3, s_('c23') + 0.8);
    const A = HEAD(300, GROUND + 70, 1.0), B = HEAD(780, GROUND + 70, 1.0);
    g += PERSON(300, GROUND + 70, 1.0, { shirt: '#3b82c4', hair: 'spiky', hairC: '#3a2a1a', mouth: l1 > 0 ? 'grin' : 'worry', lit: l1, dull: l1 > 0 ? 0 : 1, look: [0.7, 0], armR: -60 * menus }, t) + PERSON(780, GROUND + 70, 1.0, { shirt: '#c9b8ff', dress: 1, hair: 'long', hairC: '#7a4a2a', mouth: l2 > 0 ? 'grin' : 'flat', lit: l2, dull: l2 > 0 ? 0 : 1, look: [-0.7, 0], armL: 60 * menus }, t);
    g += TABLE(380, 700, 1110, '#fff') + BLK(530, 1030, 550, 1100, '#f6efe0', 4) + `<ellipse cx="540" cy="1018" rx="9" ry="16" fill="#ffd27a"/>`;
    if (menus > 0) for (const [x, r] of [[420, -12], [660, 12]]) g += `<g transform="translate(${x},${n(lerp(1100, 980, menus))}) rotate(${r})">` + BLK(-60, -80, 60, 80, '#7a2f3b', 6) + `<rect x="-46" y="-64" width="92" height="128" fill="#fff8e7"/>` + [0, 1, 2, 3].map((k) => `<rect x="-34" y="${-48 + k * 28}" width="${50 + (k % 2) * 18}" height="8" fill="#b9a888"/>`).join('') + `</g>`;
    g += NIGHT(0.82, [[540, 1015, 260, 1], [A[0], A[1], 420, l1], [B[0], B[1], 420, l2]]);
    if (t < s_('c23')) g += BUB(t < fr('c22', 0.6) ? 300 : 780, 560, t < fr('c22', 0.6) ? 'Honestly?|I\'m nervous.' : 'And I really|like you.', t, t < fr('c22', 0.6) ? s_('c22') + 0.05 : fr('c22', 0.6), t < fr('c22', 0.6) ? -40 : 40, 56);
    const hk = pop(t, fr('c22', 0.95)); if (hk > 0) g += `<g transform="translate(540,840) scale(${n(hk * 1.5)})">` + BLK(-34, -20, 0, 14, '#ff5f8f', 6) + BLK(0, -20, 34, 14, '#ff5f8f', 6) + BLK(-20, 14, 20, 40, '#ff5f8f', 6) + `</g>`;
    return g; },
  mayor(t) { let g = NSKY(t); g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#2c3a2c"/>`; const crowd = t > fr('c25', 0.35), lc = crowd ? LIT(t, fr('c25', 0.35)) : 0;
    g += PERSON(540, GROUND - 60, 1.0, { shirt: '#3b4a7a', tie: '#e94b5f', sash: 1, hair: 'bald', hairC: '#888', tophat: 1, mouth: 'grin', dull: 1, look: [0, 0] }, t);
    g += BLK(400, GROUND - 260, 680, GROUND - 60, '#8a5a3c', 12) + T(540, GROUND - 150, 'MAYOR', 52, '#ffd166', { flat: 1 });
    const C = [[140, 0], [300, 1], [780, 3], [940, 5]];
    for (const [x, c] of C) g += PERSON(x, GROUND + 260, 0.75, Object.assign({}, TOWN[c], { mouth: crowd ? 'o' : 'flat', lit: lc, look: [x < 540 ? 0.7 : -0.7, -0.6] }), t);
    g += CAT(540, GROUND + 300, 0.5, t, { c: 'white', look: [0, -1] });
    const dk = 0.6 + 0.3 * es(t, s_('c25'), s_('c25') + 0.5);
    g += NIGHT(dk, C.map(([x]) => [x, GROUND + 260 - 305 * 0.75, 330, lc]));
    if (t < s_('c25')) g += BUB(540, 600, 'I never took|the money.', t, fr('c24', 0.6), 0, 58);
    else if (crowd) g += BUB(540, 600, 'We can\'t see|you, mayor.', t, fr('c25', 0.35), 280, 58);
    return g; },
  powercut(t) { let g = STREET(t, { noWinCats: 1 }); const dk = es(t, s_('c26') + 0.3, fr('c26', 0.85));
    g += PERSON(540, GROUND + 70, 0.9, Object.assign({ mouth: 'o', look: [0, -0.6] }, TOWN[0]), t);
    g += NIGHT(0.93 * dk, []); for (let i = 0; i < 5; i++) { const tt = s_('c26') + 0.4 + i * 0.25; if (t > tt) g += ''; }
    if (t > fr('c26', 0.85)) g += CAT(540, 1500, 0.6, t, { c: 'black', look: [0, 0] }); return g; },
  grandma(t) { let g = ROOM(t, '#f3dcc0', '#b98a5e'); const ta = s_('c29') - 0.15, lu = LIT(t, ta, 1.5);
    g += BLK(560, 1000, 980, 1120, '#8a5a3c', 10) + BLK(580, 920, 960, 1000, '#c0392b', 10); // sofa
    g += PERSON(770, GROUND + 70, 1.05, { shirt: '#b39ddb', apron: 1, hair: 'bun', hairC: '#dcdcdc', glasses: 1, mouth: lu > 0 ? 'grin' : 'flat', lit: lu, dull: lu > 0 ? 0 : 0.6, look: [-0.6, 0] }, t);
    if (lu > 0) g += [0, 1, 2].map((i) => `<rect x="${750 + i * 14}" y="${GROUND + 70 - 1.05 * 262}" width="7" height="7" fill="#7a4a2a"/>`).join('');
    g += PERSON(300, GROUND + 70, 0.85, Object.assign({}, TOWN[1], { mouth: lu > 0 ? 'o' : 'worry', look: [0.8, -0.4] }), t) + DING(t, ta, 770, GROUND + 70 - 320);
    g += CAT(520, GROUND + 90, 0.5, t, { c: 'orange', look: [0.8, -0.6] });
    const G0 = HEAD(770, GROUND + 70, 1.05);
    g += NIGHT(0.9, [[G0[0], G0[1], 1100, lu]]);
    if (t < s_('c28')) g += BUB(330, 560, 'Grandma, quick, say|something true!', t, s_('c27') + 0.05, -20, 52);
    else if (t < ta + 0.4) g += BUB(740, 560, 'I ate the|last cake.', t, s_('c28') + 0.05, 30, 60);
    return g; },
  hide(t) { let g = ROOM(t, '#e3ecf7', '#b9a888'); const gl = LIT(t, fr('c32', 0.35));
    g += BLK(560, 360, 960, 1060, '#bfe3f2', 8) + CURTAIN(540, 980, 360, GROUND - 40, gl);
    g += BLK(700, GROUND - 60, 740, GROUND - 40, '#3b3350', 0) + BLK(780, GROUND - 60, 820, GROUND - 40, '#3b3350', 0); // feet
    g += PERSON(260, GROUND + 70, 0.95, Object.assign({}, TOWN[3], { mouth: 'smile', look: [0.8, 0], brow: 1 }), t);
    if (t < s_('c31')) g += BUB(760, 560, 'I\'m not behind|the curtain.', t, fr('c30', 0.55), 0, 56);
    if (t > s_('c31') && t < s_('c32')) g += DOTS(760, 600, t, s_('c31') + 0.2);
    if (t > s_('c32') && t < fr('c32', 0.4)) g += BUB(760, 560, '...Okay, I am.', t, s_('c32') + 0.05, 0, 58);
    g += CAT(420, GROUND + 100, 0.5, t, { c: 'calico', look: [0.8, -0.5] }); return g; },
  vase(t) { let g = ROOM(t, '#f2e6ff', '#c7a07a'); const d = DIM(t, fr('c33', 0.7));
    g += BLK(560, 820, 1000, 860, '#9b6a45', 8);
    for (const [x, y, r] of [[420, GROUND + 10, 20], [470, GROUND + 30, -30], [520, GROUND + 5, 50]]) g += `<g transform="translate(${x},${y}) rotate(${r})">` + BLK(-26, -20, 26, 20, '#5fb3d9', 6) + `</g>`;
    g += `<g transform="translate(760,0)">` + CAT(0, 820, 1.05, t, { c: 'grey', look: [-0.6, 0.6], dull: d }) + `</g>`;
    if (t < s_('c34')) g += `<g opacity="${n(es(t, fr('c33', 0.35), fr('c33', 0.45)))}">` + BUB(600, 420, 'I did not|push the vase.', t, fr('c33', 0.4), 140, 56) + `<circle cx="790" cy="560" r="14" fill="#fff" stroke="${OUT}" stroke-width="3"/><circle cx="770" cy="520" r="9" fill="#fff" stroke="${OUT}" stroke-width="3"/></g>`;
    g += DOTS(760, 560, t, s_('c34') + 0.2); return g; },
  catlit(t) { let g = ROOM(t, '#f2e6ff', '#c7a07a'); const ta = fr('c35', 0.45), lu = LIT(t, ta, 1.6);
    g += BLK(560, 820, 1000, 860, '#9b6a45', 8);
    for (const [x, y, r] of [[420, GROUND + 10, 20], [470, GROUND + 30, -30], [520, GROUND + 5, 50]]) g += `<g transform="translate(${x},${y}) rotate(${r})">` + BLK(-26, -20, 26, 20, '#5fb3d9', 6) + `</g>`;
    g += `<g transform="translate(760,0)">` + CAT(0, 820, 1.05, t, { c: 'grey', look: [0, 0], lit: lu }) + `</g>` + DING(t, ta, 760, 650);
    if (t < ta + 0.2) g += BUB(600, 420, 'I did. And I would|do it again.', t, s_('c35') + 0.05, 140, 54);
    return g; },
  townbright(t) { let g = NSKY(t); const H = [[30, 200, 560], [250, 230, 640], [500, 200, 520], [720, 180, 600]];
    for (const [x, w, h] of H) g += BLK(x, GROUND - 40 - h, x + w, GROUND - 40, '#2a3050', 14);
    for (const [x, w, h] of H) for (let k = 0; k < 4; k++) g += `<rect x="${x + 30 + (k % 2) * (w - 100)}" y="${GROUND - 40 - h + 60 + Math.floor(k / 2) * 160}" width="50" height="60" fill="#1b2140" stroke="${OUT}" stroke-width="3"/>`;
    g += `<rect x="320" y="${GROUND - 40 - 640 + 220}" width="50" height="60" fill="#fff4c8"/>` + `<circle cx="345" cy="${GROUND - 40 - 640 + 250}" r="${n(300 + 20 * Math.sin(t * 3))}" fill="url(#halo)" style="mix-blend-mode:screen"/>`;
    g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#1c2430"/>`; return g; },
  babies(t) { let g = ROOM(t, '#fff1f8', '#c7a07a');
    g += PERSON(540, 1200, 0.85, { shirt: '#ffffff', pants: '#ffffff', sleeve: '#f6c9a0', hair: 'bald', hairC: '#f6c9a0', mouth: 'grin', lit: 1 + 0.08 * Math.sin(t * 4), look: [Math.sin(t), -0.3] }, t);
    g += BLK(260, 1200, 820, 1240, '#ffd166', 12); for (let x = 280; x <= 800; x += 74) g += BLK(x, 1080, x + 14, 1200, '#ffd166', 4); g += BLK(260, 1060, 820, 1084, '#ffd166', 8);
    g += CAT(150, GROUND + 70, 0.55, t, MEH({ c: 'calico', look: [0.8, 0] })) + CAT(930, GROUND + 70, 0.5, t, { c: 'orange', look: [-0.8, -0.5] }); return g; },
  woods(t) { let g = NSKY(t); g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#16231c"/>`;
    for (const [x, s] of [[80, 1.3], [300, 1.0], [520, 1.4], [760, 1.1], [980, 1.3], [180, 0.8], [880, 0.8]]) g += TREE(x, GROUND - 20 + (s < 1 ? -40 : 0), s);
    g += PERSON(540, GROUND + 80, 0.55, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a', mouth: 'worry', look: [Math.sin(t * 1.5), -0.2], sweat: 1 }, t);
    g += NIGHT(0.55, [[540, GROUND - 80, 200, 0.6]]); return g; },
  walk(t) { let g = NSKY(t); g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#22301f"/>`; const lt = LIT(t, fr('c38', 0.7), 0.7);
    for (const [x, s] of [[40, 1.2], [1040, 1.2]]) g += TREE(x, GROUND - 20, s);
    const P = [[180, 0], [360, 2], [540, 4], [720, 1], [900, 5]];
    for (const [x, c] of P) { const w = Math.sin(t * 6 + x) * 6; g += PERSON(x, GROUND + 60 + w, 0.75, Object.assign({}, TOWN[c], { mouth: 'flat', lit: lt, dull: lt > 0 ? 0 : 0.8, look: [0, -0.2] }), t); }
    g += CAT(270, GROUND + 140, 0.4, t, { c: 'orange', look: [0, -0.4] });
    g += NIGHT(0.88, P.map(([x]) => [x, GROUND + 60 - 305 * 0.75, 260, lt])); return g; },
  scared(t) { return CLOSE(t, 'c39', TOWN[2], 'I\'m scared.', 'grey'); },
  miss(t) { return CLOSE(t, 'c40', { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22' }, 'I miss him.', 'calico'); },
  sorry(t) { return CLOSE(t, 'c41', TOWN[3], 'I was mean to him|yesterday, and|I\'m sorry.', 'black', 0.85, 48); },
  hill(t) { let g = NSKY(t); const n0 = 100;
    g += `<path d="M -50 ${GROUND - 260} Q 540 ${GROUND - 520} 1130 ${GROUND - 260} L 1130 1920 L -50 1920 Z" fill="#1d2a1f" stroke="${OUT}" stroke-width="4"/>`;
    const L = []; const R = (i) => ((i * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < n0; i++) { const x = 60 + R(i) * 960, y = GROUND - 360 + Math.abs(x - 540) * 0.32 + R(i + 7) * 120, on = es(t, s_('c42') + R(i + 3) * 1.4, s_('c42') + R(i + 3) * 1.4 + 0.3); L.push([x, y, 70, on]); g += `<rect x="${n(x - 9)}" y="${n(y - 9)}" width="18" height="18" fill="${on > 0.5 ? '#fff4c8' : '#3a3550'}" stroke="${OUT}" stroke-width="2"/>`; }
    for (const [x, s] of [[120, 0.8], [960, 0.9]]) g += TREE(x, 1700, s);
    g += PERSON(540, 1720, 0.45, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a', mouth: 'o', look: [0, -1] }, t);
    g += NIGHT(0.6, L.map(([x, y, r, k]) => [x, y, r, k])); return g; },
  home(t) { let g = NSKY(t); const u = seg(t, fr('c42', 0.55), e_('c42') + 0.6);
    g += `<path d="M -50 ${GROUND - 160} Q 540 ${GROUND - 300} 1130 ${GROUND - 160} L 1130 1920 L -50 1920 Z" fill="#1d2a1f"/>`;
    const P = [[200, 0], [380, 2], [700, 4], [880, 1]]; const lights = [];
    for (const [x, c] of P) { g += PERSON(x, GROUND - 40, 0.75, Object.assign({}, TOWN[c], { mouth: 'grin', lit: 1, look: [0, 0] }), t); lights.push([x, GROUND - 40 - 305 * 0.75, 300, 1]); }
    const bx = 540, by = lerp(1760, GROUND + 60, u), bs = lerp(0.45, 0.7, u);
    g += PERSON(bx, by, bs, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a', mouth: u > 0.6 ? 'grin' : 'o', look: [0, -0.6] }, t);
    g += NIGHT(0.85, lights); return g; },
  pretty(t) { let g = STREET(t); const ta = s_('c43');
    g += PERSON(330, GROUND + 70, 1.0, { shirt: '#3b82c4', hair: 'bald', hairC: '#f6c9a0', mouth: 'grin', look: [0.6, -0.2] }, t) + `<g transform="translate(330,${GROUND + 70})">` + BLK(-80, -420, 80, -330, '#3a2a1a', 16) + BLK(-86, -340, 86, -318, '#3a2a1a', 8) + `</g>`;
    g += PERSON(760, GROUND + 70, 1.0, { shirt: '#b39ddb', apron: 1, hair: 'bun', hairC: '#dcdcdc', glasses: 1, mouth: 'grin', lit: LIT(t, ta + 0.3), look: [-0.6, 0] }, t) + [0, 1, 2].map((i) => `<rect x="${740 + i * 14}" y="${GROUND + 70 - 262}" width="7" height="7" fill="#7a4a2a"/>`).join('');
    g += CAT(550, GROUND + 100, 0.5, t, { c: 'grey', look: [0, -0.5], lit: LIT(t, ta + 0.6, 0.9) }); return g; },
  together(t) { let g = NSKY(t); g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#1d2a1f"/>`;
    const M = HEAD(560, GROUND + 70, 1.1), B = HEAD(420, GROUND + 70, 0.7);
    g += PERSON(560, GROUND + 70, 1.1, { shirt: '#e94b5f', apron: 1, hair: 'bun', hairC: '#5a3a22', mouth: 'grin', lit: 1, look: [-0.7, 0.4], armL: 40 }, t);
    g += PERSON(420, GROUND + 70, 0.7, { shirt: '#ffd166', hair: 'spiky', hairC: '#3a2a1a', mouth: 'grin', lit: LIT(t, s_('c44') + 0.6), look: [0.7, -0.6] }, t);
    for (const [x, c] of [[140, 0], [900, 5]]) g += PERSON(x, GROUND + 40, 0.7, Object.assign({}, TOWN[c], { mouth: 'grin', lit: 0.8, look: [x < 540 ? 0.7 : -0.7, 0] }), t);
    g += CAT(760, GROUND + 100, 0.5, t, { c: 'orange', look: [-0.6, -0.6], lit: 0.7 });
    g += NIGHT(0.85, [[M[0], M[1], 520, 1], [B[0], B[1], 360, 1], [140, GROUND + 40 - 214, 300, 0.8], [900, GROUND + 40 - 214, 300, 0.8], [760, GROUND + 30, 260, 0.7]]); return g; },
  end(t) { let g = STREET(t); g += `<rect width="1080" height="1920" fill="#fff8e7" opacity=".4"/>`;
    g += PERSON(540, GROUND + 40, 0.9, Object.assign({ mouth: 'grin', lit: 0.6 + 0.4 * (Math.sin(t * 2.5) > 0 ? 1 : 0) }, TOWN[1]), t);
    g += CAT(230, GROUND + 40, 0.65, t, MEH({ c: 'orange' })) + CAT(850, GROUND + 40, 0.65, t, { c: 'grey' }); return g; },
};
// close-up: a person in the dark woods says one true thing and lights up
function CLOSE(t, id, o, txt, cat, k = 1, bs = 60) {
  let g = NSKY(t); g += `<rect x="0" y="${GROUND - 40}" width="1080" height="1920" fill="#22301f"/>` + TREE(120, GROUND - 20, 1.2) + TREE(980, GROUND - 20, 1.1);
  const ta = fr(id, 0.5), lu = LIT(t, ta, k);
  g += PERSON(540, GROUND + 70, 1.3, Object.assign({}, o, { mouth: lu > 0 ? 'smile' : 'worry', lit: lu, dull: lu > 0 ? 0 : 0.8, look: [0, -0.1] }), t) + DING(t, ta, 540, GROUND + 70 - 305 * 1.3);
  g += CAT(860, GROUND + 90, 0.5, t, { c: cat, look: [-0.7, -0.5], lit: lu * 0.5 });
  const H0 = HEAD(540, GROUND + 70, 1.3);
  g += NIGHT(0.88, [[H0[0], H0[1], 560, lu], [860, GROUND - 20, 200, lu * 0.5]]);
  g += BUB(540, 560, txt, t, s_(id) + 0.05, 0, bs);
  return g;
}
const OV = {
  title(t) { const k = 1 + Math.sin(t * 3) * 0.012;
    return `<g transform="translate(540,340) scale(${n(k)})"><rect x="-505" y="-255" width="1010" height="470" rx="28" fill="#fff8e7" stroke="${OUT}" stroke-width="5"/>`
      + T(0, -170, 'IN THIS TOWN,', 76, '#2b2540', { flat: 1 }) + T(0, -80, 'WHEN YOU TELL', 76, '#2b2540', { flat: 1 }) + T(0, 10, 'THE TRUTH,', 76, '#2b2540', { flat: 1 }) + T(0, 140, 'YOUR HEAD LIGHTS UP', 82, '#ffb703', { sw: 8 }) + `</g>`; },
  end(t) { const k = pop(t, s_('c45') - 0.05);
    return `<g transform="translate(540,470) scale(${n(k)})"><rect x="-420" y="-110" width="840" height="200" rx="28" fill="#fff" stroke="${OUT}" stroke-width="5"/>` + T(0, 30, 'FOLLOW FOR MORE', 92, '#ff5f8f', { sw: 8 }) + `</g>`; },
};
const CAM = { title: [1.15, 540, 1060], notfire: [1.35, 520, 1000], lamp: [1.3, 520, 1000], dark: [1.2, 540, 1040], haircut: [1.25, 540, 1000], helmet: [1.2, 520, 1000], interview: [1.25, 540, 1000], hired: [1.25, 540, 1000],
  class: [1.2, 540, 1000], catvid: [1.2, 540, 1000], date: [1.25, 540, 1000], datedark: [1.3, 540, 1020], datelit: [1.3, 540, 1020], mayor: [1.15, 540, 1000], powercut: [1.15, 540, 1060], grandma: [1.25, 560, 1000],
  hide: [1.2, 540, 1000], vase: [1.3, 640, 900], catlit: [1.3, 640, 900], townbright: [1.05, 540, 1000], babies: [1.35, 540, 1000], woods: [1.1, 540, 1060], walk: [1.15, 540, 1040], scared: [1.3, 540, 980], miss: [1.3, 540, 980], sorry: [1.3, 540, 980],
  hill: [1.05, 540, 1100], home: [1.15, 540, 1060], pretty: [1.25, 540, 1000], together: [1.3, 520, 1000], end: [1.15, 540, 1080] };
function renderAt(t) {
  NID = 0;
  const [name, t0] = shotAt(t);
  const u = t - t0, z = 1 + Math.min(u, 4) * 0.012;
  let [cz, cx, cy] = CAM[name] || [1, 540, 960];
  const FOC = { helmet: [760, s_('c08') - 0.1], hired: [320, fr('c12', 0.5)], catvid: [420, fr('c16', 0.55)], catlit: [760, fr('c35', 0.4)], grandma: [700, s_('c29') - 0.2], scared: [540, fr('c39', 0.45)], miss: [540, fr('c40', 0.45)], sorry: [540, fr('c41', 0.45)], haircut: [700, s_('c06') - 0.1], interview: [380, s_('c11') - 0.1] }[name];
  if (FOC) { const k = es(t, FOC[1] + 0.05, FOC[1] + 0.55); cz *= 1 + 0.25 * k; cx = lerp(cx, Math.max(400, Math.min(700, FOC[0])), k); cy = lerp(cy, 960, k); }
  if (name === 'hill') { const k = es(t, s_('c42'), fr('c42', 0.5)); cz = lerp(1.0, 1.15, k); cy = lerp(1000, 1200, k); }
  { const hw = 540 / (z * cz); VIS = [cx - hw, Math.min(cx + hw, cx + (920 - 540) / (z * cz))]; }
  const defs = `<defs><radialGradient id="halo"><stop offset="0" stop-color="#fffdf2" stop-opacity="1"/><stop offset=".28" stop-color="#ffeeb0" stop-opacity=".85"/><stop offset=".6" stop-color="#ffd98a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient><radialGradient id="pool"><stop offset="0" stop-color="#fff1c0" stop-opacity=".8"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient><radialGradient id="bulb" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".6" stop-color="#fff2c0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe08a" stop-opacity=".2"/></radialGradient></defs>`;
  let g = defs + `<g transform="translate(540,960) scale(${(z * cz).toFixed(4)}) translate(${-cx},${-cy})">` + SC[name](t) + `</g>`;
  if (OV[name]) g += OV[name](t);
  const f = 1 - seg(u, 0, 0.1);
  if (f > 0 && t0 > 0) g += `<rect width="1080" height="1920" fill="#fff" opacity="${n(f * 0.35)}"/>`;
  g += CAPTION(t);
  document.getElementById('s').innerHTML = g;
}
window.renderAt = renderAt;
window.DATA = { fps: D.fps, total: D.total };
window.ready = document.fonts.ready;
