// Back-faces episode: voice chain -> timeline (data.js) -> sfx + official theme mix.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
fs.mkdirSync('voice', { recursive: true });
const N = 29, id = (i) => 'c' + String(i).padStart(2, '0');
const chain = (src, dst) => ff(['-i', src, '-af', `asetrate=24000*0.91,aresample=44100,atempo=0.99,bass=g=3:f=120,${TRIM}`, dst]);
for (let i = 0; i < N; i++) chain(`narr_raw/${String(i).padStart(3, '0')}.wav`, `voice/${id(i + 1)}.wav`);
for (let i = 0; i < 6; i++) chain(`narr_new/${String(i).padStart(3, '0')}.wav`, `voice/d${i + 1}.wav`);
// gaps: polite line -> 0.3 s beat -> whip turn -> truth (≈0.85 s); scene changes ≈0.6 s
const G = { c01: 0.2, c02: 0.5, c03: 0.25, c04: 0.6, c05: 0.85, c06: 0.7, c07: 0.85, c08: 0.8, c09: 0.85, c10: 0.8, c11: 0.85, c12: 0.8, c13: 0.5, c14: 0.5,
  c15: 0.8, c16: 0.85, c17: 0.8, c18: 0.5, c19: 1.0, c20: 0.5, c21: 0.9, c22: 0.4, c23: 0.9, c24: 0.85, c25: 0.9, c26: 0.7, c27: 0.6, c28: 0.8, c29: 1.1 };
