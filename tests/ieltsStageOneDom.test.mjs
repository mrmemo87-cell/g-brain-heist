// Stage 1 of the product review, 2026-12-29: trust and basics (Visual & UX Bible 1.31.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('the Account page has the plan, effects, help, sign-out and delete, and is reachable from the top bar',()=>{
 const p=read('src/pages/ielts/IeltsAccount.tsx');
 for(const words of ['Your plan','<EffectsControl />','Sign out','Delete my account','Type DELETE to confirm','Manage or cancel subscription','See Prime plans'])assert.ok(p.includes(words),words);
 assert.match(p,/word\.trim\(\)\.toUpperCase\(\) === 'DELETE'/);
 assert.match(p,/Cancel it first/);assert.match(p,/within 7 days/);
 const shell=read('src/components/ielts/student/IeltsStudentShell.tsx');
 assert.match(shell,/showNav && \(\s*<button type="button" className="isn-account" aria-label="Account"/);
 assert.match(read('index.tsx'),/path: '\/ielts\/account',\s*element: withIeltsLearnerAccess\(<ProtectedRoute element=\{<IeltsAccount \/>\} \/>\)/);
});
test('Reading, Listening and Writing practice keep unfinished answers and clear them on hand-in',()=>{
 for(const [file,task] of [['ReadingPractice','reading'],['ListeningPractice','listening'],['WritingPractice','writing']]){
  const p=read(`src/pages/ielts/${file}.tsx`);
  assert.match(p,new RegExp('useIeltsDraft\\([a-zA-Z]+ \\? `'+task+':\\$\\{'),file);
  assert.match(p,/draft\.clear\(\);/,file);assert.match(p,/draft\.restored && \(/,file);
 }
});
test('the Prime page shows plain prices and plain words',()=>{
 const p=read('src/pages/ielts/IeltsPrime.tsx');
 assert.doesNotMatch(p,/launch discount|50% off|line-through|Checkout with Paddle|Start Prime Tasks/i);
 const shown=p.replace(/\/\/.*|\{\/\*[\s\S]*?\*\/\}/g,'').match(/>[^<>{}]*Paddle[^<>{}]*</g);assert.equal(shown,null,'the word Paddle is not shown to learners');
 for(const words of ['Pay by card','All 20 course units','All 6 vocabulary lessons','Instant feedback','A full mock test','Manage or cancel your subscription'])assert.ok(p.includes(words),words);
 assert.match(p,/navigate\('\/ielts\/course'\)[^\n]*Continue the course/);assert.match(p,/navigate\('\/ielts\/account'\)[^\n]*My account/);
});
test('the result page leads with the way back and never promises unlimited practice',()=>{
 const l=read('src/pages/ielts/ListeningPractice.tsx');
 assert.match(l,/\{`Continue: \$\{exitLabel\} →`\}/);assert.ok(l.indexOf('Continue: ${exitLabel}')<l.indexOf('Score Display'),'Listening: the next step comes before the score');
 // Reading (1.32.0): the next step is the gold button inside the score header, above everything else.
 assert.match(read('src/pages/ielts/ReadingPractice.tsx'),/nextLabel=\{exitLabel \? `Continue: \$\{exitLabel\}` : 'Back to IELTS Home'\}/);
 const r=read('src/components/ielts/reading/IeltsReadingResult.tsx');assert.ok(r.indexOf('className="rr-next"')<r.indexOf('className="rr-main"'));
 for(const file of ['ReadingPractice','ListeningPractice','WritingPractice'])assert.doesNotMatch(read(`src/pages/ielts/${file}.tsx`),/unlimited|AI-powered/i,file);
});
test('a signed-out visitor gets one front door, and a learner without a school is never blamed on a school',()=>{
 const home=read('src/pages/ielts/IeltsHome.tsx');
 assert.match(home,/authResolved && !isAuthenticated[^\n]*!window\.location\.search/);assert.match(home,/window\.location\.replace\('\/ielts-prep'\)/);
 const guard=read('src/pages/ielts/IeltsExtraPracticeGuard.tsx');
 assert.match(guard,/if \(!state\.school\) \{\s*return [^\n]*Open your course map/);
});
