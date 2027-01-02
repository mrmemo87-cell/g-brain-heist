import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IELTS_COURSE_ROUTE, cachedIeltsCourseState, fetchIeltsCourseState, type IeltsCourseState } from '../../../../services/ieltsCourseService';
import { IELTS_MOCKS_ROUTE, fetchMockHome, type MockHomeEntry } from '../../../../services/ieltsMockCbtService';
import { useIeltsAudience } from '../../../lib/ieltsAudience';
import { useSpeakingMocks } from './IeltsSpeakingMockWork';
import { openSet, openTargeted, useIeltsStudentWork } from './useIeltsStudentWork';
import { useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';

const parts = (list: Array<string | false | 0>) => list.filter(Boolean).join(' · ');
const Chevron = () => (
  <svg className="isn-allwork-go ielts-go" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

/**
 * Journey: the student's work of every kind in one place, each with its true state (Visual & UX Bible 6.3). Journey
 * used to list starting checks, teacher assignments and teacher reviews only; the course, targeted tasks and the
 * Speaking practice mock were on other tabs, so the record looked incomplete.
 *
 * A read-only record (Diagnostic Bible 15.1A): counts of work and its state. It shows no marks, bands or judgments,
 * never calls submitted work "done", and a kind of work the student does not have is simply not listed.
 */
export default function IeltsJourneyAllWork() {
  const { t } = useIeltsLocale();
  const schoolLearner = useIeltsAudience() === 'school';
  const work = useIeltsStudentWork(schoolLearner);
  const mocks = useSpeakingMocks();
  const [course, setCourse] = useState<IeltsCourseState | null>(() => cachedIeltsCourseState());
  useEffect(() => {
    let alive = true;
    fetchIeltsCourseState().then((c) => { if (alive) setCourse(c); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  // Computer mock tests; a failed read just leaves the row out.
  const [mockTests, setMockTests] = useState<MockHomeEntry[]>([]);
  useEffect(() => {
    let alive = true;
    fetchMockHome().then((e) => { if (alive) setMockTests(e ?? []); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const rows: Array<{ key: string; title: string; state: string; label: string; to: string }> = [];
  if (course && course.units_total > 0) {
    const unit = course.units.find((u) => u.id === course.current_unit_id);
    rows.push({ key: 'course', title: t('Course'), state: parts([t('Units finished: {done} of {total}', { done: course.units_completed, total: course.units_total }), unit ? t('Next: {unit}', { unit: t('Unit {n}', { n: unit.position }) }) : false]), label: t('Open the course'), to: IELTS_COURSE_ROUTE });
  }
  const sets = schoolLearner ? work.sets ?? [] : [];
  if (sets.length) {
    const open = sets.filter(openSet);
    const going = open.filter((a) => a.student_status === 'in_progress').length;
    rows.push({ key: 'sets', title: t('Assignments from your teacher'), state: parts([open.length - going > 0 && t('Not started: {n}', { n: open.length - going }), going > 0 && t('Started: {n}', { n: going }), sets.length - open.length > 0 && t('Finished or closed: {n}', { n: sets.length - open.length })]), label: t('Open assignments'), to: '/ielts/practice/assigned' });
  }
  const tasks = schoolLearner ? work.tasks ?? [] : [];
  if (tasks.length) {
    const fresh = tasks.filter((t) => t.status === 'assigned').length;
    const going = tasks.filter((t) => t.status === 'in_progress').length;
    const waiting = tasks.filter((t) => t.status === 'submitted' && !t.reviewed).length;
    const reviewed = tasks.filter((t) => t.reviewed).length;
    const closed = tasks.filter((t) => t.status === 'closed' && !t.reviewed).length;
    rows.push({ key: 'targeted', title: t('Targeted tasks'), state: parts([fresh > 0 && t('Not started: {n}', { n: fresh }), going > 0 && t('Started: {n}', { n: going }), waiting > 0 && t('Sent, waiting for your teacher: {n}', { n: waiting }), reviewed > 0 && t('With teacher feedback: {n}', { n: reviewed }), closed > 0 && t('Closed: {n}', { n: closed })]), label: t(tasks.some(openTargeted) ? 'Open targeted tasks' : 'See targeted tasks'), to: '/ielts/practice/targeted' });
  }
  if (schoolLearner && work.waiting > 0) {
    rows.push({ key: 'locked', title: t('Tasks waiting for your starting checks'), state: t('Tasks from your teacher that open when your starting checks are done: {n}', { n: work.waiting }), label: t('See starting checks'), to: '#checks' });
  }
  const mockList = mocks ?? [];
  if (mockList.length) {
    const ready = mockList.filter((m) => m.state === 'ready').length;
    const going = mockList.filter((m) => m.state === 'in_progress').length;
    const sent = mockList.filter((m) => m.state === 'finished').length;
    const checked = mockList.filter((m) => m.state === 'reviewed').length;
    rows.push({ key: 'mock', title: t('Speaking practice mock'), state: parts([ready > 0 && t('Not started: {n}', { n: ready }), going > 0 && t('Started: {n}', { n: going }), sent > 0 && t('Sent, waiting for your teacher: {n}', { n: sent }), checked > 0 && t('Checked by your teacher: {n}', { n: checked })]), label: t('Open the mock'), to: '/ielts/speaking-mock' });
  }
  const sittings = mockTests.flatMap((e) => e.attempts ?? []);
  const toStart = mockTests.filter((e) => e.available && !(e.attempts ?? []).some((a) => a.status === 'in_progress')).length;
  if (sittings.length || toStart) {
    const going = sittings.filter((a) => a.status === 'in_progress').length;
    const finished = sittings.filter((a) => a.status === 'completed').length;
    rows.push({ key: 'mocktests', title: t('Mock tests'), state: parts([toStart > 0 && t('Open to start: {n}', { n: toStart }), going > 0 && t('Started: {n}', { n: going }), finished > 0 && t('Finished: {n}', { n: finished })]), label: t('Open mock tests'), to: IELTS_MOCKS_ROUTE });
  }
  if (rows.length === 0) return null;

  return (
    <section className="isn-allwork" aria-labelledby="isn-allwork-title" data-journey-all-work="">
      <h2 id="isn-allwork-title">{t('All your work')}</h2>
      <p>{t('Everything you have been given, and where it stands.')}</p>
      <ul className="isn-allwork-list">
        {rows.map((r) => (
          <li key={r.key} className="isn-allwork-row" data-work={r.key}>
            <strong>{r.title}</strong>
            <span>{r.state}</span>
            {r.to.startsWith('#')
              ? <a href={r.to}><span className="isn-allwork-label">{r.label}</span><Chevron /></a>
              : <Link to={r.to}><span className="isn-allwork-label">{r.label}</span><Chevron /></Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
