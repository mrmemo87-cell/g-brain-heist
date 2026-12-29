import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ieltsMaterialTitle } from '../../../../services/ieltsMaterialCode';
import {
  fetchIeltsStartingPoint,
  startingPointCompleted,
  startingPointEntry,
  startingPointRoute,
  startingPointSkills,
  type IeltsStartingPoint,
} from '../../../../services/ieltsStartingPointService';
import IeltsWorkCard, { dueText, skillName } from './IeltsWorkCard';
import { SpeakingMockWorkCard, useSpeakingMocks } from './IeltsSpeakingMockWork';
import { IeltsWaitingForScreeners } from '../IeltsTargetedPractice';
import { openSet, seenFeedback, useIeltsPracticeReviews, useIeltsStudentWork } from './useIeltsStudentWork';
import { IeltsWaitingDots } from '../IeltsMotion';
import IeltsShellIcon from '../IeltsShellIcon';
import { displayDateLocale } from '../../../utils/displayDate';
import { supabase } from '../../../../services/supabaseClient';
import { cachedIeltsCourseState, fetchIeltsCourseState, type IeltsCourseState } from '../../../../services/ieltsCourseService';
import IeltsCourseEntryCard from '../IeltsCourseEntryCard';
import { pickIeltsNextStep, type NextStepCheck } from './ieltsNextStep';
import { resolveIeltsExtraPracticeAccess } from '../../../../services/ieltsExtraPracticeAccessService';

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Student Home: only what is new or waiting on the student — new work, work in progress and teacher feedback they
 * have not opened yet — plus one line about starting checks if any are left. Everything else lives in its own tab.
 */
