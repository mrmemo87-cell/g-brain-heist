import React, { useEffect, useState } from 'react';
import { ENGLISH_CONTENT, useIeltsLocale, useLocaleAttributes } from '../../../i18n/ielts/IeltsLocaleContext';
import type { IeltsMessageKey } from '../../../i18n/ielts/messages';
import '../../../styles/ielts-reading.css';
import '../../../styles/ielts-listening.css';
import '../../../styles/ielts-speaking.css';

export type SpeakingPhase = 'ready' | 'preparing' | 'recording' | 'recorded';

type Props = {
  kicker: string;
  title: React.ReactNode;
  scope?: string | null;
  prompt: string;
  cuePoints?: string[] | null;
  questions?: string[] | null;
  questionsHeading: string;
  phase: SpeakingPhase;
  prepSeconds: number;
  prepLabel: string;
  prepLeft: number;
  recorded: number;
  maxSeconds: number;
  minSeconds: number;
  /** Part 2: the recording stops at the exam's own two-minute limit. */
  stopsAsInExam: boolean;
  clock: (seconds: number) => string;
  onStart: () => void;
  onStop: () => void;
  onRedo: () => void;
  onSubmit: () => void;
  submitDisabled: boolean;
  submitting: boolean;
  submitLabel: string;
  /** The recording player, or the notice that this browser cannot play it back. */
  playback: React.ReactNode;
  micError?: string | null;
  submitError?: string | null;
  notes?: string[];
  exitLabel: string;
  onExit: () => void;
};

const TIPS: IeltsMessageKey[] = [
  'Speak clearly and at a natural pace',
  'Use a variety of vocabulary and grammatical structures',
  'Organize your ideas logically',
  "Don't worry about minor mistakes - fluency matters more",
  "Make sure you're in a quiet environment",
];

/**
 * Speaking practice (IELTS Visual & UX Bible §16.4): the cue card scrolls, and one dock at the bottom carries the
 * whole recording: start, the preparation countdown, the live recording, then listen back and hand in.
 */