Object.assign(G, { d1: 0.5, d2: 0.4, d3: 0.4, d4: 0.9, d5: 0.4, d6: 0.4 });
const ORDER = 'c01 c02 c03 d1 d2 c04 c05 c06 c07 c08 c09 c10 c11 c12 c13 c14 c15 c16 c17 c18 c19 c20 c21 d3 c23 c24 d4 d5 c25 c26 c27 c28 d6 c29'.split(' ');
const V = {}; let t = 0;
for (const k of ORDER) { t += G[k]; const d = dur(`voice/${k}.wav`); V[k] = { s: +t.toFixed(3), e: +(t + d).toFixed(3) }; t += d; }
const total = +(t + 2.6).toFixed(2);
fs.writeFileSync('data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V, C: {} }) + ';');
console.log('total', total);
// ---- sfx ----
const SFXD = '../../bo-and-ob/sfx/';
ff(['-f', 'lavfi', '-i', "aevalsrc='0.5*sin(2*PI*1568*t)*exp(-6*t)+0.35*sin(2*PI*2349*t)*exp(-8*t)':s=44100:d=0.9", '-af', 'aformat=channel_layouts=stereo', 'ding.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=0.35:c=pink:a=0.9:r=44100', '-af', 'bandpass=f=1800:w=2500,afade=t=in:d=0.12,afade=t=out:st=0.15:d=0.2,aformat=channel_layouts=stereo', 'whip.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=0.35:c=brown:a=1:r=44100', '-af', 'lowpass=f=500,afade=t=in:d=0.005,afade=t=out:st=0.05:d=0.3,aformat=channel_layouts=stereo', 'thud.wav']);
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=1.6:c=brown:a=0.8:r=44100', '-af', 'lowpass=f=300,tremolo=f=24:d=0.9,afade=t=in:d=0.3,afade=t=out:st=1:d=0.6,aformat=channel_layouts=stereo', 'purr.wav']);
ff(['-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*(300+200*sin(2*PI*3*t))*t)':s=44100:d=2.2", '-af', 'afade=t=out:st=1.6:d=0.6,aformat=channel_layouts=stereo', 'dizzy.wav']);
const S = [];
const wh = (pid) => V[pid].e + 0.3;
for (const [p, tr] of [['c04', 'c05'], ['c06', 'c07'], ['c08', 'c09'], ['c10', 'c11'], ['c15', 'c16']]) { S.push(['whip.wav', wh(p), 0.7], ['ding.wav', V[tr].s + 0.35, 0.55]); }
S.push(['whip.wav', V.d1.s + 1.2, 0.6], ['whip.wav', V.d2.s + 0.6, 0.6], ['whip.wav', V.d4.s + 0.8, 0.6], ['whip.wav', V.d5.s + 1.8, 0.6], ['ding.wav', V.d6.s + 0.3, 0.5], ['whip.wav', V.c03.s - 0.25, 0.6], ['whip.wav', V.c26.s + 0.5, 0.6], ['ding.wav', V.c27.s + 0.6, 0.55], ['ding.wav', V.c28.s + 0.3, 0.55]);
S.push(['ding.wav', V.c19.s + 0.3, 0.5], ['ding.wav', V.c20.s + 0.3, 0.5], ['whip.wav', V.c23.e + 0.3, 0.6], ['ding.wav', V.c24.s + 0.25, 0.55], ['purr.wav', V.c23.s + 0.6, 0.6]);
for (let k = 0; k < 6; k++) S.push(['whip.wav', V.c17.s + 0.3 + k * Math.max(0.18, 0.5 - k * 0.06), 0.35]);
S.push(['dizzy.wav', V.c18.s, 0.4], ['thud.wav', V.c18.s + 1.25, 0.7], ['thud.wav', V.c18.s + 1.3, 0.6]);
S.push([SFXD + 'impact.mp3', V.c14.s + 0.3, 0.4], ['thud.wav', V.c12.s + 0.8, 0.4], ['thud.wav', V.c12.s + 1.3, 0.4], [SFXD + 'creak.mp3', V.c07.s + 1.2, 0.35]);
const args = [], f = [], mix = []; let k = 0;
const st = 'aresample=44100,aformat=channel_layouts=stereo', ms = (x) => Math.max(0, Math.round(x * 1000));
for (const [vid, q] of Object.entries(V)) { ff(['-i', `voice/${vid}.wav`, '-af', 'loudnorm=I=-17:TP=-2:LRA=11', '-ar', '44100', `voice/${vid}_ln.wav`]); args.push('-i', `voice/${vid}_ln.wav`); f.push(`[${k}:a]${st},adelay=${ms(q.s)}|${ms(q.s)}[v${k}]`); mix.push(`[v${k}]`); k++; }
for (const [file, at, v] of S) { if (at > total) continue; args.push('-i', file); f.push(`[${k}:a]${st},volume=${v},adelay=${ms(at)}|${ms(at)}[x${k}]`); mix.push(`[x${k}]`); k++; }
f.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,apad=whole_dur=${total},atrim=0:${total}[fg]`);
// official theme, looped once with a 3 s crossfade, ~20 dB under the voice, faded at the end
args.push('-i', '../music/in-this-town-theme.mp3', '-i', '../music/in-this-town-theme.mp3');
f.push(`[${k}:a]${st}[m1];[${k + 1}:a]${st}[m2];[m1][m2]acrossfade=d=3:c1=tri:c2=tri,atrim=0:${total}[mraw]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[fg]', '-ar', '44100', '-c:a', 'pcm_s16le', 'fg.wav', '-map', '[mraw]', '-ar', '44100', '-c:a', 'pcm_s16le', 'music_raw.wav'], { stdio: 'inherit' });
ff(['-i', 'music_raw.wav', '-af', `loudnorm=I=-37:TP=-9:LRA=11`, '-ar', '44100', 'music_ln.wav']);
ff(['-i', 'fg.wav', '-i', 'music_ln.wav', '-filter_complex', `[1:a]aformat=channel_layouts=stereo,apad=whole_dur=${total},atrim=0:${total},afade=t=out:st=${total - 1.5}:d=1.5[mu];[0:a][mu]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[o]`, '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'premix.wav']);
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'premix.wav', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'premix.wav', '-af', `loudnorm=I=-17:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'mix.wav']);
console.log('mixed', dur('mix.wav'));
