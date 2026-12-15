import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IELTS_COURSE_ROUTE, cachedIeltsCourseState, fetchIeltsCourseState, type IeltsCourseState } from '../../../../services/ieltsCourseService';
import { IELTS_MOCKS_ROUTE, fetchMockHome, type MockHomeEntry } from '../../../../services/ieltsMockCbtService';
import { useIeltsAudience } from '../../../lib/ieltsAudience';
import { useSpeakingMocks } from './IeltsSpeakingMockWork';
import { openSet, openTargeted, useIeltsStudentWork } from './useIeltsStudentWork';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const parts = (list: Array<string | false | 0>) => list.filter(Boolean).join(' · ');

/**
 * Journey: the student's work of every kind in one place, each with its true state (Visual & UX Bible 6.3). Journey
 * used to list starting checks, teacher assignments and teacher reviews only; the course, targeted tasks and the
 * Speaking practice mock were on other tabs, so the record looked incomplete.
 *
 * A read-only record (Diagnostic Bible 15.1A): counts of work and its state. It shows no marks, bands or judgments,
 * never calls submitted work "done", and a kind of work the student does not have is simply not listed.
 */
export default function IeltsJourneyAllWork() {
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
    rows.push({ key: 'course', title: 'Course', state: parts([`${course.units_completed} of ${course.units_total} units finished`, unit ? `next: Unit ${unit.position}` : false]), label: 'Open course', to: IELTS_COURSE_ROUTE });
  }
  const sets = schoolLearner ? work.sets ?? [] : [];
  if (sets.length) {
    const open = sets.filter(openSet);
    const going = open.filter((a) => a.student_status === 'in_progress').length;
    rows.push({ key: 'sets', title: 'Assignments from your teacher', state: parts([open.length - going > 0 && `${open.length - going} not started`, going > 0 && `${going} started`, sets.length - open.length > 0 && `${sets.length - open.length} finished or closed`]), label: 'Open assignments', to: '/ielts/practice/assigned' });
  }
  const tasks = schoolLearner ? work.tasks ?? [] : [];
  if (tasks.length) {
    const fresh = tasks.filter((t) => t.status === 'assigned').length;
    const going = tasks.filter((t) => t.status === 'in_progress').length;
    const waiting = tasks.filter((t) => t.status === 'submitted' && !t.reviewed).length;
    const reviewed = tasks.filter((t) => t.reviewed).length;
    const closed = tasks.filter((t) => t.status === 'closed' && !t.reviewed).length;
    rows.push({ key: 'targeted', title: 'Targeted tasks', state: parts([fresh > 0 && `${fresh} not started`, going > 0 && `${going} started`, waiting > 0 && `${waiting} sent, waiting for your teacher`, reviewed > 0 && `${reviewed} with teacher feedback`, closed > 0 && `${closed} closed`]), label: tasks.some(openTargeted) ? 'Open targeted tasks' : 'See targeted tasks', to: '/ielts/practice/targeted' });
  }
  if (schoolLearner && work.waiting > 0) {
    rows.push({ key: 'locked', title: 'Tasks waiting for your starting checks', state: count(work.waiting, 'task opens', 'tasks open') + ' when your starting checks are done', label: 'See starting checks', to: '#checks' });
  }
  const mockList = mocks ?? [];
  if (mockList.length) {
    const ready = mockList.filter((m) => m.state === 'ready').length;
    const going = mockList.filter((m) => m.state === 'in_progress').length;
    const sent = mockList.filter((m) => m.state === 'finished').length;
    const checked = mockList.filter((m) => m.state === 'reviewed').length;
    rows.push({ key: 'mock', title: 'Speaking practice mock', state: parts([ready > 0 && `${ready} not started`, going > 0 && `${going} started`, sent > 0 && `${sent} sent, waiting for your teacher`, checked > 0 && `${checked} checked by your teacher`]), label: 'Open the mock', to: '/ielts/speaking-mock' });
  }
  const sittings = mockTests.flatMap((e) => e.attempts ?? []);
  const toStart = mockTests.filter((e) => e.available && !(e.attempts ?? []).some((a) => a.status === 'in_progress')).length;
  if (sittings.length || toStart) {
    const going = sittings.filter((a) => a.status === 'in_progress').length;
    const finished = sittings.filter((a) => a.status === 'completed').length;
    rows.push({ key: 'mocktests', title: 'Mock tests', state: parts([toStart > 0 && `${toStart} open to start`, going > 0 && `${going} started`, finished > 0 && `${finished} finished`]), label: 'Open mock tests', to: IELTS_MOCKS_ROUTE });
  }
  if (rows.length === 0) return null;

  return (
    <section className="isn-allwork" aria-labelledby="isn-allwork-title" data-journey-all-work="">
      <h2 id="isn-allwork-title">All your work</h2>
      <p>Everything you have been given, and where it stands.</p>
      <ul className="isn-allwork-list">
        {rows.map((r) => (
          <li key={r.key} className="isn-allwork-row" data-work={r.key}>
            <strong>{r.title}</strong>
            <span>{r.state}</span>
            {r.to.startsWith('#') ? <a href={r.to}>{r.label} →</a> : <Link to={r.to}>{r.label} →</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
