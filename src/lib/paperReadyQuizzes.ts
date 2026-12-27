// Brains Heist Paper: ready-made quizzes a teacher can copy into a class in one tap.
// The quizzes themselves live in the database (public.paper_ready_quizzes, seeded by migration
// 20261228090000_paper_ready_quizzes.sql), so adding or fixing one needs no app update.
// A copy becomes an ordinary quiz of the teacher's: they can change any question before printing.

export interface ReadyQuiz {
  id: string;
  title: string;
  /** Shown under the title in the list, e.g. "Grade 7 · English · 10 questions". */
  subject: string;
  blurb: string;
  questions: ReadonlyArray<{ text: string; options: readonly string[]; correct: number }>;
}

const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;

/**
 * A row of public.paper_ready_quizzes as the app may use it, or null if anything is off: a question
 * without 2 to 4 text choices or without one valid correct answer would make a copy that cannot print.
 */
export function cleanReadyQuiz(row: unknown): ReadyQuiz | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (!isText(r["id"], 60) || !isText(r["title"], 120) || !isText(r["subject"], 80) || !Array.isArray(r["questions"])) return null;
  const raw = r["questions"] as unknown[];
  if (raw.length < 1 || raw.length > 40) return null;
  const questions: Array<{ text: string; options: string[]; correct: number }> = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const q = item as Record<string, unknown>;
    const options = q["options"];
    if (!isText(q["text"], 1000) || !Array.isArray(options) || options.length < 2 || options.length > 4) return null;
    if (!options.every((o) => isText(o, 300))) return null;
    const correct = q["correct"];
    if (typeof correct !== "number" || !Number.isInteger(correct) || correct < 0 || correct >= options.length) return null;
    questions.push({ text: q["text"] as string, options: options as string[], correct });
  }
  return { id: r["id"] as string, title: r["title"] as string, subject: r["subject"] as string, blurb: typeof r["blurb"] === "string" ? r["blurb"] : "", questions };
}

/** The questions of a ready-made quiz in the shape a Paper quiz stores, with fresh ids q1, q2… */
export function readyQuizQuestions(quiz: ReadyQuiz): Array<{ id: string; text: string; options: string[]; correct: number }> {
  return quiz.questions.map((q, i) => ({ id: `q${i + 1}`, text: q.text, options: [...q.options], correct: q.correct }));
}
