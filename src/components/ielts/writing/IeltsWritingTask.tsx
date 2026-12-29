import React, { useEffect, useState } from 'react';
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
export default function IeltsWritingTask(props: Props) {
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
    <div className="rd-page wr-page" data-ielts-writing-task="">
      <header className="rd-top">
        <button type="button" className="rd-icon-btn" onClick={onExit} aria-label={exitLabel} title={exitLabel}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <p className="ls-title notranslate"><span className="wr-kicker">{kicker}</span>{title}</p>
        <span className="ls-count wr-clock" aria-label={`Time spent ${elapsed}`}>{elapsed}</span>
      </header>

      <main className="wr-body">
        <section className={'wr-task' + (taskOpen ? ' is-open' : ' is-folded') + (hasFigure ? ' has-figure' : '')} aria-label="Task">
          <button type="button" className="wr-task-head" onClick={() => setTaskOpen((v) => !v)} aria-expanded={taskOpen}>
            <span>The task</span>
            <span className="wr-task-toggle">{taskOpen ? 'Fold' : hasFigure ? 'Show the chart' : 'Show'}
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
            </span>
          </button>
          <div className="wr-task-in">
            {scope && <p className="wr-scope">{scope}</p>}
            <div ref={promptRef} className="wr-prompt ielts-question notranslate" lang="en" translate="no">
              <p>{promptText}</p>
              {chart}
              {promptFigure && (
                <div className="wr-ascii" tabIndex={0} role="region" aria-label="Data for this task (scroll sideways)">
                  <pre>{promptFigure}</pre>
                </div>
              )}
            </div>
            {tips.length > 0 && (
              <details className="wr-tips">
                <summary>Before you write</summary>
                <ul>{tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
              </details>
            )}
          </div>
        </section>

        <section className="wr-paper" aria-label={`Your ${kind}`}>
          {notice}
          <label className="rd-sr" htmlFor="wr-editor">Your {kind}</label>
          <textarea
            id="wr-editor"
            ref={editorRef}
            className="wr-editor notranslate"
            lang="en"
            value={answer}
            onChange={(e) => onAnswer(e.target.value)}
            placeholder={`Start your ${kind} here.`}
            spellCheck={false}
            autoCapitalize="sentences"
            autoCorrect="off"
          />
          {answer.trim().length > 0 && (
            <button type="button" className={'wr-clear' + (clearArmed ? ' is-armed' : '')} onClick={() => { if (clearArmed) { onAnswer(''); setClearArmed(false); } else setClearArmed(true); }}>
              {clearArmed ? 'Tap again to delete everything' : 'Start again'}
            </button>
          )}
        </section>
      </main>

      <footer className="ls-foot wr-foot">
        <div className={'wr-words' + (reached ? ' is-reached' : '')} role="status" aria-label={`${wordCount} words of at least ${minWords}`}>
          <div className="wr-words-top"><b>{wordCount}</b><span>/ {minWords} words</span></div>
          <div className="wr-words-track"><span style={{ width: `${share * 100}%` }} /></div>
        </div>
        <button type="button" className={'rd-btn rd-btn--go' + (submitting ? ' is-busy' : '')} onClick={onSubmit} disabled={!canHandIn} aria-busy={submitting} aria-describedby={wordCount < handInFloor ? 'wr-floor' : undefined}>
          <span>{submitting ? 'Sending…' : 'Hand in'}</span>
        </button>
        {wordCount < handInFloor && <p id="wr-floor" className="wr-floor">Write at least {handInFloor} words to hand in.</p>}
      </footer>
    </div>
  );
}

export function IeltsWritingSkeleton() {
  return (
    <div className="rd-page wr-page" aria-busy="true" aria-label="Loading the writing task">
      <header className="rd-top"><span className="rd-sk rd-sk--dot" /><span className="rd-sk rd-sk--bar" /><span className="rd-sk rd-sk--dot" /></header>
      <main className="wr-body"><span className="rd-sk wr-sk-task" /><span className="rd-sk wr-sk-paper" /></main>
    </div>
  );
}
