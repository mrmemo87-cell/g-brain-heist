import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { EffectsControl } from '../../components/ielts/AppEffectsControl';
import { supabase } from '../../../services/supabaseClient';
import { getIeltsFullAccess, getUserTier, isIeltsPrime } from '../../../services/ieltsService';
import { getIeltsPrimeSubscriptionStatus, type IeltsPrimeSubscriptionStatus } from '../../../services/ieltsPrimeBillingService';
import { deleteIeltsAccount, signOutOfIelts } from '../../../services/ieltsAccountService';
import { useIeltsAccount } from '../../lib/ieltsAudience';
import { ieltsDateLocale, useIeltsLocale, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import type { IeltsMessageKey } from '../../i18n/ielts/messages';
import { ieltsLanguageChoiceVisible } from '../../i18n/ielts/routes';
import { languages, type Language } from '../../i18n/language';
import { IS_IELTS_APP } from '../../lib/appFlavor';
import { IELTS_RUNNING_BUILD, IELTS_UPDATE_CHANNEL, IELTS_UPDATE_CHANNEL_DEFAULT, buildLabel } from '../../lib/ieltsLiveUpdate';
import '../../styles/ielts-course.css';
import '../../styles/ielts-account.css';

const SUPPORT_EMAIL = 'support@brainsheist.com';

type Plan = { kind: 'loading' } | { kind: 'school' } | { kind: 'prime'; subscription: IeltsPrimeSubscriptionStatus | null } | { kind: 'free' };

const PLAN_NAMES: Record<string, IeltsMessageKey> = { monthly: 'Monthly', quarterly: '3 months', yearly: 'Yearly' };

const formatDay = (iso: string | null, language: Language): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(ieltsDateLocale(language), { day: 'numeric', month: 'long', year: 'numeric' });
};

function PlanCard({ plan }: { plan: Plan }) {
  const navigate = useNavigate();
  const { t, language, isolate } = useIeltsLocale();
  if (plan.kind === 'loading') return <section className="ia-card" aria-busy="true"><span className="ia-skeleton" style={{ width: '40%' }} /><span className="ia-skeleton" style={{ width: '75%' }} /></section>;
  if (plan.kind === 'school') {
    return (
      <section className="ia-card" aria-labelledby="ia-plan">
        <p className="ia-kicker">{t('Your plan')}</p>
        <h2 id="ia-plan">{t('IELTS from your school')}</h2>
        <p className="ia-text">{t('Your school gives you the full IELTS course. There is nothing to pay.')}</p>
      </section>
    );
  }
  if (plan.kind === 'prime') {
    const s = plan.subscription;
    const until = formatDay(s?.current_period_end ?? null, language);
    const manage = s?.management_url || s?.update_payment_url || null;
    const store = s?.provider === 'google_play';
    return (
      <section className="ia-card ia-card--prime" aria-labelledby="ia-plan">
        <p className="ia-kicker">{t('Your plan')}</p>
        <h2 id="ia-plan">{isolate('IELTS Prime')}{s?.plan && PLAN_NAMES[String(s.plan)] ? ` · ${isolate(t(PLAN_NAMES[String(s.plan)]))}` : ''}</h2>
        <p className="ia-text">
          {until
            ? (s?.cancel_at_period_end ? t('Cancelled. You keep Prime until {date}.', { date: until }) : t('Renews on {date}.', { date: until }))
            : t('The whole course, every vocabulary lesson, feedback and the mock test are open.')}
        </p>
        {store ? (
          <p className="ia-text">{t('To change or cancel, open Google Play, then Payments and subscriptions.')}</p>
        ) : manage ? (
          <a className="ic-btn ic-btn--ghost ic-btn--block" href={manage} target="_blank" rel="noreferrer">{t('Manage or cancel subscription')}</a>
        ) : null}
      </section>
    );
  }
  return (
    <section className="ia-card" aria-labelledby="ia-plan">
      <p className="ia-kicker">{t('Your plan')}</p>
      <h2 id="ia-plan">{t('Free')}</h2>
      <p className="ia-text">{t('Unit 1 and the first vocabulary lesson are free. Prime opens all 20 units, every vocabulary lesson, instant feedback on Writing and Speaking, and a full mock test.')}</p>
      <button type="button" className="ic-btn ic-btn--gold ic-btn--block" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
    </section>
  );
}

