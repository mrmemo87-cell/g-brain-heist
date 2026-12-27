import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { cleanReadyQuiz, readyQuizQuestions } from "../src/lib/paperReadyQuizzes";
import { quizProblems, tidyQuestion } from "../services/paperQuizService";

// The quizzes live in the database; the seed is the JSON inside the migration that creates the table.
function seededQuizzes(): unknown[] {
  const root = [process.cwd(), path.resolve(process.cwd(), "..")].find((dir) => fs.existsSync(path.join(dir, "supabase/migrations")))!;
  const sql = fs.readFileSync(path.join(root, "supabase/migrations/20261228090000_paper_ready_quizzes.sql"), "utf8");
  const json = sql.split("$ready$")[1];
  return JSON.parse(json) as unknown[];
}

test("every seeded ready-made quiz passes the app's own check and prints as it is", () => {
  const rows = seededQuizzes();
  assert.ok(rows.length >= 3);
  const quizzes = rows.map(cleanReadyQuiz);
  assert.ok(quizzes.every(Boolean), "a seeded quiz was rejected");
  assert.equal(new Set(quizzes.map((q) => q!.id)).size, quizzes.length);
  assert.equal(new Set(quizzes.map((q) => q!.title)).size, quizzes.length, "two quizzes share a title");
  for (const ready of quizzes) {
    const questions = readyQuizQuestions(ready!);
    assert.deepEqual(quizProblems({ title: ready!.title, questions }), [], ready!.id);
    questions.forEach((q, i) => {
      assert.equal(q.id, `q${i + 1}`);
      assert.equal(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.options.length, `${ready!.id} ${q.id} repeats a choice`);
      assert.deepEqual(tidyQuestion(q), q, "nothing to tidy");
    });
    const counts = [0, 0, 0, 0];
    ready!.questions.forEach((q) => counts[q.correct]++);
    assert.ok(Math.max(...counts) <= 4, `${ready!.id} answer key leans on one letter: ${counts.join(",")}`);
  }
});

test("rows that would not print are left out", () => {
  const good = { id: "x", title: "T", subject: "S", blurb: "", questions: [{ text: "Q", options: ["a", "b"], correct: 1 }] };
  assert.ok(cleanReadyQuiz(good));
  assert.equal(cleanReadyQuiz({ ...good, questions: [] }), null);
  assert.equal(cleanReadyQuiz({ ...good, questions: [{ text: "Q", options: ["a"], correct: 0 }] }), null);
  assert.equal(cleanReadyQuiz({ ...good, questions: [{ text: "Q", options: ["a", "b"], correct: 2 }] }), null);
  assert.equal(cleanReadyQuiz({ ...good, questions: [{ text: "Q", options: ["a", ""], correct: 0 }] }), null);
  assert.equal(cleanReadyQuiz({ ...good, questions: [{ text: "", options: ["a", "b"], correct: 0 }] }), null);
  assert.equal(cleanReadyQuiz({ ...good, title: "" }), null);
  assert.equal(cleanReadyQuiz(null), null);
});

test("a copy is its own: changing it does not change the ready-made quiz", () => {
  const ready = cleanReadyQuiz(seededQuizzes()[0])!;
  const copy = readyQuizQuestions(ready);
  copy[0].options[0] = "changed";
  assert.notEqual(ready.questions[0].options[0], "changed");
});
