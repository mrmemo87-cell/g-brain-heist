import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { averageBand, buildLevelReport, overallBand, skillEvidence, LEVEL_REPORT_NOTE, type ExpectedBands } from '../src/lib/ieltsLevelReport.js';
import { buildLevelReportPrint, LEVEL_ROWS_FIRST_PAGE } from '../src/lib/ieltsLevelReportPrint.js';
import { DEFAULT_BOOKLET_PRINT_SETTINGS } from '../src/lib/paperScan/printBooklets.js';
import type { ClassReport, ReportStudent } from '../services/ieltsClassReportService.js';

const section = (state: string, raw: number | null = null, central: number | null = null, label = '') =>
  ({ state, raw, indicative: central === null && !label ? null : { label, low: null, high: null, central } }) as never;

const student = (id: string, over: Partial<ReportStudent> = {}): ReportStudent => ({
  id, name: `Student ${id}`, class_name: '11B', items: [],
  markbook: { mocks: [], course: { done: 0, total: 26 }, official: [] }, ...over,
});

const withMocks: ReportStudent = student('a', {
  markbook: {
    course: { done: 0, total: 26 }, official: [],
    mocks: [
      { key: 'm1', group: 'g1', form: 'M1', title: 'Mock Test 1', delivery: 'paper', source: 'sitting', sat_on: '2026-10-24', practice: false, attempt_no: 1,
        sections: { listening: section('result', 30, 7, '6.5–7.5'), reading: section('not_sat'), writing: section('result', null, 4.5, '4.0–5.0'), speaking: section('not_sat') } },
      { key: 'm2', group: 'g2', form: 'M2', title: 'Mock Test 2', delivery: 'computer', source: 'cbt', sat_on: '2026-11-16', practice: false, attempt_no: 1,
        sections: { listening: section('result', 27, 6.5, '6.0–7.0'), reading: section('result', 11, null, 'Below 5.0'), writing: section('in_progress'), speaking: section('not_part') } },
      { key: 'm1r', group: 'g3', form: 'M1', title: 'Mock Test 1', delivery: 'computer', source: 'cbt', sat_on: '2026-11-20', practice: true, attempt_no: 2,
        sections: { listening: section('result', 38, 8.5, '8.0 or above'), reading: section('not_sat'), writing: section('not_sat'), speaking: section('not_part') } },
    ],
  },
  items: [
    { key: 'sp', kind: 'speaking_mock', title: 'Practice mock', code: null, skill: 'speaking', assigned_at: '2026-11-01', due_at: null, status: 'done', done_at: '2026-11-22T00:00:00Z', score: null, band: { value: 7, label: 'Practice band' }, review: 'reviewed' },
    { key: 'si', kind: 'speaking_interview', title: 'Interview', code: null, skill: 'speaking', assigned_at: '2026-10-01', due_at: null, status: 'done', done_at: '2026-10-10T00:00:00Z', score: null, band: { value: 5.5, label: 'Teacher Speaking band' }, review: 'reviewed' },
  ],
});

const report = (students: ReportStudent[]): ClassReport => ({
  school_id: 'school', scope: { kind: 'batch', value: 'b', name: 'IELTS · October 2026' }, generated_at: '2026-11-29T10:00:00Z', classes: [], batches: [], students,
});
const saved = (id: string, l: number | null, r: number | null, w: number | null, s: number | null): ExpectedBands => ({
  student_id: id, listening: l, reading: r, writing: w, speaking: s, overall: null, note: null, set_at: '2026-11-29T09:00:00Z', set_by: 'Mr. Sobbi',
});

test('the overall uses IELTS rounding and needs all four skill bands', () => {
  assert.equal(overallBand({ listening: 6.5, reading: 6.5, writing: 5, speaking: 7 }), 6.5); // mean 6.25
  assert.equal(overallBand({ listening: 6.5, reading: 6.5, writing: 5.5, speaking: 6 }), 6); // mean 6.125
  assert.equal(overallBand({ listening: 7, reading: 7, writing: 6.5, speaking: 6.5 }), 7); // mean 6.75
  assert.equal(overallBand({ listening: 7, reading: null, writing: 6.5, speaking: 6.5 }), null);
});

test('starting values come only from governed, non-practice evidence', () => {
  const e = skillEvidence(withMocks);
  assert.equal(e.listening.suggestion, 7, 'the average of the two real mocks (7.0 and 6.5 → 6.75 → 7.0), never the practice repeat');
  assert.equal(e.listening.averaged, 2);
  assert.equal(e.listening.unvalued, 0, 'a practice repeat is not an eligible result');
  assert.match(e.listening.lines[0], /practice/);
  assert.equal(e.reading.suggestion, null, 'Below 5.0 gives no central value');
  assert.deepEqual([e.reading.averaged, e.reading.unvalued], [0, 1], 'named as left out, never given an invented value');
  assert.equal(e.reading.tested, true);
  assert.equal(e.writing.suggestion, 4.5);
  assert.equal(e.speaking.suggestion, 5.5, "the teacher's interview band, never the practice mock");
  const none = skillEvidence(student('z'));
  assert.equal(none.listening.suggestion, null);
  assert.equal(none.listening.tested, false);
});

