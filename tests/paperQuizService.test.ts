import test from "node:test";
import assert from "node:assert/strict";
import {
  blankQuestion,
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
  const quiz = { id: "12345678-aaaa-bbbb-cccc-123456789abc", classId: "c", title: "T", createdAt: "", updatedAt: "", questions: [q(0, ["a", "b"], "q1"), q(1, ["a", "b", "c"], "q2")] };
  assert.deepEqual(scanQuestions(quiz), [{ questionId: "q1", orderIndex: 1, options: ["a", "b"] }, { questionId: "q2", orderIndex: 2, options: ["a", "b", "c"] }]);
  assert.equal(quizCode(quiz.id), "BHP-123456");
  assert.equal(layoutFingerprint(quiz), layoutFingerprint({ ...quiz, title: "Renamed" }));
  assert.notEqual(layoutFingerprint(quiz), layoutFingerprint({ ...quiz, questions: [q(0, ["a", "b", "c"], "q1"), quiz.questions[1]] }));
});
