/**
 * How long a Speaking practice recording must and may be. One rule for every task of a part, reviewed or not
 * (IELTS Visual & UX Bible 1.35.0), set from the IELTS test format and from what the task puts on screen:
 *
 * - Part 1 shows a main question and follow-ups, each answered in 2 or 3 sentences: at least 1:00, at most 3:00.
 * - Part 2 is the long turn: IELTS asks for one to two minutes and stops the candidate at two. At least 1:00,
 *   and the recording stops by itself at 2:00.
 * - Part 3 is a discussion with longer answers to several questions: at least 2:00, at most 5:00.
 *
 * Every minimum is far above the 15 seconds the feedback service needs, so every handed-in recording can get feedback.
 */
export interface SpeakingPracticeLimits { minSeconds: number; maxSeconds: number; stopsAsInExam: boolean }

/** The shortest recording the feedback service accepts (rpc_ielts_practice_speaking_feedback_claim: too_short). */
export const SPEAKING_FEEDBACK_FLOOR_SECONDS = 15;

export function speakingPracticeLimits(part: number | null | undefined): SpeakingPracticeLimits {
  if (Number(part) === 1) return { minSeconds: 60, maxSeconds: 180, stopsAsInExam: false };
  if (Number(part) === 2) return { minSeconds: 60, maxSeconds: 120, stopsAsInExam: true };
  return { minSeconds: 120, maxSeconds: 300, stopsAsInExam: false };
}
