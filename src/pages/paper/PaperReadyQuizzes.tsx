import React, { useEffect, useState } from "react";
import { createPaperQuiz, listReadyQuizzes, paperErrorMessage } from "../../../services/paperQuizService";
import { readyQuizQuestions, type ReadyQuiz } from "../../lib/paperReadyQuizzes";
import type { PaperNav } from "./PaperApp";

// Loaded once per visit and shared by the home and class pages.
let cached: Promise<ReadyQuiz[]> | null = null;
const loadReady = () => (cached ??= listReadyQuizzes().catch((e) => { cached = null; throw e; }));

/** A short list of ready-made quizzes. "Use" copies one into the class as a normal quiz and opens it. */
export default function PaperReadyQuizzes({ classId, className, nav }: { classId: string; className: string; nav: PaperNav }) {
  const [quizzes, setQuizzes] = useState<ReadyQuiz[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    loadReady().then((q) => { if (live) setQuizzes(q); }).catch(() => { if (live) setQuizzes([]); });
    return () => { live = false; };
  }, []);

  // Nothing to offer (still loading, offline, or none published): show nothing rather than an empty box.
  if (!quizzes || quizzes.length === 0) return null;

  const use = async (ready: ReadyQuiz) => {
    if (!classId) return;
    setBusy(ready.id); setError("");
    try {
      const quiz = await createPaperQuiz(classId, ready.title, readyQuizQuestions(ready));
      nav.go({ name: "quiz", id: quiz.id });
    } catch (e) { setError(paperErrorMessage(e)); setBusy(""); }
  };

  return (
    <details className="pp-ready">
      <summary>Or start from a ready-made quiz</summary>
      <p className="pp-small pp-muted">It is copied to {className || "the class"} as your own quiz, so you can change anything before you print.</p>
      <ul className="pp-ready-list">
        {quizzes.map((q) => (
          <li key={q.id}>
            <div>
              <b>{q.title}</b>
              <small>{q.subject} · {q.questions.length} question{q.questions.length === 1 ? "" : "s"}</small>
              {q.blurb && <small>{q.blurb}</small>}
            </div>
            <button type="button" className="pp-btn" disabled={Boolean(busy) || !classId} onClick={() => void use(q)} aria-label={`Use ${q.title} for ${className}`}>
              {busy === q.id ? "Copying…" : "Use"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="pp-error" role="alert">{error}</p>}
    </details>
  );
}
