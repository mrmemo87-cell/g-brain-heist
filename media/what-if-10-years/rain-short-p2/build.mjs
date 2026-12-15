// Part 2 "The rain stopped. That was the problem." — timeline + free synthesized sound.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const WORDS = JSON.parse(fs.readFileSync('work/words.json', 'utf8'));
const r = (x) => +(+x).toFixed(3);
const V = {}; let t = 0.12;
const place = (id, gap) => { t += gap; const d = dur(`work/voice/${id}.wav`); V[id] = { s: r(t), e: r(t + d) }; t += d; };
const JUMPS = [];
const jump = (id, lab) => { t += 0.5; JUMPS.push({ t: r(t), label: lab }); place(id, 0.95); };
place('n0', 0); jump('n1', 'DAY 1 OF SILENCE'); jump('n2', 'WEEK 1'); jump('n3', 'MONTH 2'); place('n4', 0.7); jump('n5', 'MONTH 6'); place('n6', 0.8); place('n7', 1.9);
const END = r(t + 0.7), total = r(END + 3.0);
const W = {}; for (const [id, ws] of Object.entries(WORDS)) W[id] = ws.map(([w, a, b]) => ({ w, a: r(V[id].s + a), b: r(V[id].s + b) }));
const w0 = (id, i) => W[id][Math.min(i, W[id].length - 1)].a;
const CH = {
  n0: [['THE RAIN STOPPED', 3, 'STOPPED'], ['AFTER TEN YEARS.', 3, 'TEN'], ['EVERYONE CHEERED.', 2, 'CHEERED.'], ['THEY SHOULD HAVE', 3], ['BEEN TERRIFIED.', 2, 'TERRIFIED.']],
  n1: [['DAY ONE', 2, 'ONE'], ['OF SILENCE.', 2, 'SILENCE.'], ['THE CHILDREN SCREAM.', 3, 'SCREAM.'], ['THEY HAVE NEVER', 3, 'NEVER'], ['SEEN THE SUN...', 3, 'SUN...'], ['AND IT HURTS.', 3, 'HURTS.']],
  n2: [['WEEK ONE.', 2, 'ONE.'], ['THE HEAT ARRIVES.', 3, 'HEAT'], ['TEN YEARS OF WATER', 4, 'WATER'], ['RISES AGAIN...', 2], ['AS FOG SO THICK,', 4, 'FOG'], ['YOU CAN\'T SEE', 3], ['YOUR OWN HANDS.', 3, 'HANDS.']],
  n3: [['MONTH TWO.', 2, 'TWO.'], ['THE FOG LIFTS.', 3, 'LIFTS.'], ['AND THE WATER', 3, 'WATER'], ['IS LOWER.', 2, 'LOWER.'], ['MUCH LOWER.', 2, 'LOWER.']],
  n4: [['ROOFTOP VILLAGES', 2, 'VILLAGES'], ['NOW HANG', 2, 'HANG'], ['IN THE AIR,', 3, 'AIR,'], ['WITH NOTHING', 2, 'NOTHING'], ['UNDERNEATH.', 1, 'UNDERNEATH.']],
  n5: [['MONTH SIX.', 2, 'SIX.'], ['THE OLD CITY', 3, 'CITY'], ['COMES BACK.', 2, 'BACK.'], ['STREETS.', 1], ['CARS.', 1], ['DOORS STILL LOCKED', 3, 'LOCKED'], ['FROM THE INSIDE.', 3, 'INSIDE.']],
  n6: [['AND AT THE', 3], ['VERY BOTTOM...', 2, 'BOTTOM...'], ['ONE BUILDING', 2, 'ONE'], ['HAS ITS LIGHTS ON.', 4, 'LIGHTS']],
  n7: [['SOMEONE', 1, 'SOMEONE'], ['NEVER LEFT.', 2, 'LEFT.']],
};
const CAPS = [];
for (const [id, chunks] of Object.entries(CH)) { const nw = chunks.reduce((s, c) => s + c[1], 0); if (nw !== W[id].length) console.warn('WARN word count', id, nw, W[id].length);
  let i = 0; chunks.forEach((c, k) => { const a = w0(id, i), nx = k < chunks.length - 1 ? w0(id, i + c[1]) : V[id].e + 0.35; CAPS.push({ text: c[0], hl: c[2] || '', a: r(a - 0.04), b: r(nx - 0.02) }); i += c[1]; }); }
