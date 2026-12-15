// Part 3 "One window is still glowing." — timeline + free synthesized sound.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const WORDS = JSON.parse(fs.readFileSync('work/words.json', 'utf8'));
const r = (x) => +(+x).toFixed(3);
// split "He knocks. | Something knocks back." so the knocks can sit in the gap
const cut = WORDS.n4[2][1] - 0.06;
ff(['-i', 'work/voice/n4.wav', '-t', cut, 'work/voice/n4a.wav']); ff(['-i', 'work/voice/n4.wav', '-ss', cut, 'work/voice/n4b.wav']);
const V = {}; let t = 0.12;
const place = (id, gap) => { t += gap; const d = dur(`work/voice/${id}.wav`); V[id] = { s: r(t), e: r(t + d) }; t += d; };
place('n0', 0); place('n1', 0.6); place('n2', 0.6); place('n3', 0.9); place('n4a', 0.6);
const K1 = r(t + 0.35); // three knocks
place('n4b', 0.35 + 1.1 + 1.0 + 1.1 + 0.3); const K2 = r(V.n4b.s - 0.3 - 1.1); // three knocks answer
place('n5', 0.9); place('n6', 1.0); place('n7', 1.2);
const DROP = r(V.n7.e + 1.2), END = r(DROP + 0.05), total = r(END + 3.0);
const W = {};
for (const [id, ws] of Object.entries(WORDS)) { if (id === 'n4') { W.n4a = ws.slice(0, 2).map(([w, a, b]) => ({ w, a: r(V.n4a.s + a), b: r(V.n4a.s + b) })); W.n4b = ws.slice(2).map(([w, a, b]) => ({ w, a: r(V.n4b.s + a - cut), b: r(V.n4b.s + b - cut) })); } else W[id] = ws.map(([w, a, b]) => ({ w, a: r(V[id].s + a), b: r(V[id].s + b) })); }
const w0 = (id, i) => W[id][Math.min(i, W[id].length - 1)].a;
const CH = {
  n0: [['TEN YEARS', 2, 'TEN'], ['UNDERWATER.', 1, 'UNDERWATER.'], ['AND ONE WINDOW', 3, 'WINDOW'], ['IS STILL GLOWING.', 3, 'GLOWING.']],
  n1: [['BO CLIMBS DOWN.', 3, 'DOWN.'], ['PAST THE ROOFTOPS.', 3, 'ROOFTOPS.'], ['DOWN THE SAME STAIRS', 4, 'STAIRS'], ['THE WATER ONCE', 3, 'WATER'], ['CHASED HIM UP.', 3, 'CHASED']],
  n2: [['HIS OLD TORCH', 3, 'TORCH'], ['IS STILL THERE.', 3], ['COVERED IN SHELLS.', 3, 'SHELLS.']],
  n3: [['THE LIGHT COMES', 3, 'LIGHT'], ['FROM THE BASEMENT.', 3, 'BASEMENT.'], ['A STEEL DOOR.', 3, 'DOOR.'], ['SEALED FROM', 2, 'SEALED'], ['THE INSIDE.', 2]],
  n4a: [['HE KNOCKS.', 2, 'KNOCKS.']], n4b: [['SOMETHING', 1, 'SOMETHING'], ['KNOCKS BACK.', 2, 'BACK.']],
  n5: [['THE DOOR OPENS.', 3, 'OPENS.'], ['A TINY GARDEN.', 3, 'GARDEN.'], ['A HUNDRED LAMPS.', 3, 'LAMPS.'], ['AND A VERY', 3], ['OLD MAN', 2, 'OLD'], ['WHO SAYS:', 2], ['"I KEPT', 2], ['THE LIGHTS ON,', 3, 'LIGHTS'], ['SO SOMEONE', 2], ['COULD FIND', 2], ['THE WAY HOME."', 3, 'HOME."']],
  n6: [['OUTSIDE,', 1], ['THE FIRST FLOWER', 3, 'FLOWER'], ['OPENS IN THE MUD.', 4, 'OPENS']],
  n7: [['AND FAR ABOVE...', 3, 'ABOVE...'], ['ONE DROP', 2, 'DROP'], ['FALLS.', 1, 'FALLS.']],
};
const CAPS = [];
for (const [id, chunks] of Object.entries(CH)) { const nw = chunks.reduce((s, c) => s + c[1], 0); if (nw !== W[id].length) console.warn('WARN word count', id, nw, W[id].length);
  let i = 0; chunks.forEach((c, k) => { const a = w0(id, i), nx = k < chunks.length - 1 ? w0(id, i + c[1]) : V[id].e + (id === 'n4a' ? 0.2 : 0.35); CAPS.push({ text: c[0], hl: c[2] || '', a: r(a - 0.04), b: r(nx - 0.02) }); i += c[1]; }); }
