// Visual & UX Bible 1.28.0 sections 13.17 and 13.18: "Who has what" and "Give work" on Assign.
import assert from 'node:assert/strict';
import test from 'node:test';
import { assignSummary, defaultLesson, filterCounts, filterRows, newForStep, noteProblem, stepNote, trackerCell, trackerLessons, trackerRows, ASSIGN_DEFAULT_NOTE, TRACKER_NOTE } from '../src/lib/ieltsWorkTracker.js';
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

test('each step says how many of the ticked students still need it', () => {
  const lesson = trackerLessons(tasks)[0];
  const rows = trackerRows([student('a', [item('l30')]), student('b', []), student('c', [item('l30')])], lesson, NOW);
  assert.deepEqual(newForStep(rows, new Set(['a', 'b']), 0), { fresh: 1, have: 1 });
  assert.equal(stepNote({ fresh: 0, have: 0 }), '');
  assert.equal(stepNote({ fresh: 1, have: 0 }), 'New for this student');
  assert.equal(stepNote({ fresh: 3, have: 0 }), 'New for all 3');
  assert.equal(stepNote({ fresh: 0, have: 1 }), 'Already given');
  assert.equal(stepNote({ fresh: 0, have: 2 }), 'Already given to all 2');
  assert.equal(stepNote({ fresh: 2, have: 1 }), 'New for 2, already given to 1');
});

test('the note is optional, but a written note must be long enough for the server to keep', () => {
  assert.equal(noteProblem(''), '');
  assert.equal(noteProblem('   '), '');
  assert.match(noteProblem('too short'), /at least 10 characters/);
  assert.equal(noteProblem('Long enough.'), '');
  assert.match(noteProblem('x'.repeat(1201)), /under 1,200/);
  assert.ok(ASSIGN_DEFAULT_NOTE.length >= 10, 'the default note passes the allocator');
});

test('the summary names everything given and every reason something was not', () => {
  const names = new Map([['a', 'Aida'], ['b', 'Bek'], ['c', 'Cara'], ['d', 'Dan'], ['e', 'Erlan']]);
  const outcome = {
    assigned: [{ student_id: 'a', task_code: 'l30' }, { student_id: 'a', task_code: 'l31' }, { student_id: 'c', task_code: 'l30' }],
    skipped: [
      { student_id: 'c', task_code: 'l31', skill: 'listening', why: 'already_given' },
      { student_id: 'b', task_code: 'l30', skill: 'listening', why: 'needs_screener' }, { student_id: 'b', task_code: 'l31', skill: 'listening', why: 'needs_screener' },
      { student_id: 'd', task_code: 'r74', skill: 'reading', why: 'needs_screener' }, { student_id: 'e', task_code: 'r74', skill: 'reading', why: 'needs_screener' },
      { student_id: 'e', task_code: 'l30', skill: 'listening', why: 'not_eligible' },
      { student_id: 'd', task_code: 'l30', skill: 'listening', why: 'already_waiting' },
    ],
  };
  assert.deepEqual(assignSummary(outcome, names, false), [
    '3 new tasks for 2 students.',
    '1 task already given will be left as they are. To repeat a task, use "One student, one task" below.',
    '1 task already waiting for a student to finish the screeners.',
    'Bek needs a finished Listening screener first, so will get no Listening task.',
    'Dan, Erlan need a finished Reading screener first, so will get no Reading task.',
    'Erlan has no active IELTS place in this school, so will get nothing.',
  ]);
  assert.equal(assignSummary(outcome, names, true)[0], 'Assigned 3 tasks to 2 students.');
  assert.deepEqual(assignSummary({ assigned: [], skipped: [] }, names, false), ['Nothing new to give with this choice.']);
  assert.deepEqual(assignSummary({ assigned: [], skipped: [] }, names, true), ['Nothing was assigned.']);
});