export default function IeltsSpeakingTask(props: Props) {
  const { kicker, title, scope, prompt, cuePoints, questions, questionsHeading, phase, prepSeconds, prepLabel, prepLeft, recorded, maxSeconds, minSeconds, stopsAsInExam, clock, onStart, onStop, onRedo, onSubmit, submitDisabled, submitting, submitLabel, playback, micError, submitError, notes = [], exitLabel, onExit } = props;
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  const [redoArmed, setRedoArmed] = useState(false);
  const prepShare = prepSeconds > 0 ? Math.min(1, (prepSeconds - prepLeft) / prepSeconds) : 0;
  const recShare = maxSeconds > 0 ? Math.min(1, recorded / maxSeconds) : 0;
  const minShare = maxSeconds > 0 ? Math.min(1, minSeconds / maxSeconds) : 0;
  const reachedMin = recorded >= minSeconds;

  // Recording again throws the first take away, so it needs a second tap within a few seconds.
  useEffect(() => {
    if (!redoArmed) return undefined;
    const timer = window.setTimeout(() => setRedoArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [redoArmed]);
  useEffect(() => { if (phase !== 'recorded') setRedoArmed(false); }, [phase]);

  return (
    <div className="rd-page spk-page" data-ielts-speaking-task="" data-phase={phase} {...pageAttributes}>
      <header className="rd-top">
        <button type="button" className="rd-icon-btn" onClick={onExit} aria-label={exitLabel} title={exitLabel}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <p className="ls-title notranslate" {...ENGLISH_CONTENT}><span className="spk-kicker">{kicker}</span>{title}</p>
      </header>

      <main className="spk-body">
        <article className="spk-card" aria-label={t('Task')}>
          {scope && <p className="spk-scope notranslate" {...ENGLISH_CONTENT}>{scope}</p>}
          <p className="spk-prompt ielts-question notranslate" {...ENGLISH_CONTENT}>{prompt}</p>
          {cuePoints && cuePoints.length > 0 && (
            <div className="spk-block" {...ENGLISH_CONTENT}>
              {/* The words of the cue card itself: English in every language. */}
              <h2 className="notranslate">You should say:</h2>
              <ul className="spk-points notranslate">{cuePoints.map((point, i) => <li key={i}>{point}</li>)}</ul>
            </div>
          )}
          {questions && questions.length > 0 && (
            <div className="spk-block">
              <h2>{questionsHeading}</h2>
              <ol className="spk-questions notranslate" {...ENGLISH_CONTENT}>{questions.map((q, i) => <li key={i}><span aria-hidden="true">{i + 1}</span>{q}</li>)}</ol>
            </div>
          )}
        </article>
        <dl className="spk-times">
          {prepSeconds > 0 && <div><dt>{prepLabel}</dt><dd dir="ltr">{clock(prepSeconds)}</dd></div>}
          <div><dt>{t('Speak for at least')}</dt><dd dir="ltr">{clock(minSeconds)}</dd></div>
          <div><dt>{stopsAsInExam ? t('Stops, as in the exam, at') : t('Speaking time, up to')}</dt><dd dir="ltr">{clock(maxSeconds)}</dd></div>
        </dl>
        {notes.map((note) => <p key={note} className="spk-note">{note}</p>)}
        <details className="spk-tips">
          <summary>{t('Tips for Success')}</summary>
          <ul>{TIPS.map((tip) => <li key={tip}>{t(tip)}</li>)}</ul>
        </details>
      </main>

      <footer className={`spk-dock is-${phase}`}>
        {micError && <p className="spk-error" role="alert">{micError} {t('On a phone: tap the lock or site settings next to the address, allow the microphone, then press the button again.')}</p>}
        {phase === 'ready' && (
          <div className="spk-ready">
            <button type="button" className="spk-mic" onClick={onStart} aria-label={t('Start recording')}>
              <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" /></svg>
            </button>
            <div>
              <b>{t('Start recording')}</b>
              <span>{prepSeconds > 0 ? t('You get {time} to prepare, then recording starts by itself.', { time: clock(prepSeconds) }) : t('Recording starts as soon as you allow the microphone.')}</span>
            </div>
          </div>
        )}
        {phase === 'preparing' && (
          <div className="spk-live" role="timer" aria-live="off" aria-label={t('Preparation time left {time}', { time: clock(prepLeft) })}>
            <p className="spk-live-label">{t('Preparation Time')}</p>
            <p className="spk-live-time" dir="ltr">{clock(prepLeft)}</p>
            <div className="spk-track" dir="ltr"><span style={{ width: `${prepShare * 100}%` }} /></div>
            <p className="spk-live-msg">{t('Prepare your thoughts... Recording will start automatically.')}</p>
          </div>
        )}
        {phase === 'recording' && (
          <div className="spk-live">
            <p className="spk-live-label"><i className="spk-dot" aria-hidden="true" />{t('Recording in Progress')}</p>
            <p className="spk-live-time" dir="ltr" role="timer" aria-live="off" aria-label={t('Recorded {time}', { time: clock(recorded) })}>{clock(recorded)}</p>
            <div dir="ltr" className={'spk-track spk-track--rec' + (reachedMin ? ' is-reached' : '')}><span style={{ width: `${recShare * 100}%` }} /><i style={{ left: `${minShare * 100}%` }} aria-hidden="true" /></div>
            <p className="spk-live-msg">{stopsAsInExam ? t('Speak now! Recording will stop automatically at {time}, as in the exam.', { time: clock(maxSeconds) }) : t('Speak now! Recording will stop automatically at {time}.', { time: clock(maxSeconds) })} {reachedMin ? t('Minimum reached.') : t('Minimum recording required: {time}', { time: clock(minSeconds) })}</p>
            <button type="button" className="spk-stop" onClick={onStop}><i aria-hidden="true" />{t('Stop recording')}</button>
          </div>
        )}
        {phase === 'recorded' && (
          <div className="spk-done">
            <p className="spk-done-head"><b>{t('Your Recording')}</b><span>{t('Duration: {time}', { time: clock(recorded) })}</span></p>
            {playback}
            <p className="spk-done-rule">{t('Minimum {min} required • Max {max}', { min: clock(minSeconds), max: clock(maxSeconds) })}</p>
            {submitError && <p className="spk-error" role="alert">{submitError}</p>}
            <div className="spk-actions">
              <button type="button" className={'rd-btn rd-btn--ghost' + (redoArmed ? ' spk-armed' : '')} onClick={() => { if (redoArmed) { setRedoArmed(false); onRedo(); } else setRedoArmed(true); }} disabled={submitting}>
                {redoArmed ? t('Tap again to delete this take') : t('Re-record')}
              </button>
              <button type="button" className={'rd-btn rd-btn--go' + (submitting ? ' is-busy' : '')} onClick={onSubmit} disabled={submitDisabled} aria-busy={submitting}><span>{submitLabel}</span></button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}

export function IeltsSpeakingSkeleton() {
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  return (
    <div className="rd-page spk-page" aria-busy="true" aria-label={t('Loading the speaking task')} {...pageAttributes}>
      <header className="rd-top"><span className="rd-sk rd-sk--dot" /><span className="rd-sk rd-sk--bar" /></header>
      <main className="spk-body"><span className="rd-sk spk-sk-card" /><span className="rd-sk rd-sk--line" style={{ width: '60%' }} /></main>
      <footer className="spk-dock"><span className="rd-sk spk-sk-dock" /></footer>
    </div>
  );
}
