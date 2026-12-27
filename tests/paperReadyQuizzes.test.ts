import test from "node:test";
import assert from "node:assert/strict";
import { READY_QUIZZES, readyQuizQuestions } from "../src/lib/paperReadyQuizzes";
import { PAPER_MAX_OPTIONS, PAPER_MIN_OPTIONS, quizProblems, tidyQuestion } from "../services/paperQuizService";

test("every ready-made quiz is printable as it is: no problems, one correct answer, no repeated choices", () => {
  assert.ok(READY_QUIZZES.length >= 2);
  assert.equal(new Set(READY_QUIZZES.map((q) => q.id)).size, READY_QUIZZES.length);
  for (const ready of READY_QUIZZES) {
    const questions = readyQuizQuestions(ready);
    assert.deepEqual(quizProblems({ title: ready.title, questions }), [], ready.id);
    questions.forEach((q, i) => {
      assert.equal(q.id, `q${i + 1}`);
      assert.ok(q.options.length >= PAPER_MIN_OPTIONS && q.options.length <= PAPER_MAX_OPTIONS);
      assert.ok(q.correct >= 0 && q.correct < q.options.length, `${ready.id} ${q.id}`);
      assert.equal(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.options.length, `${ready.id} ${q.id} repeats a choice`);
      assert.deepEqual(tidyQuestion(q), q, "nothing to tidy");
    });
  }
});

test("a copy is its own: changing it does not change the ready-made quiz", () => {
  const copy = readyQuizQuestions(READY_QUIZZES[0]);
  copy[0].options[0] = "changed";
  assert.notEqual(READY_QUIZZES[0].questions[0].options[0], "changed");
});

test("answer keys are not all the same letter, so a guessing pattern does not score well", () => {
  for (const ready of READY_QUIZZES) {
    const counts = [0, 0, 0, 0];
    ready.questions.forEach((q) => counts[q.correct]++);
    assert.ok(Math.max(...counts) <= 4, `${ready.id}: ${counts.join(",")}`);
  }
});
