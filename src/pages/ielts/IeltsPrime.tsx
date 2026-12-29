import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../services/supabaseClient';
import {
  createIeltsPrimeCheckout,
  getIeltsPrimeSubscriptionStatus,
  type IeltsPrimePlan,
} from '../../../services/ieltsPrimeBillingService';
import { getIeltsFullAccess, getUserTier, isIeltsPrime } from '../../../services/ieltsService';
import * as IELTSAuthService from '../../../services/ieltsAuthService';
import { openPaddleCheckoutForTransaction } from '../../../services/paddleCheckoutClient';
import IeltsLocalPayment from '../../components/ielts/IeltsLocalPayment';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { useIeltsLocale, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import type { IeltsMessageKey } from '../../i18n/ielts/messages';
import '../../styles/ielts-course.css';
import '../../styles/ielts-prime.css';
import { trackIeltsFunnelEvent, type IeltsFunnelUserType } from '../../../services/ieltsFunnelAnalytics';
import {
  buyPrimeWithPlay,
  getPlayPrimePrices,
  openPlaySubscriptions,
  restorePlayPurchases,
  storeBillingUnavailable,
  usesPlayBilling,
  type StorePrice,
} from '../../native/playBilling';

type PlanCard = {
  id: IeltsPrimePlan;
  name: IeltsMessageKey;
  price: number;
  /** How often the price is charged. */
  period: IeltsMessageKey;
  months: number;
  badge?: IeltsMessageKey;
  note: IeltsMessageKey;
};

const plans: PlanCard[] = [
  { id: 'monthly', name: 'Monthly', price: 14.5, period: 'every month', months: 1, note: 'Good for a short sprint' },
  { id: 'quarterly', name: '3 months', price: 34.5, period: 'every 3 months', months: 3, badge: 'Most popular', note: 'Costs less than 3 single months' },
  { id: 'yearly', name: 'Yearly', price: 99.5, period: 'every year', months: 12, badge: 'Best value', note: 'Lowest price per month' },
];

/** What Prime opens, exactly (Visual & UX Bible 1.31.0): nothing here may promise more than the product gives. */
const BENEFITS: { icon: 'units' | 'words' | 'feedback' | 'mock'; count: string; title: IeltsMessageKey; text: IeltsMessageKey }[] = [
  { icon: 'units', count: '20', title: 'All 20 course units', text: 'Lessons with Reading, Listening, Writing and Speaking practice.' },
  { icon: 'words', count: '6', title: 'All 6 vocabulary lessons', text: 'The words and phrases IELTS tests most.' },
  { icon: 'feedback', count: '4', title: 'Instant feedback', text: 'On your Writing and Speaking, against the four IELTS criteria.' },
  { icon: 'mock', count: '1', title: 'A full mock test', text: 'Listening, Reading and Writing against the clock.' },
];

const BENEFIT_ICONS: Record<string, React.ReactNode> = {
  units: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></>,
  words: <><path d="M4 7V5h16v2" /><path d="M12 5v14" /><path d="M9 19h6" /></>,
  feedback: <><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><path d="m9 12 2 2 4-4" /></>,
  mock: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2" /><path d="M9 2h6" /></>,
};

const formatPrice = (value: number) =>
  `$${value % 1 === 0 ? value.toFixed(0) : value.toFixed(2)}`;

/** The same price as one month's worth, rounded to the cent: 34.50 over 3 months is 11.50 a month. */
const perMonth = (plan: PlanCard) => formatPrice(Math.round((plan.price / plan.months) * 100) / 100);

function getCheckoutState() {
  const search = new URLSearchParams(window.location.search);
  const transactionId = search.get('_ptxn');

  const checkoutSuccess =
    !transactionId &&
    (['success', 'completed'].includes(search.get('checkout') || '') ||
      ['success', 'completed'].includes(search.get('upgrade') || ''));
  const requestedPlan = search.get('plan');
  const autostartCheckout = search.get('autostart') === '1';

  return {
    transactionId,
    checkoutSuccess,
    requestedPlan: ['monthly', 'quarterly', 'yearly'].includes(requestedPlan || '')
      ? (requestedPlan as IeltsPrimePlan)
      : null,
    autostartCheckout,
  };
}

const IeltsPrime: React.FC = () => {
  const { t, known, isolate } = useIeltsLocale();
  const navigate = useNavigate();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPrimeUser, setIsPrimeUser] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<IeltsPrimePlan | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [manageUrl, setManageUrl] = useState<string | null>(null);
  const [userType, setUserType] = useState<IeltsFunnelUserType>('independent');
  const [subscriptionProvider, setSubscriptionProvider] = useState<string | null>(null);
  const [storePrices, setStorePrices] = useState<StorePrice[]>([]);
  const [restoring, setRestoring] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // The page waits for the account before showing prices, so nobody sees plans flash before "You're in".
  const [ready, setReady] = useState(false);
  const [schoolSeat, setSchoolSeat] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  // Android app: Google Play Billing. iPhone app: no purchase until App Store billing exists.
  const playBilling = useMemo(() => usesPlayBilling(), []);
  const iosNoPurchase = useMemo(() => storeBillingUnavailable(), []);
  const activeAccessTrackedRef = useRef(false);

  const autoCheckoutStartedRef = useRef(false);
  const checkoutSuccessTrackedRef = useRef(false);
  const { transactionId, checkoutSuccess, requestedPlan, autostartCheckout } = useMemo(() => getCheckoutState(), []);
  const [selectedPlan, setSelectedPlan] = useState<IeltsPrimePlan>(requestedPlan ?? 'quarterly');

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = 'IELTS Prime | Brains Heist';
  }, []);

  useEffect(() => {
    if (!playBilling) return;
    let active = true;
    void getPlayPrimePrices().then((prices) => {
      if (active) setStorePrices(prices);
    });
    return () => {
      active = false;
    };
  }, [playBilling]);

  useEffect(() => {
    if (!transactionId || playBilling || iosNoPurchase) return;

    let cancelled = false;

    async function openCheckoutFromUrl() {
      try {
        setError(null);
        setStatusMessage('Opening secure card checkout…');

        await openPaddleCheckoutForTransaction(transactionId as string);
        trackIeltsFunnelEvent('checkout_opened', { checkout_surface: 'url_transaction' });

        if (!cancelled) {
          window.history.replaceState({}, '', `${window.location.origin}/ielts/apply-prime`);
          setStatusMessage('Finish the card payment to open Prime.');
        }
      } catch (err) {
        if (!cancelled) {
          setStatusMessage(null);
          setError(err instanceof Error ? err.message : 'Could not open the card checkout. Check your connection and try again.');
        }
      }
    }

    void openCheckoutFromUrl();

    return () => {
      cancelled = true;
    };
  }, [transactionId, playBilling, iosNoPurchase]);

  useEffect(() => {
    let active = true;

    const refreshState = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;

      setIsAuthenticated(Boolean(data.session));
      if (!data.session) { setReady(true); return; }

      const tier = await getUserTier();
      if (!active) return;

      const prime = isIeltsPrime({ tier });
      setIsPrimeUser(prime);
      if (!prime) setReady(true);

      const subscription = await getIeltsPrimeSubscriptionStatus();
      if (!active) return;

      setManageUrl(subscription.management_url || subscription.update_payment_url);
      setSubscriptionProvider(subscription.provider ?? null);

      if (prime) {
        const access = await getIeltsFullAccess().catch(() => null);
        if (!active) return;
        setSchoolSeat(access?.reason === 'school_seat');
        setReady(true);
        setStatusMessage(access?.reason === 'school_seat'
          ? 'Your school gives you full IELTS access. You do not need Prime.'
          : 'Your IELTS Prime access is active.');
        if (!activeAccessTrackedRef.current) {
          activeAccessTrackedRef.current = true;
          trackIeltsFunnelEvent('subscription_activated', { checkout_surface: checkoutSuccess ? 'success_redirect_active_access' : 'active_access_page', user_type: userType });
        }
      } else if (checkoutSuccess) {
        setStatusMessage('Payment received. Activating your Prime access…');
      }
    };

    void refreshState();

    let interval: number | undefined;
    if (checkoutSuccess) {
      interval = window.setInterval(refreshState, 3000);
    }

    return () => {
      active = false;
      if (interval) window.clearInterval(interval);
    };
  }, [checkoutSuccess, userType, refreshKey]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUserType('independent');
      return;
    }

    let active = true;
    supabase.auth.getUser().then(async ({ data: auth }) => {
      if (!auth.user) return;
      const { data: profile } = await supabase
        .from('users')
        .select('school_id')
        .eq('id', auth.user.id)
        .maybeSingle();
      if (active) setUserType((profile as { school_id?: string | null } | null)?.school_id ? 'school' : 'independent');
    }).catch(() => {
      if (active) setUserType('independent');
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);


  useEffect(() => {
    if (!checkoutSuccess || checkoutSuccessTrackedRef.current) return;
    checkoutSuccessTrackedRef.current = true;
    trackIeltsFunnelEvent('checkout_completed', { checkout_surface: 'success_redirect', user_type: userType });
  }, [checkoutSuccess, userType]);

  const showActiveAccessState = checkoutSuccess || isPrimeUser;
  const activeAccessIsConfirmed = isPrimeUser;

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);

    try {
      window.sessionStorage.setItem('ielts_auth_intent', '/ielts/apply-prime');
      await IELTSAuthService.loginWithGoogle();
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Google sign-in failed.');
      setGoogleLoading(false);
    }
  };

  const handleCheckout = async (plan: IeltsPrimePlan) => {
    setError(null);

    if (!isAuthenticated) {
      await handleGoogleSignIn();
      return;
    }

    if (iosNoPurchase) return;

    if (playBilling) {
      setCheckoutPlan(plan);
      setStatusMessage(null);
      trackIeltsFunnelEvent('checkout_started', { plan, user_type: userType, checkout_surface: 'google_play' });
      try {
        const offerToken = storePrices.find((p) => p.plan === plan)?.offerToken;
        const result = await buyPrimeWithPlay(plan, offerToken);
        if (!result.ok) {
          if (!result.cancelled) {
            trackIeltsFunnelEvent('funnel_error', { plan, user_type: userType });
            setError(result.error);
          }
          return;
        }
        trackIeltsFunnelEvent('checkout_completed', { plan, user_type: userType, checkout_surface: 'google_play' });
        if (result.active) setIsPrimeUser(true);
        setStatusMessage(result.active ? 'Your IELTS Prime access is active.' : 'Payment received. Activating your Prime access…');
        setRefreshKey((k) => k + 1);
      } finally {
        setCheckoutPlan(null);
      }
      return;
    }

    setCheckoutPlan(plan);
    setStatusMessage('Preparing secure card checkout…');
    trackIeltsFunnelEvent('checkout_started', { plan, user_type: userType });

    try {
      const result = await createIeltsPrimeCheckout(plan);

      if (result.error) {
        trackIeltsFunnelEvent('funnel_error', { plan, user_type: userType });
        setError(result.error);
        setStatusMessage(null);
        return;
      }

      if (result.transaction_id) {
        setStatusMessage('Opening secure card checkout…');
        await openPaddleCheckoutForTransaction(result.transaction_id);
        trackIeltsFunnelEvent('checkout_opened', { plan, user_type: userType });
        setStatusMessage('Finish the card payment to open Prime.');
        return;
      }

      if (result.checkout_url) {
        window.location.href = result.checkout_url;
        return;
      }

      trackIeltsFunnelEvent('funnel_error', { plan, user_type: userType });
      setError('Checkout failed — please try again.');
      setStatusMessage(null);
    } catch (checkoutError) {
      trackIeltsFunnelEvent('funnel_error', { plan, user_type: userType });
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : 'Checkout failed — please try again.',
      );
      setStatusMessage(null);
    } finally {
      setCheckoutPlan(null);
    }
  };

  const handleRestore = async () => {
    setError(null);
    setRestoring(true);
    try {
      const result = await restorePlayPurchases();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.active) setIsPrimeUser(true);
      setStatusMessage(result.active ? 'Your IELTS Prime access is active.' : 'No active Google Play subscription found for this account.');
      setRefreshKey((k) => k + 1);
    } finally {
      setRestoring(false);
    }
  };

  useEffect(() => {
    if (playBilling || iosNoPurchase) return;
    if (!autostartCheckout || !requestedPlan || !isAuthenticated || autoCheckoutStartedRef.current || checkoutPlan) {
      return;
    }

    autoCheckoutStartedRef.current = true;
    trackIeltsFunnelEvent('checkout_started', { plan: requestedPlan, user_type: userType });
    void handleCheckout(requestedPlan);
  }, [autostartCheckout, requestedPlan, isAuthenticated, checkoutPlan, userType, playBilling, iosNoPurchase]);

  const chosen = plans.find((plan) => plan.id === selectedPlan) ?? plans[1];
  const storePrice = (plan: PlanCard) => storePrices.find((p) => p.plan === plan.id)?.priceString ?? null;
  const shownPrice = (plan: PlanCard) => (playBilling ? storePrice(plan) ?? formatPrice(plan.price) : formatPrice(plan.price));
  const busy = Boolean(checkoutPlan) || googleLoading;
  const canBuy = !showActiveAccessState && !iosNoPurchase;
  const payLabel = checkoutPlan
    ? (playBilling ? t('Opening Google Play…') : t('Opening secure checkout…'))
    : googleLoading
      ? t('Connecting to Google…')
      : !isAuthenticated
        ? t('Sign in with Google to continue')
        : `${playBilling ? t('Subscribe with Google Play') : t('Pay by card')} · ${isolate(shownPrice(chosen))}`;

  const benefits = (
    <section className="ipr-pass" aria-labelledby="ipr-what">
      <p className="ipr-pass-kicker">IELTS Prime</p>
      <h2 id="ipr-what">{showActiveAccessState ? t('What Prime gives you') : t('What you get with Prime')}</h2>
      <ul className="ipr-benefits">
        {BENEFITS.map((b) => (
          <li key={b.title}>
            <span className="ipr-benefit-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{BENEFIT_ICONS[b.icon]}</svg>
            </span>
            <span className="ipr-benefit-text"><b>{t(b.title)}</b><span>{t(b.text)}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <IeltsStudentShell
      focus={{ label: t('Back to the course'), to: '/ielts/course' }}
      eyebrow="Brains Heist IELTS"
      title={schoolSeat ? t('You have the full course') : showActiveAccessState || iosNoPurchase ? 'IELTS Prime' : t('Unlock the whole IELTS course.')}
      lead={!ready || showActiveAccessState ? undefined : playBilling
        ? t('No application form. No waiting. Pay securely with Google Play, and your access activates straight away. Cancel any time in Google Play.')
        : iosNoPurchase
          ? t('IELTS Prime cannot be bought in the iPhone app yet. If your school gives you IELTS, you already have full access.')
          : t('Pay by card or by local transfer. Your access opens as soon as the payment goes through.')}
    >
      <div className={'ipr-page' + (ready && canBuy ? ' has-dock' : '') + (transferOpen ? ' is-transfer' : '')}>
        {!ready ? (
          <div className="ipr-cols" aria-busy="true" aria-label={t('Loading your plan')}>
            <div className="ipr-skeleton ipr-skeleton--tall" />
            <div className="ipr-side"><div className="ipr-skeleton" /><div className="ipr-skeleton" /><div className="ipr-skeleton" /></div>
          </div>
        ) : schoolSeat ? (
          <div className="ipr-cols ipr-cols--single">
            <section className="ipr-active" aria-labelledby="ipr-active-title">
              <span className="ipr-seal" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
              <p className="ipr-chip">{t('From your school')}</p>
              <h2 id="ipr-active-title">{t('Your school gives you full IELTS access.')}</h2>
              <p>{t('You do not need Prime. There is nothing to pay.')}</p>
              <div className="ipr-row">
                <button type="button" className="ic-btn ic-btn--primary" onClick={() => navigate('/ielts/course')}>{t('Continue the course')}</button>
              </div>
            </section>
          </div>
        ) : showActiveAccessState ? (
          <div className="ipr-cols ipr-cols--single">
            <section className={'ipr-active' + (activeAccessIsConfirmed ? '' : ' is-waiting')} aria-labelledby="ipr-active-title" aria-live="polite">
              <span className="ipr-seal" aria-hidden="true">
                {activeAccessIsConfirmed
                  ? <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  : <span className="ipr-spinner" />}
              </span>
              <p className="ipr-chip">{activeAccessIsConfirmed ? t('IELTS Prime Active') : t('Payment received')}</p>
              <h2 id="ipr-active-title">{activeAccessIsConfirmed ? t('You’re in. IELTS Prime is active.') : t('Activating your Prime access…')}</h2>
              <p>
                {activeAccessIsConfirmed
                  ? t('The whole course is open: every unit, every vocabulary lesson, instant feedback and the full mock test.')
                  : t('This usually takes a few seconds. This page checks by itself; if Prime does not appear, refresh once or contact support.')}
              </p>
              <div className="ipr-row">
                <button type="button" className="ic-btn ic-btn--primary" onClick={() => navigate('/ielts/course')}>{t('Continue the course')}</button>
                <button type="button" className="ic-btn ipr-btn-quiet" onClick={() => navigate('/ielts/account')}>{t('My account')}</button>
              </div>
              {!playBilling && !iosNoPurchase && isPrimeUser && manageUrl && (
                <a className="ipr-link" href={manageUrl} target="_blank" rel="noreferrer">{t('Manage or cancel your subscription')}</a>
              )}
              {playBilling && isPrimeUser && subscriptionProvider === 'google_play' && (
                <button type="button" className="ipr-link" onClick={() => void openPlaySubscriptions()}>{t('Manage your subscription in Google Play')}</button>
              )}
              {error && <p className="ipr-error" role="alert">{known(error)}</p>}
            </section>
            {benefits}
          </div>
        ) : (
          <div className={'ipr-cols' + (iosNoPurchase ? ' ipr-cols--single' : '')}>
            {benefits}

            {!iosNoPurchase && (
              <div className="ipr-side">
                <fieldset className="ipr-plans">
                  <legend>{t('Choose your plan')}</legend>
                  {plans.map((plan) => (
                    <label key={plan.id} className={'ipr-plan' + (selectedPlan === plan.id ? ' is-on' : '')}>
                      <input type="radio" name="ipr-plan" value={plan.id} checked={selectedPlan === plan.id} onChange={() => setSelectedPlan(plan.id)} disabled={busy} />
                      <span className="ipr-radio" aria-hidden="true" />
                      <span className="ipr-plan-main">
                        <span className="ipr-plan-name">{t(plan.name)}{plan.badge && <em>{t(plan.badge)}</em>}</span>
                        <span className="ipr-plan-note">{t(plan.note)}</span>
                      </span>
                      <span className="ipr-plan-price">
                        <b dir="ltr">{shownPrice(plan)}</b>
                        <span>{t(plan.period)}</span>
                        {!playBilling && plan.months > 1 && <span className="ipr-plan-month">{t('{price} a month', { price: perMonth(plan) })}</span>}
                      </span>
                    </label>
                  ))}
                </fieldset>

                <div className="ipr-dock">
                  {statusMessage && <p className="ipr-status" role="status">{known(statusMessage)}</p>}
                  {error && <p className="ipr-error" role="alert">{known(error)}</p>}
                  <button type="button" className="ic-btn ic-btn--primary ic-btn--block ipr-pay" onClick={() => handleCheckout(chosen.id)} disabled={busy} aria-busy={busy}>
                    {payLabel}
                  </button>
                  <p className="ipr-terms">
                    {!isAuthenticated
                      ? t('Sign in with Google to buy Prime — no school required.')
                      : playBilling
                        ? t('{plan}: charged {period} until you cancel in Google Play.', { plan: t(chosen.name), period: t(chosen.period) })
                        : t('{plan}: {price} {period} until you cancel. Cancel any time from My account.', { plan: t(chosen.name), price: formatPrice(chosen.price), period: t(chosen.period) })}
                  </p>
                </div>

                {/* Local transfer (MBank, O!Dengi, Elsom) on the web only: store apps must use their own billing. */}
                {isAuthenticated && !isPrimeUser && !playBilling && (
                  <IeltsLocalPayment onOpenChange={setTransferOpen} onSubmitted={() => trackIeltsFunnelEvent('checkout_started', { user_type: userType, checkout_surface: 'local_transfer' })} />
                )}

                {playBilling && isAuthenticated && (
                  <button type="button" className="ipr-link" onClick={handleRestore} disabled={restoring}>
                    {restoring ? t('Checking Google Play…') : t('Restore purchase')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </IeltsStudentShell>
  );
};

export default withIeltsLocale(IeltsPrime);