test('the report prints only saved bands and marks judgement-only bands', () => {
  const model = buildLevelReport(report([withMocks, student('b'), student('c')]), [saved('a', 6.5, 5, 5, 6), saved('b', 6, 6, null, null)], 'IELTS · October 2026');
  const [a, b, c] = model.rows;
  assert.equal(a.overall, 5.5);
  assert.deepEqual(a.judgementOnly, []);
  assert.deepEqual(b.judgementOnly, ['listening', 'reading']);
  assert.equal(b.overall, null);
  assert.equal(c.bands.listening, null, 'a starting value that was never saved is not on the report');
  assert.equal(model.missing, 1);
  assert.equal(model.summary.withOverall, 1);
  assert.deepEqual(model.setBy, ['Mr. Sobbi']);

  const doc = buildLevelReportPrint(model, { settings: DEFAULT_BOOKLET_PRINT_SETTINGS, schoolName: 'Silk Road International School', schoolLogoUrl: 'https://x.supabase.co/storage/v1/object/public/school-logos/logo.jpg', generatedAt: '2026-11-29T10:00:00Z', documentId: 'CLS-TEST' });
  assert.equal(doc.pages, 1);
  assert.match(doc.html, /school-logos\/logo\.jpg/);
  assert.match(doc.html, /Not an official IELTS result\./);
  assert.match(doc.html, /Teacher&#39;s expected band|Teacher's expected band/);
  assert.match(doc.html, /Not yet estimated/);
  assert.match(doc.html, /6\.0<sup>\*<\/sup>/);
  assert.match(doc.html, /A4 · Portrait/);
  assert.match(LEVEL_REPORT_NOTE, /not a test score, not a calibrated prediction and not an official IELTS result/);
});

test('long batches continue on further pages', () => {
  const many = Array.from({ length: LEVEL_ROWS_FIRST_PAGE + 5 }, (_, i) => student(`s${i}`));
  const doc = buildLevelReportPrint(buildLevelReport(report(many), [], 'Batch'), { settings: DEFAULT_BOOKLET_PRINT_SETTINGS, schoolName: 'School', generatedAt: '2026-11-29T10:00:00Z' });
  assert.equal(doc.pages, 2);
  assert.match(doc.html, /continued/);
});

test('the database keeps expected bands staff-only, validated and append-only', () => {
  const sql = readFileSync('supabase/migrations/20261129120000_ielts_teacher_expected_bands.sql', 'utf8');
  assert.match(sql, /revoke all on private\.ielts_teacher_expected_bands from public, anon, authenticated/);
  assert.equal((sql.match(/can_manage_ielts_practice_school\(p_school_id\)/g) ?? []).length, 2);
  assert.match(sql, /private\.can_review_ielts_speaking_student\(v_student\)/);
  assert.match(sql, /b \* 2 <> trunc\(b \* 2\)/);
  assert.doesNotMatch(sql, /\b(update|delete from)\s+private\.ielts_teacher_expected_bands/i);
  assert.match(sql, /revoke all on function public\.rpc_ielts_save_expected_bands\(uuid, jsonb\) from public, anon/);
});

test('students never get the level report: it is reached only from the teacher class report', () => {
  const classReport = readFileSync('src/components/ielts/teacher/IeltsClassReport.tsx', 'utf8');
  assert.match(classReport, /Level report for administration/);
  const editor = readFileSync('src/components/ielts/teacher/IeltsLevelReport.tsx', 'utf8');
  assert.match(editor, /Only saved bands are printed\. Students do not see this report\./);
  assert.match(editor, /Average of \$\{offered\[skill\]\.averaged\} results · not saved/);
  assert.match(editor, /From 1 result · not saved/);
});

test('several results average to the nearest half band, with .25 and .75 rounding up', () => {
  assert.equal(averageBand([]), null);
  assert.equal(averageBand([6]), 6);
  assert.equal(averageBand([6, 6.5]), 6.5); // 6.25
  assert.equal(averageBand([6, 6, 6.5]), 6); // 6.17
  assert.equal(averageBand([5, 5.5, 6.5, 6.5]), 6); // 5.875
  const many = student('m', { items: [5, 6, 6.5].map((value, i) => ({ key: `w${i}`, kind: 'reviewed_writing', title: 'Task 2', code: null, skill: 'writing', assigned_at: '2026-10-01', due_at: null, status: 'done', done_at: `2026-10-1${i}T00:00:00Z`, score: null, band: { value, label: 'Teacher Writing band' }, review: 'reviewed' })) as never });
  const e = skillEvidence(many);
  assert.deepEqual([e.writing.suggestion, e.writing.averaged], [6, 3]); // 5.83
});
