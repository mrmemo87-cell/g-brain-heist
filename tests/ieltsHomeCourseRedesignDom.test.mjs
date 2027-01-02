// Home for self-paced learners and Course as a route list (IELTS Visual & UX Bible 1.40.0, record 14.58).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const messages=read('src/i18n/ielts/messages.ts');
const has=k=>messages.includes('  '+JSON.stringify(k)+': {');

test('learners without a school IELTS teacher get one Home, whatever their plan',()=>{
 const home=read('src/pages/ielts/IeltsHome.tsx');
 assert.match(home,/if \(isAuthenticated && dashboardSummary && !isIeltsAdminLandingRole\) \{\s*return <IeltsToday /);
 assert.doesNotMatch(home,/IeltsPrimeDashboard|IeltsScreenerHub|Welcome back, \{summary/,'the four older layouts are retired');
 const today=read('src/components/ielts/student/IeltsToday.tsx');
 assert.match(today,/export default withIeltsLocale\(IeltsToday\)/);
 const order=['<IeltsStreakCard','<IeltsMockCard onlyOpen','<IeltsHomeSpeakingMock','className="ity-next"','className="ity-doors"','<IeltsExamCountdown','className="ity-skills"','ity-prime'].map(x=>today.indexOf(x));
 assert.ok(order.every((n,i)=>n>0&&(i===0||n>order[i-1])),'streak, work already started, one next step, doors, test date, skills, Prime: '+order);
 assert.equal((today.match(/<h1/g)||[]).length,3,'one heading per branch of the next step');
 assert.doesNotMatch(today,/ic-ring|IeltsCourseEntryCard|ic-medallion/,'the course map is not repeated on Home');
});

test('Course is a list of chapters that fold; the current unit says so in words',()=>{
 const course=read('src/pages/ielts/IeltsCoursePath.tsx');
 assert.match(course,/export default withIeltsLocale\(IeltsCoursePath\)/);
 assert.match(course,/aria-expanded=\{open\}/);assert.match(course,/aria-expanded=\{unfolded\}/);
 assert.match(course,/\{isCurrent && <><em className="icr-here">\{t\('You are here'\)\}<\/em>/,'never colour alone');
 assert.doesNotMatch(course,/RouteTrail|laneOffset|ic-hero|ic-sheet-backdrop|ic-medallion/,'the winding map, the repeated hero and the unit sheet are gone');
 assert.match(course,/<b \{\.\.\.ENGLISH_CONTENT\}>\{unit\.title\}<\/b>/,'unit titles are course material and stay English');
});

test('no emoji on Home, Course or the cards they show',()=>{
 for(const f of ['src/components/ielts/student/IeltsToday.tsx','src/pages/ielts/IeltsCoursePath.tsx','src/components/ielts/IeltsExamPlan.tsx','src/components/ielts/IeltsSeatRequest.tsx','src/components/ielts/student/IeltsHomeSpeakingMock.tsx']){
  assert.doesNotMatch(read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,''),/\p{Extended_Pictographic}|→|←/u,f);}
 const habit=read('src/components/ielts/IeltsCourseHabit.tsx');
 assert.doesNotMatch(habit,/🔥|🧊/,'the streak strip draws its marks');
});

test('text that arrives in English from the services is in the catalogue',()=>{
 const habit=read('services/ieltsCourseHabitService.ts');
 const labels=[...habit.slice(habit.indexOf('IELTS_DAILY_GOALS'),habit.indexOf('const habitCache')).matchAll(/(?:label|hint|xp): '([^']+)'/g)].map(m=>m[1]);
 assert.ok(labels.length>=16);for(const l of labels)assert.ok(has(l),'not translated: '+l);
 const theme=read('src/pages/ielts/ieltsCourseTheme.ts');
 for(const m of theme.matchAll(/title: '([^']+)'/g))assert.ok(has(m[1]),'chapter not translated: '+m[1]);
 const course=read('services/ieltsCourseService.ts');const access=course.slice(course.indexOf('export const ieltsCourseAccessMessage'));
 for(const m of access.matchAll(/(?:title|body): '([^']{8,})'/g))assert.ok(has(m[1]),'access message not translated: '+m[1]);
 const badges=read('supabase/migrations/20261104110000_ielts_course_leagues_badges.sql');
 const rows=[...badges.matchAll(/\('[a-z]+-\d+', '[a-z]+', '([^']+)', '([^']+)', \d+,/g)];
 assert.equal(rows.length,16);for(const [,title,detail] of rows){assert.ok(has(title),'badge not translated: '+title);assert.ok(has(detail),'badge detail not translated: '+detail);}
 for(const tier of ['Bronze','Silver','Gold','Sapphire','Ruby','Emerald','Amethyst','Diamond'])assert.ok(has(tier),tier);
 assert.ok(has('About 15 minutes · recorded examiner · not an official IELTS test'));
});

test('every sentence these pages ask for exists in the catalogue',()=>{
 for(const f of ['src/components/ielts/student/IeltsStudentHome.tsx','src/components/ielts/student/IeltsToday.tsx','src/pages/ielts/IeltsCoursePath.tsx','src/components/ielts/IeltsCourseHabit.tsx','src/components/ielts/IeltsExamPlan.tsx','src/components/ielts/IeltsSeatRequest.tsx','src/components/ielts/student/IeltsHomeSpeakingMock.tsx']){
  for(const line of read(f).split('\n')){if(!/\bt\(|plain:|named:|trackName|STATE = /.test(line))continue;
   for(const m of line.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)){const v=(m[1]??m[2]??'').replace(/\\'/g,"'");
    if(!/[A-Za-z]{2}/.test(v)||(!/[A-Z]/.test(v)&&!/ /.test(v)))continue; if(/^[a-z-]+( [a-z-]+)*$/.test(v)&&!has(v))continue; if(/^(M\d|ic-|ih-|ep-|icr-|ity-)|\/|^\$\{|^\. $/.test(v))continue;
    assert.ok(has(v),`${f}: not in the catalogue: ${v}`);}}}
});

test('counts are written as label and number, so no plural forms are needed',()=>{
 for(const k of ['Units done: {done} of {total}','Lessons done: {done} of {total}','Done: {done} of {total}','Days to your test: {n}'])assert.ok(has(k),k);
 assert.doesNotMatch(messages,/"\{n\} (units|lessons|tasks|steps) /,'a count before a noun needs plural forms');
});

// The school learner's Home (IELTS Visual & UX Bible 1.41.0, record 14.59).
test('the school learner\'s Home: streak card, one next step, short rows, in the page language',()=>{
 const home=read('src/components/ielts/student/IeltsStudentHome.tsx');
 assert.match(read('src/pages/ielts/IeltsHome.tsx'),/return <IeltsStudentHomePage key=\{authUserId \+ '-home'\} \/>/);
 assert.match(home,/export const IeltsStudentHomePage = withIeltsLocale\(function IeltsStudentHomePage\(\) \{\s*return <IeltsStudentShell active="home"><IeltsStudentHome \/><\/IeltsStudentShell>;/,'the shell is inside the language scope, so the navigation follows the language too');
 const order=['<IeltsStreakCard habit={habit} onChange={setHabit} greeting={greeting} />','data-next-step={next.kind}','groups.map(','ish-note--locked','ish-course"','<IeltsExamCountdown','ish-waiting'].map(x=>home.indexOf(x));
 assert.ok(order.every((n,i)=>n>0&&(i===0||n>order[i-1])),'order: '+order);
 assert.match(home,/const rest = \(rows: WorkRow\[\]\) => rows\.filter\(\(row\) => row\.to !== next\?\.to\)/,'the next step is not repeated in the lists');
 assert.match(home,/pickIeltsNextStep\(\{\s*goingMocks, goingTasks, goingSets, targetedFeedback, practiceFeedback, newMocks, newSets, newTasks,\s*openCheck, lockedByChecks: work\.waiting, course, waitingReview: waiting\.length,/,'the step is still chosen from the learner\'s real work');
 assert.match(home,/Math\.round\(\(startOfDay\(date\) - startOfDay\(new Date\(\)\)\) \/ 86400000\)/,'due dates count whole calendar days');
 assert.doesNotMatch(home.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,''),/\p{Extended_Pictographic}|→/u,'no emoji, drawn arrows');
 assert.doesNotMatch(home,/isn-stat|isn-summary|isn-caught-up|IeltsCourseEntryCard/);
});
test('every next step carries its sentences for the catalogue',()=>{
 const src=read('src/components/ielts/student/ieltsNextStep.ts');
 const returns=src.slice(src.indexOf('export function pickIeltsNextStep'),src.indexOf('/** The lists the chooser reads')).split('\n').filter(l=>/kind: '/.test(l));
 assert.ok(returns.length>=12);
 const texts=[...src.matchAll(/(?:eyebrow|title|detail|label): \[(?:started \? )?'([^']+)'(?: : '([^']+)')?/g)].flatMap(m=>[m[1],m[2]]).filter(Boolean);
 assert.ok(texts.length>=40,String(texts.length));for(const k of new Set(texts))assert.ok(has(k),'next step sentence not in the catalogue: '+k);
 for(const k of ['Was due {day}','Due today','Due tomorrow','Due {day}','Why this task','Teacher’s note','More below: {n}'])assert.ok(has(k),k);
});

// Languages, step 4a (IELTS Visual & UX Bible 1.41.1, record 14.60).
test('course unit, vocabulary step, league and mock list follow the page language; material stays English',()=>{
 const pages={'src/pages/ielts/IeltsCourseUnit.tsx':'IeltsCourseUnit','src/pages/ielts/IeltsCourseVocabStep.tsx':'IeltsCourseVocabStep','src/pages/ielts/IeltsCourseLeague.tsx':'IeltsCourseLeague','src/pages/ielts/IeltsMockHome.tsx':'IeltsMockHome'};
 for(const [f,name] of Object.entries(pages)){const src=read(f);assert.match(src,new RegExp('export default withIeltsLocale\\('+name+'\\)'),f);
  for(const line of src.split('\n')){if(!/\bt\(/.test(line))continue;
   for(const m of line.matchAll(/\bt\((?:[a-zA-Z.! ?=()&|<>0-9_]*\? )?'((?:[^'\\]|\\.)*)'|\bt\("((?:[^"\\]|\\.)*)"/g)){const v=(m[1]??m[2]).replace(/\\'/g,"'");assert.ok(has(v),`${f}: not in the catalogue: ${v}`);}}}
 const unit=read('src/pages/ielts/IeltsCourseUnit.tsx');
 assert.match(unit,/<div className="ic-material" \{\.\.\.ENGLISH_CONTENT\}>/);assert.match(unit,/<ul className="ic-tips" \{\.\.\.ENGLISH_CONTENT\}>/);
 const step=read('src/pages/ielts/IeltsCourseVocabStep.tsx');
 for(const piece of ['{q.prompt}','{result.explanations[q.id]}','{learnerInstructions(step.instructions)}'])assert.ok(step.includes('{...ENGLISH_CONTENT}>'+piece),piece);
 assert.doesNotMatch(read('src/pages/ielts/IeltsCourseLeague.tsx'),/🥇|🥈|🥉/);
 assert.match(read('src/pages/ielts/IeltsMockTest.tsx'),/className=\{`mk-shell mk-text-\$\{textSize\}`\} \{\.\.\.ENGLISH_CONTENT\}/,'the test screen copies the computer-delivered test and stays English (14.68 translated only what surrounds it)');
});

// IELTS Visual & UX Bible 14.62: pages around the starting checks follow the page language; staff keep English.
test('starting-check pages are translated for learners and staff views stay English',()=>{
 const r=read;
 for(const f of ['src/pages/ielts/TrialListeningTask2.tsx','src/pages/ielts/IeltsGovernedScreenerResult.tsx','src/pages/ielts/IeltsWritingScreenerReview.tsx','src/pages/ielts/IeltsObjectiveResult.tsx'])assert.match(r(f),/export default withIeltsLocale\(/,f+' reads the page language');
 const result=r('src/pages/ielts/IeltsGovernedScreenerResult.tsx');
 assert.match(result,/const t = learner \? locale\.t : english;/,'staff read the saved result in English');assert.match(result,/if \(!roleKnown\) return/,'no text before the audience is known');
 const review=r('src/pages/ielts/IeltsWritingScreenerReview.tsx');assert.match(review,/'data-no-interface-translation': 'true'/,'the learner view switches the word-by-word layer off');assert.match(review,/attemptId \? 'All essays' : 'Back to IELTS'/,'the review desk keeps English literals');
 const essay=r('src/components/ielts/IeltsWritingResult.tsx');assert.doesNotMatch(essay,/★/);assert.match(essay,/\{\.\.\.ENGLISH_CONTENT\}>\{result\.prompt\}/);assert.match(essay,/\{\.\.\.ENGLISH_CONTENT\}>\{children\}/,'teacher notes are marked as English');
 const guest=r('src/pages/ielts/IeltsGuestStart.tsx');assert.match(guest,/type Lang = 'ru' \| 'en' \| 'ar';/);assert.doesNotMatch(guest.slice(guest.indexOf('const guestLanguage'),guest.indexOf('interface GuestLesson')),/\^\(ar/,'Arabic is never picked from the browser language alone');
 const growth=r('src/pages/ielts/IeltsGrowthDashboard.tsx');assert.doesNotMatch(growth,/withIeltsLocale/,'the owner report stays English');
 const cat=r('src/i18n/ielts/messages.ts');for(const k of ['This screener does not give an IELTS band.','Short screener: this is not a complete IELTS skill assessment.','Practice result: {percent}% correct. This objective attempt is not a verified IELTS readiness band.'])assert.ok(cat.includes(JSON.stringify(k)+': {'),k);
});

// IELTS Visual & UX Bible 14.63: Assignments and the teacher-checked result follow the page language.
test('Assignments and the teacher-checked result are translated; material and teacher words stay English',()=>{
 const asg=read('src/pages/ielts/IeltsAssignedPractice.tsx');assert.match(asg,/export default withIeltsLocale\(IeltsAssignedPractice\)/);assert.match(asg,/<h2 \{\.\.\.ENGLISH_CONTENT\}[^>]*>\{assignment\.title\}/);assert.match(asg,/className=\{isExpanded \? undefined : 'isn-clamp'\}/,'an open set shows the teacher\'s description in full');assert.doesNotMatch(asg,/'task' : 'tasks'|📋/);
 const res=read('src/pages/ielts/IeltsReviewResult.tsx');assert.match(res,/export default withIeltsLocale\(IeltsReviewResult\)/);assert.match(res,/<p \{\.\.\.ENGLISH_CONTENT\}>\{String\(value\)\}<\/p>/,'teacher feedback is marked as English');assert.doesNotMatch(res,/error\.message/,'no server message is shown to a learner');
 for(const f of ['src/components/ielts/SpeakingTranscript.tsx','src/components/ielts/WritingEssayHighlights.tsx']){const s=read(f);assert.match(s,/const t = audience === 'teacher' \? english : locale\.t;/,f+': a teacher keeps English');assert.match(s,/className="st-text[^"]*" \{\.\.\.ENGLISH_CONTENT\}/);}
 const card=read('src/components/ielts/student/IeltsWorkCard.tsx');assert.match(card,/className="ielts-go"/);
 for(const k of ['Assignment completes automatically after all required items are finished.','This band is for this one Writing task only. It is not a full IELTS Writing band or an overall readiness band.','Tap a highlighted phrase to see the note and the correction.'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.64: Targeted follows the page language for a learner; the teacher's view stays English.
test('Targeted is translated for learners; the teacher view and the interview recorder stay English',()=>{
 const page=read('src/pages/ielts/IeltsLearningPractice.tsx');assert.match(page,/export default withIeltsLocale\(IeltsLearningPractice\)/);assert.match(page,/const t = learner \? locale\.t : english;/);assert.match(page,/detail\?\.manager \? \{ lang: 'en', dir: 'ltr' as const \}/);assert.match(page,/"Back to assigned work and reviews →"/,'teacher strings stay literal English');
 const player=read('src/components/ielts/TargetedStepPlayer.tsx');assert.match(player,/className="il-step-learn" \{\.\.\.ENGLISH_CONTENT\}/);assert.match(player,/className="il-step-article" \{\.\.\.ENGLISH_CONTENT\}/);assert.match(player,/<bdi \{\.\.\.ENGLISH_CONTENT\}>\{why\}<\/bdi>/,'an explanation is not styled as the Why label');assert.doesNotMatch(player,/🏆|💪|🔍/);
 const rec=read('src/components/ielts/SpeakingRecorder.tsx');assert.match(rec,/const t = workflow \? locale\.t : english;/,'the interview recorder stays English');
 const css=read('src/styles/ielts-learning.css');assert.match(css,/\.il-shell button\.sp-secondary \{ background: var\(--bh-ielts-surface\); color: var\(--bh-ielts-primary\)/,'the microphone check button can be read');
 for(const k of ['Answer the questions one at a time ({n})','Your response stopped after {time}. Anything said after that was not captured.','Delivery conditions need teacher review. This is not a judgement about your ability.'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.65: the Speaking practice mock follows the page language; test material stays English.
test('the Speaking practice mock is translated; cue card and agreement texts stay English',()=>{
 const mock=read('src/pages/ielts/IeltsSpeakingMock.tsx');assert.match(mock,/export default withIeltsLocale\(IeltsSpeakingMock\)/);
 assert.match(mock,/className="sm-cue" \{\.\.\.ENGLISH_CONTENT\}/);assert.match(mock,/className="sm-big" \{\.\.\.ENGLISH_CONTENT\}>\{home\?\.recording_wording\?\.body\}/,'the recorded agreement text is not reworded');
 assert.match(mock,/<bdi dir="ltr">\{clock\(left\)\}<\/bdi>/);assert.doesNotMatch(mock,/\{reviewer\}/,'no sentence is built from a spliced name');
 for(const k of ['Talk for up to 2 minutes. The recording stops by itself.','We have your answers, but the last step has not finished yet. Press Try again.','Not an official IELTS test'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.66: the learner's view of the Speaking interview follows the page language.
test('the Speaking interview is translated for a learner; the teacher studio stays English',()=>{
 const page=read('src/pages/ielts/IeltsSpeakingPilot.tsx');assert.match(page,/export default withIeltsLocale\(IeltsSpeakingPilot\)/);
 assert.match(page,/const learner = home \? !home\.can_teacher : session \? !session\.can_review : true;/);assert.match(page,/const t = learner \? locale\.t : english;/);
 assert.match(page,/"Listen\. Notice\. Guide\."/,'teacher headings stay literal English');assert.doesNotMatch(page,/★ (Your teacher|Teacher feedback)/,'no star in what a learner reads');
 const ins=read('src/components/ielts/SpeakingInterviewInsights.tsx');assert.match(ins,/const t = teacher \? english : tl;/);assert.match(ins,/<span className="rr-chip"><span>/,'chip text is one run, so its spaces survive');
 const map=read('src/components/ielts/SpeakingMockAnswerMap.tsx');assert.match(map,/const t = teacher \? english : locale\.t;/);
 for(const k of ['This interview samples all three parts. Your teacher listens to every part and gives a Speaking band, a band for each part and a band for each criterion. It is not an official IELTS result.','Recorded examiner · you took this practice mock alone, without supervision.'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.67: the exam room. Around the test the page language; the test itself English.
test('the exam room is translated around the test and the test screen stays English',()=>{
 const page=read('src/pages/ielts/IeltsExamMode.tsx');assert.match(page,/export default withIeltsLocale\(IeltsExamMode\)/);
 assert.match(page,/<div className="min-h-screen bg-slate-50 text-slate-900" \{\.\.\.ENGLISH_CONTENT\}>/,'the test screen is marked as English');
 assert.doesNotMatch(page,/Resume token required|Attempt voided|StateCard/,'the old cards are gone');
 assert.doesNotMatch(page,/body=\{error \?\?/,'the server error text is not shown to a learner');
 assert.match(page,/<IeltsScreenerEvidence result=\{diagnosticResult\}/,'one result body for the saved page and the exam room');
 assert.match(read('src/pages/ielts/IeltsGovernedScreenerResult.tsx'),/<IeltsScreenerEvidence result=\{result\}/);
 const submit=page.slice(page.indexOf('onClick={() => void handleSubmit()}')-420,page.indexOf('onClick={() => void handleSubmit()}'));
 assert.doesNotMatch(submit,/disabled=\{[^}]*saveState === 'saving'/,'Submit is never switched off by a running save');
 assert.match(page,/labels=\{\{ cancel: t\('Keep answering'\), busy: t\('Submitting…'\) \}\} attrs=\{page\}/,'the question before submitting follows the page language');
 const door=read('src/components/ielts/IeltsExamDoor.tsx');assert.match(door,/<bdi dir="ltr">\{clock\}<\/bdi>/);assert.match(door,/className="xr-code" \{\.\.\.ENGLISH_CONTENT\}/);
 const css=read('src/styles/ielts-exam.css');assert.doesNotMatch(css,/calc\(72px/,'no space is kept for a button that is not shown');
 for(const k of ['Stay on this page until you submit. Leaving it, copying or pasting is recorded with your attempt.','You’re offline. Answers are saved on this device. Keep this page open; we’ll send them when you reconnect.','Your latest changes could not save. Keep this page open; we will retry.','The audio could not load. Your answers are safe. Tell your teacher before continuing.','This test is not on your list','Your work is saved. Press the button to open it on this device. The timer does not start again.'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.68: the full mock test. Around the test the page language; the test itself English.
test('the mock test is translated around the test and the test screen stays English',()=>{
 const page=read('src/pages/ielts/IeltsMockTest.tsx');assert.match(page,/export default withIeltsLocale\(IeltsMockTest\)/);
 assert.match(page,/<div className=\{`mk-shell mk-text-\$\{textSize\}`\} \{\.\.\.ENGLISH_CONTENT\}>/,'the test screen is marked as English');
 assert.match(page,/<div className="mk-banner" role="alert" \{\.\.\.own\}>/,'recording trouble follows the page language');
 assert.match(page,/setAudioReady\(true\)/,'the sound check is redrawn once the recording exists');
 assert.match(page,/failed=\{startError \? say\(startError\) : null\}/,'a failed start keeps the instructions on screen');
 assert.doesNotMatch(page,/<p>\{error\}<\/p>/,'the server error text is not shown as it came');
 const view=read('src/components/ielts/mock/MockResultView.tsx');assert.match(view,/focus=\{\{ label: t\('Mock tests'\)/);assert.match(view,/className="mk-essay" \{\.\.\.ENGLISH_CONTENT\}/);assert.match(view,/className="mk-comment" \{\.\.\.ENGLISH_CONTENT\}/);
 const desk=read('src/pages/ielts/IeltsMockMarking.tsx');assert.equal((desk.match(/translate="no" data-no-interface-translation="true"/g)||[]).length,4,'the marker reads the essay exactly as it was written');
 const css=read('src/styles/ielts-mock-cbt.css');assert.match(css,/\.mk-num \{ min-width: 44px; height: 44px; \}/);assert.match(css,/\.mk-btn--finish \{ min-height: 44px;/);
 for(const k of ['The recording plays once only.','{once} It cannot be paused or replayed.','Offline: answers kept on this device','Pasting is turned off in the test. Please type your answer.','Once you finish, you cannot come back to {skill}.','Something went wrong. Check your connection and try again.','This mock test is not open for your account yet.'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.68, last part: the three old learner pages and the query helper.
test('the old practice test, its guard and the old pack address follow the page language',()=>{
 const trial=read('src/pages/ielts/TrialListeningTest.tsx');assert.match(trial,/export default withIeltsLocale\(TrialListeningTest\)/);
 assert.doesNotMatch(trial,/real IELTS listening audio|PRIME members|Upgrade to Prime|FREE/,'no unchecked promises on the start screen');
 assert.match(trial,/<div \{\.\.\.ENGLISH_CONTENT\} style=\{\{ \n      minHeight: '100vh'/,'its test screen is marked as English');
 assert.match(read('src/pages/ielts/IeltsExtraPracticeGuard.tsx'),/export default withIeltsLocale\(IeltsExtraPracticeGuard\)/);
 const pack=read('src/pages/ielts/IeltsSession.tsx');assert.match(pack,/This practice pack is no longer available/);assert.match(pack,/if \(isLoading && !error\)/);
 const helper=read('src/lib/simple-react-query.tsx');assert.match(helper,/\}, \[client, enabled, keyHash\]\);/,'the request is tied to the content of the key, not to a new array on every render');
 assert.match(helper,/if \(!stopped && n < 2\) timer = setTimeout/,'two second chances, then it stops');
 for(const k of ['This practice pack is no longer available','Your school has switched Extra Practice off for now.','Once a recording starts, you cannot pause it.','Your answers are not saved if you leave this page.'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.70: a lighter first visit.
test('an IELTS learner does not download the game shell, the game sounds or a 5 MB loading picture',()=>{
 const entry=read('index.tsx');assert.doesNotMatch(entry,/^import App\b/m,'the game shell is not part of the first script');
 assert.match(entry,/: \(\) => import\('\.\/App'\);\nconst App = __BH_IELTS_ONLY__ \? \(NotInThisApp as never\) : lazyRetry\(loadApp, 'App'\);/);
 assert.match(entry,/if \(typeof window !== 'undefined' && !IELTS_ADDRESS && !IS_PAPER_APP && !IS_IELTS_APP\) void loadApp\(\)/,'outside IELTS it starts downloading at once');
 const sound=read('services/audioService.ts');assert.match(sound,/audio\.preload = 'none';/);assert.doesNotMatch(sound,/const audio = new Audio\(`\/sounds\//,'no sound is fetched when the page loads');
 assert.match(sound,/if \(!\/\^\\\/ielts\(\\\/\|\$\|-\)\/\.test\(window\.location\.pathname\)\) this\.warm\(\);/,'IELTS pages never fetch them');
 for(const f of ['components/BrainsLoader.tsx','components/TeacherPortal.tsx','components/SchoolAdminPortal.tsx','components/QuestView.tsx'])assert.doesNotMatch(read(f),/\/BRAINS\.svg/,f);
 assert.match(read('components/BrainsLoader.tsx'),/src="\/BRAINS-loader\.webp"/);
});

// IELTS Visual & UX Bible 14.71: moving between IELTS pages.
test('moving between IELTS pages shows no start-up screen, no dark loader and no access card',()=>{
 const entry=read('index.tsx');
 assert.match(entry,/const \[isAuthenticated, setAuthenticated\] = useState<boolean \| null>\(knownSignIn\);/,'a protected page starts from the sign-in answer the last page learned');
 assert.match(entry,/supabase\.auth\.onAuthStateChange\(\(_event, session\) => \{ knownSignIn = !!session; \}\)/,'and that answer follows signing out even when no protected page is open');
 assert.match(entry,/const IeltsHome = lazyScreen\(/);assert.match(entry,/lazyScreen\(\(\) => import\('\.\/components\/ielts\/SchoolAdminIeltsRoute'\), 'SchoolAdminIeltsRoute', \{ warm: true \}\)/);
 assert.match(entry,/className="ielts-page-wait" role="status"/,'while code arrives an IELTS page waits on its own light canvas');
 const lazy=read('src/utils/lazyRetry.ts');assert.match(lazy,/const \[Component\] = useState\(\(\) => \(ready \? ready\.default : Lazy\)\);/,'a page whose code is already here is drawn at once');
 assert.match(lazy,/saveData/,'pages are not fetched ahead on a data-saving connection');
 assert.match(read('src/components/ielts/student/IeltsStudentShell.tsx'),/React\.useEffect\(\(\) => \{ warmIeltsScreens\(\); \}, \[\]\);/);
 const guard=read('components/SchoolProgrammeRouteGuard.tsx');
 assert.match(guard,/subscribeToAccountChanges\(\(\) => allowedBefore\.clear\(\)\)/,'another account never inherits the answer');
 assert.match(guard,/if \(next\.status === 'allowed'\) allowedBefore\.add\(programme\); else allowedBefore\.delete\(programme\);/,'a lock from the new check replaces the remembered answer');
 assert.match(guard,/const entitlements = await getEntitlements\(true\);/,'every page still asks the server');
 const admin=read('components/ielts/SchoolAdminIeltsRoute.tsx');
 assert.match(admin,/learnerBefore = next === 'not_school_admin'/,'only a learner answer is remembered; an admin is always checked afresh');
 assert.match(admin,/subscribeToAccountChanges\(\(\) => \{ learnerBefore = false; \}\)/);
 assert.match(read('src/styles/ielts-experience.css'),/\.ielts-page-wait/);
});

// IELTS Visual & UX Bible 14.72: the Brains Heist IELTS app.
test('the IELTS app opens on IELTS, has no school or game pages and never sends anyone round in a circle',()=>{
 const entry=read('index.tsx');
 assert.match(entry,/if \(IS_IELTS_APP\) \{\n  const target = ieltsAppRedirect\(/,'an address outside IELTS is replaced before anything is drawn');
 assert.match(entry,/element: __BH_IELTS_ONLY__ \? <IeltsAppOutside \/> : <Main \/>/,'the game and school shell is not a page of the IELTS app');
 assert.match(entry,/\.filter\(\(route\) => !IS_IELTS_APP \|\| route\.path === '\*' \|\| route\.path\?\.startsWith\('\/ielts'\) \|\| route\.path\?\.startsWith\('\/auth\/'\)\)/);
 assert.match(entry,/pathname === '\/' && !search \? `\/ielts\$\{hash\}` : '\/ielts\/website'/,'only the plain front door goes to the IELTS home; a school workspace address gets the page that says where it is');
 assert.match(entry,/!IELTS_ADDRESS && !IS_PAPER_APP && !IS_IELTS_APP\) void loadApp\(\)/,'the game shell is never fetched ahead in the IELTS app');
 const page=read('src/pages/ielts/IeltsAppElsewhere.tsx');assert.match(page,/export default withIeltsLocale\(IeltsAppElsewhere\)/);assert.doesNotMatch(page,/<Navigate|useNavigate|useEffect\(\(\) => \{ (window\.location|navigate)/,'that page never redirects by itself');
 assert.match(page,/signOutOfIelts\(\)/,'a staff account can always sign out');
 assert.match(read('src/components/ielts/student/IeltsStudentShell.tsx'),/focus \|\| \(!independent && !IS_IELTS_APP\)/,'a school learner has no "Brains Heist" button leading out of the app');
 assert.match(read('src/pages/ielts/IeltsProgrammeWorkspace.tsx'),/href=\{IS_IELTS_APP \? '\/ielts\/website' : '\/'\}/);
 assert.match(read('src/lib/nativePlatform.ts'),/IS_IELTS_APP \? 'brainsheistielts' : 'brainsheist'/,'its own link scheme, so a sign-in return opens this app');
 assert.match(read('src/lib/nativePlatform.ts'),/IS_IELTS_APP \? \['\/ielts', '\/ielts\/course', '\/ielts\/start'\]/);
 const gradle=read('android/app/build.gradle');assert.match(gradle,/ielts \{\n            dimension "product"\n            applicationId "com\.brainsheist\.ielts"\n            manifestPlaceholders = \[urlScheme: "brainsheistielts"\]/);
 assert.match(read('android/app/src/ielts/res/values/strings.xml'),/<string name="url_scheme">brainsheistielts<\/string>/);
 assert.match(read('android/app/src/main/java/com/brainsheist/app/BlazeWidgetProvider.java'),/context\.getString\(R\.string\.url_scheme\) \+ ":\/\/ielts\/course"/,'the streak widget opens the app it belongs to');
 assert.match(read('android/app/src/ielts/AndroidManifest.xml'),/android\.permission\.CAMERA" tools:node="remove"/);
 for(const k of ['This part of Brains Heist is on the website','This app is for IELTS practice. School, teaching and game pages open at brainsheist.com.','Open brainsheist.com','Back to IELTS','Sign out'])assert.ok(has(k),k);
});

// IELTS Visual & UX Bible 14.73: the new 3D Blaze.
test('Blaze is built in code: no model download, hand-timed moves, effects on the beat, room to move',()=>{
 const view=read('src/components/ielts/Blaze3D.tsx');
 assert.doesNotMatch(view,/\.glb|GLTFLoader|AnimationMixer/,'no model file is fetched');
 assert.match(view,/import \{ createBlaze, type BlazeMove \} from '\.\/blazeModel';/);
 assert.match(view,/const tapMoves: BlazeMove\[\] = \['jump', 'cheer', 'greet', 'dance', 'clap', 'laugh'\];/);
 assert.match(view,/play\('sigh'\);\n        void playBrandSound\('streakSleepy'\);/,'a tired Blaze answers a tap too');
 assert.match(view,/const bleed = size >= 80 \? 1\.9 : 1;/,'the big Blazes have room around them; the small tile keeps to its tile');
 assert.match(view,/effects: full \? 1 : 0\.5,/,'Light thins the effects out');
 assert.match(view,/if \(isNativeApp\(\)\) void haptic\(kind === 'clap' \? 'tap' : 'hit'\)/,'the website stays still and silent');
 const model=read('src/components/ielts/blazeModel.js');
 for(const move of ['greet','jump','cheer','dance','clap','laugh','sigh'])assert.match(model,new RegExp('\\n    '+move+': \\{ len: '),move);
 for(const piece of ['dust(','ring(','burst(','fountain(','speedLines(','swish(','smoke(','spinTrail'])assert.ok(model.includes(piece),piece);
 assert.match(model,/if \(freeze > 0\) \{ freeze -= dt; moveStart \+= dt; \}/,'a held beat on the biggest impact');
 assert.doesNotMatch(model,/sparkle|starTexture|fourPoint/i,'no sparkle stars');
 assert.match(read('src/styles/ielts-course.css'),/\.blaze3d\[data-bleed\] canvas \{[^}]*pointer-events: none;/,'the area around him never takes a tap');
 assert.doesNotMatch(read('scripts/prepare-native-web.mjs'),/brains-heist-blaze\.glb/,'the IELTS app no longer ships the old model');
});

// IELTS Visual & UX Bible 14.74: the IELTS app holds only IELTS and updates itself.
test('the IELTS app build drops everything that is not IELTS, and starts its own updater',()=>{
 const entry=read('index.tsx');
 for(const screen of ['FinishSetupModal','EntryScreen','SetupWizard','EmailVerificationScreen','DemoEntryGate','DemoBanner','DemoVisitorsPage','BookedDemoPage','PaperApp','PresentationPage'])
  assert.match(entry,new RegExp('const '+screen+' = __BH_IELTS_ONLY__ \\? \\(NotInThisApp as never\\) : lazyRetry\\('),screen);
 assert.match(entry,/const loadApp: \(\) => Promise<typeof import\('\.\/App'\)> = __BH_IELTS_ONLY__ \? /,'the game shell is not built into the IELTS app');
 assert.match(entry,/element: __BH_IELTS_ONLY__ \? <IeltsAppOutside \/> : <Main \/>/);
 for(const line of entry.split('\n'))if(/lazyRetry\(\(\) => import\('\.\/(components|src\/pages)\/(?!ielts|IELTS|Ielts|auth|PasswordReset)/.test(line)&&!/src\/pages\/auth\//.test(line))assert.match(line,/__BH_IELTS_ONLY__/,'guard this screen too: '+line.trim().slice(0,80));
 assert.match(read('vite.config.ts'),/define: \{ __BH_IELTS_ONLY__: JSON\.stringify\(IELTS_APP_BUILD\) \}/);
 const shell=read('src/native/nativeShell.ts');assert.match(shell,/typeof __BH_IELTS_ONLY__ !== 'undefined' && __BH_IELTS_ONLY__\) void import\('\.\/ieltsLiveUpdate'\)/,'only the IELTS app carries the IELTS updater');
 assert.match(shell,/if \(IS_PAPER_APP\) \{\n    void import\('\.\/paperLiveUpdate'\)/,'Paper keeps its own');
 const flow=read('src/native/ieltsLiveUpdate.ts');assert.match(flow,/await updater\.notifyAppReady\(\);/);assert.match(flow,/checksum: decision\.manifest\.checksum/);
 const publish=read('.github/workflows/ielts-live-update.yml');assert.match(publish,/LIVE_APP: ielts/);assert.match(publish,/Only main publishes to ielts-live/);assert.match(publish,/export VITE_APP_FLAVOR=ielts/);
 assert.match(read('scripts/paper-live-publish.sh'),/APP="\$\{LIVE_APP:-paper\}"/,'Paper stays the default of the shared publishing script');
 assert.match(read('src/pages/ielts/IeltsAccount.tsx'),/t\('App updated: \{date\}'/);
 for(const k of ['Updating Brains Heist IELTS…','A few seconds. Your progress is safe.','Please update Brains Heist IELTS','Update on Google Play','Later','App updated: {date}'])assert.ok(has(k),k);
});
