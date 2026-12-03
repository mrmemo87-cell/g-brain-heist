// Teacher "Redo with the latest AI check" on Speaking practice feedback (Diagnostic Bible 2.8.1 sections 10.5, 10.7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const service = readFileSync('services/ieltsPracticeFeedback.ts', 'utf8');
const shared = readFileSync('supabase/functions/_shared/ieltsPracticeSpeakingFeedback.ts', 'utf8');
const versionOf = (name) => shared.match(new RegExp(`${name} = '([^']+)'`))[1];
const latest = JSON.parse(service.match(/LATEST_SPEAKING_PRACTICE_PROMPT_VERSIONS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));

test('the client knows the prompt versions the server writes today', () => {
  assert.deepEqual(latest, [versionOf('SPEAKING_PRACTICE_FEEDBACK_PROMPT_VERSION'), versionOf('SPEAKING_PRACTICE_TRANSCRIPT_PROMPT_VERSION')]);
});

test('the server keeps redo teacher-only, unconfirmed and recoverable', () => {
  const sql = readFileSync('supabase/migrations/20261203160000_ielts_speaking_feedback_teacher_redo.sql', 'utf8');
  assert.match(sql, /a\.user_id = auth\.uid\(\) then raise exception 'not_available'/, 'the student can never redo their own feedback');
  assert.match(sql, /can_manage_ielts_practice_school/);
  assert.match(sql, /confirmed_at is not null then raise exception 'already_confirmed'/);
  assert.match(sql, /previous_fields = coalesce\(fields, previous_fields\)/, 'the earlier feedback is kept for a failed redo');
  assert.match(sql, />= 60/);
  const fn = readFileSync('supabase/functions/ielts_practice_speaking_feedback/index.ts', 'utf8');
  assert.match(fn, /body\.redo !== true \|\| body\.asTeacher !== true/, 'redo is only accepted on the teacher path');
});

const transcript = 'I usually get up at seven because my classes start early.';
const view = (prompt_version, confirmed = false) => ({
  id: 'f1', status: 'ready', created_at: '', confirmed, confirmed_at: confirmed ? '2026-12-03T00:00:00Z' : null, confirmed_by: confirmed ? 'Mr Sobbi' : null, teacher_note: null,
  fields: { part: 1, transcript, pronunciation_assessed: false, next_step: 'Answer each question first.', prompt_version, highlights: [],
    criteria: { fluency_coherence: { comment: 'Clear order.', action: 'Answer first.', evidence: [{ quote: 'I usually get up at seven' }], indication: { low: 5.5, high: 6.5 } } } },
});

const compiled = () => build({
  stdin: { contents: `import React from 'react';import{createRoot}from'react-dom/client';import C from './src/components/ielts/IeltsPracticeAiFeedback';window.root=createRoot(document.getElementById('root'));window.root.render(<C attemptId="a1" mode="teacher" skill="speaking" audience="school" loadRecording={()=>Promise.resolve(new Blob())}/>);`, loader: 'tsx', resolveDir: process.cwd() },
  bundle: true, format: 'iife', write: false, logLevel: 'silent',
  plugins: [{ name: 'f', setup(b) {
    b.onLoad({ filter: /services[\\/]ieltsPracticeFeedback\.ts$/ }, () => ({ loader: 'js', contents: `export const criterionLabel={fluency_coherence:'Fluency and Coherence'};
      export const LATEST_SPEAKING_PRACTICE_PROMPT_VERSIONS=${JSON.stringify(latest)};
      export const speakingFeedbackIsOutdated=(v)=>!!v&&v.status==='ready'&&!v.confirmed&&!!v.fields&&!LATEST_SPEAKING_PRACTICE_PROMPT_VERSIONS.includes(v.fields.prompt_version);
      export const practiceFeedback=()=>window.load();export const requestPracticeFeedback=()=>window.req();export const confirmPracticeFeedback=(id,n)=>window.conf(id,n);
      export const speakingPracticeFeedback=()=>window.load();export const requestSpeakingPracticeFeedback=(a,l,o)=>window.req(o);export const confirmSpeakingPracticeFeedback=(id,n)=>window.conf(id,n);` }));
    b.onLoad({ filter: /lib[\\/]ieltsAudience\.ts$/ }, () => ({ loader: 'js', contents: `export const useIeltsAudience=()=>'school';` }));
    b.onLoad({ filter: /\.css$/ }, () => ({ loader: 'js', contents: '' }));
  } }],
});

async function mount(initial) {
  const code = (await compiled()).outputFiles[0].text;
  const dom = new JSDOM('<div id="root"></div>', { runScripts: 'outside-only', pretendToBeVisual: true }); const w = dom.window;
  Object.assign(w, { calls: [], load: async () => initial, req: async (o) => { w.calls.push(o); return view(latest[1]); }, conf: async () => view(latest[1], true) });
  w.eval(code); await new Promise(r => setTimeout(r, 40));
  return { w, text: () => w.document.body.textContent, button: t => [...w.document.querySelectorAll('button')].find(b => b.textContent.startsWith(t)), close: () => { w.root.unmount(); dom.window.close(); } };
}

test('older unconfirmed feedback offers the teacher a redo, which asks the server for one', async () => {
  const m = await mount(view('bh-ielts-speaking-practice-feedback-v4-transcript'));
  try {
    assert.match(m.text(), /Made with an older AI check/);
    m.button('Redo with the latest AI check').click();
    await new Promise(r => setTimeout(r, 40));
    assert.equal(JSON.stringify(m.w.calls), JSON.stringify([{ asTeacher: true, redo: true }]));
    assert.doesNotMatch(m.text(), /Made with an older AI check/, 'the redone feedback is current');
  } finally { m.close(); }
});

test('no redo for current feedback or once the teacher has confirmed it', async () => {
  for (const v of [view(latest[1]), view('bh-ielts-speaking-practice-feedback-v4-transcript', true)]) {
    const m = await mount(v);
    try { assert.equal(m.button('Redo with the latest AI check'), undefined); } finally { m.close(); }
  }
});
