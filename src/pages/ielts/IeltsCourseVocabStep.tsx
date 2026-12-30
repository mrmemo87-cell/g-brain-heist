import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import '../../styles/ielts-course.css';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { playBrandSound } from '../../native/effects/brandSounds';
import { IeltsHabitCelebration, useIeltsCourseHabit } from '../../components/ielts/IeltsCourseHabit';
import {
  IELTS_COURSE_VOCAB_ROUTE,
  fetchIeltsVocabStep,
  ieltsCourseUnitRoute,
  ieltsVocabStepRoute,
  submitIeltsVocabStep,
  type IeltsVocabQuestion,
  type IeltsVocabResult,
  type IeltsVocabStep,
} from '../../../services/ieltsCourseService';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';

const TFNG = ['TRUE', 'FALSE', 'NOT GIVEN'];

/** Split the step text into the LEARN FIRST box, its worked example and the reading passage. */
export function splitVocabPassage(raw: string | null | undefined) {
  const text = (raw ?? '').replace(/\r\n/g, '\n');
  const [learnPart, ...rest] = text.split(/\n\s*(?:- ){5,}-?\s*\n/);
  const passagePart = rest.join('\n').trim();
  const learnLines = (learnPart ?? '').trim();
  const head = /^LEARN FIRST:\s*(.+)$/m.exec(learnLines);
  const withoutHead = head ? learnLines.replace(head[0], '').trim() : learnLines;
  const [body, example] = withoutHead.split(/\n\s*WORKED EXAMPLE\s*\n/);
  const passageHead = /^THE PASSAGE:\s*(.+)$/m.exec(passagePart);
  const passageBody = passageHead ? passagePart.replace(passageHead[0], '').trim() : passagePart;
  return {
    learnTitle: head?.[1]?.trim() ?? null,
    learnBody: (body ?? '').trim(),
    example: example?.trim() ?? null,
    passageTitle: passageHead?.[1]?.trim() ?? null,
    passage: passageBody ? passageBody.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean) : [],
  };
}

/** Self-paced learners have no teacher: drop instructions that address one. */
export const learnerInstructions = (text: string | null | undefined) =>
  (text ?? '').split(/(?<=\.)\s+/).filter((sentence) => !/\bteacher\b/i.test(sentence)).join(' ').trim();

const optionLabel = (q: IeltsVocabQuestion, value: string) =>
  q.options?.find((o) => o.value === value)?.label ?? value;

/**
 * One step of a vocabulary lesson in the course's vocabulary path: LEARN FIRST, the passage, six questions,
 * then instant marking with an explanation for every answer. Practice only, never a band.
 */
