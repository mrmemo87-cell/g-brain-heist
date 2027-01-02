import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../../styles/ielts-course.css';
import '../../styles/ielts-course-route.css';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { IeltsHabitCelebration, IeltsStreakChip, useIeltsCourseHabit } from '../../components/ielts/IeltsCourseHabit';
import { IeltsLeagueCard } from './IeltsCourseLeague';
import { IeltsMockCard } from './IeltsMockHome';
import { IeltsExamCountdown, IeltsExamPlanSheet } from '../../components/ielts/IeltsExamPlan';
import { useIeltsAudience } from '../../lib/ieltsAudience';
import {
  cachedIeltsCourseState,
  fetchIeltsCourseState,
  markIeltsCourseLessonViewed,
  ieltsCourseAccessMessage,
  ieltsCourseTaskKey,
  ieltsCourseUnitRoute,
  type IeltsCourseState,
  type IeltsCourseTrack,
  type IeltsCourseTrackState,
  type IeltsCourseUnitSummary,
} from '../../../services/ieltsCourseService';
import IeltsSeatRequest from '../../components/ielts/IeltsSeatRequest';
import { clearIeltsGuestProgress, readIeltsGuestProgress } from '../../../services/ieltsGuestFunnel';
import { chaptersFor, skillTheme } from './ieltsCourseTheme';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import type { IeltsMessageKey } from '../../i18n/ielts/messages';

const TRACKS: IeltsCourseTrack[] = ['main', 'vocabulary'];
const trackName: Record<IeltsCourseTrack, IeltsMessageKey> = { main: 'Skills route', vocabulary: 'Vocabulary' };

const Tick = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>
);
const Lock = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);
const Chevron = () => (
  <svg className="icr-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
);

/**
 * The Course tab as a route list (IELTS Visual & UX Bible 14.58): four chapters that fold, the current unit open with
 * its steps and one button. Unit 1 is open to everyone; later units need a school IELTS seat or IELTS Prime.
 */
