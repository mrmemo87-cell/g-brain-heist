// 35 s cut: own shot list on top of body.js scenes (hook on the haircut, close-up glowing cat, short end card).
const CUTS2 = [['haircut', -1], ['helmet', s_('c07') - 0.05], ['title', s_('c01') - 0.1], ['interview', s_('c09') - 0.05], ['hired', s_('c12') - 0.05], ['vase', s_('c33') - 0.05], ['catlit', s_('c35') - 0.05], ['end', s_('c45') - 0.05]];
const shot2 = (t) => { let c = CUTS2[0]; for (const q of CUTS2) if (t >= q[1]) c = q; return c; };
window.renderAt = function (t) {
  NID = 0;
  const [name, t0] = shot2(t);
  const u = t - t0, z = 1 + Math.min(u, 4) * 0.012;
  let [cz, cx, cy] = CAM[name] || [1, 540, 960];
  const FOC = { haircut: [700, s_('c06') - 0.1], helmet: [760, s_('c08') - 0.1], title: [540, fr('c01', 0.7)], hired: [320, fr('c12', 0.5)], interview: [380, s_('c11') - 0.1], catlit: [760, fr('c35', 0.4)] }[name];
  if (FOC) { const k = es(t, FOC[1] + 0.05, FOC[1] + 0.55); cz *= 1 + (name === 'catlit' ? 0.45 : 0.25) * k; cx = lerp(cx, Math.max(400, Math.min(700, FOC[0])), k); cy = lerp(cy, name === 'catlit' ? 900 : 960, k); }
  { const hw = 540 / (z * cz); VIS = [cx - hw, Math.min(cx + hw, cx + (920 - 540) / (z * cz))]; }
  const defs = `<defs><radialGradient id="halo"><stop offset="0" stop-color="#fffdf2" stop-opacity="1"/><stop offset=".28" stop-color="#ffeeb0" stop-opacity=".85"/><stop offset=".6" stop-color="#ffd98a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient><radialGradient id="pool"><stop offset="0" stop-color="#fff1c0" stop-opacity=".8"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient><radialGradient id="bulb" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".6" stop-color="#fff2c0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe08a" stop-opacity=".2"/></radialGradient></defs>`;
  let g = defs + `<g transform="translate(540,960) scale(${(z * cz).toFixed(4)}) translate(${-cx},${-cy})">` + SC[name](t) + `</g>`;
  if (name === 'end') g += OV.end(t);
  // the rule, as on-screen text only, over the opening hook
  if (t < 3.3) { const k = pop(t, 0.05, 0.2), a = 1 - seg(t, 3.0, 3.3);
    g += `<g opacity="${n(a)}" transform="translate(540,175) scale(${n(k)})"><rect x="-500" y="-120" width="1000" height="230" rx="26" fill="#fff8e7" stroke="${OUT}" stroke-width="5"/>` + T(0, -30, 'IN THIS TOWN, TRUTH =', 70, '#2b2540', { flat: 1 }) + T(0, 70, 'YOUR HEAD LIGHTS UP', 82, '#ffb703', { sw: 8 }) + `</g>`; }
  const f = 1 - seg(u, 0, 0.1);
  if (f > 0 && t0 > 0) g += `<rect width="1080" height="1920" fill="#fff" opacity="${n(f * 0.35)}"/>`;
  g += CAPTION(t);
  document.getElementById('s').innerHTML = g;
};
