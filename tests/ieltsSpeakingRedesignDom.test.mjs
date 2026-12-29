// Stage 2, Speaking: cue card and one recording dock (Visual & UX Bible 1.35.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const page=read('src/pages/ielts/SpeakingPractice.tsx'),task=read('src/components/ielts/speaking/IeltsSpeakingTask.tsx'),css=read('src/styles/ielts-speaking.css');
test('the Speaking page is built from the shared screens, with no hand-styled markup or alert left',()=>{
 assert.match(page,/<IeltsSpeakingTask\b/);assert.match(page,/<IeltsWritingDone\b/);assert.match(page,/return <IeltsSpeakingSkeleton \/>;/);
 assert.equal((page.match(/style=\{\{/g)||[]).length,0);assert.doesNotMatch(page,/\balert\(/);
 assert.doesNotMatch(page+task,/[💡🎙⏱⭐🚀]/u);
});
test('the dock follows the recorder: ready, preparing, recording, recorded',()=>{
 assert.match(page,/const phase: SpeakingPhase = audioBlob && audioUrl \? 'recorded' : isRecording \? 'recording' : isPreparing \? 'preparing' : 'ready';/);
 for(const p of ['ready','preparing','recording','recorded'])assert.match(task,new RegExp(`phase === '${p}' && \\(`),p);
 assert.match(page,/onStart=\{\(\) => \{ if \(!hasStarted\) void startPractice\(\); \}\}/,'a second tap while the permission question is open does nothing');
 assert.match(page,/setMicError\(t\('Unable to access microphone\. Please check your permissions and try again\.'\)\)/);
 assert.match(task,/\{micError && <p className="spk-error" role="alert">/);
});
test('Part 2 still hides the follow-up questions until the long turn is recorded',()=>{
 assert.match(page,/const showQuestions = Boolean\(task\.follow_ups\?\.questions\) && \(task\.part !== 2 \|\| Boolean\(audioBlob\)\);/);
 assert.match(page,/questions=\{showQuestions \? \(task\.follow_ups\.questions \?\? null\) : null\}/);
});
test('a take is never lost with one tap, and the numbers are the task’s own',()=>{
 assert.match(task,/if \(redoArmed\) \{ setRedoArmed\(false\); onRedo\(\); \} else setRedoArmed\(true\);/);assert.match(task,/Tap again to delete this take/);
 assert.match(page,/assignmentContext\.isAssignedPractice \? t\('Record at least \{time\} to complete this assignment\.', \{ time: minimumRecordingLabel \}\) : t\('Record at least \{time\} to hand in\.', \{ time: minimumRecordingLabel \}\)/);
 assert.doesNotMatch(page,/Record at least 2:00/);
 assert.doesNotMatch(task,/showMin/,'every task shows its minimum');assert.match(task,/Stops, as in the exam, at/);
 assert.match(page,/const submitDisabled = submitMutation\.isPending \|\| !isSubmissionEligible;/);
});
test('controls are large enough and motion stops when asked',()=>{
 assert.match(css,/\.spk-mic \{[^}]*width: 72px; height: 72px/);assert.match(css,/\.spk-stop \{[^}]*min-height: 56px/);assert.match(css,/\.spk-tips summary \{ min-height: 44px/);
 assert.match(task,/aria-label=\{t\('Start recording'\)\}/);assert.match(task,/role="timer"/);
 assert.match(read('src/styles/ielts-reading.css'),/@media \(prefers-reduced-motion: reduce\) \{\s*\.rd-page \*, \.rdr-page \* \{ transition: none !important; animation: none !important; \}/);
});
