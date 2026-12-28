// Brains Heist Paper: the free paper quiz tool at /paper.
//
// Teachers keep class lists of student names, build quizzes, print one QR answer sheet per
// student, scan the sheets with a phone and keep the marks. Every row is private to its
// owner (row-level security on the paper_* tables). Scores are never stored: they are
// worked out from the saved answers and the current answer key, so a corrected key
// re-marks every sheet at once.

import { supabase } from "./supabaseClient";
import { cleanReadyQuiz, type ReadyQuiz } from "../src/lib/paperReadyQuizzes";

export interface PaperProfile {
  teacherName: string;
  schoolName: string;
  logoUrl: string | null;
  /** The paper in the teacher's printer. Sheets on either size are read by the same scanner. */
  paperSize: PaperSize;
}
export type PaperSize = "a4" | "letter";
/** US Letter is the usual paper in North America and parts of Latin America and the Philippines; A4 everywhere else. */
export function guessPaperSize(language: string | undefined | null): PaperSize {
  return /-(US|CA|MX|PH|CL|CO|VE|PR|GT|CR|PA|DO|SV|HN|NI)\b/i.test(language ?? "") ? "letter" : "a4";
}
export interface PaperClass {
  id: string;
  name: string;
  createdAt: string;
}
export interface PaperStudent {
  id: string;
  classId: string;
  fullName: string;
  sortOrder: number;
  removedAt: string | null;
}
export interface PaperQuestion {
  id: string;
  text: string;
  options: string[];
  correct: number | null;
}
export interface PaperQuiz {
  id: string;
  classId: string;
  title: string;
  questions: PaperQuestion[];
  /** The teacher has their own question paper: only the answer key is kept here. */
  keyOnly: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface PaperSheet {
  id: string;
  quizId: string;
  studentId: string;
  layout: number[];
}
export type PaperAnswer = number | null;
export interface PaperResult {
  quizId: string;
  studentId: string;
  answers: PaperAnswer[];
  source: "scan" | "manual";
  scannedAt: string;
}

export const PAPER_MAX_QUESTIONS = 40;
export const PAPER_MIN_OPTIONS = 2;
export const PAPER_MAX_OPTIONS = 4;
export const PAPER_MAX_STUDENTS = 200;
export const LETTERS = ["A", "B", "C", "D"] as const;

// ---------------------------------------------------------------------------------------
// Pure helpers (unit tested)

const MESSAGES: Record<string, string> = {
  PAPER_QUIZ_PRINTED:
    "Sheets for this quiz are already printed, so its questions and choices are fixed. You can still fix the wording and the correct answers, or make a copy to change more.",
  PAPER_QUESTIONS_INVALID: "Each question needs 2 to 4 choices. A quiz can have up to 40 questions.",
  PAPER_QUIZ_EMPTY: "Add at least one question before printing.",
  PAPER_STUDENT_NOT_IN_CLASS: "That student is not in this quiz's class.",
  PAPER_ANSWERS_INVALID: "These answers do not match the quiz. Print fresh sheets and scan again.",
  PAPER_LIMIT_CLASSES: "You can keep up to 60 classes. Delete an old class to add a new one.",
  PAPER_LIMIT_STUDENTS: "A class can have up to 200 students.",
  PAPER_LIMIT_QUIZZES: "You have reached 2,000 quizzes. Delete old quizzes to add new ones.",
};

export function paperErrorMessage(error: unknown, fallback = "That did not save. Check your connection and try again."): string {
  const text = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "";
  const code = Object.keys(MESSAGES).find((key) => text.includes(key));
  return code ? MESSAGES[code] : fallback;
}

/** One name per line; commas or tabs from a spreadsheet also split. Numbering like "1." is removed. */
export function parseStudentNames(text: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of text.split(/[\n\r\t;]+/)) {
    const name = raw.replace(/^\s*\d+[.)-]?\s+/, "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

export function newQuestionId(existing: readonly PaperQuestion[]): string {
  const used = new Set(existing.map((q) => q.id));
  for (let n = existing.length + 1; ; n++) {
    const id = `q${n}`;
    if (!used.has(id)) return id;
  }
}

export function blankQuestion(existing: readonly PaperQuestion[]): PaperQuestion {
  return { id: newQuestionId(existing), text: "", options: ["", "", "", ""], correct: null };
}

/** A row of an answer-key-only quiz: no wording, the choices are just the letters on the sheet. */
export function keyQuestion(existing: readonly PaperQuestion[], choices: number): PaperQuestion {
  return { id: newQuestionId(existing), text: "", options: LETTERS.slice(0, Math.min(PAPER_MAX_OPTIONS, Math.max(PAPER_MIN_OPTIONS, choices))), correct: null };
}

/**
 * Reshapes an answer key to `count` questions of `choices` choices each. Wording already typed is
 * kept, empty choices become their letter, and a marked answer that no longer exists is cleared.
 */
export function shapeAnswerKey(questions: readonly PaperQuestion[], count: number, choices: number): PaperQuestion[] {
  const n = Math.min(PAPER_MAX_QUESTIONS, Math.max(1, Math.round(count)));
  const c = Math.min(PAPER_MAX_OPTIONS, Math.max(PAPER_MIN_OPTIONS, Math.round(choices)));
  const out: PaperQuestion[] = questions.slice(0, n).map((q) => {
    const options = Array.from({ length: c }, (_, k) => q.options[k]?.trim() || LETTERS[k]);
    return { ...q, options, correct: q.correct !== null && q.correct < c ? q.correct : null };
  });
  while (out.length < n) out.push(keyQuestion(out, c));
  return out;
}

/** Problems that must be fixed before sheets are printed. Empty list = ready. */
export function quizProblems(quiz: Pick<PaperQuiz, "title" | "questions"> & { keyOnly?: boolean }): string[] {
  const problems: string[] = [];
  if (!quiz.title.trim()) problems.push("Give the quiz a name.");
  if (quiz.questions.length === 0) problems.push("Add at least one question.");
  if (quiz.questions.length > PAPER_MAX_QUESTIONS) problems.push(`A quiz can have up to ${PAPER_MAX_QUESTIONS} questions.`);
  quiz.questions.forEach((q, i) => {
    const label = `Question ${i + 1}`;
    if (!quiz.keyOnly && !q.text.trim()) problems.push(`${label} has no question text.`);
    if (q.options.length < PAPER_MIN_OPTIONS || q.options.length > PAPER_MAX_OPTIONS) problems.push(`${label} needs 2 to 4 choices.`);
    if (q.options.some((o) => !o.trim())) problems.push(`${label} has an empty choice.`);
    if (q.correct === null || q.correct < 0 || q.correct >= q.options.length) problems.push(`${label} has no correct answer marked.`);
  });
  return problems;
}

/** Removes empty trailing choices so a 2- or 3-choice question prints 2 or 3 bubbles. */
export function tidyQuestion(question: PaperQuestion): PaperQuestion {
  const options = [...question.options];
  while (options.length > PAPER_MIN_OPTIONS && !options[options.length - 1].trim()) options.pop();
  const correct = question.correct !== null && question.correct < options.length ? question.correct : null;
  return { ...question, text: question.text.trim(), options: options.map((o) => o.trim()), correct };
}

export interface PaperScore {
  correct: number;
  total: number;
  answered: number;
  percent: number;
}

export function scoreAnswers(questions: readonly PaperQuestion[], answers: readonly PaperAnswer[]): PaperScore {
  let correct = 0;
  let answered = 0;
  questions.forEach((q, i) => {
    const answer = answers[i];
    if (answer === null || answer === undefined) return;
    answered++;
    if (q.correct !== null && answer === q.correct) correct++;
  });
  const total = questions.length;
  return { correct, total, answered, percent: total ? Math.round((correct / total) * 100) : 0 };
}

export interface PaperQuestionStat {
  index: number;
  correct: number;
  answered: number;
  marked: number;
  percentCorrect: number;
  /** A third of the marked class or more got it wrong: reteach this one to everyone. */
  reteach: boolean;
  /** How many students chose each option. */
  choices: number[];
}

export function questionStats(questions: readonly PaperQuestion[], results: readonly PaperResult[]): PaperQuestionStat[] {
  return questions.map((q, index) => {
    const choices = q.options.map(() => 0);
    let correct = 0;
    let answered = 0;
    results.forEach((r) => {
      const a = r.answers[index];
      if (a === null || a === undefined) return;
      answered++;
      if (a >= 0 && a < choices.length) choices[a]++;
      if (a === q.correct) correct++;
    });
    const marked = results.length;
    const percentCorrect = marked ? Math.round((correct / marked) * 100) : 0;
    return { index, correct, answered, marked, percentCorrect, reteach: marked > 0 && (marked - correct) * 3 >= marked, choices };
  });
}

// ---------------------------------------------------------------------------------------
// Data access

interface ClassRow { id: string; name: string; created_at: string }
interface StudentRow { id: string; class_id: string; full_name: string; sort_order: number | null; removed_at: string | null }
interface QuestionRow { id?: unknown; text?: unknown; options?: unknown; correct?: unknown }
interface QuizRow { id: string; class_id: string; title: string; questions: unknown; key_only: boolean | null; created_at: string; updated_at: string }
const QUIZ_COLUMNS = "id,class_id,title,questions,key_only,created_at,updated_at";
interface SheetRow { id: string; quiz_id: string; student_id: string; layout: unknown }
interface ResultRow { quiz_id: string; student_id: string; answers: unknown; source: string; scanned_at: string }

const fail = (error: { message?: string } | null, fallback?: string): void => {
  if (error) throw new Error(paperErrorMessage(error, fallback));
};

const toClass = (r: ClassRow): PaperClass => ({ id: r.id, name: r.name, createdAt: r.created_at });
const toStudent = (r: StudentRow): PaperStudent => ({
  id: r.id,
  classId: r.class_id,
  fullName: r.full_name,
  sortOrder: Number(r.sort_order) || 0,
  removedAt: r.removed_at ?? null,
});
const toQuestion = (q: QuestionRow): PaperQuestion => ({
  id: String(q.id ?? ""),
  text: String(q.text ?? ""),
  options: Array.isArray(q.options) ? q.options.map(String) : [],
  correct: typeof q.correct === "number" ? q.correct : null,
});
const toQuiz = (r: QuizRow): PaperQuiz => ({
  id: r.id,
  classId: r.class_id,
  title: r.title,
  questions: Array.isArray(r.questions) ? (r.questions as QuestionRow[]).map(toQuestion) : [],
  keyOnly: r.key_only === true,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const toSheet = (r: SheetRow): PaperSheet => ({
  id: r.id,
  quizId: r.quiz_id,
  studentId: r.student_id,
  layout: Array.isArray(r.layout) ? r.layout.map(Number) : [],
});
const toResult = (r: ResultRow): PaperResult => ({
  quizId: r.quiz_id,
  studentId: r.student_id,
  answers: Array.isArray(r.answers) ? r.answers.map((a) => (typeof a === "number" ? a : null)) : [],
  source: r.source === "manual" ? "manual" : "scan",
  scannedAt: r.scanned_at,
});

export async function currentPaperUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function getPaperProfile(): Promise<PaperProfile | null> {
  const { data, error } = await supabase.from("paper_profiles").select("teacher_name,school_name,logo_url,paper_size").maybeSingle();
  fail(error, "Your details could not load. Refresh and try again.");
  const row = data as { teacher_name: string; school_name: string; logo_url: string | null; paper_size: string | null } | null;
  return row ? { teacherName: row.teacher_name, schoolName: row.school_name, logoUrl: row.logo_url, paperSize: row.paper_size === "letter" ? "letter" : "a4" } : null;
}

export async function savePaperProfile(profile: PaperProfile): Promise<void> {
  const userId = await currentPaperUserId();
  if (!userId) throw new Error("Sign in again to save.");
  const { error } = await supabase.from("paper_profiles").upsert({
    user_id: userId,
    teacher_name: profile.teacherName.trim().slice(0, 80),
    school_name: profile.schoolName.trim().slice(0, 120),
    logo_url: profile.logoUrl,
    paper_size: profile.paperSize === "letter" ? "letter" : "a4",
  });
  fail(error);
}

/** Shrinks the logo to at most 400 px and stores it as a PNG in the teacher's own folder. */
export async function uploadPaperLogo(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Use a PNG, JPG or WebP image.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Choose an image smaller than 10 MB.");
  const userId = await currentPaperUserId();
  if (!userId) throw new Error("Sign in again to upload a logo.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("That image could not be opened."));
      image.src = url;
    });
    const scale = Math.min(1, 400 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("That image could not be prepared.");
    const path = `${userId}/logo-${Date.now()}.png`;
    const { error } = await supabase.storage.from("paper-logos").upload(path, blob, { contentType: "image/png", upsert: true });
    fail(error, "The logo could not upload. Try again.");
    return supabase.storage.from("paper-logos").getPublicUrl(path).data.publicUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Deletes everything Paper holds for this teacher. The sign-in itself goes too when it was used for
 * nothing else in Brains Heist; `accountDeleted` says which happened.
 */
export async function deletePaperAccount(): Promise<{ accountDeleted: boolean }> {
  const userId = await currentPaperUserId();
  if (!userId) throw new Error("Sign in again to delete your account.");
  // Logo files first, while the sign-in can still reach them. A failure here must not block the deletion.
  try {
    const bucket = supabase.storage.from("paper-logos");
    const { data: files } = await bucket.list(userId, { limit: 100 });
    if (files?.length) await bucket.remove(files.map((f) => `${userId}/${f.name}`));
  } catch { /* the account deletion below still runs */ }
  const { data, error } = await supabase.rpc("paper_delete_account");
  fail(error, "Your account could not be deleted. Check your connection and try again.");
  const accountDeleted = (data as { account_deleted?: boolean } | null)?.account_deleted === true;
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key(i);
      if (k?.startsWith("bh-paper-draft:")) window.localStorage.removeItem(k);
    }
  } catch { /* storage blocked: nothing kept there */ }
  if (accountDeleted) await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  return { accountDeleted };
}

/** How far each quiz has got: sheets printed and sheets marked, plus the number of students on the books. */
export interface PaperProgress { students: number; printed: Map<string, number>; marked: Map<string, number> }

export async function getPaperProgress(): Promise<PaperProgress> {
  const [students, sheets, results] = await Promise.all([
    supabase.from("paper_students").select("id", { count: "exact", head: true }).is("removed_at", null),
    supabase.from("paper_sheets").select("quiz_id"),
    supabase.from("paper_results").select("quiz_id"),
  ]);
  fail(students.error); fail(sheets.error); fail(results.error);
  const tally = (rows: unknown) => {
    const map = new Map<string, number>();
    for (const row of (rows as Array<{ quiz_id: string }> | null) ?? []) map.set(row.quiz_id, (map.get(row.quiz_id) ?? 0) + 1);
    return map;
  };
  return { students: students.count ?? 0, printed: tally(sheets.data), marked: tally(results.data) };
}

/** What the home page says about one quiz, from its printed and marked counts. */
export function quizStage(printed: number, marked: number): { stage: "draft" | "marking" | "done"; left: number } {
  if (printed <= 0) return { stage: "draft", left: 0 };
  const left = Math.max(0, printed - marked);
  return { stage: left > 0 ? "marking" : "done", left };
}

export async function listPaperClasses(): Promise<PaperClass[]> {
  const { data, error } = await supabase.from("paper_classes").select("id,name,created_at").is("archived_at", null).order("created_at");
  fail(error, "Your classes could not load. Refresh and try again.");
  return ((data ?? []) as ClassRow[]).map(toClass);
}

export async function createPaperClass(name: string): Promise<PaperClass> {
  const { data, error } = await supabase.from("paper_classes").insert({ name: name.trim().slice(0, 60) }).select("id,name,created_at").single();
  fail(error);
  return toClass(data as ClassRow);
}

export async function renamePaperClass(id: string, name: string): Promise<void> {
  const { error } = await supabase.from("paper_classes").update({ name: name.trim().slice(0, 60) }).eq("id", id);
  fail(error);
}

/** Deletes the class with its students, quizzes and marks. */
export async function deletePaperClass(id: string): Promise<void> {
  const { error } = await supabase.from("paper_classes").delete().eq("id", id);
  fail(error);
}

export async function listPaperStudents(classId: string): Promise<PaperStudent[]> {
  const { data, error } = await supabase.from("paper_students").select("id,class_id,full_name,sort_order,removed_at")
    .eq("class_id", classId).order("sort_order").order("full_name");
  fail(error, "The class list could not load. Refresh and try again.");
  return ((data ?? []) as StudentRow[]).map(toStudent);
}

export async function addPaperStudents(classId: string, names: string[], startOrder: number): Promise<PaperStudent[]> {
  if (!names.length) return [];
  const rows = names.map((full_name, i) => ({ class_id: classId, full_name, sort_order: startOrder + i }));
  const { data, error } = await supabase.from("paper_students").insert(rows).select("id,class_id,full_name,sort_order,removed_at");
  fail(error);
  return ((data ?? []) as StudentRow[]).map(toStudent);
}

export async function renamePaperStudent(id: string, fullName: string): Promise<void> {
  const { error } = await supabase.from("paper_students").update({ full_name: fullName.trim().slice(0, 80) }).eq("id", id);
  fail(error);
}

/** Takes the student off the class list. Their past marks stay in old quiz reports. */
export async function removePaperStudent(id: string): Promise<void> {
  const { error } = await supabase.from("paper_students").update({ removed_at: new Date().toISOString() }).eq("id", id);
  fail(error);
}

export async function restorePaperStudent(id: string): Promise<void> {
  const { error } = await supabase.from("paper_students").update({ removed_at: null }).eq("id", id);
  fail(error);
}

export async function listPaperQuizzes(classId?: string): Promise<PaperQuiz[]> {
  let query = supabase.from("paper_quizzes").select(QUIZ_COLUMNS).order("updated_at", { ascending: false });
  if (classId) query = query.eq("class_id", classId);
  const { data, error } = await query;
  fail(error, "Your quizzes could not load. Refresh and try again.");
  return ((data ?? []) as QuizRow[]).map(toQuiz);
}

export async function getPaperQuiz(id: string): Promise<PaperQuiz | null> {
  const { data, error } = await supabase.from("paper_quizzes").select(QUIZ_COLUMNS).eq("id", id).maybeSingle();
  fail(error, "This quiz could not load. Refresh and try again.");
  return data ? toQuiz(data as QuizRow) : null;
}

/** Ready-made quizzes everyone can copy, in their set order. Rows that would not make a printable quiz are left out. */
export async function listReadyQuizzes(): Promise<ReadyQuiz[]> {
  const { data, error } = await supabase.from("paper_ready_quizzes").select("id,title,subject,blurb,questions").eq("published", true).order("sort_order");
  fail(error, "Ready-made quizzes could not load. Refresh and try again.");
  return ((data ?? []) as unknown[]).map(cleanReadyQuiz).filter((q): q is ReadyQuiz => q !== null);
}

export async function createPaperQuiz(classId: string, title: string, questions: PaperQuestion[] = [], keyOnly = false): Promise<PaperQuiz> {
  const { data, error } = await supabase.from("paper_quizzes")
    .insert({ class_id: classId, title: title.trim().slice(0, 120) || "New quiz", questions, key_only: keyOnly })
    .select(QUIZ_COLUMNS).single();
  fail(error);
  return toQuiz(data as QuizRow);
}

export async function savePaperQuiz(quiz: Pick<PaperQuiz, "id" | "title" | "questions"> & { keyOnly?: boolean }): Promise<PaperQuiz> {
  const { data, error } = await supabase.from("paper_quizzes")
    .update({ title: quiz.title.trim().slice(0, 120) || "Untitled quiz", questions: quiz.questions, ...(quiz.keyOnly === undefined ? {} : { key_only: quiz.keyOnly }) })
    .eq("id", quiz.id).select(QUIZ_COLUMNS).single();
  fail(error);
  return toQuiz(data as QuizRow);
}

export async function deletePaperQuiz(id: string): Promise<void> {
  const { error } = await supabase.from("paper_quizzes").delete().eq("id", id);
  fail(error);
}

/** A fresh, unprinted copy: in the same class it is named "(copy)", for another class it keeps its name. */
export async function duplicatePaperQuiz(quiz: Pick<PaperQuiz, "title" | "questions" | "keyOnly" | "classId">, classId = quiz.classId): Promise<PaperQuiz> {
  const title = classId === quiz.classId ? `${quiz.title} (copy)`.slice(0, 120) : quiz.title;
  return createPaperQuiz(classId, title, quiz.questions, quiz.keyOnly);
}

export async function listPaperSheets(quizId: string): Promise<PaperSheet[]> {
  const { data, error } = await supabase.from("paper_sheets").select("id,quiz_id,student_id,layout").eq("quiz_id", quizId);
  fail(error);
  return ((data ?? []) as SheetRow[]).map(toSheet);
}

/** One sheet per student. A reprint reuses the same sheet, so its QR stays valid. */
export async function ensurePaperSheets(quizId: string, studentIds: string[]): Promise<PaperSheet[]> {
  const existing = await listPaperSheets(quizId);
  const have = new Set(existing.map((s) => s.studentId));
  const missing = studentIds.filter((id) => !have.has(id));
  if (missing.length) {
    const { error } = await supabase.from("paper_sheets").insert(missing.map((student_id) => ({ quiz_id: quizId, student_id, layout: [] })));
    // Another tab may have printed at the same moment: the unique key keeps one sheet each.
    if (error && !String(error.message).includes("duplicate key")) fail(error, "The sheets could not be prepared. Try again.");
  }
  return listPaperSheets(quizId);
}

export async function getPaperSheet(id: string): Promise<PaperSheet | null> {
  const { data, error } = await supabase.from("paper_sheets").select("id,quiz_id,student_id,layout").eq("id", id).maybeSingle();
  fail(error);
  return data ? toSheet(data as SheetRow) : null;
}

/** A class's marks as a table: one row per student, one column per quiz that has any marks, oldest first. */
export interface PaperGradebook {
  quizzes: PaperQuiz[];
  rows: Array<{ student: PaperStudent; scores: Array<PaperScore | null>; average: number | null }>;
  /** Class average per quiz column, in percent; null when nobody is marked. */
  averages: Array<number | null>;
}

export function buildGradebook(students: readonly PaperStudent[], quizzes: readonly PaperQuiz[], results: readonly PaperResult[]): PaperGradebook {
  const byKey = new Map(results.map((r) => [`${r.quizId}:${r.studentId}`, r]));
  const marked = new Set(results.map((r) => r.quizId));
  const columns = quizzes.filter((q) => marked.has(q.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const mean = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
  const rows = students.filter((s) => !s.removedAt).map((student) => {
    const scores = columns.map((quiz) => {
      const result = byKey.get(`${quiz.id}:${student.id}`);
      return result ? scoreAnswers(quiz.questions, result.answers) : null;
    });
    return { student, scores, average: mean(scores.filter((x): x is PaperScore => x !== null).map((x) => x.percent)) };
  });
  const averages = columns.map((_, i) => mean(rows.map((r) => r.scores[i]).filter((x): x is PaperScore => x !== null).map((x) => x.percent)));
  return { quizzes: columns, rows, averages };
}

/** Every mark of every quiz in one class. */
export async function listPaperClassResults(quizIds: readonly string[]): Promise<PaperResult[]> {
  if (!quizIds.length) return [];
  const { data, error } = await supabase.from("paper_results").select("quiz_id,student_id,answers,source,scanned_at").in("quiz_id", [...quizIds]);
  fail(error, "The marks could not load. Refresh and try again.");
  return ((data ?? []) as ResultRow[]).map(toResult);
}

export async function listPaperResults(quizId: string): Promise<PaperResult[]> {
  const { data, error } = await supabase.from("paper_results").select("quiz_id,student_id,answers,source,scanned_at").eq("quiz_id", quizId);
  fail(error, "The marks could not load. Refresh and try again.");
  return ((data ?? []) as ResultRow[]).map(toResult);
}

export async function savePaperResult(quizId: string, studentId: string, answers: PaperAnswer[], source: "scan" | "manual"): Promise<void> {
  const { error } = await supabase.from("paper_results").upsert({
    quiz_id: quizId,
    student_id: studentId,
    answers,
    source,
    scanned_at: new Date().toISOString(),
  });
  fail(error, "This mark did not save. Check your connection and try again.");
}

export async function deletePaperResult(quizId: string, studentId: string): Promise<void> {
  const { error } = await supabase.from("paper_results").delete().eq("quiz_id", quizId).eq("student_id", studentId);
  fail(error);
}
