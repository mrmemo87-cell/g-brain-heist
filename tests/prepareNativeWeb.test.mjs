import test from 'node:test';
import assert from 'node:assert/strict';
import { shipsInApp } from '../scripts/prepare-native-web.mjs';

test('native app bundle keeps everything the app loads', () => {
  for (const kept of [
    'index.html',
    'assets/index-abc123.js',
    'admission-tests/admission-test.html',
    'admission-tests/pools/stage7.json',
    'components/Biology/biology_ch3_extraction_delimiter_clean/biology_ch3_questions.json',
    'components/Biology/biology_ch3_extraction_delimiter_clean/images/ch3_q033_9700_s19_qp_12_10.png',
    'cambridge-tests/Biology/enzymes.html',
  ]) assert.equal(shipsInApp(kept), true, kept);
});

test('native app bundle drops sources, answer keys, reports and source maps', () => {
  for (const dropped of [
    'admission-tests/source/',
    'admission-tests/source/stage 9/GE_9_test_answers.pdf',
    'assets/index-abc123.js.map',
    'components/Biology/biology_ch3_extraction_delimiter_clean/biologyCh3Questions.ts',
    'components/Biology/biology_ch3_extraction_delimiter_clean/CROP_REPORT.json',
    'components/Biology/README.md',
    'cambridge-tests/Biology/[CH1] 9700 BIOLOGY P1.pdf',
  ]) assert.equal(shipsInApp(dropped), false, dropped);
});

test('native app pages fit between the system bars and cannot zoom or pan sideways', async () => {
  const { nativeHtml, NATIVE_VIEWPORT } = await import('../scripts/prepare-native-web.mjs');
  const web = '<head><meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" /></head>';
  const app = nativeHtml(web);
  assert.match(app, new RegExp(`content="${NATIVE_VIEWPORT}"`));
  assert.doesNotMatch(app, /viewport-fit=cover/);
  assert.match(app, /user-scalable=no/);
  assert.equal(nativeHtml('<p>no viewport</p>'), '<p>no viewport</p>');
});

test('the Paper app bundle keeps only the app code and the pages it links to', async () => {
  const { shipsInPaperApp, flavorFrom } = await import('../scripts/prepare-native-web.mjs');
  for (const kept of ['index.html', 'assets/', 'assets/PaperApp-abc123.js', 'assets/scanWorker-abc.js', 'icons/', 'icons/icon-192.png', 'logo.png', 'privacy.html', 'delete-account.html'])
    assert.equal(shipsInPaperApp(kept), true, kept);
  for (const dropped of ['assets/index-abc123.js.map', 'components/', 'components/Biology/x.json', 'sounds/', 'BRAINS.svg', 'city_map.svg', 'pricing.html', 'ielts-prep.html', 'sw.js', 'admission-tests/'])
    assert.equal(shipsInPaperApp(dropped), false, dropped);
  assert.equal(flavorFrom(['node', 'script', '--flavor', 'paper'], {}), 'paper');
  assert.equal(flavorFrom(['node', 'script'], { BH_APP_FLAVOR: 'paper' }), 'paper');
  assert.equal(flavorFrom(['node', 'script'], {}), 'main');
});

test('the IELTS app bundle keeps the app code, IELTS files, Blaze and the pages it links to', async () => {
  const { shipsInIeltsApp, flavorFrom } = await import('../scripts/prepare-native-web.mjs');
  for (const kept of ['index.html', 'assets/', 'assets/IeltsHome-abc123.js', 'icons/', 'icons/icon-192.png', 'logo.png', 'BRAINS-loader.webp',
    'ielts/', 'ielts/lessons/', 'ielts/lessons/x.json', 'ielts/mocks/mock-2/listening.mp3', 
    'sounds/', 'sounds/mascot/', 'sounds/mascot/cheer.mp3', 'retention/', 'retention/heist-companion-v1.webp',
    'privacy.html', 'terms.html', 'refund.html', 'delete-account.html'])
    assert.equal(shipsInIeltsApp(kept), true, kept);
  for (const dropped of ['assets/index-abc123.js.map', 'components/', 'components/Biology/x.json', 'sounds/bg.mp3', 'sounds/arena/', 'mascot/', 'mascot/brains-heist-blaze.glb', 'mascot/brains-heist-neon-cat.glb',
    'retention/gulla-prototype-v1.glb', 'BRAINS.svg', 'city_map.svg', 'pricing.html', 'ielts-prep.html', 'sw.js', 'admission-tests/', 'arabic-kids/', 'arabic-kids/book/1/index.html',
    'cambridge-tests/', 'media/', 'media/ads/x.mp4', 'teacher-pack.html'])
    assert.equal(shipsInIeltsApp(dropped), false, dropped);
  assert.equal(flavorFrom(['node', 'script', '--flavor', 'ielts'], {}), 'ielts');
  assert.equal(flavorFrom(['node', 'script'], { BH_APP_FLAVOR: 'IELTS' }), 'ielts');
  assert.equal(flavorFrom(['node', 'script', '--flavor', 'brainsheist'], {}), 'main');
});
