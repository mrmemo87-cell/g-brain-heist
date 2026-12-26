import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { compactAnswers } from "../services/paperQuizPrint";
import { planBookletPrint } from "../src/lib/paperScan/printBooklets";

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
