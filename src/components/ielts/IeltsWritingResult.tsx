import { IeltsWritingRevision } from './IeltsWritingRevision';
import React from 'react';
import { WritingStartingBandCard } from './WritingStartingBand';
import { IELTS_WRITING_CRITERIA, type WritingScreenerResult } from '../../../services/ieltsWritingScreener';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
const labels = { observed: 'Demonstrated in this essay', developing: 'Develop in practice', insufficient_evidence: 'More evidence needed' } as const;
const TeacherNote: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4">
  <p className="flex items-center gap-2 text-sm font-bold" style={{ color: '#9f1239' }}>{label}</p>
  <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-800" {...ENGLISH_CONTENT}>{children}</p>
</div>;
export const IeltsWritingResult: React.FC<{ result: WritingScreenerResult; onRefresh?: () => void }> = ({ result, onRefresh }) => { const { t } = useIeltsLocale(); return <section aria-labelledby="writing-result-heading" className="mx-auto my-8 max-w-4xl space-y-5 p-4 text-slate-900 sm:p-6">
  <div className="rounded-2xl border border-blue-200 bg-white p-6 sm:p-8">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h14v16H5zM8 9l2 2 5-5M8 15h8" /></svg></div>
    <p className="text-xs font-bold uppercase tracking-widest text-blue-800">{t('Writing starting point')}</p>
    <h2 id="writing-result-heading" className="mt-3 text-2xl font-bold text-slate-950">{t(result.review_status === 'pending' ? 'Your essay is saved.' : 'Your teacher’s feedback is ready.')}</h2>
    <p className="mt-3 leading-7 text-slate-700">{t(result.review_status === 'pending' ? 'Awaiting teacher review. Your original essay is locked and available below. Check back here for feedback.' : 'Use these observations to choose your next practice step. They refer to this essay only.')}</p>
    <p className="mt-4 text-sm text-slate-600">{t('Words: {n}', { n: result.word_count })} · {t('One Task 2 essay')} · {t('Confidence: low')}</p>
    {result.response_state === 'answered' && <WritingStartingBandCard point={result.starting_point} pending={result.review_status === 'pending'} />}
    <p className="mt-2 text-sm leading-6 text-slate-600">{t('This starting point comes from one Task 2 essay. It is not a full Writing or overall IELTS band.')}</p>
    {result.response_state !== 'answered' && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{t('No usable essay was received. Missing evidence is not a judgement of your ability. Ask your teacher about a fresh assessment.')}</p>}
    {result.evidence_kind === 'same_prompt_practice' && <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">{t('Same-prompt practice. This repeat does not measure improvement.')}</p>}
    {result.incident_count > 0 && <p className="mt-4 text-sm text-amber-900">{t('An interruption was recorded. Your teacher should consider the assessment conditions when reviewing your essay.')}</p>}
    {result.delivery_comment && <TeacherNote label={t('Teacher’s note on assessment conditions')}>{result.delivery_comment}</TeacherNote>}
    <div className="mt-5 flex flex-wrap gap-4"><a href="/ielts" className="min-h-11 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">{t('Back to IELTS')}</a>{onRefresh && <button type="button" onClick={onRefresh} className="min-h-11 font-semibold text-blue-800 underline">{t('Check for feedback')}</button>}</div>
  </div>
  <div className="grid gap-4 sm:grid-cols-2">{IELTS_WRITING_CRITERIA.map(({ key, label, focus }) => {
    const observation = result.criterion_observations[key];
    return <article key={key} className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-lg font-bold" {...ENGLISH_CONTENT}>{label}</h3>
      <p className="mt-2 text-sm font-semibold text-blue-800">{t(observation ? labels[observation.status] : 'Awaiting review')}</p>
      {observation ? <TeacherNote label={t('Teacher feedback')}>{observation.comment}</TeacherNote> : <p className="mt-3 text-sm leading-7 text-slate-700" {...ENGLISH_CONTENT}>{focus}</p>}
      {observation && observation.evidence.length > 0 && <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-600">{t('From your essay')}</p>}
      {observation?.evidence.map((span, index) => <blockquote key={`${span.start_char}-${index}`} className="mt-2 whitespace-pre-wrap border-l-2 border-blue-300 pl-3 text-sm leading-6 text-slate-700" {...ENGLISH_CONTENT}>“{span.quote}”</blockquote>)}
    </article>;
  })}</div>
  {result.next_step && <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6"><h3 className="text-lg font-bold">{t('Your next practice step')}</h3><TeacherNote label={t('Teacher’s recommended practice')}>{result.next_step}</TeacherNote></div>}
  {result.review_status === 'teacher_reviewed' && !result.can_review && <IeltsWritingRevision key={result.attempt_id} result={result} />}
  <details className="rounded-2xl border border-slate-200 bg-white p-5"><summary className="min-h-11 cursor-pointer font-semibold">{t('View your original task and submitted essay')}</summary><p className="mt-4 whitespace-pre-line leading-7 text-slate-700" {...ENGLISH_CONTENT}>{result.prompt}</p><div className="mt-5 whitespace-pre-wrap border-t border-slate-200 pt-5 text-base leading-8" {...(result.response_text ? ENGLISH_CONTENT : {})}>{result.response_text || t('No essay text was received.')}</div></details>
</section>; };
