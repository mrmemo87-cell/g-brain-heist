import test from "node:test";
import assert from "node:assert/strict";
import { ieltsAppRedirect, isIeltsAppPath, paperAppRedirect, readAppFlavor } from "../src/lib/appFlavor";
import { printFrameState } from "../src/native/paperPrint";

test("only an explicit paper or ielts build is one of the small apps", () => {
  assert.equal(readAppFlavor("paper"), "paper");
  assert.equal(readAppFlavor(" Paper "), "paper");
  assert.equal(readAppFlavor("ielts"), "ielts");
  assert.equal(readAppFlavor(" IELTS "), "ielts");
  assert.equal(readAppFlavor(undefined), "main");
  assert.equal(readAppFlavor("school"), "main");
});

test("the IELTS app sends every page outside IELTS to the IELTS home, keeping sign-in details", () => {
  assert.equal(ieltsAppRedirect("/"), "/ielts");
  assert.equal(ieltsAppRedirect("/teacher"), "/ielts");
  assert.equal(ieltsAppRedirect("/paper"), "/ielts");
  assert.equal(ieltsAppRedirect("/ielts-prep"), "/ielts");
  assert.equal(ieltsAppRedirect("/", "?tab=shop", "#access_token=abc"), "/ielts?tab=shop#access_token=abc");
  for (const kept of ["/ielts", "/ielts/course", "/ielts/exam/abc", "/ielts/website", "/auth/callback", "/auth/reset", "/privacy.html", "/terms.html", "/refund.html", "/delete-account.html"]) {
    assert.equal(ieltsAppRedirect(kept), null, kept);
    assert.equal(isIeltsAppPath(kept), true, kept);
  }
  assert.equal(isIeltsAppPath("/ieltsx"), false);
  assert.equal(isIeltsAppPath("/pricing.html"), false);
});

test("the Paper app sends every page outside the tool to it, keeping sign-in details", () => {
  assert.equal(paperAppRedirect("/"), "/paper");
  assert.equal(paperAppRedirect("/ielts/course"), "/paper");
  assert.equal(paperAppRedirect("/auth/callback", "?next=x", "#access_token=abc"), "/paper?next=x#access_token=abc");
  assert.equal(paperAppRedirect("/paper"), null);
  assert.equal(paperAppRedirect("/paper/quiz/1/scan"), null);
  assert.equal(paperAppRedirect("/privacy.html"), null);
  assert.equal(paperAppRedirect("/delete-account.html"), null);
  assert.equal(paperAppRedirect("/paperwork"), "/paper");
});

const frame = (button: { disabled: boolean; textContent: string } | null, status = "") => ({
  getElementById: (id: string) => (id === "print" ? button : id === "print-status" ? { textContent: status } : null),
}) as unknown as Document;

test("the app waits for the pages, prints when they are ready, and stops with the reason when they fail", () => {
  assert.deepEqual(printFrameState(frame(null)), { state: "working" });
  assert.deepEqual(printFrameState(frame({ disabled: true, textContent: "Preparing…" })), { state: "working" });
  assert.deepEqual(printFrameState(frame({ disabled: false, textContent: "Print / Save PDF" })), { state: "ready" });
  assert.deepEqual(printFrameState(frame({ disabled: true, textContent: "Images unavailable" }, "A question image could not load.")), { state: "failed", reason: "A question image could not load." });
  assert.deepEqual(printFrameState(frame({ disabled: true, textContent: "Check page layout" })), { state: "failed", reason: "The pages could not be prepared. Try again." });
});
