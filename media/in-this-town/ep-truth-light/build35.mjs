// 33-38 s retention cut of the truth-light episode: same takes, same shots, tighter order.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const ORDER = [['c05', 0.3], ['c06', 0.6], ['c07', 0.4], ['c08', 0.2], ['c01', 1.4], ['c09', 0.6], ['c10', 0.4], ['c11', 0.6], ['c12', 0.45], ['c13', 0.3], ['c33', 1.4], ['c34', 0.6], ['c35', 0.5], ['c45', 2.0]];
const V = {}; let t = 0;
for (const [k, g] of ORDER) { t += g; const d = dur(`voice/${k}.wav`); V[k] = { s: +t.toFixed(3), e: +(t + d).toFixed(3) }; t += d; }
const total = +(V.c45.s + 1.45).toFixed(2);
for (let i = 1; i <= 45; i++) { const k = 'c' + String(i).padStart(2, '0'); if (!V[k]) V[k] = { s: 1000 + i * 5, e: 1001 + i * 5 }; }
fs.writeFileSync('data35.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';');
console.log('total', total);
const fr = (k, f) => V[k].s + (V[k].e - V[k].s) * f, s_ = (k) => V[k].s;
const S = [];
for (const a of [s_('c08') - 0.05, fr('c01', 0.78), fr('c12', 0.55), fr('c35', 0.45)]) S.push(['ding.wav', a, 0.45], ['glow.wav', a, 0.35]);
for (const k of ['c06', 'c11', 'c34']) S.push(['dud.wav', s_(k) - 0.05, 0.5]);
S.push(['stamp.wav', fr('c13', 0.7), 0.7]);
const args = [], f = [], mix = []; let n = 0;
const st = 'aresample=44100,aformat=channel_layouts=stereo', ms = (x) => Math.max(0, Math.round(x * 1000));
for (const [k] of ORDER) { args.push('-i', `voice/${k}_ln.wav`); f.push(`[${n}:a]${st},adelay=${ms(V[k].s)}|${ms(V[k].s)}[v${n}]`); mix.push(`[v${n}]`); n++; }
for (const [file, at, v] of S) { args.push('-i', file); f.push(`[${n}:a]${st},volume=${v},adelay=${ms(at)}|${ms(at)}[x${n}]`); mix.push(`[x${n}]`); n++; }
f.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,apad=whole_dur=${total},atrim=0:${total}[fg]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[fg]', '-ar', '44100', '-c:a', 'pcm_s16le', 'fg35.wav']);
ff(['-i', 'fg35.wav', '-i', 'music_ln.wav', '-filter_complex', `[1:a]aformat=channel_layouts=stereo,atrim=0:${total},afade=t=out:st=${total - 1.2}:d=1.2[mu];[0:a][mu]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[o]`, '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'premix35.wav']);
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'premix35.wav', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'premix35.wav', '-af', `loudnorm=I=-17:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'mix35.wav']);
console.log('mixed', dur('mix35.wav'));
