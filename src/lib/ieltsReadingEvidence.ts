/**
 * Reading passages as tappable sentences, and the sentence that proves an answer.
 * Pure helpers: the proof is worked out from the explanation the database returns AFTER hand-in, never before.
 */
export interface PassageSentence { index: number; paragraph: number; text: string }
export interface PassageParagraph { label: string | null; sentences: PassageSentence[] }

const SENTENCE = /.+?(?:[.!?]+["”’)\]]*(?=\s+["“‘(\[]?[A-Z0-9])|$)/gs;

export function splitPassage(passage: string | null | undefined): PassageParagraph[] {
  const paragraphs: PassageParagraph[] = [];
  let index = 0;
  for (const raw of String(passage ?? '').split(/\n+/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const labelled = /^([A-H])[.)]\s+(.*)$/s.exec(trimmed);
    const body = labelled ? labelled[2] : trimmed;
    const sentences: PassageSentence[] = [];
    for (const piece of body.match(SENTENCE) ?? [body]) {
      const text = piece.trim();
      if (!text) continue;
      // "Dr." or "No." alone is not a sentence: glue a very short fragment to the one before it.
      const previous = sentences[sentences.length - 1];
      if (previous && previous.text.split(/\s+/).length < 3) previous.text = `${previous.text} ${text}`;
      else sentences.push({ index: index++, paragraph: paragraphs.length, text });
    }
    if (sentences.length) paragraphs.push({ label: labelled ? labelled[1] : null, sentences });
  }
  return paragraphs;
}

const words = (text: string): string[] => text.toLowerCase().replace(/[^a-z0-9%£$€\s'-]/g, ' ').split(/\s+/).filter((w) => w.length > 2);

/** The words of the passage an explanation points at: the part in quotation marks, or what follows "B:". */
export function evidenceQuote(explanation: string | null | undefined): { paragraph: string | null; quote: string } | null {
  const text = String(explanation ?? '').trim();
  if (!text) return null;
  const lettered = /^([A-H])\s*:\s*(.+)$/s.exec(text);
  const quoted = [...text.matchAll(/["“]([^"”]{8,})["”]/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
  const quote = (quoted ?? (lettered ? lettered[2] : '')).replace(/[.…]+$/, '').trim();
  return quote ? { paragraph: lettered ? lettered[1] : null, quote } : null;
}

function bestSentence(paragraphs: PassageParagraph[], paragraph: string | null, quote: string): number | null {
  const wanted = [...new Set(words(quote))];
  if (wanted.length < 2) return null;
  const inParagraph = paragraph ? paragraphs.filter((p) => p.label === paragraph) : [];
  let bestIndex = -1;
  let bestScore = 0;
  for (const pool of [inParagraph, paragraphs]) {
    for (const candidate of pool) {
      for (const sentence of candidate.sentences) {
        const have = new Set(words(sentence.text));
        const score = wanted.filter((w) => have.has(w)).length / wanted.length;
        if (score > bestScore) { bestScore = score; bestIndex = sentence.index; }
      }
    }
    if (bestIndex >= 0 && bestScore >= 0.6) return bestIndex;
  }
  return null;
}

/** The index of the sentence that best holds the explanation's words, or null when none clearly does. */
export function findEvidenceSentence(paragraphs: PassageParagraph[], explanation: string | null | undefined): number | null {
  const evidence = evidenceQuote(explanation);
  if (!evidence) return null;
  const whole = bestSentence(paragraphs, evidence.paragraph, evidence.quote);
  if (whole !== null) return whole;
  // "asked large employers ... studied taxi records" quotes two places: the first part that is found is the proof.
  const parts = evidence.quote.split(/\s*(?:\.{3}|…)\s*/).filter((part) => part.trim().length > 0);
  if (parts.length < 2) return null;
  for (const part of parts) {
    const found = bestSentence(paragraphs, evidence.paragraph, part);
    if (found !== null) return found;
  }
  return null;
}

export function sentenceText(paragraphs: PassageParagraph[], index: number | null | undefined): string | null {
  if (index === null || index === undefined) return null;
  for (const p of paragraphs) for (const s of p.sentences) if (s.index === index) return s.text;
  return null;
}
