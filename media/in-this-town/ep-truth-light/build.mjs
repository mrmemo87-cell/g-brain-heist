// Truth-light episode: voice chain -> timeline (data.js) -> synth sfx + official theme mix (-17 LUFS).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
fs.mkdirSync('voice', { recursive: true });
const N = 45, id = (i) => 'c' + String(i).padStart(2, '0');
for (let i = 0; i < N; i++) ff(['-i', `narr_raw/${String(i).padStart(3, '0')}.wav`, '-af', `asetrate=24000*0.91,aresample=44100,atempo=0.99,bass=g=3:f=120,${TRIM}`, `voice/${id(i + 1)}.wav`]);
const G = {}; for (let i = 1; i <= N; i++) G[id(i)] = 0.32;
Object.assign(G, { c01: 0.2, c02: 0.7, c03: 0.25, c04: 0.5, c05: 0.6, c06: 0.55, c07: 0.4, c08: 0.25, c09: 0.7, c10: 0.35, c11: 0.5, c12: 0.45, c13: 0.3, c14: 0.7, c15: 0.4, c16: 0.45, c17: 0.3,
  c18: 0.7, c19: 0.3, c20: 0.45, c21: 0.4, c22: 0.5, c23: 0.3, c24: 0.75, c25: 0.4, c26: 0.7, c27: 0.6, c28: 0.35, c29: 0.3, c30: 0.7, c31: 0.55, c32: 0.4, c33: 0.75, c34: 0.55, c35: 0.4,
  c36: 0.7, c37: 1.0, c38: 0.6, c39: 0.5, c40: 0.4, c41: 0.4, c42: 0.6, c43: 0.9, c44: 0.4, c45: 0.9 });
