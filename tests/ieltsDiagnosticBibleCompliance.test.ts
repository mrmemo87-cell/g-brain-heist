import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath: string) => fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('IELTS Diagnostic Bible is wired into the repository agent contract', () => {
  const agents = read('AGENTS.md');
  const bible = read('docs/ielts/IELTS_DIAGNOSTIC_BIBLE.md');

  assert.match(bible, /\*\*Version:\*\* 2\.11\.1/i);
  // v2.11.0 blanks: done is participation only; an empty or flagged check still does not count.
  assert.match(bible, /at least one answer counts as completed in the student's own progress/);
  assert.match(bible, /no answers at all, or whose conditions need a teacher's review, does not count/);
  // v2.9.0 automatic targeted practice: policy states only, guided practice only, feedback never becomes evidence.
  assert.match(bible, /## 15H\. Automatic targeted practice \(policy bh-auto-targeted-v1, provisional\)/);
  assert.match(bible, /One missed question never starts an allocation/);
  assert.match(bible, /nobody else does\*\*: no teacher, school admin or other account can create a targeted allocation/);
  assert.match(bible, /it is never deleted/);
  assert.match(bible, /a later step comes first only when the step before it was already given to the learner; if a later step is the only task that fits, it is still given/);
  assert.match(bible, /Never a screener and never a mock\. An allocation under this rule is \*\*guided practice\*\*; a fresh check is allocated only under rule 9/);
  assert.match(bible, /At most three open automatic allocations per learner and at most one per skill/);
  assert.match(bible, /the feedback is still not evidence, not a band and not part of the learning record/);
  assert.match(bible, /No level is inferred from a score, a band range, a course position or a task title/);
  assert.match(bible, /### 15\.1A Course progress and results over time/);
  assert.match(bible, /It never says improving, up, down, progressing or declining/);
  // v2.8.4: mock sections join Listening and Reading as marks; one paper sitting is never two steps; no combined band.
  assert.match(bible, /as marks out of 40, labelled \*\*mock\*\*/);
  assert.match(bible, /No combined band is calculated for the sitting here/);
  // v2.8.0 teacher's expected band: teacher-set only, staff-only, never produced by the platform or AI.
  assert.match(bible, /### 9\.4A Teacher's expected band for the school's administration/);
  assert.match(bible, /The platform never sets, changes, publishes or shares one\. AI never proposes one\./);
  assert.match(bible, /It is never shown to students or parents/);
  assert.match(bible, /nothing unsaved is stored, counted or printed/);
  // v2.7.5 mock Writing rewrite: practice for everyone, never an indicative range, reviewed on the task it rewrites.
  assert.match(bible, /## 12B\. Mock Writing on computer: rewrite after feedback, or first sitting/);
  assert.match(bible, /\*\*Rewrite \(practice\)\.\*\*[^\n]*never an indicative band range/);
  assert.match(bible, /\*\*First sitting \(a real mock\)\.\*\*[^\n]*the AI check[^\n]*is a \*\*teacher-only\*\* aid/);
  assert.match(bible, /never a score, never an automatic penalty and never shown to the student/);
  assert.match(bible, /never one the student already has or had/);
  // v2.7.0 recorded-examiner Speaking mock: practice only, screener content excluded, voice consent gated.
  assert.match(bible, /### 10\.12 Recorded-examiner Speaking practice mock/);
  assert.match(bible, /It is practice\. It is never a screener/);
  assert.match(bible, /Screener packages, including Interview A, are never used for a mock/);
  assert.match(bible, /The examiner never praises, corrects, hints, reacts or scores/);
  assert.match(bible, /answers are stored but no recording is used to improve any system or model/);
  // v2.0 closed loop: honest ranges, provisional policy and evidence capture, without weakening official-result limits.
  assert.match(bible, /## 0\. What Brains Heist is for, and what makes it different/);
  assert.match(bible, /### 9\.5 Indicative band range policy bh-indicative-v1/);
  assert.match(bible, /Never show the central value alone/);
  assert.match(bible, /never applies to General Training/);
  assert.match(bible, /### 8A\.4A Default policy bh-learning-policy-v1 \(provisional\)/);
  assert.match(bible, /Teacher confirmation remains required for persistent and resolved/);
  assert.match(bible, /AI feedback is not evidence/);
  assert.match(bible, /## 12A\. Mocks and fresh checks feed the learning record/);
  assert.match(bible, /## 18A\. Real outcome tracking/);
  assert.match(bible, /The reviewer is always a named human; AI never records approval/);
  assert.match(bible, /### 9\.1 No naïve percentage ladder/);
  assert.match(bible, /Pronunciation must not be scored from transcript text alone/);
  assert.match(bible, /## 15F\. Screeners remain separate from later practice/);
  assert.match(bible, /Screeners are initial assessments\. They must never appear/i);
  assert.match(bible, /## 15E\. Material originality and intentional variants/);
  assert.match(bible, /All new content requires a human content comparison/);
  assert.match(bible, /An exact complete copy has no override/);
  assert.match(bible, /## 15D\. Stable task codes and assignment history/);
  assert.match(bible, /never.*reuse a retired code/is);
  assert.match(bible, /code identifies a canonical material, not an allocation, an attempt/);
  assert.match(agents, /docs\/ielts\/IELTS_DIAGNOSTIC_BIBLE\.md/i);
  assert.match(agents, /Before making \*\*any\*\* change that can affect IELTS diagnostics/i);
});

test('unverified public Listening screener content is retired from delivery', () => {
  const hero = read('src/components/ielts/IeltsAnimatedHero.tsx');
  const screener = read('src/pages/ielts/TrialListeningTask2.tsx');
  const dashboard = read('services/ieltsDashboardService.ts');

  assert.match(hero, /Reviewed Listening Screener/i);
  assert.match(hero, /check availability/i);
  assert.doesNotMatch(hero, /What.?s Your Real IELTS Band Score|demo estimate/i);

  assert.match(screener, /fetchIeltsScreenerCatalog/i);
  assert.match(screener, /launchIeltsScreener/i);
  assert.match(screener, /reviewed Brains Heist content/i);
  assert.doesNotMatch(screener, /travelling to France|92\.4 percent|186 miles per hour|ielts-listening-sample-task-2-form-completion|getBandScore|bandScore|estimated_band/i);

  assert.match(dashboard, /const diagnosticCompleted = false/i);
  assert.match(dashboard, /const practiceScorePercent = null/i);
  assert.match(dashboard, /const weakestSkill: IeltsSkill \| null = null/i);
  assert.doesNotMatch(dashboard, /diagnosticCompleted\s*\?\s*'listening'|estimatedBand|diagnosticEvent/i);
});

test('ordinary Reading and Listening practice never manufacture readiness bands', () => {
  const scoring = read('src/lib/ieltsPracticeScoring.ts');
  const reading = read('src/pages/ielts/ReadingPractice.tsx');
  const listening = read('src/pages/ielts/ListeningPractice.tsx');
  const legacyListening = read('src/pages/ielts/TrialListeningTest.tsx');

  assert.doesNotMatch(scoring, /estimateIeltsBandFromPercent|est_band|bandScore/i);
  assert.doesNotMatch(reading, /Estimated Band Score|estimateIeltsBandFromPercent|estBand:|bandScore/i);
  assert.doesNotMatch(listening, /Estimated Band Score|estBand:|bandScore/i);
  assert.doesNotMatch(legacyListening, /Estimated Band Score|getBandScore|bandScore|getFeedback/i);

  assert.match(reading, /Practice result only — this score is not a verified IELTS readiness band/i);
  assert.match(listening, /Practice result only — this score is not a verified IELTS readiness band/i);
  const objectiveResult = read('src/pages/ielts/IeltsObjectiveResult.tsx');
  const legacyHub = read('components/ielts/IELTSApp.tsx');

  assert.doesNotMatch(objectiveResult, /est_band|Estimated readiness band|Unlock your Band|<strong>Weakness:<\/strong>/i);
  assert.match(objectiveResult, /Practice result:/i);
  assert.doesNotMatch(legacyHub, /latestMockBand|Latest mock band/i);
  assert.match(legacyHub, /Reviewed task band/i);
});


test('school readiness fails closed until governed diagnostic evidence exists', () => {
  const migration = read('supabase/migrations/20261005111500_ielts_diagnostic_bible_alignment.sql');

  assert.match(
    migration,
    /create or replace function public\.rpc_ielts_school_student_snapshot\(p_student_id uuid\)[\s\S]*as \$\$[\s\S]*end;\s*\$\$;/i,
    'school snapshot wrapper must use a valid PL/pgSQL dollar-quoted body',
  );
  assert.doesNotMatch(migration, /\nas \$(?!\$)\n|\n\$(?!\$);\n/, 'migration must not contain single-dollar function delimiters');
  const schoolResults = read('components/school-admin/tabs/IeltsResultsTab.tsx');
  const journey = read('src/pages/ielts/components/IeltsStudentJourney.tsx').replace(/\s+/g, ' ');

  assert.match(migration, /ielts_latest_skill_readiness[\s\S]*where false;/i);
  assert.match(migration, /revoke all on function public\.ielts_estimated_readiness_band\(numeric,numeric,numeric\) from public, anon, authenticated/i);
  assert.match(migration, /'\{latest_overall_estimate\}', 'null'::jsonb/i);
  assert.match(migration, /'\{summary,average_estimated_overall\}'[\s\S]*'null'::jsonb/i);

  assert.match(schoolResults, /Practice results are not promoted into readiness/i);
  assert.match(journey, /cannot give a reliable overall band/i);
});

test('productive-skill AI remains provisional and evidence-bounded', () => {
  const edge = read('supabase-functions/ielts_ai_review_draft/index.ts');

  assert.match(edge, /provisional TASK-SPECIFIC draft/i);
  assert.match(edge, /Set band_estimate to null/i);
  assert.match(edge, /Do NOT score pronunciation from transcript text/i);
  assert.match(edge, /human reviewer must listen to the audio/i);
  assert.doesNotMatch(edge, /You are an IELTS (?:Writing|Speaking) reviewer/i);
});

test('unreviewed AI-generated IELTS packs cannot create new trusted sessions', () => {
  const edge = read('supabase/functions/ielts_session/index.ts');
  const sessionPage = read('src/pages/ielts/IeltsSession.tsx');

  assert.match(edge, /REVIEWED_CONTENT_REQUIRED/i);
  assert.match(edge, /LEGACY_AI_SCORING_DISABLED/i);
  assert.doesNotMatch(edge, /OPENAI_API_KEY|requestPackFromOpenAI|requestMarkingFromOpenAI/i);
  assert.match(sessionPage, /Practice-only session/i);
  assert.match(sessionPage, /not a verified .*IELTS readiness estimate/i);
});
