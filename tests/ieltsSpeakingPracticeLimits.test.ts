// One length rule for every Speaking practice task (Visual & UX Bible 1.35.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SPEAKING_FEEDBACK_FLOOR_SECONDS, speakingPracticeLimits } from '../src/lib/ieltsSpeakingPracticeLimits.js';

test('each part has one minimum and one maximum, whatever the task', () => {
  assert.deepEqual(speakingPracticeLimits(1), { minSeconds: 60, maxSeconds: 180, stopsAsInExam: false });
  assert.deepEqual(speakingPracticeLimits(2), { minSeconds: 60, maxSeconds: 120, stopsAsInExam: true });
  assert.deepEqual(speakingPracticeLimits(3), { minSeconds: 120, maxSeconds: 300, stopsAsInExam: false });
  assert.deepEqual(speakingPracticeLimits(null), speakingPracticeLimits(3));
});

test('every handed-in recording is long enough for feedback, and the long turn never asks for more than the exam allows', () => {
  for (const part of [1, 2, 3]) {
    const l = speakingPracticeLimits(part);
    assert.ok(l.minSeconds >= SPEAKING_FEEDBACK_FLOOR_SECONDS, `part ${part} minimum reaches the feedback floor`);
    assert.ok(l.minSeconds < l.maxSeconds, `part ${part} leaves room between minimum and maximum`);
  }
  assert.equal(speakingPracticeLimits(2).maxSeconds, 120);
  const sql = fs.readFileSync('supabase/migrations/20261101150000_ielts_self_paced_practice_feedback.sql', 'utf8');
  assert.match(sql, /duration_seconds, a\.duration, 0\) < 15 then raise exception 'too_short'/, 'the feedback floor in the database is still 15 seconds');
});

test('the Speaking page takes its limits only from the shared rule', () => {
  const page = fs.readFileSync('src/pages/ielts/SpeakingPractice.tsx', 'utf8');
  assert.match(page, /const limits = speakingPracticeLimits\(task\?\.part\);/);
  assert.match(page, /const MIN_RECORDING_SECONDS = limits\.minSeconds;/);
  assert.match(page, /const MAX_RECORDING_SECONDS = limits\.maxSeconds;/);
  assert.doesNotMatch(page, /practice_revision \? 1/, 'reviewed tasks no longer accept a one-second recording');
  assert.doesNotMatch(page, /MAX_RECORDING_SECONDS = 600/);
});

test('the recording really stops at the limit', () => {
  const page = fs.readFileSync('src/pages/ielts/SpeakingPractice.tsx', 'utf8');
  assert.match(page, /if \(recordedSecondsRef\.current >= MAX_RECORDING_SECONDS\) stopRecording\(\);/);
  assert.match(page, /recorder\.state !== 'inactive'/, 'the stop asks the recorder, not a stale isRecording');
  assert.doesNotMatch(page, /mediaRecorderRef\.current && isRecording\)/);
});

test('the recording is started once when preparation ends, outside any state update', () => {
  const page = fs.readFileSync('src/pages/ielts/SpeakingPractice.tsx', 'utf8');
  assert.doesNotMatch(page, /setPreparationTimeLeft\(prev =>/, 'no side effects inside a state updater');
  assert.doesNotMatch(page, /setRecordingDuration\(prev =>/);
});
