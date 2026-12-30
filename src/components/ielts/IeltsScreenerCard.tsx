import { responseCoverage, studentCoverageLabel } from '../../../services/ieltsResponseCoverage';
import React from 'react';
import type { IeltsScreenerEntry } from '../../../services/ieltsScreenerLaunchService';
import {
  startingPointRoute,
  type StartingPointEvidence,
  type StartingPointSkill,
} from '../../../services/ieltsStartingPointService';
import IeltsSkillIcon from './IeltsSkillIcon';
import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import type { IeltsMessageKey } from '../../i18n/ielts/messages';
type CardProps = {
  skill: StartingPointSkill;
  entry?: IeltsScreenerEntry;
  evidence?: StartingPointEvidence | null;
  speakingAvailable?: boolean;
  recordLoaded?: boolean;
  onNavigate: (route: string) => void;
};
export const IeltsScreenerCard: React.FC<CardProps> = ({
  skill,
  entry,
  evidence,
  speakingAvailable,
  recordLoaded = false,
  onNavigate,
}) => {
  const { t, known } = useIeltsLocale();
  const title = skill[0].toUpperCase() + skill.slice(1);
  const speaking = skill === 'speaking';
  const completed = speaking
    ? evidence?.status === 'submitted'
    : entry?.status === 'completed';
  const resume = speaking
    ? evidence?.status === 'in_progress'
    : entry?.status === 'in_progress';
  const expired = entry?.status === 'expired';
  const productive = skill === 'writing' || speaking;
  const coverage = responseCoverage(evidence?.items_answered, evidence?.total);
  const needsEvidence = completed && !productive && coverage !== 'complete' && coverage !== 'partial';
  const discoveryRoute = startingPointRoute(skill);
  const savedRoute = evidence
    ? startingPointRoute(skill, evidence)
    : entry?.attempt_id && completed
      ? startingPointRoute(skill, {
          attempt_id: entry.attempt_id,
        } as StartingPointEvidence)
      : entry?.assignment_id
        ? `/ielts/exam/${entry.exam_event_id}`
        : discoveryRoute;
  const status = completed
    ? productive
      ? evidence?.review
        ? 'Feedback ready'
        : 'Awaiting review'
      : studentCoverageLabel(coverage)
    : resume
      ? 'In progress'
      : expired
        ? 'Time ended'
        : entry?.status === 'ready'
          ? 'Ready to start'
          : speaking && speakingAvailable
            ? 'Arrange interview'
            : entry?.status === 'paused'
              ? 'Paused'
              : entry?.status === 'scheduled'
                ? 'Scheduled'
                : 'Not available';
  const resultPending = completed && !productive && recordLoaded && !evidence;
  const action = resultPending
    ? 'View saved work'
    : completed
      ? productive
        ? evidence?.review
          ? 'View teacher feedback'
          : 'View saved work'
        : 'View saved result'
      : resume
        ? speaking
          ? 'Open saved interview'
          : 'Resume check'
        : expired
          ? 'Open saved attempt'
          : speaking && speakingAvailable
            ? 'Open Speaking interview'
            : entry?.status === 'ready'
              ? 'Start {skill} check'
              : 'Check availability';
  const route =
    resultPending && entry
      ? `/ielts/exam/${entry.exam_event_id}`
      : completed
        ? savedRoute
        : resume || expired
          ? speaking
            ? savedRoute
            : `/ielts/exam/${entry!.exam_event_id}`
          : discoveryRoute;
  return (
    <article aria-label={t('{skill} screener', { skill: title })} className="ij-skill-card">
      <div className="ij-card-heading">
        <span className={`ij-icon ij-${skill}`}>
          <IeltsSkillIcon skill={skill} />
        </span>
        <span className={`ij-status ${completed && !needsEvidence ? 'ij-status-saved' : ''}`}>
          {resultPending ? t('Result pending') : known(status)}
        </span>
      </div>
      <h3>{title}</h3>
      <p>
        {t(skill === 'writing'
          ? 'One essay · Academic Task 2 · Minimum 250 words'
          : skill === 'reading'
            ? 'Two passages · 12 questions · Academic Reading'
            : speaking
              ? 'Three parts · A recorded interview with your teacher'
              : 'Three recordings · 12 questions · Pause and replay available')}
      </p>
      <span className="ij-meta">
        {speaking
          ? t('Teacher-led')
          : entry
            ? t('{n} minutes', { n: entry.duration_minutes })
            : t('Short check')}
        {completed && ` · ${t('Saved')}`}
        {productive && completed && ` · ${t('Confidence: low')}`}
      </span>
      {evidence && (skill === 'listening' || skill === 'reading') && (
        <strong className="ij-result">
          <span dir="ltr">{evidence.raw_score} / {evidence.total}</span>
          <small>{t('Recorded score')} · {evidence.items_answered == null ? t('Answered: unknown') : t('Answered: {done} of {total}', { done: evidence.items_answered, total: evidence.total ?? 0 })} · {t('Confidence: low')}</small>
        </strong>
      )}
      <p className="ij-card-note">
        {t(completed
          ? productive
            ? evidence?.review
              ? 'Your teacher’s comments and next practice step are ready.'
              : 'Your work is saved. Your teacher will share feedback after review.'
            : needsEvidence
              ? 'This record needs teacher review and a fresh check. Missing responses do not show inability. Complete the other available screeners meanwhile.'
              : coverage === 'partial'
              ? 'This check is done. Blank answers do not show what you can do.'
              : resultPending
              ? 'Your answers are saved. Your result is not available yet.'
              : 'Your answers are saved. Open your record to see the result.'
          : resume
            ? speaking
              ? 'Continue this interview with your teacher.'
              : 'Continue your saved attempt with its remaining time.'
            : expired
              ? 'Your timer has ended. Open the saved attempt to confirm its status, then ask your teacher about a fresh check.'
              : 'Build your starting point and find a useful practice focus.')}
      </p>
      {evidence?.conditions_need_review && (
        <p className="ij-conditions">
          {t('Assessment conditions need teacher attention. Your saved record has the details.')}
        </p>
      )}
      <button
        type="button"
        className={completed && !(productive && evidence?.review) ? "ij-primary ij-primary--quiet" : "ij-primary"}
        onClick={() => onNavigate(route)}
      >
        {t(action as IeltsMessageKey, { skill: title })}
      </button>
      {completed && (
        <details className="ij-repeat">
          <summary>
            {t(speaking ? 'About further practice' : 'Repeat for practice')}
          </summary>
          <p>
            {t('Repeats use the same task and do not measure improvement. A fresh check is needed to compare progress.')}
          </p>
          {!speaking && (
            <button
              type="button"
              className="ij-link"
              onClick={() => onNavigate(discoveryRoute)}
            >
              {t('Open practice repeat')}
            </button>
          )}
          {speaking && <p>{t('Arrange further practice with your teacher.')}</p>}
        </details>
      )}
    </article>
  );
};
