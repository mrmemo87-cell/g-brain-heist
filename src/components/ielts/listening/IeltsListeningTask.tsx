import React from 'react';
import type { ListeningPlayerPresentation } from '../../../lib/ieltsListeningPlayer';
import '../../../styles/ielts-reading.css';
import { ENGLISH_CONTENT, useIeltsLocale, useLocaleAttributes } from '../../../i18n/ielts/IeltsLocaleContext';
import '../../../styles/ielts-listening.css';

export interface ListeningTaskQuestion { id: number; number: number; body: string; options: string[] }

type Props = {
  title: React.ReactNode;
  /** The player: what the button does and says comes from the single-play rules, never from this screen. */
  player: ListeningPlayerPresentation;
  playing: boolean;
  currentTime: number;
  duration: number;
  onPlay: () => void;
  /** The <audio> element, or null when the set has no usable recording. */
  audio: React.ReactNode | null;
  instructions: React.ReactNode;
  example?: { prompt: string; answer: string } | null;
  sections: string[];
  section: number;
  onSection: (index: number) => void;
  rangeLabel: string;
  questions: ListeningTaskQuestion[];
  answers: Record<number, string>;
  answered: number;
  total: number;
  onAnswer: (questionId: number, answer: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  exitLabel: string;
  onExit: () => void;
  notice?: React.ReactNode;
  prompt?: React.ReactNode;
};

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Listening practice (IELTS Visual & UX Bible §16.2): the player stays pinned at the top while the questions scroll,
 * and the hand-in bar stays at the bottom with the count of answers.
 */
export default function IeltsListeningTask(props: Props) {
  const { title, player, playing, currentTime, duration, onPlay, audio, instructions, example, sections, section, onSection, rangeLabel, questions, answers, answered, total, onAnswer, onSubmit, submitting, exitLabel, onExit, notice, prompt } = props;
  const { t, known } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  const share = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const lastSection = section >= sections.length - 1;
  const state = player.icon === '✓' ? 'done' : playing ? 'playing' : player.action === 'resume' ? 'paused' : 'ready';
  return (
    <div className="rd-page ls-page" data-ielts-listening-task="" {...pageAttributes}>
      <header className="rd-top">
        <button type="button" className="rd-icon-btn" onClick={onExit} aria-label={exitLabel} title={exitLabel}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <p className="ls-title notranslate" {...ENGLISH_CONTENT}>{title}</p>
        <span className="ls-count" dir="ltr" aria-label={t('{answered} of {total} answered', { answered, total })}>{answered}/{total}</span>
      </header>

      <section className={`ls-player is-${state}`} aria-label={t('Recording')}>
        {audio ? (
          <>
            <button type="button" className="ls-play" onClick={onPlay} disabled={!player.enabled} data-audio-action={player.action} aria-label={known(player.ariaLabel)}>
              {state === 'done' ? (
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
              ) : state === 'playing' ? (
                <span className="ls-bars" aria-hidden="true"><i /><i /><i /><i /></span>
              ) : (
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" /></svg>
              )}
            </button>
            <div className="ls-meter">
              <div className="ls-time" dir="ltr"><b>{clock(currentTime)}</b>{duration > 0 && <span> / {clock(duration)}</span>}</div>
              <div className="ls-track" role="progressbar"  aria-label={t('Recording progress')} dir="ltr" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}><span style={{ width: `${share * 100}%` }} /></div>
              <p className="ls-msg" role="status" aria-live="polite">{known(player.message)}</p>
            </div>
            {audio}
          </>
        ) : (
          <div className="ls-missing" role="alert">
            <b>{t('Audio Not Available')}</b>
            <span>{t('The recording for this task has not been uploaded yet. Go back and choose another task, or tell us from your Account page.')}</span>
          </div>
        )}
      </section>

      <main className="ls-body">
        {notice}
        <div className="ls-brief">
          <p>{instructions}</p>
          {example && <p className="ls-example"><span>{t('Example')}</span><span {...ENGLISH_CONTENT}><b>{example.prompt}</b>: {example.answer}</span></p>}
        </div>
        {sections.length > 1 && (
          <div className="ls-tabs" role="tablist" aria-label={t('Sections')}>
            {sections.map((label, i) => (
              <button key={i} type="button" role="tab" aria-selected={i === section} className={'ls-tab' + (i === section ? ' is-on' : '')} onClick={() => onSection(i)}>{label}</button>
            ))}
          </div>
        )}
        <div className="ls-range"><h1>{t('{section} Questions', { section: sections[section] })}</h1><span>{rangeLabel}</span></div>
        <ol className="ls-list">
          {questions.map((q) => {
            const value = answers[q.id] ?? '';
            return (
              <li key={q.id} className={'ls-q' + (String(value).trim() ? ' is-answered' : '')}>
                <span className="ls-num" aria-hidden="true">{q.number}</span>
                <div className="ls-q-in">
                  <p className="ls-q-text ielts-question notranslate" {...ENGLISH_CONTENT} id={`ls-q-${q.id}`}>{q.body}</p>
                  {q.options.length > 0 ? (
                    <div className="rd-options" role="radiogroup" aria-labelledby={`ls-q-${q.id}`} {...ENGLISH_CONTENT}>
                      {q.options.map((option, i) => (
                        <button key={option} type="button" role="radio" aria-checked={value === option} className={'rd-option notranslate' + (value === option ? ' is-on' : '')} onClick={() => onAnswer(q.id, option)}>
                          <span className="rd-badge" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                          <span>{option}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <label className="rd-write">
                      <span className="rd-sr">{t('Answer to question {n}', { n: q.number })}</span>
                      <input type="text" dir="ltr" lang="en" value={value} onChange={(e) => onAnswer(q.id, e.target.value)} placeholder={t('Type your answer')} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" />
                    </label>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {prompt}
      </main>

      <footer className="ls-foot">
        {section > 0 && <button type="button" className="rd-btn rd-btn--ghost" onClick={() => onSection(section - 1)}>{t('Back')}</button>}
        {lastSection ? (
          <button type="button" className={'rd-btn rd-btn--go' + (submitting ? ' is-busy' : '')} onClick={onSubmit} disabled={submitting} aria-busy={submitting}>
            <span>{submitting ? t('Marking your answers…') : t('Hand in · {answered} of {total} answered', { answered, total })}</span>
          </button>
        ) : (
          <button type="button" className="rd-btn rd-btn--next" onClick={() => onSection(section + 1)}>{t('Next section')}</button>
        )}
      </footer>
    </div>
  );
}

export function IeltsListeningSkeleton() {
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  return (
    <div className="rd-page ls-page" aria-busy="true" aria-label={t('Loading the listening task')} {...pageAttributes}>
      <header className="rd-top"><span className="rd-sk rd-sk--dot" /><span className="rd-sk rd-sk--bar" /><span className="rd-sk rd-sk--dot" /></header>
      <div className="ls-player"><span className="rd-sk ls-sk-play" /><div className="ls-meter"><span className="rd-sk rd-sk--line" style={{ width: '35%' }} /><span className="rd-sk rd-sk--bar" style={{ flex: 'none' }} /></div></div>
      <main className="ls-body">{[0, 1, 2].map((i) => <span key={i} className="rd-sk ls-sk-q" />)}</main>
    </div>
  );
}