const V = {}; let t = 0;
for (let i = 1; i <= N; i++) { const k = id(i); t += G[k]; const d = dur(`voice/${k}.wav`); V[k] = { s: +t.toFixed(3), e: +(t + d).toFixed(3) }; t += d; }
const total = +(t + 2.6).toFixed(2);
fs.writeFileSync('data.js', 'window.EP=' + JSON.stringify({ fps: 30, total, V }) + ';');
console.log('total', total);
// ---- sfx (synthesized) ----
const syn = (name, src, af) => ff(['-f', 'lavfi', '-i', src, '-af', af + ',aformat=channel_layouts=stereo', name]);
syn('ding.wav', "aevalsrc='0.5*sin(2*PI*1568*t)*exp(-5*t)+0.3*sin(2*PI*2349*t)*exp(-7*t)+0.15*sin(2*PI*3136*t)*exp(-9*t)':s=44100:d=1.2", 'afade=t=in:d=0.005');
syn('glow.wav', "aevalsrc='0.25*sin(2*PI*523*t)+0.18*sin(2*PI*659*t)+0.14*sin(2*PI*784*t)':s=44100:d=1.6", 'afade=t=in:d=0.25,afade=t=out:st=0.6:d=1.0,lowpass=f=2500');
syn('dud.wav', "aevalsrc='0.6*sin(2*PI*(180-90*t)*t)*exp(-6*t)':s=44100:d=0.6", 'lowpass=f=900');
syn('clap.wav', 'anoisesrc=d=0.08:c=white:a=0.9:r=44100', 'bandpass=f=1500:w=2000,afade=t=out:st=0.01:d=0.07');
syn('down.wav', "aevalsrc='0.5*sin(2*PI*(220*exp(-2.5*t))*t)':s=44100:d=1.4", 'afade=t=out:st=0.9:d=0.5');
syn('stamp.wav', 'anoisesrc=d=0.3:c=brown:a=1:r=44100', 'lowpass=f=600,afade=t=in:d=0.004,afade=t=out:st=0.04:d=0.25');
syn('gasp.wav', 'anoisesrc=d=0.6:c=pink:a=0.5:r=44100', 'bandpass=f=1800:w=1600,afade=t=in:d=0.25,afade=t=out:st=0.3:d=0.3');
syn('crickets.wav', "aevalsrc='0.08*sin(2*PI*4200*t)*(gt(sin(2*PI*14*t),0.6))*(gt(sin(2*PI*0.9*t),0.2))':s=44100:d=6", 'afade=t=in:d=0.5,afade=t=out:st=5:d=1');
const fr = (k, f) => V[k].s + (V[k].e - V[k].s) * f, s_ = (k) => V[k].s;
const S = [];
const LITS = [fr('c01', 0.78), s_('c08') - 0.05, fr('c12', 0.55), fr('c16', 0.6), fr('c22', 0.45), fr('c22', 0.85), fr('c25', 0.35), s_('c29') - 0.15, fr('c32', 0.35), fr('c35', 0.45), fr('c38', 0.7), fr('c39', 0.5), fr('c40', 0.5), fr('c41', 0.5), s_('c44') + 0.6];
for (const a of LITS) S.push(['ding.wav', a, 0.45], ['glow.wav', a, 0.35]);
for (let k = 0; k < 6; k++) S.push(['ding.wav', s_('c42') + k * 0.25, 0.18]);
for (const k of ['c06', 'c11', 'c20', 'c31', 'c34']) S.push(['dud.wav', s_(k) - 0.05, 0.5]);
S.push(['dud.wav', s_('c15') - 0.05, 0.5], ['gasp.wav', s_('c15') + 0.4, 0.5], ['stamp.wav', fr('c13', 0.7), 0.7], ['down.wav', s_('c26') + 0.3, 0.6]);
for (let k = 0; k < 10; k++) S.push(['clap.wav', s_('c17') + 0.35 + k * 0.13 + (k % 3) * 0.02, 0.35]);
S.push(['crickets.wav', s_('c37'), 0.5], ['crickets.wav', s_('c39') - 0.3, 0.35]);
const args = [], f = [], mix = []; let k = 0;
const st = 'aresample=44100,aformat=channel_layouts=stereo', ms = (x) => Math.max(0, Math.round(x * 1000));
for (const [vid, q] of Object.entries(V)) { ff(['-i', `voice/${vid}.wav`, '-af', 'loudnorm=I=-17:TP=-2:LRA=11', '-ar', '44100', `voice/${vid}_ln.wav`]); args.push('-i', `voice/${vid}_ln.wav`); f.push(`[${k}:a]${st},adelay=${ms(q.s)}|${ms(q.s)}[v${k}]`); mix.push(`[v${k}]`); k++; }
for (const [file, at, v] of S) { if (at > total) continue; args.push('-i', file); f.push(`[${k}:a]${st},volume=${v},adelay=${ms(at)}|${ms(at)}[x${k}]`); mix.push(`[x${k}]`); k++; }
f.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,apad=whole_dur=${total},atrim=0:${total}[fg]`);
args.push('-i', '../music/in-this-town-theme.mp3', '-i', '../music/in-this-town-theme.mp3');
f.push(`[${k}:a]${st}[m1];[${k + 1}:a]${st}[m2];[m1][m2]acrossfade=d=3:c1=tri:c2=tri,atrim=0:${total}[mraw]`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', f.join(';'), '-map', '[fg]', '-ar', '44100', '-c:a', 'pcm_s16le', 'fg.wav', '-map', '[mraw]', '-ar', '44100', '-c:a', 'pcm_s16le', 'music_raw.wav'], { stdio: 'inherit' });
ff(['-i', 'music_raw.wav', '-af', 'loudnorm=I=-37:TP=-9:LRA=11', '-ar', '44100', 'music_ln.wav']);
ff(['-i', 'fg.wav', '-i', 'music_ln.wav', '-filter_complex', `[1:a]aformat=channel_layouts=stereo,apad=whole_dur=${total},atrim=0:${total},afade=t=out:st=${total - 1.5}:d=1.5[mu];[0:a][mu]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[o]`, '-map', '[o]', '-ar', '44100', '-c:a', 'pcm_s16le', 'premix.wav']);
const err = spawnSync('ffmpeg', ['-hide_banner', '-i', 'premix.wav', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr.toString();
const m = JSON.parse(err.slice(err.lastIndexOf('{')));
ff(['-i', 'premix.wav', '-af', `loudnorm=I=-17:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`, '-ar', '44100', '-c:a', 'pcm_s16le', 'mix.wav']);
console.log('mixed', dur('mix.wav'));
