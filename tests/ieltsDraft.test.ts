// Unfinished IELTS answers kept on the device (Visual & UX Bible 1.31.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import { clearAllIeltsDrafts, clearIeltsDraft, ieltsDraftKey, readIeltsDraft, writeIeltsDraft } from '../src/lib/ieltsDraftStore.js';

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size; },
  };
}

test('a draft belongs to one learner and one task, and comes back as it was saved', () => {
  const s = memory();
  const mine = ieltsDraftKey('learner-1', 'reading:30');
  writeIeltsDraft(mine, { 7: 'coffee', 8: 'True' }, s, 1000);
  assert.deepEqual(readIeltsDraft(mine, s, 2000), { 7: 'coffee', 8: 'True' });
  assert.equal(readIeltsDraft(ieltsDraftKey('learner-2', 'reading:30'), s, 2000), null);
  assert.equal(readIeltsDraft(ieltsDraftKey('learner-1', 'reading:31'), s, 2000), null);
});

test('a draft older than seven days is dropped, and a broken one never breaks the page', () => {
  const s = memory();
  const k = ieltsDraftKey('learner-1', 'writing:2');
  writeIeltsDraft(k, 'My essay', s, 0);
  assert.equal(readIeltsDraft(k, s, 7 * 24 * 60 * 60 * 1000 + 1), null);
  assert.equal(s.map.has(k), false);
  s.map.set(k, '{not json');
  assert.equal(readIeltsDraft(k, s, 1), null);
});

test('hand-in clears one draft; sign-out clears every IELTS draft and nothing else', () => {
  const s = memory();
  const a = ieltsDraftKey('learner-1', 'reading:30');
  const b = ieltsDraftKey('learner-1', 'writing:2');
  writeIeltsDraft(a, { 1: 'x' }, s);
  writeIeltsDraft(b, 'text', s);
  s.map.set('other-app', 'keep');
  clearIeltsDraft(a, s);
  assert.equal(s.map.has(a), false);
  assert.equal(s.map.has(b), true);
  clearAllIeltsDrafts(s);
  assert.deepEqual([...s.map.keys()], ['other-app']);
});
