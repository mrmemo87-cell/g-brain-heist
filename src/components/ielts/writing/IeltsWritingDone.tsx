import React from 'react';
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
  return (
    <div className="rr-page" data-ielts-writing-done="">
      <header className="rr-hero">
        <div className="rr-score">
          <span className="wr-tick" aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
          </span>
          <div>
            <p className="rr-kicker">{title}</p>
            <h1 className="rr-headline">{headline}</h1>
            {lines.map((line) => <p key={line} className="rr-sub">{line}</p>)}
          </div>
        </div>
        <button type="button" className="rr-next" onClick={onNext}>
          {nextLabel}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </header>
      <main className="rr-main">
        {children}
        <dl className="wr-stats">
          {stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd>{s.hint && <small>{s.hint}</small>}</div>)}
        </dl>
        {response && (
          <details className="rr-rights wr-response">
            <summary>Your response ({wordCount} words)</summary>
            <div className="wr-response-text notranslate" lang="en" translate="no">{response}</div>
          </details>
        )}
        {sample && (
          <section className="wr-sample">
            <button type="button" className="rr-more" onClick={sample.onToggle} aria-expanded={sample.open}>{sample.open ? 'Hide sample answer' : 'View a sample answer'}</button>
            {sample.open && (
              <div className="rr-quote wr-sample-text">
                <b>Example response · not a guaranteed band</b>
                <div className="notranslate" lang="en" translate="no">{sample.text}</div>
              </div>
            )}
          </section>
        )}
        {footer}
      </main>
    </div>
  );
}
