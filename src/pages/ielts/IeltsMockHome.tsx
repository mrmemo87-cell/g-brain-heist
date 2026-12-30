import { ENGLISH_CONTENT, useIeltsLocale, type IeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { ieltsDateLocale } from '../../i18n/ielts/translate';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../../styles/ielts-mock-cbt.css';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { IELTS_COURSE_ROUTE } from '../../../services/ieltsCourseService';
import {
  IELTS_MOCKS_ROUTE,
  fetchMockHome,
  ieltsMockAttemptRoute,
  mockSections,
  sectionLabel,
  startMock,
  type MockAttemptSummary,
  type MockHomeEntry,
} from '../../../services/ieltsMockCbtService';

const writingLine = (a: MockAttemptSummary, t: IeltsLocale['t']) => {
  if (a.writing_tasks && a.writing_tasks.length) {
    const left = a.writing_tasks.filter((task) => !task.reviewed).length;
    return t(left ? 'Writing waiting for your teacher' : 'Writing checked · read your feedback');
  }
  return t(a.writing_reviewed ? 'Writing marked' : 'Writing waiting for marking');
};

const attemptLine = (e: MockHomeEntry, a: MockAttemptSummary, t: IeltsLocale['t']) => mockSections(e.sections)
  .map((x) => (x === 'writing' ? writingLine(a, t) : `${sectionLabel[x]} ${(x === 'listening' ? a.listening : a.reading) ?? '–'}/40`)).join(' · ');

/** Course map card: shown only when a computer mock is open for this learner. */
/** `onlyOpen`: Home shows this card only for a mock test that is already started (Diagnostic Bible 15B.1, continue your work). */
export function IeltsMockCard({ onlyOpen = false }: { onlyOpen?: boolean } = {}) {
  const navigate = useNavigate();
  const { t } = useIeltsLocale();
  const [entries, setEntries] = useState<MockHomeEntry[] | null>(null);
  useEffect(() => { let alive = true; fetchMockHome().then((e) => { if (alive) setEntries(e); }).catch(() => undefined); return () => { alive = false; }; }, []);
  if (!entries?.length) return null;
  const open = entries.flatMap((e) => e.attempts).find((a) => a.status === 'in_progress');
  if (onlyOpen && !open) return null;
  const ready = entries.find((e) => e.available);
  const rewrite = ready?.kind === 'writing_rewrite' || ready?.kind === 'writing_mock';
  const title = open?.time_over ? t('Your mock test time is over') : open ? t('Continue your mock test') : rewrite ? ready.title : t('Full mock test');
  const detail = open?.time_over ? t('Hand in what you saved')
    : open ? (open.section === 'done' ? t('Finishing up') : t('{section} is next', { section: sectionLabel[open.section] }))
      : rewrite ? t('Both Writing tasks on screen, 60 minutes') : t('Listening, Reading and Writing, like the real computer test');
  return (
    <button type="button" className="mk-course-card" onClick={() => navigate(open && !open.time_over ? ieltsMockAttemptRoute(open.id) : IELTS_MOCKS_ROUTE)}>
      <span className="mk-course-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.500 2M9 2h6" /></svg>
      </span>
      <span className="mk-course-text">
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      <span className="mk-course-go ielts-go" aria-hidden="true">→</span>
    </button>
  );
}

const IeltsMockHome: React.FC = () => {
  const navigate = useNavigate();
  const { t, language } = useIeltsLocale();
  const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(ieltsDateLocale(language), { day: 'numeric', month: 'short' }) : '');
  const [entries, setEntries] = useState<MockHomeEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchMockHome().then((e) => { if (alive) setEntries(e); }).catch(() => { if (alive) setError(t('Mock tests could not load.')); });
    return () => { alive = false; };
  }, []);

  const begin = async (code: string) => {
    setBusy(code);
    try { const r = await startMock(code); navigate(ieltsMockAttemptRoute(r.attempt_id)); }
    catch { setError(t('The test could not start.')); setBusy(null); }
  };

  return (
    <IeltsStudentShell focus={{ label: t('Course'), to: IELTS_COURSE_ROUTE }}>
      <div className="mk-result">
        <header className="mk-result-head">
          <p className="mk-eyebrow" dir="ltr">Brains Heist IELTS · Academic</p>
          <h1>{t('Full mock tests')}</h1>
          <p>{t('Sit Listening, Reading and Writing in one go, on screen and against the clock, the way the computer-delivered IELTS works. Listening and Reading are marked straight away; your Writing is checked by your teacher or the Brains Heist team.')}</p>
        </header>
        {error && <p className="mk-note" role="alert">{error}</p>}
        {!entries && !error && <p className="mk-note">{t('Loading…')}</p>}
        {entries && entries.length === 0 && <p className="mk-note">{t('No mock test is open for your account yet.')}</p>}
        {entries?.map((e) => {
          const open = e.attempts.find((a) => a.status === 'in_progress');
          const done = e.attempts.filter((a) => a.status === 'completed');
          const sections = mockSections(e.sections);
          const hasListening = sections.includes('listening');
          const length = e.minutes < 90 ? t('{n} min', { n: e.minutes }) : t('{h} h {m} min', { h: Math.floor(e.minutes / 60), m: e.minutes % 60 });
          const contents = sections.map((x) => (x === 'writing' ? t('Writing (tasks: 2)') : t('{section} (questions: 40)', { section: sectionLabel[x] }))).join(' · ');
          return (
            <section key={e.code} className="mk-card mk-home-card">
              <div className="mk-home-top">
                <div>
                  <h2 {...ENGLISH_CONTENT}>{e.title}</h2>
                  <p className="mk-small">{t('About {length}', { length })} · {contents}{e.kind === 'writing_rewrite' && e.practice ? ` · ${t('practice (no band range)')}` : ''}</p>
                </div>
                {open ? (
                  <button type="button" className="mk-btn mk-btn--primary" onClick={() => navigate(ieltsMockAttemptRoute(open.id))}>{t(open.time_over ? 'Hand in what you saved' : 'Continue')}</button>
                ) : e.available ? (
                  <button type="button" className="mk-btn mk-btn--primary" disabled={busy === e.code} onClick={() => { void begin(e.code); }}>
                    {t(busy === e.code ? 'Starting…' : done.length ? 'Take it again' : 'Start the test')}
                  </button>
                ) : null}
              </div>
              {open?.time_over && <p className="mk-note" style={{ marginTop: 12 }}>{t('The time for {section} is over. When you hand it in, only the answers saved before the time ended count.', { section: sectionLabel[open.section] })}</p>}
              {!open && e.available && (
                <ul className="mk-checklist">
                  <li>{t('Find a quiet place and allow about {length}.', { length })}</li>
                  {hasListening && <li>{t('Use headphones. The recording plays once only.')}</li>}
                  <li>{t('Once a section starts, its timer keeps running even if you close the page.')}</li>
                  {e.kind === 'writing_rewrite' && <li>{t('You write both tasks again. Your teacher checks them like your other writing.')}</li>}
                  {e.kind === 'writing_mock' && <li>{t('Your teacher checks both tasks. Your Writing band range appears when both are checked.')}</li>}
                  {done.length > 0 && (!e.kind || e.kind === 'full') && <li>{t('You have taken this test before, so a new attempt is practice and shows no band range.')}</li>}
                </ul>
              )}
              {done.length > 0 && (
                <ul className="mk-attempts">
                  {done.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => navigate(ieltsMockAttemptRoute(a.id))}>
                        <span>{fmtDate(a.completed_at)}{a.practice ? ` · ${t('practice')}` : ''}</span>
                        <span>{attemptLine(e, a, t)}</span>
                        <span aria-hidden="true" className="ielts-go">→</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
        <p className="mk-small mk-rights">{t('Original Brains Heist practice tests. Not official IELTS material and not endorsed by IELTS.')}</p>
      </div>
    </IeltsStudentShell>
  );
};

export default withIeltsLocale(IeltsMockHome);
