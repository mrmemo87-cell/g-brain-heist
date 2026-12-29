// Stage 2, Reading: evidence hunt, folding question sheet, result that teaches (Visual & UX Bible 1.32.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const page=read('src/pages/ielts/ReadingPractice.tsx'),task=read('src/components/ielts/reading/IeltsReadingTask.tsx'),result=read('src/components/ielts/reading/IeltsReadingResult.tsx'),css=read('src/styles/ielts-reading.css');
test('the Reading page is built from the shared screens, with no hand-styled markup left',()=>{
 assert.match(page,/<IeltsReadingTask\b/);assert.match(page,/<IeltsReadingResult\b/);assert.match(page,/return <IeltsReadingSkeleton \/>;/);
 assert.equal((page.match(/style=\{\{/g)||[]).length,0,'no inline styles on the Reading page');
 assert.doesNotMatch(page+task+result,/Personalized Improvement Plan|Feedback visibility depends|[🎯📚📖✍🔄💪🚀⭐]/u);
});
test('every sentence can be marked as proof, by tap or by keyboard, and the mark is never sent or scored',()=>{
 assert.match(task,/role="button"\s+tabIndex=\{0\}\s+className=\{'rd-sentence'/);assert.match(task,/aria-pressed=\{proof === sentence\.index\}/);
 assert.match(task,/e\.key === 'Enter' \|\| e\.key === ' '/);
 assert.match(page,/const \[proofs, setProofs\] = useState<Record<number, number>>\(\{\}\)/);
 const submit=page.slice(page.indexOf('const submitNow'),page.indexOf('const handleSubmit'));assert.doesNotMatch(submit,/proofs/);
 assert.match(task,/'Answer, then tap the sentence in the text that proves it\.'/);
});
test('the question sheet folds without losing the passage, and every control is reachable',()=>{
 assert.match(task,/className="rd-handle" onClick=\{\(\) => setOpen\(\(v\) => !v\)\} aria-expanded=\{open\}/);
 assert.match(css,/\.rd-sheet\.is-folded \.rd-fold \{ display: none; \}/);
 assert.match(css,/@media \(min-width: 900px\)[\s\S]*\.rd-handle \{ display: none; \}/);
 assert.match(task,/answered\[i\] \? t\('Question \{n\}, answered', \{ n: i \+ 1 \}\) : t\('Question \{n\}, not answered', \{ n: i \+ 1 \}\)/);
 assert.match(task,/role="radio" aria-checked=\{answer === option\}/);
 for(const min of ['.rd-icon-btn','.rd-option','.rd-btn'])assert.match(css,new RegExp(min.replace('.','\\.')+' \\{[^}]*(?:min-height|height): (?:44|52|54)px'),min);
 assert.match(css,/@media \(prefers-reduced-motion: reduce\) \{\s*\.rd-page \*, \.rdr-page \* \{ transition: none !important; animation: none !important; \}/);
});
test('hand-in warns about blanks for every learner and shows progress on the button',()=>{
 const h=page.slice(page.indexOf('const handleSubmit'),page.indexOf('// Scored by the database'));
 assert.doesNotMatch(h,/isAssignedPractice/);assert.match(h,/setShowSubmitWithBlanksPrompt\(true\)/);
 assert.match(page,/There is no penalty for a guess in IELTS\./);
 assert.match(task,/'rd-btn rd-btn--go' \+ \(submitting \? ' is-busy' : ''\)/);assert.match(task,/aria-busy=\{submitting\}/);
});
test('the result leads with the next step, then each mistake with the proving sentence',()=>{
 assert.ok(result.indexOf('className="rdr-next"')<result.indexOf('rdr-list'));
 assert.match(result,/const proofIndex = findEvidenceSentence\(paragraphs, item\.explanation\)/);
 assert.match(result,/\{proof && <blockquote className="rdr-quote/);assert.match(result,/You marked a different sentence\./);
 assert.match(result,/\{item\.correctAnswer && <span className="rdr-chip rdr-chip--key">/);
 assert.match(page,/assignmentContext\.isAssignedPractice \? null : questions\.map/,'assigned work still follows the teacher’s answer settings');
 assert.match(page,/note=\{t\('Practice result only — this score is not a verified IELTS readiness band\.'\)\}/);
});
