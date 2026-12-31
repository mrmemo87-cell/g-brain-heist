// IELTS interface languages: English, Russian, Arabic (Visual & UX Bible 1.37.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ieltsMessages } from '../src/i18n/ielts/messages.js';
import { ieltsIsolate, ieltsTranslate, ieltsTranslateKnown } from '../src/i18n/ielts/translate.js';
import { IELTS_LANGUAGE_CHOICE_OPEN, IELTS_LEARNER_ROUTE_LOCK, isIeltsLearnerPath, isIeltsLearnerRoute } from '../src/i18n/ielts/routes.js';

const read = (file: string) => fs.readFileSync(file, 'utf8');
const placeholders = (text: string) => [...new Set(text.match(/\{(\w+)\}/g) ?? [])].sort().join(',');
const entries = Object.entries(ieltsMessages) as [string, { ru: string; ar: string }][];

test('every sentence exists in Russian and Arabic, with the same values put in', () => {
  assert.ok(entries.length >= 130);
  for (const [en, { ru, ar }] of entries) {
    assert.ok(ru.trim() && ar.trim(), `empty translation: ${en}`);
    assert.equal(placeholders(ru), placeholders(en), `Russian values differ: ${en}`);
    assert.equal(placeholders(ar), placeholders(en), `Arabic values differ: ${en}`);
    assert.doesNotMatch(ru, /[\u0600-\u06FF]/, `Arabic letters in Russian: ${en}`);
    assert.doesNotMatch(ar, /[\u0400-\u04FF]/, `Russian letters in Arabic: ${en}`);
    assert.equal(ru, ru.trim()); assert.equal(ar, ar.trim());
    // A sentence that ends in English ends in the translation too.
    if (/[.?!…]$/.test(en) && !/ no\.$/.test(en)) { assert.match(ru, /[.?!…]$/, `Russian lost its ending: ${en}`); assert.match(ar, /[.؟!…]$/, `Arabic lost its ending: ${en}`); }
  }
});

test('sentences longer than a label are really translated, not copied', () => {
  for (const [en, { ru, ar }] of entries) {
    if (en.split(' ').length < 3) continue;
    assert.match(ru, /[\u0400-\u04FF]/, `not Russian: ${en}`);
    assert.match(ar, /[\u0600-\u06FF]/, `not Arabic: ${en}`);
  }
});

test('English is the sentence itself; an unknown message is shown as it came', () => {
  assert.equal(ieltsTranslate('en', 'Pay by card'), 'Pay by card');
  assert.equal(ieltsTranslate('ru', 'Pay by card'), 'Оплатить картой');
  assert.equal(ieltsTranslate('ar', 'Pay by card'), 'ادفع بالبطاقة');
  assert.equal(ieltsTranslateKnown('ru', 'Checkout failed with status 500'), 'Checkout failed with status 500');
  assert.equal(ieltsTranslateKnown('ru', 'Purchase cancelled.'), 'Покупка отменена.');
});

test('in Arabic a price or a name stays in one piece; other languages are untouched', () => {
  assert.equal(ieltsIsolate('ar', '$34.50'), '\u2066$34.50\u2069');
  assert.equal(ieltsIsolate('ar', '3 أشهر'), '\u20683 أشهر\u2069');
  assert.equal(ieltsIsolate('ru', '$34.50'), '$34.50');
  assert.equal(ieltsIsolate('en', '$34.50'), '$34.50');
  assert.equal(ieltsTranslate('ar', '{price} a month', { price: '$11.50' }), '\u2066$11.50\u2069 شهريًا');
  assert.equal(ieltsTranslate('ru', '{price} a month', { price: '$11.50' }), '$11.50 в месяц');
  assert.equal(ieltsTranslate('en', 'Renews on {date}.', { date: '29 March 2027' }), 'Renews on 29 March 2027.');
});

