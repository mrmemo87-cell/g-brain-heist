// Reading: tappable sentences and the proof sentence (Visual & UX Bible 1.32.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import { evidenceQuote, findEvidenceSentence, sentenceText, splitPassage } from '../src/lib/ieltsReadingEvidence.js';

const passage = [
  'A. At the Willow Café, staff used to prepare a large pot of coffee before the morning rush. They thought this would reduce waiting times. However, some coffee remained unsold and had to be thrown away. The manager wanted to reduce waste without making customers wait longer.',
  '',
  'B. For two weeks, the café tested a different routine. Staff made smaller batches and wrote down how many cups they sold each half hour. The trial measured waste and service speed; it did not compare the taste of different coffee beans.',
  '',
  'C. The records showed that demand was highest between eight and nine. After ten, fewer customers ordered coffee, so staff could prepare less.',
].join('\n');

test('a passage becomes lettered paragraphs of whole sentences, numbered in reading order', () => {
  const p = splitPassage(passage);
  assert.deepEqual(p.map((x) => x.label), ['A', 'B', 'C']);
  assert.deepEqual(p.map((x) => x.sentences.length), [4, 3, 2]);
  assert.equal(p[1].sentences[0].index, 4);
  assert.equal(p[0].sentences[0].text.startsWith('At the Willow Café'), true);
  assert.equal(p.flatMap((x) => x.sentences).map((s) => s.text).join(' ').includes('A. '), false);
  assert.deepEqual(splitPassage(''), []);
  assert.equal(splitPassage('Plain text with no letters. Second sentence here.')[0].label, null);
});

test('both explanation styles point at the right sentence', () => {
  const p = splitPassage(passage);
  const found = (e: string) => sentenceText(p, findEvidenceSentence(p, e));
  assert.match(found('B: it did not compare the taste of different coffee beans') ?? '', /^The trial measured waste/);
  assert.match(found('A: reduce waste without making customers wait longer') ?? '', /^The manager wanted/);
  assert.match(found('The passage states that "demand was highest between eight and nine."') ?? '', /^The records showed/);
  assert.match(found('B: made smaller batches ... wrote down how many cups they sold') ?? '', /^Staff made smaller batches/);
  assert.deepEqual(evidenceQuote('B: how many cups they sold each half hour'), { paragraph: 'B', quote: 'how many cups they sold each half hour' });
});

test('no proof is claimed when the explanation does not quote the passage', () => {
  const p = splitPassage(passage);
  assert.equal(findEvidenceSentence(p, null), null);
  assert.equal(findEvidenceSentence(p, 'The writer never mentions prices anywhere'), null);
  assert.equal(findEvidenceSentence(p, 'C: yes'), null);
});
