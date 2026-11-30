// Visual & UX Bible 1.28.0 sections 13.17 and 13.18: "Who has what" and "Give work" on Assign → Assign targeted practice.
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

async function open(code, { failReport = false, failAssign = 0 } = {}) {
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
    } else if (fn === "rpc_ielts_learning_assign_many") {
      // The server's rules in miniature: a task already given is left alone; Bek has no finished Listening screener.
      if (!body.p_dry_run && failAssign-- > 0) return new Response(JSON.stringify({ message: "unavailable" }), { status: 503 });
      const assigned = [], skipped = [];
      for (const t of body.p_tasks) for (const id of body.p_students) {
        const has = report().students.find((s) => s.id === id).items.some((i) => i.key === "targeted:" + t);
        if (has) skipped.push({ student_id: id, task_code: t, skill: "listening", why: "already_given" });
        else if (id === "s2") skipped.push({ student_id: id, task_code: t, skill: "listening", why: "needs_screener" });
        else assigned.push({ student_id: id, task_code: t, id: body.p_dry_run ? null : `new-${id}-${t}` });
      }
      data = { assigned, skipped, dry_run: body.p_dry_run, note: body.p_note ?? "Next steps of your lesson." };
    } else if (fn === "rpc_ielts_notify_students") data = { keys: body.p_refs, queued: body.p_refs.length };
    else if (fn === "rpc_ielts_email_status") data = { total: 0, waiting: 0, sent: 0, delivered: 0, no_email: 0, turned_off: 0, not_delivered: 0 };
    else throw Error("Unexpected request " + fn);
    return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  w.eval(code);
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 20)); }
    throw Error("UI did not settle: " + w.document.body.textContent.slice(0, 400));
  };
  const button = (text) => [...w.document.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
  const type = (el, value) => { Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype, "value").set.call(el, value); el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const change = (el, value) => { Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, "value").set.call(el, value); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const close = () => { try { w.root.unmount(); dom.window.close(); } catch { /* closed */ } };
  return { w, errors, calls, wait, button, change, type, close };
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
    const more = m.w.document.querySelector("details.itn-wt-more");
    assert.equal(more.open, false, "the one-student form is kept, folded away");
    assert.match(more.querySelector("summary").textContent, /^One student, one task/);
    assert.ok(more.contains(m.button("Confirm and assign")));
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

const plan = (w) => [...w.document.querySelectorAll(".itn-wt-plan p")].map((p) => p.textContent);
const tick = (w, name) => rowOf(w, name).querySelector('input[type="checkbox"]').click();
const stepButton = (w, code) => [...w.document.querySelectorAll(".itn-wt-step")].find((b) => b.textContent.includes(code));
const sends = (m) => m.calls.filter((c) => c.fn === "rpc_ielts_learning_assign_many" && !c.body.p_dry_run);

test("Give step n ticks that student and step; one click then assigns it and the lists read again", async () => {
  const m = await open(assignCode);
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    const give = rowOf(m.w, "Aida").querySelector("button.itn-wt-give");
    assert.equal(give.textContent, "Give step 3");
    assert.equal(give.getAttribute("aria-label"), "Give Aida step 3 of 6: Notes in different words");
    assert.equal(m.w.document.querySelector(".itn-wt-send").disabled, true, "nothing can be sent before a choice");
    give.click();
    await m.wait(() => plan(m.w)[0] === "Checking this choice…");
    await m.wait(() => /new task/.test(plan(m.w)[0] ?? ""));
    assert.equal(rowOf(m.w, "Aida").querySelector('input[type="checkbox"]').checked, true);
    assert.equal(stepButton(m.w, "L-032").getAttribute("aria-pressed"), "true");
    assert.match(stepButton(m.w, "L-032").textContent, /New for this student/);
    assert.match(m.w.document.querySelector(".itn-wt-who").textContent, /1 student ticked: Aida/);
    assert.equal(m.w.document.activeElement, m.w.document.querySelector(".itn-wt-assign"), "focus moves to Give work");
    assert.deepEqual(plan(m.w), ["1 new task for 1 student."]);
    assert.equal(sends(m).length, 0, "checking a choice writes nothing");
    const reads = m.calls.filter((c) => c.fn === "rpc_ielts_class_report").length;
    m.button("Assign 1 task").click();
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-done"));
    const sent = sends(m);
    assert.equal(sent.length, 1);
    assert.deepEqual({ ...sent[0].body, p_request: "x" }, { p_school: "school-a", p_students: ["s1"], p_tasks: ["l32"], p_note: null, p_due: null, p_request: "x", p_dry_run: false });
    assert.match(m.w.document.querySelector(".itn-wt-done").textContent, /Assigned 1 task to 1 student\./);
    await m.wait(() => m.calls.some((c) => c.fn === "rpc_ielts_notify_students"));
    assert.deepEqual(m.calls.find((c) => c.fn === "rpc_ielts_notify_students").body, { p_event: "targeted_assigned", p_refs: ["new-s1-l32"], p_remind_due: false });
    await m.wait(() => m.calls.filter((c) => c.fn === "rpc_ielts_class_report").length === reads + 1);
    assert.equal(m.calls.filter((c) => c.fn === "rpc_ielts_learning_workspace").length, 2, "the page's own lists read again");
    assert.equal(rowOf(m.w, "Aida").querySelector('input[type="checkbox"]').checked, false, "the choice is cleared after sending");
    assert.equal(m.calls.some((c) => c.fn === "rpc_ielts_learning_allocate"), false);
    assert.deepEqual(m.errors, []);
  } finally { m.close(); }
});

