import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
const fake = `const s=()=>window.__s;
export const listOutsideLearners=async()=>{if(s().fail)throw new Error('We could not reach Brains Heist. Please try again.');return s().rows;};
export const giveFreePrime=async(id,end)=>{s().calls.push(['prime',id,end]);if(s().refuse)throw new Error('This person already pays for Prime. Nothing was changed.');s().rows=s().rows.map(r=>r.id===id?{...r,prime_active:true,gift_ends_at:end}:r);return {ends_at:end};};
export const endFreePrime=async(id)=>{s().calls.push(['end',id]);return {ended:true};};
export const emailOutsideLearner=async(...a)=>{s().calls.push(['email',...a]);if(s().mailFail)throw new Error('x');return {email:'queued'};};
export const assignMockMix=async(ids)=>{s().calls.push(['mock',...ids]);return s().mix??{assigned:1,by_mock:{},skipped:[]};};
export const cancelMockAssignment=async(id)=>{s().calls.push(['cancel',id]);return {cancelled:true};};
export const supabase={auth:{getUser:async()=>({data:{user:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
export const mockHome=async()=>s().home;`;
const out = await build({ stdin: { contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {RouterProvider,createBrowserRouter} from './src/lib/router';
import Tab from './components/admin/tabs/OutsideLearnersTab';import Home from './src/components/ielts/student/IeltsHomeSpeakingMock';
window.mount=(w)=>createRoot(document.getElementById('root')).render(w==='tab'?<Tab/>:<RouterProvider router={createBrowserRouter([{path:'/',element:<Home/>}])}/>);`, resolveDir: process.cwd(), loader: "tsx" },
  bundle: true, format: "iife", write: false, logLevel: "silent", jsx: "automatic", define: { "import.meta.env": "{}" },
  plugins: [{ name: "f", setup(b) { b.onLoad({ filter: /\.css$/ }, () => ({ contents: "", loader: "js" }));
    b.onResolve({ filter: /(outsideLearnersService|ieltsSpeakingMockService|supabaseClient)$/ }, () => ({ path: "x", namespace: "f" })); b.onLoad({ filter: /.*/, namespace: "f" }, () => ({ contents: fake, loader: "js" })); } }] });
const person = (o) => ({ id: "a", name: "Hana", username: "hana", email: "h@example.com", signed_up: "2026-12-20T18:53:00Z", last_sign_in: null, checks_started: 1, checks_finished: 0, units_done: 0, prime_active: false, gift_ends_at: null, mocks_had: 0, mock: null, ...o });
const open = [];
test.afterEach(() => open.splice(0).forEach((w) => w.close()));
async function mount(which, state) {
  const w = new JSDOM('<div id="root"></div>', { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  w.fetch = async () => ({ ok: true, json: async () => ({}) }); w.__s = { calls: [], rows: [], ...state }; w.eval(out.outputFiles[0].text); w.mount(which);
  const text = () => w.document.body.textContent;
  const wait = async (f) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } throw Error("did not settle: " + text()); };
  open.push(w);
  return { w, text, wait, button: (l) => [...w.document.querySelectorAll("button")].find((b) => b.textContent.startsWith(l)) };
}
test("the owner chooses how long, then gives free Prime; nothing is given before that", async () => {
  const p = await mount("tab", { rows: [person()] });
  await p.wait(() => p.button("Give free Prime"));
  assert.match(p.text(), /Started a starting check, not finished/);
  p.button("Give free Prime").click();
  await p.wait(() => p.button("Give until"));
  assert.deepEqual(p.w.__s.calls, []);
  p.button("Give until").click();
  await p.wait(() => /Hana has free Prime until/.test(p.text()));
  const [, id, end] = p.w.__s.calls[0];
  assert.equal(id, "a");
  const days = (new Date(end) - Date.now()) / 864e5;
  assert.ok(days > 85 && days < 95, String(days));
  assert.ok(p.button("Change free Prime"));
  assert.deepEqual([...p.w.__s.calls[1]], ["email", "a", "prime", "en", "Hana"]);
  assert.match(p.text(), /The email is on its way/);
});
test("one press gives one Speaking mock to that person only", async () => {
  const p = await mount("tab", { rows: [person(), person({ id: "b", name: "Omar", username: "omar" })] });
  await p.wait(() => p.button("Give Speaking mock"));
  p.button("Give Speaking mock").click();
  await p.wait(() => p.button("Give the mock"));
  assert.match(p.w.document.querySelector("[data-email-preview]").textContent, /Hello Hana, thank you/);
  p.w.document.querySelector("input[type=checkbox]").click();
  await p.wait(() => !p.w.document.querySelector("[data-email-preview]"));
  p.button("Give the mock").click();
  await p.wait(() => /Hana has a new Speaking mock/.test(p.text()));
  assert.deepEqual(p.w.__s.calls.map((c) => [...c]), [["mock", "a"]]);
});
test("a finished mock comes first with Review; payers get no gift button; failures are said plainly", async () => {
  const p = await mount("tab", { rows: [person({ prime_active: true }), person({ id: "b", name: "Omar", mocks_had: 1, mock: { assignment_id: "m", title: "B", session_id: "s1", state: "to_review" } })] });
  await p.wait(() => p.text().includes("Omar"));
  assert.equal(p.w.document.querySelector("h4").textContent, "Omar");
  assert.ok(p.w.document.querySelector('a[href="/ielts/speaking-pilot/s1"]'));
  assert.equal([...p.w.document.querySelectorAll("button")].filter((b) => b.textContent === "Give free Prime").length, 1);
  const bad = await mount("tab", { fail: true });
  await bad.wait(() => /could not reach/.test(bad.text()));
});
test("Home shows the mock a learner was given, and nothing when there is none", async () => {
  const m = (state) => ({ available: true, mocks: [{ assignment_id: "m1", title: "Speaking practice mock B", assigned_at: "x", session_id: null, state }] });
  const p = await mount("home", { home: m("ready") });
  await p.wait(() => p.text().includes("Start the mock"));
  p.button("Start the mock").click();
  await p.wait(() => p.w.location.pathname === "/ielts/speaking-mock/m1");
  const done = await mount("home", { home: m("finished") });
  await done.wait(() => done.text().includes("Brains Heist will listen"));
  assert.doesNotMatch(done.text(), /teacher/i);
  const none = await mount("home", { home: { available: true, mocks: [] } });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(none.text(), "");
});
test("a username is never used as a name, and a failed email never hides that the gift was saved", async () => {
  const p = await mount("tab", { mailFail: true, rows: [person({ name: "hana", username: "hana" })] });
  await p.wait(() => p.button("Give Speaking mock"));
  p.button("Give Speaking mock").click();
  await p.wait(() => p.button("Give the mock and email"));
  assert.match(p.w.document.querySelector("[data-email-preview]").textContent, /Hello, thank you/);
  p.button("Give the mock and email").click();
  await p.wait(() => /new Speaking mock on their Home page\. The email could not be sent/.test(p.text()));
});
