import React, { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../../services/supabaseClient';
import { getUserTier, isIeltsPrime } from '../../../services/ieltsService';
import { trackIeltsFunnelEvent } from '../../../services/ieltsFunnelAnalytics';
import { IeltsNotice } from '../../components/ielts/IeltsUi';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import '../../styles/ielts-screener-result.css';

type ObjectiveResultRow = {
  id: string;
  raw_score: number | null;
  total_questions: number | null;
  percent: number | null;
  completed_at: string | null;
};

const isNoRowsSupabaseError = (error: { code?: string; message?: string } | null | undefined): boolean => (
  error?.code === 'PGRST116' || /0 rows|single json object/i.test(error?.message ?? '')
);

const IeltsObjectiveResult: React.FC = () => {
  const navigate = useNavigate();
  const { skill, attemptId } = useParams<{ skill: string; attemptId: string }>();
  const resultTrackedRef = useRef(false);
  const { t, dir, language } = useIeltsLocale();

  const { data: tier = 'free' } = useQuery({
    queryKey: ['ielts-tier-for-result'],
    queryFn: getUserTier,
  });

  const { data, isLoading, error } = useQuery<ObjectiveResultRow | null>({
    queryKey: ['ielts-objective-result', skill, attemptId],
    queryFn: async () => {
      if (!attemptId || (skill !== 'reading' && skill !== 'listening')) throw new Error('Invalid result route.');
      const table = skill === 'reading' ? 'ielts_reading_attempts' : 'ielts_listening_attempts';
      const { data: row, error: qErr } = await supabase
        .from(table).select('id, raw_score, total_questions, percent, completed_at')
        .eq('id', attemptId)
        .maybeSingle();

      // maybeSingle() should return null for inaccessible/missing rows. Keep this
      // guard so older Supabase/PostgREST clients that still surface PGRST116 do
      // not crash the result page for a not-yet-created attempt.
      if (isNoRowsSupabaseError(qErr)) return null;
      if (qErr) throw qErr;
      return row as ObjectiveResultRow | null;
    },
  });

  const total = data?.total_questions ?? 0;
  const correct = data?.raw_score ?? 0;
  const incorrect = Math.max(0, total - correct);
  const primeActive = isIeltsPrime({ tier });

  useEffect(() => {
    if (!data || resultTrackedRef.current || (skill !== 'reading' && skill !== 'listening')) return;
    resultTrackedRef.current = true;
    trackIeltsFunnelEvent('result_viewed', {
      skill,
      content_id: attemptId,
      score_percent: data.percent,
    });
  }, [data, skill, attemptId]);
  const skillName = skill === 'reading' ? 'Reading' : 'Listening';
  const upsell = () => {
    trackIeltsFunnelEvent('prime_upsell_click', { skill: skill === 'reading' || skill === 'listening' ? skill : undefined, content_id: attemptId, score_percent: data?.percent, plan: 'quarterly' });
    navigate('/ielts/apply-prime?plan=quarterly&autostart=1');
  };
  return <main className="ix-workspace isr-page bh-ielts-result" dir={dir} lang={language} data-ielts-language={language}>
    <button type="button" className="isr-back isr-back--button" onClick={() => navigate('/ielts/journey')}><span aria-hidden="true" className="ielts-go">←</span> {t('Back to My IELTS Journey')}</button>
    <header className="isr-heading">
      <p className="ix-eyebrow">{t('IELTS · Practice result')}</p>
      <h1>{t('{skill} practice result', { skill: skillName })}</h1>
      <p className="ix-muted">{t('This page shows your marks on the questions the computer checks. It is practice, not a band.')}</p>
    </header>
    {isLoading ? <section className="ix-panel" role="status">{t('Opening your result…')}</section> : null}
    {error ? <section className="ix-panel isr-state"><IeltsNotice error>{t('This result could not open. Check your access and connection, then try again.')}</IeltsNotice></section> : null}
    {!isLoading && !error && data === null ? (
      <section className="ix-panel isr-state">
        <h2>{t('Result not available yet.')}</h2>
        <p>{t('This result may not have been completed, or you may not have permission to view it.')}</p>
        <button type="button" className="ix-button ix-button--primary" onClick={() => navigate('/ielts/journey')}>{t('Back to My IELTS Journey')}</button>
      </section>
    ) : null}
    {data ? <>
      <section className="ix-panel isr-evidence" aria-labelledby="ior-score-heading">
        <div className="isr-evidence-header"><h2 id="ior-score-heading">{t('Your marks')}</h2><span className="ix-status">{t('Practice · not a band')}</span></div>
        <dl className="isr-metrics isr-metrics--two">
          <div className="isr-score"><dt>{t('Correct answers')}</dt><dd><bdi dir="ltr">{correct} <span>/ {total}</span></bdi><small>{t('Practice result: {percent}% correct. This objective attempt is not a verified IELTS readiness band.', { percent: Math.round(data.percent ?? 0) })}</small></dd></div>
          <div><dt>{t('To look at again')}</dt><dd><bdi dir="ltr">{incorrect}</bdi><small>{t('Questions that were wrong or left without an answer.')}</small></dd></div>
        </dl>
      </section>
      <section className="ix-panel isr-next" aria-labelledby="ior-next-heading">
        <p className="ix-eyebrow">{t('The next step')}</p><h2 id="ior-next-heading">{t('Practice next steps')}</h2>
        <ul className="isr-steps">
          <li>{t(correct >= Math.ceil(total * 0.7) ? 'You answered most items correctly in this practice attempt.' : 'You completed the attempt and now have a clear practice result to review.')}</li>
          <li>{incorrect > 0 ? t('Review the questions you missed ({n}) before trying a different task of the same skill.', { n: incorrect }) : t('Broaden the evidence with a different question type or section.')}</li>
          <li>{t('Add varied, timed practice and reviewed Writing/Speaking evidence before drawing broader readiness conclusions.')}</li>
        </ul>
      </section>
      {!primeActive ? (
        <section className="ix-panel isr-notes">
          <h2>{t('Build a broader IELTS practice plan')}</h2>
          <p>{t('IELTS Prime can combine broader practice, reviewed feedback, transcripts, and progress tracking without treating one attempt as a complete readiness judgment.')}</p>
          <button type="button" className="ix-button" onClick={upsell}>{t('See IELTS Prime')}</button>
        </section>
      ) : null}
    </> : null}
  </main>;
};

export default withIeltsLocale(IeltsObjectiveResult);
