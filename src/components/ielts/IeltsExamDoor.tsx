import React from 'react';
import { ENGLISH_CONTENT } from '../../i18n/ielts/IeltsLocaleContext';

export type ExamDoorTone = 'loading' | 'ready' | 'wait' | 'paused' | 'closed' | 'done' | 'problem';

const ICONS: Record<ExamDoorTone, React.ReactNode> = {
  loading: <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="34 18" strokeLinecap="round" />,
  ready: <path d="M9 6.5v11l9-5.5z" fill="currentColor" />,
  wait: <><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></>,
  paused: <><rect x="7" y="6" width="3.6" height="12" rx="1.2" fill="currentColor" /><rect x="13.4" y="6" width="3.6" height="12" rx="1.2" fill="currentColor" /></>,
  closed: <><rect x="6" y="10.5" width="12" height="9" rx="2" fill="currentColor" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="2.2" /></>,
  done: <path d="M5.5 12.5l4.2 4.2L18.5 8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />,
  problem: <><path d="M12 6.5v7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /><circle cx="12" cy="17.6" r="1.6" fill="currentColor" /></>,
};

/**
 * The door of the exam room: every screen a learner meets before a test opens and after it closes
 * (IELTS Visual & UX Bible 14.67). One card, one action, the same place for the fine print every time.
 */
export function IeltsExamDoor({ tone, eyebrow, title, body, clock, clockLabel, when, facts, rulesTitle, rules, alert, action, back, fine, code }: {
  tone: ExamDoorTone;
  eyebrow?: React.ReactNode;
  title: string;
  body?: React.ReactNode;
  /** A countdown or a time of day; always digits, always left to right. */
  clock?: string;
  clockLabel?: string;
  /** A date in words, in the page language. */
  when?: string;
  facts?: React.ReactNode[];
  rulesTitle?: string;
  rules?: string[];
  alert?: string | null;
  action?: { label: string; busyLabel?: string; busy?: boolean; onClick: () => void };
  back?: { href: string; label: string };
  fine?: React.ReactNode;
  /** A reason code from the server, shown small and in English so a teacher can read it over the learner's shoulder. */
  code?: string;
}) {
  return (
    <main className="xr-door" data-tone={tone}>
      <section className="xr-card" role={tone === 'loading' ? 'status' : undefined}>
        <span className="xr-badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28">{ICONS[tone]}</svg></span>
        {eyebrow && <p className="xr-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {clock && <p className="xr-clock" aria-label={clockLabel}><bdi dir="ltr">{clock}</bdi></p>}
        {when && <p className="xr-when">{when}</p>}
        {body && <p className="xr-body">{body}</p>}
        {facts && facts.length > 0 && <ul className="xr-facts">{facts.map((fact, index) => <li key={index}>{fact}</li>)}</ul>}
        {rules && rules.length > 0 && <div className="xr-rules">
          {rulesTitle && <h2>{rulesTitle}</h2>}
          <ol>{rules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        </div>}
        {alert && <p className="xr-alert" role="alert">{alert}</p>}
        {action && <button type="button" className="ix-button ix-button--primary xr-action" data-exam-action disabled={action.busy} onClick={action.onClick}>
          {action.busy ? (action.busyLabel ?? action.label) : action.label}
        </button>}
        {back && <a className="xr-back" href={back.href}><span aria-hidden="true" className="ielts-go">←</span> {back.label}</a>}
        {fine && <p className="xr-fine">{fine}</p>}
        {code && <p className="xr-code" {...ENGLISH_CONTENT}>Code: {code}</p>}
      </section>
    </main>
  );
}
