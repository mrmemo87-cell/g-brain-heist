// Stage 2, Writing: folding task, paper editor, word bar, safe "Start again" (Visual & UX Bible 1.34.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const page=read('src/pages/ielts/WritingPractice.tsx'),task=read('src/components/ielts/writing/IeltsWritingTask.tsx'),done=read('src/components/ielts/writing/IeltsWritingDone.tsx'),css=read('src/styles/ielts-writing.css');
test('the Writing page is built from the shared screens, with no hand-styled markup left',()=>{
 assert.match(page,/<IeltsWritingTask\b/);assert.match(page,/<IeltsWritingDone\b/);assert.match(page,/return <IeltsWritingSkeleton \/>;/);
 assert.equal((page.match(/style=\{\{/g)||[]).length,0);
 assert.doesNotMatch(page+task+done,/[📋💡✍⚠⭐🚀]/u);
});
test('the exam guard still watches the prompt and the editor, folded or not',()=>{
 assert.match(page,/promptRef=\{promptContainerRef\}\s+editorRef=\{editorRef\}/);
 assert.match(page,/ExamGuard\.start\(\{\s*promptContainer: promptContainerRef\.current,\s*editor: editorRef\.current,/);
 assert.match(task,/<div ref=\{promptRef\} className="wrp-prompt/);assert.match(task,/ref=\{editorRef\}\s+className="wrp-editor/);
 assert.doesNotMatch(task,/taskOpen &&|taskOpen \? </,'the prompt is hidden with CSS, never unmounted');
 assert.match(css,/\.wrp-task\.is-folded \.wrp-task-in \{ max-height: 1\.9rem; overflow: hidden;/);
});
test('an essay cannot be deleted with one tap, and short work cannot be handed in',()=>{
 assert.match(task,/if \(clearArmed\) \{ onAnswer\(''\); setClearArmed\(false\); \} else setClearArmed\(true\);/);
 assert.match(task,/window\.setTimeout\(\(\) => setClearArmed\(false\), 4000\)/);assert.match(task,/Tap again to delete everything/);
 assert.match(page,/handInFloor=\{50\}/);assert.match(task,/const canHandIn = wordCount >= handInFloor && !submitting;/);
 assert.match(task,/t\('Write at least \{n\} words to hand in\.', \{ n: handInFloor \}\)/);
});
test('words, time and hand-in say what they are',()=>{
 assert.match(task,/aria-label=\{t\('\{count\} words of at least \{min\}', \{ count: wordCount, min: minWords \}\)\}/);assert.match(task,/aria-label=\{t\('Time spent \{time\}', \{ time: elapsed \}\)\}/);
 assert.match(task,/<label className="rd-sr" htmlFor="wrp-editor">/);assert.match(task,/aria-expanded=\{taskOpen\}/);
 assert.match(css,/\.wrp-task-head \{[^}]*min-height: 44px/);assert.match(css,/\.wrp-clear \{[^}]*min-height: 44px/);
});
test('after hand-in the next step leads, and feedback rules are unchanged',()=>{
 assert.ok(done.indexOf('className="rdr-next"')<done.indexOf('className="rdr-main"'));
 assert.match(page,/<IeltsPracticeAiFeedback attemptId=\{lastAttemptId\} mode="student" autoStart=\{wordCount >= 50\} teacherBand=\{teacherBand\} \/>/);
 assert.match(page,/Your teacher's feedback is ready\./);assert.match(page,/Teacher feedback will appear here after finalization\./);
 assert.match(done,/Example response · not a guaranteed band/);
 assert.match(page,/t\('Minimum for assignment completion: \{n\} words\.', \{ n: MIN_MEANINGFUL_WORDS \}\)/);
});
test('every Task 1 is treated as Task 1, and a typed table keeps its columns',()=>{
 assert.match(page,/const isTask1 = \/task\\s\*1\/i\.test\(task\.task_type\);/);assert.match(page,/const isLetter = isTask1 && \/general\/i\.test\(task\.task_type\);/);
 assert.match(page,/const getMinWords = \(\) => task\?\.minimum_words \?\? \(\/task\\s\*1\/i\.test\(task\?\.task_type \?\? ''\) \? 150 : 250\);/);
 assert.doesNotMatch(page,/task_type === 'task1'/);
 assert.match(task,/const figureAt = prompt\.search\(\/\^\.\*\[━─│┼█\]\.\*\$\/m\);/);assert.match(task,/const promptFigure = figureAt > 0 && !chart \?/);
 assert.match(css,/\.wrp-ascii pre \{[^}]*font-family: ui-monospace[^}]*white-space: pre;/);assert.match(css,/\.wrp-ascii \{[^}]*overflow-x: auto/);
 assert.match(task,/hasFigure \? t\('Show the chart'\) : t\('Show'\)/);
});
