import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGradebook,
  quizStage,
  blankQuestion,
  guessPaperSize,
  shapeAnswerKey,
  paperErrorMessage,
  parseStudentNames,
  questionStats,
  quizProblems,
  scoreAnswers,
  tidyQuestion,
  type PaperQuestion,
  type PaperResult,
} from "../services/paperQuizService";
import { layoutFingerprint, quizCode, scanQuestions } from "../services/paperQuizPrint";

const q = (correct: number | null, options = ["a", "b", "c", "d"], id = `q${Math.random()}`): PaperQuestion => ({ id, text: "Question", options, correct });
const result = (answers: (number | null)[], studentId = String(Math.random())): PaperResult => ({ quizId: "z", studentId, answers, source: "scan", scannedAt: "" });

test("class lists paste from lines, spreadsheets and numbered lists, without duplicates", () => {
  assert.deepEqual(parseStudentNames("1. Aidana  Asanova\n2) Timur\n\nTimur\naidana asanova\tBeksultan;  Nur  "), ["Aidana Asanova", "Timur", "Beksultan", "Nur"]);
  assert.deepEqual(parseStudentNames("   \n\n"), []);
  assert.equal(parseStudentNames("x".repeat(120))[0].length, 80);
});

test("marks count only answers matching the key; blanks and wrong answers score zero", () => {
  const questions = [q(1), q(0, ["True", "False"]), q(3)];
  assert.deepEqual(scoreAnswers(questions, [1, 0, 2]), { correct: 2, total: 3, answered: 3, percent: 67 });
  assert.deepEqual(scoreAnswers(questions, [null, null, null]), { correct: 0, total: 3, answered: 0, percent: 0 });
  assert.equal(scoreAnswers(questions, [1, 0, 3]).percent, 100);
});

test("fixing the answer key re-marks the same saved answers", () => {
  const saved = [2, 0];
  const before = scoreAnswers([q(1), q(0)], saved);
  const after = scoreAnswers([q(2), q(0)], saved);
  assert.equal(before.correct, 1);
  assert.equal(after.correct, 2);
});

test("reteach flags questions a third or more of the marked class got wrong", () => {
  const questions = [q(0), q(1)];
  const results = [result([0, 1]), result([0, 2]), result([0, 1]), result([1, null])];
  const stats = questionStats(questions, results);
  assert.equal(stats[0].percentCorrect, 75);
  assert.equal(stats[0].reteach, false); // 1 of 4 wrong
  assert.equal(stats[1].reteach, true); // 2 of 4 wrong (one blank counts as wrong)
  assert.deepEqual(stats[1].choices, [0, 2, 1, 0]);
  assert.equal(stats[1].answered, 3);
  assert.equal(questionStats(questions, [])[0].reteach, false);
});

test("a quiz cannot print with missing text, empty choices or no key", () => {
  assert.deepEqual(quizProblems({ title: "", questions: [] }), ["Give the quiz a name.", "Add at least one question."]);
  const problems = quizProblems({ title: "T", questions: [{ id: "q1", text: "", options: ["a", ""], correct: null }] });
  assert.ok(problems.includes("Question 1 has no question text."));
  assert.ok(problems.includes("Question 1 has an empty choice."));
  assert.ok(problems.includes("Question 1 has no correct answer marked."));
  assert.deepEqual(quizProblems({ title: "T", questions: [q(0)] }), []);
});

test("empty trailing choices are dropped so 2- and 3-choice questions print fewer bubbles", () => {
  assert.deepEqual(tidyQuestion({ id: "q1", text: " Is it? ", options: ["Yes", "No", " ", ""], correct: 1 }), { id: "q1", text: "Is it?", options: ["Yes", "No"], correct: 1 });
  assert.equal(tidyQuestion({ id: "q1", text: "x", options: ["a", "b", "c", ""], correct: 3 }).correct, null);
  assert.equal(tidyQuestion({ id: "q1", text: "x", options: ["", ""], correct: null }).options.length, 2);
});

test("new question ids never collide after deletions", () => {
  const existing = [{ ...q(0), id: "q1" }, { ...q(0), id: "q3" }];
  const added = blankQuestion(existing);
  assert.ok(!existing.some((e) => e.id === added.id));
  assert.equal(added.options.length, 4);
});

test("database error codes become plain messages", () => {
  assert.match(paperErrorMessage(new Error('new row violates: PAPER_QUIZ_PRINTED')), /already printed/);
  assert.match(paperErrorMessage({ message: "PAPER_LIMIT_STUDENTS" }), /200 students/);
  assert.equal(paperErrorMessage(new Error("network down"), "fallback"), "fallback");
});

test("answer-sheet layout follows the quiz, numbered from 1", () => {
  const quiz = { id: "12345678-aaaa-bbbb-cccc-123456789abc", classId: "c", title: "T", keyOnly: false, createdAt: "", updatedAt: "", questions: [q(0, ["a", "b"], "q1"), q(1, ["a", "b", "c"], "q2")] };
  assert.deepEqual(scanQuestions(quiz), [{ questionId: "q1", orderIndex: 1, options: ["a", "b"] }, { questionId: "q2", orderIndex: 2, options: ["a", "b", "c"] }]);
  assert.equal(quizCode(quiz.id), "BHP-123456");
  assert.equal(layoutFingerprint(quiz), layoutFingerprint({ ...quiz, title: "Renamed" }));
  assert.notEqual(layoutFingerprint(quiz), layoutFingerprint({ ...quiz, questions: [q(0, ["a", "b", "c"], "q1"), quiz.questions[1]] }));
});

