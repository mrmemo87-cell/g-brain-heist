// Last Person on Earth — voice chain -> word timing -> timeline (work/data.js) -> cue sheet (work/cues.json) -> mix.py.
// node build.mjs            real build (needs narr/000..054.wav)
// node build.mjs --fake     placeholder timing (2.5 words/s) to preview shots before the narration lands
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const FAKE = process.argv.includes('--fake');
const ff = (a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a.map(String)]);
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const r3 = (x) => +(+x).toFixed(3);
const LINES = fs.readFileSync('lines.txt', 'utf8').trim().split('\n').map((l) => { const [ex, pause, ...t] = l.split('|'); return { pause: +pause, text: t.join('|').trim() }; });
const id = (i) => 'l' + String(i + 1).padStart(2, '0');
fs.mkdirSync('work/voice', { recursive: true }); fs.mkdirSync('work/plates', { recursive: true });
// ---- plates: upscale 2.5x with lanczos + light sharpen (placeholder grey if a plate has not landed yet) ----
const NAMES = [...fs.readFileSync('gen.py', 'utf8').matchAll(/"(\d\d_[a-z_]+)":/g)].map((m) => m[1]);
for (const nm of NAMES) {
  const src = `img/${nm}.png`, dst = `work/plates/${nm}.jpg`;
  if (fs.existsSync(src)) { if (!fs.existsSync(dst) || fs.statSync(dst).mtimeMs < fs.statSync(src).mtimeMs || fs.readFileSync(dst).length < 20000) ff(['-i', src, '-vf', 'scale=2280:-1:flags=lanczos,unsharp=5:5:0.6', '-q:v', '2', dst]); }
  else if (!fs.existsSync(dst)) ff(['-f', 'lavfi', '-i', 'color=c=0x55606e:s=2280x1280', '-vf', `drawbox=y=1100:w=2280:h=180:color=0x3a3f48:t=fill,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='${nm}':x=60:y=60:fontsize=72:fontcolor=white`, '-frames:v', '1', '-q:v', '4', dst]);
}
// ---- voice ----
const TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
const TEMPO = +(process.env.TEMPO || 0.88);
const V = {}, WD = {};
const words = (s) => s.split(/\s+/).filter(Boolean);
let t = 2.5;
if (FAKE) {
  LINES.forEach((L, i) => { const ws = words(L.text), d = ws.length / 2.5; t += i ? 0.35 + L.pause : 0; V[id(i)] = { s: r3(t), e: r3(t + d) }; WD[id(i)] = ws.map((w, k) => ({ w, a: r3(t + k / 2.5), b: r3(t + (k + 0.8) / 2.5) })); t += d; });
} else {
  LINES.forEach((L, i) => {
    const src = `narr/${String(i).padStart(3, '0')}.wav`, dst = `work/voice/${id(i)}.wav`;
    const chain = id(i) === 'l19'
      ? `asetrate=24000*1.16,aresample=44100,atempo=${(TEMPO / 1.16 * 1.1).toFixed(3)},highpass=f=450,lowpass=f=3200,acompressor=threshold=-20dB:ratio=6:attack=5:release=60,volume=1.4,${TRIM}`
      : `asetrate=24000*0.91,aresample=44100,atempo=${TEMPO},bass=g=3:f=120,${TRIM}`;
    ff(['-i', src, '-af', chain, dst]);
  });
  if (!fs.existsSync('work/words.json') || process.env.REWORDS) execFileSync('python3', ['words.py'], { stdio: 'inherit', env: { ...process.env, HF_HUB_DISABLE_XET: '1' } });
  const ASR = JSON.parse(fs.readFileSync('work/words.json', 'utf8'));
  LINES.forEach((L, i) => {
    const k = id(i), d = dur(`work/voice/${k}.wav`); t += i ? (+(process.env.GAP0 || 0.5)) + L.pause * (+(process.env.GAPK || 1.4)) : 0; V[k] = { s: r3(t), e: r3(t + d) };
    // align script words to ASR words by cumulative character fraction
    const sw = words(L.text), aw = ASR[k].filter((x) => x[0].replace(/[^a-z0-9]/gi, '').length);
    const cum = (arr) => { const tot = arr.reduce((q, x) => q + x.length, 0) || 1; let c = 0; return arr.map((x) => { const f = c / tot; c += x.length; return [f, c / tot]; }); };
    const sc = cum(sw.map((w) => w.replace(/[^a-z0-9]/gi, '') || 'x')), ac = cum(aw.map((x) => x[0].replace(/[^a-z0-9]/gi, '')));
    const at = (f, end) => { if (!aw.length) return f * d; for (let j = 0; j < aw.length; j++) { const [f0, f1] = ac[j]; if (f <= f1 + 1e-9) { const u = (f - f0) / Math.max(1e-6, f1 - f0); return aw[j][1] + Math.max(0, Math.min(1, u)) * (aw[j][2] - aw[j][1]); } } return aw[aw.length - 1][2]; };
    WD[k] = sw.map((w, j) => ({ w, a: r3(t + at(sc[j][0])), b: r3(t + at(sc[j][1])) }));
    t += d;
  });
}
fs.writeFileSync('work/data.js', 'window.EP=' + JSON.stringify({ V, WD }) + ';');
// ---- evaluate the shot plan for timing + sound cues ----
const H = { es: (t, a, b) => 0, lerp: (a, b, u) => a + (b - a) * u, seg: () => 0, n: (v) => (+v).toFixed(1), glow() {}, bigText() {}, rng: () => () => 0.5, PI: Math.PI, BO: () => '', stars() {}, flies() {} };
const src = fs.readFileSync('shots.js', 'utf8');
const MAKE = new Function(...Object.keys(H), src + '\nreturn MAKE;')(...Object.values(H));
const P = MAKE(V, WD);
console.log('total', P.dur, 'shots', P.shots.length, 'avg shot', (P.dur / P.shots.length).toFixed(2), 'caps', P.caps.length);
const bad = P.shots.filter((s) => s.b - s.a < 0.5); if (bad.length) console.warn('SHORT SHOTS', bad.map((s) => `${s.img}@${s.a}(${(s.b - s.a).toFixed(2)})`).join(' '));
const long = P.shots.filter((s) => s.b - s.a > 5.5); if (long.length) console.warn('LONG SHOTS', long.map((s) => `${s.img}@${s.a}(${(s.b - s.a).toFixed(2)})`).join(' '));
const cues = { dur: P.dur, V, voice: FAKE ? null : Object.keys(V).map((k) => [`work/voice/${k}.wav`, V[k].s]), sfx: P.sfx, amb: P.amb, mus: P.mus, T: P.T,
  quiet: [[P.T.quiet0 ?? 0, P.T.quiet1 ?? 0]] };
fs.writeFileSync('work/cues.json', JSON.stringify(cues));
if (!FAKE) execFileSync('python3', ['mix.py'], { stdio: 'inherit' });
