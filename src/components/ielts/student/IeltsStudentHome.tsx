import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../../../styles/ielts-course.css';
import '../../../styles/ielts-school-home.css';
import { ieltsMaterialTitle } from '../../../../services/ieltsMaterialCode';
import {
  fetchIeltsStartingPoint,
  startingPointCompleted,
  startingPointEntry,
  startingPointRoute,
  startingPointSkills,
  type IeltsStartingPoint,
} from '../../../../services/ieltsStartingPointService';
import { useSpeakingMocks } from './IeltsSpeakingMockWork';
import { openSet, seenFeedback, useIeltsPracticeReviews, useIeltsStudentWork } from './useIeltsStudentWork';
import IeltsStudentShell from './IeltsStudentShell';
import IeltsSkillIcon from '../IeltsSkillIcon';
import IeltsShellIcon from '../IeltsShellIcon';
import { IeltsStreakCard, useIeltsCourseHabit } from '../IeltsCourseHabit';
import { IeltsExamCountdown, IeltsExamPlanSheet } from '../IeltsExamPlan';
import { supabase } from '../../../../services/supabaseClient';
import { IELTS_COURSE_ROUTE, cachedIeltsCourseState, fetchIeltsCourseState, type IeltsCourseState } from '../../../../services/ieltsCourseService';
import { pickIeltsNextStep, type NextStepCheck, type NextStepText } from './ieltsNextStep';
import { resolveIeltsExtraPracticeAccess } from '../../../../services/ieltsExtraPracticeAccessService';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';
import { withIeltsLocale } from '../../../i18n/ielts/IeltsLocale';
import { ieltsDateLocale } from '../../../i18n/ielts/translate';
import type { IeltsMessageKey } from '../../../i18n/ielts/messages';

const GREETINGS: { until: number; plain: IeltsMessageKey; named: IeltsMessageKey }[] = [
  { until: 5, plain: 'Working late', named: 'Working late, {name}' },
  { until: 12, plain: 'Good morning', named: 'Good morning, {name}' },
  { until: 18, plain: 'Good afternoon', named: 'Good afternoon, {name}' },
  { until: 24, plain: 'Good evening', named: 'Good evening, {name}' },
];
const SKILLS = ['listening', 'reading', 'writing', 'speaking'] as const;
type Skill = (typeof SKILLS)[number];
const skillLabel = (skill?: string | null) => (skill ? skill[0].toUpperCase() + skill.slice(1) : '');

interface WorkRow { key: string; skill?: string | null; title: React.ReactNode; kind: string; due?: string; late?: boolean; to: string }

const Arrow = () => (
  <svg className="ish-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Chevron = () => (
  <svg className="ish-arrow ish-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
);

/**
 * Home for a learner with a school IELTS teacher (IELTS Visual & UX Bible 14.59): the streak, one next step chosen
 * from the learner's real work (Diagnostic Bible 15B.1), then feedback to read, new work and work in progress as
 * short rows, then the starting checks and the learner's own course. Everything else lives in its own tab.
 */
