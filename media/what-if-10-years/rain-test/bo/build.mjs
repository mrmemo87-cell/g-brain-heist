// Narration chain -> shot timeline around the narration -> data.js -> audio mix (narration, ducked rain, score, thunder).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
fs.mkdirSync('voice', { recursive: true });
const N = 7, V = {};
for (let i = 0; i < N; i++) ff(['-i', `narr_raw/${String(i).padStart(3, '0')}.wav`, '-af', `asetrate=24000*0.91,aresample=44100,atempo=0.93,bass=g=3:f=120,${TRIM}`, `voice/n${i + 1}.wav`]);
const d = (i) => dur(`voice/n${i}.wav`);
const at = (id, s) => { V[id] = { s: +s.toFixed(3), e: +(s + d(id.slice(1))).toFixed(3) }; return V[id]; };
const r = (x) => +x.toFixed(2);
// ---- shots (2–3 s each), anchored to the narration ----
const S = [];
const shot = (a, b, o) => { S.push(Object.assign({ a: r(a), b: r(b) }, o)); return r(b); };
let t = 0;
t = shot(0, 3.0, { img: 'e1', act: 'roof', cam: [[0.5, 0.5, 1.0], [0.46, 0.55, 1.08]], px: 0.36, py: 0.86, h: 0.24, rain: 1, mist: 0.25, ang: 0.3 });
at('n1', 3.15);
t = shot(t, V.n1.s + 2.4, { img: 'e1', act: 'roof', cam: [[0.3, 0.64, 1.25], [0.33, 0.66, 1.32]], walk: [3.0, V.n1.s + 2.3, 0.1, 0.3], px: 0.3, py: 0.88, h: 0.26, rain: 1, mist: 0.2, ang: 0.3 });
t = shot(t, t + 2.3, { img: 'e1', act: 'roof', cam: [[0.31, 0.7, 2.1], [0.31, 0.69, 2.25]], px: 0.3, py: 0.88, h: 0.26, rain: 1.1, ang: 0.3, pull: [t + 0.4, t + 2.0], drips: 0 });
const r3 = t; t = shot(t, Math.max(V.n1.e + 1.3, t + 2.1), { img: 'e1', act: 'roof', cam: [[0.3, 0.71, 3.3], [0.3, 0.7, 3.6]], px: 0.3, py: 0.88, h: 0.26, rain: 1.2, ang: 0.3 });
const L1 = r3 + 0.55;
at('n2', t + 0.4);
const w1 = t; t = shot(t, t + 2.5, { img: 'e2', act: 'win', cam: [[0.45, 0.5, 1.0], [0.45, 0.5, 1.07]], px: 0.36, py: 1.22, h: 0.72, rain: 0.35, ang: 0.15, glass: 1, lights: [[0.975, 0.36, 320, 0.4]] });
const w2 = t; t = shot(t, Math.max(V.n2.e + 0.2, t + 2.4), { img: 'e2', act: 'win', close: 1, cam: [[0.5, 0.6, 1.6], [0.5, 0.6, 1.72]], px: 0.42, py: 1.3, h: 0.8, rain: 0.35, ang: 0.15, glass: 1, fog: [w2 + 0.2, w2 + 2.2, 0.57, 0.4, 0.07], lights: [[0.975, 0.36, 320, 0.4]] });
const L2 = w2 + 1.45;
t = shot(t, t + 2.0, { img: 'e3', cam: [[0.35, 0.86, 2.6], [0.35, 0.82, 2.8]], rise: [0.92, 0.5], rain: 1.2, ang: 0.2 });
at('n3', t + 0.25);
t = shot(t, t + 2.5, { img: 'e3', act: 'street', cam: [[0.45, 0.55, 1.05], [0.47, 0.56, 1.12]], px: 0.28, dx: 0.06, py: 0.72, wl: 0.645, h: 0.3, rain: 1.25, ang: 0.2, ripples: 0.62, mist: 0.15 });
const s2 = t; t = shot(t, Math.max(V.n3.e + 0.5, t + 2.4), { img: 'e3', act: 'street', cam: [[0.4, 0.6, 1.8], [0.42, 0.6, 1.9]], px: 0.35, dx: 0.02, py: 0.72, wl: 0.645, h: 0.3, face: -0.35, look: [-0.7, 0.2], rain: 1.25, ang: 0.2, ripples: 0.62, crate: [s2 + 0.1, s2 + 3.0, 0.62, 0.24, 0.66, 0.9] });
at('n4', t + 0.35);
const s3 = t; t = shot(t, V.n4.e + 1.0, { img: 'e3', act: 'street', close: 1, cam: [[0.37, 0.47, 3.1], [0.37, 0.46, 3.45]], px: 0.37, dx: 0, py: 0.72, wl: 0.645, h: 0.3, face: 0.1, look: [0, -0.9], rain: 1.4, ang: 0.2 });
const L3 = s3 + 1.0;
const c0 = t; t = shot(t, t + 2.5, { card: [['1 WEEK LATER', 120, '#ffd34d']] });
at('n5', c0 + 0.45);
const h1 = t; t = shot(t, t + 2.9, { img: 'e4', act: 'shelter', cam: [[0.45, 0.55, 1.05], [0.42, 0.56, 1.12]], px: 0.25, py: 0.8, h: 0.3, rain: 0.9, ang: 0.25, mist: 0.2, drips: 1, lights: [[0.39, 0.64, 300, 0.55]] });
at('n6', h1 + 0.6);
at('n7', V.n6.e + 0.7);
const h2 = t; t = shot(t, t + 2.7, { img: 'e4', act: 'shelter', cam: [[0.27, 0.62, 2.5], [0.27, 0.6, 2.7]], px: 0.25, py: 0.8, h: 0.3, rain: 0.9, ang: 0.25, drips: 1, up: [h2 + 0.9, h2 + 1.9], lights: [[0.39, 0.64, 300, 0.55]] });
const h3 = t; t = shot(t, Math.max(V.n7.e + 2.0, t + 3.2), { img: 'e4', act: 'shelter', cam: [[0.32, 0.6, 1.7], [0.58, 0.5, 1.0]], px: 0.25, py: 0.8, h: 0.3, rain: 0.9, ang: 0.25, mist: 0.25, up: [h3 - 1, h3], lights: [[0.39, 0.64, 300, 0.55]] });
const total = r(t);
const TL = {
  dur: total, shots: S, lightning: [1.3, L1, L2, L3, h3 + 1.6].map(r),
  labels: [{ text: 'DAY 1', a: 3.0, b: c0 - 0.1 }, { text: 'WEEK 1', a: h1 + 0.4, b: total - 0.9 }],
  titles: [{ lines: [['WHAT IF IT NEVER STOPPED', 86], ['RAINING FOR', 86], ['10 YEARS?', 140, '#ffd34d']], a: 0.2, b: 2.9 }],
  caps: [
    { text: 'Day one. It starts like any other rainy morning.', a: V.n1.s, b: V.n1.e + 0.3 },
    { text: 'By lunch, every drain in the city is full.', a: V.n2.s, b: V.n2.e + 0.3 },
    { text: 'By night, the streets have turned into rivers.', a: V.n3.s, b: V.n3.e + 0.3 },
    { text: 'And the rain... doesn\'t stop.', a: V.n4.s, b: V.n4.e + 0.4 },
    { text: 'The second floors are gone.', a: V.n6.s, b: V.n6.e + 0.4 },
    { text: 'And this is only the beginning.', a: V.n7.s, b: V.n7.e + 0.8 },
  ].map((c) => ({ text: c.text, a: r(c.a), b: r(c.b) })),
};
fs.writeFileSync('data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';\nwindow.TL=' + JSON.stringify(TL) + ';');
console.log('total', total, 'shots', S.length, 'lightning', TL.lightning.join(','));
// ---- audio ----
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=3.5:c=brown:a=1:r=44100', '-af', 'lowpass=f=180,afade=t=in:d=0.08,afade=t=out:st=0.6:d=2.9,volume=4', 'thunder.wav']);
const va = [], vf = [], vin = [];
let k = 0;
for (const [id, q] of Object.entries(V)) { ff(['-i', `voice/${id}.wav`, '-af', 'loudnorm=I=-17:TP=-2:LRA=11', '-ar', '44100', `voice/${id}_ln.wav`]); va.push('-i', `voice/${id}_ln.wav`); vf.push(`[${k}:a]aformat=channel_layouts=stereo,adelay=${Math.round(q.s * 1000)}|${Math.round(q.s * 1000)}[v${k}]`); vin.push(`[v${k}]`); k++; }
vf.push(`${vin.join('')}amix=inputs=${vin.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total}[o]`);
ff([...va, '-filter_complex', vf.join(';'), '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'voice_all.wav']);
const args = ['-i', 'voice_all.wav', '-i', 'rain_long.wav', '-i', '../audio/score.mp3'], f = [];
f.push(`[0:a]asplit=2[voice][key]`);
f.push(`[1:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:${total},volume=0.3,afade=t=in:d=0.6[rain0]`);
f.push(`[rain0][key]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=500[rain]`);
f.push(`[2:a]aresample=44100,aformat=channel_layouts=stereo,apad=whole_dur=${total},atrim=0:${total},volume=0.12[score]`);
k = 3; const th = [];
for (const L of TL.lightning) { args.push('-i', 'thunder.wav'); const ms = Math.round((L + 0.18) * 1000); f.push(`[${k}:a]aformat=channel_layouts=stereo,volume=0.7,adelay=${ms}|${ms}[t${k}]`); th.push(`[t${k}]`); k++; }
f.push(`[voice][rain][score]${th.join('')}amix=inputs=${3 + th.length}:normalize=0:duration=first,afade=t=in:d=0.3,afade=t=out:st=${total - 1.2}:d=1.2,alimiter=limit=0.95[out]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[out]', '-ar', '44100', '-c:a', 'pcm_s16le', 'premix.wav'], { stdio: 'inherit' });
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'premix.wav', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'premix.wav', '-af', `loudnorm=I=-17:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'mix.wav']);
console.log('mixed');
