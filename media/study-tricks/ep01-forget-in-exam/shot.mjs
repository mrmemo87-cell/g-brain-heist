import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('pageerror', (e) => console.error('PAGEERR', e.message));
await p.goto('file://' + process.cwd() + '/thumb.html'); await p.evaluate(() => document.fonts.ready); await p.evaluate(() => window.drawThumb());
await p.screenshot({ path: 'thumb_raw.png' }); await b.close();
