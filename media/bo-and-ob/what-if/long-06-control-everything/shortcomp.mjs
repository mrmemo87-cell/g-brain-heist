// Vertical Shorts (1080x1920) from the no-subtitle frames: 4:3 centre crop in the middle, title on top, big subtitles below,
// the strongest line as a 2 s hook up front, and a 2 s end card. Audio cut from mix.wav to match.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const dir = path.dirname(new URL(import.meta.url).pathname);
const D = JSON.parse(fs.readFileSync(path.join(dir, 'data.js'), 'utf8').replace(/^window\.EP=/, '').replace(/;\s*$/, ''));
const SUBS = JSON.parse(fs.readFileSync(path.join(dir, 'subs.js'), 'utf8').replace(/^window\.SUBS=/, '').replace(/;\s*$/, ''));
const SH = JSON.parse(fs.readFileSync(path.join(dir, 'shorts.json'), 'utf8'));
const font = 'data:font/woff2;base64,' + fs.readFileSync(path.join(dir, 'fonts/fredoka.woff2')).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.setContent(`<html><head><style>@font-face{font-family:Fredoka;src:url(${font}) format('woff2');font-weight:600}html,body{margin:0;background:#000}text{font-family:Fredoka;font-weight:600}</style></head><body><svg id="s" width="1080" height="1920" viewBox="0 0 1080 1920"></svg></body></html>`);
await page.evaluate(() => document.fonts.load('600 40px Fredoka'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, txt, size, col) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${col}" stroke="#05040f" stroke-width="${Math.round(size / 4.5)}" paint-order="stroke" stroke-linejoin="round">${esc(txt)}</text>`;
const words = (ws, size) => ws.map((w) => `<tspan fill="${w.hl ? '#ffd54d' : '#ffffff'}">${esc(w.w)}</tspan>`).join(' ');
for (const sh of SH) {
  const out = path.join(dir, 'shorts', sh.name); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const segs = sh.segs, END = 2.0; let k = 0; const audio = [];
  const total = segs.reduce((q, [a, b]) => q + b - a, 0) + END;
  for (const [a, b] of segs) {
    audio.push([a, b]);
    for (let i = Math.round(a * 30); i < Math.round(b * 30); i++) {
      const t = i / 30, src = path.join(dir, 'frames_ns', String(i).padStart(5, '0') + '.jpg');
      const img = 'data:image/jpeg;base64,' + fs.readFileSync(src).toString('base64');
      const c = SUBS.find((q) => t >= q.a && t < q.b);
      let cap = '';
      if (c) { const len = c.words.reduce((q, w) => q + w.w.length + 1, 0), size = len > 24 ? 64 : 76; const lines = [[]]; let L = 0;
        for (const w of c.words) { if (L + w.w.length > 20 && lines[lines.length - 1].length) { lines.push([]); L = 0; } lines[lines.length - 1].push(w); L += w.w.length + 1; }
        cap = lines.map((ln, j) => `<text x="540" y="${1500 + j * size * 1.15}" font-size="${size}" text-anchor="middle" stroke="#05040f" stroke-width="${Math.round(size / 4.5)}" paint-order="stroke" stroke-linejoin="round">${words(ln)}</text>`).join(''); }
      const svg = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1440"/><stop offset="1" stop-color="#06050f"/></linearGradient><clipPath id="cp"><rect x="0" y="520" width="1080" height="810" rx="0"/></clipPath></defs><rect width="1080" height="1920" fill="url(#bg)"/>`
        + `<g clip-path="url(#cp)"><image href="${img}" x="-180" y="520" width="1440" height="810"/></g>`
        + T(540, 300, sh.title[0], 78, '#ffffff') + T(540, 400, sh.title[1], 78, '#ffd54d') + cap;
      await page.evaluate((s) => { document.getElementById('s').innerHTML = s; }, svg);
      await page.screenshot({ path: path.join(out, String(k++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
  }
  const endsvg = `<rect width="1080" height="1920" fill="#08071a"/>` + T(540, 840, 'WATCH THE FULL VIDEO', 70, '#ffd54d') + T(540, 960, 'What If You Could', 58, '#ffffff') + T(540, 1040, 'Control Everything?', 58, '#ffffff') + T(540, 1150, 'on this channel', 44, '#9aa0b5');
  await page.evaluate((s) => { document.getElementById('s').innerHTML = s; }, endsvg);
  for (let i = 0; i < END * 30; i++) await page.screenshot({ path: path.join(out, String(k++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  // audio: the matching slices of the final mix, short crossfade-free cuts with tiny fades, then silence for the end card
  const parts = audio.map(([a, b], i) => `[0:a]atrim=${a.toFixed(3)}:${b.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=${(b - a - 0.08).toFixed(3)}:d=0.08[p${i}]`);
  const fc = parts.join(';') + `;anullsrc=r=44100:cl=stereo,atrim=0:${END}[e];${audio.map((_, i) => `[p${i}]`).join('')}[e]concat=n=${audio.length + 1}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-i', path.join(out, '%05d.jpg'), '-i', path.join(dir, 'mix.wav'), '-filter_complex', fc.replace(/\[0:a\]/g, '[1:a]'), '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.join(dir, 'shorts', sh.name + '.mp4')]);
  console.log(sh.name, total.toFixed(2));
}
await browser.close();
