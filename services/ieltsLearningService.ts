import { supabase } from "./supabaseClient";
export type FeedbackKey = "went_well" | "work_on" | "practice" | "check_again";
export type LearningSkill = "listening" | "reading" | "writing" | "speaking";
export type LearningFeedback = Record<
  "went_well" | "work_on" | "practice" | "check_again",
  string
> & { criteria?: Record<string, string>; audio_checked?: boolean };
export interface LearningAllocation {
  id: string;
  task_code?: string;
  originality_label?: string | null;
  display_code?: string;
  student_id?: string;
  assigned_at?: string;
  title: string;
  purpose: string;
  skill: LearningSkill;
  status: string;
  student_name: string;
  reason: string;
  due_at: string | null;
  reviewed: boolean;
}
export interface LearningWorkspace {
  manager: boolean;
  pilot_only: boolean;
  tasks: {
    code: string;
    released?: boolean;
    originality_label?: string | null;
  display_code?: string;
    pilot_student: string;
    pilot_student_name: string;
    version: string;
    title: string;
    purpose: string;
    success_description: string;
    skill: LearningSkill;
    content: LearningContent;
    instructions: string;
    content_sha256: string;
    requires_review: boolean;
    approved: boolean;
    questions: {
      id: string;
      prompt: string;
      accepted_answers?: string[];
      primary_name: string;
      supporting_name: string;
    }[];
  }[];
  allocations: LearningAllocation[];
}
export interface LearningContent {
  passage?: string;
  prompt?: string;
  scaffold?: string;
  teacher_notes?: string;
  focus?: string;
  scope?: string;
  suggested_minutes?: number;
  mapping_scope?: string;
  summary?: string;
}
/** Reading items may offer their own choices (e.g. headings) or a short typed answer; otherwise TRUE/FALSE/NOT GIVEN. */
export interface LearningQuestion { id: string; prompt: string; options?: { value: string; label: string }[]; answer_format?: 'text'; }
export interface LearningDetail {
  originality_label?: string | null;
  display_code?: string;
  skill: LearningSkill;
  content: LearningContent;
  source_route: string;
  pending_recordings: string[];
  recordings: {
    id: string;
    path: string;
    duration_seconds: number;
    interrupted: boolean;
    sha256: string;
  }[];
  id: string;
  student_id: string;
  manager: boolean;
  title: string;
  purpose: string;
  instructions: string;
  success_description: string;
  reason: string;
  questions: LearningQuestion[];
  audio_bucket: string;
  audio_path: string;
  audio_sha256: string;
  status: string;
  answers: Record<string, string>;
  revision: number;
  source_attempt_id: string;
  play_count: number;
  conditions_need_review: boolean;
  result: null | {
    score: number | null;
    total: number | null;
    submitted_at: string;
    outcomes: {
      id: string;
      correct: boolean;
      response_state: string;
      accepted_answers: string[];
    }[];
  };
  review: null | {
    fields: LearningFeedback;
    reviewer: string;
    reviewed_at: string;
  };
}
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error)
    throw new Error(
      error.message.includes("Originality review required")
        ? "A content administrator must finish originality review before this task can be assigned."
        : error.message.includes("already been exposed")
        ? "This student has already seen this material or a linked variant. Choose an unseen independent check."
        : error.message.includes("draft_changed")
        ? "This task changed in another tab. Reopen it and choose which saved copy to use."
        : "We could not confirm this step. Check your access and connection, then try again.",
    );
  return data as T;
}
export const learningWorkspace = (school: string | null = null) =>
  rpc<LearningWorkspace>("rpc_ielts_learning_workspace", { p_school: school });
/** Unlocks any batch tasks a teacher queued for this student once their Listening, Reading and Writing screeners are done. */
export const claimDeferredLearning = () =>
  rpc<{ released: number; waiting: number }>("rpc_ielts_learning_claim_deferred", {});
/**
 * The student's own workspace. Queued batch tasks are unlocked first; if that check fails the workspace still loads.
 * `waiting` counts tasks that will appear after the student's screeners.
 */
export const studentLearningWorkspace = async (): Promise<LearningWorkspace & { waiting: number }> => {
  const claim = await claimDeferredLearning().catch(() => null);
  const workspace = await learningWorkspace();
  return { ...workspace, waiting: claim?.waiting ?? 0 };
};
export const learningDetail = (id: string) =>
  rpc<LearningDetail>("rpc_ielts_learning_detail", { p_id: id });
export const allocateLearning = (
  school: string,
  student: string,
  task: string,
  source: string,
  reason: string,
  request: string,
) =>
  rpc<string>("rpc_ielts_learning_allocate", {
    p_school: school,
    p_student: student,
    p_task: task,
    p_source: source,
    p_reason: reason,
    p_due: null,
    p_request: request,
  });
/** Why a student did not get a task in a many-at-once assignment (Diagnostic Bible 15F). Nothing is skipped silently. */
export type AssignManyWhy = "already_given" | "already_waiting" | "needs_screener" | "not_eligible";
export interface AssignManyResult {
  assigned: { student_id: string; task_code: string; id: string | null }[];
  skipped: { student_id: string; task_code: string; skill: string; why: AssignManyWhy }[];
  dry_run: boolean;
  note: string;
}
/**
 * Give several targeted-practice tasks to several students in one request. Each one still goes through the same
 * server checks as a single assignment. With `dryRun` nothing is written: the answer says what would happen.
 */
