import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PassageParagraph } from '../../../lib/ieltsReadingEvidence';
import '../../../styles/ielts-reading.css';

export interface ReadingTaskQuestion { id: number; body: string; question_type?: string | null; options: string[] }

const TYPE_LABELS: Record<string, string> = {
  true_false_ng: 'True · False · Not given',
  multiple_choice: 'Choose one answer',
  fill_blank: 'Write your answer',
};
const SIZES = ['s', 'm', 'l'] as const;
type TextSize = (typeof SIZES)[number];
const SIZE_KEY = 'bh_ielts_reading_text_size';

function readSize(): TextSize {
  try { const v = window.localStorage.getItem(SIZE_KEY); return (SIZES as readonly string[]).includes(v ?? '') ? (v as TextSize) : 'm'; } catch { return 'm'; }
}

type Props = {
  title: React.ReactNode;
  paragraphs: PassageParagraph[];
  questions: ReadingTaskQuestion[];
  index: number;
  answers: Record<number, string>;
  proofs: Record<number, number>;
  onAnswer: (answer: string) => void;
  onProof: (questionId: number, sentence: number | null) => void;
  onGo: (index: number) => void;
  onSubmit: () => void;
  submitting: boolean;
  exitLabel: string;
  onExit: () => void;
  notice?: React.ReactNode;
  prompt?: React.ReactNode;
};

/**
 * Reading practice (IELTS Visual & UX Bible §16): the passage stays on screen as tappable sentences, the question rides
 * on a sheet that folds away, and the learner can mark the sentence that proves the answer.
 */