const T = {
  stairs: w0('n1', 6), torch: V.n2.s, shells: w0('n2', 6), pick: w0('n2', 6) + 0.2,
  basement: V.n3.s, door: w0('n3', 6), K1, K2, opens: V.n5.s, garden: w0('n5', 3), lamps: w0('n5', 6), oldman: w0('n5', 9), says: w0('n5', 16),
  home: w0('n5', 25), flower: w0('n6', 1), above: V.n7.s, drop: DROP, end: END,
};
const S = [];
const sh = (a, b, o) => S.push(Object.assign({ a: r(a), b: r(b) }, o));
sh(0, w0('n0', 3) - 0.05, { img: 'j_window', act: 'window', cam: [[0.5, 0.62, 1.0], [0.5, 0.66, 1.1]] });
sh(w0('n0', 3) - 0.05, V.n0.e + 0.3, { img: 'j_window', act: 'window', cam: [[0.5, 0.72, 1.35], [0.5, 0.73, 1.6]], near: 1 });
sh(V.n0.e + 0.3, T.stairs - 0.1, { img: 'd_roofs', act: 'climb', cam: [[0.5, 0.45, 1.05], [0.5, 0.75, 1.15]] });
sh(T.stairs - 0.1, V.n1.e + 0.3, { img: 'c_stairs', act: 'down', cam: [[0.5, 0.7, 1.05], [0.5, 0.76, 1.2]] });
sh(V.n1.e + 0.3, T.shells - 0.1, { img: 'c_stairs', act: 'torch', cam: [[0.5, 0.86, 1.55], [0.5, 0.87, 1.6]], close: 1, capY: 760 });
sh(T.shells - 0.1, V.n2.e + 0.5, { img: 'c_stairs', act: 'torch', cam: [[0.5, 0.82, 1.4], [0.5, 0.82, 1.5]], medium: 1, pickup: 1 });
sh(V.n2.e + 0.5, T.door - 0.05, { img: 'k_door', act: 'corridor', cam: [[0.5, 0.72, 1.0], [0.5, 0.72, 1.12]] });
sh(T.door - 0.05, V.n3.e + 0.4, { img: 'k_door', act: 'corridor', cam: [[0.49, 0.7, 1.4], [0.49, 0.7, 1.6]], near: 1 });
sh(V.n3.e + 0.4, K2 - 0.05, { img: 'k_door', act: 'knock', cam: [[0.49, 0.72, 1.6], [0.49, 0.72, 1.6]], medium: 1 });
sh(K2 - 0.05, V.n4b.e + 0.4, { img: 'k_door', act: 'knock', cam: [[0.49, 0.72, 1.6], [0.49, 0.72, 1.6]], close: 1, answer: 1 });
sh(V.n4b.e + 0.4, T.garden - 0.05, { img: 'k_door', act: 'open', cam: [[0.49, 0.72, 1.6], [0.49, 0.71, 1.45]] });
sh(T.garden - 0.05, T.oldman - 0.1, { img: 'l_garden', act: 'garden', cam: [[0.5, 0.55, 1.0], [0.5, 0.7, 1.12]] });
sh(T.oldman - 0.1, T.says - 0.05, { img: 'l_garden', act: 'garden', cam: [[0.6, 0.84, 1.5], [0.6, 0.84, 1.6]], oldc: 1 });
sh(T.says - 0.05, T.home - 0.1, { img: 'l_garden', act: 'garden', cam: [[0.55, 0.82, 1.35], [0.55, 0.82, 1.45]], two: 1 });
sh(T.home - 0.1, V.n5.e + 0.9, { img: 'l_garden', act: 'garden', cam: [[0.4, 0.84, 1.55], [0.4, 0.84, 1.6]], boc: 1 });
sh(V.n5.e + 0.9, V.n6.e + 0.6, { img: 'm_flower', act: 'flower', cam: [[0.48, 0.6, 1.05], [0.48, 0.56, 1.25]] });
sh(V.n6.e + 0.6, END, { img: 'a_hook_city', act: 'drop', cam: [[0.5, 0.86, 1.6], [0.5, 0.86, 1.6]] });
sh(END, total, { card: 1 });
const TL = { dur: total, shots: S, caps: CAPS, T, counter: [{ t: 0, label: 'MONTH 6' }, { t: r(T.basement - 0.3), label: 'THE BOTTOM' }], push: [T.door, T.oldman, T.home].map(r) };
fs.writeFileSync('work/data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';\nwindow.TL=' + JSON.stringify(TL) + ';');
console.log('total', total, 'shots', S.length, 'K1', K1, 'K2', K2, 'drop', DROP);
// ---------------- sound ----------------
const SFX = '../../bo-and-ob/sfx/';
const syn = (name, src, af) => ff(['-f', 'lavfi', '-i', src, '-af', af, `work/${name}.wav`]);
syn('room', `anoisesrc=d=${total}:c=brown:a=0.14:r=44100`, 'lowpass=f=350,aformat=channel_layouts=stereo');
syn('drip', "aevalsrc='0.6*sin(2*PI*(1500-900*t)*t)*exp(-40*t)':s=44100:d=0.25", 'aformat=channel_layouts=stereo');
syn('tick', "aevalsrc='0.9*sin(2*PI*(2400-1600*t)*t)*exp(-60*t)':s=44100:d=0.2", 'aformat=channel_layouts=stereo');
syn('step', 'anoisesrc=d=0.18:c=brown:a=1:r=44100', 'lowpass=f=900,afade=t=out:st=0.03:d=0.15,aformat=channel_layouts=stereo');
syn('crunch', 'anoisesrc=d=0.3:c=white:a=0.7:r=44100', 'bandpass=f=3500:w=2500,tremolo=f=40:d=0.9,afade=t=out:st=0.1:d=0.2,aformat=channel_layouts=stereo');
syn('flick', "aevalsrc='0.4*sin(2*PI*120*t)*(gt(mod(t,0.08),0.04))':s=44100:d=0.5", 'highpass=f=80,aformat=channel_layouts=stereo');
syn('hum', `aevalsrc='0.3*sin(2*PI*48*t)+0.12*sin(2*PI*96*t)':s=44100:d=12`, 'afade=t=in:d=1,afade=t=out:st=9:d=3,aformat=channel_layouts=stereo');
syn('pulse', "aevalsrc='0.9*sin(2*PI*48*t)*exp(-9*mod(t,0.8))':s=44100:d=5", 'lowpass=f=200,aformat=channel_layouts=stereo');
syn('pad', `aevalsrc='0.18*sin(2*PI*220*t)+0.14*sin(2*PI*277.18*t)+0.12*sin(2*PI*329.63*t)+0.08*sin(2*PI*440*t)':s=44100:d=16`, 'tremolo=f=0.25:d=0.25,lowpass=f=1800,afade=t=in:d=2.5,afade=t=out:st=12:d=4,aformat=channel_layouts=stereo');
syn('chime', "aevalsrc='0.35*sin(2*PI*880*t)*exp(-3*t)+0.25*sin(2*PI*1318.5*t)*exp(-4*t)+0.2*sin(2*PI*1760*t)*exp(-5*t)':s=44100:d=2.5", 'aformat=channel_layouts=stereo');
syn('swell', 'anoisesrc=d=2:c=pink:a=0.6:r=44100', 'lowpass=f=1500,afade=t=in:d=1.2,afade=t=out:st=1.3:d=0.7,aformat=channel_layouts=stereo');
syn('wind', `anoisesrc=d=10:c=pink:a=0.3:r=44100`, 'bandpass=f=500:w=600,tremolo=f=0.3:d=0.6,afade=t=in:d=1,afade=t=out:st=8:d=2,aformat=channel_layouts=stereo');
const va = [], vf = [], vin = [];
Object.entries(V).forEach(([id, q], k) => { ff(['-i', `work/voice/${id}.wav`, '-af', 'loudnorm=I=-16:TP=-2:LRA=11', '-ar', '44100', `work/voice/${id}_ln.wav`]); va.push('-i', `work/voice/${id}_ln.wav`); vf.push(`[${k}:a]aformat=channel_layouts=stereo,adelay=${Math.round(q.s * 1000)}|${Math.round(q.s * 1000)}[v${k}]`); vin.push(`[v${k}]`); });
vf.push(`${vin.join('')}amix=inputs=${vin.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total}[o]`);
ff([...va, '-filter_complex', vf.join(';'), '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'work/voice_all.wav']);
const args = ['-i', 'work/voice_all.wav'], f = [], ex = []; let k = 1;
const add = (file, at, vol, extra = '') => { args.push('-i', file); const ms = Math.max(0, Math.round(at * 1000)); f.push(`[${k}:a]aresample=44100,aformat=channel_layouts=stereo${extra},volume=${vol},adelay=${ms}|${ms}[x${k}]`); ex.push(`[x${k}]`); k++; };
add('work/room.wav', 0, 0.6, `,volume='if(between(t,${K1 - 0.3},${V.n4b.e}),0.35,1)*if(gt(t,${DROP}),0,1)':eval=frame`);
add('work/hum.wav', 0, 0.3);
for (let i = 0; i < 6; i++) add('work/step.wav', T.stairs - 1.2 + i * 0.5, 0.35);
add('work/crunch.wav', T.pick, 0.45); add('work/flick.wav', T.pick + 0.35, 0.4);
for (let i = 0; i < 5; i++) add('work/step.wav', V.n2.e + 0.6 + i * 0.55, 0.3);
add('work/hum.wav', T.basement, 0.25);
add('work/pulse.wav', K1 - 0.6, 0.3);
for (let i = 0; i < 3; i++) add(SFX + 'knock.mp3', K1 + i * 0.36, 0.8, ',atrim=0:0.6');
for (let i = 0; i < 3; i++) add(SFX + 'knock.mp3', K2 + i * 0.36, 0.65, ',atrim=0:0.6,asetrate=44100*0.85,aresample=44100,lowpass=f=1800');
add('work/swell.wav', T.opens - 0.2, 0.5); add(SFX + 'creak.mp3', T.opens, 0.55, ',atrim=0:2.5');
add('work/pad.wav', T.opens + 0.3, 0.45);
add('work/chime.wav', T.flower + 0.3, 0.4);
add('work/wind.wav', V.n7.s - 0.8, 0.3, `,volume='if(gt(t,${DROP - (V.n7.s - 0.8)}),0,1)':eval=frame`);
add('work/tick.wav', DROP, 0.9);
add(SFX + 'impact.mp3', END + 0.4, 0.35, ',atrim=0:1.5');
f.push(`[0:a]asplit=2[voice][key]`);
f.push(`${ex.join('')}amix=inputs=${ex.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total}[bed0]`);
f.push('[bed0][key]sidechaincompress=threshold=0.03:ratio=4:attack=25:release=450[bed]');
f.push(`[voice][bed]amix=inputs=2:normalize=0:duration=first,afade=t=out:st=${total - 0.8}:d=0.8,alimiter=limit=0.95[out]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[out]', '-t', String(total), '-ar', '44100', '-c:a', 'pcm_s16le', 'work/premix.wav'], { stdio: 'inherit' });
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'work/premix.wav', '-af', 'loudnorm=I=-16.5:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'work/premix.wav', '-af', `loudnorm=I=-16.5:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'work/mix.wav']);
console.log('mixed', dur('work/mix.wav'));