export default function IeltsStudentHome() {
  const navigate = useNavigate();
  const { t, language } = useIeltsLocale();
  const work = useIeltsStudentWork();
  const { habit, setHabit } = useIeltsCourseHabit();
  const [planOpen, setPlanOpen] = useState(false);
  const [point, setPoint] = useState<IeltsStartingPoint | null>(null);
  useEffect(() => {
    let active = true;
    fetchIeltsStartingPoint().then((p) => { if (active) setPoint(p); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  // The course is part of "what next" (and the course strip below reuses this one read).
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
  const targetedFeedback = tasks.filter((task) => task.reviewed && task.status !== 'closed' && !seen.has(task.id));
  // Reviewed practice-assignment essays and recordings count as feedback too, until the student opens them.
  const practiceFeedback = (practiceReviews ?? []).filter((r) => !seen.has(`practice:${r.id}`));
  const newSets = sets.filter((a) => openSet(a) && a.student_status !== 'in_progress');
  const newTasks = tasks.filter((task) => task.status === 'assigned');
  const goingSets = sets.filter((a) => openSet(a) && a.student_status === 'in_progress');
  const goingTasks = tasks.filter((task) => task.status === 'in_progress');
  const waiting = tasks.filter((task) => task.status === 'submitted' && !task.reviewed);
  // Wait for the practice reviews too, so Home never says "up to date" while feedback is still loading.
  const loading = (work.tasks === null && !work.tasksError) || practiceReviews === null || mocks === undefined;
  const checksDone = point ? startingPointSkills.filter((s) => startingPointCompleted(point, s)).length : 4;
  const firstName = (realName ?? point?.student_name)?.split(/\s+/)[0];
  const hour = new Date().getHours();
  const greet = GREETINGS.find((g) => hour < g.until) ?? GREETINGS[1];
  const greeting = firstName ? t(greet.named, { name: firstName }) : t(greet.plain);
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
  const say = (text?: NextStepText) => (text ? t(text[0] as IeltsMessageKey, text[1]) : '');

  const due = (iso: string | null | undefined): Pick<WorkRow, 'due' | 'late'> => {
    if (!iso || !Number.isFinite(Date.parse(iso))) return {};
    const date = new Date(iso);
    // Whole calendar days on this device: work due yesterday evening is late this morning, not "due today".
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(date) - startOfDay(new Date())) / 86400000);
    const day = date.toLocaleDateString(ieltsDateLocale(language), { day: 'numeric', month: 'short' });
    return { due: days < 0 ? t('Was due {day}', { day }) : days === 0 ? t('Due today') : days === 1 ? t('Due tomorrow') : t('Due {day}', { day }), late: days < 0 };
  };
  const taskKind = (task: (typeof tasks)[number]) =>
    `${skillLabel(task.skill)} · ${t(task.purpose === 'independent_check' ? 'Fresh check' : task.origin === 'automatic' ? 'Chosen for you' : 'Targeted task')}`;
  const taskRow = (task: (typeof tasks)[number]): WorkRow => ({ key: task.id, skill: task.skill, title: ieltsMaterialTitle(task.display_code, task.title), kind: taskKind(task), ...due(task.due_at), to: '/ielts/practice/targeted/' + task.id });
  const setRow = (a: (typeof sets)[number]): WorkRow => ({ key: a.id, title: a.title, kind: `${t('Assignment')} · ${t('Tasks: {n}', { n: a.item_count ?? a.items?.length ?? 0 })}`, ...due(a.due_at), to: `/ielts/practice/assigned?assignment=${encodeURIComponent(a.id)}` });
  const mockRow = (m: NonNullable<typeof mocks>[number]): WorkRow => ({ key: m.assignment_id, skill: 'speaking', title: m.title, kind: t('Speaking practice mock'), to: `/ielts/speaking-mock/${m.assignment_id}` });
  // The step already shown in the card above is not repeated in the lists.
  const rest = (rows: WorkRow[]) => rows.filter((row) => row.to !== next?.to);
  const groups: { id: string; title: string; tone: 'feedback' | 'new' | 'going'; rows: WorkRow[] }[] = [
    { id: 'feedback', title: t('Feedback to read'), tone: 'feedback' as const, rows: rest([
      ...targetedFeedback.map((task) => ({ ...taskRow(task), due: undefined, late: false })),
      ...practiceFeedback.map((r): WorkRow => ({ key: `practice:${r.id}`, skill: r.skill, title: r.title, kind: `${skillLabel(r.skill)} · ${t('Practice')}`, to: `/ielts/review-result/${r.skill}/${encodeURIComponent(r.id)}` })),
    ]) },
    { id: 'going', title: t('Pick up where you left off'), tone: 'going' as const, rows: rest([...goingMocks.map(mockRow), ...goingTasks.map(taskRow), ...goingSets.map(setRow)]) },
    { id: 'new', title: t('New from your teacher'), tone: 'new' as const, rows: rest([...newMocks.map(mockRow), ...newSets.map(setRow), ...newTasks.map(taskRow)]) },
  ].filter((group) => group.rows.length > 0);
  const others = groups.reduce((sum, group) => sum + group.rows.length, 0);
  const nextDue = next && ['continue', 'start'].includes(next.kind)
    ? due([...goingTasks, ...newTasks, ...goingSets, ...newSets].find((w) => next.to.endsWith(encodeURIComponent(w.id)) || next.to.endsWith(w.id))?.due_at)
    : {};

  // The reason for a targeted task stays with it when it is the next step (Visual & UX Bible 13.17: "Why this task").
  const nextTask = next ? tasks.find((task) => next.to === '/ielts/practice/targeted/' + task.id) : undefined;
  const unit = course?.units.find((u) => u.id === course.current_unit_id) ?? null;
  const coursePercent = course && course.units_total ? Math.round((100 * course.units_completed) / course.units_total) : 0;

  return (
    <div className="ic-page ic-page--embedded ish-page">
      {planOpen && habit?.exam && (
        <IeltsExamPlanSheet initial={habit.exam} onClose={() => setPlanOpen(false)} onDone={(plan) => { setHabit(plan); setPlanOpen(false); }} />
      )}
      <IeltsStreakCard habit={habit} onChange={setHabit} greeting={greeting} compact />

      {work.tasksError && (
        <div role="alert" className="ish-alert">
          <p>{t('We could not check your targeted tasks. Your saved work is safe.')}</p>
          <button type="button" onClick={work.reload}>{t('Try again')}</button>
        </div>
      )}

      {loading && <div className="ish-next ish-next--loading" role="status" aria-label={t('Checking what is new for you…')}><span /><span /><span /></div>}

      {next && (
        <section className={'ish-next ish-next--' + next.kind} aria-labelledby="ish-next-title" data-next-step={next.kind}>
          <p className="ish-eyebrow">
            <span>{t('Your next step')} · {say(next.i18n.eyebrow)}{next.i18n.unit ? ` · ${t('Unit {n}', { n: next.i18n.unit })}` : ''}</span>
            {nextDue.due && <span className={'ish-due' + (nextDue.late ? ' is-late' : '')}>{nextDue.due}</span>}
          </p>
          {next.i18n.title
            ? <h1 id="ish-next-title">{say(next.i18n.title)}</h1>
            : <h1 id="ish-next-title" {...ENGLISH_CONTENT}>{next.i18n.unit ? next.title.replace(/^Unit \d+ · /, '') : next.title}</h1>}
          <p className="ish-detail">{say(next.i18n.detail)}</p>
          {nextTask?.reason && next.kind !== 'feedback' && (
            <details className="ish-why">
              <summary>{t(nextTask.origin === 'automatic' || nextTask.purpose === 'independent_check' ? 'Why this task' : 'Teacher’s note')}</summary>
              <p {...ENGLISH_CONTENT}>{nextTask.reason}</p>
            </details>
          )}
          <Link className="ish-go" to={next.to}>{say(next.i18n.label)} <Arrow /></Link>
          {others > 0 && <p className="ish-more">{t('More below: {n}', { n: others })}</p>}
        </section>
      )}

      {groups.map((group) => (
        <section key={group.id} className={'ish-group ish-group--' + group.tone} aria-labelledby={'ish-group-' + group.id}>
          <h2 id={'ish-group-' + group.id}><span>{group.title}</span><b dir="ltr">{group.rows.length}</b></h2>
          <ul>
            {group.rows.map((row) => {
              const skill = SKILLS.includes(row.skill as Skill) ? (row.skill as Skill) : null;
              return (
                <li key={row.key}>
                  <Link to={row.to} className="ish-row">
                    <span className={'ish-row-icon ish-row-icon--' + (skill ?? 'set')} aria-hidden="true">{skill ? <IeltsSkillIcon skill={skill} /> : <IeltsShellIcon name="practice" size={20} />}</span>
                    <span className="ish-row-text">
                      <b {...ENGLISH_CONTENT}>{row.title}</b>
                      <small>{row.kind}{row.due && <> · <span className={row.late ? 'ish-late' : ''}>{row.due}</span></>}</small>
                    </span>
                    <Chevron />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {!loading && work.waiting > 0 && (
        <Link to="/ielts/journey" className="ish-note ish-note--locked">
          <span className="ish-note-icon" aria-hidden="true"><IeltsShellIcon name="lock" size={22} /></span>
          <span className="ish-note-text"><b>{t('Tasks from your teacher that are waiting: {n}', { n: work.waiting })}</b><small>{t('They appear here when you finish your Listening, Reading and Writing starting checks.')}</small></span>
          <Chevron />
        </Link>
      )}

      {point && checksDone < 4 && (
        <Link to="/ielts/journey" className="ish-note">
          <span className="ish-note-icon" aria-hidden="true"><IeltsShellIcon name="journey" size={22} /></span>
          <span className="ish-note-text">
            <b>{t('Starting checks')} · {t('Done: {done} of {total}', { done: checksDone, total: 4 })}</b>
            <small>{t('Finish them to complete your starting point.')}</small>
            <span className="ish-segments" aria-hidden="true">{startingPointSkills.map((s) => <i key={s} className={startingPointCompleted(point, s) ? 'is-done' : ''} />)}</span>
          </span>
          <Chevron />
        </Link>
      )}

      {/* When the course is the next step, the card above already says so: no second card saying the same. */}
      {course && next?.kind !== 'course' && (
        <section className="ish-course" aria-labelledby="ish-course-title">
          <p className="ish-course-head">
            <b id="ish-course-title">{t('Your own course')}</b>
            <Link to={IELTS_COURSE_ROUTE}>{t('Open the course')}</Link>
          </p>
          {unit
            ? <p className="ish-course-next">{t('Next: {unit}', { unit: t('Unit {n}', { n: unit.position }) })}<span {...ENGLISH_CONTENT}>{unit.title}</span></p>
            : <p className="ish-course-next">{t('Route complete. Revisit any unit to practise again.')}</p>}
          <div className="ish-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={coursePercent} aria-label={t('Units done: {done} of {total}', { done: course.units_completed, total: course.units_total })}><span style={{ width: `${coursePercent}%` }} /></div>
        </section>
      )}

      {habit?.exam?.onboarded && <IeltsExamCountdown exam={habit.exam} onEdit={() => setPlanOpen(true)} />}

      {waiting.length > 0 && next?.kind !== 'waiting' && <p className="ish-waiting">{t('Work your teacher is checking: {n}', { n: waiting.length })}</p>}

      {extraTools && <p className="ish-foot"><button type="button" onClick={() => navigate('/ielts?view=library')}>{t('Explore other practice tools')}</button></p>}
    </div>
  );
}

/** The school learner's Home inside the student shell, in the learner's language. */
export const IeltsStudentHomePage = withIeltsLocale(function IeltsStudentHomePage() {
  return <IeltsStudentShell active="home"><IeltsStudentHome /></IeltsStudentShell>;
});
