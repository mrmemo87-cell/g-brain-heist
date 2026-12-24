import test from "node:test";
import assert from "node:assert/strict";
import { clearPaperDraft, restorablePaperDraft, stashPaperDraft } from "../src/lib/paperDraftStash";
import type { PaperQuestion } from "../services/paperQuizService";

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); }, size: () => map.size };
};
const q = (text: string, options = ["a", "b", "c", "d"]): PaperQuestion => ({ id: text, text, options, correct: 0 });
const saved = { title: "Unit 4", questions: [q("one")], updatedAt: "2026-12-24T06:00:00Z" };

test("typing that never reached the server is given back when the quiz is opened again", () => {
  const s = memory();
  stashPaperDraft("z", saved.updatedAt, { title: "Unit 4 quiz", questions: [q("one"), q("two")] }, s);
  assert.deepEqual(restorablePaperDraft("z", saved, false, s), { title: "Unit 4 quiz", questions: [q("one"), q("two")], keyOnly: false });
});

test("a copy is dropped once the quiz has been saved again, or when it matches what is saved", () => {
  const s = memory();
  stashPaperDraft("z", "2026-12-23T00:00:00Z", { title: "Old typing", questions: [q("old")] }, s);
  assert.equal(restorablePaperDraft("z", saved, false, s), null);
  assert.equal(s.size(), 0);
  stashPaperDraft("z", saved.updatedAt, { title: saved.title, questions: saved.questions }, s);
  assert.equal(restorablePaperDraft("z", saved, false, s), null);
});

test("a printed quiz never gets back typing that changes the number of questions or choices", () => {
  const s = memory();
  stashPaperDraft("z", saved.updatedAt, { title: "Unit 4", questions: [q("one"), q("two")] }, s);
  assert.equal(restorablePaperDraft("z", saved, true, s), null);
  stashPaperDraft("z", saved.updatedAt, { title: "Unit 4", questions: [q("one", ["a", "b"])] }, s);
  assert.equal(restorablePaperDraft("z", saved, true, s), null);
  stashPaperDraft("z", saved.updatedAt, { title: "Unit 4", questions: [{ ...q("one"), text: "one, reworded" }] }, s);
  assert.equal(restorablePaperDraft("z", saved, true, s)?.questions[0].text, "one, reworded");
});

test("a damaged copy is ignored and cleared, and clearing is safe when nothing is kept", () => {
  const s = memory();
  s.setItem("bh-paper-draft:z", "{not json");
  assert.equal(restorablePaperDraft("z", saved, false, s), null);
  s.setItem("bh-paper-draft:z", JSON.stringify({ base: saved.updatedAt, title: "x", questions: [{ id: 1 }] }));
  assert.equal(restorablePaperDraft("z", saved, false, s), null);
  assert.equal(s.size(), 0);
  clearPaperDraft("z", s);
});

test("switching a quiz to answer key only counts as unsaved typing", () => {
  const s = memory();
  stashPaperDraft("z", saved.updatedAt, { title: saved.title, questions: saved.questions, keyOnly: true }, s);
  assert.equal(restorablePaperDraft("z", saved, false, s)?.keyOnly, true);
});
