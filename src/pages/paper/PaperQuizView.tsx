import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  blankQuestion,
  deletePaperQuiz,
  deletePaperResult,
  duplicatePaperQuiz,
  ensurePaperSheets,
  getPaperQuiz,
  LETTERS,
  listPaperClasses,
  listPaperResults,
  listPaperSheets,
  listPaperStudents,
  PAPER_MAX_OPTIONS,
  PAPER_MAX_QUESTIONS,
  PAPER_MIN_OPTIONS,
  paperErrorMessage,
  quizProblems,
  savePaperQuiz,
  savePaperResult,
  scoreAnswers,
  shapeAnswerKey,
  tidyQuestion,
  type PaperAnswer,
  type PaperClass,
  type PaperProfile,
  type PaperQuestion,
  type PaperQuiz,
  type PaperResult,
  type PaperStudent,
} from "../../../services/paperQuizService";
import { closePaperPrint, openPaperPrintWindow, openPaperReportWindow, renderPaperPrint, renderPaperReport, type PaperPrintMode } from "../../../services/paperQuizPrint";
import { clearPaperDraft, restorablePaperDraft, stashPaperDraft } from "../../lib/paperDraftStash";
import type { PaperNav } from "./PaperApp";
import { BubbleMeter, PenCircle, SheetFan } from "./PaperArt";

type Draft = { title: string; questions: PaperQuestion[]; keyOnly: boolean };
/** What would be saved for this draft: used to tell whether anything is unsaved. */
const tidyDraft = (d: Draft): Draft => ({ title: d.title, questions: d.questions.map(tidyQuestion), keyOnly: d.keyOnly });
const savedDraft = (q: PaperQuiz): Draft => ({ title: q.title, questions: q.questions, keyOnly: q.keyOnly });
const openDraft = (q: PaperQuiz): Draft => ({ title: q.title, questions: q.questions.length ? q.questions : [blankQuestion([])], keyOnly: q.keyOnly });
const same = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b);
/** Turns typed questions into answer-key rows: wording is kept, empty choices become their letter. */
const asAnswerKey = (questions: PaperQuestion[]): PaperQuestion[] => questions.map((q) => {
  if (!q.options.some((o) => o.trim())) return { ...q, options: [...LETTERS] };
  const t = tidyQuestion(q);
  return { ...t, text: q.text, options: t.options.map((o, k) => o || LETTERS[k]) };
});

const SIDES_KEY = "bh-paper-both-sides";
const readBothSides = (): boolean => { try { return localStorage.getItem(SIDES_KEY) === "1"; } catch { return false; } };

