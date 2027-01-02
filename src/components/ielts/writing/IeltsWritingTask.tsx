import React, { useEffect, useState } from 'react';
import { ENGLISH_CONTENT, useIeltsLocale, useLocaleAttributes } from '../../../i18n/ielts/IeltsLocaleContext';
import type { IeltsMessageKey } from '../../../i18n/ielts/messages';
import '../../../styles/ielts-reading.css';
import '../../../styles/ielts-listening.css';
import '../../../styles/ielts-writing.css';

type Props = {
  kicker: string;
  title: React.ReactNode;
  scope?: string | null;
  prompt: string;
  chart?: React.ReactNode;
  /** The exam guard watches these two elements, so they stay mounted whatever is folded. */
  promptRef: React.Ref<HTMLDivElement>;
  editorRef: React.Ref<HTMLTextAreaElement>;
  tips: string[];
  answer: string;
  onAnswer: (text: string) => void;
  wordCount: number;
  minWords: number;
  /** Fewer words than this cannot be handed in. */
  handInFloor: number;
  elapsed: string;
  onSubmit: () => void;
  submitting: boolean;
  exitLabel: string;
  onExit: () => void;
  notice?: React.ReactNode;
  kind: 'report' | 'essay' | 'letter';
};

/**
 * Writing practice (IELTS Visual & UX Bible §16.3): the task folds to one line, the page is the paper,
 * and the bar at the bottom counts words towards the task minimum.
 */
const KIND_LABEL: Record<Props['kind'], IeltsMessageKey> = { essay: 'Your essay', letter: 'Your letter', report: 'Your report' };
const KIND_START: Record<Props['kind'], IeltsMessageKey> = { essay: 'Start your essay here.', letter: 'Start your letter here.', report: 'Start your report here.' };

export default function IeltsWritingTask(props: Props) {
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  const { kicker, title, scope, prompt, chart, promptRef, editorRef, tips, answer, onAnswer, wordCount, minWords, handInFloor, elapsed, onSubmit, submitting, exitLabel, onExit, notice, kind } = props;
  // Older Task 1 prompts carry their table and bars as typed characters: keep those lines in fixed-width type so the
  // columns stay aligned, and let them scroll sideways on a phone. A task with a drawn chart shows the chart instead.
  const figureAt = prompt.search(/^.*[━─│┼█].*$/m);
  const promptText = (figureAt > 0 ? prompt.slice(0, figureAt) : prompt).trim();
  const promptFigure = figureAt > 0 && !chart ? prompt.slice(figureAt).replace(/\r/g, '').trimEnd() : null;
  const hasFigure = Boolean(chart || promptFigure);
  const [taskOpen, setTaskOpen] = useState(true);
  const [clearArmed, setClearArmed] = useState(false);
  const share = Math.min(1, wordCount / Math.max(1, minWords));
  const reached = wordCount >= minWords;
  const canHandIn = wordCount >= handInFloor && !submitting;

  // "Start again" needs a second tap within a few seconds, so a slip never deletes an essay.
  useEffect(() => {
    if (!clearArmed) return undefined;
    const timer = window.setTimeout(() => setClearArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [clearArmed]);

  return (
    <div className="rd-page wrp-page" data-ielts-writing-task="" {...pageAttributes}>
      <header className="rd-top">
        <button type="button" className="rd-icon-btn" onClick={onExit} aria-label={exitLabel} title={exitLabel}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <p className="ls-title notranslate" {...ENGLISH_CONTENT}><span className="wrp-kicker">{kicker}</span>{title}</p>
        <span className="ls-count wrp-clock" dir="ltr" aria-label={t('Time spent {time}', { time: elapsed })}>{elapsed}</span>
      </header>

      <main className="wrp-body">
        <section className={'wrp-task' + (taskOpen ? ' is-open' : ' is-folded') + (hasFigure ? ' has-figure' : '')} aria-label={t('Task')}>
          <button type="button" className="wrp-task-head" onClick={() => setTaskOpen((v) => !v)} aria-expanded={taskOpen}>
            <span>{t('The task')}</span>
            <span className="wrp-task-toggle">{taskOpen ? t('Fold') : hasFigure ? t('Show the chart') : t('Show')}
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
            </span>
          </button>
          <div className="wrp-task-in">
            {scope && <p className="wrp-scope notranslate" {...ENGLISH_CONTENT}>{scope}</p>}
            <div ref={promptRef} className="wrp-prompt ielts-question notranslate" {...ENGLISH_CONTENT}>
              <p>{promptText}</p>
              {chart}
              {promptFigure && (
                <div className="wrp-ascii" tabIndex={0} role="region" aria-label={t('Data for this task (scroll sideways)')}>
                  <pre>{promptFigure}</pre>
                </div>
              )}
            </div>
            {tips.length > 0 && (
              <details className="wrp-tips">
                <summary>{t('Before you write')}</summary>
                <ul>{tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
              </details>
            )}
          </div>
        </section>

        <section className="wrp-paper" aria-label={t(KIND_LABEL[kind])}>
          {notice}
          <label className="rd-sr" htmlFor="wrp-editor">{t(KIND_LABEL[kind])}</label>
          <textarea
            id="wrp-editor"
            ref={editorRef}
            className="wrp-editor notranslate"
            lang="en"
            dir="ltr"
            value={answer}
            onChange={(e) => onAnswer(e.target.value)}
            placeholder={t(KIND_START[kind])}
            spellCheck={false}
            autoCapitalize="sentences"
            autoCorrect="off"
          />
          {answer.trim().length > 0 && (
            <button type="button" className={'wrp-clear' + (clearArmed ? ' is-armed' : '')} onClick={() => { if (clearArmed) { onAnswer(''); setClearArmed(false); } else setClearArmed(true); }}>
              {clearArmed ? t('Tap again to delete everything') : t('Start again')}
            </button>
          )}
        </section>
      </main>

      <footer className="ls-foot wrp-foot">
        <div className={'wrp-words' + (reached ? ' is-reached' : '')} role="status" aria-label={t('{count} words of at least {min}', { count: wordCount, min: minWords })}>
          <div className="wrp-words-top"><b dir="ltr">{wordCount}</b><span>{t('/ {min} words', { min: minWords })}</span></div>
          <div className="wrp-words-track" dir="ltr"><span style={{ width: `${share * 100}%` }} /></div>
        </div>
        <button type="button" className={'rd-btn rd-btn--go' + (submitting ? ' is-busy' : '')} onClick={onSubmit} disabled={!canHandIn} aria-busy={submitting} aria-describedby={wordCount < handInFloor ? 'wrp-floor' : undefined}>
          <span>{submitting ? t('Sending…') : t('Hand in')}</span>
        </button>
        {wordCount < handInFloor && <p id="wrp-floor" className="wrp-floor">{t('Write at least {n} words to hand in.', { n: handInFloor })}</p>}
      </footer>
    </div>
  );
}

export function IeltsWritingSkeleton() {
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  return (
    <div className="rd-page wrp-page" aria-busy="true" aria-label={t('Loading the writing task')} {...pageAttributes}>
      <header className="rd-top"><span className="rd-sk rd-sk--dot" /><span className="rd-sk rd-sk--bar" /><span className="rd-sk rd-sk--dot" /></header>
      <main className="wrp-body"><span className="rd-sk wrp-sk-task" /><span className="rd-sk wrp-sk-paper" /></main>
    </div>
  );
}
