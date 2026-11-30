// Visual & UX Bible 1.27.0 section 13.17: "Who has what" on Assign (one row per student, one column per lesson step).
import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultLesson, filterCounts, filterRows, trackerCell, trackerLessons, trackerRows, TRACKER_NOTE } from '../src/lib/ieltsWorkTracker.js';
import type { ReportItem, ReportStudent } from '../services/ieltsClassReportService.js';

const NOW = Date.parse('2026-11-30T08:00:00Z');
const tasks = [
  { code: 'l32', title: 'Listening Lesson 10 step 3 of 6: Notes in different words', skill: 'listening' as const, purpose: 'guided_practice', display_code: 'L-032' },
  { code: 'l30', title: 'Listening Lesson 10 step 1 of 6: Follow the signposts', skill: 'listening' as const, purpose: 'guided_practice', display_code: 'L-030' },
  { code: 'l31', title: 'Listening Lesson 10 step 2 of 6: Expected or actual?', skill: 'listening' as const, purpose: 'guided_practice', display_code: 'L-031' },
  { code: 'r74', title: 'Lesson 18 step 1 of 6: Skim first: one line per paragraph', skill: 'reading' as const, purpose: 'guided_practice', display_code: 'R-074' },
  { code: 'w1', title: 'Explain one example', skill: 'writing' as const, purpose: 'guided_practice', display_code: 'W-001' },
];
const item = (code: string, over: Partial<ReportItem> = {}): ReportItem => ({
  key: 'targeted:' + code, kind: 'targeted_practice', title: code, code: null, skill: 'listening', assigned_at: '2026-11-28T08:00:00Z', due_at: null,
  status: 'not_started', done_at: null, score: null, review: null, ...over,
});
const student = (id: string, items: ReportItem[]): ReportStudent => ({ id, name: id, class_name: '10A', items });

test('lessons follow teaching order, skill by skill, with the short codes teachers know', () => {
  const lessons = trackerLessons(tasks);
  assert.deepEqual(lessons.map((l) => l.family), ['listening:lesson:10', 'reading:lesson:18', 'writing:single']);
  assert.deepEqual(lessons[0].steps.map((s) => [s.stepLabel, s.displayCode, s.title]), [
    ['Step 1 of 6', 'L-030', 'Follow the signposts'], ['Step 2 of 6', 'L-031', 'Expected or actual?'], ['Step 3 of 6', 'L-032', 'Notes in different words']]);
});

test('the tracker opens on the lesson given most recently, or the first lesson when nothing was given', () => {
  const lessons = trackerLessons(tasks);
  assert.equal(defaultLesson(lessons, []), 'listening:lesson:10');
  const students = [student('a', [item('l30', { assigned_at: '2026-11-01T00:00:00Z' }), item('r74', { assigned_at: '2026-11-20T00:00:00Z' })])];
  assert.equal(defaultLesson(lessons, students), 'reading:lesson:18');
  assert.equal(defaultLesson(lessons, [student('b', [{ ...item('l30'), kind: 'school_practice', key: 'school:1' }])]), 'listening:lesson:10', 'other kinds of work do not choose the lesson');
});

test('a cell keeps the true state: marks are marks, review and shared feedback stay separate', () => {
  assert.deepEqual(trackerCell(undefined, NOW), { state: 'none', text: '·', sub: '', label: 'Not given', toReview: false });
  assert.equal(trackerCell(item('l30'), NOW).text, 'Not started');
  assert.equal(trackerCell(item('l30', { due_at: '2026-11-29T00:00:00Z' }), NOW).text, 'Overdue');
  assert.equal(trackerCell(item('l30', { status: 'in_progress' }), NOW).text, 'Started');
  const marked = trackerCell(item('l30', { status: 'done', score: { raw: 4, total: 6 }, review: 'waiting' }), NOW);
  assert.deepEqual([marked.text, marked.sub, marked.toReview], ['4 / 6', 'to review', true]);
  const shared = trackerCell(item('l30', { status: 'done', score: { raw: 5, total: 6 }, review: 'reviewed' }), NOW);
  assert.deepEqual([shared.text, shared.sub, shared.toReview], ['5 / 6', 'feedback shared', false]);
  assert.equal(trackerCell(item('w1', { status: 'done', review: 'waiting' }), NOW).text, 'To review');
  assert.equal(trackerCell(item('w1', { status: 'done', review: 'reviewed' }), NOW).text, 'Feedback shared');
  assert.equal(trackerCell(item('w1', { status: 'done' }), NOW).text, 'Submitted', 'submitted is never shown as feedback shared');
  assert.doesNotMatch(marked.label + shared.label, /band/i);
});

test('rows count what was given, name the next step not given, and filter by what needs the teacher', () => {
  const lesson = trackerLessons(tasks)[0];
  const rows = trackerRows([
    student('aida', [item('l30', { status: 'done', score: { raw: 6, total: 6 }, review: 'reviewed' }), item('l31', { status: 'done', score: { raw: 3, total: 6 }, review: 'waiting' })]),
    student('bek', [item('l30', { assigned_at: '2026-11-01T00:00:00Z', status: 'done', score: { raw: 2, total: 6 } }), item('l30', { assigned_at: '2026-11-20T00:00:00Z' }), item('l31', { status: 'in_progress' }), item('l32')]),
    student('cara', [item('r74')]),
    student('dan', [item('l30', { status: 'excused' })]),
  ], lesson, NOW);
  assert.deepEqual(rows.map((r) => r.progress), ['2 of 2 done · 1 to review', '0 of 3 done', 'Nothing given yet', 'Nothing given yet']);
  assert.deepEqual(rows.map((r) => r.next?.displayCode ?? null), ['L-032', null, 'L-030', 'L-031']);
  assert.equal(rows[1].cells[0].text, 'Not started', 'a repeat shows the newest assignment');
  assert.deepEqual(filterCounts(rows), { all: 4, review: 1, not_started: 1, started: 1, none: 2 });
  assert.deepEqual(filterRows(rows, 'review').map((r) => r.id), ['aida']);
  assert.deepEqual(filterRows(rows, 'none').map((r) => r.id), ['cara', 'dan']);
  assert.deepEqual(trackerRows([student('x', [])], undefined, NOW), []);
});

test('the note says marks are not bands and that finishing is participation', () => {
  assert.match(TRACKER_NOTE, /not IELTS bands/);
  assert.match(TRACKER_NOTE, /not an official IELTS result/);
  assert.match(TRACKER_NOTE, /participation, not improvement/);
});
