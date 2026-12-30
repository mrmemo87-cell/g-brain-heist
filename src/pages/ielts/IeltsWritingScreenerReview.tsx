import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchWritingScreenerReviewQueue, fetchWritingScreenerResult, setWritingStartingPoint, submitWritingScreenerReview, type WritingScreenerQueueEntry } from '../../../services/ieltsWritingScreenerService';
import { IELTS_WRITING_CRITERIA, type WritingScreenerResult, type WritingEvidenceSpan, type WritingObservations, type WritingCriterion } from '../../../services/ieltsWritingScreener';
import { IeltsWritingResult } from '../../components/ielts/IeltsWritingResult';
import { IeltsWritingReviewWorkspace } from '../../components/ielts/IeltsWritingReviewWorkspace';
import { getWritingReviewReadiness } from '../../../services/ieltsWritingReviewUx';
import { generateWritingAiReview, mergeWritingAiDraft, type WritingAiDraft } from '../../../services/ieltsWritingAiReview';
import '../../styles/ielts-writing-review.css';
import '../../styles/ielts-feedback.css';
import '../../styles/ielts-speaking-transcript.css';
import { DISPLAY_DATE, displayDateLocale } from '../../utils/displayDate';
import IeltsTeacherPageBar from '../../components/ielts/teacher/IeltsTeacherPageBar';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { ieltsDateLocale } from '../../i18n/ielts/translate';
const emptyObservations = (): WritingObservations => Object.fromEntries(IELTS_WRITING_CRITERIA.map(({ key }) => [key, { status: 'insufficient_evidence', comment: '', evidence: [] }])) as WritingObservations;
const IeltsWritingScreenerReview: React.FC = () => {
  const { attemptId } = useParams<{ attemptId?: string }>();
  const navigate = useNavigate();
  const [activeCriterion, setActiveCriterion] = useState<WritingCriterion>('task_response');
  const [queueFilter, setQueueFilter] = useState<'pending' | 'all'>('pending');
  const [queue, setQueue] = useState<WritingScreenerQueueEntry[]>([]);
  const [result, setResult] = useState<WritingScreenerResult | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [retry, setRetry] = useState(0);
  const [observations, setObservations] = useState<WritingObservations>(emptyObservations);
  const [nextStep, setNextStep] = useState(''); const [delivery, setDelivery] = useState('');
  const [selected, setSelected] = useState<WritingEvidenceSpan | null>(null);
  const [saving, setSaving] = useState(false); const reviewId = useRef<string | null>(null);
  const saveLock = useRef(false); const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [aiBusy, setAiBusy] = useState(false); const [aiDraftId, setAiDraftId] = useState<string | undefined>();
  const [aiConfirmed, setAiConfirmed] = useState(false);
  const [completeAiDraft, setCompleteAiDraft] = useState<WritingAiDraft | null>(null);
  // Teacher-only colour highlights from the AI draft (Bible 10.9); the student never sees them on a screener.
  const [aiHighlights, setAiHighlights] = useState<WritingAiDraft['fields']['highlights']>(undefined);
  // Starting band (Bible 2.6.0 section 10.11): the teacher confirms or changes the AI band, or sets one.
  const [startBand, setStartBand] = useState<number | null>(null);
  const [aiEstimate, setAiEstimate] = useState<WritingAiDraft['fields']['estimate']>(undefined);
  const [savingBand, setSavingBand] = useState(false);
  const aiRequest = useRef<AbortController | null>(null);
  const beforeAi = useRef<{ observations: WritingObservations; nextStep: string; delivery: string; dirty: boolean } | null>(null);
  useEffect(() => () => { aiRequest.current?.abort(); aiRequest.current = null; }, []);
  useEffect(() => {
    if (!dirty) return;
    const protectDraft = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', protectDraft);
    return () => window.removeEventListener('beforeunload', protectDraft);
  }, [dirty]);
  useEffect(() => {
    aiRequest.current?.abort(); aiRequest.current = null; setAiBusy(false); setAiDraftId(undefined); setAiConfirmed(false); setCompleteAiDraft(null); setAiHighlights(undefined); setAiEstimate(undefined); setStartBand(null); beforeAi.current = null;
    let active = true; setLoading(true); setResult(null); setError(''); setSaved(false); setDirty(false); setSelected(null); setActiveCriterion('task_response');
    const load = async () => {
      try {
        if (attemptId) {
          const value = await fetchWritingScreenerResult(attemptId);
          if (!active) return;
          setResult(value); setObservations(value?.review_status === 'teacher_reviewed' ? value.criterion_observations as WritingObservations : emptyObservations());
          setNextStep(value?.next_step ?? ''); setDelivery(value?.delivery_comment ?? ''); setStartBand(value?.starting_point?.band ?? null); reviewId.current = null;
        } else { const value = await fetchWritingScreenerReviewQueue(); if (active) setQueue(value); }
      } catch { if (active) setError('We could not open these essays. Check your access and connection, then try again.'); }
      finally { if (active) setLoading(false); }
    };
    void load(); return () => { active = false; };
  }, [attemptId, retry]);
  const edit = (key: WritingCriterion, patch: Partial<WritingObservations[WritingCriterion]>) => {
    setObservations(previous => ({ ...previous, [key]: { ...previous[key], ...patch } }));
    reviewId.current = null; setSaved(false); setDirty(true); setAiConfirmed(false);
  };
  const draftWithAi = async () => {
    if (!result?.can_review || aiRequest.current || saving || aiDraftId) return;
    const controller = new AbortController(); aiRequest.current = controller; setAiBusy(true); setError('');
    const timeout = window.setTimeout(() => controller.abort(), 140000);
    try {
      const draft = await generateWritingAiReview(result, controller.signal);
      if (aiRequest.current !== controller || controller.signal.aborted) return;
      beforeAi.current = { observations, nextStep, delivery, dirty };
      const merged = mergeWritingAiDraft(observations, nextStep, delivery, draft);
      setObservations(merged.observations); setNextStep(merged.nextStep); setDelivery(merged.delivery);
      setAiDraftId(draft.draft_id); setAiHighlights(Array.isArray(draft.fields.highlights) ? draft.fields.highlights : undefined); setAiEstimate(draft.fields.estimate); setAiConfirmed(false); setDirty(true); setSaved(false); reviewId.current = null; setSelected(null); setActiveCriterion('task_response');
      setCompleteAiDraft(IELTS_WRITING_CRITERIA.some(({ key }) => observations[key].comment.trim() || observations[key].evidence.length) || nextStep.trim() || delivery.trim() ? draft : null);
    } catch (reason) {
      if (aiRequest.current === controller) setError(reason instanceof Error && !controller.signal.aborted ? reason.message : 'AI help took too long. Your notes are unchanged. Try again, or continue your review.');
    } finally { window.clearTimeout(timeout); if (aiRequest.current === controller) { aiRequest.current = null; setAiBusy(false); } }
  };
  const removeAiDraft = () => {
    if (!beforeAi.current || saving) return;
    const previous = beforeAi.current;
    setObservations(previous.observations); setNextStep(previous.nextStep); setDelivery(previous.delivery); setDirty(previous.dirty);
    setAiDraftId(undefined); setAiConfirmed(false); setCompleteAiDraft(null); setAiHighlights(undefined); setAiEstimate(undefined); setSaved(false); reviewId.current = null; beforeAi.current = null;
  };
  const useCompleteAiDraft = () => {
    if (!completeAiDraft || saving) return;
    setObservations(completeAiDraft.fields.observations); setNextStep(completeAiDraft.fields.next_step); setDelivery(completeAiDraft.fields.delivery_comment);
    setCompleteAiDraft(null); setAiConfirmed(false); setDirty(true); setSaved(false); reviewId.current = null;
  };
  const save = async () => {
    if (!result?.can_review || saveLock.current || aiBusy) return;
    saveLock.current = true; setSaving(true); setError('');
    try {
      if (aiDraftId && !aiConfirmed) { setError('Check the AI draft and confirm it below before sharing.'); return; }
      const readiness = getWritingReviewReadiness(observations, nextStep, delivery, result.incident_count);
      if (readiness.message) {
        if (readiness.incompleteCriterion) setActiveCriterion(readiness.incompleteCriterion);
        setError(readiness.message); return;
      }
      if (result.response_state === 'answered' && startBand == null) { setError('Choose a starting band for this essay before sharing.'); return; }
      reviewId.current ??= crypto.randomUUID();
      const value = await submitWritingScreenerReview({ attemptId: result.attempt_id, reviewId: reviewId.current,
        expectedReviewId: result.review_id, responseHash: result.response_sha256, observations, nextStep, deliveryComment: delivery, aiDraftId, teacherConfirmed: aiConfirmed });
      setResult(value); setSaved(true); setDirty(false);
      if (value && value.response_state === 'answered' && startBand != null) {
        setResult(await setWritingStartingPoint({ attemptId: value.attempt_id, band: startBand, aiDraftId: aiEstimate && aiDraftId ? aiDraftId : undefined }));
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The review could not save. Please try again.'); }
    finally { setSaving(false); saveLock.current = false; }
  };
  const saveBandOnly = async () => {
    if (!result?.can_review || startBand == null || savingBand || saveLock.current) return;
    setSavingBand(true); setError('');
    try { setResult(await setWritingStartingPoint({ attemptId: result.attempt_id, band: startBand, aiDraftId: aiEstimate && aiDraftId ? aiDraftId : undefined })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The starting band did not save. Please try again.'); }
    finally { setSavingBand(false); }
  };
  // The student opens the same address to read their own feedback: they get student words and a way back to Journey,
  // never the teacher's review desk.
  const studentView = Boolean(attemptId && result && !result.can_review);
  // The learner's view follows the page language; the teacher's review desk stays English (IELTS Visual & UX Bible 14.62).
  const locale = useIeltsLocale();
  const { t } = locale;
  const learnerPage = studentView || Boolean(attemptId && !result);
  const page = learnerPage ? { dir: locale.dir, lang: locale.language, 'data-ielts-language': locale.language, 'data-no-interface-translation': 'true' } : {};
  // An essay that did not open: nobody knows yet whose view this is, so the header stays neutral.
  const unopened = Boolean(attemptId && !loading && !result);
  const pendingCount = queue.filter(row => row.review_status === 'pending').length;
  const visibleQueue = queueFilter === 'pending' ? queue.filter(row => row.review_status === 'pending') : queue;
  return <>{!studentView && <IeltsTeacherPageBar active="reviews" />}<main className="writing-review" {...page}><div className="wr-shell">
    <header className="wr-header">
      {attemptId && loading ? <span className="wr-back" aria-hidden="true">&nbsp;</span> : <a href={studentView ? '/ielts/journey' : unopened ? '/ielts' : attemptId ? '/ielts/writing-screener/reviews' : '/ielts'} className="wr-back"><span aria-hidden="true" className="ielts-go">←</span> {studentView ? t('My journey') : unopened ? t('Back to IELTS') : attemptId ? 'All essays' : 'Back to IELTS'}</a>}
      <div className="wr-header-content"><div><p className="wr-eyebrow">Brains Heist · {studentView ? t('Your Writing check') : attemptId && (loading || unopened) ? 'IELTS' : 'Writing review'}</p><h1>{attemptId && loading ? t('Opening the essay…') : unopened ? t('No essay available') : studentView ? t('Your essay and feedback') : attemptId ? 'Turn an essay into a next step.' : 'A clearer next step for every writer.'}</h1><p className="wr-intro">{attemptId && (loading || unopened) ? '' : studentView ? t(result?.review_status === 'pending' ? 'Your essay is saved. Your teacher’s feedback appears here after review.' : 'Read what your teacher said, then use the next step in your practice.') : attemptId ? 'Read the original. Notice what matters. Share feedback the student can use.' : 'Review an essay, support your observations and give one focused practice step.'}</p></div><div className="wr-header-icon"><svg aria-hidden="true" viewBox="0 0 48 48" fill="none"><path d="M12 10h17l7 7v23H12zM29 10v8h7M18 25h12M18 31h9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><path d="m30 29 8-8 4 4-8 8-6 2z" fill="#dbeafe" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/></svg></div></div>
      {attemptId && result && <div className="wr-header-footer"><span className="wr-pill">{dirty ? 'Changes not shared' : result.review_status === 'pending' ? (studentView ? t('Waiting for your teacher') : 'Awaiting your feedback') : studentView ? t('Feedback ready') : 'Feedback shared'}</span><span>{studentView ? t('Submitted {date}', { date: new Date(result.submitted_at).toLocaleDateString(ieltsDateLocale(locale.language), DISPLAY_DATE) }) : `Submitted ${new Date(result.submitted_at).toLocaleDateString(displayDateLocale(), DISPLAY_DATE)}`}</span><span>{studentView ? `${t('One Task 2 essay')} · ${t('Confidence: low')}` : 'One Task 2 essay · Confidence: low'}</span></div>}
    </header>
    {error && <div role="alert" className="wr-alert"><strong>{learnerPage ? locale.known(error) : error}</strong>{!result && <button type="button" onClick={() => setRetry(n => n + 1)} className="wr-secondary">{learnerPage ? t('Try again') : 'Try again'}</button>}</div>}
    {loading ? <div className="wr-card wr-empty" role="status"><p>{attemptId ? t('Opening the essay…') : 'Opening your Writing workspace…'}</p></div> : !attemptId ? <section aria-labelledby="queue-heading">
      <div className="wr-queue-toolbar"><h2 id="queue-heading">Your review desk</h2><div className="wr-filters"><button type="button" aria-pressed={queueFilter === 'pending'} onClick={() => setQueueFilter('pending')}>Awaiting review · {pendingCount}</button><button type="button" aria-pressed={queueFilter === 'all'} onClick={() => setQueueFilter('all')}>All essays</button></div></div>
      {!visibleQueue.length && <div className="wr-card wr-empty"><h3>{queueFilter === 'pending' && queue.length ? 'You’re up to date.' : 'No essays here yet.'}</h3><p>{queueFilter === 'pending' && queue.length ? 'Open All essays to revisit feedback you have shared.' : 'Submitted Writing essays will appear here when they are available for you to review.'}</p></div>}
      <div className="wr-queue-list">{visibleQueue.map(row => <article key={row.attempt_id} className="wr-card wr-queue-row"><div className="wr-avatar" aria-hidden="true">{(row.student_name ?? 'Student').slice(0, 1).toUpperCase()}</div><div className="wr-queue-copy"><h3>{row.student_name ?? 'Student essay'}</h3><p>{row.word_count} words · {new Date(row.submitted_at).toLocaleDateString(displayDateLocale(), DISPLAY_DATE)}</p><span className="wr-pill">{row.review_status === 'pending' ? 'Awaiting review' : 'Feedback shared'}</span>{row.evidence_kind === 'same_prompt_practice' && <span className="wr-practice">Same-prompt practice</span>}</div><button type="button" onClick={() => navigate(`/ielts/writing-screener/reviews/${row.attempt_id}`)} className="wr-primary">{row.review_status === 'pending' ? 'Review essay →' : 'Open feedback →'}</button></article>)}</div>
    </section> : !result ? <div className="wr-card wr-empty"><p>{t('This essay could not be opened. Go back and open it again from your saved work.')}</p></div> : !result.can_review ? <IeltsWritingResult result={result} /> : <IeltsWritingReviewWorkspace
      result={result} observations={observations} activeCriterion={activeCriterion} onCriterion={setActiveCriterion}
      selected={selected} onSelect={setSelected} onEdit={edit} nextStep={nextStep}
      onNextStep={(value: string) => { setNextStep(value); reviewId.current = null; setSaved(false); setDirty(true); setAiConfirmed(false); }}
      delivery={delivery} onDelivery={(value: string) => { setDelivery(value); reviewId.current = null; setSaved(false); setDirty(true); setAiConfirmed(false); }}
      saving={saving} saved={saved} onSave={() => void save()}
      aiBusy={aiBusy} aiApplied={!!aiDraftId} aiConfirmed={aiConfirmed} onAi={() => void draftWithAi()} onAiConfirm={setAiConfirmed} onAiRemove={removeAiDraft}
      onAiReplace={completeAiDraft ? useCompleteAiDraft : undefined}
      aiHighlights={aiHighlights}
      aiEstimate={aiEstimate} startBand={startBand} onStartBand={setStartBand}
      onSaveBand={result.review_status === 'teacher_reviewed' && !dirty && startBand != null && startBand !== result.starting_point?.band ? () => void saveBandOnly() : undefined} savingBand={savingBand}
    />}
  </div></main></>;
};
export default withIeltsLocale(IeltsWritingScreenerReview);
