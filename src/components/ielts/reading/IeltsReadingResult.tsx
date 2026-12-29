import React, { useState } from 'react';
import type { PassageParagraph } from '../../../lib/ieltsReadingEvidence';
import { evidenceQuote, findEvidenceSentence, sentenceText } from '../../../lib/ieltsReadingEvidence';
import '../../../styles/ielts-reading.css';

export interface ReadingResultItem {
  id: number;
  body: string;
  typeLabel: string;
  yourAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string | null;
}

type Props = {
  title: React.ReactNode;
  correct: number;
  total: number;
  /** A line that replaces the headline when nothing or only part was answered on assigned work. */
  warning?: string | null;
  /** The governed line under the headline that says what this score is not. */
  note: string;
  nextLabel: string;
  onNext: () => void;
  /** Null when answers are not shown here (assigned work follows the teacher's settings). */
  items: ReadingResultItem[] | null;
  paragraphs: PassageParagraph[];
  proofs: Record<number, number>;
  /** Shown above the mistakes (assignment status). */
  children?: React.ReactNode;
  /** Shown after the mistakes (skills, Prime). */
  footer?: React.ReactNode;
};

const R = 38;
const C = 2 * Math.PI * R;

function Mistake({ item, n, paragraphs, markedProof, startOpen }: { item: ReadingResultItem; n: number; paragraphs: PassageParagraph[]; markedProof: number | undefined; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const proofIndex = findEvidenceSentence(paragraphs, item.explanation);
  const proof = sentenceText(paragraphs, proofIndex);
  // "B: the quoted words" only repeats the highlighted sentence: say where the proof is instead.
  const letter = proof ? evidenceQuote(item.explanation)?.paragraph ?? null : null;
  const why = letter ? `The proof is in paragraph ${letter}.` : item.explanation;
  const proofNote = proofIndex === null || markedProof === undefined ? null : markedProof === proofIndex ? 'You marked this sentence. The proof was right; read it once more against the question.' : 'You marked a different sentence.';
  return (
    <li className="rr-card">
      <p className="rr-card-kicker">Question {n} · {item.typeLabel}</p>
      <h3 className="rr-card-q notranslate" lang="en" translate="no">{item.body}</h3>
      <p className="rr-chips">
        <span className="rr-chip rr-chip--you">You: <b className="notranslate">{item.yourAnswer || 'no answer'}</b></span>
        {item.correctAnswer && <span className="rr-chip rr-chip--key">Answer: <b className="notranslate">{item.correctAnswer}</b></span>}
      </p>
      {open ? (
        <>
          {proof && <blockquote className="rr-quote notranslate" lang="en" translate="no">{proof}</blockquote>}
          {proofNote && <p className="rr-note">{proofNote}</p>}
          {why && <p className="rr-why notranslate" lang="en" translate="no">{why}</p>}
          {!proof && !item.explanation && <p className="rr-why">Read the question again next to the passage before you move on.</p>}
        </>
      ) : (
        <button type="button" className="rr-more" onClick={() => setOpen(true)}>Show me why</button>
      )}
    </li>
  );
}

/** The Reading result (IELTS Visual & UX Bible §16): the score, one next step, then each mistake with its proof. */
export default function IeltsReadingResult({ title, correct, total, warning, note, nextLabel, onNext, items, paragraphs, proofs, children, footer }: Props) {
  const wrong = Math.max(total - correct, 0);
  const share = total > 0 ? correct / total : 0;
  const headline = warning ?? (total === 0 ? 'Handed in.' : wrong === 0 ? `All ${total} right.` : correct === 0 ? `None right yet. ${wrong} to look at.` : `${correct} right. ${wrong} to look at.`);
  const mistakes = (items ?? []).map((item, i) => ({ item, n: i + 1 })).filter((x) => !x.item.isCorrect);
  const rights = (items ?? []).map((item, i) => ({ item, n: i + 1 })).filter((x) => x.item.isCorrect);
  return (
    <div className="rr-page" data-ielts-reading-result="">
      <header className="rr-hero">
        <div className="rr-score">
          <svg role="img" aria-label={`${correct} of ${total} correct`} width="92" height="92" viewBox="0 0 92 92">
            <circle cx="46" cy="46" r={R} fill="none" className="rr-ring-track" strokeWidth="9" />
            <circle cx="46" cy="46" r={R} fill="none" className="rr-ring" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - share)} transform="rotate(-90 46 46)" />
            <text x="46" y="54" textAnchor="middle" className="rr-ring-text">{correct}/{total}</text>
          </svg>
          <div>
            <p className="rr-kicker">{title}</p>
            <h1 className="rr-headline">{headline}</h1>
            <p className="rr-sub">{note}</p>
          </div>
        </div>
        <button type="button" className="rr-next" onClick={onNext}>
          {nextLabel}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </header>

      <main className="rr-main">
        {children}
        {items && items.length > 0 && (
          <section aria-labelledby="rr-mistakes">
            <div className="rr-section-head">
              <h2 id="rr-mistakes">{mistakes.length === 0 ? 'No mistakes' : mistakes.length === 1 ? 'Your one mistake' : `Your ${mistakes.length} mistakes`}</h2>
              <span className="rr-strip" role="img" aria-label={`Right: ${rights.map((x) => x.n).join(', ') || 'none'}. Wrong: ${mistakes.map((x) => x.n).join(', ') || 'none'}.`}>
                {items.map((item) => <span key={item.id} className={item.isCorrect ? 'is-right' : 'is-wrong'} />)}
              </span>
            </div>
            {mistakes.length > 0 && (
              <ol className="rr-list">
                {mistakes.map(({ item, n }, i) => <Mistake key={item.id} item={item} n={n} paragraphs={paragraphs} markedProof={proofs[item.id]} startOpen={i === 0} />)}
              </ol>
            )}
            {rights.length > 0 && (
              <details className="rr-rights">
                <summary>What you got right ({rights.length})</summary>
                <ol>
                  {rights.map(({ item, n }) => <li key={item.id}><span>Question {n}</span><b className="notranslate">{item.correctAnswer}</b></li>)}
                </ol>
              </details>
            )}
          </section>
        )}
        {footer}
      </main>
    </div>
  );
}
