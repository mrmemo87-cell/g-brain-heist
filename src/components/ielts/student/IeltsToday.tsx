import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../../../styles/ielts-course.css';
import '../../../styles/ielts-today.css';
import IeltsStudentShell from './IeltsStudentShell';
import IeltsHomeSpeakingMock from './IeltsHomeSpeakingMock';
import { IeltsStreakCard, useIeltsCourseHabit } from '../IeltsCourseHabit';
import { IeltsMockCard } from '../../../pages/ielts/IeltsMockHome';
import { IeltsExamCountdown, IeltsExamPlanSheet } from '../IeltsExamPlan';
import IeltsShellIcon, { type IeltsShellIconName } from '../IeltsShellIcon';
import {
  IELTS_COURSE_ROUTE,
  cachedIeltsCourseState,
  fetchIeltsCourseState,
  ieltsCourseAccessMessage,
  ieltsCourseUnitRoute,
  type IeltsCourseState,
} from '../../../../services/ieltsCourseService';
import {
  fetchIeltsStartingPoint,
  startingPointCompleted,
  startingPointEntry,
  startingPointRoute,
  startingPointSkills,
  type IeltsStartingPoint,
  type StartingPointSkill,
} from '../../../../services/ieltsStartingPointService';
import type { IeltsDashboardSummary, IeltsSkill } from '../../../../services/ieltsDashboardService';
import { IELTS_MOCKS_ROUTE } from '../../../../services/ieltsMockCbtService';
import { useIeltsAudience } from '../../../lib/ieltsAudience';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';
import { withIeltsLocale } from '../../../i18n/ielts/IeltsLocale';
import type { IeltsMessageKey } from '../../../i18n/ielts/messages';

const SKILLS: { skill: IeltsSkill; label: string }[] = [
  { skill: 'listening', label: 'Listening' },
  { skill: 'reading', label: 'Reading' },
  { skill: 'writing', label: 'Writing' },
  { skill: 'speaking', label: 'Speaking' },
];

const GREETINGS: { until: number; plain: IeltsMessageKey; named: IeltsMessageKey }[] = [
  { until: 5, plain: 'Working late', named: 'Working late, {name}' },
  { until: 12, plain: 'Good morning', named: 'Good morning, {name}' },
  { until: 18, plain: 'Good afternoon', named: 'Good afternoon, {name}' },
  { until: 24, plain: 'Good evening', named: 'Good evening, {name}' },
];

