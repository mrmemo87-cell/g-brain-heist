/**
 * Presentation helpers for the Superadmin question inspector.
 *
 * Reading questions are stored as one string: an optional "Read:" label, the
 * text the student reads, a blank line, then the question itself. Shown as a
 * single heading the text and the question run together, so the inspector
 * splits them for display only. Stored question content is never changed.
 */

export interface QuestionPromptParts {
  /** The text the student reads before answering, or null when there is none. */
  passage: string | null;
  /** The question the student actually answers. */
  stem: string;
}

const READ_LABEL = /^\s*read(?:\s+the\s+(?:text|passage|notice|story|email|message))?\s*:\s*/i;
const BLANK_LINE = /\n[ \t]*\n/;

export const splitQuestionPrompt = (value: string | null | undefined): QuestionPromptParts => {
  const text = String(value ?? '').replace(/\r\n?/g, '\n').trim();
  if (!BLANK_LINE.test(text)) return { passage: null, stem: text };

  const blocks = text.split(/\n[ \t]*\n+/).map((block) => block.trim()).filter(Boolean);
  if (blocks.length < 2) return { passage: null, stem: text };

  const stem = blocks[blocks.length - 1];
  const passage = blocks.slice(0, -1).join('\n\n').replace(READ_LABEL, '').trim();
  if (!passage || !stem) return { passage: null, stem: text };

  return { passage, stem };
};

/** Index of the option that equals the stored answer, or -1 when none matches exactly once. */
export const findCorrectOptionIndex = (
  options: ReadonlyArray<string | { text?: string }> | null | undefined,
  correctAnswer: string | null | undefined,
): number => {
  const target = String(correctAnswer ?? '').trim().toLowerCase();
  if (!target || !options?.length) return -1;
  const matches = options
    .map((option, index) => ({ index, text: (typeof option === 'string' ? option : option.text || '').trim().toLowerCase() }))
    .filter((option) => option.text === target);
  return matches.length === 1 ? matches[0].index : -1;
};

export const optionLetter = (index: number): string => String.fromCharCode(65 + (index % 26));

export interface PassageRun<T> {
  /** The shared reading text, or null for questions that have none. */
  passage: string | null;
  items: Array<{ item: T; stem: string }>;
}

/**
 * Groups consecutive questions that share the same reading text, so a printed
 * paper can show the text once above its questions instead of once per question.
 */
export const groupQuestionsByPassage = <T>(
  items: ReadonlyArray<T>,
  textOf: (item: T) => string | null | undefined,
): Array<PassageRun<T>> => {
  const runs: Array<PassageRun<T>> = [];
  for (const item of items) {
    const { passage, stem } = splitQuestionPrompt(textOf(item));
    const last = runs[runs.length - 1];
    if (passage && last && last.passage === passage) last.items.push({ item, stem });
    else runs.push({ passage, items: [{ item, stem }] });
  }
  return runs;
};
