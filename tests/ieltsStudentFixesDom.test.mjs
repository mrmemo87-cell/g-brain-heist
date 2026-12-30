// Click-through fixes, 2026-12-29 (Visual & UX Bible 1.30.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('a student reading Writing check feedback gets student words and goes back to Journey',()=>{
 const p=read('src/pages/ielts/IeltsWritingScreenerReview.tsx');
 assert.match(p,/studentView = Boolean\(attemptId && result && !result\.can_review\)/);assert.match(p,/!studentView && <IeltsTeacherPageBar/);
 assert.match(p,/studentView \? '\/ielts\/journey'/);assert.match(p,/Your essay and feedback/);
});
test('an ended mock test is never offered as one to continue',()=>{
 const p=read('src/pages/ielts/IeltsMockHome.tsx');
 assert.match(p,/open\?\.time_over \? t\('Your mock test time is over'\)/);assert.match(p,/open\.time_over \? 'Hand in what you saved' : 'Continue'/);
 assert.match(p,/only the answers saved before the time ended count/);
});
test('the reason of an automatic task is not signed by a teacher; the title keeps its width; the mock has a way back',()=>{
 assert.match(read('src/components/ielts/TargetedStepPlayer.tsx'),/chosenByBrainsHeist\(detail\) \? 'Why this task:' : 'From your teacher:'/);
 assert.doesNotMatch(read('src/pages/ielts/IeltsLearningPractice.tsx'),/your teacher picked/);
 assert.match(read('src/pages/ielts/IeltsAssignedPractice.tsx'),/flex: '1 1 14rem', minWidth: 0/);
 const m=read('src/pages/ielts/IeltsSpeakingMock.tsx');assert.match(m,/\["loading", "error", "list", "intro", "consent"\]\.includes\(screen\) && <a className="sm-back"/);
 assert.doesNotMatch(read('src/pages/ielts/components/IeltsStudentJourney.tsx'),/Repeating these'\}\n/);
});
