import assert from "node:assert/strict";
import test from "node:test";
import { fileSheet, type QuizBook } from "../src/lib/paperScan/filing";

const book = (n: string): QuizBook => ({
  quiz: { id: `quiz-${n}`, classId: `class-${n}`, title: `Quiz ${n}`, keyOnly: true, createdAt: "", updatedAt: "", questions: [{ id: "q1", text: "", options: ["A", "B", "C", "D"], correct: 0 }] },
  className: n,
  students: new Map([[`stu-${n}`, { id: `stu-${n}`, classId: `class-${n}`, fullName: `Student ${n}`, sortOrder: 0, removedAt: null }]]),
  sheets: new Map([[`sheet-${n}`, { id: `sheet-${n}`, quizId: `quiz-${n}`, studentId: `stu-${n}`, layout: [4] }]]),
  marked: new Set(),
}) as unknown as QuizBook;

function desk() {
  const shelf = new Map([["quiz-7A", book("7A")], ["quiz-7B", book("7B")]]);
  const opened = new Map<string, QuizBook>();
  const loads: string[] = [];
  const find = async (id: string) => [...shelf.values()].map((b) => b.sheets.get(id)).find(Boolean) ?? null;
  const open = async (id: string) => {
    if (opened.has(id)) return opened.get(id)!;
    loads.push(id);
    const b = shelf.get(id) ?? null;
    if (b) opened.set(id, b);
    return b;
  };
  return { shelf, opened, loads, scan: (id: string) => fileSheet(id, opened.values(), find, open) };
}

test("a mixed pile files each sheet under its own quiz and student, loading each quiz once", async () => {
  const d = desk();
  const out = [];
  for (const id of ["sheet-7B", "sheet-7A", "sheet-7B"]) { const f = await d.scan(id); out.push(`${f.book.quiz.title}/${f.student.fullName}`); }
  assert.deepEqual(out, ["Quiz 7B/Student 7B", "Quiz 7A/Student 7A", "Quiz 7B/Student 7B"]);
  assert.deepEqual(d.loads, ["quiz-7B", "quiz-7A"]);
});

test("a sheet that is not on this account, or cannot be marked safely, is refused with the reason", async () => {
  const d = desk();
  await assert.rejects(d.scan("someone-else"), /not printed from your account/);
  d.shelf.get("quiz-7A")!.students.clear();
  await assert.rejects(d.scan("sheet-7A"), /no longer in the class/);
  d.shelf.get("quiz-7B")!.quiz.questions[0].options.pop();
  await assert.rejects(d.scan("sheet-7B"), /older version of the quiz/);
  const gone = book("7C");
  await assert.rejects(fileSheet("sheet-7C", [], async () => gone.sheets.get("sheet-7C")!, async () => null), /was deleted/);
});
