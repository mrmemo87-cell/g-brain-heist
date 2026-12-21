import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { emailOutsideLearner, endFreePrime, giveFreePrime, listOutsideLearners, type OutsideLearner } from '../../../services/outsideLearnersService';
import { assignMockMix, cancelMockAssignment } from '../../../services/ieltsSpeakingMockService';
import { outsideLearnerEmail, type GiftKind, type GiftLang } from '../../../supabase/functions/_shared/outsideLearnerEmail';

// Learners who signed up without a school: how far each one got, and two things the owner can give them:
// free IELTS Prime until a chosen day, and a Speaking practice mock that the owner then reviews.

const day = (iso: string | null) => (iso
  ? new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Bishkek', day: 'numeric', month: 'short', year: 'numeric' })
  : 'Never');
const addMonths = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n); return d; };
const LENGTHS = [
  { id: '14d', label: '2 weeks', end: () => new Date(Date.now() + 14 * 86_400_000) },
  { id: '1m', label: '1 month', end: () => addMonths(1) },
  { id: '3m', label: '3 months', end: () => addMonths(3) },
  { id: '6m', label: '6 months', end: () => addMonths(6) },
  { id: '12m', label: '1 year', end: () => addMonths(12) },
];

export const learnerStage = (l: OutsideLearner): string => {
  if (l.units_done > 0) return l.units_done === 1 ? 'Finished 1 course unit' : `Finished ${l.units_done} course units`;
  if (l.checks_finished > 0) return l.checks_finished === 1 ? 'Finished 1 starting check' : `Finished ${l.checks_finished} starting checks`;
  if (l.checks_started > 0) return 'Started a starting check, not finished';
  return 'Signed up, nothing started';
};
const MOCK_TEXT = { ready: 'Given, not started', in_progress: 'Started', to_review: 'Waiting for your review', reviewed: 'Feedback shared' } as const;

const btn = 'min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed';
const main = `${btn} bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-white`;
const quiet = `${btn} border border-slate-600 text-slate-200 hover:bg-slate-700/50`;

// The same words the email sender uses, so the owner reads exactly what goes out.
const EmailPreview: React.FC<{ kind: GiftKind; lang: GiftLang; name: string; endsAt: string | null }> = ({ kind, lang, name, endsAt }) => {
  const e = outsideLearnerEmail(kind, { name, lang, endsAt });
  return (
    <div className="rounded-lg bg-white p-4 text-sm leading-relaxed text-slate-800 space-y-2 max-w-xl" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-email-preview>
      <p className="font-bold text-slate-900">{e.subject}</p>
      <p>{e.intro}</p>
      {e.details.filter((d) => d.value).map((d) => <p key={d.label}><span className="text-slate-600">{d.label}: </span><strong>{d.value}</strong></p>)}
      <p className="font-semibold text-indigo-700">{e.action.label}</p>
      <p className="text-slate-600">{e.note}</p>
      <p>{e.signature.map((s) => <React.Fragment key={s}>{s}<br /></React.Fragment>)}</p>
    </div>
  );
};

