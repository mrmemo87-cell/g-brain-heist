import React, { useEffect } from 'react';
import { localeAttributes, useIeltsLocale, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { IS_IELTS_APP } from '../../lib/appFlavor';
import '../../styles/ielts-course.css';
import '../../styles/ielts-account.css';

/**
 * Shown after a learner deletes their account. It is its own page, open without a sign-in: deleting signs the learner
 * out, and a signed-out learner on the Account page is sent to the sign-in screen before any message could be read.
 */
function IeltsAccountDeleted() {
  const locale = useIeltsLocale();
  const { t } = locale;
  const requested = new URLSearchParams(window.location.search).get('how') === 'requested';
  useEffect(() => { document.title = `${t('Done')} | Brains Heist IELTS`; }, [t]);
  return (
    <div className="ia-gone" role="status" {...localeAttributes(locale)}>
      <h1>{t('Done')}</h1>
      <p>
        {requested
          ? t('Your request is recorded. Your account will be deleted within 7 days and you have been signed out.')
          : t('Your account and your IELTS work have been deleted.')}
      </p>
      <a className="ic-btn ic-btn--primary" href={IS_IELTS_APP ? '/ielts/start' : '/ielts-prep'}>{t('Back to the start page')}</a>
    </div>
  );
}

export default withIeltsLocale(IeltsAccountDeleted);
