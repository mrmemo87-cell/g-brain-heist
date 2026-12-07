// node render_range.mjs <from_s> <to_s> <outdir> [workers]  -> frames of the long video (no subtitles) for a time range
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const [a, b, out, w] = process.argv.slice(2); const W = +(w || 4);
const url = 'file://' + path.join(dir, 'scene.html') + '?nosubs=1';
const browser = await chromium.launch();
fs.mkdirSync(path.join(dir, out), { recursive: true });
const i0 = Math.round(+a * 30), i1 = Math.round(+b * 30);
await Promise.all(Array.from({ length: W }, async (_, k) => {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.error('PAGEERR', e.message));
  await p.goto(url); await p.evaluate(() => window.ready);
  for (let i = i0 + k; i < i1; i += W) { const f = path.join(dir, out, String(i).padStart(5, '0') + '.jpg'); if (fs.existsSync(f)) continue; await p.evaluate((t) => window.renderAt(t), i / 30); await p.screenshot({ path: f, type: 'jpeg', quality: 92 }); }
}));
await browser.close();
console.log('range', a, b, i1 - i0);
