import React, { useEffect, useState } from 'react';
import type { IeltsPrimePlan } from '../../../services/ieltsPrimeBillingService';
import {
  cancelLocalPayment,
  getLocalPaymentOptions,
  submitLocalPayment,
  type LocalPaymentMethod,
  type LocalPaymentOptions,
} from '../../../services/ieltsLocalPaymentService';

/** "Pay by MBank / O!Dengi / Elsom" on the Prime page: transfer, tell us, the owner confirms, Prime switches on. Russian. */

const PLAN_LABEL: Record<IeltsPrimePlan, string> = { monthly: '1 месяц', quarterly: '3 месяца', yearly: '1 год' };
const METHODS: { id: LocalPaymentMethod; label: string }[] = [
  { id: 'mbank', label: 'MBank' },
  { id: 'odengi', label: 'O!Деньги' },
  { id: 'elsom', label: 'Элсом' },
  { id: 'optima', label: 'Optima' },
  { id: 'other', label: 'Другой банк' },
];
const fmt = (n: number) => `${new Intl.NumberFormat('ru-RU').format(n)} сом`;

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
      <section className="ipl-box" aria-live="polite">
        <div className="ipl-head"><div>
          <h2>Проверяем ваш перевод</h2>
          <p>
            {PLAN_LABEL[latest.plan]} · <b>{fmt(latest.amount_som)}</b>. Как только деньги поступят, мы включим IELTS Prime
            и пришлём письмо. Обычно это занимает несколько часов, днём — быстрее.
          </p>
        </div></div>
        <button type="button" className="ipl-quiet" onClick={() => void cancelLocalPayment(latest.id).then(load)}>
          Отменить заявку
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
    if (!result.ok) { setError(result.error); return; }
    await load();
    onSubmitted?.();
  };

  return (
    <section className="ipl-box">
      <div className="ipl-head">
        <div>
          <h2>Оплата переводом</h2>
          <p>{options.bank_label}, O!Деньги, Элсом · без карты Visa · от {fmt(options.prices.monthly)} в месяц</p>
        </div>
        {!open && (
          <button type="button" className="ic-btn ipl-open" onClick={() => setOpen(true)}>
            Оплатить переводом
          </button>
        )}
      </div>

      {latest?.status === 'rejected' && (
        <p role="alert" className="ipl-alert">
          Мы не нашли ваш прошлый перевод{latest.review_note ? `: ${latest.review_note}` : '.'} Проверьте данные и отправьте ещё раз.
        </p>
      )}

      {open && (
        <form onSubmit={submit} className="ipl-form">
          <div>
            <b>1. Выберите тариф</b>
            <div className="ipl-chips" role="radiogroup" aria-label="Тариф">
              {(['monthly', 'quarterly', 'yearly'] as IeltsPrimePlan[]).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={plan === p} onClick={() => setPlan(p)} className="ipl-chip">
                  <span>{PLAN_LABEL[p]}</span>
                  <strong>{fmt(options.prices[p])}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="ipl-transfer">
            <b>2. Переведите {fmt(amount)}</b>
            <div>
              по номеру телефона{' '}
              <button type="button" className="ipl-copy" onClick={() => copy('phone', options.recipient_phone || '')} aria-label="Скопировать номер">
                {options.recipient_phone} {copied === 'phone' ? '✓' : '⧉'}
              </button>
              {options.recipient_name ? <> · получатель <b>{options.recipient_name}</b></> : null}
            </div>
            <div>
              сумма{' '}
              <button type="button" className="ipl-copy" onClick={() => copy('amount', String(amount))} aria-label="Скопировать сумму">
                {amount} {copied === 'amount' ? '✓' : '⧉'}
              </button>
            </div>
            {options.instructions && <div className="ipl-small">{options.instructions}</div>}
          </div>

          <div className="ipl-fields">
            <b>3. Сообщите нам о переводе</b>
            <label>
              <span>Имя отправителя, как в банке *</span>
              <input value={payerName} onChange={(e) => setPayerName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" placeholder="Имя и фамилия" />
            </label>
            <label>
              <span>Способ оплаты</span>
              <select value={method} onChange={(e) => setMethod(e.target.value as LocalPaymentMethod)}>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            <label>
              <span>Телефон отправителя (необязательно)</span>
              <input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} maxLength={40} inputMode="tel" autoComplete="tel" placeholder="+996 …" />
            </label>
            <label>
              <span>Номер или время перевода (необязательно)</span>
              <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder="например, 14:32 или № чека" />
            </label>
          </div>

          {error && <p role="alert" className="ipl-alert">{error}</p>}

          <button type="submit" disabled={busy} className="ic-btn ic-btn--primary ic-btn--block">
            {busy ? 'Отправляем…' : `Я перевёл(а) ${fmt(amount)}`}
          </button>
          <p className="ipl-small">
            Мы проверим поступление и включим Prime на {PLAN_LABEL[plan]}. Подписка не продлевается автоматически.
          </p>
        </form>
      )}
    </section>
  );
};

export default IeltsLocalPayment;
