import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', (e) => console.error('PAGEERR', e.message));
await p.goto('file://' + process.cwd() + '/page.html'); await p.evaluate(() => window.ready);
const r = await p.evaluate(() => window.PILLSCAN());
console.log('chunks', r.length, 'max width', Math.max(...r.map((c) => c.width)), 'over 960:', r.filter((c) => c.width > 960).length);
for (const c of r.filter((c) => c.width > 860 || c.size < 62)) console.log(c.id, c.size, c.width, c.words);
await b.close();
