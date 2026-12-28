import React, { useEffect, useRef, useState } from "react";
import {
  createPaperClass,
  createPaperQuiz,
  getPaperProgress,
  listPaperClasses,
  listPaperQuizzes,
  paperErrorMessage,
  quizStage,
  type PaperClass,
  type PaperProgress,
  type PaperQuiz,
} from "../../../services/paperQuizService";
import type { PaperNav } from "./PaperApp";
import { BubbleMeter, PenTick, SheetStack } from "./PaperArt";
import PaperReadyQuizzes from "./PaperReadyQuizzes";
import { firstQuizSteps, newQuizTitle } from "../../lib/paperGuide";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function PaperHome({ nav }: { nav: PaperNav }) {
  const [classes, setClasses] = useState<PaperClass[] | null>(null);
  const [quizzes, setQuizzes] = useState<PaperQuiz[]>([]);
  const [progress, setProgress] = useState<PaperProgress>({ students: 0, printed: new Map(), marked: new Map() });
  const [newClass, setNewClass] = useState("");
  const [quizClass, setQuizClass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const classInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([listPaperClasses(), listPaperQuizzes()])
      .then(([c, q]) => { setClasses(c); setQuizzes(q); setQuizClass(c[0]?.id ?? ""); })
      .catch((e) => setError(paperErrorMessage(e)));
    // The counts only decorate the page: if they fail, the lists still work.
    getPaperProgress().then(setProgress).catch(() => undefined);
  }, []);

  const addClass = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newClass.trim()) return;
    setBusy(true); setError("");
    try {
      const c = await createPaperClass(newClass);
      nav.go({ name: "class", id: c.id });
    } catch (e) { setError(paperErrorMessage(e)); setBusy(false); }
  };

  const newQuiz = async (classId = quizClass) => {
    if (!classId) return;
    setBusy(true); setError("");
    try {
      const q = await createPaperQuiz(classId, newQuizTitle());
      nav.go({ name: "quiz", id: q.id });
    } catch (e) { setError(paperErrorMessage(e)); setBusy(false); }
  };

  if (!classes) return error ? <p className="pp-error">{error}</p> : <p className="pp-muted">Loading…</p>;
  const className = new Map(classes.map((c) => [c.id, c.name]));
  const staged = quizzes.map((quiz) => ({ quiz, ...quizStage(progress.printed.get(quiz.id) ?? 0, progress.marked.get(quiz.id) ?? 0), printed: progress.printed.get(quiz.id) ?? 0, marked: progress.marked.get(quiz.id) ?? 0 }));
  const waiting = staged.filter((q) => q.stage === "marking");
  const next = waiting[0];
  const totals = { classes: classes.length, students: progress.students, quizzes: quizzes.length, printed: [...progress.printed.values()].reduce((a, b) => a + b, 0), marked: [...progress.marked.values()].reduce((a, b) => a + b, 0) };
  const steps = firstQuizSteps(totals);
  const current = steps.findIndex((s) => !s.done);
  const firstUnprinted = staged.find((q) => q.stage === "draft")?.quiz ?? quizzes[0];
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());
  const left = waiting.reduce((sum, q) => sum + q.left, 0);

  const stepAction = [
    classes.length === 0
      ? { label: "Name your first class", run: () => classInput.current?.focus() }
      : { label: `Add students to ${classes[0].name}`, run: () => nav.go({ name: "class", id: classes[0].id }) },
    { label: "Start a quiz", run: () => void newQuiz(classes[0]?.id) },
    { label: "Open the quiz to print", run: () => firstUnprinted && nav.go({ name: "quiz", id: firstUnprinted.id }) },
    { label: "Scan the sheets", run: () => next && nav.go({ name: "scan", id: next.quiz.id }) },
  ];

  return (
    <div className="pp-stack">
      <header>
        <h1>{next ? `${weekday}'s marking` : "Your desk"}</h1>
        <p className="pp-scribble">
          {next ? `${plural(left, "sheet")} left, then you're free`
            : current === 0 ? "Let's set up your first quiz"
            : current > 0 ? "Nearly there. Next step below."
            : quizzes.length ? "All marked. Nothing waiting." : "Ready when you are."}
        </p>
      </header>

      {next && (
        <SheetStack>
          {waiting.length === 1 ? (
            <>
              <div className="pp-title-row">
                <p className="pp-label">{className.get(next.quiz.classId) ?? ""} · {plural(next.quiz.questions.length, "question")}</p>
                <p className="pp-label">{next.marked} / {next.printed}</p>
              </div>
              <h2 style={{ marginTop: "0.3rem" }}>{next.quiz.title}</h2>
              <BubbleMeter done={next.marked} total={next.printed} label={`${next.marked} of ${next.printed} sheets marked`} />
            </>
          ) : (
            <>
              <p className="pp-label">One mixed pile is fine</p>
              <ul className="pp-trays">
                {waiting.slice(0, 4).map((q) => (
                  <li key={q.quiz.id}>
                    <p className="pp-label">{className.get(q.quiz.classId) ?? ""}</p>
                    <b>{q.quiz.title}</b>
                    <span className="pp-pen">{q.left} left</span>
                    <BubbleMeter done={q.marked} total={q.printed} label={`${q.marked} of ${q.printed} sheets marked`} />
                  </li>
                ))}
              </ul>
              {waiting.length > 4 && <p className="pp-small pp-muted">and {plural(waiting.length - 4, "more quiz", "more quizzes")}</p>}
            </>
          )}
          <div className="pp-actions">
            <button type="button" className="pp-btn pp-btn-primary" onClick={() => nav.go({ name: "scanAny" })}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><circle cx="12" cy="12" r="3" /></svg>
              Scan any sheet
            </button>
            {waiting.length === 1 && <button type="button" className="pp-inline" onClick={() => nav.go({ name: "quiz", id: next.quiz.id })}>Open the quiz</button>}
          </div>
        </SheetStack>
      )}

      {current >= 0 && (
        <section className="pp-card pp-guide" aria-labelledby="pp-guide-title">
          <p className="pp-label">Your first quiz · step {current + 1} of {steps.length}</p>
          <h2 id="pp-guide-title" style={{ marginTop: "0.3rem" }}>Four steps, about ten minutes</h2>
          <ol>
            {steps.map((step, i) => (
              <li key={step.title} className={step.done ? "is-done" : i === current ? "is-now" : "is-later"} aria-current={i === current ? "step" : undefined}>
                <span className="pp-guide-n" aria-hidden="true">{i + 1}{step.done && <PenTick />}</span>
                <div className="pp-guide-body">
                  <b>{step.title}{step.done && <span className="pp-sr"> (done)</span>}</b>
                  {i === current && (
                    <>
                      <p className="pp-muted">{step.text}</p>
                      <button type="button" className="pp-btn pp-btn-primary" disabled={busy} onClick={stepAction[i].run}>{stepAction[i].label}</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="pp-grid">
        <section aria-labelledby="pp-classes-title">
          <h2 id="pp-classes-title">Class registers</h2>
          {classes.length === 0 && <p className="pp-muted">No classes yet. Name one below, then paste the student names.</p>}
          <ul className="pp-list">
            {classes.map((c) => {
              const count = quizzes.filter((q) => q.classId === c.id).length;
              return (
                <li key={c.id}>
                  <button type="button" className="pp-row" onClick={() => nav.go({ name: "class", id: c.id })}>
                    <span>{c.name}<small>{count ? plural(count, "quiz", "quizzes") : "No quizzes yet"}</small></span>
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <form className="pp-inline-form" onSubmit={addClass}>
            <label htmlFor="pp-new-class" className="pp-sr">New class name</label>
            <input id="pp-new-class" ref={classInput} placeholder="New class, e.g. 7A" value={newClass} maxLength={60} onChange={(e) => setNewClass(e.target.value)} />
            <button type="submit" className="pp-btn" disabled={busy || !newClass.trim()}>Add class</button>
          </form>
        </section>

        <section aria-labelledby="pp-quizzes-title">
          <h2 id="pp-quizzes-title">Quizzes</h2>
          {quizzes.length === 0 && <p className="pp-muted">{classes.length ? "No quizzes yet." : "Add a class first."}</p>}
          <ul className="pp-list">
            {staged.map(({ quiz, stage, left: toMark }) => (
              <li key={quiz.id}>
                <button type="button" className="pp-row" onClick={() => nav.go({ name: "quiz", id: quiz.id })}>
                  <span>{quiz.title}<small>{className.get(quiz.classId) ?? ""} · {plural(quiz.questions.length, "question")}</small></span>
                  {stage === "marking" ? <span className="pp-pen">{toMark} to mark</span>
                    : stage === "done" ? <span className="pp-stamp">Marked</span>
                    : <span className="pp-small pp-muted">Not printed</span>}
                </button>
              </li>
            ))}
          </ul>
          {classes.length > 0 && (
            <div className="pp-inline-form">
              <label htmlFor="pp-quiz-class" className="pp-sr">Class for the new quiz</label>
              <select id="pp-quiz-class" value={quizClass} onChange={(e) => setQuizClass(e.target.value)}>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" className="pp-btn pp-btn-primary" disabled={busy || !quizClass} onClick={() => void newQuiz()}>New quiz</button>
            </div>
          )}
          {classes.length > 0 && <PaperReadyQuizzes classId={quizClass} className={className.get(quizClass) ?? ""} nav={nav} />}
        </section>
      </div>
      {error && <p className="pp-error" role="alert">{error}</p>}
    </div>
  );
}