const Arrow = () => (
  <svg className="ity-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

/**
 * Home for a learner without a school IELTS teacher (IELTS Visual & UX Bible 14.58): the streak, one next step,
 * three doors and the test date. The course map itself lives on the Course tab and is not repeated here.
 */
function IeltsToday({ summary, onPrime }: { summary: IeltsDashboardSummary; onPrime: () => void }) {
  const navigate = useNavigate();
  const { t, known } = useIeltsLocale();
  const audience = useIeltsAudience();
  const { habit, setHabit } = useIeltsCourseHabit();
  const [planOpen, setPlanOpen] = useState(false);
  const [course, setCourse] = useState<IeltsCourseState | null>(() => cachedIeltsCourseState());
  const [courseFailed, setCourseFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchIeltsCourseState().then((next) => { if (alive) setCourse(next); }).catch(() => { if (alive) setCourseFailed(true); });
    return () => { alive = false; };
  }, []);
  const [point, setPoint] = useState<IeltsStartingPoint | null>(null);
  useEffect(() => {
    let alive = true;
    fetchIeltsStartingPoint().then((next) => { if (alive) setPoint(next); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const hour = new Date().getHours();
  const greet = GREETINGS.find((g) => hour < g.until) ?? GREETINGS[1];
  const firstName = summary.displayName?.trim().split(/\s+/)[0];
  const greeting = firstName ? t(greet.named, { name: firstName }) : t(greet.plain);

  // The next step is always the course: the current unit, or the way to open the rest of it.
  const unit = course?.units.find((u) => u.id === course.current_unit_id) ?? null;
  const total = course?.units_total ?? 20;
  const done = course?.units_completed ?? 0;
  const percent = total ? Math.round((100 * done) / total) : 0;
  const started = Boolean(course && (done > 0 || unit?.lesson_viewed));
  const unitLabel = unit ? t('Unit {n}', { n: unit.position }) : '';
  const access = course ? ieltsCourseAccessMessage(course.access.reason) : null;

  // Starting checks a learner can take alone: Listening and Reading, plus any other check already started.
  const checks: readonly StartingPointSkill[] = !point ? [] : audience === 'school' || point.school_managed
    ? startingPointSkills
    : startingPointSkills.filter((s) => s === 'listening' || s === 'reading'
      || Boolean(point.results[s]) || ['in_progress', 'completed'].includes(startingPointEntry(point, s)?.status ?? ''));
  const checksDone = point ? checks.filter((s) => startingPointCompleted(point, s)).length : 0;
  const openCheck = point ? checks.find((s) => !startingPointCompleted(point, s) && !point.results[s] && startingPointEntry(point, s)?.status === 'ready') : undefined;

  const lapsed = Boolean(summary.subscription.status && summary.subscription.status !== 'active');
  const doors: { icon: IeltsShellIconName; title: string; detail: string; to: string }[] = [
    { icon: 'journey', title: t('Results and feedback'), detail: t('Your saved work'), to: '/ielts/journey' },
    { icon: 'target', title: t('Starting checks'), detail: point ? t('Done: {done} of {total}', { done: checksDone, total: checks.length }) : t('Short checks of your level'), to: openCheck ? startingPointRoute(openCheck) : '/ielts/journey' },
    { icon: 'exams', title: t('Mock test'), detail: t('Like the real computer test'), to: IELTS_MOCKS_ROUTE },
  ];

  return (
    <IeltsStudentShell active="home">
      <div className="ic-page ic-page--embedded ity-page">
        {planOpen && habit?.exam && (
          <IeltsExamPlanSheet initial={habit.exam} onClose={() => setPlanOpen(false)} onDone={(next) => { setHabit(next); setPlanOpen(false); }} />
        )}
        <IeltsStreakCard habit={habit} onChange={setHabit} greeting={greeting} />

        {/* Work already started comes before the next step (Diagnostic Bible 15B.1). */}
        <IeltsMockCard onlyOpen />
        <IeltsHomeSpeakingMock />

        <section className="ity-next" aria-labelledby="ity-next-title">
          {!course && !courseFailed ? (
            <div className="ity-next-loading" aria-busy="true"><span /><span /><span /></div>
          ) : unit && unit.unlocked ? (
            <>
              <p className="ity-eyebrow">{t('Your next step · {unit} · about {n} min', { unit: unitLabel, n: unit.estimated_minutes })}</p>
              <h1 id="ity-next-title" {...ENGLISH_CONTENT}>{unit.title}</h1>
              {unit.subtitle ? <p className="ity-detail" {...ENGLISH_CONTENT}>{unit.subtitle}</p> : <p className="ity-detail">{t('A short lesson, then practice with feedback.')}</p>}
              <button type="button" className="ity-go" onClick={() => navigate(ieltsCourseUnitRoute(unit.id))}>
                {t(started ? 'Continue {unit}' : 'Start {unit}', { unit: unitLabel })} <Arrow />
              </button>
            </>
          ) : unit && access?.cta ? (
            <>
              <p className="ity-eyebrow">{t('Your next step')}</p>
              <h1 id="ity-next-title">{t('Unlock the full course')}</h1>
              <p className="ity-detail">{known(access.body)}</p>
              <button type="button" className="ity-go ity-go--prime" onClick={onPrime}>{t('See Prime plans')} <Arrow /></button>
            </>
          ) : (
            <>
              <p className="ity-eyebrow">{t('Your course')}</p>
              <h1 id="ity-next-title">{course && total > 0 && done === total ? t('Route complete') : t('Your IELTS home')}</h1>
              <p className="ity-detail">{course && total > 0 && done === total ? t('Revisit any unit to practise again.') : t('A short lesson, then practice with feedback.')}</p>
              <button type="button" className="ity-go" onClick={() => navigate(IELTS_COURSE_ROUTE)}>{t('Open the course')} <Arrow /></button>
            </>
          )}
          {course && (
            <div className="ity-progress">
              <div className="ity-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-labelledby="ity-progress-text"><span style={{ width: `${percent}%` }} /></div>
              <p><span id="ity-progress-text">{t('Units done: {done} of {total}', { done, total })}</span>
                <a href={IELTS_COURSE_ROUTE} onClick={(event) => { event.preventDefault(); navigate(IELTS_COURSE_ROUTE); }}>{t('See the whole course')}</a></p>
            </div>
          )}
        </section>

        <nav className="ity-doors" aria-label={t('More on IELTS')}>
          {doors.map((door) => (
            <button key={door.to + door.title} type="button" className="ity-door" onClick={() => navigate(door.to)}>
              <span className="ity-door-icon" aria-hidden="true"><IeltsShellIcon name={door.icon} size={22} /></span>
              <b>{door.title}</b>
              <small>{door.detail}</small>
            </button>
          ))}
        </nav>

        {habit?.exam && <IeltsExamCountdown exam={habit.exam} onEdit={() => setPlanOpen(true)} />}

        {summary.isPrimeActive && (
          <section className="ity-skills" aria-labelledby="ity-skills-title">
            <h2 id="ity-skills-title">{t('Practise by skill')}</h2>
            <ul>
              {SKILLS.map(({ skill, label }) => {
                const progress = summary.skillProgress[skill];
                const to = progress.nextUnfinishedTaskRoute || (progress.allTasksCompleted ? '/ielts/journey' : null);
                return (
                  <li key={skill}>
                    <button type="button" disabled={!to} onClick={() => to && navigate(to)}>
                      <b>{label}</b>
                      <small>{progress.totalAvailableTasks ? t('Done: {done} of {total}', { done: progress.completedTaskCount, total: progress.totalAvailableTasks }) : t('No tasks yet')}</small>
                      <span className="ity-skill-go">{t(!to ? 'Coming soon' : progress.allTasksCompleted ? 'See results' : progress.completedTaskCount ? 'Continue' : 'Start')}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <button type="button" className={`ity-prime${summary.isPrimeActive ? ' is-active' : ''}`} onClick={() => (summary.isPrimeActive ? navigate('/ielts/apply-prime') : onPrime())}>
          <span><b dir="ltr">IELTS Prime</b>
            <small>{t(summary.isPrimeActive ? 'Your plan is active.' : lapsed ? 'Your plan has ended. Renew to open everything again.' : 'All 20 units, writing feedback and speaking practice.')}</small></span>
          <span className="ity-prime-go">{t(summary.isPrimeActive ? 'Manage' : lapsed ? 'Renew' : 'See plans')}</span>
        </button>
      </div>
    </IeltsStudentShell>
  );
}

export default withIeltsLocale(IeltsToday);
