// Visual & UX Bible 1.27.0 section 13.17: "Who has what" on Assign → Assign targeted practice.
import { JSDOM, VirtualConsole } from "jsdom";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { build } from "esbuild";

const bundle = async (props) => (await build({
  stdin: {
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';
import {RouterProvider,createBrowserRouter} from './src/lib/router';
import Page from './src/pages/ielts/IeltsLearningTeacher';
window.root=createRoot(document.getElementById('root'));
window.root.render(<RouterProvider router={createBrowserRouter([{path:'*',element:<div className="il-shell"><Page schoolId="school-a" ${props}/></div>}])}/>);`,
    loader: "tsx", resolveDir: process.cwd(),
  },
  bundle: true, format: "iife", write: false, loader: { ".css": "empty" }, logLevel: "silent",
  define: { "import.meta": JSON.stringify({ env: { VITE_SUPABASE_URL: "https://test.supabase.co", VITE_SUPABASE_ANON_KEY: "test-key" } }) },
})).outputFiles[0].text;
const assignCode = await bundle(""), reviewCode = await bundle("reviewOnly");

const day = (n) => new Date(Date.now() + n * 86400000).toISOString();
const task = (code, display, title, skill = "listening") => ({ code, display_code: display, title, skill, purpose: "guided_practice", released: true, approved: true,
  requires_review: false, questions: [], content: {}, success_description: "Check the final detail.", pilot_student: "", pilot_student_name: "", version: "1", instructions: "", content_sha256: "x" });
const tasks = [
  task("l31", "L-031", "Listening Lesson 10 step 2 of 6: Expected or actual?"),
  task("l30", "L-030", "Listening Lesson 10 step 1 of 6: Follow the signposts"),
  task("l32", "L-032", "Listening Lesson 10 step 3 of 6: Notes in different words"),
  task("r74", "R-074", "Lesson 18 step 1 of 6: Skim first: one line per paragraph", "reading"),
];
const allocation = { id: "alloc-1", task_code: "l31", student_id: "s1", display_code: "L-031", title: tasks[0].title, purpose: "guided_practice", skill: "listening",
  status: "submitted", student_name: "Aida", reason: "Working on signposts", due_at: null, reviewed: false, assigned_at: day(-2) };
const item = (code, over = {}) => ({ key: "targeted:" + code, kind: "targeted_practice", title: code, code: null, skill: "listening", assigned_at: day(-2), due_at: null,
  status: "not_started", done_at: null, score: null, review: null, ...over });
const report = (scope) => ({
  school_id: "school-a", scope, generated_at: day(0), classes: ["10A"], batches: [{ id: "batch-1", name: "May group" }],
  students: [
    { id: "s1", name: "Aida", class_name: "10A", items: [
      item("l30", { status: "done", done_at: day(-1), score: { raw: 6, total: 6 }, review: "reviewed" }),
      item("l31", { status: "done", done_at: day(-1), score: { raw: 4, total: 6 }, review: "waiting" }),
      { key: "mock:b", kind: "speaking_mock", title: "Speaking practice mock · Mock B", code: null, skill: "speaking", assigned_at: day(-5), due_at: null, status: "done", done_at: day(-4), score: null, band: { value: 6.5, label: "Teacher Speaking band · practice mock" }, review: "reviewed" },
    ] },
    { id: "s2", name: "Bek", class_name: "10A", items: [item("l30", { status: "in_progress" }), item("l31"), item("l32", { due_at: day(-1) })] },
    { id: "s3", name: "Cara", class_name: null, items: [] },
  ],
});
const people = [{ id: "s1", name: "Aida", listening: { attempt_id: "src-1", reviewed: true } }, { id: "s2", name: "Bek", listening: null }, { id: "s3", name: "Cara", listening: { attempt_id: "src-3", reviewed: true } }];

async function open(code, { failReport = false } = {}) {
  const errors = [], calls = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/ielts/programme?programmeSection=practice&practice=targeted", runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  Object.assign(w, { TextEncoder, TextDecoder, Request, Response, Headers });
  w.crypto.randomUUID = randomUUID;
  w.fetch = async (url, init) => {
    const fn = String(url).split("/").pop();
    const body = init?.body ? JSON.parse(init.body) : {};
    calls.push({ fn, body });
    let data;
    if (fn === "rpc_ielts_learning_workspace") data = { manager: true, pilot_only: false, tasks, allocations: [allocation] };
    else if (fn === "rpc_ielts_programme_workspace") { const q = String(body.p_search ?? "").toLowerCase(); const students = people.filter((p) => p.name.toLowerCase().includes(q)); data = { students, total_students: students.length }; }
    else if (fn === "rpc_ielts_teacher_material_usage") data = body.p_items.map((i) => ({ ...i, assigned_count: 0, students_count: 0, active_count: 0, submitted_count: 0, completed_count: 0, shared_count: 0, last_assigned_at: null, latest_assignment_id: null }));
    else if (fn === "rpc_ielts_class_report") {
      if (failReport) return new Response(JSON.stringify({ message: "unavailable" }), { status: 503 });
      data = report({ kind: body.p_scope, value: body.p_value, name: null });
    } else throw Error("Unexpected request " + fn);
    return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  w.eval(code);
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 20)); }
    throw Error("UI did not settle: " + w.document.body.textContent.slice(0, 400));
  };
  const button = (text) => [...w.document.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
  const change = (el, value) => { Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, "value").set.call(el, value); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const close = () => { try { w.root.unmount(); dom.window.close(); } catch { /* closed */ } };
  return { w, errors, calls, wait, button, change, close };
}
const rowOf = (w, name) => [...w.document.querySelectorAll(".itn-wt-grid tbody tr")].find((r) => r.querySelector(".itn-wt-name").textContent === name);
const cellsOf = (w, name) => [...rowOf(w, name).querySelectorAll("td .itn-cr-cell")].map((c) => c.textContent);

test("Who has what: one row per student, one column per step in teaching order, with true states", async () => {
  const m = await open(assignCode);
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    assert.deepEqual(m.calls.find((c) => c.fn === "rpc_ielts_class_report").body, { p_school_id: "school-a", p_scope: "all", p_value: null });
    assert.equal(m.calls.filter((c) => c.fn === "rpc_ielts_class_report").length, 1, "one scoped read, no per-student requests");
    const heads = [...m.w.document.querySelectorAll(".itn-wt-grid thead th")].map((h) => h.textContent);
    assert.deepEqual(heads, ["Student", "Step 1 · L-030Follow the signposts", "Step 2 · L-031Expected or actual?", "Step 3 · L-032Notes in different words", "Progress and next step"]);
    assert.deepEqual(cellsOf(m.w, "Aida").map((t) => t.split(" · ")[0]), ["6 / 6feedback shared", "4 / 6to review", "·Not given"]);
    assert.deepEqual(cellsOf(m.w, "Bek"), ["Started", "Not started", "Overdue"]);
    assert.deepEqual(cellsOf(m.w, "Cara"), ["·Not given", "·Not given", "·Not given"]);
    assert.equal(rowOf(m.w, "Aida").querySelector(".itn-cr-done").textContent, "2 of 2 done · 1 to review");
    assert.match(rowOf(m.w, "Cara").textContent, /Nothing given yet/);
    assert.match(rowOf(m.w, "Bek").textContent, /All given/);
    const tracker = m.w.document.querySelector(".itn-wt");
    assert.doesNotMatch(tracker.textContent, /Band 6\.5|Speaking practice mock/, "only targeted practice of the chosen lesson is listed");
    assert.match(tracker.textContent, /not IELTS bands/);
    assert.match(tracker.textContent, /participation, not improvement/);
    assert.equal([...m.w.document.querySelectorAll("h3")].some((h) => h.textContent === "Assigned work and reviews"), false, "the flat list is replaced");
    assert.ok(tracker.compareDocumentPosition(m.w.document.querySelector(".bh-ielts-targeted-form")) & m.w.Node.DOCUMENT_POSITION_FOLLOWING, "status first, then the form");
    assert.deepEqual(m.errors, []);
  } finally { m.close(); }
});

test("filters count students by what needs the teacher; a cell opens its saved assignment", async () => {
  const m = await open(assignCode);
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    const chips = [...m.w.document.querySelectorAll('.itn-wt [aria-label="Show students"] button')].map((b) => b.textContent);
    assert.deepEqual(chips, ["Everyone 3", "To review 1", "Started 1", "Not started 1", "Nothing given 1"]);
    m.button("To review 1").click();
    await m.wait(() => m.w.document.querySelectorAll(".itn-wt-grid tbody tr").length === 1);
    assert.ok(rowOf(m.w, "Aida"));
    assert.equal(m.button("To review 1").getAttribute("aria-pressed"), "true");
    const link = rowOf(m.w, "Aida").querySelector("button.itn-wt-link");
    assert.match(link.textContent, /^4 \/ 6to review · Aida · L-031 · Expected or actual\? · Done · 4 \/ 6 · to review · open this assignment$/);
    assert.equal(rowOf(m.w, "Aida").querySelectorAll("button.itn-wt-link").length, 1, "only work with a known saved assignment is a link");
    m.button("Nothing given 1").click();
    await m.wait(() => !!rowOf(m.w, "Cara") && !rowOf(m.w, "Aida"));
    m.button("Everyone 3").click();
    await m.wait(() => !!rowOf(m.w, "Aida"));
    rowOf(m.w, "Aida").querySelector("button.itn-wt-link").click();
    await m.wait(() => m.w.location.pathname === "/ielts/practice/targeted/alloc-1");
  } finally { m.close(); }
});

test("Give step n opens the form on that student and step; nothing is assigned by the tracker itself", async () => {
  const m = await open(assignCode);
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    const give = rowOf(m.w, "Aida").querySelector("button.itn-wt-give");
    assert.equal(give.textContent, "Give step 3");
    assert.equal(give.getAttribute("aria-label"), "Give Aida step 3 of 6: Notes in different words");
    give.click();
    const student = () => m.w.document.querySelector('select[aria-label="Available student for this material"]');
    await m.wait(() => student().value === "s1");
    const chosen = [...m.w.document.querySelectorAll(".il-picker-step--on")].map((b) => b.textContent);
    assert.equal(chosen.length, 1);
    assert.match(chosen[0], /L-032/);
    assert.equal(m.w.document.activeElement, m.w.document.querySelector(".bh-ielts-targeted-form"), "focus moves to the form");
    assert.equal(m.button("Confirm and assign").disabled, true, "the reason and every other check still apply");
    assert.equal(m.calls.some((c) => c.fn === "rpc_ielts_learning_allocate"), false);
    rowOf(m.w, "Cara").querySelector("button.itn-wt-give").click();
    await m.wait(() => student().value === "s3");
    assert.match(m.w.document.querySelector(".il-picker-step--on").textContent, /L-030/);
  } finally { m.close(); }
});

test("choosing a batch or a lesson reads once more for that scope and shows that lesson's steps", async () => {
  const m = await open(assignCode);
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    const [scope, lesson] = m.w.document.querySelectorAll(".itn-wt .itn-cr-controls select");
    assert.deepEqual([...lesson.querySelectorAll("optgroup")].map((g) => g.label), ["Listening", "Reading"]);
    assert.equal(lesson.value, "listening:lesson:10", "opens on the lesson given most recently");
    m.change(scope, "batch:batch-1");
    await m.wait(() => m.calls.filter((c) => c.fn === "rpc_ielts_class_report").length === 2);
    assert.deepEqual(m.calls.filter((c) => c.fn === "rpc_ielts_class_report")[1].body, { p_school_id: "school-a", p_scope: "batch", p_value: "batch-1" });
    m.change(m.w.document.querySelectorAll(".itn-wt .itn-cr-controls select")[1], "reading:lesson:18");
    await m.wait(() => m.w.document.querySelectorAll(".itn-wt-grid thead th").length === 3);
    assert.match(m.w.document.querySelector(".itn-wt-grid thead").textContent, /R-074/);
    assert.equal(rowOf(m.w, "Aida").querySelector("button.itn-wt-give").textContent, "Give step 1");
  } finally { m.close(); }
});

test("when the tracker cannot load it says so, offers a retry and the earlier list stands in", async () => {
  const m = await open(assignCode, { failReport: true });
  try {
    await m.wait(() => !!m.w.document.querySelector('.itn-wt [role="alert"]'));
    assert.match(m.w.document.querySelector('.itn-wt [role="alert"]').textContent, /could not be opened just now\. Nothing was changed\./);
    assert.ok(m.button("Try again"));
    await m.wait(() => [...m.w.document.querySelectorAll("h3")].some((h) => h.textContent === "Assigned work and reviews"));
    assert.match(m.w.document.body.textContent, /Aida · L-031/);
    assert.ok(m.button("Confirm and assign"), "the assign form is still there");
  } finally { m.close(); }
});

test("the review desk keeps its own list and never loads the tracker", async () => {
  const m = await open(reviewCode);
  try {
    await m.wait(() => [...m.w.document.querySelectorAll("h3")].some((h) => h.textContent === "Assigned work and reviews"));
    assert.equal(m.w.document.querySelector(".itn-wt"), null);
    assert.equal(m.calls.some((c) => c.fn === "rpc_ielts_class_report"), false);
  } finally { m.close(); }
});