test('learner pages are never translated word by word; staff pages keep the portal translation', () => {
  for (const path of ['/ielts', '/ielts/course', '/ielts/course/:unitId', '/ielts/reading/:setId', '/ielts/account', '/ielts/account/deleted', '/ielts/apply-prime', '/ielts/mocks', '/ielts/journey']) {
    assert.equal(isIeltsLearnerRoute(path), true, path);
  }
  for (const path of ['/ielts/programme', '/ielts/admin', '/ielts/reviews', '/ielts/exams/manage', '/ielts/mocks/marking', '/', '/ielts-prep', undefined]) {
    assert.equal(isIeltsLearnerRoute(path), false, String(path));
  }
  assert.deepEqual(IELTS_LEARNER_ROUTE_LOCK, { lang: 'en', dir: 'ltr', 'data-no-interface-translation': 'true' });
  const index = read('index.tsx');
  assert.match(index, /\{\.\.\.\(isIeltsLearnerRoute\(route\.path\) \? IELTS_LEARNER_ROUTE_LOCK : \{\}\)\}/);
  const layer = read('src/components/AppLocalizationLayer.tsx');
  assert.match(layer, /'\[data-no-interface-translation="true"\]'/, 'the page layer still honours the lock');
  // Every staff route named in the lock list exists.
  for (const path of read('src/i18n/ielts/routes.ts').match(/'\/ielts\/[^']+'/g) ?? []) assert.ok(index.includes(`path: ${path}`), `no such route: ${path}`);
});

test('the language choice is open to every learner, now that every learner page is translated', () => {
  assert.equal(IELTS_LANGUAGE_CHOICE_OPEN, true);
  assert.match(read('src/pages/ielts/IeltsAccount.tsx'), /\{languageChoice && <LanguageCard \/>\}/);
});

test('translated pages: Account, the page after deletion, and Prime', () => {
  for (const file of ['src/pages/ielts/IeltsAccount.tsx', 'src/pages/ielts/IeltsAccountDeleted.tsx', 'src/pages/ielts/IeltsPrime.tsx']) {
    const source = read(file);
    assert.match(source, /export default withIeltsLocale\(/, file);
    // No sentence is left as plain text between tags.
    const bare = (source.match(/>\s*[A-Z][a-z]+(?: [A-Za-z’',.]+){1,}\s*</g) ?? []).filter((m) => !/IELTS Prime|Brains Heist/.test(m));
    assert.deepEqual(bare, [], `${file} has untranslated text`);
  }
  const shell = read('src/components/ielts/student/IeltsStudentShell.tsx');
  assert.match(shell, /\{\.\.\.\(locale\.localized \? localeAttributes\(locale\) : \{\}\)\}/);
});

test('messages that come from the payment services are in the catalogue', () => {
  const known = new Set(Object.keys(ieltsMessages));
  const billing = read('services/ieltsPrimeBillingService.ts') + read('src/native/playBilling.ts') + read('services/ieltsAccountService.ts');
  for (const message of ['Please sign in with Google before checkout.', 'Checkout failed — please try again.', 'Could not reach Brains Heist. Check your connection and try again.', 'Please sign in first.', 'Purchase cancelled.', 'Google Play could not complete the purchase. Please try again.', 'Google Play did not return a purchase. Please try again.', 'Your account could not be deleted. Check your connection and try again.']) {
    assert.ok(billing.includes(`'${message}'`), `the service no longer says: ${message}`);
    assert.ok(known.has(message), `not translated: ${message}`);
  }
});

test('one price everywhere: US dollars by card, no payment by transfer and no som prices', () => {
  assert.equal(fs.existsSync('src/components/ielts/IeltsLocalPayment.tsx'), false);
  const prime = read('src/pages/ielts/IeltsPrime.tsx');
  assert.doesNotMatch(prime, /LocalPayment|local transfer|MBank/i);
  assert.match(prime, /Pay by card in US dollars\. Your access opens as soon as the payment goes through\./);
  for (const key of Object.keys(ieltsMessages)) assert.doesNotMatch(key, /transfer|som\b|MBank|Elsom|Dengi/i, `transfer wording left in the catalogue: ${key}`);
  const landing = read('public/ielts-prep.html');
  assert.doesNotMatch(landing, /MBank|сом<|в сомах|переводом/i, 'the landing page offers no transfer and no som prices');
  assert.doesNotMatch(landing, /<s>\$\d+<\/s>/, 'no struck-through price on the landing page');
  for (const price of ['$14.50', '$34.50', '$99.50']) {
    assert.equal(landing.split(`<div class="price ru"><b>${price}</b>`).length, 2, `Russian landing price ${price}`);
    assert.equal(landing.split(`<div class="price en"><b>${price}</b>`).length, 2, `English landing price ${price}`);
  }
  const emails = read('supabase/functions/ielts_learner_email_dispatcher/index.ts');
  assert.match(emails, /const price = "\$14\.50 в месяц";/);
  assert.doesNotMatch(emails, /переводом \$\{bank\}|около 1 270 сом/);
});

test('after deleting an account the learner sees a page that needs no sign-in', () => {
  const account = read('src/pages/ielts/IeltsAccount.tsx');
  assert.match(account, /window\.location\.replace\(`\/ielts\/account\/deleted\?how=\$\{how\}`\)/);
  assert.match(read('index.tsx'), /\{ path: '\/ielts\/account\/deleted', element: <Suspense fallback=\{<IeltsBootScreen \/>\}><IeltsAccountDeleted \/><\/Suspense> \}/);
});

test('step 2: the four practice pages are translated and their test material stays English', () => {
  for (const page of ['ReadingPractice', 'ListeningPractice', 'WritingPractice', 'SpeakingPractice']) {
    const source = read(`src/pages/ielts/${page}.tsx`);
    assert.match(source, new RegExp(`export default withIeltsLocale\\(${page}\\);`), page);
    const bare = (source.match(/>\s*[A-Z][a-z]+(?: [A-Za-z’',.]+){1,}\s*</g) ?? []);
    assert.deepEqual(bare, [], `${page} has untranslated text`);
  }
  const screens = ['reading/IeltsReadingTask', 'reading/IeltsReadingResult', 'listening/IeltsListeningTask', 'writing/IeltsWritingTask', 'writing/IeltsWritingDone', 'speaking/IeltsSpeakingTask'];
  for (const screen of screens) {
    const source = read(`src/components/ielts/${screen}.tsx`);
    assert.match(source, /\{\.\.\.pageAttributes\}/, `${screen} carries the page language`);
    assert.match(source, /\{\.\.\.ENGLISH_CONTENT\}/, `${screen} marks test material as English`);
    assert.match(source, /i18n\/ielts\/IeltsLocaleContext'/, `${screen} reads the language from the light module`);
    const bare = (source.match(/>\s*[A-Z][a-z]+(?: [A-Za-z’',.]+){1,}\s*</g) ?? []).filter((m) => !/You should say/.test(m));
    assert.deepEqual(bare, [], `${screen} has untranslated text`);
  }
  // The passage, the question, the answers and the learner's own writing read left to right inside an Arabic page.
  assert.match(read('src/i18n/ielts/IeltsLocaleContext.tsx'), /ENGLISH_CONTENT = \{ lang: 'en', dir: 'ltr', translate: 'no' \}/);
  assert.match(read('src/components/ielts/reading/IeltsReadingTask.tsx'), /className="rd-passage ielts-passage notranslate" \{\.\.\.ENGLISH_CONTENT\}/);
  assert.match(read('src/components/ielts/writing/IeltsWritingTask.tsx'), /lang="en"\s+dir="ltr"\s+value=\{answer\}/);
  // The words of the test itself are never translated.
  assert.match(read('src/components/ielts/reading/IeltsReadingTask.tsx'), /const TRUE_FALSE_LABEL = 'True · False · Not given';/);
  // The light module must not pull in the app's language provider.
  assert.doesNotMatch(read('src/i18n/ielts/IeltsLocaleContext.tsx'), /LanguageContext/);
});

test('counts are written so that no language needs plural forms', () => {
  assert.equal(ieltsTranslate('ru', 'Your {n} mistakes', { n: 3 }), 'Ваши ошибки: 3');
  assert.equal(ieltsTranslate('ru', '{correct} right. {wrong} to look at.', { correct: 3, wrong: 3 }), 'Верно: 3. Нужно разобрать: 3.');
  assert.equal(ieltsTranslate('en', 'Unanswered questions: {n}.', { n: 1 }), 'Unanswered questions: 1.');
  assert.equal(ieltsTranslate('ru', 'All {total} right.', { total: 6 }), 'Всё верно: 6 из 6.');
});

test('the feedback card: labels follow the page, the feedback itself stays English, the teacher card stays English', () => {
  const card = read('src/components/ielts/IeltsPracticeAiFeedback.tsx');
  assert.match(card, /const locale: IeltsLocale = mode === 'teacher' \? ENGLISH_ONLY : pageLocale;/);
  assert.match(card, /<p className="pf-comment" \{\.\.\.ENGLISH_CONTENT\}>\{c\.comment\}<\/p>/);
  assert.match(card, /<h3 \{\.\.\.ENGLISH_CONTENT\}>\{criterionLabel\[key\] \?\? key\}<\/h3>/);
  assert.match(card, /<span \{\.\.\.ENGLISH_CONTENT\}>\{fields\.next_step\}<\/span>/);
  assert.doesNotMatch(card, /[\u{1F300}-\u{1FAFF}\u{270D}]/u, 'no emoji on the card');
  // Governed labels (Diagnostic Bible 10.5, 10.6, 10.9, interface language 2.11.1): translated, never softened.
  const official = { ru: /не официальный результат IELTS/i, ar: /ليست نتيجة IELTS رسمية|ولا نتيجة IELTS رسمية/ };
  for (const key of Object.keys(ieltsMessages).filter((k) => /not an official IELTS result/i.test(k))) {
    const value = (ieltsMessages as Record<string, { ru: string; ar: string }>)[key];
    assert.match(value.ru, official.ru, `Russian drops "not an official IELTS result": ${key}`);
    assert.match(value.ar, official.ar, `Arabic drops "not an official IELTS result": ${key}`);
  }
  assert.ok(Object.keys(ieltsMessages).filter((k) => /not an official IELTS result/i.test(k)).length >= 6);
  assert.match(ieltsTranslate('ru', 'AI practice feedback — your teacher may adjust it'), /учитель может его изменить/);
  assert.match(ieltsTranslate('ar', 'AI practice feedback — your teacher may adjust it'), /قد يعدّلها معلّمك/);
  // A score range is one left-to-right unit in Arabic: 5.5–6.5, never 6.5–5.5.
  assert.equal(ieltsTranslate('ar', 'Likely range {range}', { range: '5.5–6.5' }), 'النطاق المرجّح \u20665.5–6.5\u2069');
  // Every message the feedback service can show a learner is translated.
  const service = read('services/ieltsPracticeFeedback.ts');
  const known = new Set(Object.keys(ieltsMessages));
  for (const message of ["You have used today's feedback for this skill. Try again tomorrow; your work is saved.", 'Feedback is already being prepared. Wait a moment and try again.', 'This response is too short for useful feedback. It needs at least 50 words, or at least 15 seconds of speaking.', 'Feedback is not available for this task.', 'Please sign in again to get feedback.', 'Your recording could not be prepared. Try again.', 'Feedback could not be prepared right now. Your writing is saved; try again later.', 'Feedback could not be prepared right now. Your recording is saved; try again later.', 'Feedback could not load.', 'This browser could not prepare your recording for feedback. Try Chrome or Safari.']) {
    assert.ok(service.includes(message.replace("'", "\\'")) || service.includes(message), `the service no longer says: ${message}`);
    assert.ok(known.has(message), `not translated: ${message}`);
  }
  const bible = read('docs/ielts/IELTS_DIAGNOSTIC_BIBLE.md');
  assert.match(bible, /\*\*Interface language \(2\.11\.1\)\.\*\*/);
});

test('Arabic layout rules never reach an English IELTS page', () => {
  // The app's outer layer is dir="rtl" whenever Arabic is chosen, also around IELTS pages that are still English.
  // A rule written as [dir="rtl"] .x therefore mirrored those pages (the tab marker sat on the wrong tab and the
  // back arrow pointed the wrong way). Rules must be tied to a translated page instead.
  for (const file of fs.readdirSync('src/styles').filter((name) => /^ielts-.*\.css$/.test(name))) {
    const css = read(`src/styles/${file}`).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /\[dir=["']?rtl["']?\]/, `${file} has a rule tied to dir="rtl" alone`);
  }
  assert.match(read('src/styles/ielts-student-shell.css'), /\[data-ielts-language="ar"\] \.isn-indicator \{/);
  assert.match(read('src/i18n/ielts/IeltsLocaleContext.tsx'), /'data-ielts-language': locale\.language/);
});

test('dates on an English IELTS page are English, whatever language is chosen', () => {
  for (const path of ['/ielts', '/ielts/course', '/ielts/course/3', '/ielts/practice/assigned', '/ielts/reading/30', '/ielts/exam/abc']) assert.equal(isIeltsLearnerPath(path), true, path);
  for (const path of ['/', '/ielts-prep', '/ielts/reviews', '/ielts/reviews/writing/abc', '/ielts/programme', '/ielts/exam/abc/monitor', '/ielts/mocks/marking']) assert.equal(isIeltsLearnerPath(path), false, path);
  assert.match(read('src/utils/displayDate.ts'), /isIeltsLearnerPath\(window\.location\.pathname\)\) return 'en-GB';/);
});
