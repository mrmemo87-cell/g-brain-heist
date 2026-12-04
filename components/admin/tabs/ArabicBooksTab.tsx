import React from 'react';
import type { ToastMessage } from '../../../types';
import * as ArabicBooks from '../../../services/arabicBooksService';
import { displayDateLocale, DISPLAY_DATE_TIME } from '../../../src/utils/displayDate';

interface ArabicBooksTabProps {
  addToast: (message: string, type: ToastMessage['type']) => void;
}

type Filter = 'pending' | 'approved' | 'rejected' | 'all';

const ArabicBooksTab: React.FC<ArabicBooksTabProps> = ({ addToast }) => {
  const [status, setStatus] = React.useState<Filter>('pending');
  const [rows, setRows] = React.useState<ArabicBooks.ArabicBookAccessRequest[]>([]);
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await ArabicBooks.listArabicBookAccess(status));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Requests could not be loaded.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  React.useEffect(() => { void load(); }, [load]);

  const decide = async (row: ArabicBooks.ArabicBookAccessRequest, decision: 'approved' | 'rejected') => {
    setBusy(row.userId);
    try {
      await ArabicBooks.decideArabicBookAccess(row.userId, decision, notes[row.userId]?.trim() || '');
      addToast(decision === 'approved' ? `${row.name} can now open the Arabic books.` : `${row.name}'s request was rejected.`, 'success');
      setNotes((current) => ({ ...current, [row.userId]: '' }));
      await load();
    } catch (decideError) {
      addToast(decideError instanceof Error ? decideError.message : 'The request could not be updated.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const badge = (s: string) => s === 'pending' ? 'bg-amber-400/15 text-amber-200' : s === 'approved' ? 'bg-emerald-400/15 text-emerald-200' : 'bg-red-400/15 text-red-200';

  return <div className="space-y-6">
    <section className="card-glass border border-cyan-400/30 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Content library</p>
          <h2 className="mt-1 text-2xl font-bold text-white">Arabic for Kids books</h2>
          <p className="mt-2 max-w-3xl text-sm text-gray-400">Accounts ask for access on <a href="/arabic-books" target="_blank" rel="noreferrer" className="text-cyan-300 underline">/arabic-books</a>. Approving lets that account open and download all ten PDFs (levels 1 and 2). Rejecting or moving back keeps the files locked.</p>
        </div>
        <label className="text-sm font-semibold text-gray-300">Status<select value={status} onChange={(event) => setStatus(event.target.value as Filter)} className="ml-2 rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-white"><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All</option></select></label>
      </div>
    </section>

    {error ? <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-100"><strong>Requests unavailable</strong><p className="mt-1">{error}</p><button type="button" onClick={() => void load()} className="mt-3 rounded-lg border border-red-300/40 px-3 py-2 font-semibold">Try again</button></div> : null}
    {loading ? <div className="card-glass p-8 text-center text-gray-300">Loading requests…</div> : null}
    {!loading && !error && rows.length === 0 ? <div className="card-glass p-8 text-center"><h3 className="text-lg font-bold text-white">No {status === 'all' ? '' : `${status} `}requests</h3><p className="mt-2 text-sm text-gray-400">New requests from /arabic-books appear here.</p></div> : null}

    <div className="grid gap-4">
      {rows.map((row) => <article key={row.userId} className="card-glass border border-white/10 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><h3 className="truncate text-lg font-bold text-white">{row.name}</h3><p className="text-xs text-gray-400">{row.email || 'No email'} · requested <time dateTime={row.requestedAt}>{new Date(row.requestedAt).toLocaleString(displayDateLocale(), DISPLAY_DATE_TIME)}</time></p></div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge(row.status)}`}>{row.status}</span>
        </div>
        {row.note ? <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-4" dir="auto"><span className="text-xs font-bold uppercase tracking-wider text-gray-500">Their message</span><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-200">{row.note}</p></div> : null}
        {row.reviewNote ? <p className="mt-3 rounded-lg bg-white/5 p-3 text-sm text-gray-300" dir="auto"><strong>Review note:</strong> {row.reviewNote}</p> : null}
        <div className="mt-4 grid gap-3">
          {row.status !== 'approved' ? <label className="text-sm font-semibold text-gray-300">Note to the user (optional, shown if rejected)<textarea rows={2} maxLength={1000} value={notes[row.userId] || ''} onChange={(event) => setNotes((current) => ({ ...current, [row.userId]: event.target.value }))} className="mt-2 w-full rounded-xl border border-white/10 bg-black/40 p-3 text-white" dir="auto" /></label> : null}
          <div className="flex flex-wrap justify-end gap-2">
            {row.status !== 'rejected' ? <button type="button" disabled={busy === row.userId} onClick={() => void decide(row, 'rejected')} className="rounded-lg border border-red-300/30 bg-red-500/10 px-4 py-2 font-semibold text-red-100 disabled:opacity-50">{row.status === 'approved' ? 'Remove access' : 'Reject'}</button> : null}
            {row.status !== 'approved' ? <button type="button" disabled={busy === row.userId} onClick={() => void decide(row, 'approved')} className="rounded-lg bg-cyan-300 px-4 py-2 font-bold text-slate-950 disabled:opacity-50">{busy === row.userId ? 'Updating…' : 'Approve'}</button> : null}
          </div>
        </div>
      </article>)}
    </div>
  </div>;
};

export default ArabicBooksTab;
