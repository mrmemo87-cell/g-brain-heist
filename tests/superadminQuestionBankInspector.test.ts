import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { findCorrectOptionIndex, groupQuestionsByPassage, optionLetter, splitQuestionPrompt } from '../components/admin/tabs/questionBankPromptParts';

const migration = readFileSync('supabase/migrations/20260816100000_superadmin_question_bank_inspector.sql', 'utf8');
const service = readFileSync('services/adminQuestionBankService.ts', 'utf8');
const inspector = readFileSync('components/admin/tabs/QuestionBankInspectorTab.tsx', 'utf8');
const inspectorStyles = readFileSync('components/admin/tabs/QuestionBankInspectorTab.css', 'utf8');
const adminPortal = readFileSync('components/AdminPortal.tsx', 'utf8');

test('question-bank catalog fails closed at a dedicated superadmin RPC boundary', () => {
  assert.match(migration, /create or replace function public\.rpc_superadmin_question_bank_inspector/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path = ''/i);
  assert.match(migration, /auth\.uid\(\) is null or not public\.is_superadmin\(auth\.uid\(\)\)/i);
  assert.match(migration, /platform_superadmin_access_required/i);
  assert.match(migration, /revoke all on function public\.rpc_superadmin_question_bank_inspector[\s\S]+from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.rpc_superadmin_question_bank_inspector[\s\S]+to authenticated, service_role/i);
});

test('catalog separates verified, teacher and retired records without losing provenance', () => {
  assert.match(migration, /when q\.content_origin = 'brain_heist' and q\.verification_status = 'verified' then 'verified'/i);
  assert.match(migration, /when q\.content_origin = 'teacher' then 'teacher'/i);
  assert.match(migration, /else 'archive'/i);
  assert.match(migration, /left join public\.teachers t on t\.id = q\.teacher_id/i);
  assert.match(migration, /left join public\.users u on u\.id = t\.user_id/i);
  assert.match(migration, /from public\.school_members sm/i);
  assert.match(migration, /left join public\.schools s/i);
  assert.match(migration, /'name', b\.teacher_name/i);
  assert.match(migration, /'schoolName', b\.school_name/i);
  assert.match(migration, /'profileLinked', b\.profile_linked/i);
});

