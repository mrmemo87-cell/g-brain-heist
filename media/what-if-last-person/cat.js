// Queue: a small grey cat in Bo's style (dark outline, rounded shapes). Feet at y=0, ~200 units tall when sitting.
const CG = '#9aa0ad', CGD = '#6f7583', CGL = '#d9dce3';
function QUEUE(q) {
  const o = Object.assign({ x: 0, y: 0, s: 1, dir: 1, pose: 'sit', t: 0, look: [0, 0], open: 1, yawn: 0, eat: 0, tailUp: 0, walk: 0, op: 1 }, q);
  const d = o.dir, t = o.t, op = Math.max(0.05, Math.min(1, o.open)), Ls = 'stroke="#1b1936" stroke-width="5" stroke-linejoin="round"';
  const head = (hx, hy) => {
    let g = `<g transform="translate(${n(hx)},${n(hy)}) rotate(${n(Math.sin(t * 0.9) * 3 + o.eat * 25 * d)})">`;
    for (const i of [-1, 1]) { const tw = i === 1 && (t % 4) < 0.15 ? -10 : 0; g += `<path d="M ${i * 18} -38 L ${i * 44 + tw} -78 L ${i * 50} -22 Z" fill="${CG}" ${Ls}/><path d="M ${i * 26} -40 L ${i * 42 + tw} -64 L ${i * 44} -32 Z" fill="#f2a7b8"/>`; }
    g += `<ellipse cx="0" cy="0" rx="58" ry="50" fill="${CG}" ${Ls}/>`;
    g += `<path d="M -14 -46 L -8 -26 M 0 -49 L 0 -28 M 14 -46 L 8 -26" stroke="${CGD}" stroke-width="5" stroke-linecap="round"/>`;
    const fx = d * 8;
    for (const i of [-1, 1]) { const ex = fx + i * 22; g += `<ellipse cx="${n(ex)}" cy="-4" rx="13" ry="${n(15 * op)}" fill="#c8e86a" stroke="#1b1936" stroke-width="3"/>`;
      if (op > 0.3) g += `<ellipse cx="${n(ex + o.look[0] * 4)}" cy="${n(-4 + o.look[1] * 4)}" rx="4" ry="${n(11 * op)}" fill="#17152e"/><circle cx="${n(ex - 4)}" cy="-10" r="3" fill="#fff"/>`; }
    g += `<path d="M ${n(fx - 6)} 14 L ${n(fx + 6)} 14 L ${n(fx)} 21 Z" fill="#f28aa5"/>`;
    g += o.yawn > 0.1 ? `<ellipse cx="${n(fx)}" cy="32" rx="${n(8 + 6 * o.yawn)}" ry="${n(4 + 14 * o.yawn)}" fill="#7a1b3a" stroke="#1b1936" stroke-width="3"/>` : `<path d="M ${n(fx - 10)} 25 Q ${n(fx - 5)} 30 ${n(fx)} 24 Q ${n(fx + 5)} 30 ${n(fx + 10)} 25" fill="none" stroke="#1b1936" stroke-width="3" stroke-linecap="round"/>`;
    for (const i of [-1, 1]) g += `<path d="M ${n(fx + i * 18)} 18 L ${n(fx + i * 62)} 10 M ${n(fx + i * 18)} 23 L ${n(fx + i * 60)} 26" stroke="#fff" stroke-width="2.5" opacity=".8"/>`;
    return g + '</g>';
  };
  let g = '';
  if (o.pose === 'walk') {
    const w = o.walk, tl = `M ${-d * 70} -80 Q ${-d * 120} ${-150 - 20 * Math.sin(t * 3)} ${-d * (95 + 15 * Math.sin(t * 2))} -190`;
    g += `<path d="${tl}" stroke="#1b1936" stroke-width="24" fill="none" stroke-linecap="round"/><path d="${tl}" stroke="${CG}" stroke-width="14" fill="none" stroke-linecap="round"/>`;
    for (const [lx, ph] of [[-45, 0], [40, Math.PI], [-30, Math.PI], [55, 0]]) { const a = Math.sin(w + ph) * 22; g += `<g transform="translate(${n(d * lx)},-60) rotate(${n(a)})"><rect x="-11" y="0" width="22" height="62" rx="10" fill="${CGD}" ${Ls}/></g>`; }
    g += `<ellipse cx="0" cy="-80" rx="86" ry="44" fill="${CG}" ${Ls}/><path d="M ${-d * 30} -118 Q ${-d * 20} -95 ${-d * 30} -70 M 0 -122 Q 10 -95 0 -68" stroke="${CGD}" stroke-width="6" fill="none"/>`;
    g += head(d * 82, -128 - Math.abs(Math.sin(w)) * 4);
  } else if (o.pose === 'lie') {
    g += `<path d="M ${-d * 80} -20 Q ${-d * 40} 10 ${d * 40} -4" stroke="#1b1936" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M ${-d * 80} -20 Q ${-d * 40} 10 ${d * 40} -4" stroke="${CG}" stroke-width="12" fill="none" stroke-linecap="round"/>`;
    g += `<ellipse cx="0" cy="-42" rx="92" ry="${n(42 + Math.sin(t * 1.6) * 2)}" fill="${CG}" ${Ls}/>`;
    g += head(d * 66, -62);
  } else {
    const ts = Math.sin(t * 1.4) * 14 + o.tailUp * 40, tl = `M ${-d * 40} -14 Q ${-d * 110} -10 ${-d * (100 + ts * 0.3)} ${n(-80 - ts)}`;
    g += `<path d="${tl}" stroke="#1b1936" stroke-width="24" fill="none" stroke-linecap="round"/><path d="${tl}" stroke="${CG}" stroke-width="14" fill="none" stroke-linecap="round"/>`;
    g += `<ellipse cx="0" cy="-66" rx="58" ry="68" fill="${CG}" ${Ls}/><ellipse cx="${d * 6}" cy="-52" rx="30" ry="42" fill="${CGL}"/>`;
    g += `<ellipse cx="-22" cy="-6" rx="20" ry="12" fill="${CG}" ${Ls}/><ellipse cx="22" cy="-6" rx="20" ry="12" fill="${CG}" ${Ls}/>`;
    g += head(d * 10, -150 + o.eat * 70);
  }
  return `<g opacity="${n(o.op)}" transform="translate(${n(o.x)},${n(o.y)}) scale(${n(o.s)})">${g}</g>`;
}
