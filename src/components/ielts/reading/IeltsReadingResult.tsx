import React, { useState } from 'react';
import type { PassageParagraph } from '../../../lib/ieltsReadingEvidence';
import { evidenceQuote, findEvidenceSentence, sentenceText } from '../../../lib/ieltsReadingEvidence';
import { ENGLISH_CONTENT, useIeltsLocale, useLocaleAttributes } from '../../../i18n/ielts/IeltsLocaleContext';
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
  const { t } = useIeltsLocale();
  const [open, setOpen] = useState(startOpen);
  const proofIndex = findEvidenceSentence(paragraphs, item.explanation);
  const proof = sentenceText(paragraphs, proofIndex);
  // "B: the quoted words" only repeats the highlighted sentence: say where the proof is instead.
  const letter = proof ? evidenceQuote(item.explanation)?.paragraph ?? null : null;
  const why = letter ? t('The proof is in paragraph {letter}.', { letter }) : item.explanation;
  const proofNote = proofIndex === null || markedProof === undefined ? null : markedProof === proofIndex ? t('You marked this sentence. The proof was right; read it once more against the question.') : t('You marked a different sentence.');
  return (
    <li className="rdr-card">
      <p className="rdr-card-kicker">{t('Question {n} · {type}', { n, type: item.typeLabel })}</p>
      <h3 className="rdr-card-q notranslate" {...ENGLISH_CONTENT}>{item.body}</h3>
      <p className="rdr-chips">
        <span className="rdr-chip rdr-chip--you">{t('You:')} {item.yourAnswer ? <b className="notranslate" {...ENGLISH_CONTENT}>{item.yourAnswer}</b> : <b>{t('no answer')}</b>}</span>
        {item.correctAnswer && <span className="rdr-chip rdr-chip--key">{t('Answer:')} <b className="notranslate" {...ENGLISH_CONTENT}>{item.correctAnswer}</b></span>}
      </p>
      {!(proof || why) ? null : open ? (
        <>
          {proof && <blockquote className="rdr-quote notranslate" {...ENGLISH_CONTENT}>{proof}</blockquote>}
          {proofNote && <p className="rdr-note">{proofNote}</p>}
          {why && (letter ? <p className="rdr-why">{why}</p> : <p className="rdr-why notranslate" {...ENGLISH_CONTENT}>{why}</p>)}
        </>
      ) : (
        <button type="button" className="rdr-more" onClick={() => setOpen(true)}>{t('Show me why')}</button>
      )}
    </li>
  );
}

/** The Reading result (IELTS Visual & UX Bible §16): the score, one next step, then each mistake with its proof. */
export default function IeltsReadingResult({ title, correct, total, warning, note, nextLabel, onNext, items, paragraphs, proofs, children, footer }: Props) {
  const { t } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  const wrong = Math.max(total - correct, 0);
  const share = total > 0 ? correct / total : 0;
  const headline = warning ?? (total === 0 ? t('Handed in.') : wrong === 0 ? t('All {total} right.', { total }) : correct === 0 ? t('None right yet. {wrong} to look at.', { wrong }) : t('{correct} right. {wrong} to look at.', { correct, wrong }));
  const mistakes = (items ?? []).map((item, i) => ({ item, n: i + 1 })).filter((x) => !x.item.isCorrect);
  const rights = (items ?? []).map((item, i) => ({ item, n: i + 1 })).filter((x) => x.item.isCorrect);
  return (
    <div className="rdr-page" data-ielts-reading-result="" {...pageAttributes}>
      <header className="rdr-hero">
        <div className="rdr-score">
          <svg role="img" aria-label={t('{correct} of {total} correct', { correct, total })} width="92" height="92" viewBox="0 0 92 92">
            <circle cx="46" cy="46" r={R} fill="none" className="rdr-ring-track" strokeWidth="9" />
            <circle cx="46" cy="46" r={R} fill="none" className="rdr-ring" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - share)} transform="rotate(-90 46 46)" />
            <text x="46" y="54" textAnchor="middle" className="rdr-ring-text">{correct}/{total}</text>
          </svg>
          <div>
            <p className="rdr-kicker">{title}</p>
            <h1 className="rdr-headline">{headline}</h1>
            <p className="rdr-sub">{note}</p>
          </div>
        </div>
        <button type="button" className="rdr-next" onClick={onNext}>
          {nextLabel}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </header>

      <main className="rdr-main">
        {children}
        {items && items.length > 0 && (
          <section aria-labelledby="rdr-mistakes">
            <div className="rdr-section-head">
              <h2 id="rdr-mistakes">{mistakes.length === 0 ? t('No mistakes') : mistakes.length === 1 ? t('Your one mistake') : t('Your {n} mistakes', { n: mistakes.length })}</h2>
              <span className="rdr-strip" role="img" aria-label={t('Right: {right}. Wrong: {wrong}.', { right: rights.map((x) => x.n).join(', ') || t('none'), wrong: mistakes.map((x) => x.n).join(', ') || t('none') })}>
                {items.map((item) => <span key={item.id} className={item.isCorrect ? 'is-right' : 'is-wrong'} />)}
              </span>
            </div>
            {mistakes.length > 0 && (
              <ol className="rdr-list">
                {mistakes.map(({ item, n }, i) => <Mistake key={item.id} item={item} n={n} paragraphs={paragraphs} markedProof={proofs[item.id]} startOpen={i === 0} />)}
              </ol>
            )}
            {rights.length > 0 && (
              <details className="rdr-rights">
                <summary>{t('What you got right ({n})', { n: rights.length })}</summary>
                <ol>
                  {rights.map(({ item, n }) => <li key={item.id}><span>{t('Question {n}', { n })}</span><b className="notranslate" {...ENGLISH_CONTENT}>{item.correctAnswer}</b></li>)}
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
