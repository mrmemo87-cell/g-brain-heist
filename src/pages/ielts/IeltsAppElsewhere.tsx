import React, { useEffect, useState } from 'react';
import { localeAttributes, useIeltsLocale, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { PUBLIC_SITE_URL } from '../../lib/nativePlatform';
import { signOutOfIelts } from '../../../services/ieltsAccountService';
import '../../styles/ielts-course.css';
import '../../styles/ielts-account.css';

/**
 * Brains Heist IELTS app only: shown when something leads outside IELTS (a school admin or teacher account being
 * sent to its own workspace, an old link). The app has no school or game pages, so it says where they are instead
 * of sending the visitor round in a circle. It never redirects by itself.
 */
function IeltsAppElsewhere() {
  const locale = useIeltsLocale();
  const { t } = locale;
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { document.title = 'Brains Heist IELTS'; }, []);
  const openWebsite = () => {
    // The phone's own browser, not a page inside the app.
    void import('@capacitor/browser')
      .then(({ Browser }) => Browser.open({ url: PUBLIC_SITE_URL }))
      .catch(() => { try { window.open(PUBLIC_SITE_URL, '_blank', 'noopener'); } catch { /* nothing else to try */ } });
  };
  return (
    <div className="ia-gone ia-elsewhere" {...localeAttributes(locale)}>
      <h1>{t('This part of Brains Heist is on the website')}</h1>
      <p>{t('This app is for IELTS practice. School, teaching and game pages open at brainsheist.com.')}</p>
      <a className="ic-btn ic-btn--primary" href="/ielts">{t('Back to IELTS')}</a>
      <button type="button" className="ic-btn ic-btn--ghost" onClick={openWebsite}>{t('Open brainsheist.com')}</button>
      <button
        type="button"
        className="ia-danger-link"
        disabled={leaving}
        onClick={() => { setLeaving(true); void signOutOfIelts().finally(() => { window.location.replace('/ielts/start'); }); }}
      >
        {t('Sign out')}
      </button>
    </div>
  );
}

export default withIeltsLocale(IeltsAppElsewhere);
