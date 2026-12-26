import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { compactAnswers } from "../services/paperQuizPrint";
import { planBookletPrint, prepareBookletPrint } from "../src/lib/paperScan/printBooklets";

test("one-sided answer sheets for a class have no blank pages; two-sided ones keep students apart", () => {
  const one = planBookletPrint([1, 1, 1, 1], { keepTogether: true, duplex: false, pagesPerSide: 1 });
  assert.equal(one.blankPages, 0);
  assert.equal(one.totalPages, 4);
  const both = planBookletPrint([1, 1, 1, 1], { keepTogether: true, duplex: true, pagesPerSide: 1 });
  assert.equal(both.totalPages, 7);
  assert.equal(both.physicalSheets, 4);
});

test("only questions whose answers are all short are printed two to a row", () => {
  const list = (id: string, answers: string[]) => `<section class="document-card"><ol id="${id}">${answers.map((a) => `<li><span>${a}</span></li>`).join("")}</ol></section>`;
  const { document } = new JSDOM(`<div class="question-pack">${list("short", ["Teachers", "Mechanics", "Doctors", "Astronauts"])}${list("long", ["Teachers", "Because it lets the class see every one of its marks at once"])}</div>`).window;
  compactAnswers(document);
  assert.equal(document.getElementById("short")!.className, "two-up");
  assert.equal(document.getElementById("long")!.className, "");
});

test("two-sided: the answer sheet is always on the front of its own paper, for every student", () => {
  const page = (kind: string) => `<section class="print-page ${kind}"></section>`;
  for (const questionPages of [0, 1, 2, 3, 4]) for (const duplex of [false, true]) {
    const booklet = `<article class="student-booklet">${page("question-page").repeat(questionPages)}${page("sheet")}</article>`;
    const { document } = new JSDOM(booklet.repeat(5)).window;
    prepareBookletPrint(document, { keepTogether: true, duplex, pagesPerSide: 1, separateAnswerSheet: true });
    const pages = Array.from(document.querySelectorAll(".print-page"));
    if (!duplex) { assert.equal(pages.length, 5 * (questionPages + 1)); continue; }
    const owner = (p: Element) => Array.from(document.querySelectorAll(".student-booklet")).indexOf(p.parentElement!);
    pages.forEach((p, i) => {
      if (p.classList.contains("sheet")) {
        assert.equal(i % 2, 0, "on a front side");
        const back = pages[i + 1];
        assert.ok(!back || back.classList.contains("blank-page"), "blank behind it");
      }
      if (i % 2 === 1) assert.equal(owner(pages[i - 1]), owner(p), "one student per paper");
    });
  }
});