const IeltsCoursePath: React.FC = () => {
  const navigate = useNavigate();
  const { t, known } = useIeltsLocale();
  const [track, setTrack] = useState<IeltsCourseTrack>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('path') === 'vocabulary' ? 'vocabulary' : 'main');
  const [state, setState] = useState<IeltsCourseState | null>(() => cachedIeltsCourseState());
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [openChapter, setOpenChapter] = useState<number | null>(null);
  const [openUnit, setOpenUnit] = useState<number | null>(null);
  const [placed, setPlaced] = useState<string | null>(null);
  const { habit, setHabit } = useIeltsCourseHabit();
  const audience = useIeltsAudience();
  const [planOpen, setPlanOpen] = useState(false);
  const firstVisit = Boolean(habit?.exam && !habit.exam.onboarded && audience === 'independent');

  // A learner who read the first lesson as a guest (/ielts/start) keeps it: mark it viewed once, then reload the path.
  useEffect(() => {
    const guest = readIeltsGuestProgress();
    if (!guest) return;
    clearIeltsGuestProgress();
    if (!guest.lessonDone || !guest.unitId) return;
    markIeltsCourseLessonViewed(guest.unitId)
      .then(() => setRetry((n) => n + 1))
      .catch(() => { /* the learner can still open the lesson themselves */ });
  }, []);

  useEffect(() => {
    let alive = true;
    setError(false);
    fetchIeltsCourseState()
      .then((next) => { if (alive) setState(next); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [retry]);

  /** The path being shown: the main route, or the separate vocabulary path. */
  const view: IeltsCourseTrackState | null = state ? (track === 'vocabulary' ? state.vocabulary ?? null : state) : null;
  const chapters = chaptersFor(track);
  const chooseTrack = (next: IeltsCourseTrack) => {
    if (next === track) return;
    setTrack(next);
    // Keep the choice in the address so Back, refresh and links return to the same path.
    try { window.history.replaceState(window.history.state, '', next === 'vocabulary' ? '/ielts/course?path=vocabulary' : '/ielts/course'); } catch { /* history unavailable */ }
  };

  const currentUnit = useMemo(() => view?.units.find((u) => u.id === view.current_unit_id) ?? null, [view]);
  // Open the learner's place once per path: the chapter that holds the current unit, with that unit unfolded.
  useEffect(() => {
    if (!view || placed === track) return;
    setPlaced(track);
    const position = currentUnit?.position ?? 1;
    setOpenChapter((chapters.find((c) => position >= c.from && position <= c.to) ?? chapters[0])?.index ?? 1);
    setOpenUnit(currentUnit?.id ?? null);
  }, [view, track, placed, currentUnit, chapters]);

  const allDone = Boolean(view && view.units_total > 0 && view.units_completed === view.units_total);
  const total = view?.units_total ?? (track === 'main' ? 20 : 6);
  const done = view?.units_completed ?? 0;
  const percent = total ? Math.round((100 * done) / total) : 0;
  const baseAccess = state ? ieltsCourseAccessMessage(state.access.reason) : null;
  const access = baseAccess && track === 'vocabulary' && baseAccess.cta
    ? {
      ...baseAccess,
      title: 'V1 is free. V2 to V6 are part of IELTS Prime.',
      body: state?.access.reason === 'prime_required' ? 'Try the first vocabulary lesson, then unlock the whole path and the full course with IELTS Prime.' : 'Your school has not given you an IELTS seat. Unlock V2 to V6 with IELTS Prime, or ask your school for a seat.',
    }
    : baseAccess;
  const otherTrack: IeltsCourseTrack = track === 'main' ? 'vocabulary' : 'main';
  const otherView = state ? (otherTrack === 'vocabulary' ? state.vocabulary ?? null : state) : null;
  const unitLabel = (unit: { track?: IeltsCourseTrack; position: number }) =>
    unit.track === 'vocabulary' ? `V${unit.position}` : t('Unit {n}', { n: unit.position });

  const start = (unit: IeltsCourseUnitSummary) => {
    if (unit.unlocked) navigate(ieltsCourseUnitRoute(unit.id));
    else if (unit.locked_reason === 'needs_access' && state?.access.reason === 'prime_required') navigate('/ielts/apply-prime');
  };

  return (
    <IeltsStudentShell active="course">
      <div className="ic-page ic-page--embedded icr-page">
        {(firstVisit || planOpen) && habit?.exam && (
          <IeltsExamPlanSheet initial={habit.exam} firstVisit={firstVisit} onClose={() => setPlanOpen(false)}
            onDone={(next) => { setHabit(next); setPlanOpen(false); }} />
        )}
        {!firstVisit && <IeltsHabitCelebration habit={habit} />}

        <header className="icr-head">
          <div className="icr-head-row">
            <h1 id="icr-title">{t('Your course')}</h1>
            <IeltsStreakChip habit={habit} onChange={setHabit} />
          </div>
          <div className="icr-progress">
            <div className="icr-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-labelledby="icr-progress-text"><span style={{ width: `${percent}%` }} /></div>
            <p id="icr-progress-text">{t(track === 'main' ? 'Units done: {done} of {total}' : 'Lessons done: {done} of {total}', { done, total })}</p>
          </div>
          {habit?.exam?.onboarded && <IeltsExamCountdown exam={habit.exam} onEdit={() => setPlanOpen(true)} />}
          <div className="icr-tracks" role="tablist" aria-label={t('Course paths')}>
            {TRACKS.map((id) => {
              const v = id === track ? view : otherView;
              return (
                <button key={id} type="button" role="tab" aria-selected={id === track} className={`icr-track${id === track ? ' is-active' : ''}`} onClick={() => chooseTrack(id)}>
                  <b>{t(trackName[id])}</b>
                  <small dir="ltr">{v ? `${v.units_completed}/${v.units_total}` : id === 'main' ? '0/20' : '0/6'}</small>
                </button>
              );
            })}
          </div>
        </header>

        {error && (
          <div className="icr-notice icr-notice--error" role="alert">
            <b>{t('The course could not load.')}</b>
            <button type="button" className="ic-btn ic-btn--ghost" onClick={() => setRetry((n) => n + 1)}>{t('Try again')}</button>
          </div>
        )}

        {state && !state.access.full && access?.cta && (
          <div className="icr-unlock" role="status">
            <div>
              <b>{known(access.title)}</b>
              <span>{known(access.body)}</span>
            </div>
            <div className="icr-unlock-actions">
              {access.cta === 'prime' && (
                <button type="button" className="ic-btn ic-btn--gold" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
              )}
              {access.askSchool && <IeltsSeatRequest />}
            </div>
          </div>
        )}

        {!state && !error && (
          <div className="icr-chapters" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <div key={i} className="icr-skeleton" />)}
          </div>
        )}

        {state && !view && (
          <div className="icr-notice" role="status"><b>{t('The vocabulary path is on its way. Refresh in a moment.')}</b></div>
        )}

        {allDone && <p className="icr-notice icr-notice--done" role="status">{t(track === 'main' ? 'Route complete. Revisit any unit to practise again.' : 'Vocabulary path complete. Revisit any lesson to practise again.')}</p>}

        {view && (
          <div className="icr-chapters">
            {chapters.map((chapter) => {
              const units = view.units.filter((u) => u.position >= chapter.from && u.position <= chapter.to);
              if (!units.length) return null;
              const chapterDone = units.filter((u) => u.completed).length;
              const open = openChapter === chapter.index;
              return (
                <section key={chapter.index} className={`icr-chapter${open ? ' is-open' : ''}`} aria-labelledby={`icr-chapter-${chapter.index}`}>
                  <h2 className="icr-chapter-head">
                    <button type="button" aria-expanded={open} aria-controls={`icr-chapter-body-${chapter.index}`} onClick={() => setOpenChapter(open ? null : chapter.index)}>
                      <span className="icr-chapter-num" aria-hidden="true">{chapter.index}</span>
                      <span className="icr-chapter-text">
                        <b id={`icr-chapter-${chapter.index}`}>{known(chapter.title)}</b>
                        <small>{t('Done: {done} of {total}', { done: chapterDone, total: units.length })}</small>
                      </span>
                      <Chevron />
                    </button>
                  </h2>
                  {open && (
                    <ol id={`icr-chapter-body-${chapter.index}`} className="icr-units">
                      {units.map((unit) => {
                        const isCurrent = unit.id === view.current_unit_id;
                        const status = unit.completed ? 'done' : unit.unlocked ? (isCurrent ? 'current' : 'open') : 'locked';
                        const unfolded = openUnit === unit.id;
                        const doneTasks = unit.tasks.filter((task) => task.completed).length;
                        const number = track === 'vocabulary' ? `V${unit.position}` : String(unit.position);
                        return (
                          <li key={unit.id} className={`icr-unit icr-unit--${status}${unfolded ? ' is-open' : ''}`} data-unit={number}>
                            <button type="button" className="icr-unit-head" aria-expanded={unfolded} onClick={() => setOpenUnit(unfolded ? null : unit.id)}>
                              <span className="icr-unit-mark" aria-hidden="true">{status === 'done' ? <Tick /> : status === 'locked' ? <Lock /> : number}</span>
                              <span className="icr-unit-text">
                                <b {...ENGLISH_CONTENT}>{unit.title}</b>
                                <small>
                                  <span className="icr-sr">{unitLabel(unit)}. {status === 'done' ? t('Completed') : status === 'locked' ? t('Locked') : ''} </span>
                                  {isCurrent && <><em className="icr-here">{t('You are here')}</em> · </>}
                                  {unit.focus_skills.map((skill) => (skill === 'vocabulary' ? t('Vocabulary') : skillTheme[skill].label)).join(' · ')} · {t('about {n} min', { n: unit.estimated_minutes })}
                                </small>
                              </span>
                              {unit.is_free_preview && <span className="icr-free">{t('Free')}</span>}
                              {status !== 'done' && status !== 'locked' && unit.tasks.length > 0 && <span className="icr-count" dir="ltr" aria-hidden="true">{doneTasks}/{unit.tasks.length}</span>}
                            </button>
                            {unfolded && (
                              <div className="icr-unit-body">
                                {unit.subtitle && <p className="icr-unit-sub" {...ENGLISH_CONTENT}>{unit.subtitle}</p>}
                                <ol className="icr-steps">
                                  <li className={unit.lesson_viewed ? 'is-done' : ''}><span aria-hidden="true">{unit.lesson_viewed ? <Tick /> : 1}</span>{t('Short lesson')}</li>
                                  {unit.tasks.map((task, i) => (
                                    <li key={ieltsCourseTaskKey(task)} className={task.completed ? 'is-done' : ''}>
                                      <span aria-hidden="true">{task.completed ? <Tick /> : i + 2}</span>
                                      <span {...ENGLISH_CONTENT}>{task.title || skillTheme[task.skill].label}</span>
                                    </li>
                                  ))}
                                </ol>
                                {unit.unlocked ? (
                                  <button type="button" className="icr-go" onClick={() => start(unit)}>
                                    {track === 'main'
                                      ? t(unit.completed ? 'Review this unit' : unit.lesson_viewed ? 'Continue unit' : 'Start unit')
                                      : t(unit.completed ? 'Review this lesson' : unit.lesson_viewed ? 'Continue lesson' : 'Start lesson')}
                                  </button>
                                ) : unit.locked_reason === 'previous_unit' ? (
                                  <p className="icr-lock">{t('Finish {unit} to open this one.', { unit: unitLabel({ track: unit.track, position: unit.position - 1 }) })}</p>
                                ) : state?.access.reason === 'prime_required' ? (
                                  <button type="button" className="icr-go icr-go--prime" onClick={() => navigate('/ielts/apply-prime')}>{t('Unlock with IELTS Prime')}</button>
                                ) : (
                                  <p className="icr-lock">{t('Ask your school admin for an IELTS seat to open this unit.')}</p>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <div className="icr-more">
          <IeltsMockCard />
          <IeltsLeagueCard />
        </div>
      </div>
    </IeltsStudentShell>
  );
};

export default withIeltsLocale(IeltsCoursePath);