test('superadmin UI clearly identifies the official and teacher-created pools', () => {
  assert.match(service, /supabase\.rpc\('rpc_superadmin_question_bank_inspector'/);
  assert.match(inspector, /Brains Heist Verified Pool/);
  assert.match(inspector, /Teacher Submissions/);
  assert.match(inspector, /Retired Archive/);
  assert.match(inspector, /question\.teacher\.name/);
  assert.match(inspector, /question\.teacher\.schoolName/);
  assert.match(inspector, /Identity link missing/);
  assert.match(inspector, /Protected answer/);
});

test('question-bank navigation and rendering require confirmed superadmin state', () => {
  assert.match(adminPortal, /const SUPERADMIN_TABS:[^\n]+question-bank/);
  assert.match(adminPortal, /isSuperadmin \? SUPERADMIN_TABS : ADMIN_TABS/);
  assert.match(adminPortal, /const \[isSuperadmin, setIsSuperadmin\] = useState\(false\)/);
  assert.match(adminPortal, /supabase\.rpc\('rpc_is_superadmin'\)/);
  assert.match(adminPortal, /(?:activeTab|tab) === 'question-bank' && isSuperadmin && \(/);
  assert.match(adminPortal, /<QuestionBankInspectorTab \/>/);
  assert.match(adminPortal, /React\.lazy\(\(\) => import\('\.\/admin\/tabs\/QuestionBankInspectorTab'\)\)/);
  assert.doesNotMatch(adminPortal, /const ADMIN_TABS:[^\n]+question-bank/);
});
test('reading questions show the text and the question separately without changing stored content', () => {
  const stored = "Read:\nSCHOOL CHESS CLUB\nThe chess club meets every Wednesday at 3:30 in Room 12.\n\nWhere does the chess club meet?";
  assert.deepEqual(splitQuestionPrompt(stored), {
    passage: 'SCHOOL CHESS CLUB\nThe chess club meets every Wednesday at 3:30 in Room 12.',
    stem: 'Where does the chess club meet?',
  });
  assert.deepEqual(splitQuestionPrompt('Read the notice:\r\nBring a notebook.\r\n\r\nWhat should you bring?'), {
    passage: 'Bring a notebook.',
    stem: 'What should you bring?',
  });
  assert.deepEqual(splitQuestionPrompt('Choose the correct sentence.'), { passage: null, stem: 'Choose the correct sentence.' });
  assert.deepEqual(splitQuestionPrompt('Line one\nLine two'), { passage: null, stem: 'Line one\nLine two' });
  assert.deepEqual(splitQuestionPrompt(null), { passage: null, stem: '' });
});

test('the correct option is marked only when the stored answer matches exactly one option', () => {
  assert.equal(findCorrectOptionIndex(['in the library', 'in Room 12'], ' In Room 12 '), 1);
  assert.equal(findCorrectOptionIndex([{ text: 'four' }, { text: 'five' }], 'five'), 1);
  assert.equal(findCorrectOptionIndex(['yes', 'Yes'], 'yes'), -1);
  assert.equal(findCorrectOptionIndex(['a', 'b'], 'c'), -1);
  assert.equal(findCorrectOptionIndex(undefined, 'a'), -1);
  assert.equal(optionLetter(0), 'A');
  assert.equal(optionLetter(3), 'D');
});

test('the question inspector opens above the superadmin shell and can be stepped through', () => {
  assert.match(inspector, /createPortal\(/);
  assert.match(inspector, /document\.querySelector\('\.superadmin-shell'\) \?\? document\.body/);
  assert.match(inspector, /event\.key === 'ArrowLeft' && previousQuestion/);
  assert.match(inspector, /event\.key === 'ArrowRight' && nextQuestion/);
  assert.match(inspector, /\^\(INPUT\|TEXTAREA\|SELECT\)\$/);
  assert.match(inspector, /View as student/);
  assert.match(inspectorStyles, /\.qb-inspector__passage p \{[^}]*white-space: pre-line/);
  assert.match(inspectorStyles, /\.qb-inspector-layer \*::after \{[\s\S]*animation-duration: 0\.01ms !important/);
});

test('consecutive questions on the same reading text are grouped so the text is shown once', () => {
  const text = (passage: string | null, stem: string) => (passage ? `Read:\n${passage}\n\n${stem}` : stem);
  const questions = [
    { n: 1, t: text('Notice A\nLine two', 'Q1?') },
    { n: 2, t: text('Notice A\nLine two', 'Q2?') },
    { n: 3, t: text(null, 'Plain question') },
    { n: 4, t: text('Story B', 'Q4?') },
    { n: 5, t: text('Notice A\nLine two', 'Q5?') },
  ];
  const runs = groupQuestionsByPassage(questions, (question) => question.t);
  assert.deepEqual(runs.map((run) => [run.passage, run.items.map((entry) => entry.item.n)]), [
    ['Notice A\nLine two', [1, 2]],
    [null, [3]],
    ['Story B', [4]],
    ['Notice A\nLine two', [5]],
  ]);
  assert.deepEqual(runs[0].items.map((entry) => entry.stem), ['Q1?', 'Q2?']);
  assert.equal(runs[1].items[0].stem, 'Plain question');

  const printService = readFileSync('services/teacherAssignmentPrintService.ts', 'utf8');
  const scanService = readFileSync('services/scanSheetPrintService.ts', 'utf8');
  const questView = readFileSync('components/QuestView.tsx', 'utf8');
  assert.match(printService, /export const questionsHtml/);
  assert.match(printService, /Read this text for questions \$\{first\}–\$\{last\}/);
  assert.match(scanService, /questionsHtml\(packet\.questions\.map/);
  assert.match(questView, /questionPrompt\.passage \?/);
  assert.match(questView, /whitespace-pre-line">\{questionPrompt\.stem\}/);
});
