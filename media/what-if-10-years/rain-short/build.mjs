// Vertical Short: narration timing -> word captions + shots + counter jumps -> data.js; then a free, synthesized sound mix.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const WORDS = JSON.parse(fs.readFileSync('work/words.json', 'utf8'));
const r = (x) => +(+x).toFixed(3);
// ---- narration layout: ~0.5 s between lines, +0.9 s before each time-jump label, a long beat before the last line ----
const V = {}; let t = 0.12;
const place = (id, gap) => { t += gap; const d = dur(`work/voice/${id}.wav`); V[id] = { s: r(t), e: r(t + d) }; t += d; };
place('n0', 0); place('n1', 0.55);
const JUMPS = [];
for (const [id, lab] of [['n2', 'DAY 3'], ['n3', 'WEEK 2'], ['n4', 'MONTH 6'], ['n5', 'YEAR 3'], ['n6', 'YEAR 10']]) { t += 0.5; JUMPS.push({ t: r(t), label: lab }); place(id, 0.95); }
place('n7', 2.6);
const END = r(t + 0.6), total = r(END + 3.2);
// absolute word times
const W = {}; for (const [id, ws] of Object.entries(WORDS)) W[id] = ws.map(([w, a, b]) => ({ w, a: r(V[id].s + a), b: r(V[id].s + b) }));
const wt = (id, i) => W[id][Math.min(i, W[id].length - 1)];
// ---- captions: 2–4 words, key word in yellow ----
const CH = {
  n0: [['ON DAY ONE,', 3, 'ONE'], ['NOBODY EVEN', 2], ['LOOKED UP.', 2, 'UP.'], ['BY YEAR TEN...', 3, 'TEN...'], ['THERE WAS', 2], ['NOBODY LEFT', 2, 'NOBODY'], ['TO LOOK.', 2, 'LOOK.']],
  n1: [['HERE\'S WHAT', 2], ['REALLY HAPPENS', 2, 'REALLY'], ['IF THE RAIN', 3, 'RAIN'], ['NEVER STOPS.', 2, 'NEVER']],
  n2: [['DAY THREE.', 2, 'THREE.'], ['THE DRAINS', 2, 'DRAINS'], ['GIVE UP.', 2], ['EVERY STREET', 2], ['BECOMES A SLOW,', 3], ['BROWN RIVER.', 2, 'RIVER.']],
  n3: [['WEEK TWO.', 2, 'TWO.'], ['THE POWER DIES.', 3, 'DIES.'], ['AND IN THE DARK,', 4, 'DARK,'], ['YOU HEAR IT...', 3], ['THE WATER', 2, 'WATER'], ['IS CLIMBING', 2, 'CLIMBING'], ['THE STAIRS.', 2, 'STAIRS.']],
  n4: [['MONTH SIX.', 2, 'SIX.'], ['ROOFTOPS TURN', 2], ['INTO VILLAGES.', 2, 'VILLAGES.'], ['A DRY MATCH', 3, 'MATCH'], ['IS WORTH MORE', 3], ['THAN GOLD.', 2, 'GOLD.']],
  n5: [['YEAR THREE.', 2, 'THREE.'], ['CHILDREN ARE BORN', 3, 'CHILDREN'], ['WHO HAVE NEVER', 3, 'NEVER'], ['SEEN THE SUN.', 3, 'SUN.']],
  n6: [['YEAR TEN.', 2, 'TEN.'], ['ONE MORNING...', 2], ['THE SOUND', 2], ['STOPS.', 1, 'STOPS.']],
  n7: [['AND THAT\'S WHEN', 3], ['THE REAL PROBLEM', 3, 'PROBLEM'], ['BEGINS.', 1, 'BEGINS.']],
};
const CAPS = [];
for (const [id, chunks] of Object.entries(CH)) {
  const nw = chunks.reduce((s, c) => s + c[1], 0); if (nw !== W[id].length) console.warn('WARN word count', id, nw, W[id].length);
  let i = 0;
  chunks.forEach((c, k) => { const a = wt(id, i).a, next = k < chunks.length - 1 ? wt(id, i + c[1]).a : V[id].e + 0.35; CAPS.push({ text: c[0], hl: c[2] || '', a: r(a - 0.04), b: r(next - 0.02), words: c[1] }); i += c[1]; });
}
// key word times
const w0 = (id, i) => wt(id, i).a;
const T = {
  ff: [w0('n0', 7), w0('n0', 10)],                // flash-forward to the sun on "By year ten..."
  title: [V.n1.s - 0.1, V.n1.e + 0.45],
  dies: w0('n3', 4),                              // "dies"
  dark: w0('n3', 6),
  water: w0('n3', 12),
  match: w0('n4', 8),
  gold: w0('n4', 12),
  sky: w0('n5', 5),
  stop: w0('n6', 6),                              // "stops"
  stopEnd: V.n6.e,
  lower: V.n6.e + 0.4,
  end: END,
};
// ---- shots: cut every 1.5–3 s ----
const S = [];
const sh = (a, b, o) => S.push(Object.assign({ a: r(a), b: r(b) }, o));
const J = JUMPS.map((j) => j.t);
sh(0, w0('n0', 3) - 0.05, { img: 'a_hook_city', act: 'city', cam: [[0.5, 0.55, 1.0], [0.5, 0.6, 1.12]], wide: 1 });
sh(w0('n0', 3) - 0.05, T.ff[0], { img: 'a_hook_city', act: 'city', cam: [[0.5, 0.86, 1.45], [0.5, 0.86, 1.6]], close: 1 });
sh(T.ff[0], T.ff[1], { img: 'f_sun', act: 'ff', cam: [[0.45, 0.4, 1.25], [0.45, 0.42, 1.4]], norain: 1 });
sh(T.ff[1], V.n0.e + 0.25, { img: 'a_hook_city', act: 'empty', cam: [[0.5, 0.6, 1.15], [0.5, 0.62, 1.0]], wide: 1 });
sh(V.n0.e + 0.25, J[0], { img: 'a_hook_city', act: 'city', cam: [[0.5, 0.82, 1.3], [0.5, 0.84, 1.5]], medium: 1, title: 1 });
// DAY 3 — street
sh(J[0], w0('n2', 4), { img: 'b_street', act: 'street', cam: [[0.5, 0.7, 1.0], [0.5, 0.72, 1.1]], wl: [0.965, 0.94] });
sh(w0('n2', 4), w0('n2', 8), { img: 'b_street', act: 'street', cam: [[0.5, 0.86, 1.4], [0.5, 0.86, 1.5]], wl: [0.94, 0.91], medium: 1 });
sh(w0('n2', 8), J[1], { img: 'b_street', act: 'street', cam: [[0.5, 0.82, 1.55], [0.5, 0.81, 1.6]], wl: [0.91, 0.87], close: 1 });
// WEEK 2 — stairwell (tensest)
sh(J[1], T.dies - 0.15, { img: 'c_stairs', act: 'stairs', cam: [[0.5, 0.75, 1.1], [0.5, 0.76, 1.2]], pos: [0.5, 0.95], wtr: [0.985, 0.985] });
sh(T.dies - 0.15, T.dark + 0.9, { img: 'c_stairs', act: 'stairs', cam: [[0.5, 0.77, 1.55], [0.5, 0.77, 1.6]], pos: [0.5, 0.95], wtr: [0.985, 0.98], close: 1 });
sh(T.dark + 0.9, T.water, { img: 'c_stairs', act: 'stairs', cam: [[0.5, 0.82, 1.6], [0.5, 0.82, 1.6]], pos: [0.5, 0.95], wtr: [0.98, 0.975], face: 1 });
sh(T.water, J[2], { img: 'c_stairs', act: 'stairs', cam: [[0.5, 0.7, 1.05], [0.5, 0.66, 1.2]], pos: [0.5, 0.95, 0.5, 0.78], wtr: [0.98, 0.86], steps: 1 });
// MONTH 6 — roof village
sh(J[2], w0('n4', 6), { img: 'd_roofs', act: 'roofs', cam: [[0.5, 0.7, 1.0], [0.48, 0.72, 1.1]] });
sh(w0('n4', 6), T.gold, { img: 'd_roofs', act: 'roofs', cam: [[0.47, 0.84, 1.45], [0.47, 0.84, 1.55]], match: 1 });
sh(T.gold, J[3], { img: 'd_roofs', act: 'roofs', cam: [[0.47, 0.8, 1.6], [0.47, 0.8, 1.6]], match: 1, close: 1 });
// YEAR 3 — canal village
sh(J[3], T.sky - 0.1, { img: 'e_village', act: 'boat', cam: [[0.55, 0.72, 1.0], [0.56, 0.76, 1.15]] });
sh(T.sky - 0.1, J[4], { img: 'e_village', act: 'boat', cam: [[0.6, 0.86, 1.55], [0.6, 0.85, 1.6]], close: 1 });
// YEAR 10 — the rain stops
sh(J[4], T.stop + 0.9, { img: 'f_sun', act: 'sun', cam: [[0.5, 0.7, 1.05], [0.5, 0.68, 1.15]] });
sh(T.stop + 0.9, V.n7.s - 0.2, { img: 'f_sun', act: 'sun', cam: [[0.5, 0.86, 1.45], [0.5, 0.85, 1.6]], hood: 1 });
sh(V.n7.s - 0.2, END, { img: 'f_sun', act: 'sun', cam: [[0.5, 0.84, 1.6], [0.5, 0.84, 1.6]], hood: 1, close: 1, final: 1 });
sh(END, total, { card: 1 });
const COUNT = [{ t: 0, label: 'DAY 1' }, ...JUMPS];
const TL = { dur: total, shots: S, caps: CAPS, T, counter: COUNT, lightning: [0.35, w0('n0', 4), V.n1.s + 1.6, J[1] + 0.5].map(r) };
fs.writeFileSync('work/data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';\nwindow.TL=' + JSON.stringify(TL) + ';');
console.log('total', total, 'shots', S.length, 'stop', r(T.stop), 'jumps', J.join(','));

// ---------------- audio (all free / synthesized) ----------------
const SFX = '../../bo-and-ob/sfx/';
const stop = T.stop + 0.05;
// rain: two filtered noise layers + a little water texture
ff(['-f', 'lavfi', '-i', `anoisesrc=d=${total}:c=pink:a=0.6:r=44100:seed=5`, '-f', 'lavfi', '-i', `anoisesrc=d=${total}:c=white:a=0.35:r=44100:seed=9`, '-filter_complex', '[0:a]highpass=f=300,lowpass=f=5200[a];[1:a]highpass=f=3500,lowpass=f=9000,tremolo=f=11:d=0.25[b];[a][b]amix=inputs=2:normalize=0,aformat=channel_layouts=stereo[o]', '-map', '[o]', 'work/rain.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=3.5:c=brown:a=1:r=44100', '-af', 'lowpass=f=170,afade=t=in:d=0.06,afade=t=out:st=0.5:d=3,volume=4', 'work/thunder.wav']);
ff(['-f', 'lavfi', '-i', `aevalsrc='0.5*sin(2*PI*55*t)+0.35*sin(2*PI*82.4*t)+0.2*sin(2*PI*110*t)':s=44100:d=${total}`, '-af', 'tremolo=f=0.4:d=0.5,lowpass=f=300,aformat=channel_layouts=stereo', 'work/drone.wav']);
ff(['-f', 'lavfi', '-i', `aevalsrc='0.9*sin(2*PI*48*t)*exp(-9*mod(t,0.75))':s=44100:d=7`, '-af', 'lowpass=f=200,aformat=channel_layouts=stereo', 'work/pulse.wav']);
ff(['-f', 'lavfi', '-i', "aevalsrc='0.6*sin(2*PI*(1500-900*t)*t)*exp(-40*t)':s=44100:d=0.25", 'work/drip.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=0.25:c=white:a=0.9:r=44100', '-af', 'highpass=f=2500,afade=t=out:st=0.03:d=0.2', 'work/strike.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=1.6:c=pink:a=0.4:r=44100', '-af', 'lowpass=f=900,afade=t=in:d=0.2,afade=t=out:st=0.8:d=0.8', 'work/flame.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=8:c=brown:a=0.15:r=44100', '-af', 'lowpass=f=400', 'work/room.wav']);
// voice track (normalize clips first, then lay out)
const va = [], vf = [], vin = [];
Object.entries(V).forEach(([id, q], k) => { ff(['-i', `work/voice/${id}.wav`, '-af', 'loudnorm=I=-16:TP=-2:LRA=11', '-ar', '44100', `work/voice/${id}_ln.wav`]); va.push('-i', `work/voice/${id}_ln.wav`); vf.push(`[${k}:a]aformat=channel_layouts=stereo,adelay=${Math.round(q.s * 1000)}|${Math.round(q.s * 1000)}[v${k}]`); vin.push(`[v${k}]`); });
vf.push(`${vin.join('')}amix=inputs=${vin.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total}[o]`);
ff([...va, '-filter_complex', vf.join(';'), '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'work/voice_all.wav']);
// bed: rain + water texture + drone, all cut to near-silence at "stops"
const args = ['-i', 'work/voice_all.wav', '-i', 'work/rain.wav', '-stream_loop', '-1', '-i', SFX + 'water.mp3', '-i', 'work/drone.wav'];
const f = [];
f.push('[0:a]asplit=2[voice][key]');
f.push(`[1:a]volume='if(lt(t,${stop}),0.5,0.0)':eval=frame,afade=t=in:d=0.05[rn]`);
f.push(`[2:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:${total},volume='if(lt(t,${stop}),0.25,0)':eval=frame[wt]`);
f.push(`[3:a]volume='if(lt(t,${stop}),0.10,0)*min(1,t/2)':eval=frame[dr]`);
f.push(`[rn][wt][dr]amix=inputs=3:normalize=0,asetpts=N/SR/TB[bed0]`);
f.push('[bed0][key]sidechaincompress=threshold=0.03:ratio=5:attack=25:release=450[bed]');
let k = 4; const ex = [];
const add = (file, at, vol, extra = '') => { args.push('-i', file); const ms = Math.max(0, Math.round(at * 1000)); f.push(`[${k}:a]aresample=44100,aformat=channel_layouts=stereo${extra},volume=${vol},adelay=${ms}|${ms}[x${k}]`); ex.push(`[x${k}]`); k++; };
for (const L of TL.lightning) add('work/thunder.wav', L + 0.2, 0.75);
for (const j of JUMPS) { add(SFX + 'portal.mp3', j.t - 0.15, 0.55, ',atrim=0:1.2,afade=t=out:st=0.8:d=0.4'); add(SFX + 'impact.mp3', j.t + 0.25, 0.35, ',atrim=0:1.5'); }
add('work/pulse.wav', J[1] + 0.3, 0.35); // heartbeat-like pulse in the stairwell
add(SFX + 'click.mp3'.replace('click.mp3', 'knock.mp3'), T.dies, 0.25, ',atrim=0:0.4');
add('work/strike.wav', T.match + 0.05, 0.6); add('work/flame.wav', T.match + 0.15, 0.4);
add('work/room.wav', stop, 0.5, `,afade=t=in:d=0.4,apad=whole_dur=${total}`);
for (const d of [0.7, 1.9, 3.1, 4.6]) add('work/drip.wav', stop + d, 0.35);
add(SFX + 'impact.mp3', END + 0.15, 0.4, ',atrim=0:1.5');
f.push(`[voice][bed]${ex.join('')}amix=inputs=${2 + ex.length}:normalize=0:duration=first,afade=t=out:st=${total - 0.8}:d=0.8,alimiter=limit=0.95[out]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[out]', '-t', String(total), '-ar', '44100', '-c:a', 'pcm_s16le', 'work/premix.wav'], { stdio: 'inherit' });
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'work/premix.wav', '-af', 'loudnorm=I=-16.5:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'work/premix.wav', '-af', `loudnorm=I=-16.5:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'work/mix.wav']);
console.log('mixed', dur('work/mix.wav'));
