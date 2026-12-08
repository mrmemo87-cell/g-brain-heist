// Part 2: every jump and sound cue, from the narration timeline. Comic beat: ~0.3 s pause after each lie, then BOING.
function TIMING(V) {
  const s = (id) => V[id].s, e = (id) => V[id].e;
  const J = [];
  const add = (k, t0, dur, H, sfx = 1) => J.push({ k, t0: +t0.toFixed(3), dur, H, sfx });
  // hook: hero already airborne on frame 0, the street hops along
  for (let t = -0.4; t < e('n01') - 0.6; t += 1.15) add('hero', t, 0.9, 320, t > 0 ? 1 : 0);
  add('hA', s('n01') + 0.5, 0.8, 300, 0); add('hB', s('n01') + 1.1, 0.8, 330, 0);
  add('hair', e('n03') + 0.3, 99, 0);
  add('dad', e('n06') + 0.3, 99, 0);
  add('phone', e('n08') + 0.3, 99, 0);
  for (let i = 0; i < 9; i++) add('d' + i, s('n11') + 0.1 + i * 0.13, 99, 0, i === 0 ? 1 : 0);
  add('lift', e('n14') + 0.3, 0.9, 420);
  add('gamer', e('n16') + 0.3, 0.8, 360);
  for (let t = s('n17') + 0.2; t < e('n17') + 0.6; t += 0.85) add('gamer', t, 0.7, 300, 0);
  add('assist', e('n18') + 0.3, 99, 0);
  add('vetcat', e('n20') + 0.3, 0.9, 520);
  add('me', e('n23') + 0.3, 99, 0);
  for (let t = s('n25') - 0.3; t < e('n25') + 2.4; t += 1.2) add('end', t, 0.8, 220, 0);
  const S = [];
  for (const j of J) if (j.sfx) { S.push(['boing', j.t0 - 0.03, j.H > 600 || j.dur > 50 ? 0.85 : 0.65]); if (j.dur < 50) S.push(['thud', j.t0 + j.dur, 0.55]); }
  const sfxAt = (name, t, v) => S.push([name, t, v]);
  const JJ = (k) => J.find((j) => j.k === k);
  sfxAt('bonk', JJ('hair').t0 + 0.3, 0.8);
  sfxAt('whoosh', JJ('dad').t0 + 0.05, 0.7);
  sfxAt('thud', s('n07') + 0.05, 0.5);
  sfxAt('whoosh', JJ('phone').t0 + 0.05, 0.7);
  for (let i = 1; i < 9; i++) sfxAt('boing', JJ('d' + i).t0 - 0.03, 0.35);
  sfxAt('bonk', JJ('lift').t0 + 0.22, 0.9);
  for (let t = s('n17') + 0.2; t < e('n17') + 0.6; t += 0.85) sfxAt('boing', t - 0.03, 0.3);
  sfxAt('whoosh', JJ('assist').t0 + 0.05, 0.6);
  sfxAt('crash', JJ('assist').t0 + 0.32, 0.6);
  sfxAt('bonk', JJ('vetcat').t0 + 0.3, 0.7);
  sfxAt('stamp', s('n21') + 0.05, 0.9);
  sfxAt('whoosh', JJ('me').t0 + 0.05, 0.6);
  sfxAt('thud', s('n24') + 0.1, 0.6);
  return { J, S };
}
if (typeof module !== 'undefined') module.exports = TIMING;
