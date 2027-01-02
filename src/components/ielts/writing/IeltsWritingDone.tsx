import React from 'react';
import { ENGLISH_CONTENT, useIeltsLocale, useLocaleAttributes } from '../../../i18n/ielts/IeltsLocaleContext';
import '../../../styles/ielts-reading.css';
import '../../../styles/ielts-writing.css';

type Props = {
  title: React.ReactNode;
  headline: string;
  lines: string[];
  nextLabel: string;
  onNext: () => void;
  stats: { label: string; value: string; hint?: string }[];
  response: string | null;
  wordCount: number;
  /** Teacher feedback notice, the feedback itself, assignment status. */
  children?: React.ReactNode;
  sample?: { open: boolean; onToggle: () => void; text: string } | null;
  footer?: React.ReactNode;
};

/** After hand-in (IELTS Visual & UX Bible §16.3): what happened, one next step, then feedback and the learner's own words. */
export default function IeltsWritingDone({ title, headline, lines, nextLabel, onNext, stats, response, wordCount, children, sample, footer }: Props) {
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  return (
    <div className="rdr-page" data-ielts-writing-done="" {...pageAttributes}>
      <header className="rdr-hero">
        <div className="rdr-score">
          <span className="wrp-tick" aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
          </span>
          <div>
            <p className="rdr-kicker">{title}</p>
            <h1 className="rdr-headline">{headline}</h1>
            {lines.map((line) => <p key={line} className="rdr-sub">{line}</p>)}
          </div>
        </div>
        <button type="button" className="rdr-next" onClick={onNext}>
          {nextLabel}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </header>
      <main className="rdr-main">
        {children}
        <dl className="wrp-stats">
          {stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd dir="ltr">{s.value}</dd>{s.hint && <small>{s.hint}</small>}</div>)}
        </dl>
        {response && (
          <details className="rdr-rights wrp-response">
            <summary>{t('Your response ({n} words)', { n: wordCount })}</summary>
            <div className="wrp-response-text notranslate" {...ENGLISH_CONTENT}>{response}</div>
          </details>
        )}
        {sample && (
          <section className="wrp-sample">
            <button type="button" className="rdr-more" onClick={sample.onToggle} aria-expanded={sample.open}>{sample.open ? t('Hide sample answer') : t('View a sample answer')}</button>
            {sample.open && (
              <div className="rdr-quote wrp-sample-text">
                <b>{t('Example response · not a guaranteed band')}</b>
                <div className="notranslate" {...ENGLISH_CONTENT}>{sample.text}</div>
              </div>
            )}
          </section>
        )}
        {footer}
      </main>
    </div>
  );
}