const OutsideLearnersTab: React.FC = () => {
  const [learners, setLearners] = useState<OutsideLearner[] | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<{ id: string; kind: GiftKind } | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [lang, setLang] = useState<GiftLang>('en');
  const [emailName, setEmailName] = useState('');
  const [length, setLength] = useState('3m');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ id: string | null; text: string; error?: boolean } | null>(null);

  const load = useCallback(async () => {
    try { setLearners(await listOutsideLearners()); }
    catch (e) { setNote({ id: null, text: (e as Error).message, error: true }); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (learners ?? []).filter((l) => !q || [l.name, l.username, l.email].some((v) => v?.toLowerCase().includes(q)));
    // Anything waiting for the owner comes first; the rest stay newest first.
    return [...list.filter((l) => l.mock?.state === 'to_review'), ...list.filter((l) => l.mock?.state !== 'to_review')];
  }, [learners, search]);

  const run = async (id: string, work: () => Promise<string>) => {
    setBusy(true);
    setNote(null);
    try {
      const text = await work();
      await load();
      setOpen(null);
      setNote({ id, text });
    } catch (e) {
      setNote({ id, text: (e as Error).message, error: true });
    } finally { setBusy(false); }
  };

  const toggle = (l: OutsideLearner, kind: GiftKind) => {
    setNote(null);
    if (open?.id === l.id && open.kind === kind) { setOpen(null); return; }
    // A username is not a name to greet someone with, so it is left for the owner to fill in.
    setEmailName(l.name !== l.username ? l.name : '');
    setSendEmail(true);
    setOpen({ id: l.id, kind });
  };
  // The gift is already saved here, so an email problem is reported beside it, never instead of it.
  const tell = async (l: OutsideLearner, kind: GiftKind): Promise<string> => {
    if (!sendEmail) return ' No email was sent.';
    try {
      const r = await emailOutsideLearner(l.id, kind, lang, emailName.trim());
      if (r.email === 'queued') return ' The email is on its way.';
      return r.email === 'already_sent' ? ' They were already emailed about this.' : ' No email was sent, because they have not confirmed their address.';
    } catch { return ' The email could not be sent, so please tell them yourself.'; }
  };
  const endDate = (): Date | null => {
    if (length !== 'date') return LENGTHS.find((x) => x.id === length)?.end() ?? null;
    return custom ? new Date(`${custom}T23:59:59+06:00`) : null;
  };
  const givePrime = (l: OutsideLearner) => {
    const end = endDate();
    if (!end) return;
    void run(l.id, async () => { const r = await giveFreePrime(l.id, end.toISOString()); return `${l.name} has free Prime until ${day(r.ends_at)}.${await tell(l, 'prime')}`; });
  };
  const giveMock = (l: OutsideLearner) => run(l.id, async () => {
    const r = await assignMockMix([l.id]);
    if (r.assigned) return `${l.name} has a new Speaking mock on their Home page.${await tell(l, 'mock')}`;
    return r.skipped[0]?.reason === 'no_new_mock' ? `${l.name} has already had every Speaking mock.` : `${l.name} already has a Speaking mock open.`;
  });

  return (
    <div className="space-y-6">
      <div className="card-glass p-6 border-2 border-cyan-400/40 space-y-4">
        <div>
          <h3 className="text-2xl font-heading font-bold text-cyan-300">Outside learners</h3>
          <p className="text-sm text-slate-300">People who signed up without a school. Give free Prime or a Speaking mock. You can send a short, polite email with it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find by name or email" aria-label="Find a learner"
            className="min-h-[44px] flex-1 min-w-[200px] bg-slate-900/70 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm" />
          <button type="button" className={quiet} onClick={() => void load()} disabled={busy}>Refresh</button>
        </div>
      </div>

      {note?.id === null && <p role="alert" className="card-glass p-4 border border-red-400/50 text-red-200 text-sm">{note.text}</p>}
      {learners === null && !note && <p className="text-slate-300" role="status">Loading learners…</p>}
      {learners && shown.length === 0 && <p className="text-slate-300">{search ? 'No one matches that search.' : 'No one has signed up without a school yet.'}</p>}

      <ul className="space-y-3 list-none p-0">
        {shown.map((l) => {
          const mockOpen = l.mock && (l.mock.state === 'ready' || l.mock.state === 'in_progress');
          const paid = l.prime_active && !l.gift_ends_at;
          return (
            <li key={l.id} className="card-glass p-5 border border-slate-600/50 space-y-3" data-learner={l.username ?? l.id}>
              <div className="flex flex-wrap justify-between gap-x-6 gap-y-1">
                <div className="min-w-0">
                  <h4 className="font-bold text-white break-words">{l.name}</h4>
                  {l.email && <a className="text-sm text-cyan-300 hover:underline break-all" href={`mailto:${l.email}`}>{l.email}</a>}
                </div>
                <p className="text-sm text-slate-300">Joined {day(l.signed_up)} · Last sign-in {day(l.last_sign_in)}</p>
              </div>
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                <div><dt className="text-slate-400">Progress</dt><dd className="text-slate-100">{learnerStage(l)}</dd></div>
                <div><dt className="text-slate-400">Prime</dt><dd className="text-slate-100">{l.gift_ends_at ? `Free until ${day(l.gift_ends_at)}` : paid ? 'Paid' : 'No'}</dd></div>
                <div><dt className="text-slate-400">Speaking mock</dt><dd className="text-slate-100">{l.mock ? MOCK_TEXT[l.mock.state] : 'None yet'}</dd></div>
              </dl>
              <div className="flex flex-wrap gap-2">
                {l.mock?.state === 'to_review' && l.mock.session_id && <a className={`${main} inline-flex items-center`} href={`/ielts/speaking-pilot/${l.mock.session_id}`}>Review Speaking mock</a>}
                {!paid && <button type="button" className={main} disabled={busy} aria-expanded={open?.id === l.id && open.kind === 'prime'} onClick={() => toggle(l, 'prime')}>{l.gift_ends_at ? 'Change free Prime' : 'Give free Prime'}</button>}
                {!mockOpen && <button type="button" className={main} disabled={busy} aria-expanded={open?.id === l.id && open.kind === 'mock'} onClick={() => toggle(l, 'mock')}>{l.mocks_had ? 'Give another Speaking mock' : 'Give Speaking mock'}</button>}
                {l.mock?.state === 'ready' && <button type="button" className={quiet} disabled={busy} onClick={() => void run(l.id, async () => { await cancelMockAssignment(l.mock!.assignment_id); return `The Speaking mock was taken back from ${l.name}.`; })}>Take back mock</button>}
              </div>
              {open?.id === l.id && (
                <div className="rounded-lg border border-slate-600 p-4 space-y-4">
                  {open.kind === 'prime' && <div className="flex flex-wrap items-end gap-3">
                    <label className="text-sm text-slate-200">How long, from today
                      <select value={length} onChange={(e) => setLength(e.target.value)} className="mt-1 block min-h-[44px] bg-slate-900/70 border border-slate-600 text-white rounded-lg px-3 py-2">
                        {LENGTHS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                        <option value="date">Choose the last day</option>
                      </select>
                    </label>
                    {length === 'date' && <label className="text-sm text-slate-200">Last day
                      <input type="date" value={custom} onChange={(e) => setCustom(e.target.value)} className="mt-1 block min-h-[44px] bg-slate-900/70 border border-slate-600 text-white rounded-lg px-3 py-2" /></label>}
                    {l.gift_ends_at && <button type="button" className={quiet} disabled={busy} onClick={() => void run(l.id, async () => { await endFreePrime(l.id); return `Free Prime has ended for ${l.name}.`; })}>End free Prime now</button>}
                  </div>}
                  <p className="text-sm text-slate-300">{open.kind === 'prime' ? 'It opens the whole IELTS course and stops by itself on that day. No card, no payment.' : 'They take the mock alone, about 15 minutes. You review the recording afterwards.'}</p>
                  <label className="flex min-h-[44px] items-center gap-3 text-sm text-slate-100">
                    <input type="checkbox" className="h-5 w-5" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />Send them an email about it</label>
                  {sendEmail && <>
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="text-sm text-slate-200">Email language
                        <select value={lang} onChange={(e) => setLang(e.target.value as GiftLang)} className="mt-1 block min-h-[44px] bg-slate-900/70 border border-slate-600 text-white rounded-lg px-3 py-2">
                          <option value="en">English</option><option value="ar">العربية</option><option value="ru">Русский</option>
                        </select></label>
                      <label className="text-sm text-slate-200">Name in the greeting
                        <input value={emailName} maxLength={40} onChange={(e) => setEmailName(e.target.value)} placeholder="Leave empty for no name" className="mt-1 block min-h-[44px] bg-slate-900/70 border border-slate-600 text-white rounded-lg px-3 py-2" /></label>
                    </div>
                    <EmailPreview kind={open.kind} lang={lang} name={emailName} endsAt={endDate()?.toISOString() ?? null} />
                  </>}
                  {open.kind === 'prime'
                    ? <button type="button" className={main} disabled={busy || !endDate()} onClick={() => givePrime(l)}>{busy ? 'Saving…' : endDate() ? `Give until ${day(endDate()!.toISOString())}${sendEmail ? ' and email' : ''}` : 'Choose a day'}</button>
                    : <button type="button" className={main} disabled={busy} onClick={() => void giveMock(l)}>{busy ? 'Saving…' : sendEmail ? 'Give the mock and email' : 'Give the mock'}</button>}
                </div>
              )}
              {note?.id === l.id && <p role={note.error ? 'alert' : 'status'} className={note.error ? 'text-sm text-red-200' : 'text-sm text-emerald-200'}>{note.text}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default OutsideLearnersTab;
