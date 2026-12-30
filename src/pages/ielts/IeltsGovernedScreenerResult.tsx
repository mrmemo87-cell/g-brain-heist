import { responseCoverage, coverageLabel, studentCoverageLabel, coverageNextStep } from '../../../services/ieltsResponseCoverage';
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchIeltsDiagnosticResult, type IeltsDiagnosticResult } from '../../../services/ieltsDiagnosticEvidenceService';
import { fetchTeacherProgrammeEntries, teacherProgrammeRoute } from '../../../services/ieltsTeacherProgrammeEntry';
import { supabase } from '../../../services/supabaseClient';
import { schoolAdminIeltsUrl } from '../../lib/schoolAdminIeltsNavigation';
import { IeltsButton, IeltsNotice } from '../../components/ielts/IeltsUi';
import '../../styles/ielts-screener-result.css';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { ieltsTranslate, type IeltsT } from '../../i18n/ielts/translate';

// Staff read this page in English (IELTS Visual & UX Bible 14.62); a learner reads it in the page language.
const english: IeltsT = (key, params) => ieltsTranslate('en', key, params);

const landing = { href: '/ielts', label: 'Back to IELTS', staff: false };
function IeltsGovernedScreenerResult() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [result, setResult] = useState<IeltsDiagnosticResult | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [back, setBack] = useState(landing);
  const [roleKnown, setRoleKnown] = useState(false);
  const locale = useIeltsLocale();
  useEffect(() => {
    let active = true;
    // Navigation uses the authenticated profile; it never changes result access.
    const resolve = async () => {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) return;
      const { data: profile, error: profileError } = await supabase.from('users').select('role, is_admin').eq('id', data.user.id).maybeSingle();
      if (!active || profileError || !profile) return;
      const role = String(profile.role ?? '').toLowerCase();
      if (profile.is_admin || ['admin', 'superadmin'].includes(role)) setBack({ ...landing, staff: true });
      else if (['school_admin', 'school_head'].includes(role)) setBack({ href: schoolAdminIeltsUrl('ielts-student-progress'), label: 'Back to student progress', staff: true });
      else if (role === 'teacher') {
        const workspace = { href: '/', label: 'Back to teacher workspace', staff: true };
        if (active) setBack(workspace);
        try {
          const entries = await fetchTeacherProgrammeEntries();
          if (active && entries.length) setBack({ href: entries.length === 1 ? teacherProgrammeRoute(entries[0]) + '&programmeSection=students' : '/ielts/programme?programmeSection=students', label: 'Back to IELTS Programme', staff: true });
        } catch { /* A revoked or unavailable allocation keeps the teacher workspace link. */ }
      }
      else if (role === 'student') setBack({ href: '/ielts/journey', label: 'My IELTS Journey', staff: false });
    };
    void resolve().catch(() => { /* Keep the safe IELTS landing link. */ }).finally(() => { if (active) setRoleKnown(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    setResult(null); setError('');
    if (!attemptId) setError('The result reference is missing. Return to IELTS and open the saved work again.');
    else fetchIeltsDiagnosticResult(attemptId)
      .then(r => { if (active) { setResult(r); if (!r) setError('No submitted result is available yet. Return to the saved work to check its status.'); } })
      .catch(() => { if (active) setError('This result could not open. Check your access and connection, then try again.'); });
    return () => { active = false; };
  }, [attemptId, retry]);
  const coverage = responseCoverage(result?.confidence.items_answered, result?.confidence.items_possible);
  const warnings = result ? [...new Set(result.warnings)] : [];
  const learner = !back.staff;
  const t = learner ? locale.t : english;
  const known = learner ? locale.known : (text: string) => text;
  const page = learner ? { dir: locale.dir, lang: locale.language, 'data-ielts-language': locale.language } : { dir: 'ltr' as const, lang: 'en' };
  if (!roleKnown) return <main className="ix-workspace isr-page" {...page}><section className="ix-panel" role="status">{t('Opening saved evidence…')}</section></main>;
  return <main className="ix-workspace isr-page" {...page}>
    <a className="isr-back" href={back.href}><span aria-hidden="true" className="ielts-go">←</span> {known(back.label)}</a>
    <header className="isr-heading">
      <p className="ix-eyebrow">{t('IELTS · Saved evidence')}</p>
      <h1>{t('Saved screener result')}</h1>
      <p className="ix-muted">{t('A starting point for the next learning conversation.')}</p>
    </header>
    {error ? <section className="ix-panel isr-state"><IeltsNotice error>{known(error)}</IeltsNotice>{attemptId && <IeltsButton onClick={() => setRetry(n => n + 1)}>{t('Retry result')}</IeltsButton>}</section>
      : !result ? <section className="ix-panel" role="status">{t('Opening saved evidence…')}</section>
      : <>
        <section className="ix-panel isr-evidence" aria-labelledby="isr-score-heading">
          <div className="isr-evidence-header"><h2 id="isr-score-heading">{coverage === 'complete' ? t('Starting evidence') : back.staff ? coverageLabel(coverage) : known(studentCoverageLabel(coverage))}</h2><span className="ix-status">{t('Short check · More evidence needed')}</span></div>
          <dl className="isr-metrics">
            <div className="isr-score"><dt>{t('Screener score')}</dt><dd><bdi dir="ltr">{result.raw_score} <span>/ {result.marks_possible}</span></bdi><small>{t('Marks recorded in this short check')}</small></dd></div>
            <div><dt>{t('Items answered')}</dt><dd><bdi dir="ltr">{result.confidence.items_answered} <span>/ {result.confidence.items_possible}</span></bdi><small>{t('Response coverage')}</small></dd></div>
            <div><dt>{t('Skill areas attempted')}</dt><dd><bdi dir="ltr">{result.confidence.constructs_with_responses} <span>/ {result.confidence.constructs_sampled}</span></bdi><small>{t('An area counts when you answer at least one question. This does not show mastery.')}</small></dd></div>
          </dl>
          {result.integrity_state === 'review_required' && <IeltsNotice>{t('Assessment conditions need teacher review before this result is interpreted.')}</IeltsNotice>}
        </section>
        <section className="ix-panel isr-next" aria-labelledby="isr-next-heading">
          <p className="ix-eyebrow">{t('The next step')}</p><h2 id="isr-next-heading">{t(back.staff ? 'Guide the next learning conversation' : 'Make the next check count')}</h2>
          <p>{known(coverageNextStep(coverage, result.next_step))}</p>
          <a className="ix-button ix-button--primary" href={back.href}>{known(back.label)} <span aria-hidden="true" className="ielts-go">→</span></a>
        </section>
        <section className="ix-panel isr-notes" aria-labelledby="isr-notes-heading">
          <h2 id="isr-notes-heading">{t('How to read this result')}</h2>
          <p>{t('Confidence in this evidence is low because the check is short. This describes the amount of evidence, not the student’s ability.')}</p>
          <p>{t('This is starting evidence from a short check, not a full IELTS skill assessment or an official IELTS result. It does not establish a band or a persistent weakness.')}</p>
          {warnings.length > 0 && <ul>{warnings.map(w => <li key={w}>{known(w)}</li>)}</ul>}
        </section>
      </>}
  </main>;
}
export default withIeltsLocale(IeltsGovernedScreenerResult);
