import React, { useEffect, useState } from 'react';
import { resolveIeltsExtraPracticeAccess } from '../../../services/ieltsExtraPracticeAccessService';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { localeAttributes, useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';

interface Props { children: React.ReactElement }

const IeltsExtraPracticeGuard: React.FC<Props> = ({ children }) => {
  const locale = useIeltsLocale();
  const { t } = locale;
  const own = localeAttributes(locale);
  const [state, setState] = useState<{ loading: boolean; allowed: boolean; error: boolean; school: boolean }>({ loading: true, allowed: false, error: false, school: true });

  useEffect(() => {
    let active = true;
    void resolveIeltsExtraPracticeAccess().then((access) => {
      if (!active) return;
      setState({ loading: false, allowed: access.status === 'ready' && (access.isAdmin || access.enabled), error: access.status === 'error', school: Boolean(access.schoolId) });
    }).catch(() => {
      if (!active) return;
      setState({ loading: false, allowed: false, error: true, school: true });
    });
    return () => { active = false; };
  }, []);

  // Three short messages, in the page language (Visual & UX Bible 14.68).
  if (state.loading) return <div {...own} role="status" style={{ padding: '1rem' }}>{t('Loading…')}</div>;
  const box = (tone: 'bad' | 'wait', content: React.ReactNode) => (
    <div {...own} role={tone === 'bad' ? 'alert' : undefined} style={{ padding: '1.5rem', maxWidth: 640, margin: '2rem auto', borderRadius: 12, lineHeight: 1.6, ...(tone === 'bad' ? { background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b' } : { background: '#fff7ed', border: '1px solid #fdba74', color: '#9a3412' }) }}>{content}</div>
  );
  if (state.error) return box('bad', t('We could not check whether Extra Practice is open for you. Please try again.'));
  if (!state.allowed) {
    // A learner without a school reaches practice through the course, not through a school's Extra Practice switch.
    if (!state.school) return box('wait', <>{t('This task is part of the course.')} <a href="/ielts/course" style={{ color: 'inherit', fontWeight: 700 }}>{t('Open the course')}</a></>);
    return box('wait', t('Your school has switched Extra Practice off for now.'));
  }
  return children;
};

export default withIeltsLocale(IeltsExtraPracticeGuard);
