const HEAD = '#2d2a55', OUT = '#1b1936', SUN = '#ffd166', CREAM = '#f3efe6', SCARF = '#e0a83a', HOOD = '#f5c518', HOODK = '#c99a0a';
function BO(q) {
  const o = Object.assign({ x: 0, y: 0, s: 1, face: 0, aL: 8, aR: 8, mouth: 0, smile: 0, open: 1, look: [0, 0], brow: 0, tilt: 0, head: 0, bob: 0, sqy: 1, walk: null, back: 0, tight: 0, sit: 0, wet: 0, legs: 1, hd: 0, kid: 0, prop: '', propA: 1, cry: 0, swell: 0, tt: 0, glowF: 0, propL: '' }, q);
  let hand = [0, 0], handL = [0, 0];
  const f = o.face, fx = f * 36, m = cl(o.mouth), op = cl(o.open, 0.05, 1.15);
  const lp = o.walk == null ? 0 : Math.sin(o.walk) * 24;
  const leg = (x, a) => `<g transform="translate(${x},-95) rotate(${n(a)})"><rect x="-16" y="0" width="32" height="88" rx="15" fill="#3a3768" stroke="${OUT}" stroke-width="5"/><ellipse cx="${n(f * 9)}" cy="90" rx="28" ry="14" fill="${SUN}" stroke="${OUT}" stroke-width="5"/></g>`;
  const arm = (side, a) => { const r = a * PI / 180, sx = side * 64, sy = -228, ex = sx + side * Math.sin(r) * 118, ey = sy + Math.cos(r) * 118; if (side > 0) hand = [ex, ey]; else handL = [ex, ey];
    return `<line x1="${sx}" y1="${sy}" x2="${n(ex)}" y2="${n(ey)}" stroke="${OUT}" stroke-width="46" stroke-linecap="round"/><line x1="${sx}" y1="${sy}" x2="${n(ex)}" y2="${n(ey)}" stroke="${CREAM}" stroke-width="36" stroke-linecap="round"/><circle cx="${n(ex)}" cy="${n(ey)}" r="25" fill="${HEAD}" stroke="${OUT}" stroke-width="5"/>`; };
  let eyes = '';
  for (const i of [-1, 1]) {
    const ex = fx + i * 40, far = i * f < 0, rx = 26 * (far ? 1 - 0.22 * Math.abs(f) : 1), ry = Math.max(3, 31 * op), pr = Math.min(13, ry - 2);
    eyes += `<ellipse cx="${n(ex)}" cy="-12" rx="${n(rx)}" ry="${n(ry)}" fill="#fff"/>`;
    if (op > 0.25) eyes += `<circle cx="${n(ex + o.look[0] * 9 + f * 3)}" cy="${n(-12 + o.look[1] * 8)}" r="${n(pr)}" fill="#17152e"/><circle cx="${n(ex + o.look[0] * 9 + f * 3 - 4)}" cy="${n(-17 + o.look[1] * 8)}" r="4.5" fill="#fff"/>`;
    eyes += `<line x1="${n(ex - 19)}" y1="0" x2="${n(ex + 19)}" y2="0" transform="translate(0,${n(-56 - o.brow * 7)}) rotate(${n(i * o.brow * 15)} ${n(ex)} 0)" stroke="#c4bff0" stroke-width="7" stroke-linecap="round"/>`;
    eyes += `<ellipse cx="${n(ex + i * 16)}" cy="22" rx="15" ry="9" fill="#ff8fab" opacity=".45"/>`;
  }
  const mouth = m > 0.1 ? `<ellipse cx="${n(fx)}" cy="46" rx="${n(13 + 9 * m)}" ry="${n(3 + 19 * m)}" fill="#5a1030" stroke="#fff" stroke-width="3"/>`
    : `<path d="M ${n(fx - 21)} 42 Q ${n(fx)} ${n(42 + o.smile * 22)} ${n(fx + 21)} 42" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;
  const ir = 106 - o.tight * 16; // hood opening, pulled tighter
  const sf = f;
  let body = '';
  // backpack behind the body
  if (!o.kid) body += `<rect x="${n(-sf * 30 - 70)}" y="-250" width="140" height="150" rx="34" fill="#6b4a2f" stroke="${OUT}" stroke-width="5"/><rect x="${n(-sf * 30 - 50)}" y="-170" width="100" height="50" rx="14" fill="#7d5838" stroke="${OUT}" stroke-width="4"/>`;
  if (o.legs && !o.sit) body += leg(-30, lp) + leg(30, -lp);
  body += `<rect x="-74" y="-262" width="148" height="184" rx="62" fill="${CREAM}" stroke="${OUT}" stroke-width="5"/>`;
  body += `<path d="M -50 -240 Q -60 -170 -44 -110" stroke="#fff" stroke-width="8" fill="none" opacity="${n(0.35 + o.wet * 0.4)}" stroke-linecap="round"/>`;
  if (!o.back && !o.kid) body += `<path d="M -52 -250 L -40 -120 M 52 -250 L 40 -120" stroke="#5a3d26" stroke-width="12" stroke-linecap="round"/>`;
  if (o.sit) body += `<ellipse cx="-36" cy="-96" rx="44" ry="34" fill="#3a3768" stroke="${OUT}" stroke-width="5"/><ellipse cx="36" cy="-96" rx="44" ry="34" fill="#3a3768" stroke="${OUT}" stroke-width="5"/><ellipse cx="-40" cy="-46" rx="30" ry="15" fill="${SUN}" stroke="${OUT}" stroke-width="5"/><ellipse cx="40" cy="-46" rx="30" ry="15" fill="${SUN}" stroke="${OUT}" stroke-width="5"/>`;
  body += arm(-1, o.aL) + arm(1, o.aR);
  if (o.prop === 'torch') body += `<g transform="translate(${n(hand[0])},${n(hand[1])}) rotate(-70)"><rect x="-14" y="-10" width="28" height="70" rx="8" fill="#5a5f6a" stroke="${OUT}" stroke-width="5"/><rect x="-20" y="-28" width="40" height="22" rx="5" fill="#7a808c" stroke="${OUT}" stroke-width="5"/><ellipse cx="0" cy="-28" rx="16" ry="6" fill="${o.propA > 0.5 ? '#fff6c0' : '#555'}"/></g>`;
  if (o.prop === 'lantern') body += `<g transform="translate(${n(hand[0])},${n(hand[1] + 10)})"><path d="M -18 -4 Q 0 -30 18 -4" stroke="${OUT}" stroke-width="5" fill="none"/><rect x="-22" y="-4" width="44" height="10" rx="3" fill="#4a3a2a" stroke="${OUT}" stroke-width="4"/><rect x="-18" y="6" width="36" height="46" rx="6" fill="#ffd27a" stroke="${OUT}" stroke-width="4"/><ellipse cx="0" cy="30" rx="7" ry="11" fill="#fff6d0"/><rect x="-22" y="50" width="44" height="10" rx="3" fill="#4a3a2a" stroke="${OUT}" stroke-width="4"/></g>`;
  if (o.prop === 'match') body += `<g transform="translate(${n(hand[0])},${n(hand[1])}) rotate(-15)"><rect x="-3" y="-60" width="6" height="62" fill="#e9d8b0" stroke="${OUT}" stroke-width="2"/><circle cx="0" cy="-62" r="6" fill="#a33"/>${o.propA > 0 ? `<path d="M 0 -64 C -14 -80 -6 -100 0 ${n(-118 - 8 * Math.sin(o.flick || 0))} C 6 -100 14 -80 0 -64 Z" fill="#ffb347" opacity="${n(o.propA)}"/><path d="M 0 -66 C -6 -76 -3 -88 0 -96 C 3 -88 6 -76 0 -66 Z" fill="#fff3b0" opacity="${n(o.propA)}"/>` : ''}</g>`;

  const P = (nm, hx, hy) => {
    if (nm === 'phone') return `<g transform="translate(${n(hx)},${n(hy)}) rotate(${n(o.phoneR ?? -10)})"><rect x="-26" y="-58" width="52" height="96" rx="10" fill="#22232b" stroke="${OUT}" stroke-width="5"/><rect x="-19" y="-48" width="38" height="72" rx="5" fill="${o.propA > 0.5 ? '#bfe3ff' : '#2a2f3a'}"/></g>`;
    if (nm === 'cone') return `<g transform="translate(${n(hx)},${n(hy - 10)}) rotate(-12)"><path d="M -24 -10 L 0 70 L 24 -10 Z" fill="#e0a55a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/><circle cx="-8" cy="-22" r="24" fill="#ffb3c7" stroke="${OUT}" stroke-width="5"/><circle cx="12" cy="-36" r="22" fill="#fff1d6" stroke="${OUT}" stroke-width="5"/></g>`;
    if (nm === 'note') return `<g transform="translate(${n(hx)},${n(hy)}) rotate(-20)"><rect x="-38" y="-20" width="76" height="40" rx="5" fill="#8fd18a" stroke="${OUT}" stroke-width="4"/><circle r="10" fill="none" stroke="#3f7a3a" stroke-width="3"/></g>`;
    if (nm === 'roller') return `<g transform="translate(${n(hx)},${n(hy)})"><line x1="0" y1="0" x2="0" y2="-150" stroke="${OUT}" stroke-width="9"/><rect x="-60" y="-178" width="120" height="34" rx="12" fill="#f4f4f4" stroke="${OUT}" stroke-width="5"/></g>`;
    if (nm === 'can') return `<g transform="translate(${n(hx)},${n(hy + 40)})"><rect x="-34" y="-30" width="68" height="80" rx="8" fill="#c0392b" stroke="${OUT}" stroke-width="5"/><rect x="10" y="-46" width="16" height="20" fill="#333" stroke="${OUT}" stroke-width="4"/></g>`;
    if (nm === 'candle') return `<g transform="translate(${n(hx)},${n(hy)})"><rect x="-10" y="-60" width="20" height="60" rx="3" fill="#f6efe0" stroke="${OUT}" stroke-width="4"/><path d="M 0 -64 C -10 -76 -5 -92 0 -102 C 5 -92 10 -76 0 -64 Z" fill="#ffc34d"/></g>`;
    return '';
  };
  if (o.prop && !['torch', 'lantern', 'match'].includes(o.prop)) body += P(o.prop, hand[0], hand[1]);
  if (o.propL) body += P(o.propL, handL[0], handL[1]);
  // yellow scarf
  body += `<rect x="${n(-sf * 46 - 15)}" y="-262" width="30" height="78" rx="13" fill="${SCARF}" stroke="${OUT}" stroke-width="5" transform="rotate(${n(-sf * 8)} ${n(-sf * 46)} -262)"/><ellipse cx="0" cy="-258" rx="74" ry="25" fill="${SCARF}" stroke="${OUT}" stroke-width="5"/>`;
  // head in a yellow rain hood
  let head = `<g transform="translate(0,-362) rotate(${n(o.head)} 0 100)">`;
  if (o.hd > 0.05) head += `<g opacity="${n(cl(o.hd * 1.5))}"><ellipse cx="${n(o.face * 12)}" cy="-116" rx="11" ry="26" transform="rotate(${n(o.face * 28)} ${n(o.face * 12)} -116)" fill="${HEAD}" stroke="${OUT}" stroke-width="5"/><ellipse cx="${n(-o.face * 10)}" cy="-112" rx="9" ry="18" fill="${HEAD}" stroke="${OUT}" stroke-width="5"/></g>`;
  head += `<g opacity="${n(1 - o.hd)}" transform="translate(0,${n(o.hd * 70)}) scale(${n(1 - o.hd * 0.2)},${n(1 - o.hd * 0.4)})"><path d="M -132 56 A 134 134 0 1 1 132 56 L 100 60 L -100 60 Z" fill="${HOOD}" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/></g>`;
  head += `<circle r="112" fill="url(#hg)" stroke="${OUT}" stroke-width="5"/>`;
  head += o.back ? (o.hd > 0.45 ? '' : `<path d="M -132 56 A 134 134 0 1 1 132 56 Q 0 150 -132 56 Z" fill="${HOOD}" stroke="${OUT}" stroke-width="5"/><path d="M 0 -126 L 0 120" stroke="${HOODK}" stroke-width="6" opacity=".6"/>`)
    : o.hd > 0.45 ? '' : `<path opacity="${n(1 - o.hd * 2)}" transform="translate(0,${n(o.hd * 120)})" d="M -134 6 A 134 134 0 0 1 134 6 L ${ir} 2 A ${ir} ${ir - 4} 0 0 0 ${-ir} 2 Z" fill="${HOOD}" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/><path d="M ${-ir + 8} -8 A ${ir - 8} ${ir - 12} 0 0 1 ${ir - 8} -8" fill="none" stroke="${HOODK}" stroke-width="7" opacity=".7"/>`;
  head += `<ellipse cx="-58" cy="-84" rx="30" ry="12" transform="rotate(-35 -58 -84)" fill="#fff" opacity=".45"/>`;
  if (o.beard) head += `<path d="M -86 18 Q -96 120 -30 156 Q 0 176 30 156 Q 96 120 86 18 Q 60 60 30 44 Q 0 34 -30 44 Q -60 60 -86 18 Z" fill="#f4f1ea" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/><path d="M -40 38 Q -20 26 0 36 Q 20 26 40 38 Q 24 52 0 46 Q -24 52 -40 38 Z" fill="#ffffff" stroke="${OUT}" stroke-width="4"/>`;
  if (!o.back) head += eyes + (o.beard ? '' : mouth) + (o.hd > 0.45 ? '' : `<circle cx="${n(-ir * 0.72)}" cy="70" r="7" fill="${HOODK}"/><circle cx="${n(ir * 0.72)}" cy="70" r="7" fill="${HOODK}"/>`);

  if (!o.back && o.cry > 0.02) { for (const i of [-1, 1]) { const ex = fx + i * 40; head += `<path d="M ${n(ex - 6)} 14 Q ${n(ex + i * 4)} 60 ${n(ex + i * 2)} ${n(40 + 70 * o.cry)}" stroke="#9fd8ff" stroke-width="${n(5 + 6 * o.cry)}" fill="none" stroke-linecap="round" opacity="${n(0.85 * o.cry)}"/>`;
      for (let k = 0; k < 2; k++) { const p = ((o.tt * 1.3 + k * 0.5 + (i > 0 ? 0.25 : 0)) % 1); head += `<ellipse cx="${n(ex + i * (4 + p * 6))}" cy="${n(30 + p * 120)}" rx="6" ry="9" fill="#bfe6ff" stroke="#5aa6d6" stroke-width="2" opacity="${n(o.cry * (1 - p))}"/>`; } }
    head += `<ellipse cx="${n(fx - 40)}" cy="-22" rx="9" ry="6" fill="#fff" opacity="${n(0.5 * o.cry)}"/><ellipse cx="${n(fx + 40)}" cy="-22" rx="9" ry="6" fill="#fff" opacity="${n(0.5 * o.cry)}"/>`; }
  if (!o.back && o.swell > 0.02) head += `<ellipse cx="${n(fx + 62)}" cy="40" rx="${n(30 * o.swell + 10)}" ry="${n(26 * o.swell + 8)}" fill="#3a3670" stroke="${OUT}" stroke-width="4" opacity="${n(o.swell)}"/>`;
  if (o.glowF > 0.02) head += `<circle r="112" fill="url(#pg)" opacity="${n(o.glowF)}"/>`;
  head += `</g>`;
  return `<g transform="translate(${n(o.x)},${n(o.y + o.bob)}) scale(${n(o.s)},${n(o.s * o.sqy)}) rotate(${n(o.tilt)})">${body}${head}</g>`;
}


window.BOHAND = () => 0;
