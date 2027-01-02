// Stage 2, Listening: pinned single-play player, question cards, hand-in bar (Visual & UX Bible 1.33.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const page=read('src/pages/ielts/ListeningPractice.tsx'),task=read('src/components/ielts/listening/IeltsListeningTask.tsx'),css=read('src/styles/ielts-listening.css');
test('the Listening page is built from the shared screens, with no hand-styled markup left',()=>{
 assert.match(page,/<IeltsListeningTask\b/);assert.match(page,/<IeltsReadingResult\b/);assert.match(page,/return <IeltsListeningSkeleton \/>;/);
 assert.equal((page.match(/style=\{\{/g)||[]).length,0);
 assert.doesNotMatch(page+task,/Personalized Improvement Plan|Feedback visibility depends|[🎯📚📖✍🔄💪🚀⭐🎧]/u);
});
test('the player keeps the single-play rules: its state comes only from the shared presentation',()=>{
 assert.match(page,/const playerUi = listeningPlayerPresentation\(\{ started: audioStarted, ended: audioEnded, interrupted: audioInterrupted \}\)/);
 assert.match(page,/player=\{playerUi\}/);assert.match(page,/<audio ref=\{attachAudio\} preload="metadata">/);
 assert.match(task,/disabled=\{!player\.enabled\} data-audio-action=\{player\.action\} aria-label=\{known\(player\.ariaLabel\)\}/);
 assert.match(task,/role="status" aria-live="polite">\{known\(player\.message\)\}/);
 assert.doesNotMatch(task,/controls|currentTime\s*=|\.seek|playbackRate/,'no seeking, no native controls, no speed change');
 assert.match(css,/\.ls-player audio \{ display: none; \}/);
 assert.match(task,/Audio Not Available/);
});
test('answers, sections and hand-in are reachable and say what they do',()=>{
 assert.match(task,/aria-label=\{t\('\{answered\} of \{total\} answered', \{ answered, total \}\)\}/);
 assert.match(task,/<span className="rd-sr">\{t\('Answer to question \{n\}', \{ n: q\.number \}\)\}<\/span>/);
 assert.match(task,/role="tab" aria-selected=\{i === section\}/);
 assert.match(task,/t\('Hand in · \{answered\} of \{total\} answered', \{ answered, total \}\)/);
 const h=page.slice(page.indexOf('const handleSubmit'),page.indexOf('// Scored by the database'));assert.doesNotMatch(h,/isAssignedPractice/);
 assert.match(css,/\.ls-play \{[^}]*width: 60px; height: 60px/);assert.match(css,/\.ls-tab \{ min-height: 44px/);
});
test('the result keeps the governed line and the teacher’s answer settings',()=>{
 assert.match(page,/note=\{t\('Practice result only — this score is not a verified IELTS readiness band\.'\)\}/);
 assert.match(page,/assignmentContext\.isAssignedPractice \? null : questions\.map/);
 assert.match(read('src/components/ielts/reading/IeltsReadingResult.tsx'),/\{!\(proof \|\| why\) \? null : open \? \(/);
});