test("several students and a whole lesson go in one request; everyone left out is named with the reason", async () => {
  const m = await open(assignCode);
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    m.w.document.querySelector('.itn-wt-grid thead input[type="checkbox"]').click();
    m.button("Choose all 3 steps").click();
    await m.wait(() => plan(m.w).length > 1);
    assert.match(m.w.document.querySelector(".itn-wt-who").textContent, /3 students ticked: Aida, Bek, Cara/);
    assert.match(stepButton(m.w, "L-030").textContent, /New for 1, already given to 2/);
    assert.match(stepButton(m.w, "L-032").textContent, /New for 2, already given to 1/);
    assert.deepEqual(plan(m.w), [
      "4 new tasks for 2 students.",
      '5 tasks already given will be left as they are. To repeat a task, use "One student, one task" below.',
    ]);
    const note = m.w.document.querySelector(".itn-wt-note textarea");
    m.type(note, "short");
    await m.wait(() => !!m.w.document.querySelector('.itn-wt-assign [role="alert"]'));
    assert.match(m.w.document.querySelector('.itn-wt-assign [role="alert"]').textContent, /at least 10 characters, or leave the note empty/);
    assert.equal(m.button("Assign 4 tasks").disabled, true);
    m.type(note, "  Finish these before Thursday's lesson.  ");
    await m.wait(() => !m.button("Assign 4 tasks").disabled);
    m.w.document.querySelector('.itn-wt-assign .ix-check input').click();
    m.button("Assign 4 tasks").click();
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-done"));
    const body = sends(m)[0].body;
    assert.deepEqual([body.p_students, body.p_tasks, body.p_note], [["s1", "s2", "s3"], ["l30", "l31", "l32"], "Finish these before Thursday's lesson."]);
    assert.match(m.w.document.querySelector(".itn-wt-done").textContent, /Assigned 4 tasks to 2 students\..*5 tasks already given and left as they are/);
    assert.equal(m.calls.some((c) => c.fn === "rpc_ielts_notify_students"), false, "no email when the teacher unticked it");
  } finally { m.close(); }
});

test("a student without a finished screener is named before and after; a failed send keeps the choice and its request", async () => {
  const m = await open(assignCode, { failAssign: 1 });
  try {
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-grid"));
    m.change(m.w.document.querySelectorAll(".itn-wt .itn-cr-controls select")[1], "reading:lesson:18");
    await m.wait(() => m.w.document.querySelectorAll(".itn-wt-step").length === 1);
    tick(m.w, "Bek"); tick(m.w, "Cara");
    stepButton(m.w, "R-074").click();
    await m.wait(() => plan(m.w).length > 1);
    assert.deepEqual(plan(m.w), ["1 new task for 1 student.", "Bek needs a finished Listening screener first, so will get no Listening task."]);
    m.button("Assign 1 task").click();
    await m.wait(() => /Nothing was assigned\. Your choice is kept/.test(m.w.document.querySelector(".itn-wt-assign").textContent));
    assert.equal(rowOf(m.w, "Cara").querySelector('input[type="checkbox"]').checked, true);
    m.button("Assign 1 task").click();
    await m.wait(() => !!m.w.document.querySelector(".itn-wt-done"));
    const [first, second] = sends(m);
    assert.equal(first.body.p_request, second.body.p_request, "the retry is the same request, so nothing can be given twice");
    assert.match(m.w.document.querySelector(".itn-wt-done").textContent, /Assigned 1 task to 1 student\.Bek needs a finished Listening screener first, so got no Listening task\./);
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
    assert.equal(m.w.document.querySelectorAll('.itn-wt-step[aria-pressed="true"]').length, 0, "steps are cleared when the lesson changes");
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
    assert.equal(m.w.document.querySelector("details.itn-wt-more").open, true, "and it is open, because it is the only way left");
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