const J = JUMPS.map((j) => j.t);
const T = {
  cheer: V.n0.s, dread: w0('n0', 8),               // "They should have been terrified" -> smash cut
  scream: w0('n1', 4), hurts: w0('n1', 13),
  heat: w0('n2', 2), fog: w0('n2', 11), hands: w0('n2', 17),
  lifts: w0('n3', 2), lower: w0('n3', 7), much: w0('n3', 10),
  nothing: w0('n4', 7), drop: w0('n4', 8),
  doors: w0('n5', 9), locked: w0('n5', 11),
  one: w0('n6', 5), left: V.n7.s, end: END,
};
const S = [];
const sh = (a, b, o) => S.push(Object.assign({ a: r(a), b: r(b) }, o));
// HOOK: cheering on the sunlit water -> smash cut to dread
sh(0, w0('n0', 6) - 0.05, { img: 'f_sun', act: 'cheer', cam: [[0.5, 0.72, 1.05], [0.5, 0.7, 1.15]] });
sh(w0('n0', 6) - 0.05, T.dread - 0.02, { img: 'f_sun', act: 'cheer', cam: [[0.5, 0.86, 1.45], [0.5, 0.86, 1.6]], close: 1 });
sh(T.dread - 0.02, J[0], { img: 'f_sun', act: 'dread', cam: [[0.5, 0.84, 1.6], [0.5, 0.84, 1.6]], close: 1 });
// DAY 1 OF SILENCE — blinding sun, the child covers its eyes
sh(J[0], T.scream - 0.05, { img: 'e_village', act: 'sunboat', cam: [[0.55, 0.74, 1.0], [0.56, 0.77, 1.12]] });
sh(T.scream - 0.05, T.hurts - 0.6, { img: 'e_village', act: 'sunboat', cam: [[0.62, 0.86, 1.55], [0.62, 0.85, 1.6]], close: 1, kidc: 1 });
sh(T.hurts - 0.6, J[1], { img: 'e_village', act: 'sunboat', cam: [[0.56, 0.86, 1.45], [0.56, 0.86, 1.55]], medium: 1, shield: 1 });
// WEEK 1 — heat, steam, fog until he can't see his hands
sh(J[1], T.fog - 0.1, { img: 'g_fog', act: 'fog', cam: [[0.5, 0.68, 1.0], [0.5, 0.7, 1.12]], shimmer: 1 });
sh(T.fog - 0.1, T.hands - 0.5, { img: 'g_fog', act: 'fog', cam: [[0.5, 0.86, 1.45], [0.5, 0.86, 1.55]], medium: 1, shimmer: 1 });
sh(T.hands - 0.5, J[2], { img: 'g_fog', act: 'fog', cam: [[0.5, 0.86, 1.55], [0.5, 0.86, 1.6]], close: 1, hands: 1 });
// MONTH 2 — fog lifts, water much lower; he looks over the edge
sh(J[2], T.lower - 0.05, { img: 'g_fog', act: 'edge', cam: [[0.5, 0.7, 1.12], [0.5, 0.72, 1.0]] });
sh(T.lower - 0.05, V.n3.e + 0.3, { img: 'g_fog', act: 'edge', cam: [[0.5, 0.86, 1.5], [0.5, 0.86, 1.6]], close: 1, peer: 1 });
// stilts: villages hanging in the air
sh(V.n3.e + 0.3, T.nothing - 0.1, { img: 'h_stilts', act: 'stilts', cam: [[0.5, 0.35, 1.05], [0.5, 0.42, 1.15]] });
sh(T.nothing - 0.1, J[3], { img: 'h_stilts', act: 'stilts', cam: [[0.5, 0.36, 1.5], [0.5, 0.86, 1.25]], fall: 1 });
// MONTH 6 — the old city comes back
sh(J[3], w0('n5', 7) - 0.05, { img: 'i_mudstreet', act: 'mud', cam: [[0.5, 0.7, 1.0], [0.48, 0.72, 1.12]], walk: [0.32, 0.5] });
sh(w0('n5', 7) - 0.05, T.doors - 0.05, { img: 'i_mudstreet', act: 'mud', cam: [[0.35, 0.82, 1.4], [0.38, 0.82, 1.5]], medium: 1, walk: [0.45, 0.6] });
sh(T.doors - 0.05, V.n5.e + 0.4, { img: 'i_mudstreet', act: 'door', cam: [[0.5, 0.74, 1.45], [0.5, 0.74, 1.55]], medium: 1 });
// the one lit window
sh(V.n5.e + 0.4, T.one - 0.05, { img: 'j_window', act: 'window', cam: [[0.5, 0.55, 1.0], [0.5, 0.62, 1.15]] });
sh(T.one - 0.05, V.n6.e + 0.5, { img: 'j_window', act: 'window', cam: [[0.52, 0.74, 1.3], [0.52, 0.76, 1.6]] });
sh(V.n6.e + 0.5, V.n7.s + 0.4, { img: 'j_window', act: 'eyes', cam: [[0.5, 0.8, 1.5], [0.5, 0.8, 1.6]], close: 1 });
sh(V.n7.s + 0.4, END, { img: 'j_window', act: 'shadow', cam: [[0.52, 0.77, 1.6], [0.52, 0.775, 1.6]] });
sh(END, total, { card: 1 });
const TL = { dur: total, shots: S, caps: CAPS, T, counter: [{ t: 0, label: 'YEAR 10' }, ...JUMPS], push: [T.dread, T.much, T.locked, T.one].map(r) };
fs.writeFileSync('work/data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';\nwindow.TL=' + JSON.stringify(TL) + ';');
console.log('total', total, 'shots', S.length, 'jumps', J.join(','));
// ---------------- sound (synthesized + bo-and-ob/sfx) ----------------
const SFX = '../../bo-and-ob/sfx/';
const syn = (name, src, af) => ff(['-f', 'lavfi', '-i', src, '-af', af, `work/${name}.wav`]);
syn('room', `anoisesrc=d=${total}:c=brown:a=0.12:r=44100`, 'lowpass=f=400,aformat=channel_layouts=stereo');
syn('drip', "aevalsrc='0.6*sin(2*PI*(1500-900*t)*t)*exp(-40*t)':s=44100:d=0.25", 'aformat=channel_layouts=stereo');
syn('crowd', 'anoisesrc=d=5:c=pink:a=0.8:r=44100', 'bandpass=f=900:w=1400,tremolo=f=7:d=0.6,tremolo=f=2.3:d=0.4,afade=t=in:d=0.4,afade=t=out:st=3:d=2,aformat=channel_layouts=stereo');
syn('whoo', "aevalsrc='0.25*sin(2*PI*(420+180*sin(2*PI*0.7*t))*t)*exp(-0.6*t)+0.2*sin(2*PI*(610+140*sin(2*PI*0.9*t))*t)*exp(-0.8*t)':s=44100:d=3", 'aformat=channel_layouts=stereo');
syn('boom', "aevalsrc='0.9*sin(2*PI*(55-20*t)*t)*exp(-1.5*t)':s=44100:d=3", 'lowpass=f=150,aformat=channel_layouts=stereo');
syn('heat', `aevalsrc='0.4*sin(2*PI*62*t)+0.3*sin(2*PI*93*t)*sin(2*PI*0.3*t)':s=44100:d=14`, 'lowpass=f=220,afade=t=in:d=1.5,afade=t=out:st=11:d=3,aformat=channel_layouts=stereo');
syn('steam', 'anoisesrc=d=8:c=white:a=0.5:r=44100', 'highpass=f=3000,lowpass=f=9000,tremolo=f=0.5:d=0.7,afade=t=in:d=1.5,afade=t=out:st=5:d=3,aformat=channel_layouts=stereo');
syn('drain', 'anoisesrc=d=3:c=brown:a=0.8:r=44100', 'lowpass=f=500,tremolo=f=9:d=0.8,afade=t=in:d=0.3,afade=t=out:st=1.5:d=1.5,aformat=channel_layouts=stereo');
syn('squelch', "anoisesrc=d=0.28:c=brown:a=1:r=44100", 'lowpass=f=700,afade=t=in:d=0.02,afade=t=out:st=0.05:d=0.22,aformat=channel_layouts=stereo');
syn('fall', "aevalsrc='0.35*sin(2*PI*(1800-1500*t/2.2)*t)':s=44100:d=2.2", 'afade=t=out:st=1.4:d=0.8,aformat=channel_layouts=stereo');
syn('hum', `aevalsrc='0.35*sin(2*PI*50*t)+0.15*sin(2*PI*100*t)':s=44100:d=8`, 'afade=t=in:d=1.5,afade=t=out:st=5.5:d=2.5,aformat=channel_layouts=stereo');
const va = [], vf = [], vin = [];
Object.entries(V).forEach(([id, q], k) => { ff(['-i', `work/voice/${id}.wav`, '-af', 'loudnorm=I=-16:TP=-2:LRA=11', '-ar', '44100', `work/voice/${id}_ln.wav`]); va.push('-i', `work/voice/${id}_ln.wav`); vf.push(`[${k}:a]aformat=channel_layouts=stereo,adelay=${Math.round(q.s * 1000)}|${Math.round(q.s * 1000)}[v${k}]`); vin.push(`[v${k}]`); });
vf.push(`${vin.join('')}amix=inputs=${vin.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total}[o]`);
ff([...va, '-filter_complex', vf.join(';'), '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'work/voice_all.wav']);
const args = ['-i', 'work/voice_all.wav'], f = [], ex = []; let k = 1;
const add = (file, at, vol, extra = '') => { args.push('-i', file); const ms = Math.max(0, Math.round(at * 1000)); f.push(`[${k}:a]aresample=44100,aformat=channel_layouts=stereo${extra},volume=${vol},adelay=${ms}|${ms}[x${k}]`); ex.push(`[x${k}]`); k++; };
add('work/room.wav', 0, 0.6, `,volume='if(between(t,${T.left - 1.6},${T.left + 0.2}),0.3,1)':eval=frame`);
for (const d of [0.4, 1.3]) add('work/drip.wav', d, 0.35);
add('work/crowd.wav', T.cheer + 0.5, 0.55, `,atrim=0:${Math.max(0.5, T.dread - T.cheer - 0.5)}`); add('work/whoo.wav', T.cheer + 1.0, 0.5, `,atrim=0:${Math.max(0.5, T.dread - T.cheer - 1.0)}`);
add('work/boom.wav', T.dread - 0.02, 0.9);
for (const j of JUMPS) { add(SFX + 'portal.mp3', j.t - 0.15, 0.5, ',atrim=0:1.2,afade=t=out:st=0.8:d=0.4'); add(SFX + 'impact.mp3', j.t + 0.25, 0.3, ',atrim=0:1.5'); }
add('work/heat.wav', J[1] - 0.3, 0.45); add('work/steam.wav', T.heat, 0.25);
add('work/drain.wav', T.lower - 0.3, 0.5);
add(SFX + 'creak.mp3', T.nothing - 0.3, 0.45, ',atrim=0:2.5'); add('work/fall.wav', T.drop, 0.25);
for (let i = 0; i < 8; i++) add('work/squelch.wav', J[3] + 0.3 + i * 0.55, 0.5);
add(SFX + 'knock.mp3', T.doors + 0.25, 0.4, ',atrim=0:0.5'); add(SFX + 'knock.mp3', T.locked + 0.1, 0.4, ',atrim=0:0.5');
add(SFX + 'creak.mp3', V.n6.s + 0.3, 0.3, ',atrim=0:3,asetrate=44100*0.8,aresample=44100');
add('work/hum.wav', V.n6.s, 0.35, `,volume='if(gt(t,${T.left - 1.5 - V.n6.s}),0.2,1)':eval=frame`);
add(SFX + 'impact.mp3', END + 0.15, 0.4, ',atrim=0:1.5');
f.push(`[0:a]asplit=2[voice][key]`);
f.push(`${ex.join('')}amix=inputs=${ex.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total}[bed0]`);
f.push('[bed0][key]sidechaincompress=threshold=0.03:ratio=5:attack=25:release=450[bed]');
f.push(`[voice][bed]amix=inputs=2:normalize=0:duration=first,afade=t=out:st=${total - 0.8}:d=0.8,alimiter=limit=0.95[out]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[out]', '-t', String(total), '-ar', '44100', '-c:a', 'pcm_s16le', 'work/premix.wav'], { stdio: 'inherit' });
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'work/premix.wav', '-af', 'loudnorm=I=-16.5:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'work/premix.wav', '-af', `loudnorm=I=-16.5:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'work/mix.wav']);
console.log('mixed', dur('work/mix.wav'));
