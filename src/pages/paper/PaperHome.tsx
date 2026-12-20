import React, { useEffect, useState } from "react";
import {
  createPaperClass,
  createPaperQuiz,
  listPaperClasses,
  listPaperQuizzes,
  paperErrorMessage,
  type PaperClass,
  type PaperQuiz,
} from "../../../services/paperQuizService";
import type { PaperNav } from "./PaperApp";

export default function PaperHome({ nav }: { nav: PaperNav }) {
  const [classes, setClasses] = useState<PaperClass[] | null>(null);
  const [quizzes, setQuizzes] = useState<PaperQuiz[]>([]);
  const [newClass, setNewClass] = useState("");
  const [quizClass, setQuizClass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([listPaperClasses(), listPaperQuizzes()])
      .then(([c, q]) => { setClasses(c); setQuizzes(q); setQuizClass(c[0]?.id ?? ""); })
      .catch((e) => setError(paperErrorMessage(e)));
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

  const newQuiz = async () => {
    if (!quizClass) return;
    setBusy(true); setError("");
    try {
      const q = await createPaperQuiz(quizClass, "New quiz");
      nav.go({ name: "quiz", id: q.id });
    } catch (e) { setError(paperErrorMessage(e)); setBusy(false); }
  };

  if (!classes) return error ? <p className="pp-error">{error}</p> : <p className="pp-muted">Loading…</p>;
  const className = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <div className="pp-grid">
      <section className="pp-card">
        <h1>Classes</h1>
        {classes.length === 0 && <p className="pp-muted">Start with a class. You will paste the student names next.</p>}
        <ul className="pp-list">
          {classes.map((c) => (
            <li key={c.id}><button type="button" className="pp-row" onClick={() => nav.go({ name: "class", id: c.id })}><span>{c.name}</span><span aria-hidden="true">›</span></button></li>
          ))}
        </ul>
        <form className="pp-inline-form" onSubmit={addClass}>
          <label htmlFor="pp-new-class" className="pp-sr">New class name</label>
          <input id="pp-new-class" placeholder="New class, e.g. 7A" value={newClass} maxLength={60} onChange={(e) => setNewClass(e.target.value)} />
          <button type="submit" className="pp-btn pp-btn-primary" disabled={busy || !newClass.trim()}>Add class</button>
        </form>
      </section>

      <section className="pp-card">
        <h1>Quizzes</h1>
        {classes.length > 0 ? (
          <div className="pp-inline-form">
            <label htmlFor="pp-quiz-class" className="pp-sr">Class for the new quiz</label>
            <select id="pp-quiz-class" value={quizClass} onChange={(e) => setQuizClass(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button type="button" className="pp-btn pp-btn-primary" disabled={busy || !quizClass} onClick={newQuiz}>New quiz</button>
          </div>
        ) : <p className="pp-muted">Add a class first.</p>}
        <ul className="pp-list">
          {quizzes.map((q) => (
            <li key={q.id}>
              <button type="button" className="pp-row" onClick={() => nav.go({ name: "quiz", id: q.id })}>
                <span>{q.title}<small>{className.get(q.classId) ?? ""} · {q.questions.length} question{q.questions.length === 1 ? "" : "s"}</small></span>
                <span aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {error && <p className="pp-error" role="alert">{error}</p>}
    </div>
  );
}