test("an answer-key-only quiz needs no wording, only a correct letter for every question", () => {
  const key = shapeAnswerKey([], 3, 4).map((k, i) => ({ ...k, correct: i }));
  assert.deepEqual(key.map((k) => k.options), [["A", "B", "C", "D"], ["A", "B", "C", "D"], ["A", "B", "C", "D"]]);
  assert.deepEqual(quizProblems({ title: "Unit 4", questions: key, keyOnly: true }), []);
  assert.ok(quizProblems({ title: "Unit 4", questions: key }).some((p) => /no question text/.test(p)));
  assert.ok(quizProblems({ title: "Unit 4", questions: shapeAnswerKey([], 2, 4), keyOnly: true }).some((p) => /no correct answer/.test(p)));
  // Letter choices survive tidying, so the sheet keeps all four bubbles.
  assert.equal(tidyQuestion(key[0]).options.length, 4);
});

test("reshaping an answer key keeps the answers that still exist and stays inside the limits", () => {
  const key = shapeAnswerKey([], 5, 4).map((k, i) => ({ ...k, correct: i % 4 }));
  const fewer = shapeAnswerKey(key, 3, 2);
  assert.equal(fewer.length, 3);
  assert.deepEqual(fewer.map((k) => k.correct), [0, 1, null]);
  assert.deepEqual(fewer.map((k) => k.id), key.slice(0, 3).map((k) => k.id));
  const more = shapeAnswerKey(fewer, 6, 3);
  assert.equal(new Set(more.map((k) => k.id)).size, 6);
  assert.deepEqual(more[5].options, ["A", "B", "C"]);
  assert.equal(shapeAnswerKey(key, 99, 9).length, 40);
  assert.equal(shapeAnswerKey(key, 0, 1)[0].options.length, 2);
  // Wording typed earlier is kept when a typed quiz becomes an answer key.
  assert.deepEqual(shapeAnswerKey([{ id: "q1", text: "2 + 2?", options: ["3", "4", "", ""], correct: 1 }], 1, 4)[0], { id: "q1", text: "2 + 2?", options: ["3", "4", "C", "D"], correct: 1 });
});

test("paper size is guessed from the browser language: US Letter in North America, A4 elsewhere", () => {
  assert.equal(guessPaperSize("en-US"), "letter");
  assert.equal(guessPaperSize("fr-CA"), "letter");
  assert.equal(guessPaperSize("en-GB"), "a4");
  assert.equal(guessPaperSize("ru"), "a4");
  assert.equal(guessPaperSize(undefined), "a4");
});

test("a quiz is a draft until printed, then waits for marking, then is done", () => {
  assert.deepEqual(quizStage(0, 0), { stage: "draft", left: 0 });
  assert.deepEqual(quizStage(24, 0), { stage: "marking", left: 24 });
  assert.deepEqual(quizStage(24, 18), { stage: "marking", left: 6 });
  assert.deepEqual(quizStage(24, 24), { stage: "done", left: 0 });
  // A mark typed in by hand for a student whose sheet was never printed must not go negative.
  assert.deepEqual(quizStage(3, 5), { stage: "done", left: 0 });
});

test("the class marks table has a row per current student and a column per marked quiz, oldest first", () => {
  const question = (correct: number) => ({ id: `q${correct}`, text: "t", options: ["a", "b", "c", "d"], correct });
  const quiz = (id: string, createdAt: string) => ({ id, classId: "c", title: id, questions: [question(0), question(1)], keyOnly: false, createdAt, updatedAt: createdAt });
  const student = (id: string, removedAt: string | null = null) => ({ id, classId: "c", fullName: id, sortOrder: 0, removedAt }) as never;
  const result = (quizId: string, studentId: string, answers: Array<number | null>) => ({ quizId, studentId, answers, source: "scan" as const, scannedAt: "" });
  const book = buildGradebook(
    [student("Aidana"), student("Timur"), student("Gone", "2026-12-01")],
    [quiz("second", "2026-12-20"), quiz("first", "2026-12-10"), quiz("unmarked", "2026-12-22")],
    [result("first", "Aidana", [0, 1]), result("second", "Aidana", [0, 0]), result("first", "Timur", [1, null]), result("first", "Gone", [0, 1])],
  );
  assert.deepEqual(book.quizzes.map((q) => q.id), ["first", "second"]);
  assert.deepEqual(book.rows.map((r) => r.student.id), ["Aidana", "Timur"]);
  assert.deepEqual(book.rows[0].scores.map((s) => s && `${s.correct}/${s.total}`), ["2/2", "1/2"]);
  assert.equal(book.rows[0].average, 75);
  // A quiz Timur has no mark for is an empty cell, not a zero, and does not pull his average down.
  assert.deepEqual(book.rows[1].scores.map((s) => s && s.correct), [0, null]);
  assert.equal(book.rows[1].average, 0);
  assert.deepEqual(book.averages, [50, 50]);
});
