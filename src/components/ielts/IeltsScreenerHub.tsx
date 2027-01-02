import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchIeltsStartingPoint,
  startingPointCompleted,
  startingPointEntry,
  startingPointSkills,
  type IeltsStartingPoint,
} from '../../../services/ieltsStartingPointService';
import '../../styles/ielts-journey.css';
import { createIeltsViewCache } from '../../lib/ieltsViewCache';
import { useIeltsAudience } from '../../lib/ieltsAudience';
import type { StartingPointSkill } from '../../../services/ieltsStartingPointService';
import { IeltsScreenerCard } from './IeltsScreenerCard';
import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
/** Last summary read in this tab, so returning to Home does not flash a loading panel. */
const startingPointCache = createIeltsViewCache<IeltsStartingPoint>();

const IeltsScreenerHub: React.FC<{ data?: IeltsStartingPoint }> = ({
  data,
}) => {
  const navigate = useNavigate();
  const { t } = useIeltsLocale();
  const [loaded, setLoaded] = useState<IeltsStartingPoint | null>(() => startingPointCache.get());
  const [loading, setLoading] = useState(!data && !startingPointCache.get()),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    if (data) return;
    let active = true;
    const quiet = Boolean(startingPointCache.get()) && retry === 0;
    if (!quiet) {
      setLoading(true);
      setLoaded(null);
    }
    setError(false);
    fetchIeltsStartingPoint()
      .then((value) => {
        startingPointCache.set(value);
        if (active) setLoaded(value);
      })
      .catch(() => {
        if (active && !quiet)
          setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [data, retry]);
  const record = data ?? loaded;
  const audience = useIeltsAudience();
  // Diagnostic Bible 2.1.0 section 10.6: Writing and Speaking checks need a teacher's review, so learners
  // without a school IELTS teacher see only the auto-scored checks, plus any check they already started.
  const skills: readonly StartingPointSkill[] = audience === 'school' || !record || record.school_managed
    ? startingPointSkills
    : startingPointSkills.filter((s) => s === 'listening' || s === 'reading'
      || Boolean(record.results[s]) || ['in_progress', 'completed'].includes(startingPointEntry(record, s)?.status ?? ''));
  const completed = record
    ? skills.filter((s) => startingPointCompleted(record, s)).length
    : 0;
  const total = skills.length;
  return (
    <section aria-labelledby="ielts-screeners-heading" className="ij-checks">
      <div className="ij-section-heading">
        <div>
          <h2 id="ielts-screeners-heading">{t('Your starting-point checks')}</h2>
          <p>{t('Start a check, continue saved work or review a result.')}</p>
        </div>
        {record && (
          <span className="ij-status">{t('Done: {done} of {total}', { done: completed, total })}</span>
        )}
      </div>
      {!data && loading ? (
        <div role="status" className="ij-panel">
          {t('Checking your saved screeners…')}
        </div>
      ) : error ? (
        <div role="alert" className="ij-panel ij-warning">
          <p>{t('We could not check your screeners. Your saved work is safe. Check your connection and try again.')}</p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="ij-link"
          >
            {t('Try again')}
          </button>
        </div>
      ) : record ? (
        <>
          <div className="ij-skill-grid">
            {skills.map((skill) => (
              <IeltsScreenerCard
                key={skill}
                skill={skill}
                entry={startingPointEntry(record, skill)}
                evidence={record.results[skill]}
                speakingAvailable={record.speaking_available}
                recordLoaded
                onNavigate={navigate}
              />
            ))}
          </div>
          <p className="ij-caption">
            {t('These checks show your starting point. Completing them does not give an IELTS band.')}
          </p>
        </>
      ) : null}
    </section>
  );
};
export default IeltsScreenerHub;