export default function PaperQuizView({ quizId, profile, nav }: { quizId: string; profile: PaperProfile; nav: PaperNav }) {
  const [quiz, setQuiz] = useState<PaperQuiz | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft>({ title: "", questions: [], keyOnly: false });
  const [cls, setCls] = useState<PaperClass | null>(null);
  const [classes, setClasses] = useState<PaperClass[]>([]);
  const [copyTo, setCopyTo] = useState("");
  const [students, setStudents] = useState<PaperStudent[]>([]);
  const [results, setResults] = useState<PaperResult[]>([]);
  const [printed, setPrinted] = useState(false);
  const [bothSides, setBothSides] = useState(readBothSides);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const [manual, setManual] = useState<PaperStudent | null>(null);
  // Set when unsaved typing was brought back: holds the saved version, so it can be put back.
  const [restored, setRestored] = useState<Draft | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef({ quiz, draft, dirty: false });
  const saveNow = useRef<() => void>(() => undefined);
  const deleted = useRef(false);

  useEffect(() => {
    (async () => {
      const q = await getPaperQuiz(quizId);
      setQuiz(q);
      if (!q) return;
      setDraft(openDraft(q));
      const [all, st, rs, sh] = await Promise.all([listPaperClasses(), listPaperStudents(q.classId), listPaperResults(q.id), listPaperSheets(q.id)]);
      setCls(all.find((c) => c.id === q.classId) ?? null);
      setClasses(all); setCopyTo(all.find((c) => c.id !== q.classId)?.id ?? "");
      setStudents(st); setResults(rs); setPrinted(sh.length > 0);
      // Typing from last time that never reached the server (closed tab, no connection).
      const kept = restorablePaperDraft(q.id, q, sh.length > 0);
      if (kept) { setDraft({ ...kept, keyOnly: kept.keyOnly === true }); setRestored(openDraft(q)); }
    })().catch((e) => setError(paperErrorMessage(e)));
    return () => clearTimeout(saveTimer.current);
  }, [quizId]);

  const dirty = useMemo(() => !!quiz && !same(savedDraft(quiz), tidyDraft(draft)), [quiz, draft]);

  // Save a few seconds after typing stops. Until that save lands, a copy stays on this device.
  useEffect(() => {
    if (!quiz || !dirty) return;
    // A new quiz opens with one empty question that nobody typed: nothing to keep or save yet. Without this,
    // that empty card was kept as "unsaved typing" and offered back as soon as the quiz opened.
    if (same(tidyDraft(openDraft(quiz)), tidyDraft(draft))) return;
    stashPaperDraft(quiz.id, quiz.updatedAt, tidyDraft(draft));
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void save(); }, 2500);
    return () => clearTimeout(saveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const save = async (): Promise<PaperQuiz | null> => {
    if (!quiz) return null;
    setSaving("saving"); setError("");
    try {
      const saved = await savePaperQuiz({ id: quiz.id, ...tidyDraft(draft) });
      setQuiz(saved);
      setSaving("saved");
      // Typing that arrived while this save was on its way is still unsaved: keep its copy.
      const now = live.current.draft;
      if (same(savedDraft(saved), tidyDraft(now))) clearPaperDraft(saved.id);
      else stashPaperDraft(saved.id, saved.updatedAt, tidyDraft(now));
      return saved;
    } catch (e) {
      setSaving("idle");
      setError(paperErrorMessage(e, "Your changes did not save. They are kept on this device: check your connection and they will save when you type again or reopen this quiz."));
      return null;
    }
  };

  // Leaving must not lose typing: save when the screen closes or the phone switches apps, and ask
  // before a tab with unsaved changes is closed.
  live.current = { quiz, draft, dirty };
  saveNow.current = () => { if (quiz && dirty) { clearTimeout(saveTimer.current); void save(); } };
  useEffect(() => {
    const onHidden = () => { if (document.visibilityState === "hidden") saveNow.current(); };
    const onPageHide = () => saveNow.current();
    const onClose = (event: BeforeUnloadEvent) => {
      if (!live.current.dirty) return;
      saveNow.current();
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onClose);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onClose);
      const { quiz: q, draft: d, dirty: unsaved } = live.current;
      if (!q || !unsaved || deleted.current) return;
      savePaperQuiz({ id: q.id, ...tidyDraft(d) }).then(() => clearPaperDraft(q.id)).catch(() => undefined);
    };
  }, []);

  if (quiz === undefined) return error ? <p className="pp-error">{error}</p> : <p className="pp-muted">Loading…</p>;
  if (!quiz) return <div className="pp-card"><p>This quiz was not found.</p><button className="pp-btn" onClick={() => nav.go({ name: "home" })}>Back</button></div>;

  const active = students.filter((s) => !s.removedAt);
  const resultBy = new Map(results.map((r) => [r.studentId, r]));
  const problems = quizProblems(tidyDraft(draft));
  const keyChoices = Math.max(PAPER_MIN_OPTIONS, ...draft.questions.map((q) => q.options.length));
  const others = classes.filter((c) => c.id !== quiz.classId);
  const locked = printed;

  const setQ = (i: number, patch: Partial<PaperQuestion>) =>
    setDraft((d) => ({ ...d, questions: d.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) }));
  const move = (i: number, by: number) => setDraft((d) => {
    const qs = [...d.questions]; const j = i + by;
    if (j < 0 || j >= qs.length) return d;
    [qs[i], qs[j]] = [qs[j], qs[i]];
    return { ...d, questions: qs };
  });

  const print = async (mode: PaperPrintMode) => {
    if (!cls) return;
    if (problems.length) { setError("Fix the items listed above before printing."); return; }
    if (mode !== "questions" && active.length === 0) { setError(`Add students to ${cls.name} first.`); return; }
    let win: Window;
    try { win = openPaperPrintWindow(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); return; }
    setBusy(true); setError("");
    try {
      const saved = dirty ? await save() : quiz;
      if (!saved) { closePaperPrint(win); return; }
      const sheets = mode === "questions" ? [] : await ensurePaperSheets(saved.id, active.map((s) => s.id));
      if (sheets.length) setPrinted(true);
      await renderPaperPrint(win, { mode, profile, cls, quiz: saved, students: active, sheets, questionCopies: active.length || 30, bothSides });
    } catch (e) {
      closePaperPrint(win);
      setError(paperErrorMessage(e, "The sheets could not be prepared. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const report = (slips: boolean) => {
    if (!cls) return;
    let win: Window;
    try { win = openPaperReportWindow(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); return; }
    setError("");
    renderPaperReport(win, { profile, cls, quiz, students, results, slips }).catch((e) => {
      closePaperPrint(win);
      setError(e instanceof Error && e.message ? e.message : "The report could not be prepared. Try again.");
    });
  };

  const markedCount = active.filter((s) => resultBy.has(s.id)).length;
  const average = results.length ? Math.round(results.reduce((sum, r) => sum + scoreAnswers(quiz.questions, r.answers).percent, 0) / results.length) : null;

  return (
    <div className="pp-stack">
      <button type="button" className="pp-back" onClick={() => cls ? nav.go({ name: "class", id: cls.id }) : nav.go({ name: "home" })}>‹ {cls?.name ?? "Back"}</button>

      <section className="pp-card">
        <div className="pp-title-row">
          <label htmlFor="pp-quiz-title" className="pp-sr">Quiz name</label>
          <input id="pp-quiz-title" className="pp-title-input" value={draft.title} maxLength={120} placeholder="Quiz name" onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <span className="pp-muted pp-small" role="status">{saving === "saving" ? "Saving…" : dirty ? "Unsaved changes" : saving === "saved" ? "Saved" : ""}</span>
        </div>
        {restored && <p className="pp-note" role="status">Your last changes had not been saved, so they were brought back from this device. Check them: they save by themselves. <button type="button" className="pp-inline" onClick={() => { setDraft(restored); setRestored(null); }}>Put the saved version back</button></p>}
        {locked && <p className="pp-note">Sheets are printed, so the number of questions and choices is fixed. You can still fix wording and correct answers: marks update by themselves. To change more, <button type="button" className="pp-inline" onClick={async () => { const copy = await duplicatePaperQuiz(quiz); nav.go({ name: "quiz", id: copy.id }); }}>make a copy</button>.</p>}

        <div className="pp-seg" role="group" aria-label="How the questions are given">
          <button type="button" aria-pressed={!draft.keyOnly} className={draft.keyOnly ? "" : "is-on"} onClick={() => setDraft({ ...draft, keyOnly: false })}>Type the questions here</button>
          <button type="button" aria-pressed={draft.keyOnly} className={draft.keyOnly ? "is-on" : ""} onClick={() => setDraft({ ...draft, keyOnly: true, questions: locked ? draft.questions : asAnswerKey(draft.questions) })}>Answer key only</button>
        </div>

        {draft.keyOnly ? (
          <>
            <p className="pp-muted">For a question paper you already have. Set how many questions it has, then fill in the right bubble for each one, like a student would.</p>
            <div className="pp-inline-form">
              <label htmlFor="pp-key-count">Questions</label>
              <select id="pp-key-count" disabled={locked} value={draft.questions.length} onChange={(e) => {
                const n = Number(e.target.value);
                const lost = draft.questions.slice(n).filter((q) => q.correct !== null || q.text.trim()).length;
                const last = draft.questions.length;
                if (lost && !window.confirm(n + 1 === last ? `Question ${last} and its answer will be removed. Continue?` : `Questions ${n + 1} to ${last} and their answers will be removed. Continue?`)) return;
                setDraft({ ...draft, questions: shapeAnswerKey(draft.questions, n, keyChoices) });
              }}>
                {Array.from({ length: PAPER_MAX_QUESTIONS }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </select>
              <label htmlFor="pp-key-choices">Choices</label>
              <select id="pp-key-choices" disabled={locked} value={keyChoices} onChange={(e) => setDraft({ ...draft, questions: shapeAnswerKey(draft.questions, draft.questions.length, Number(e.target.value)) })}>
                {[2, 3, 4].map((n) => <option key={n} value={n}>{n} (A to {LETTERS[n - 1]})</option>)}
              </select>
            </div>
            <ol className="pp-answer-grid" aria-label="Answer key">
              {draft.questions.map((q, i) => (
                <li key={q.id} className={q.correct === null ? "is-empty" : ""}>
                  <span className="pp-qnum">{String(i + 1).padStart(2, "0")}</span>
                  {q.options.map((_, k) => (
                    <button key={k} type="button" aria-pressed={q.correct === k} aria-label={`Question ${i + 1}: ${LETTERS[k]} is correct`}
                      className={`pp-bubble${q.correct === k ? " is-on is-right" : ""}`} onClick={() => setQ(i, { correct: k })}>{LETTERS[k]}</button>
                  ))}
                </li>
              ))}
            </ol>
            <p className="pp-muted pp-small">{draft.questions.filter((q) => q.correct !== null).length} of {draft.questions.length} answers set. Up to {PAPER_MAX_QUESTIONS} questions.</p>
          </>
        ) : (
        <>
        <ol className="pp-questions">
          {draft.questions.map((q, i) => (
            <li key={q.id} className="pp-question">
              <div className="pp-q-head">
                <b>Question {i + 1}</b>
                {!locked && (
                  <span className="pp-row-actions">
                    <button type="button" className="pp-inline" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move question ${i + 1} up`}>↑</button>
                    <button type="button" className="pp-inline" disabled={i === draft.questions.length - 1} onClick={() => move(i, 1)} aria-label={`Move question ${i + 1} down`}>↓</button>
                    <button type="button" className="pp-inline" disabled={draft.questions.length === 1} onClick={() => setDraft({ ...draft, questions: draft.questions.filter((_, j) => j !== i) })}>Delete</button>
                  </span>
                )}
              </div>
              <label htmlFor={`pp-q-${q.id}`} className="pp-sr">Question {i + 1} text</label>
              <textarea id={`pp-q-${q.id}`} rows={2} maxLength={1000} value={q.text} placeholder="Type the question" onChange={(e) => setQ(i, { text: e.target.value })} />
              <fieldset className="pp-options">
                <legend className="pp-small pp-muted">Choices · tap the letter of the correct one</legend>
                {q.options.map((opt, k) => (
                  <div key={k} className={`pp-option${q.correct === k ? " is-correct" : ""}`}>
                    <input type="radio" id={`pp-c-${q.id}-${k}`} name={`pp-c-${q.id}`} checked={q.correct === k} onChange={() => setQ(i, { correct: k })} />
                    <label htmlFor={`pp-c-${q.id}-${k}`} className="pp-letter">{LETTERS[k]}</label>
                    <label htmlFor={`pp-o-${q.id}-${k}`} className="pp-sr">Choice {LETTERS[k]}</label>
                    <input id={`pp-o-${q.id}-${k}`} value={opt} maxLength={300} placeholder={`Choice ${LETTERS[k]}`}
                      onChange={(e) => setQ(i, { options: q.options.map((o, m) => (m === k ? e.target.value : o)) })} />
                    {!locked && q.options.length > PAPER_MIN_OPTIONS && (
                      <button type="button" className="pp-inline" aria-label={`Remove choice ${LETTERS[k]}`}
                        onClick={() => setQ(i, { options: q.options.filter((_, m) => m !== k), correct: q.correct === k ? null : q.correct !== null && q.correct > k ? q.correct - 1 : q.correct })}>✕</button>
                    )}
                  </div>
                ))}
                {!locked && q.options.length < PAPER_MAX_OPTIONS && <button type="button" className="pp-inline" onClick={() => setQ(i, { options: [...q.options, ""] })}>+ Add choice</button>}
              </fieldset>
            </li>
          ))}
        </ol>
        {!locked && draft.questions.length < PAPER_MAX_QUESTIONS && (
          <button type="button" className="pp-btn" onClick={() => setDraft({ ...draft, questions: [...draft.questions, blankQuestion(draft.questions)] })}>+ Add question</button>
        )}
        <p className="pp-muted pp-small">Up to {PAPER_MAX_QUESTIONS} questions, 2 to 4 choices each. Empty extra choices are left off the sheet.</p>
        </>
        )}
      </section>

      <section className="pp-card">
        <h2>Print</h2>
        {problems.length > 0 ? (
          <ul className="pp-problems">{problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}{problems.length > 6 && <li>…and {problems.length - 6} more</li>}</ul>
        ) : (
          <p className="pp-muted">Every student in {cls?.name} gets a sheet with their name and a QR code. Reprinting gives the same sheets.</p>
        )}
        {problems.length === 0 && active.length > 0 && <SheetFan names={active.map((s) => s.fullName)} subtitle={`${cls?.name ?? ""} · ${draft.title || "Quiz"}`} />}
        <div className="pp-seg" role="group" aria-label="How your printer prints">
          {[false, true].map((both) => (
            <button key={String(both)} type="button" aria-pressed={bothSides === both} className={bothSides === both ? "is-on" : ""}
              onClick={() => { setBothSides(both); try { localStorage.setItem(SIDES_KEY, both ? "1" : "0"); } catch { /* remembered only for now */ } }}>
              {both ? "Both sides" : "One side"}</button>
          ))}
        </div>
        <p className="pp-muted pp-small">{bothSides
          ? "Each student starts on a new piece of paper, and answer sheets get their own, so some backs are left blank."
          : "Make sure two-sided printing is off on your printer, or two students will share one piece of paper."}</p>
        <div className="pp-print-options">
          {draft.keyOnly ? (
            <button type="button" className="pp-btn pp-btn-primary" disabled={busy || problems.length > 0} onClick={() => void print("sheets")}>Answer sheet for each student</button>
          ) : (
            <>
              <button type="button" className="pp-btn pp-btn-primary" disabled={busy || problems.length > 0} onClick={() => void print("booklets")}>Questions + answer sheet for each student</button>
              <button type="button" className="pp-btn" disabled={busy || problems.length > 0} onClick={() => void print("sheets")}>Answer sheets only</button>
              <button type="button" className="pp-btn" disabled={busy || problems.length > 0} onClick={() => void print("questions")}>Question papers only</button>
            </>
          )}
        </div>
        <p className="pp-muted pp-small">{draft.keyOnly ? "Hand these out with your own question paper. " : ""}Prints on {profile.paperSize === "letter" ? "US Letter" : "A4"} paper. <button type="button" className="pp-inline" onClick={() => nav.go({ name: "settings" })}>Change paper size</button></p>
      </section>

      <section className="pp-card">
        <div className="pp-title-row">
          <div>
            <h2>Marks</h2>
            <span className="pp-muted">{markedCount} of {active.length} marked</span>
          </div>
          {average !== null && <PenCircle label={`Class average ${average} percent`}>{average}%</PenCircle>}
        </div>
        {printed && active.length > 0 && <BubbleMeter done={markedCount} total={active.length} label={`${markedCount} of ${active.length} students marked`} />}
        <div className="pp-print-options">
          <button type="button" className="pp-btn pp-btn-primary" disabled={!printed} onClick={() => nav.go({ name: "scan", id: quiz.id })}>Scan answer sheets</button>
          <button type="button" className="pp-btn" disabled={results.length === 0} onClick={() => report(false)}>Class report</button>
          <button type="button" className="pp-btn" disabled={results.length === 0} onClick={() => report(true)}>Report + student slips</button>
        </div>
        {!printed && <p className="pp-muted pp-small">Print the answer sheets first, then scan them here.</p>}
        <ul className="pp-marks">
          {active.map((s, rowIndex) => {
            const r = resultBy.get(s.id);
            const sc = r ? scoreAnswers(quiz.questions, r.answers) : null;
            return (
              <li key={s.id} style={{ "--i": Math.min(rowIndex, 12) } as React.CSSProperties}>
                <span>{s.fullName}</span>
                <span className={sc ? "pp-score" : "pp-muted pp-small"}>{sc ? `${sc.correct}/${sc.total}` : "Not scanned"}</span>
                <button type="button" className="pp-inline" onClick={() => setManual(s)}>{r ? "Edit" : "Enter by hand"}</button>
              </li>
            );
          })}
        </ul>
      </section>

      {others.length > 0 && (
        <section className="pp-card">
          <h2>Use with another class</h2>
          <p className="pp-muted">Makes a copy of this quiz for that class, with its own answer sheets and marks. This quiz is not changed.</p>
          <div className="pp-inline-form">
            <label htmlFor="pp-copy-class" className="pp-sr">Class to copy this quiz to</label>
            <select id="pp-copy-class" value={copyTo} onChange={(e) => setCopyTo(e.target.value)}>
              {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button type="button" className="pp-btn" disabled={busy || !copyTo} onClick={async () => {
              setBusy(true); setError("");
              try {
                const copy = await duplicatePaperQuiz({ ...tidyDraft(draft), classId: quiz.classId }, copyTo);
                nav.go({ name: "quiz", id: copy.id });
              } catch (e) { setError(paperErrorMessage(e, "The quiz could not be copied. Check your connection and try again.")); setBusy(false); }
            }}>Copy to this class</button>
          </div>
        </section>
      )}

      {manual && (
        <ManualMarks quiz={quiz} student={manual} initial={resultBy.get(manual.id)?.answers}
          onClose={() => setManual(null)}
          onSaved={(answers) => { setResults([...results.filter((r) => r.studentId !== manual.id), { quizId: quiz.id, studentId: manual.id, answers, source: "manual", scannedAt: new Date().toISOString() }]); setManual(null); }}
          onCleared={() => { setResults(results.filter((r) => r.studentId !== manual.id)); setManual(null); }} />
      )}

      {error && <p className="pp-error" role="alert">{error}</p>}
      <button type="button" className="pp-danger" disabled={busy} onClick={() => {
        if (window.confirm(`Delete "${quiz.title}" and all its marks? This cannot be undone.`))
          void (async () => { try { await deletePaperQuiz(quiz.id); deleted.current = true; clearPaperDraft(quiz.id); nav.go(cls ? { name: "class", id: cls.id } : { name: "home" }); } catch (e) { setError(paperErrorMessage(e)); } })();
      }}>Delete this quiz</button>
    </div>
  );
}

function ManualMarks({ quiz, student, initial, onClose, onSaved, onCleared }: {
  quiz: PaperQuiz; student: PaperStudent; initial?: PaperAnswer[];
  onClose: () => void; onSaved: (answers: PaperAnswer[]) => void; onCleared: () => void;
}) {
  const [answers, setAnswers] = useState<PaperAnswer[]>(() => quiz.questions.map((_, i) => initial?.[i] ?? null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sc = scoreAnswers(quiz.questions, answers);
  return (
    <section className="pp-card pp-manual" aria-label={`Answers for ${student.fullName}`}>
      <div className="pp-title-row"><h2>{student.fullName}</h2><PenCircle label={`${sc.correct} out of ${sc.total}`}>{sc.correct}/{sc.total}</PenCircle></div>
      <ol className="pp-answer-grid">
        {quiz.questions.map((q, i) => (
          <li key={q.id}>
            <span className="pp-qnum">{String(i + 1).padStart(2, "0")}</span>
            {q.options.map((_, k) => (
              <button key={k} type="button" aria-pressed={answers[i] === k} className={`pp-bubble${answers[i] === k ? " is-on" : ""}${answers[i] === k && k === q.correct ? " is-right" : ""}`}
                onClick={() => setAnswers(answers.map((a, j) => (j === i ? (a === k ? null : k) : a)))}>{LETTERS[k]}</button>
            ))}
          </li>
        ))}
      </ol>
      <p className="pp-muted pp-small">Tap a letter to choose it, tap again to leave the question blank.</p>
      {error && <p className="pp-error" role="alert">{error}</p>}
      <div className="pp-actions">
        <button type="button" className="pp-btn pp-btn-primary" disabled={busy} onClick={async () => {
          setBusy(true); setError("");
          try { await savePaperResult(quiz.id, student.id, answers, "manual"); onSaved(answers); } catch (e) { setError(paperErrorMessage(e)); setBusy(false); }
        }}>Save marks</button>
        <button type="button" className="pp-btn" onClick={onClose}>Cancel</button>
        {initial && <button type="button" className="pp-inline" disabled={busy} onClick={async () => {
          if (!window.confirm(`Clear ${student.fullName}'s marks for this quiz?`)) return;
          setBusy(true);
          try { await deletePaperResult(quiz.id, student.id); onCleared(); } catch (e) { setError(paperErrorMessage(e)); setBusy(false); }
        }}>Clear marks</button>}
      </div>
    </section>
  );
}
