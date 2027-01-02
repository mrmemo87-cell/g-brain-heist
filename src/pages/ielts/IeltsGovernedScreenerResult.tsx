import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchIeltsDiagnosticResult, type IeltsDiagnosticResult } from '../../../services/ieltsDiagnosticEvidenceService';
import { fetchTeacherProgrammeEntries, teacherProgrammeRoute } from '../../../services/ieltsTeacherProgrammeEntry';
import { supabase } from '../../../services/supabaseClient';
import { schoolAdminIeltsUrl } from '../../lib/schoolAdminIeltsNavigation';
import { IeltsButton, IeltsNotice } from '../../components/ielts/IeltsUi';
import { IeltsScreenerEvidence } from '../../components/ielts/IeltsScreenerEvidence';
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
      : <IeltsScreenerEvidence result={result} back={back} staff={back.staff} t={t} known={known} />}
  </main>;
}
export default withIeltsLocale(IeltsGovernedScreenerResult);
