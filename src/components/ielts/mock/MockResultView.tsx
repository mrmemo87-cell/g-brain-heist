import React, { useEffect, useMemo, useState } from 'react';
import IeltsStudentShell from '../student/IeltsStudentShell';
import { useNavigate } from 'react-router-dom';
import {
  IELTS_MOCKS_ROUTE,
  fetchMockResult,
  ieltsWritingFeedbackRoute,
  mockSections,
  questionTexts,
  type MockIndicative,
  type MockItemOutcome,
  type MockResult,
} from '../../../../services/ieltsMockCbtService';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';
import { ieltsMessages } from '../../../i18n/ielts/messages';
import { ieltsDateLocale } from '../../../i18n/ielts/translate';

// Languages (Visual & UX Bible 14.68): the result follows the page language. Skill names, task names, criteria, the
// questions, the learner's answers and the marker's comment stay English. The marking page has no language scope, so
// the parts it borrows from here stay English there.

const fmtDate = (iso: string | null, locale: string | string[] = []) => (iso ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const EN = ({ children }: { children: React.ReactNode }) => <bdi {...ENGLISH_CONTENT}>{children}</bdi>;

/** Visual & UX Bible 13.1: the range is the headline, with its labels, confidence, form, date and raw score beside it. */
export function IndicativeBlock({ indicative, form, raw, date }: { indicative: MockIndicative; form: string; raw: string; date: string }) {
  const low = indicative.low ?? 0;
  const high = indicative.high ?? 9;
  const { t } = useIeltsLocale();
  return (
    <div className="mk-ind">
      <p className="mk-ind-range"><bdi dir="ltr">{indicative.label}</bdi></p>
      <p className="mk-ind-label">{t('Indicative band range')}</p>
      <div className="mk-ind-bar" aria-hidden="true" dir="ltr">
        <span style={{ left: `${(low / 9) * 100}%`, width: `${((high - low) / 9) * 100}%` }} />
      </div>
      <ul className="mk-ind-meta">
        <li>{t('Not an official IELTS result')}</li>
        <li className="mk-chip">{t('Confidence: low')}</li>
        <li><EN>{form} · {raw}</EN> · {date}</li>
      </ul>
    </div>
  );
}

function ObjectiveCard({ skill, raw, indicative, practice, form, date }: { skill: string; raw: number; indicative: MockIndicative | null; practice: boolean; form: string; date: string }) {
  const { t, rich } = useIeltsLocale();
  return (
    <section className="mk-card">
      <h2><EN>{skill}</EN></h2>
      <p className="mk-raw">{rich('Correct: {score}', { score: <bdi dir="ltr"><b>{raw}</b>/40</bdi> })}</p>
      {indicative && !practice ? (
        <IndicativeBlock indicative={indicative} form={form} raw={`${raw}/40`} date={date} />
      ) : (
        <p className="mk-note">{practice ? t('No band range for this attempt: you have seen this test before.') : t('Indicative range needs a full, unseen mock.')}</p>
      )}
    </section>
  );
}

function ReviewList({ items, texts }: { items: MockItemOutcome[]; texts: Record<number, string> }) {
  const { t } = useIeltsLocale();
  return (
    <ol className="mk-review-list">
      {items.map((it) => (
        <li key={it.n} className={it.correct ? 'is-right' : 'is-wrong'}>
          <span className="mk-q-num">{it.n}</span>
          <div>
            <p className="mk-review-q" {...ENGLISH_CONTENT}>{texts[it.n] ?? ''}</p>
            <p>
              <span className="mk-review-tag"><span aria-hidden="true">{it.correct ? '✓' : it.state === 'blank' ? '–' : '✗'}</span> {it.correct ? t('Correct') : it.state === 'blank' ? t('No answer') : t('Incorrect')}</span>
              {' '}{t('Your answer:')} <b><EN>{it.response ?? '—'}</EN></b>
              {!it.correct && <> · {t('Answer:')} <b><EN>{it.key}</EN></b></>}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const CRITERIA: Array<{ task: 't1' | 't2'; key: string; label: string }> = [
  { task: 't1', key: 'ta', label: 'Task Achievement' },
  { task: 't1', key: 'cc', label: 'Coherence and Cohesion' },
  { task: 't1', key: 'lr', label: 'Lexical Resource' },
  { task: 't1', key: 'gra', label: 'Grammatical Range and Accuracy' },
  { task: 't2', key: 'tr', label: 'Task Response' },
  { task: 't2', key: 'cc', label: 'Coherence and Cohesion' },
  { task: 't2', key: 'lr', label: 'Lexical Resource' },
  { task: 't2', key: 'gra', label: 'Grammatical Range and Accuracy' },
];

/** Writing checked in the ordinary Writing review: one row per task, the teacher's band once the review is finalized. */
function ReviewedWritingResult({ result }: { result: MockResult }) {
  const navigate = useNavigate();
  const w = result.skills.writing;
  const tasks = w.tasks ?? [];
  const words = { t1: w.t1_words, t2: w.t2_words };
  const { t, language } = useIeltsLocale();
  const dates = ieltsDateLocale(language);
  return (
    <section className="mk-card">
      <h2><EN>Writing</EN></h2>
      <WordCounts t1={w.t1_words} t2={w.t2_words} />
      {w.indicative && !result.practice ? (
        <IndicativeBlock indicative={w.indicative} form={`${result.code.replace('IELTS-', '').replace(/W$/, '')} Writing`} raw="Task 1 + Task 2 × 2" date={fmtDate(result.completed_at, dates)} />
      ) : (
        <p className="mk-note">
          {result.kind === 'writing_rewrite' || result.practice ? t('Writing rewrite · practice: no band range.') : t('Your Writing band range appears when your teacher has checked both tasks.')}
          {' '}{t('Your teacher checks each task like your other writing and shares feedback for it.')}
        </p>
      )}
      <ul className="mk-writing-tasks">
        {(['t1', 't2'] as const).map((key) => {
          const task = tasks.find((x) => x.task === key);
          const n = key === 't1' ? 1 : 2;
          return (
            <li key={key}>
              <span><EN>Task {n}</EN> · {t('Words: {n}', { n: words[key] })}</span>
              {!task ? (
                <span>{t('Nothing to check (no answer)')}</span>
              ) : task.reviewed ? (
                <>
                  <span className="mk-task-band">{t('Teacher Writing band')} · <EN>Task {n}</EN>: <bdi dir="ltr">{task.band != null ? Number(task.band).toFixed(1) : '–'}</bdi></span>
                  <span className="mk-small">{t('Checked by your teacher')}{task.reviewed_at ? ` · ${fmtDate(task.reviewed_at, dates)}` : ''} · {t('Not an official IELTS result')}</span>
                  <button type="button" className="mk-btn mk-btn--primary" onClick={() => navigate(ieltsWritingFeedbackRoute(task.writing_attempt_id))}>{t('Read feedback')} <span aria-hidden="true" className="ielts-go">→</span></button>
                </>
              ) : (
                <span>{t('Waiting for your teacher')}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "Task 1: 163 words · Task 2: 271 words", with the task names in English and the counts as label and number. */
function WordCounts({ t1, t2 }: { t1: number; t2: number }) {
  const { rich } = useIeltsLocale();
  return <p className="mk-raw mk-raw--pairs"><span><EN>Task 1</EN> · {rich('Words: {n}', { n: <b>{t1}</b> })}</span><span><EN>Task 2</EN> · {rich('Words: {n}', { n: <b>{t2}</b> })}</span></p>;
}

export function WritingResult({ result }: { result: MockResult }) {
  const w = result.skills.writing;
  const review = w.review;
  const { t, language } = useIeltsLocale();
  const dates = ieltsDateLocale(language);
  const date = fmtDate(result.completed_at, dates);
  if (w.reviewed_in_writing_review) return <ReviewedWritingResult result={result} />;
  return (
    <section className="mk-card">
      <h2><EN>Writing</EN></h2>
      <WordCounts t1={w.t1_words} t2={w.t2_words} />
      {review ? (
        <>
          {review.indicative && !result.practice ? (
            <IndicativeBlock indicative={review.indicative} form={result.code.replace('IELTS-', '')} raw="Task 1 + Task 2 × 2" date={date} />
          ) : (
            <p className="mk-note">{result.practice ? t('No band range for this attempt: you have seen this test before.') : t('Indicative range needs both tasks marked.')}</p>
          )}
          <p className="mk-small">{t('Marked by the Brains Heist team')} · {fmtDate(review.reviewed_at, dates)}</p>
          <table className="mk-crit">
            <thead><tr><th scope="col">{t('Criterion')}</th><th scope="col"><EN>Task 1</EN></th><th scope="col"><EN>Task 2</EN></th></tr></thead>
            <tbody>
              {(['Task Achievement / Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'] as const).map((label, i) => {
                const k1 = ['ta', 'cc', 'lr', 'gra'][i] as 'ta' | 'cc' | 'lr' | 'gra';
                const k2 = ['tr', 'cc', 'lr', 'gra'][i] as 'tr' | 'cc' | 'lr' | 'gra';
                return <tr key={label}><th scope="row"><EN>{label}</EN></th><td>{review.criteria.t1[k1]}</td><td>{review.criteria.t2[k2]}</td></tr>;
              })}
            </tbody>
          </table>
          {review.comment && <p className="mk-comment" {...ENGLISH_CONTENT}>{review.comment}</p>}
        </>
      ) : (
        <p className="mk-note">{t('Your writing is waiting to be marked. Each task will get a band for the four IELTS criteria, then you will see your Writing band range here.')}</p>
      )}
    </section>
  );
}

export { CRITERIA };

/** Results of a completed computer mock: raw scores, eligible ranges, and every question with its answer. */
export default function MockResultView({ attemptId }: { attemptId: string }) {
  const [result, setResult] = useState<MockResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'listening' | 'reading' | 'writing' | null>(null);
  const { t, known, language } = useIeltsLocale();
  const say = (message: string) => (Object.hasOwn(ieltsMessages, message) ? known(message) : t('Something went wrong. Check your connection and try again.'));

  useEffect(() => {
    let alive = true;
    fetchMockResult(attemptId).then((r) => { if (alive) setResult(r); }).catch((e: unknown) => { if (alive) setError(e instanceof Error ? e.message : 'Your result could not load.'); });
    return () => { alive = false; };
  }, [attemptId]);

  const texts = useMemo(() => ({
    listening: questionTexts((result?.payload.listening?.parts ?? []).flatMap((p) => p.groups)),
    reading: questionTexts((result?.payload.reading?.passages ?? []).flatMap((p) => p.groups)),
  }), [result]);

  const form = result ? result.code.replace('IELTS-', '') : '';
  const date = fmtDate(result?.completed_at ?? null, ieltsDateLocale(language));
  const sections = mockSections(result?.form_sections);
  const shownTab = tab ?? sections[0];
  const writingOnly = sections.length === 1 && sections[0] === 'writing';

  return (
    <IeltsStudentShell focus={{ label: t('Mock tests'), to: IELTS_MOCKS_ROUTE }}>
      <div className="mk-result">
        {error && <p className="mk-note" role="alert">{say(error)}</p>}
        {!result && !error && <p className="mk-note" role="status">{t('Loading your result…')}</p>}
        {result && result.status !== 'completed' && (
          <div className="mk-card"><p>{t('This test is still in progress.')}</p>
            <button type="button" className="mk-btn mk-btn--primary" onClick={() => window.location.reload()}>{t('Continue the test')}</button></div>
        )}
        {result && result.status === 'completed' && (
          <>
            <header className="mk-result-head">
              <p className="mk-eyebrow"><EN>{result.title} · Academic</EN> · {date}{result.practice ? <> · {t('Practice attempt')}</> : null}</p>
              <h1>{writingOnly ? t('Your Writing') : t('Your mock test result')}</h1>
              <p>{writingOnly
                ? t('Your two tasks are saved. Your teacher will check them and share feedback for each task.')
                : t('Listening and Reading were marked as soon as you finished them. Speaking is not part of this computer test.')}</p>
            </header>
            <div className="mk-cards">
              {result.skills.listening && <ObjectiveCard skill="Listening" raw={result.skills.listening.raw} indicative={result.skills.listening.indicative} practice={result.practice} form={form} date={date} />}
              {result.skills.reading && <ObjectiveCard skill="Reading" raw={result.skills.reading.raw} indicative={result.skills.reading.indicative} practice={result.practice} form={form} date={date} />}
              <WritingResult result={result} />
            </div>

            <section className="mk-card mk-review-card">
              <h2>{writingOnly ? t('Your answers') : t('Check every answer')}</h2>
              {!writingOnly && (
                <div className="mk-tabs" role="tablist" aria-label={t('Review by section')}>
                  {sections.map((name) => (
                    <button key={name} type="button" role="tab" aria-selected={shownTab === name} className={shownTab === name ? 'is-on' : ''} onClick={() => setTab(name)}>
                      <EN>{name[0]!.toUpperCase() + name.slice(1)}</EN>
                    </button>
                  ))}
                </div>
              )}
              {shownTab === 'listening' && result.skills.listening && <ReviewList items={result.skills.listening.items} texts={texts.listening} />}
              {shownTab === 'reading' && result.skills.reading && <ReviewList items={result.skills.reading.items} texts={texts.reading} />}
              {shownTab === 'writing' && (
                <div className="mk-essays">
                  {(['1', '2'] as const).map((n) => {
                    const essay = n === '1' ? result.skills.writing.t1 : result.skills.writing.t2;
                    const prompt = n === '1' ? result.payload.writing?.task1.prompt : result.payload.writing?.task2.prompt;
                    return <React.Fragment key={n}>
                      <h3><EN>Task {n}</EN></h3>
                      <p className="mk-small" {...ENGLISH_CONTENT}>{prompt}</p>
                      {essay ? <div className="mk-essay" {...ENGLISH_CONTENT}>{essay}</div> : <div className="mk-essay">{t('No answer')}</div>}
                    </React.Fragment>;
                  })}
                </div>
              )}
            </section>
            <p className="mk-small mk-rights">{t('Original Brains Heist practice test. Not official IELTS material and not endorsed by IELTS.')}</p>
          </>
        )}
      </div>
    </IeltsStudentShell>
  );
}
