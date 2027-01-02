import React from 'react';
import { cachedIeltsCourseState } from '../../../../services/ieltsCourseService';
import { useNavigate } from 'react-router-dom';
import {
  journeyNextStep,
  startingPointCompleted,
  startingPointEntry,
  startingPointRoute,
  startingPointSkills,
  type IeltsStartingPoint,
  type StartingPointSkill,
} from '../../../../services/ieltsStartingPointService';
import type { IeltsStudentJourney } from '../../../../services/ieltsJourneyService';
import { IELTS_WRITING_CRITERIA } from '../../../../services/ieltsWritingScreener';
import { SPEAKING_CRITERIA } from '../../../../services/ieltsSpeakingPilot';
import IeltsScreenerHub from '../../../components/ielts/IeltsScreenerHub';
import SpeakingMockCard from '../../../components/ielts/SpeakingMockCard';
import IeltsSkillIcon from '../../../components/ielts/IeltsSkillIcon';
import { IeltsCardGroup } from '../../../components/ielts/student/IeltsStudentShell';
import '../../../styles/ielts-journey.css';
import { useIeltsAudience } from '../../../lib/ieltsAudience';
import { useIeltsPracticeReviews } from '../../../components/ielts/student/useIeltsStudentWork';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';
import { ieltsDateLocale } from '../../../i18n/ielts/translate';
import type { IeltsMessageKey } from '../../../i18n/ielts/messages';
const IeltsStudentLearningPlan = React.lazy(() => import('./IeltsStudentLearningPlan'));
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const observationLabels: Record<string, IeltsMessageKey> = {
  observed: 'Shown in this task',
  developing: 'Practise this next',
  insufficient_evidence: 'More evidence needed',
};
export default function IeltsStudentJourney({
  journey,
  startingPoint,
  onSetTargetBand,
  allWork,
  workNext,
}: {
  journey: IeltsStudentJourney;
  startingPoint: IeltsStartingPoint;
  onSetTargetBand?: () => void;
  /** The record of every kind of work, shown under the next step (student pages only). */
  allWork?: React.ReactNode;
  /** The next step Home shows, when it is work the student already has (student pages only). */
  workNext?: { title: string; detail: string; label: string; to: string; i18n?: { title?: [string, Record<string, string | number>?]; detail: [string, Record<string, string | number>?]; label: [string, Record<string, string | number>?]; unit?: number } } | null;
}) {
  const navigate = useNavigate();
  const { t, language } = useIeltsLocale();
  const say = (text: [string, Record<string, string | number>?]) => t(text[0] as IeltsMessageKey, text[1]);
  const date = (v?: string | null) =>
    v && Number.isFinite(Date.parse(v))
      ? new Date(v).toLocaleDateString(ieltsDateLocale(language), { dateStyle: 'medium' })
      : t('Date unavailable');
  const practiceReviews = useIeltsPracticeReviews();
  // Diagnostic Bible 2.1.0 section 10.6: self-paced learners have no teacher; never point them at one.
  const audience = useIeltsAudience();
  const selfPaced = audience === 'independent' && !startingPoint.school_managed;
  const visibleSkills = selfPaced
    ? startingPointSkills.filter((s) => s === 'listening' || s === 'reading' || Boolean(startingPoint.results[s]))
    : startingPointSkills;
  const completed = visibleSkills.filter((s) =>
    startingPointCompleted(startingPoint, s),
  ).length;
  const reviews = (['writing', 'speaking'] as const).filter(
    (s) => startingPoint.results[s]?.review,
  );
  const courseState = cachedIeltsCourseState();
  const courseStarted = !courseState || courseState.units_completed > 0 || courseState.units.some((u) => u.lesson_viewed);
  const feedbackCount = reviews.length + (practiceReviews?.length ?? 0) + journey.teacher_feedback.length;
  // Home and Journey must name the same next step. A starting check that is open or timed out still comes first
  // (recover pending work); otherwise work the student already has comes before arranging a new check.
  const checkOpen = startingPointSkills.some((s) => s === 'speaking'
    ? startingPoint.results.speaking?.status === 'in_progress'
    : ['in_progress', 'expired'].includes(startingPointEntry(startingPoint, s)?.status ?? ''));
  const schoolStep = !selfPaced && !(workNext && !checkOpen) ? journeyNextStep(startingPoint, journey) : null;
  // `material`: the title is a task or assignment title and stays English.
  const next: { title: string; description: string; label: string; route: string; material?: boolean } = workNext && !selfPaced && !checkOpen
    ? { title: workNext.i18n?.title ? say(workNext.i18n.title) : workNext.i18n?.unit ? workNext.title.replace(/^Unit \d+ · /, '') : workNext.title, material: !workNext.i18n?.title, description: workNext.i18n ? say(workNext.i18n.detail) : workNext.detail, label: workNext.i18n ? say(workNext.i18n.label) : workNext.label, route: workNext.to }
    : schoolStep
    ? { title: say(schoolStep.i18n.title), description: say(schoolStep.i18n.description), label: say(schoolStep.i18n.label), route: schoolStep.route }
    // Home puts the course first for learners without a school, so Journey says the same; the checks stay below, optional.
    : { title: t(courseStarted ? 'Keep going with the course' : 'Start the course'), description: t(courseStarted ? 'Your next unit has a short lesson and practice with Brains Heist feedback on Writing and Speaking.' : 'Unit 1 shows how IELTS works, with a short lesson and your first practice.'), label: t('Open the course'), route: '/ielts/course' };
  const continueTo = (route: string) => {
    if (!route.startsWith('#')) {
      navigate(route);
      return;
    }
    const heading = document.getElementById('teacher-feedback-heading');
    heading?.closest('details')?.setAttribute('open', '');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  };
  const trail = startingPointSkills
    .flatMap((skill) => {
      const evidence = startingPoint.results[skill];
      if (!evidence) return [];
      const source = {
        key: `${skill}-work`,
        skill,
        occurred: evidence.occurred_at,
        label: t(
          skill === 'speaking' && evidence.status === 'in_progress'
            ? 'Interview in progress'
            : evidence.evidence_kind?.startsWith('same_')
              ? 'Practice repeat saved'
              : skill === 'listening' || skill === 'reading'
                ? 'Screener result saved'
                : 'Starting-point work saved'),
        route: startingPointRoute(skill, evidence),
      };
      return evidence.review
        ? [
            source,
            {
              key: `${skill}-review`,
              skill,
              occurred: evidence.review.reviewed_at,
              label: t('Feedback shared by {name}', { name: evidence.review.reviewer_name }),
              route: source.route,
            },
          ]
        : [source];
    })
    .sort((a, b) => Date.parse(b.occurred) - Date.parse(a.occurred));
  return (
    <div className="ij-student">
      <header className="ij-hero">
        <div>
          <h2 className="ij-hero-title">
            {t(completed === visibleSkills.length
              ? 'Your starting point is in.'
              : 'Build your IELTS starting point.')}
          </h2>
          <p>
            {t(completed === visibleSkills.length
              ? 'You have completed every check. Use your feedback to choose a focused practice step.'
              : 'Each check adds a part of the picture. Your saved work stays connected here.')}
          </p>
        </div>
        <div
          className="ij-progress"
          aria-label={t('Starting checks completed: {done} of {total}', { done: completed, total: visibleSkills.length })}
        >
          <strong dir="ltr">
            {completed}
            <span>/ {visibleSkills.length}</span>
          </strong>
          <span>{t('checks completed')}</span>
          <div className="ij-progress-segments" aria-hidden="true">
            {visibleSkills.map((s) => (
              <i
                key={s}
                className={
                  startingPointCompleted(startingPoint, s) ? 'ij-done' : ''
                }
              />
            ))}
          </div>
          {!selfPaced && <small>{t('Teacher reviews shared: {done} of {total}', { done: reviews.length, total: 2 })}</small>}
        </div>
      </header>
      <section className="ij-next" aria-labelledby="next-step-heading">
        <div>
          <p className="ij-eyebrow">{t('Your next step')}</p>
          {next.material ? <h2 id="next-step-heading" {...ENGLISH_CONTENT}>{next.title}</h2> : <h2 id="next-step-heading">{next.title}</h2>}
          <p>{next.description}</p>
        </div>
        <button
          type="button"
          className="ij-primary"
          onClick={() => continueTo(next.route)}
        >
          {next.label}{' '}
          <span aria-hidden="true" className="ielts-go">→</span>
        </button>
      </section>
      {allWork}
      {/* School learners already have the mock in the list above; learners without a school keep their card. */}
      {selfPaced && <SpeakingMockCard />}
      <IeltsCardGroup id="checks" title={t('Starting checks')} count={`${completed} / ${visibleSkills.length}`} tone={completed === visibleSkills.length ? 'done' : 'todo'} defaultOpen={completed < visibleSkills.length}>
        <IeltsScreenerHub data={startingPoint} />
      </IeltsCardGroup>
      {(!selfPaced || reviews.length > 0 || journey.teacher_feedback.length > 0) && <section
        id="teacher-feedback"
        aria-labelledby="teacher-feedback-heading"
        className="ij-feedback-section"
      >
        {/* Folded once there is feedback, so Journey stays short; new feedback is already named in the next step. */}
        <details className="ij-panel isn-fold" open={feedbackCount === 0}>
        <summary className="ij-section-heading">
          <div>
            <p className="ij-eyebrow">{t('Read. Choose a focus. Practise.')}</p>
            <h2 id="teacher-feedback-heading" tabIndex={-1}>
              {t('Teacher feedback')}
            </h2>
          </div>
          {feedbackCount > 0 && <span className="ij-status" dir="ltr">{feedbackCount}</span>}
        </summary>
        <p>{t('These comments refer to the saved task. They help you decide what to do next.')}</p>
        {reviews.length ? (
          <div className="ij-two-columns">
            {reviews.map((skill) => {
              const e = startingPoint.results[skill]!,
                r = e.review!;
              const criteria =
                skill === 'writing'
                  ? IELTS_WRITING_CRITERIA
                  : SPEAKING_CRITERIA;
              return (
                <article className="ij-feedback ij-panel" key={skill}>
                  <div className="ij-card-heading">
                    <span className="ij-icon">
                      <IeltsSkillIcon skill={skill} />
                    </span>
                    <span className="ij-status ij-status-saved">
                      {t('Teacher reviewed')}
                    </span>
                  </div>
                  <h3>
                    {title(skill)} ·{' '}
                    {t(skill === 'writing' ? 'Your essay' : 'Your interview')}
                  </h3>
                  <p className="ij-meta">
                    {t('Shared by {name}', { name: r.reviewer_name })} · {date(r.reviewed_at)} · {t('Confidence: low')}
                  </p>
                  <div className="ij-teacher-note">
                    <p className="ij-eyebrow">{t('Teacher’s next practice step')}</p>
                    <p {...ENGLISH_CONTENT}>{r.next_step}</p>
                  </div>
                  <details>
                    <summary>{t('Read the teacher’s observations')}</summary>
                    {criteria.map((c) => {
                      const o = r.observations[c.key];
                      return o ? (
                        <div className="ij-observation" key={c.key}>
                          <h4 {...ENGLISH_CONTENT}>{c.label}</h4>
                          <span className="ij-meta">
                            {t(observationLabels[o.status])}
                          </span>
                          <p {...ENGLISH_CONTENT}>{o.comment}</p>
                        </div>
                      ) : null;
                    })}
                    {r.conditions_note && (
                      <div className="ij-observation">
                        <h4>{t('Teacher’s note on assessment conditions')}</h4>
                        <p {...ENGLISH_CONTENT}>{r.conditions_note}</p>
                      </div>
                    )}
                  </details>
                  <button
                    className="ij-link"
                    type="button"
                    onClick={() => navigate(startingPointRoute(skill, e))}
                  >
                    {t('Open full feedback and original work')} <span aria-hidden="true" className="ielts-go">→</span>
                  </button>
                </article>
              );
            })}
          </div>
        ) : practiceReviews && practiceReviews.length ? null : (
          <div className="ij-panel">
            <h3>{t('Your feedback will appear here')}</h3>
            <p>{t('After you submit your essay or finish your interview, your teacher will review it and share comments. Pending review does not mean a low score.')}</p>
          </div>
        )}
        {practiceReviews && practiceReviews.length > 0 && (
          <div className="ij-panel">
            <h3>{t('Reviewed practice')}</h3>
            {practiceReviews.map((r) => (
              <div key={`${r.skill}:${r.id}`} className="ij-observation">
                <h4 {...ENGLISH_CONTENT}>{r.title}</h4>
                <span className="ij-meta">
                  {r.skill === 'writing' ? 'Writing' : 'Speaking'}
                  {r.reviewed_at ? ` · ${t('reviewed {date}', { date: date(r.reviewed_at) })}` : ''}
                </span>
                <button className="ij-link" type="button" onClick={() => navigate(`/ielts/review-result/${r.skill}/${encodeURIComponent(r.id)}`)}>
                  {t('Read your teacher’s feedback')} <span aria-hidden="true" className="ielts-go">→</span>
                </button>
              </div>
            ))}
          </div>
        )}
        {journey.teacher_feedback.length > 0 && (
          <details className="ij-panel">
            <summary>{t('Feedback from other reviewed tasks')}</summary>
            {journey.teacher_feedback.map((r) => (
              <div key={r.review_id} className="ij-observation">
                <h3>{title(r.skill)}</h3>
                {r.feedback_preview || r.rubric_summary
                  ? <p {...ENGLISH_CONTENT}>{r.feedback_preview || r.rubric_summary}</p>
                  : <p>{t('Your reviewed feedback is available.')}</p>}
                <button
                  type="button"
                  className="ij-link"
                  onClick={() => navigate(r.review_result_link)}
                >
                  {t('View feedback')}
                </button>
              </div>
            ))}
          </details>
        )}
        </details>
      </section>}
      {startingPoint.school_managed && <React.Suspense fallback={<p>{t('Opening learning plans…')}</p>}><IeltsStudentLearningPlan /></React.Suspense>}
      <details aria-labelledby="learning-trail-heading" className="ij-panel isn-fold">
        <summary className="ij-section-heading">
          <div>
            <p className="ij-eyebrow">{t('Your work stays connected')}</p>
            <h2 id="learning-trail-heading">{t('Your learning trail')}</h2>
          </div>
          <span className="ij-status">{t('Records: {n}', { n: trail.length })}</span>
        </summary>
        <p>{t('Saved checks, shared feedback and completed practice. Open a record to see its evidence.')}</p>
        {trail.length ? (<>
          <ol className="ij-trail">
            {trail.slice(0, 4).map((row) => (
              <li key={row.key}>
                <IeltsSkillIcon skill={row.skill as StartingPointSkill} />
                <div>
                  <strong>{title(row.skill)}</strong>
                  <p>{row.label}</p>
                  <time dateTime={row.occurred}>{date(row.occurred)}</time>
                </div>
                <button
                  type="button"
                  className="ij-link"
                  aria-label={`${title(row.skill)}: ${row.label}. ${t('View record')}`}
                  onClick={() => navigate(row.route)}
                >
                  <span className="isn-allwork-label">{t('View record')}</span>
                </button>
              </li>
            ))}
          </ol>
          {trail.length > 4 && (
            <details>
              <summary>{t('Older records: {n}', { n: trail.length - 4 })}</summary>
              <ol className="ij-trail">
                {trail.slice(4).map((row) => (
                  <li key={row.key}>
                    <IeltsSkillIcon skill={row.skill as StartingPointSkill} />
                    <div>
                      <strong>{title(row.skill)}</strong>
                      <p>{row.label}</p>
                      <time dateTime={row.occurred}>{date(row.occurred)}</time>
                    </div>
                    <button type="button" className="ij-link" aria-label={`${title(row.skill)}: ${row.label}. ${t('View record')}`} onClick={() => navigate(row.route)}><span className="isn-allwork-label">{t('View record')}</span></button>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>) : (
          <p>{t('Your first saved check will start your learning trail.')}</p>
        )}
        {journey.completed_practice.length > 0 && (
          <details>
            <summary>
              {t('Completed practice: {n}', { n: journey.completed_practice.length })}
            </summary>
            {journey.completed_practice.map((a) => (
              <div className="ij-observation" key={a.assignment_id}>
                <h3 {...ENGLISH_CONTENT}>{a.title}</h3>
                <p>
                  {t('Practice completed')} · {date(a.completed_at)}
                  {a.feedback_status === 'awaiting_feedback' && !selfPaced && ` · ${t('Waiting for your teacher')}`}
                </p>
                {a.objective_result_link && (
                  <button
                    type="button"
                    className="ij-link"
                    onClick={() => navigate(a.objective_result_link!)}
                  >
                    {t('View result')}
                  </button>
                )}
                {a.has_finalized_review && a.review_result_link && (
                  <button
                    type="button"
                    className="ij-link"
                    onClick={() => navigate(a.review_result_link!)}
                  >
                    {t('View feedback')}
                  </button>
                )}
              </div>
            ))}
          </details>
        )}
        {journey.recent_exam_mode_submissions.length > 0 && (
          <details>
            <summary>{t('Other assessment submissions')}</summary>
            {journey.recent_exam_mode_submissions.map((a) => (
              <div className="ij-observation" key={a.submission_id}>
                {a.title ? <h3 {...ENGLISH_CONTENT}>{a.title}</h3> : <h3>{t('Saved assessment')}</h3>}
                <p>{t('Submitted')} · {date(a.submitted_at)}</p>
                {a.objective_result_link && (
                  <button
                    type="button"
                    className="ij-link"
                    onClick={() => navigate(a.objective_result_link!)}
                  >
                    {t('View result')}
                  </button>
                )}
                {a.has_finalized_review && a.review_result_link ? (
                  <button
                    type="button"
                    className="ij-link"
                    onClick={() => navigate(a.review_result_link!)}
                  >
                    {t('View feedback')}
                  </button>
                ) : a.productive_skill_count ? (
                  <p>{t('Review pending')}</p>
                ) : !a.objective_result_link ? (
                  <p>{t('Your submission is saved. Its result is not available yet.')}</p>
                ) : null}
              </div>
            ))}
          </details>
        )}
        <details>
          <summary>{t('How will we know I am improving?')}</summary>
          <p>
            {t(selfPaced
              ? 'Fresh tasks on the same area, done some weeks apart, show real change. Repeating these screeners or correcting the same essay is useful practice, but does not prove independent improvement.'
              : 'Your teacher will compare fresh tasks that assess the same area under suitable conditions, then check again later. Repeating these screeners or correcting the same essay is useful practice, but does not prove independent improvement.')}
          </p>
          <p>{t('One task cannot establish a lasting strength or persistent difficulty. Until enough suitable evidence is available, your record shows what was observed in that task.')}</p>
        </details>
      </details>
      <details className="ij-band ij-panel isn-fold" aria-labelledby="band-heading">
        <summary className="ij-section-heading">
          <div>
            <p className="ij-eyebrow">{t('From starting point to fuller evidence')}</p>
            <h2 id="band-heading">{t('What about my estimated band?')}</h2>
          </div>
          <span className="ij-status">{t('More evidence needed')}</span>
        </summary>
        <p>{t('You have useful starting-point evidence. We cannot give a reliable overall band from these checks yet.')}</p>
        <details>
          <summary>{t('What is needed for a band estimate?')}</summary>
          <ul>
            <li>
              <strong dir="ltr">Listening, Reading:</strong> {t('fuller reviewed tests with a validated score-to-band method. These 12-question checks are not calibrated for a band.')}
            </li>
            <li>
              <strong dir="ltr">Writing:</strong> {t('reviewed Task 1 and Task 2 work. This screener covers one Task 2 essay.')}
            </li>
            <li>
              <strong dir="ltr">Speaking:</strong> {t('recorded, reviewed work rated through a validated readiness method. The current interview gives teacher observations.')}
            </li>
          </ul>
          <p>
            {t(selfPaced ? 'Course practice helps you prepare.' : 'Your teacher can help plan the next assessments.')}{' '}
            {t('Any future estimate must show its evidence and confidence; it will not be an official IELTS result.')}
          </p>
        </details>
        <div className="ij-goal">
          <span>
            <strong>{t('Your goal:')}</strong>{' '}
            {journey.target_band != null
              ? t('Band {band}', { band: journey.target_band.toFixed(1) })
              : t(selfPaced ? 'Set a target band' : 'Agree a target with your teacher')}
            <small>{t('A target is a goal, not your current level.')}</small>
          </span>
          {onSetTargetBand && (
            <button type="button" className="ij-link" onClick={onSetTargetBand}>
              {t('Set target band')}
            </button>
          )}
        </div>
      </details>
    </div>
  );
}
