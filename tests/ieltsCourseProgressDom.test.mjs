// Visual & UX Bible 1.27.1 section 13.17 and Diagnostic Bible 2.8.3 section 15.1A: course progress and student progress.
import { JSDOM, VirtualConsole } from "jsdom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({
  stdin: {
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';
import {RouterProvider,createBrowserRouter} from './src/lib/router';
import Programme from './src/pages/ielts/IeltsProgrammeWorkspace';
createRoot(document.getElementById('root')).render(<RouterProvider router={createBrowserRouter([{path:'*',element:<Programme schoolId="school-a"/>}])}/>);`,
    loader: "tsx", resolveDir: process.cwd(),
  },
  bundle: true, format: "iife", write: false, loader: { ".css": "empty" }, logLevel: "silent",
  define: { "import.meta": JSON.stringify({ env: { VITE_SUPABASE_URL: "https://test.supabase.co", VITE_SUPABASE_ANON_KEY: "test-key" } }) },
});
const code = bundle.outputFiles[0].text;
const day = (n) => new Date(Date.now() + n * 86400000).toISOString();
const units = [
  { id: 1, track: "main", position: 1, title: "Welcome" }, { id: 2, track: "main", position: 2, title: "Listening Part 1" },
  { id: 3, track: "main", position: 3, title: "Reading: TFNG" }, { id: 4, track: "main", position: 4, title: "Speaking Part 1" },
  { id: 27, track: "vocabulary", position: 1, title: "Paraphrase power" }, { id: 28, track: "vocabulary", position: 2, title: "Trends" },
];
const progress = (scope) => ({
  school_id: "school-a", scope, generated_at: day(0), classes: ["11A"], batches: [{ id: "batch-1", name: "October batch" }], units, version: 1,
  students: [
    { id: "s1", name: "Aida", class_name: "11A",
      units: [{ unit_id: 1, viewed_at: day(-9), done_at: day(-9) }, { unit_id: 2, viewed_at: day(-9), done_at: day(-8) }, { unit_id: 3, viewed_at: day(-2), done_at: null }, { unit_id: 27, viewed_at: day(-8), done_at: day(-3) }],
      tasks: [
        { unit_id: 1, position: 1, skill: "reading", title: "A café", done_at: day(-9), raw: 5, total: 6 },
        { unit_id: 2, position: 1, skill: "listening", title: "Lost property", done_at: day(-8), raw: 4, total: 6 },
        { unit_id: 2, position: 2, skill: "speaking", title: "Speaking Part 1", done_at: day(-8), review: "reviewed", band: 5.5 },
        { unit_id: 27, position: 1, skill: "vocabulary", title: "Meet the words", done_at: day(-3), raw: 5, total: 6 },
      ],
      results: [
        { skill: "listening", date: day(-9), raw: 1, total: 6, title: "Swimming course" },
        { skill: "listening", date: day(-8), raw: 4, total: 6, title: "Lost property" },
        { skill: "listening", date: day(-1), raw: 5, total: 6, title: "Lost property", repeat: true },
        { skill: "speaking", date: day(-8), band: 5.5, kind: "teacher_speaking", title: "Speaking Part 1" },
        { skill: "speaking", date: day(-2), band: 6, kind: "teacher_speaking_mock", title: "Speaking practice mock" },
      ],
      mocks: [{ code: "IELTS-M2", title: "Mock Test 2", state: "not_started", started_at: null, done_at: null, practice: null, listening: null, reading: null }] },
    { id: "s2", name: "Bek", class_name: "11A",
      units: [{ unit_id: 1, viewed_at: day(-20), done_at: day(-15) }],
      tasks: [{ unit_id: 1, position: 1, skill: "writing", title: "Opinion essay", done_at: day(-15), review: "waiting" }],
      results: [],
      mocks: [{ code: "IELTS-M2", title: "Mock Test 2", state: "done", started_at: day(-12), done_at: day(-12), practice: false, listening: 31, reading: 28 }] },
    { id: "s3", name: "Cara", class_name: null, units: [],
      tasks: [{ unit_id: 3, position: 2, skill: "writing", title: "Technology in education", done_at: day(-2), review: "reviewed", band: 5 }],
      results: [
        { skill: "writing", date: day(-12), band: 4.5, kind: "teacher_writing", title: "Mock Test 1 · Task 2 (paper)" },
        { skill: "writing", date: day(-12), band: 4, kind: "teacher_writing", title: "Mock Test 1 · Task 1 (paper)" },
        { skill: "writing", date: day(-2), band: 5, kind: "teacher_writing", title: "Technology in education" },
      ],
      mocks: [{ code: "IELTS-M2", title: "Mock Test 2", state: "in_progress", started_at: day(-1), done_at: null, practice: false, listening: 20, reading: null }] },
  ],
});
const sec = (state, extra = {}) => ({ state, ...extra });
const classReport = (scope) => ({
  school_id: "school-a", scope, generated_at: day(0), classes: ["11A"], batches: [], markbook_version: 1,
  students: [{ id: "s1", name: "Aida", class_name: "11A", items: [], markbook: { course: { done: 3, total: 26 }, official: [], mocks: [
    { key: "sitting:1", group: "paper:IELTS-M1:2026-10-24", form: "IELTS-M1", title: "Mock Test 1", delivery: "paper", source: "sitting", sat_on: "2026-10-24", practice: false, attempt_no: null,
      sections: { listening: sec("result", { raw: 24, exposed: false, indicative: { label: "5.5–6.5", low: 5.5, high: 6.5, central: 6 } }), reading: sec("result", { raw: 21, exposed: false, indicative: null }), writing: sec("not_sat"), speaking: sec("not_sat") } },
  ] } }],
});

async function open(path) {
  const errors = [], calls = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost" + path, runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  Object.assign(w, { TextEncoder, TextDecoder, Request, Response, Headers });
  w.scrollTo = () => {};
  w.fetch = async (url, init) => {
    const fn = String(url).split("/").pop();
    const body = init?.body ? JSON.parse(init.body) : {};
    calls.push({ fn, body });
    let data;
    if (fn.startsWith("schools?")) data = { name: "Test school", logo_url: null };
    else if (fn === "rpc_ielts_programme_access") data = { schools: [{ id: "school-a", name: "Test school", can_allocate: true, can_manage: true }] };
    else if (fn === "rpc_ielts_programme_workspace") data = { schools: [{ id: "school-a", name: "Test school" }], school_id: "school-a", can_allocate: true, can_manage: true, lead: null, teachers: [], students: [], total_students: 0, pending_count: 0, queue: [], classes: [], confidence: "low", readiness_available: false };
    else if (fn === "rpc_ielts_speaking_mock_overview") data = { school_id: "school-a", published_mocks: 6, students: [] };
    else if (fn === "rpc_ielts_learning_workspace") data = { manager: true, pilot_only: false, tasks: [], allocations: [] };
    else if (fn === "rpc_ielts_course_progress") data = progress({ kind: body.p_scope, value: body.p_value, name: body.p_scope === "batch" ? "October batch" : body.p_value });
    else if (fn === "rpc_ielts_class_report") data = classReport({ kind: body.p_scope, value: body.p_value, name: null });
    else throw Error("Unexpected request " + fn);
    return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  w.eval(code);
  test.after?.(() => { try { dom.window.close(); } catch { /* closed */ } });
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 20)); }
    throw Error("UI did not settle: " + w.document.body.textContent.slice(0, 400));
  };
  const button = (text) => [...w.document.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
  return { w, errors, calls, wait, button, text: () => w.document.body.textContent };
}

test("Students has Course progress: a square per unit, task results, last unit, quiet students and the open mock", async () => {
  const { w, errors, calls, wait, button, text } = await open("/ielts/programme?programmeSection=students");
  await wait(() => !!button("Course progress"));
  button("Course progress").click();
  await wait(() => !!w.document.querySelector(".icp-table"));
  assert.match(w.location.search, /report=progress/);
  assert.deepEqual(calls.find((c) => c.fn === "rpc_ielts_course_progress").body, { p_school_id: "school-a", p_scope: "all", p_value: null });
  const row = (name) => [...w.document.querySelectorAll(".icp-table tbody tr")].find((r) => r.querySelector(".icp-name").textContent === name);
  const squares = (name) => [...row(name).querySelectorAll("td")[0].querySelectorAll(".icp-sq")].map((s) => s.className.replace("icp-sq is-", ""));
  assert.deepEqual(squares("Aida"), ["done", "done", "started", "todo"]);
  assert.match(row("Aida").querySelector("td").firstChild.getAttribute("aria-label"), /2 of 4 units done/);
  assert.match(row("Aida").textContent, /4 tasks done/);
  assert.match(row("Bek").textContent, /1 waiting for your review/);
  assert.match(row("Bek").textContent, /No new unit for 15 days/);
  assert.match(row("Bek").textContent, /Done · L 31\/40 · R 28\/40/);
  assert.match(row("Cara").textContent, /Not started/);
  assert.match(row("Cara").textContent, /Started/);
  assert.match(text(), /Mock Test 2/);
  assert.match(text(), /1 of 3 done/);
  assert.match(text(), /not an official IELTS result/);
  assert.equal(errors.length, 0, errors.join("\n"));
});

test("A student's page shows results over time as facts, never an improvement label; repeats are marked", async () => {
  const { w, errors, wait, button, text } = await open("/ielts/programme?programmeSection=students&report=progress");
  await wait(() => !!w.document.querySelector(".icp-name"));
  [...w.document.querySelectorAll(".icp-name")].find((b) => b.textContent === "Aida").click();
  await wait(() => !!w.document.querySelector("#icp-student-name"));
  assert.match(w.location.search, /progressStudent=s1/);
  const card = (name) => [...w.document.querySelectorAll(".icp-skill")].find((c) => c.querySelector("h3").textContent === name);
  assert.equal(card("Listening").querySelector(".icp-skill-fact").textContent, "First 1/6 · latest 4/6", "a repeat is never the latest fresh result");
  assert.match(card("Listening").textContent, /5\/6 \(repeat\)/);
  assert.equal(card("Listening").querySelectorAll(".icp-dot.is-repeat").length, 1);
  assert.equal(card("Speaking").querySelector(".icp-skill-fact").textContent, "First Band 5.5 · latest Band 6.0");
  assert.equal(card("Writing").querySelector(".icp-skill-fact").textContent, "No results yet");
  const claims = [...w.document.querySelectorAll(".icp-skill, .icp-facts")].map((e) => e.textContent).join(" ");
  assert.doesNotMatch(claims, /improv|\bUp\b|\bDown\b|getting better|progressing/i, "no improvement claims (Diagnostic Bible 8A.5)");
  assert.doesNotMatch(card("Listening").textContent, /Band/, "Listening shows marks, never bands");
  await wait(() => !!w.document.querySelector(".icp-card .icp-table"));
  assert.match(text(), /Mock Test 1/);
  assert.match(text(), /24\/40|24 \/ 40/);
  const units = [...w.document.querySelectorAll(".icp-units li")].map((li) => li.textContent);
  assert.match(units[0], /Started.*Reading: TFNG/, "newest first, a started unit shows as started");
  assert.ok(units.some((u) => /Listening Part 1.*Listening 4\/6 · Speaking Band 5\.5/.test(u)));
  button("Last 4 weeks").click();
  await wait(() => button("Last 4 weeks").getAttribute("aria-pressed") === "true");
  button("← Course progress").click();
  await wait(() => !!w.document.querySelector(".icp-table"));
  assert.doesNotMatch(w.location.search, /progressStudent/);
  assert.equal(errors.length, 0, errors.join("\n"));
});

test("Mock marks join Listening and Reading, one sitting is one column, and the counters say what they count", async () => {
  const { w, errors, wait } = await open("/ielts/programme?programmeSection=students&report=progress&progressStudent=s3");
  await wait(() => !!w.document.querySelector("#icp-student-name"));
  const card = (name) => [...w.document.querySelectorAll(".icp-skill")].find((c) => c.querySelector("h3").textContent === name);
  assert.equal(card("Listening").querySelector(".icp-skill-fact").textContent, "One result: 20/40", "a finished mock section counts as a Listening result");
  assert.match(card("Listening").querySelector(".icp-skill-list").textContent, /^20\/40 \(mock\)$/);
  assert.doesNotMatch(card("Listening").textContent, /Band/, "mock marks stay marks");
  assert.equal(card("Reading").querySelector(".icp-skill-fact").textContent, "No results yet", "an unfinished section adds nothing");
  assert.equal(card("Writing").querySelector(".icp-skill-fact").textContent, "First Band 4.0 and Band 4.5 (one sitting) · latest Band 5.0");
  assert.equal(card("Writing").querySelector(".icp-skill-list").textContent, "Band 4.0 and Band 4.5 · Band 5.0");
  const xs = [...card("Writing").querySelectorAll(".icp-dot")].map((d) => d.getAttribute("cx"));
  assert.equal(xs.length, 3);
  assert.equal(xs[0], xs[1], "Task 1 and Task 2 of one paper share a column");
  assert.notEqual(xs[1], xs[2]);
  const facts = w.document.querySelector(".icp-facts").textContent;
  assert.match(facts, /1 course task done \(1 in a unit not opened yet\)/);
  assert.match(facts, /1 Listening and Reading mark(?!s)/);
  assert.doesNotMatch(facts, /marked task/);
  assert.doesNotMatch([...w.document.querySelectorAll(".icp-skill, .icp-facts")].map((e) => e.textContent).join(" "), /improv|\bUp\b|\bDown\b|getting better|progressing/i);
  assert.equal(errors.length, 0, errors.join("\n"));
});

test("The server function stays read-only, scoped and honest", () => {
  const sql = readFileSync("supabase/migrations/20261205090000_ielts_course_progress_report.sql", "utf8");
  assert.match(sql, /can_manage_ielts_practice_school\(p_school_id\)/);
  assert.match(sql, /can_review_ielts_speaking_student\(u\.id\)/);
  assert.match(sql, /not private\.is_report_test_account\(u\.id\)/);
  assert.match(sql, /limit 400/);
  assert.match(sql, /pr\.finalized and pr\.overall_band is not null/, "Writing and Speaking bands only once the teacher finalized them");
  assert.match(sql, /r\.teacher_confirmed/);
  assert.doesNotMatch(sql, /est_band|ai_feedback|practice_ai_feedback/, "never an AI estimate or an attempt's estimated band");
  assert.doesNotMatch(sql, /\b(insert|update|delete)\b\s+(into|public\.|private\.)/i, "read-only");
  assert.match(sql, /revoke all on function public\.rpc_ielts_course_progress\(uuid, text, text\) from public, anon/);
});
