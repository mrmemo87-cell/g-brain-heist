// usage: node render.mjs timeline.json stills t1,t2,...  |  node render.mjs timeline.json video out.mp4
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
const [,, tlPath, mode, arg] = process.argv;
const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
const dir = path.dirname(path.resolve(tlPath));
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('file://' + path.join(dir, 'page.html'));
await page.evaluate(t => window.load(t), tl);
if (mode === 'stills') {
  for (const t of arg.split(',').map(Number)) {
    await page.evaluate(t => window.draw(t), t);
    await page.screenshot({ path: path.join(dir, `still_${t}.jpg`), type: 'jpeg', quality: 85 });
  }
} else {
  const fps = 30, N = Math.round(tl.dur * fps);
  const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', arg], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    await page.evaluate(t => window.draw(t), i / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log('frame', i, '/', N);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
}
await browser.close();
