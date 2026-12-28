import React, { useEffect, useState } from "react";
import {
  addPaperStudents,
  buildGradebook,
  createPaperQuiz,
  deletePaperClass,
  listPaperClasses,
  listPaperClassResults,
  listPaperQuizzes,
  listPaperStudents,
  paperErrorMessage,
  parseStudentNames,
  PAPER_MAX_STUDENTS,
  removePaperStudent,
  renamePaperClass,
  renamePaperStudent,
  restorePaperStudent,
  type PaperClass,
  type PaperQuiz,
  type PaperResult,
  type PaperStudent,
} from "../../../services/paperQuizService";
import { newQuizTitle } from "../../lib/paperGuide";
import type { PaperNav } from "./PaperApp";
import PaperReadyQuizzes from "./PaperReadyQuizzes";

export default function PaperClassView({ classId, nav }: { classId: string; nav: PaperNav }) {
  const [cls, setCls] = useState<PaperClass | null | undefined>(undefined);
  const [students, setStudents] = useState<PaperStudent[]>([]);
  const [quizzes, setQuizzes] = useState<PaperQuiz[]>([]);
  const [results, setResults] = useState<PaperResult[]>([]);
  const [paste, setPaste] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [showRemoved, setShowRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([listPaperClasses(), listPaperStudents(classId), listPaperQuizzes(classId)])
      .then(([all, st, qz]) => { const c = all.find((x) => x.id === classId) ?? null; setCls(c); setName(c?.name ?? ""); setStudents(st); setQuizzes(qz);
        // The marks table is extra: if it fails to load, the class list still works.
        listPaperClassResults(qz.map((q) => q.id)).then(setResults).catch(() => undefined);
      })
      .catch((e) => setError(paperErrorMessage(e)));
  }, [classId]);

  if (cls === undefined) return error ? <p className="pp-error">{error}</p> : <p className="pp-muted">Loading…</p>;
  if (!cls) return <div className="pp-card"><p>This class was not found.</p><button className="pp-btn" onClick={() => nav.go({ name: "home" })}>Back</button></div>;

  const active = students.filter((s) => !s.removedAt);
  const removed = students.filter((s) => s.removedAt);
  const preview = parseStudentNames(paste);
  const existing = new Set(active.map((s) => s.fullName.toLocaleLowerCase()));
  const fresh = preview.filter((n) => !existing.has(n.toLocaleLowerCase()));

  const book = buildGradebook(students, quizzes, results);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError(paperErrorMessage(e)); } finally { setBusy(false); }
  };

  const addNames = () => run(async () => {
    const room = PAPER_MAX_STUDENTS - active.length;
    if (fresh.length > room) throw new Error(`PAPER_LIMIT_STUDENTS`);
    const start = students.reduce((m, s) => Math.max(m, s.sortOrder), 0) + 1;
    const added = await addPaperStudents(classId, fresh, start);
    setStudents([...students, ...added]);
    setPaste("");
  });

  // The marks table leads the page once there is something in it.
  const marksCard = (
      <section className="pp-card" aria-labelledby="pp-book-title">
        <h2 id="pp-book-title">Marks</h2>
        {book.quizzes.length === 0 ? (
          <p className="pp-muted">Marks for every quiz appear here after the first sheet is scanned.</p>
        ) : (
          <div className="pp-book" tabIndex={0} role="region" aria-labelledby="pp-book-title">
            <table>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  {book.quizzes.map((q) => <th key={q.id} scope="col"><button type="button" className="pp-inline" onClick={() => nav.go({ name: "quiz", id: q.id })}>{q.title}</button><small>out of {q.questions.length}</small></th>)}
                  <th scope="col">Average</th>
                </tr>
              </thead>
              <tbody>
                {book.rows.map((row, rowIndex) => (
                  <tr key={row.student.id} style={{ "--i": Math.min(rowIndex, 12) } as React.CSSProperties}>
                    <th scope="row">{row.student.fullName}</th>
                    {row.scores.map((sc, i) => <td key={book.quizzes[i].id}>{sc ? <span className="pp-score" aria-label={`${sc.correct} out of ${sc.total}`}>{sc.correct}</span> : <span className="pp-muted" aria-label="Not marked">–</span>}</td>)}
                    <td>{row.average !== null ? <span className="pp-score">{row.average}%</span> : <span className="pp-muted" aria-label="No marks">–</span>}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Class average</th>
                  {book.averages.map((avg, i) => <td key={book.quizzes[i].id}>{avg !== null ? `${avg}%` : "–"}</td>)}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
  );

  return (
    <div className="pp-stack">
      <button type="button" className="pp-back" onClick={() => nav.go({ name: "home" })}>‹ All classes</button>
      {book.quizzes.length > 0 && marksCard}
      <section className="pp-card">
        <div className="pp-title-row">
          <label htmlFor="pp-class-name" className="pp-sr">Class name</label>
          <input id="pp-class-name" className="pp-title-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
            onBlur={() => { if (name.trim() && name.trim() !== cls.name) void run(async () => { await renamePaperClass(cls.id, name); setCls({ ...cls, name: name.trim() }); }); }} />
          <span className="pp-muted">{active.length} student{active.length === 1 ? "" : "s"}</span>
        </div>

        <h2>Students</h2>
        {active.length === 0 && <p className="pp-muted">Paste the class list below, one name per line. You can copy a column straight from a spreadsheet.</p>}
        <ol className="pp-names">
          {active.map((s) => (
            <li key={s.id}>
              {editing === s.id ? (
                <form className="pp-inline-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await renamePaperStudent(s.id, editName); setStudents(students.map((x) => x.id === s.id ? { ...x, fullName: editName.trim() } : x)); setEditing(null); }); }}>
                  <label htmlFor={`pp-edit-${s.id}`} className="pp-sr">Student name</label>
                  <input id={`pp-edit-${s.id}`} value={editName} maxLength={80} autoFocus onChange={(e) => setEditName(e.target.value)} />
                  <button type="submit" className="pp-btn pp-btn-primary" disabled={busy || !editName.trim()}>Save</button>
                  <button type="button" className="pp-btn" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : (
                <>
                  <span>{s.fullName}</span>
                  <span className="pp-row-actions">
                    <button type="button" className="pp-inline" onClick={() => { setEditing(s.id); setEditName(s.fullName); }}>Rename</button>
                    <button type="button" className="pp-inline" disabled={busy} onClick={() => void run(async () => { await removePaperStudent(s.id); setStudents(students.map((x) => x.id === s.id ? { ...x, removedAt: new Date().toISOString() } : x)); })}>Remove</button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
        <label htmlFor="pp-paste">Add students</label>
        <textarea id="pp-paste" rows={5} value={paste} placeholder={"Emma Clarke\nLeo Martin\n…"} onChange={(e) => setPaste(e.target.value)} />
        <div className="pp-actions">
          <button type="button" className="pp-btn pp-btn-primary" disabled={busy || fresh.length === 0} onClick={addNames}>
            {fresh.length ? `Add ${fresh.length} student${fresh.length === 1 ? "" : "s"}` : "Add students"}
          </button>
          {preview.length > fresh.length && <span className="pp-muted pp-small">{preview.length - fresh.length} already on the list</span>}
        </div>
        {removed.length > 0 && (
          <details className="pp-removed" open={showRemoved} onToggle={(e) => setShowRemoved((e.target as HTMLDetailsElement).open)}>
            <summary>Removed students ({removed.length})</summary>
            <ul className="pp-names">
              {removed.map((s) => <li key={s.id}><span className="pp-muted">{s.fullName}</span><button type="button" className="pp-inline" onClick={() => void run(async () => { await restorePaperStudent(s.id); setStudents(students.map((x) => x.id === s.id ? { ...x, removedAt: null } : x)); })}>Put back</button></li>)}
            </ul>
          </details>
        )}
      </section>

      {book.quizzes.length === 0 && marksCard}

      <section className="pp-card">
        <div className="pp-title-row"><h2>Quizzes for {cls.name}</h2>
          <button type="button" className="pp-btn pp-btn-primary" disabled={busy} onClick={() => void run(async () => { const q = await createPaperQuiz(cls.id, newQuizTitle()); nav.go({ name: "quiz", id: q.id }); })}>New quiz</button>
        </div>
        {quizzes.length === 0 && <p className="pp-muted">No quizzes yet.</p>}
        <PaperReadyQuizzes classId={cls.id} className={cls.name} nav={nav} />
        <ul className="pp-list">
          {quizzes.map((q) => <li key={q.id}><button type="button" className="pp-row" onClick={() => nav.go({ name: "quiz", id: q.id })}><span>{q.title}<small>{q.questions.length} question{q.questions.length === 1 ? "" : "s"}</small></span><span aria-hidden="true">›</span></button></li>)}
        </ul>
      </section>

      {error && <p className="pp-error" role="alert">{error}</p>}
      <button type="button" className="pp-danger" disabled={busy} onClick={() => {
        if (window.confirm(`Delete ${cls.name}? Its students, quizzes and marks are deleted too. This cannot be undone.`))
          void run(async () => { await deletePaperClass(cls.id); nav.go({ name: "home" }); });
      }}>Delete this class</button>
    </div>
  );
}