export const assignLearningToMany = (school: string, students: string[], tasks: string[], note: string, request: string, dryRun = false) =>
  rpc<AssignManyResult>("rpc_ielts_learning_assign_many", {
    p_school: school, p_students: students, p_tasks: tasks, p_note: note.trim() || null, p_due: null, p_request: request, p_dry_run: dryRun,
  });
export const saveLearning = (
  id: string,
  revision: number,
  answers: Record<string, string>,
) =>
  rpc<number>("rpc_ielts_learning_save", {
    p_id: id,
    p_revision: revision,
    p_answers: answers,
  });
export const submitLearning = (id: string, revision: number) =>
  rpc<LearningDetail>("rpc_ielts_learning_submit", {
    p_id: id,
    p_revision: revision,
  });
export const learningIncident = (id: string, kind: string) =>
  rpc<void>("rpc_ielts_learning_incident", { p_id: id, p_kind: kind });
export const shareLearningReview = (
  id: string,
  feedback: LearningFeedback,
  request: string,
  aiDraft?: string,
) =>
  rpc<LearningDetail>(aiDraft ? "rpc_ielts_learning_review_with_draft" : "rpc_ielts_learning_review", {
    p_id: id,
    p_feedback: feedback,
    p_request: request,
    ...(aiDraft ? { p_draft: aiDraft } : {}),
  });
export async function learningAudio(d: LearningDetail) {
  const { data, error } = await supabase.storage
    .from(d.audio_bucket)
    .createSignedUrl(d.audio_path, 3600);
  if (error || !data?.signedUrl)
    throw new Error(
      "The recording could not load. Your answers are safe. Try loading it again.",
    );
  return data.signedUrl;
}

export const approveLearningContent = (
  school: string,
  task: string,
  hash: string,
  notes: string,
  confirmed: boolean,
) =>
  rpc<void>("rpc_ielts_learning_approve_content", {
    p_school: school,
    p_task: task,
    p_hash: hash,
    p_notes: notes,
    p_confirmed: confirmed,
  });
export const beginLearningRecording = (id: string, clip: string) =>
  rpc<{ path: string }>("rpc_ielts_learning_begin_recording", {
    p_id: id,
    p_clip: clip,
    p_consent: true,
  });
export const abandonLearningRecording = (id: string, clip: string) =>
  rpc<void>("rpc_ielts_learning_abandon_recording", { p_id: id, p_clip: clip });
export async function learningRecordingAudio(path: string) {
  const { data, error } = await supabase.storage
    .from("ielts-learning-recordings")
    .createSignedUrl(path, 900);
  if (error || !data?.signedUrl)
    throw new Error("Your recording could not load. Try again.");
  return data.signedUrl;
}

export async function uploadLearningRecording(
  audio: import("./ieltsSpeakingPilotService").LocalSpeakingAudio,
): Promise<LearningDetail> {
  const { localSpeaking, prepareSpeakingWav } =
    await import("./ieltsSpeakingPilotService");
  const blob =
    audio.blob ??
    (await prepareSpeakingWav(
      new Blob(audio.chunks, { type: audio.chunks[0]?.type || "audio/webm" }),
    ));
  await localSpeaking("put", { ...audio, blob, complete: true });
  const path = `${audio.ownerId}/${audio.sessionId}/${audio.id}.wav`;
  const { error } = await supabase.storage
    .from("ielts-learning-recordings")
    .upload(path, blob, { contentType: "audio/wav", upsert: false });
  if (
    error &&
    !["409", "400"].includes(
      String((error as { statusCode?: string }).statusCode),
    )
  )
    throw new Error(
      "Your recording is protected on this device. Keep this page open and retry.",
    );
  const { data, error: verifyError } = await supabase.functions.invoke(
    "ielts_learning_recording",
    {
      body: {
        allocationId: audio.sessionId,
        clipId: audio.id,
        interrupted: audio.interrupted,
      },
    },
  );
  if (verifyError || !data?.detail)
    throw new Error(
      "We could not confirm your recording. Your device copy is safe; retry saving.",
    );
  await localSpeaking("delete", audio.id);
  return data.detail;
}

export interface LearningReviewContext {
  school_id: string;
  student_name: string;
  questions: { id: string; prompt: string; accepted_answers?: string[] }[];
  teacher_notes: string | null;
  source: null | {
    score: number; total: number; confidence: string; integrity_state: string;
    items: { id: string; prompt: string; construct: string; response: string | null;
      accepted_answers: string[]; correct: boolean; response_state: string }[];
  };
}
export const learningReviewContext = (id: string) =>
  rpc<LearningReviewContext>("rpc_ielts_learning_review_context", { p_id: id });
export async function draftLearningFeedback(id: string): Promise<{ id: string; fields: LearningFeedback }> {
  const { data, error } = await supabase.functions.invoke("ielts_learning_teacher_ai", { body: { allocationId: id } });
  if (error || !data?.fields || !data?.id) throw new Error("AI help could not finish. Your feedback is safe. Try again or continue writing it yourself.");
  return data;
}
