// Voice chain -> timeline (data.js) -> SFX + quiet upbeat bed -> mix.wav at -14 LUFS. Run inside this folder.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
const rows = fs.readFileSync('narr.txt', 'utf8').split('\n').filter((l) => l.trim()).map((l) => l.split('|'));
fs.mkdirSync('voice', { recursive: true });
rows.forEach((r, i) => ff(['-i', `narr_raw/${String(i).padStart(3, '0')}.wav`, '-af', `asetrate=24000*0.91,aresample=44100,atempo=1.04,bass=g=3:f=120,${TRIM}`, `voice/n${String(i + 1).padStart(2, '0')}.wav`]));
// gaps: the script's own pause column, kept short for a fast Short
const V = {}; let t = 0.3;
rows.forEach((r, i) => { const id = 'n' + String(i + 1).padStart(2, '0'), d = dur(`voice/${id}.wav`); V[id] = { s: +t.toFixed(3), e: +(t + d).toFixed(3) }; t += d + Math.max(0.12, +r[1] * 0.9); });
const total = +(t + 0.9).toFixed(2);
fs.writeFileSync('data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';');
console.log('total', total);
const at = (id, f) => V[id].s + f * (V[id].e - V[id].s);
const S = [];
const cue = (name, time, v) => S.push([name, time, v]);
for (const id of Object.keys(V)) cue('pop', V[id].s + 0.02, 0.45);
for (const id of ['n03', 'n05', 'n07', 'n09', 'n15', 'n19', 'n22', 'n26', 'n27']) cue('whoosh', V[id].s - 0.12, 0.5);
for (const [id, f] of [['n03', 0.72], ['n04', 0.7], ['n05', 0.72], ['n14', 0.82], ['n19', 0.45], ['n12', 0.6], ['n09', 0.72]]) cue('buzz', at(id, f), 0.45);
for (const [id, f] of [['n02', 0.6], ['n08', 0.6], ['n14', 0.3], ['n19', 0.85], ['n25', 0.72]]) cue('ding', at(id, f), 0.5);
for (let i = 0; i < 3; i++) cue('ding', at('n26', 0.05 + i * 0.3) + 0.25, 0.5);
for (let i = 0; i < 3; i++) cue('pop', at('n07', 0.35 + i * 0.18), 0.5);
for (let i = 0; i < 5; i++) cue('pop', at('n10', 0.3 + i * 0.12), 0.45);
for (const f of [0.05, 0.38, 0.78]) cue('pop', at('n20', f), 0.55);
cue('pop', at('n01', 0.5), 0.5); cue('slam', at('n15', 0.62), 0.8); cue('scratch', at('n16', 0.35), 0.6);
cue('meow', at('n22', 0.55), 0.5); cue('yawn', V.n25.s + 0.2, 0.6); cue('pop', at('n27', 0.5), 0.5);
const FILES = { pop: 'pop.wav', whoosh: 'whoosh.wav', buzz: 'buzz.wav', ding: 'ding2.wav', slam: '../../bo-and-ob/sfx/impact.mp3', scratch: 'scratch.wav', meow: 'meow.wav', yawn: 'yawn.wav' };
const args = [], f = [], mix = []; let k = 0;
const st = 'aresample=44100,aformat=channel_layouts=stereo', ms = (x) => Math.max(0, Math.round(x * 1000));
for (const [id, q] of Object.entries(V)) { args.push('-i', `voice/${id}.wav`); f.push(`[${k}:a]loudnorm=I=-16:TP=-2:LRA=11,${st},adelay=${ms(q.s)}|${ms(q.s)}[v${k}]`); mix.push(`[v${k}]`); k++; }
for (const [name, a, v] of S) { args.push('-i', FILES[name]); f.push(`[${k}:a]${st},volume=${v},adelay=${ms(a)}|${ms(a)}[x${k}]`); mix.push(`[x${k}]`); k++; }
f.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,apad,atrim=0:${total}[fg]`);
// quiet upbeat bed, looped, ~20 dB under the voice, fades in/out
args.push('-stream_loop', '-1', '-i', 'bed.wav');
f.push(`[${k}:a]${st},atrim=0:${total},loudnorm=I=-36:TP=-10:LRA=11,${st},afade=t=in:d=0.6,afade=t=out:st=${total - 1.2}:d=1.2[mu]`);
f.push(`[fg][mu]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[out]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[out]', '-ar', '44100', '-c:a', 'pcm_s16le', 'premix.wav'], { stdio: 'inherit' });
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'premix.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'premix.wav', '-af', `loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'mix.wav']);
console.log('mixed', S.length, 'sfx');
