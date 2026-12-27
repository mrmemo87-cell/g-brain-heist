import React, { useState } from "react";
import { createPaperQuiz, paperErrorMessage } from "../../../services/paperQuizService";
import { READY_QUIZZES, readyQuizQuestions } from "../../lib/paperReadyQuizzes";
import type { PaperNav } from "./PaperApp";

/** A short list of ready-made quizzes. "Use" copies one into the class as a normal quiz and opens it. */
export default function PaperReadyQuizzes({ classId, className, nav }: { classId: string; className: string; nav: PaperNav }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const use = async (id: string) => {
    const ready = READY_QUIZZES.find((q) => q.id === id);
    if (!ready || !classId) return;
    setBusy(id); setError("");
    try {
      const quiz = await createPaperQuiz(classId, ready.title, readyQuizQuestions(ready));
      nav.go({ name: "quiz", id: quiz.id });
    } catch (e) { setError(paperErrorMessage(e)); setBusy(""); }
  };

  return (
    <details className="pp-ready">
      <summary>Or start from a ready-made quiz</summary>
      <p className="pp-small pp-muted">Ten questions each. It is copied to {className || "the class"} as your own quiz, so you can change anything before you print.</p>
      <ul className="pp-ready-list">
        {READY_QUIZZES.map((q) => (
          <li key={q.id}>
            <div>
              <b>{q.title}</b>
              <small>{q.subject} · {q.questions.length} questions</small>
              <small>{q.blurb}</small>
            </div>
            <button type="button" className="pp-btn" disabled={Boolean(busy) || !classId} onClick={() => void use(q.id)} aria-label={`Use ${q.title} for ${className}`}>
              {busy === q.id ? "Copying…" : "Use"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="pp-error" role="alert">{error}</p>}
    </details>
  );
}
