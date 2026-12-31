// The app's own small query helper (src/lib/simple-react-query.tsx), used by nine IELTS pages.
// Visual & UX Bible 14.68: a page that could not load asked the server again on every render, thousands of times a
// minute. The helper now asks once for each key, gives a failure two quiet second chances, then stops.
import { JSDOM, VirtualConsole } from "jsdom";
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({
  stdin: {
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
import {QueryClient,QueryClientProvider,useQuery} from './src/lib/simple-react-query';
const client=new QueryClient();window.__client=client;
function Probe(){const [key,setKey]=React.useState('a');const [,setTick]=React.useState(0);
 // Written inline on purpose, as the pages write them: a new array and a new function on every render.
 const q=useQuery({queryKey:['probe',key],queryFn:()=>window.__fetch(key)});
 window.__refetch=()=>q.refetch().catch(()=>undefined);window.__setKey=setKey;window.__render=()=>setTick(n=>n+1);
 return <p id="out">{q.isLoading?'loading':q.error?'error: '+q.error.message:'data: '+JSON.stringify(q.data)}</p>;}
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><Probe/></QueryClientProvider>);`,
    loader: "tsx", resolveDir: process.cwd(),
  },
  bundle: true, format: "iife", write: false, logLevel: "silent",
});
const code = bundle.outputFiles[0].text;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const open = async (fetcher) => {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { runScripts: "outside-only", pretendToBeVisual: true, url: "https://app.test/", virtualConsole: new VirtualConsole() });
  const calls = [];
  dom.window.__fetch = (key) => { calls.push(key); return fetcher(key, calls.length); };
  dom.window.eval(code);
  return { dom, calls, text: () => dom.window.document.getElementById("out").textContent };
};

test("a page that loads asks the server once, however often it draws again", async () => {
  const page = await open(async (key) => ({ key }));
  await sleep(60);
  for (let i = 0; i < 25; i++) { page.dom.window.__render(); await sleep(2); }
  assert.equal(page.text(), 'data: {"key":"a"}');
  assert.equal(page.calls.length, 1, `asked ${page.calls.length} times`);
  page.dom.window.close();
});

test("a page that cannot load tries three times in all, then stops asking", async () => {
  const page = await open(async () => { throw new Error("offline"); });
  await sleep(60);
  assert.equal(page.text(), "error: offline", "the failure is shown after the first try");
  for (let i = 0; i < 25; i++) { page.dom.window.__render(); await sleep(2); }
  assert.equal(page.calls.length, 1, "drawing again never asks again");
  await sleep(6200);
  assert.equal(page.calls.length, 3, `asked ${page.calls.length} times after the two quiet second chances`);
  assert.equal(page.text(), "error: offline", "the failure stays on screen while it quietly tries again");
  await sleep(1200);
  assert.equal(page.calls.length, 3, "and then it stops");
  page.dom.window.close();
});

test("a connection that comes back within a moment is picked up without a reload", async () => {
  const page = await open(async (key, n) => { if (n === 1) throw new Error("offline"); return { key }; });
  await sleep(60);
  assert.equal(page.text(), "error: offline");
  await sleep(1700);
  assert.equal(page.text(), 'data: {"key":"a"}');
  assert.equal(page.calls.length, 2);
  page.dom.window.close();
});

test("refetch and an invalidation each ask exactly once more", async () => {
  let fail = true;
  const page = await open(async (key) => { if (fail) throw new Error("offline"); return { key }; });
  await sleep(60);
  fail = false;
  page.dom.window.__refetch();
  await sleep(60);
  assert.equal(page.text(), 'data: {"key":"a"}', "asking again by hand works after a failure");
  assert.equal(page.calls.length, 2);
  page.dom.window.__client.invalidateQueries(["probe"]);
  await sleep(60);
  assert.equal(page.calls.length, 3, "an invalidation asks once");
  page.dom.window.close();
});
