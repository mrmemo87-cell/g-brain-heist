import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { EffectsControl } from '../../components/ielts/AppEffectsControl';
import { supabase } from '../../../services/supabaseClient';
import { getIeltsFullAccess, getUserTier, isIeltsPrime } from '../../../services/ieltsService';
import { getIeltsPrimeSubscriptionStatus, type IeltsPrimeSubscriptionStatus } from '../../../services/ieltsPrimeBillingService';
import { deleteIeltsAccount, signOutOfIelts } from '../../../services/ieltsAccountService';
import { useIeltsAccount } from '../../lib/ieltsAudience';
import '../../styles/ielts-course.css';
import '../../styles/ielts-account.css';

const SUPPORT_EMAIL = 'support@brainsheist.com';

type Plan = { kind: 'loading' } | { kind: 'school' } | { kind: 'prime'; subscription: IeltsPrimeSubscriptionStatus | null } | { kind: 'free' };

const PLAN_NAMES: Record<string, string> = { monthly: 'Monthly', quarterly: '3 months', yearly: 'Yearly' };

const formatDay = (iso: string | null): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

function PlanCard({ plan }: { plan: Plan }) {
  const navigate = useNavigate();
  if (plan.kind === 'loading') return <section className="ia-card" aria-busy="true"><span className="ia-skeleton" style={{ width: '40%' }} /><span className="ia-skeleton" style={{ width: '75%' }} /></section>;
  if (plan.kind === 'school') {
    return (
      <section className="ia-card" aria-labelledby="ia-plan">
        <p className="ia-kicker">Your plan</p>
        <h2 id="ia-plan">IELTS from your school</h2>
        <p className="ia-text">Your school gives you the full IELTS course. There is nothing to pay.</p>
      </section>
    );
  }
  if (plan.kind === 'prime') {
    const s = plan.subscription;
    const until = formatDay(s?.current_period_end ?? null);
    const manage = s?.management_url || s?.update_payment_url || null;
    const store = s?.provider === 'google_play';
    return (
      <section className="ia-card ia-card--prime" aria-labelledby="ia-plan">
        <p className="ia-kicker">Your plan</p>
        <h2 id="ia-plan">IELTS Prime{s?.plan && PLAN_NAMES[String(s.plan)] ? ` · ${PLAN_NAMES[String(s.plan)]}` : ''}</h2>
        <p className="ia-text">
          {until
            ? (s?.cancel_at_period_end ? `Cancelled. You keep Prime until ${until}.` : `Renews on ${until}.`)
            : 'The whole course, every vocabulary lesson, feedback and the mock test are open.'}
        </p>
        {store ? (
          <p className="ia-text">To change or cancel, open Google Play, then Payments and subscriptions.</p>
        ) : manage ? (
          <a className="ic-btn ic-btn--ghost ic-btn--block" href={manage} target="_blank" rel="noreferrer">Manage or cancel subscription</a>
        ) : null}
      </section>
    );
  }
  return (
    <section className="ia-card" aria-labelledby="ia-plan">
      <p className="ia-kicker">Your plan</p>
      <h2 id="ia-plan">Free</h2>
      <p className="ia-text">Unit 1 and the first vocabulary lesson are free. Prime opens all 20 units, every vocabulary lesson, instant feedback on Writing and Speaking, and a full mock test.</p>
      <button type="button" className="ic-btn ic-btn--gold ic-btn--block" onClick={() => navigate('/ielts/apply-prime')}>See Prime plans</button>
    </section>
  );
}

function DeleteAccount({ plan, onDone }: { plan: Plan; onDone: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = word.trim().toUpperCase() === 'DELETE';

  if (plan.kind === 'school') {
    return <p className="ia-text ia-muted">Your account was set up by your school. To have it removed, ask your teacher or write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>;
  }
  if (!open) return <button type="button" className="ia-danger-link" onClick={() => setOpen(true)}>Delete my account</button>;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await deleteIeltsAccount();
      if (result.deleted) onDone('Your account and your IELTS work have been deleted.');
      else if (result.reason === 'requested') onDone('Your request is recorded. Your account will be deleted within 7 days and you have been signed out.');
      else if (result.reason === 'active_subscription') setError('You have a running Prime subscription. Cancel it first (Your plan, above) so you are not charged again, then delete the account.');
      else setError(`This account belongs to a school. Ask your teacher, or write to ${SUPPORT_EMAIL}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your account could not be deleted. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ia-delete" role="group" aria-labelledby="ia-delete-title">
      <h3 id="ia-delete-title">Delete my account</h3>
      <p className="ia-text">This deletes your sign-in, your course progress, your answers, your recordings and your feedback. <b>It cannot be undone.</b></p>
      <label htmlFor="ia-delete-word">Type DELETE to confirm</label>
      <input id="ia-delete-word" value={word} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setWord(e.target.value)} />
      {error && <p className="ia-error" role="alert">{error}</p>}
      <div className="ia-row">
        <button type="button" className="ic-btn ic-btn--ghost" onClick={() => { setOpen(false); setWord(''); setError(null); }} disabled={busy}>Keep my account</button>
        <button type="button" className="ic-btn ia-danger" onClick={() => void run()} disabled={!ready || busy}>{busy ? 'Deleting…' : 'Delete for ever'}</button>
      </div>
    </div>
  );
}

/** One place for the plan, the device settings, help, sign-out and account deletion (IELTS Visual & UX Bible §15). */
export default function IeltsAccount() {
  const navigate = useNavigate();
  const account = useIeltsAccount();
  const [email, setEmail] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan>({ kind: 'loading' });
  const [signingOut, setSigningOut] = useState(false);
  const [gone, setGone] = useState<string | null>(null);

  useEffect(() => { document.title = 'Account | Brains Heist IELTS'; }, []);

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

  if (gone) {
    return (
      <div className="ia-gone" role="status">
        <h1>Done</h1>
        <p>{gone}</p>
        <a className="ic-btn ic-btn--primary" href="/ielts-prep">Back to the start page</a>
      </div>
    );
  }

  return (
    <IeltsStudentShell focus={{ label: 'Back', to: '/ielts' }} eyebrow="Brains Heist IELTS" title="Account" lead={email ? <>Signed in as <b className="notranslate">{email}</b></> : undefined}>
      <div className="ia-stack">
        <PlanCard plan={plan} />

        <section className="ia-card">
          <EffectsControl />
        </section>

        <section className="ia-card" aria-labelledby="ia-help">
          <p className="ia-kicker">Help</p>
          <h2 id="ia-help">Something not working?</h2>
          <p className="ia-text">Write to us and say what you were doing. We answer within one working day.</p>
          <a className="ic-btn ic-btn--ghost ic-btn--block" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Brains Heist IELTS')}`}>{SUPPORT_EMAIL}</a>
          <p className="ia-links"><a href="/privacy.html">Privacy</a><a href="/refund.html">Refunds</a></p>
        </section>

        <section className="ia-card" aria-labelledby="ia-session">
          <p className="ia-kicker">This device</p>
          <h2 id="ia-session">Sign out</h2>
          <p className="ia-text">Your progress stays in your account. Unfinished answers saved on this device are removed.</p>
          <button
            type="button"
            className="ic-btn ic-btn--primary ic-btn--block"
            disabled={signingOut}
            onClick={() => { setSigningOut(true); void signOutOfIelts().finally(() => { navigate('/ielts/start', { replace: true }); }); }}
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </section>

        <section className="ia-card ia-card--quiet">
          <DeleteAccount plan={plan} onDone={setGone} />
        </section>
      </div>
    </IeltsStudentShell>
  );
}