export default function IeltsReadingTask({ title, paragraphs, questions, index, answers, proofs, onAnswer, onProof, onGo, onSubmit, submitting, exitLabel, onExit, notice, prompt }: Props) {
  const [open, setOpen] = useState(true);
  const [size, setSize] = useState<TextSize>(() => (typeof window === 'undefined' ? 'm' : readSize()));
  const question = questions[index];
  const answer = question ? (answers[question.id] ?? '') : '';
  const proof = question ? proofs[question.id] : undefined;
  const last = index === questions.length - 1;
  const answered = useMemo(() => questions.map((q) => String(answers[q.id] ?? '').trim().length > 0), [questions, answers]);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  // A new question opens the sheet again so the learner never hunts for it.
  useEffect(() => { setOpen(true); }, [index]);

  const nextSize = () => {
    const next = SIZES[(SIZES.indexOf(size) + 1) % SIZES.length];
    setSize(next);
    try { window.localStorage.setItem(SIZE_KEY, next); } catch { /* the choice lasts for this visit only */ }
  };

  if (!question) return null;
  const hasProof = proof !== undefined;
  const hint = hasProof
    ? 'Proof marked. Tap another sentence to change it.'
    : answer.trim()
      ? 'Now tap the sentence that proves it.'
      : 'Answer, then tap the sentence in the text that proves it.';

  return (
    <div className={`rd-page rd-size-${size}`} data-ielts-reading-task="">
      <header className="rd-top">
        <button type="button" className="rd-icon-btn" onClick={onExit} aria-label={exitLabel} title={exitLabel}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <ol className="rd-steps" aria-label="Questions">
          {questions.map((q, i) => (
            <li key={q.id}>
              <button
                type="button"
                className={'rd-step' + (i === index ? ' is-current' : '') + (answered[i] ? ' is-answered' : '')}
                aria-current={i === index ? 'step' : undefined}
                aria-label={`Question ${i + 1}${answered[i] ? ', answered' : ', not answered'}`}
                onClick={() => onGo(i)}
              />
            </li>
          ))}
        </ol>
        <button type="button" className="rd-icon-btn rd-aa" onClick={nextSize} aria-label="Change text size" title="Text size">Aa</button>
      </header>

      <main className="rd-body">
        <article className="rd-passage ielts-passage notranslate" lang="en" translate="no" aria-label="Passage">
          <p className="rd-kicker">{title}</p>
          {notice}
          {paragraphs.map((paragraph, p) => (
            <p key={p} className="rd-para">
              {paragraph.label && <span className="rd-letter" aria-hidden="true">{paragraph.label}</span>}
              {paragraph.sentences.map((sentence) => (
                <span
                  key={sentence.index}
                  role="button"
                  tabIndex={0}
                  className={'rd-sentence' + (proof === sentence.index ? ' is-proof' : '')}
                  aria-pressed={proof === sentence.index}
                  onClick={() => onProof(question.id, proof === sentence.index ? null : sentence.index)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onProof(question.id, proof === sentence.index ? null : sentence.index); } }}
                >
                  {sentence.text}{' '}
                </span>
              ))}
            </p>
          ))}
        </article>

        <section ref={sheetRef} className={'rd-sheet' + (open ? ' is-open' : ' is-folded')} aria-label={`Question ${index + 1} of ${questions.length}`}>
          <button type="button" className="rd-handle" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? 'Fold the question to read' : 'Open the question'}>
            <span aria-hidden="true" />
          </button>
          <div className="rd-sheet-in">
            <div className="rd-q-head">
              <span className="rd-q-count">Question {index + 1} of {questions.length}</span>
              <span className="rd-q-type">{TYPE_LABELS[String(question.question_type ?? '')] ?? (question.options.length ? 'Choose one answer' : 'Write your answer')}</span>
            </div>
            <h1 className="rd-q ielts-question notranslate" lang="en" translate="no">{question.body}</h1>
            <div className="rd-fold">
              {question.options.length > 0 ? (
                <div className={'rd-options' + (question.options.length <= 3 && question.options.every((o) => o.length <= 10) ? ' rd-options--row' : '')} role="radiogroup" aria-label="Answers">
                  {question.options.map((option, i) => (
                    <button key={option} type="button" role="radio" aria-checked={answer === option} className={'rd-option notranslate' + (answer === option ? ' is-on' : '')} onClick={() => onAnswer(option)}>
                      <span className="rd-badge" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                      <span>{option}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <label className="rd-write">
                  <span className="rd-sr">Your answer</span>
                  <input type="text" value={answer} onChange={(e) => onAnswer(e.target.value)} placeholder="Type your answer" autoComplete="off" autoCapitalize="none" spellCheck={false} />
                </label>
              )}
              <p className={'rd-proof' + (hasProof ? ' is-marked' : '')} role="status">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3 8-8" /><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" /></svg>
                <span>{hint}</span>
              </p>
              {prompt}
              <div className="rd-nav">
                <button type="button" className="rd-btn rd-btn--ghost" onClick={() => onGo(index - 1)} disabled={index === 0}>Back</button>
                {last ? (
                  <button type="button" className={'rd-btn rd-btn--go' + (submitting ? ' is-busy' : '')} onClick={onSubmit} disabled={submitting} aria-busy={submitting}>
                    <span>{submitting ? 'Marking your answers…' : 'Hand in'}</span>
                  </button>
                ) : (
                  <button type="button" className="rd-btn rd-btn--next" onClick={() => onGo(index + 1)}>Next question</button>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

/** The page's shape while it loads, so the screen does not jump when the passage arrives. */
export function IeltsReadingSkeleton() {
  return (
    <div className="rd-page" aria-busy="true" aria-label="Loading the reading task">
      <header className="rd-top"><span className="rd-sk rd-sk--dot" /><span className="rd-sk rd-sk--bar" /><span className="rd-sk rd-sk--dot" /></header>
      <main className="rd-body">
        <div className="rd-passage">
          {[92, 100, 96, 70, 0, 100, 94, 88, 60].map((w, i) => (w ? <span key={i} className="rd-sk rd-sk--line" style={{ width: `${w}%` }} /> : <span key={i} className="rd-sk-gap" />))}
        </div>
        <div className="rd-sheet is-open"><div className="rd-sheet-in"><span className="rd-sk rd-sk--line" style={{ width: '40%' }} /><span className="rd-sk rd-sk--title" /><span className="rd-sk rd-sk--opt" /><span className="rd-sk rd-sk--opt" /><span className="rd-sk rd-sk--opt" /></div></div>
      </main>
    </div>
  );
}
