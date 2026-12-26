import test from "node:test";
import assert from "node:assert/strict";
import { firstQuizSteps, initials, newQuizTitle } from "../src/lib/paperGuide";

const none = { classes: 0, students: 0, quizzes: 0, printed: 0, marked: 0 };
const next = (have: typeof none) => firstQuizSteps(have).findIndex((s) => !s.done);

test("the first-quiz guide moves one step at a time and ends once a sheet is marked", () => {
  assert.equal(next(none), 0);
  // A class with no names in it is not finished: sheets need students.
  assert.equal(next({ ...none, classes: 1 }), 0);
  assert.equal(next({ ...none, classes: 1, students: 20 }), 1);
  assert.equal(next({ ...none, classes: 1, students: 20, quizzes: 1 }), 2);
  assert.equal(next({ ...none, classes: 1, students: 20, quizzes: 1, printed: 20 }), 3);
  assert.equal(next({ classes: 1, students: 20, quizzes: 1, printed: 20, marked: 1 }), -1);
});

test("the round button shows two letters from the teacher's name", () => {
  assert.equal(initials("Mr. Sobbi"), "MS");
  assert.equal(initials("Aigerim"), "AI");
  assert.equal(initials("  "), "ME");
  assert.equal(initials("Айгерим Асанова"), "АА");
});

test("a new quiz is named after its day, so two quizzes can be told apart", () => {
  assert.equal(newQuizTitle(new Date(2026, 11, 26, 10)), "Quiz 26 Dec");
});
