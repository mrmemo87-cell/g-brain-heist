import React, { useEffect, useState } from 'react';
import type { IeltsPrimePlan } from '../../../services/ieltsPrimeBillingService';
import {
  cancelLocalPayment,
  getLocalPaymentOptions,
  submitLocalPayment,
  type LocalPaymentMethod,
  type LocalPaymentOptions,
} from '../../../services/ieltsLocalPaymentService';

import { ieltsNumberLocale, ieltsTranslate, useIeltsLocale, type IeltsParams } from '../../i18n/ielts/IeltsLocale';
import { ieltsMessages, type IeltsMessageKey } from '../../i18n/ielts/messages';
import type { Language } from '../../i18n/language';

/**
 * "Pay by MBank / O!Dengi / Elsom" on the Prime page: transfer, tell us, the owner confirms, Prime switches on.
 * The people who pay this way read Russian, so the block is Russian on the English and the Russian page, as it has
 * been since launch; on the Arabic page it is Arabic.
 */
export const localPaymentLanguage = (pageLanguage: Language): Language => (pageLanguage === 'ar' ? 'ar' : 'ru');

const PLAN_LABEL: Record<IeltsPrimePlan, IeltsMessageKey> = { monthly: '1 month', quarterly: '3 months', yearly: '1 year' };
const METHODS: { id: LocalPaymentMethod; label: IeltsMessageKey | null; name: string }[] = [
  { id: 'mbank', label: null, name: 'MBank' },
  { id: 'odengi', label: 'O!Dengi', name: 'O!Dengi' },
  { id: 'elsom', label: 'Elsom', name: 'Elsom' },
  { id: 'optima', label: null, name: 'Optima' },
  { id: 'other', label: 'Another bank', name: 'Another bank' },
];

/** The service reports problems in Russian; this finds the same sentence in the page language. */
const messageKeyFromRussian = (russian: string): IeltsMessageKey | null =>
  (Object.keys(ieltsMessages) as IeltsMessageKey[]).find((key) => ieltsMessages[key].ru === russian) ?? null;