const IeltsCourseVocabStep: React.FC = () => {
  const navigate = useNavigate();
  const { code = '' } = useParams();
  const { t } = useIeltsLocale();
  const [step, setStep] = useState<IeltsVocabStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<IeltsVocabResult | null>(null);
  const [busy, setBusy] = useState(false);
  const { habit, refresh: refreshHabit } = useIeltsCourseHabit();
  const [xpGained, setXpGained] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await fetchIeltsVocabStep(code);
      setStep(next);
      setResult(next.result);
      setAnswers(next.result?.answers ?? {});
    } catch {
      setError(t('This step could not load.'));
    }
  }, [code]);

  useEffect(() => { setStep(null); setResult(null); setAnswers({}); setXpGained(null); void load(); }, [load]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [code]);

  const parts = useMemo(() => splitVocabPassage(step?.passage), [step?.passage]);
  const answered = step ? step.questions.filter((q) => (answers[q.id] ?? '').trim()).length : 0;
  const outcome = (id: string) => result?.outcomes.find((o) => o.id === id);

  const submit = async () => {
    if (!step) return;
    setBusy(true);
    setError(null);
    try {
      const before = habit?.today_xp ?? null;
      const marked = await submitIeltsVocabStep(step.code, answers);
      setResult(marked);
      // Finishing the unit gets the celebration; otherwise a chime for a good score or a gentle boop.
      playBrandSound(marked.unit_completed ? 'lessonComplete' : marked.total > 0 && marked.score / marked.total >= 0.6 ? 'correct' : 'wrong');
      void refreshHabit().then((after) => {
        if (after && before !== null) setXpGained(Math.max(after.today_xp - before, 0));
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError(t('Your answers could not be marked.'));
    } finally {
      setBusy(false);
    }
  };

  const tryAgain = () => { setResult(null); setAnswers({}); setXpGained(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const unitRoute = step ? ieltsCourseUnitRoute(step.unit_id) : IELTS_COURSE_VOCAB_ROUTE;
  const isCheck = step?.purpose === 'independent_check';

  return (
    <IeltsStudentShell focus={{ label: t(step ? 'Back to the lesson' : 'Vocabulary path'), to: unitRoute }}>
      <div className="ic-page ic-page--embedded" style={{ ['--tone' as string]: '#047857', ['--soft' as string]: '#ECFDF5' } as React.CSSProperties}>
        <main className="ic-main">
          <IeltsHabitCelebration habit={result ? habit : null} />
          {error && (
            <div className="ic-notice ic-notice--error" role="alert">
              <b>{error}</b>
              <button type="button" className="ic-btn ic-btn--ghost" onClick={() => void load()}>{t('Try again')}</button>
            </div>
          )}

          {!step && !error && <div className="ic-skeleton" style={{ height: 260 }} aria-busy="true" />}

          {step && (
            <>
              <header className="iv-head">
                <p className="ic-eyebrow"><span {...ENGLISH_CONTENT}>{step.unit_title}</span> · {t('Step {n} of {total}', { n: step.step, total: step.steps })}{isCheck ? ` · ${t('mixed check')}` : ''}</p>
                <h1 {...ENGLISH_CONTENT}>{step.title}</h1>
                <div className="iv-dots" aria-hidden="true">
                  {Array.from({ length: step.steps }).map((_, i) => (
                    <span key={i} className={i + 1 < step.step ? 'is-done' : i + 1 === step.step ? 'is-now' : ''} />
                  ))}
                </div>
                <div className="iv-meta">
                  {step.minutes ? <span>{t('about {n} min', { n: step.minutes })}</span> : null}
                  <span>{t('Questions: {n}', { n: step.questions.length })}</span>
                  {step.display_code ? <span>{step.display_code}</span> : null}
                </div>
              </header>

              {result && (
                <section className="iv-score" role="status" aria-live="polite">
                  <p className="ic-eyebrow ic-eyebrow--light">{t('Your practice score')}</p>
                  <span className="iv-score-num" dir="ltr">{result.score}/{result.total}</span>
                  {xpGained !== null && (
                    <span className="iv-xp" aria-label={xpGained > 0 ? t('{n} XP earned', { n: xpGained }) : t('XP already earned for this step today')}>
                      {xpGained > 0 ? <span dir="ltr">+{xpGained} XP</span> : t('XP already earned today')}{habit ? <> · {t('Streak: {n}', { n: habit.streak })}</> : null}
                    </span>
                  )}
                  <h2>{t(result.score === result.total ? 'Perfect. Every answer right.' : result.score >= Math.ceil(result.total * 0.66) ? 'Strong work.' : 'Good effort. Read the explanations below.')}</h2>
                  <p>{t('Each answer is explained below. This is a practice score, not an IELTS band.')}</p>
                </section>
              )}

              {!result && (
                <p className="ic-muted" {...ENGLISH_CONTENT}>{learnerInstructions(step.instructions)}</p>
              )}

              {(parts.learnTitle || parts.learnBody) && (
                <section className="iv-learn" aria-labelledby="iv-learn-title">
                  <p className="ic-eyebrow" style={{ color: '#b45309' }}>{t('Learn first')}</p>
                  {parts.learnTitle ? <h2 id="iv-learn-title" {...ENGLISH_CONTENT}>{parts.learnTitle}</h2> : <h2 id="iv-learn-title">{t('Before you start')}</h2>}
                  {parts.learnBody && <p {...ENGLISH_CONTENT}>{parts.learnBody}</p>}
                  {parts.example && (
                    <div className="iv-example">
                      <p className="ic-eyebrow" style={{ color: '#b45309' }}>{t('Worked example')}</p>
                      <p {...ENGLISH_CONTENT}>{parts.example}</p>
                    </div>
                  )}
                </section>
              )}

              {parts.passage.length > 0 && (
                <section className="iv-passage" aria-labelledby="iv-passage-title">
                  <details open={!result}>
                    <summary id="iv-passage-title">{t('The passage')}{parts.passageTitle ? <>: <span {...ENGLISH_CONTENT}>{parts.passageTitle}</span></> : null}</summary>
                    <div style={{ display: 'grid', gap: '.7rem', marginTop: '.7rem' }} {...ENGLISH_CONTENT}>
                      {parts.passage.map((p, i) => <p key={i}>{p}</p>)}
                    </div>
                  </details>
                </section>
              )}

              <section className="iv-questions" aria-label={t('Questions')}>
                {step.questions.map((q, i) => {
                  const out = outcome(q.id);
                  const picked = answers[q.id] ?? '';
                  const options = q.options && q.options.length ? q.options : q.answer_format === 'text' ? null : TFNG.map((v) => ({ value: v, label: v }));
                  const key = out?.accepted_answers ?? [];
                  return (
                    <article key={q.id} className={`iv-q${out ? (out.correct ? ' iv-q--right' : ' iv-q--wrong') : ''}`}>
                      <div className="iv-q-prompt"><span className="iv-q-num" aria-hidden="true">{i + 1}</span><span {...ENGLISH_CONTENT}>{q.prompt}</span></div>
                      {options ? (
                        <div className="iv-options" role="radiogroup" aria-label={t('Question {n}', { n: i + 1 })} {...ENGLISH_CONTENT}>
                          {options.map((o) => {
                            const isPicked = picked === o.value;
                            const isKey = Boolean(out) && key.some((k) => k.toLowerCase() === o.value.toLowerCase());
                            const cls = out ? (isKey ? ' is-key' : isPicked ? ' is-miss' : '') : isPicked ? ' is-picked' : '';
                            return (
                              <button key={o.value} type="button" role="radio" aria-checked={isPicked} disabled={Boolean(result)}
                                className={`iv-option${cls}`} onClick={() => setAnswers((a) => ({ ...a, [q.id]: o.value }))}>
                                {o.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <input className="iv-input" type="text" inputMode="text" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                          aria-label={t('Answer to question {n}', { n: i + 1 })} lang="en" dir="ltr" value={picked} disabled={Boolean(result)} maxLength={120}
                          onChange={(e) => { const value = e.target.value; setAnswers((a) => ({ ...a, [q.id]: value })); }} />
                      )}
                      {out && (
                        <div className="iv-feedback">
                          {out.correct
                            ? <b className="iv-ok">{t('Correct')}</b>
                            : <b className="iv-no">{t(out.response_state === 'unanswered' ? 'Not answered.' : 'Not quite.')} {t('Answer:')} <span {...ENGLISH_CONTENT}>{key.map((k) => optionLabel(q, k)).join(' / ')}</span></b>}
                          {result?.explanations[q.id] && <span {...ENGLISH_CONTENT}>{result.explanations[q.id]}</span>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>

              {!result ? (
                <div className="iv-actions">
                  <button type="button" className="ic-btn ic-btn--primary ic-btn--block" disabled={busy || answered === 0} onClick={() => void submit()}>
                    {busy ? t('Marking…') : <>{t('Check my answers')} <span dir="ltr">({answered}/{step.questions.length})</span></>}
                  </button>
                  {answered < step.questions.length && answered > 0 && <p className="iv-note">{t('You can check with gaps; unanswered questions count as wrong.')}</p>}
                </div>
              ) : (
                <div className="iv-actions">
                  {result.unit_completed ? (
                    <button type="button" className="ic-btn ic-btn--primary ic-btn--block ic-btn--glow" onClick={() => navigate(unitRoute)}>{t('Lesson complete: see your medal')} <span aria-hidden="true" className="ielts-go">→</span></button>
                  ) : step.next_code ? (
                    <button type="button" className="ic-btn ic-btn--primary ic-btn--block" onClick={() => navigate(ieltsVocabStepRoute(step.next_code as string))}>{t('Next step')} <span aria-hidden="true" className="ielts-go">→</span></button>
                  ) : (
                    <button type="button" className="ic-btn ic-btn--primary ic-btn--block" onClick={() => navigate(unitRoute)}>{t('Back to the lesson')} <span aria-hidden="true" className="ielts-go">→</span></button>
                  )}
                  <button type="button" className="ic-btn ic-btn--ghost ic-btn--block" onClick={tryAgain}>{t('Try this step again')}</button>
                  <p className="iv-note">{t('Practice only. Brains Heist does not turn these scores into an IELTS band.')}</p>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </IeltsStudentShell>
  );
};

export default withIeltsLocale(IeltsCourseVocabStep);
