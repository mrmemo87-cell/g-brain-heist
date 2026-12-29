// Stage 2, the Prime page: one plan choice, one button, honest states (Visual & UX Bible 1.36.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const page=read('src/pages/ielts/IeltsPrime.tsx'),css=read('src/styles/ielts-prime.css'),local=read('src/components/ielts/IeltsLocalPayment.tsx');
test('the page and the transfer block carry no inline styles and no emoji',()=>{
 for(const [n,s] of [['page',page],['local',local]]){assert.doesNotMatch(s,/style=\{\{/,n+' has inline styles');assert.doesNotMatch(s,/[\u{1F300}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u{23F3}]/u,n+' has emoji');}
 assert.match(page,/<IeltsStudentShell/);
});
test('plans are one radio group with one button that names the chosen price',()=>{
 assert.match(page,/<fieldset className="ipr-plans">/);assert.match(page,/type="radio" name="ipr-plan"/);
 assert.match(page,/useState<IeltsPrimePlan>\(requestedPlan \?\? 'quarterly'\)/);
 assert.match(page,/`\$\{playBilling \? t\('Subscribe with Google Play'\) : t\('Pay by card'\)\} · \$\{isolate\(shownPrice\(chosen\)\)\}`/);
 assert.equal((page.match(/onClick=\{\(\) => handleCheckout\(/g)||[]).length,1,'one pay button');
});
test('prices are plain: 14.50, 34.50, 99.50, with the per-month figure worked out from them',()=>{
 for(const p of ["price: 14.5,","price: 34.5,","price: 99.5,"])assert.ok(page.includes(p),p);
 assert.match(page,/Math\.round\(\(plan\.price \/ plan\.months\) \* 100\) \/ 100/);
 assert.equal(Math.round((34.5/3)*100)/100,11.5);assert.equal(Math.round((99.5/12)*100)/100,8.29);
 assert.match(page,/!playBilling && plan\.months > 1 &&/,'store prices show no per-month figure');
 assert.doesNotMatch(page,/originalPrice|discount|Save \$/i);
});
test('each state says what is true',()=>{
 assert.match(page,/setSchoolSeat\(access\?\.reason === 'school_seat'\)/);assert.match(page,/You do not need Prime\. There is nothing to pay\./);
 assert.doesNotMatch(page,/Your checkout was successful/);
 assert.match(page,/Activating your Prime access…/);assert.match(page,/until you cancel\. Cancel any time from My account\./);
 assert.match(page,/!ready \? \(/,'prices wait for the account');
});
test('on a phone the pay button stays in reach but never covers the transfer form',()=>{
 assert.match(css,/@media \(max-width: 859px\)[\s\S]*\.ipr-dock \{ position: fixed;/);
 assert.match(css,/\.ipr-page\.is-transfer \.ipr-dock \{ position: static;/);
 assert.match(page,/<IeltsLocalPayment onOpenChange=\{setTransferOpen\}/);assert.match(local,/onOpenChange\?\.\(open\)/);
});
test('example names are neutral',()=>{assert.doesNotMatch(local,/Айгерим/);assert.match(local,/placeholder=\{t\('First and last name'\)\}/);assert.match(readFileSync('src/i18n/ielts/messages.ts','utf8'),/"First and last name": \{ ru: "Имя и фамилия"/);});