const IeltsLocalPayment: React.FC<{ onSubmitted?: () => void; onOpenChange?: (open: boolean) => void }> = ({ onSubmitted, onOpenChange }) => {
  const [options, setOptions] = useState<LocalPaymentOptions | null>(null);
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<IeltsPrimePlan>('quarterly');
  const [method, setMethod] = useState<LocalPaymentMethod>('mbank');
  const [payerName, setPayerName] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const page = useIeltsLocale();
  const language = localPaymentLanguage(page.language);
  const t = (key: IeltsMessageKey, params?: IeltsParams) => ieltsTranslate(language, key, params);
  const fmt = (n: number) => t('{n} som', { n: new Intl.NumberFormat(ieltsNumberLocale(language)).format(n) });
  const blockAttributes = { lang: language, dir: language === 'ar' ? 'rtl' as const : 'ltr' as const };

  // The page moves its fixed card button out of the way while the transfer form is open.
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  const load = () => getLocalPaymentOptions().then(setOptions);
  useEffect(() => { void load(); }, []);

  if (!options?.enabled) return null;
  const latest = options.latest;
  const amount = options.prices[plan];

  const copy = (label: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1600);
    });
  };

  if (latest?.status === 'pending') {
    return (
      <section className="ipl-box" aria-live="polite" {...blockAttributes}>
        <div className="ipl-head"><div>
          <h2>{t('We are checking your transfer')}</h2>
          <p>
            {t('{plan} · {amount}. As soon as the money arrives, we will switch on IELTS Prime and send you an email. This usually takes a few hours, faster during the day.', { plan: t(PLAN_LABEL[latest.plan]), amount: fmt(latest.amount_som) })}
          </p>
        </div></div>
        <button type="button" className="ipl-quiet" onClick={() => void cancelLocalPayment(latest.id).then(load)}>
          {t('Cancel the request')}
        </button>
      </section>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await submitLocalPayment({ plan, method, payerName, payerPhone, reference });
    setBusy(false);
    if (!result.ok) { const key = messageKeyFromRussian(result.error); setError(key ? t(key) : result.error); return; }
    await load();
    onSubmitted?.();
  };

  return (
    <section className="ipl-box" {...blockAttributes}>
      <div className="ipl-head">
        <div>
          <h2>{t('Payment by transfer')}</h2>
          <p>{t('{banks} · no Visa card needed · from {price} a month', { banks: `${options.bank_label}, ${t('O!Dengi')}, ${t('Elsom')}`, price: fmt(options.prices.monthly) })}</p>
        </div>
        {!open && (
          <button type="button" className="ic-btn ipl-open" onClick={() => setOpen(true)}>
            {t('Pay by transfer')}
          </button>
        )}
      </div>

      {latest?.status === 'rejected' && (
        <p role="alert" className="ipl-alert">
          {latest.review_note
            ? t('We could not find your last transfer: {note}. Check the details and send it again.', { note: latest.review_note.replace(/[.\s]+$/, '') })
            : t('We could not find your last transfer. Check the details and send it again.')}
        </p>
      )}

      {open && (
        <form onSubmit={submit} className="ipl-form">
          <div>
            <b>{t('1. Choose a plan')}</b>
            <div className="ipl-chips" role="radiogroup" aria-label={t('Plan')}>
              {(['monthly', 'quarterly', 'yearly'] as IeltsPrimePlan[]).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={plan === p} onClick={() => setPlan(p)} className="ipl-chip">
                  <span>{t(PLAN_LABEL[p])}</span>
                  <strong>{fmt(options.prices[p])}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="ipl-transfer">
            <b>{t('2. Transfer {amount}', { amount: fmt(amount) })}</b>
            <div>
              {t('to the phone number')}{' '}
              <button type="button" className="ipl-copy" dir="ltr" onClick={() => copy('phone', options.recipient_phone || '')} aria-label={t('Copy the number')}>
                {options.recipient_phone} {copied === 'phone' ? '✓' : '⧉'}
              </button>
              {options.recipient_name ? <> · {t('recipient')} <b>{options.recipient_name}</b></> : null}
            </div>
            <div>
              {t('amount')}{' '}
              <button type="button" className="ipl-copy" dir="ltr" onClick={() => copy('amount', String(amount))} aria-label={t('Copy the amount')}>
                {amount} {copied === 'amount' ? '✓' : '⧉'}
              </button>
            </div>
            {options.instructions && <div className="ipl-small">{options.instructions}</div>}
          </div>

          <div className="ipl-fields">
            <b>{t('3. Tell us about the transfer')}</b>
            <label>
              <span>{t('Sender’s name, as in the bank *')}</span>
              <input value={payerName} onChange={(e) => setPayerName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" placeholder={t('First and last name')} />
            </label>
            <label>
              <span>{t('Payment method')}</span>
              <select value={method} onChange={(e) => setMethod(e.target.value as LocalPaymentMethod)}>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{m.label ? t(m.label) : m.name}</option>)}
              </select>
            </label>
            <label>
              <span>{t('Sender’s phone (optional)')}</span>
              <input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} maxLength={40} dir="ltr" inputMode="tel" autoComplete="tel" placeholder="+996 …" />
            </label>
            <label>
              <span>{t('Transfer number or time (optional)')}</span>
              <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder={t('for example, 14:32 or receipt no.')} />
            </label>
          </div>

          {error && <p role="alert" className="ipl-alert">{error}</p>}

          <button type="submit" disabled={busy} className="ic-btn ic-btn--primary ic-btn--block">
            {busy ? t('Sending…') : t('I have transferred {amount}', { amount: fmt(amount) })}
          </button>
          <p className="ipl-small">
            {t('We will check that the money has arrived and switch on Prime for {plan}. The subscription does not renew automatically.', { plan: t(PLAN_LABEL[plan]) })}
          </p>
        </form>
      )}
    </section>
  );
};

export default IeltsLocalPayment;
