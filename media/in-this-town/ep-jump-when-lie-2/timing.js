// Part 2 (December): every jump and sound cue, from the narration timeline. Comic beat: ~0.3 s pause after each lie, then BOING.
function TIMING(V) {
  const s = (id) => V[id].s, e = (id) => V[id].e;
  const J = [];
  const add = (k, t0, dur, H, sfx = 1) => J.push({ k, t0: +t0.toFixed(3), dur, H, sfx });
  // hook: hero already airborne on frame 0, the street hops along
  for (let t = -0.4; t < e('n02') - 0.6; t += 1.15) add('hero', t, 0.9, 320, t > 0 && t < e('n01') ? 1 : 0);
  for (let t = s('n01') + 0.5; t < e('n02') - 0.6; t += 1.3) add('hA', t, 0.8, 300, 0);
  for (let t = s('n01') + 1.1; t < e('n02') - 0.6; t += 1.4) add('hB', t, 0.8, 330, 0);
  add('santa', e('n04') + 0.3, 99, 0);
  add('aunt', e('n07') + 0.3, 99, 0);
  add('dad', e('n10') + 0.3, 99, 0);
  add('son', e('n13') + 0.3, 99, 0);
  add('secret', e('n16') + 0.3, 99, 0);
  add('mug', s('n17') + 1.0, 0.7, 320);
  add('patient', e('n20') + 0.3, 1.0, 700);
  add('phone', e('n22') + 0.3, 99, 0);
  for (let i = 0; i < 3; i++) add('f' + i, e('n25') + 0.3 + i * 0.15, 99, 0, i === 0 ? 1 : 0);
  add('car', e('n28') + 0.3, 99, 0);
  add('selphone', e('n30') + 0.3, 99, 0); add('selfie', e('n30') + 0.75, 99, 0, 0);
  add('cat', e('n33') + 0.4, 0.8, 320);
  add('cat', e('n34') + 0.4, 0.8, 320);
  for (let t = s('n35') + 0.1; t < e('n35') + 0.6; t += 0.75) add('cat', t, 0.65, 300, 0);
  add('gym', e('n40') + 0.3, 99, 0);
  for (let i = 0; i < 7; i++) add('fw' + i, s('n41') + 0.3 + i * 0.42, 99, 0, 0);
  add('me', e('n44') + 0.3, 99, 0);
  for (let t = s('n46') - 0.3; t < e('n46') + 2.4; t += 1.2) add('end', t, 0.8, 220, 0);
  const S = [];
  for (const j of J) if (j.sfx) { S.push(['boing', j.t0 - 0.03, j.H > 600 || j.dur > 50 ? 0.85 : 0.65]); if (j.dur < 50) S.push(['thud', j.t0 + j.dur, 0.55]); }
  const sfxAt = (name, t, v) => S.push([name, t, v]);
  const JJ = (k) => J.find((j) => j.k === k);
  for (const k of ['santa', 'aunt', 'dad', 'son', 'secret', 'phone', 'car', 'gym', 'me']) sfxAt('whoosh', JJ(k).t0 + 0.05, 0.6);
  for (const k of ['santa', 'aunt', 'dad', 'son', 'secret']) sfxAt('crash', JJ(k).t0 + 0.32, 0.45);
  sfxAt('thud', s('n08') + 1.2, 0.6);
  sfxAt('bonk', JJ('patient').t0 + 0.35, 0.7);
  sfxAt('ding', s('n24') + 0.2, 0.8);
  sfxAt('boing', JJ('f1').t0 - 0.03, 0.4); sfxAt('boing', JJ('f2').t0 - 0.03, 0.4);
  sfxAt('boing', JJ('selfie').t0 - 0.03, 0.6);
  for (let t = s('n35') + 0.1; t < e('n35') + 0.6; t += 0.75) sfxAt('boing', t - 0.03, 0.3);
  sfxAt('boing', s('n37') + 0.15, 0.7); sfxAt('thud', s('n37') + 0.95, 0.5);
  sfxAt('tick', s('n38'), 0.5);
  // fireworks: each person-rocket bursts into a sparkle pop
  for (let i = 0; i < 7; i++) { const j = JJ('fw' + i); sfxAt('boing', j.t0 - 0.03, 0.35); sfxAt('pop', j.t0 + 0.9, 0.7); }
  sfxAt('pop', JJ('me').t0 + 1.0, 0.6); sfxAt('pop', JJ('me').t0 + 1.7, 0.5);
  return { J, S };
}
if (typeof module !== 'undefined') module.exports = TIMING;