export default function IeltsStudentHome() {
  const navigate = useNavigate();
  const work = useIeltsStudentWork();
  const [point, setPoint] = useState<IeltsStartingPoint | null>(null);
  useEffect(() => {
    let active = true;
    fetchIeltsStartingPoint().then((p) => { if (active) setPoint(p); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  // The course is part of "what next" (and the course card below reuses this one read).
  const [course, setCourse] = useState<IeltsCourseState | null>(() => cachedIeltsCourseState());
  useEffect(() => {
    let active = true;
    fetchIeltsCourseState().then((c) => { if (active) setCourse(c); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  // The link to other practice tools is shown only when the school has them switched on; it used to open a page without any.
  const [extraTools, setExtraTools] = useState(false);
  useEffect(() => {
    let active = true;
    resolveIeltsExtraPracticeAccess().then((a) => { if (active) setExtraTools(a.enabled === true); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  // Greet the student by their real first name, not their username.
  const [realName, setRealName] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      const id = data.user?.id;
      if (!id) return null;
      return supabase.from('users').select('full_name').eq('id', id).maybeSingle();
    }).then((res) => {
      const name = (res as { data?: { full_name?: string | null } | null } | null)?.data?.full_name;
      if (active && name && name.trim()) setRealName(name.trim());
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const seen = useMemo(() => seenFeedback(), [work.tasks]);
  const tasks = work.tasks ?? [];
  const sets = work.sets ?? [];
  const practiceReviews = useIeltsPracticeReviews();
  // Speaking practice mocks from a teacher are work too (UX Bible 13.14).
  const mocks = useSpeakingMocks();
  const newMocks = (mocks ?? []).filter((m) => m.state === 'ready');
  const goingMocks = (mocks ?? []).filter((m) => m.state === 'in_progress');
  const targetedFeedback = tasks.filter((t) => t.reviewed && t.status !== 'closed' && !seen.has(t.id));
  // Reviewed practice-assignment essays and recordings count as feedback too, until the student opens them.
  const practiceFeedback = (practiceReviews ?? []).filter((r) => !seen.has(`practice:${r.id}`));
  const feedback = [...targetedFeedback, ...practiceFeedback];
  const newSets = sets.filter((a) => openSet(a) && a.student_status !== 'in_progress');
  const newTasks = tasks.filter((t) => t.status === 'assigned');
  const goingSets = sets.filter((a) => openSet(a) && a.student_status === 'in_progress');
  const goingTasks = tasks.filter((t) => t.status === 'in_progress');
  const waiting = tasks.filter((t) => t.status === 'submitted' && !t.reviewed);
  const newCount = newSets.length + newTasks.length + newMocks.length;
  const goingCount = goingSets.length + goingTasks.length + goingMocks.length;
  // Wait for the practice reviews too, so Home never says "all caught up" while feedback is still loading.
  const loading = (work.tasks === null && !work.tasksError) || practiceReviews === null || mocks === undefined;
  const checksDone = point ? startingPointSkills.filter((s) => startingPointCompleted(point, s)).length : 4;
  const firstName = (realName ?? point?.student_name)?.split(/\s+/)[0];
  const today = new Date().toLocaleDateString(displayDateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  // One next step, chosen from the student's real work (Diagnostic Bible 15B.1). Only checks a student can open alone.
  const openCheck: NextStepCheck | null = point
    ? (['listening', 'reading', 'writing'] as const)
        .filter((skill) => !startingPointCompleted(point, skill) && startingPointEntry(point, skill)?.status === 'ready')
        .map((skill) => ({ skill, route: startingPointRoute(skill) }))[0] ?? null
    : null;
  const next = loading || work.tasksError ? null : pickIeltsNextStep({
    goingMocks, goingTasks, goingSets, targetedFeedback, practiceFeedback, newMocks, newSets, newTasks,
    openCheck, lockedByChecks: work.waiting, course, waitingReview: waiting.length,
  });
  const summary = loading
    ? 'Checking what is new for you…'
    : newCount + goingCount + feedback.length === 0
      ? work.waiting > 0
        ? `${plural(work.waiting, 'task unlocks', 'tasks unlock')} when you finish your starting checks.`
        // Never "all caught up" above a card that asks the student to start or carry on (UX Bible 1.30.0).
        : next?.kind === 'checks'
          ? (checksDone > 0 ? 'Your next starting check is below.' : 'Start with your first check below.')
          : next?.kind === 'course'
            ? (course && course.units_completed > 0 ? 'Carry on with your course below.' : 'Your first step is below.')
            : 'You are all caught up. New work from your teachers will appear here.'
      : [newCount && plural(newCount, 'new task', 'new tasks'), feedback.length && plural(feedback.length, 'piece of feedback', 'pieces of feedback'), goingCount && `${goingCount} to finish`]
          .filter(Boolean).join(' · ');
  const others = Math.max(0, newCount + goingCount + feedback.length - (next && ['continue', 'feedback', 'start'].includes(next.kind) ? 1 : 0));
  let n = 0;

  return (
    <div className="isn-home">
      <section className="isn-hero" aria-labelledby="isn-hello">
        <p className="isn-date">{today}</p>
        <h2 id="isn-hello">{greeting()}{firstName ? `, ${firstName}` : ''}</h2>
        <p className="isn-summary" aria-live="polite">{summary}</p>
        <div className="isn-stats">
          <span className={'isn-stat' + (newCount ? ' is-hot' : '')}><b>{loading ? '–' : newCount}</b> New</span>
          <span className={'isn-stat' + (feedback.length ? ' is-hot' : '')}><b>{loading ? '–' : feedback.length}</b> Feedback</span>
          <span className="isn-stat"><b>{loading ? '–' : goingCount}</b> In progress</span>
        </div>
      </section>

      {next && (
        <section className={'isn-next isn-next--' + next.kind} aria-labelledby="isn-next-title" data-next-step={next.kind}>
          <p className="isn-next-eyebrow">Your next step · {next.eyebrow}</p>
          <h2 id="isn-next-title">{next.title}</h2>
          <p className="isn-next-detail">{next.detail}</p>
          <Link className="isn-next-action" to={next.to}>{next.label} <span aria-hidden="true">→</span></Link>
          {others > 0 && <p className="isn-next-more">Then {plural(others, 'more thing', 'more things')} below.</p>}
        </section>
      )}

      {/* When the course is the next step, the card above already says so: no second card saying the same. */}
      {next?.kind !== 'course' && <IeltsCourseEntryCard onNavigate={navigate} shared={course} own={false} />}

      {work.tasksError && (
        <div role="alert" className="isn-alert">
          <p>We could not check your targeted tasks. Your saved work is safe.</p>
          <button type="button" className="ij-link" onClick={work.reload}>Try targeted practice again</button>
        </div>
      )}

      {loading && <div className="isn-skeletons" role="status" aria-label="Checking your work"><span /><span /></div>}

      {(feedback.length > 0 || newCount > 0) && (
        <section className="isn-section" aria-labelledby="isn-new">
          <h2 id="isn-new" className="isn-section-title"><span className="isn-pulse" aria-hidden="true" />New for you</h2>
          <div className="isn-cards">
            {targetedFeedback.map((t) => (
              <IeltsWorkCard key={t.id} index={n++} tone="feedback" chip="Feedback" kicker={`${skillName(t.skill)} · targeted`} skill={t.skill}
                title={ieltsMaterialTitle(t.display_code, t.title)} meta="Your teacher has reviewed this task."
                action={{ label: 'Read feedback →', to: '/ielts/practice/targeted/' + t.id }} />
            ))}
            {practiceFeedback.map((r) => (
              <IeltsWorkCard key={`practice:${r.id}`} index={n++} tone="feedback" chip="Feedback" kicker={`${skillName(r.skill)} · practice`} skill={r.skill}
                title={r.title} meta="Your teacher has reviewed this and set your band."
                action={{ label: 'Read feedback →', to: `/ielts/review-result/${r.skill}/${encodeURIComponent(r.id)}` }} />
            ))}
            {newMocks.map((m) => <SpeakingMockWorkCard key={m.assignment_id} mock={m} index={n++} />)}
            {newSets.map((a) => (
              <IeltsWorkCard key={a.id} index={n++} tone="new" chip="New" kicker={`Assignment · ${plural(a.item_count ?? a.items?.length ?? 0, 'task', 'tasks')}`}
                title={a.title} meta={dueText(a.due_at) || undefined}
                action={{ label: 'Start →', to: `/ielts/practice/assigned?assignment=${encodeURIComponent(a.id)}` }} />
            ))}
            {newTasks.map((t) => (
              <IeltsWorkCard key={t.id} index={n++} tone="new" chip="New" kicker={`${skillName(t.skill)} · ${t.purpose === 'independent_check' ? 'fresh check' : t.origin === 'automatic' ? 'chosen for you' : 'targeted'}`} noteLabel={t.origin === 'automatic' ? 'Why this task' : undefined} skill={t.skill}
                title={ieltsMaterialTitle(t.display_code, t.title)} meta={dueText(t.due_at) || undefined} note={t.reason}
                action={{ label: 'Start task →', to: '/ielts/practice/targeted/' + t.id }} />
            ))}
          </div>
        </section>
      )}

      {!loading && <IeltsWaitingForScreeners count={work.waiting} />}

      {goingCount > 0 && (
        <section className="isn-section" aria-labelledby="isn-going">
          <h2 id="isn-going" className="isn-section-title">Pick up where you left off</h2>
          <div className="isn-cards">
            {goingMocks.map((m) => <SpeakingMockWorkCard key={m.assignment_id} mock={m} index={n++} />)}
            {goingTasks.map((t) => (
              <IeltsWorkCard key={t.id} index={n++} tone="continue" chip="In progress" kicker={`${skillName(t.skill)} · ${t.purpose === 'independent_check' ? 'fresh check' : t.origin === 'automatic' ? 'chosen for you' : 'targeted'}`} noteLabel={t.origin === 'automatic' ? 'Why this task' : undefined} skill={t.skill}
                title={ieltsMaterialTitle(t.display_code, t.title)} meta={dueText(t.due_at) || undefined} note={t.reason}
                action={{ label: 'Continue task →', to: '/ielts/practice/targeted/' + t.id }} />
            ))}
            {goingSets.map((a) => (
              <IeltsWorkCard key={a.id} index={n++} tone="continue" chip="In progress" kicker={`Assignment · ${plural(a.item_count ?? a.items?.length ?? 0, 'task', 'tasks')}`}
                title={a.title} meta={dueText(a.due_at) || undefined}
                action={{ label: 'Continue →', to: `/ielts/practice/assigned?assignment=${encodeURIComponent(a.id)}` }} />
            ))}
          </div>
        </section>
      )}

      {!loading && !work.tasksError && newCount + goingCount + feedback.length === 0 && work.waiting === 0 && next?.kind !== 'checks' && next?.kind !== 'course' && (
        <section className="isn-caught-up" aria-label="All caught up">
          <span className="isn-check" aria-hidden="true">✓</span>
          <div>
            <h2>All caught up</h2>
            <p>Nothing new right now. Your finished work and feedback are in Journey.</p>
          </div>
        </section>
      )}

      {point && checksDone < 4 && (
        <button type="button" className="isn-nudge" onClick={() => navigate('/ielts/journey')}>
          <span className="isn-nudge-icon" aria-hidden="true"><IeltsShellIcon name="journey" size={24} /></span>
          <span className="isn-nudge-text"><strong>Starting checks · {checksDone} of 4 done</strong><small>Finish them to complete your starting point.</small></span>
          <span className="isn-segments" aria-hidden="true">{startingPointSkills.map((s) => <i key={s} className={startingPointCompleted(point, s) ? 'is-done' : ''} />)}</span>
        </button>
      )}

      {waiting.length > 0 && (
        <p className="isn-waiting"><IeltsWaitingDots /> {plural(waiting.length, 'submitted task is', 'submitted tasks are')} waiting for your teacher.</p>
      )}

      {extraTools && <p className="isn-foot"><button type="button" className="ij-link" onClick={() => navigate('/ielts?view=library')}>Explore other practice tools →</button></p>}
    </div>
  );
}