/** Leaves for the confirmation page with a full page load: by now the learner is signed out. */
const showDeleted = (how: 'deleted' | 'requested') => { window.location.replace(`/ielts/account/deleted?how=${how}`); };

/** Brains Heist IELTS app only: when the code on this phone was last updated (live updates, src/lib/ieltsLiveUpdate.ts). */
function AppBuild() {
  const { t, language } = useIeltsLocale();
  if (!IS_IELTS_APP || !IELTS_RUNNING_BUILD) return null;
  const when = buildLabel(IELTS_RUNNING_BUILD, ieltsDateLocale(language));
  return (
    <p className="ia-build">
      {t('App updated: {date}', { date: when })}
      {IELTS_UPDATE_CHANNEL !== IELTS_UPDATE_CHANNEL_DEFAULT ? <span dir="ltr"> · {IELTS_UPDATE_CHANNEL} {IELTS_RUNNING_BUILD}</span> : null}
    </p>
  );
}

function DeleteAccount({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = word.trim().toUpperCase() === 'DELETE';
  const { t, rich, known } = useIeltsLocale();
  const supportLink = <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">{SUPPORT_EMAIL}</a>;

  if (plan.kind === 'school') {
    return <p className="ia-text ia-muted">{rich('Your account was set up by your school. To have it removed, ask your teacher or write to {email}.', { email: supportLink })}</p>;
  }
  if (!open) return <button type="button" className="ia-danger-link" onClick={() => setOpen(true)}>{t('Delete my account')}</button>;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await deleteIeltsAccount();
      if (result.deleted) showDeleted('deleted');
      else if (result.reason === 'requested') showDeleted('requested');
      else if (result.reason === 'active_subscription') setError(t('You have a running Prime subscription. Cancel it first (Your plan, above) so you are not charged again, then delete the account.'));
      else setError(t('This account belongs to a school. Ask your teacher, or write to {email}.', { email: SUPPORT_EMAIL }));
    } catch (e) {
      setError(e instanceof Error ? known(e.message) : t('Your account could not be deleted. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ia-delete" role="group" aria-labelledby="ia-delete-title">
      <h3 id="ia-delete-title">{t('Delete my account')}</h3>
      <p className="ia-text">{t('This deletes your sign-in, your course progress, your answers, your recordings and your feedback.')} <b>{t('It cannot be undone.')}</b></p>
      <label htmlFor="ia-delete-word">{t('Type DELETE to confirm')}</label>
      <input id="ia-delete-word" dir="ltr" value={word} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setWord(e.target.value)} />
      {error && <p className="ia-error" role="alert">{error}</p>}
      <div className="ia-row">
        <button type="button" className="ic-btn ic-btn--ghost" onClick={() => { setOpen(false); setWord(''); setError(null); }} disabled={busy}>{t('Keep my account')}</button>
        <button type="button" className="ic-btn ia-danger" onClick={() => void run()} disabled={!ready || busy}>{busy ? t('Deleting…') : t('Delete for ever')}</button>
      </div>
    </div>
  );
}

const LANGUAGE_ORDER: Language[] = ['en', 'ru', 'ar'];

/** English, Russian or Arabic for the interface; the test material itself always stays in English. */
function LanguageCard() {
  const { t, language, setLanguage } = useIeltsLocale();
  return (
    <section className="ia-card" aria-labelledby="ia-language">
      <p className="ia-kicker">{t('Language')}</p>
      <h2 id="ia-language">{t('Interface language')}</h2>
      <div className="ia-languages" role="radiogroup" aria-labelledby="ia-language">
        {LANGUAGE_ORDER.map((code) => (
          <button key={code} type="button" role="radio" aria-checked={language === code} lang={code} dir={languages[code].direction}
            className={'ia-language' + (language === code ? ' is-on' : '')} onClick={() => setLanguage(code)}>
            {languages[code].name}
          </button>
        ))}
      </div>
      <p className="ia-text ia-muted">{t('Test questions, texts and recordings stay in English.')}</p>
    </section>
  );
}

/** One place for the plan, the device settings, help, sign-out and account deletion (IELTS Visual & UX Bible §15). */
function IeltsAccount() {
  const navigate = useNavigate();
  const { t } = useIeltsLocale();
  const [languageChoice] = useState(ieltsLanguageChoiceVisible);
  const account = useIeltsAccount();
  const [email, setEmail] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan>({ kind: 'loading' });
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => { document.title = `${t('Account')} | Brains Heist IELTS`; }, [t]);

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setEmail(data.session?.user?.email ?? null); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!account) return undefined;
    let alive = true;
    if (account.audience === 'school') { setPlan({ kind: 'school' }); return undefined; }
    void (async () => {
      try {
        const [tier, full, subscription] = await Promise.all([
          getUserTier().catch(() => 'free'),
          getIeltsFullAccess().catch(() => null),
          getIeltsPrimeSubscriptionStatus().catch(() => null),
        ]);
        if (!alive) return;
        const prime = isIeltsPrime({ tier }) || Boolean(full?.full);
        setPlan(prime ? { kind: 'prime', subscription: subscription?.has_subscription ? subscription : null } : { kind: 'free' });
      } catch {
        if (alive) setPlan({ kind: 'free' });
      }
    })();
    return () => { alive = false; };
  }, [account]);

  return (
    <IeltsStudentShell focus={{ label: t('Back'), to: '/ielts' }} eyebrow="Brains Heist IELTS" title={t('Account')} lead={email ? <>{t('Signed in as')} <b className="notranslate" dir="ltr">{email}</b></> : undefined}>
      <div className="ia-stack">
        <PlanCard plan={plan} />

        {languageChoice && <LanguageCard />}

        <section className="ia-card">
          <EffectsControl />
        </section>

        <section className="ia-card" aria-labelledby="ia-help">
          <p className="ia-kicker">{t('Help')}</p>
          <h2 id="ia-help">{t('Something not working?')}</h2>
          <p className="ia-text">{t('Write to us and say what you were doing. We answer within one working day.')}</p>
          <a className="ic-btn ic-btn--ghost ic-btn--block" dir="ltr" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Brains Heist IELTS')}`}>{SUPPORT_EMAIL}</a>
          <p className="ia-links"><a href="/privacy.html">{t('Privacy')}</a><a href="/refund.html">{t('Refunds')}</a></p>
        </section>

        <section className="ia-card" aria-labelledby="ia-session">
          <p className="ia-kicker">{t('This device')}</p>
          <h2 id="ia-session">{t('Sign out')}</h2>
          <p className="ia-text">{t('Your progress stays in your account. Unfinished answers saved on this device are removed.')}</p>
          <button
            type="button"
            className="ic-btn ic-btn--primary ic-btn--block"
            disabled={signingOut}
            onClick={() => { setSigningOut(true); void signOutOfIelts().finally(() => { navigate('/ielts/start', { replace: true }); }); }}
          >
            {signingOut ? t('Signing out…') : t('Sign out')}
          </button>
        </section>

        <section className="ia-card ia-card--quiet">
          <DeleteAccount plan={plan} />
        </section>

        <AppBuild />
      </div>
    </IeltsStudentShell>
  );
}

export default withIeltsLocale(IeltsAccount);
