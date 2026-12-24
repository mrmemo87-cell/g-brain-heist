// Brains Heist Paper: a copy of unsaved quiz typing kept on this device, so a closed tab, a dead
// connection or a failed save never loses it. The copy is only offered back while the saved quiz is
// still the version the typing started from.
import type { PaperQuestion } from "../../services/paperQuizService";

export interface PaperDraft { title: string; questions: PaperQuestion[]; keyOnly?: boolean }
export interface StashedDraft extends PaperDraft { base: string; at: number }
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const key = (quizId: string) => `bh-paper-draft:${quizId}`;
const store = (given?: Store): Store | null => {
  if (given) return given;
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
};

export function stashPaperDraft(quizId: string, base: string, draft: PaperDraft, given?: Store, now = Date.now()): void {
  try { store(given)?.setItem(key(quizId), JSON.stringify({ base, at: now, title: draft.title, questions: draft.questions, keyOnly: draft.keyOnly === true } satisfies StashedDraft)); } catch { /* storage full or blocked: the timed save still runs */ }
}

export function clearPaperDraft(quizId: string, given?: Store): void {
  try { store(given)?.removeItem(key(quizId)); } catch { /* nothing to clear */ }
}

const isQuestion = (q: unknown): q is PaperQuestion => {
  if (!q || typeof q !== "object") return false;
  const { id, text, options, correct } = q as { id?: unknown; text?: unknown; options?: unknown; correct?: unknown };
  return typeof id === "string" && typeof text === "string" && Array.isArray(options) && options.every((o) => typeof o === "string")
    && (correct === null || (typeof correct === "number" && Number.isInteger(correct)));
};

/**
 * The typing to give back, or null. It is dropped when the quiz was saved again since (another device,
 * or the save did land), when it matches what is saved, or, for a printed quiz, when it would change
 * the number of questions or choices that the printed sheets depend on.
 */
export function restorablePaperDraft(quizId: string, saved: PaperDraft & { updatedAt: string }, printed: boolean, given?: Store): PaperDraft | null {
  let raw: string | null = null;
  try { raw = store(given)?.getItem(key(quizId)) ?? null; } catch { return null; }
  if (!raw) return null;
  let stash: Partial<StashedDraft>;
  try { stash = JSON.parse(raw) as Partial<StashedDraft>; } catch { clearPaperDraft(quizId, given); return null; }
  const ok = typeof stash.title === "string" && Array.isArray(stash.questions) && stash.questions.length > 0 && stash.questions.every(isQuestion) && stash.base === saved.updatedAt;
  const draft = ok ? { title: stash.title as string, questions: stash.questions as PaperQuestion[], keyOnly: stash.keyOnly === true } : null;
  const same = draft && JSON.stringify(draft) === JSON.stringify({ title: saved.title, questions: saved.questions, keyOnly: saved.keyOnly === true });
  const reshaped = draft && printed && (draft.questions.length !== saved.questions.length || draft.questions.some((q, i) => q.options.length !== saved.questions[i].options.length));
  if (!draft || same || reshaped) { clearPaperDraft(quizId, given); return null; }
  return draft;
}
