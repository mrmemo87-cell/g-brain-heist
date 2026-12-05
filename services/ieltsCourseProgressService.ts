import { supabase } from "./supabaseClient";
import type { ReportScope } from "./ieltsClassReportService";

/**
 * IELTS course progress and results over time for teachers (Diagnostic Bible 2.8.2 section 15.1A; Visual & UX Bible
 * 13.17). Read-only. Listening, Reading and vocabulary show marks, never bands (section 9.1). Writing and Speaking show
 * only bands the teacher finalized or confirmed, never AI estimates. Nothing here labels a student as improving: a
 * higher total alone is not improvement (section 8A.5), so results over time are shown as facts (first and latest).
 */
export type CourseTrack = "main" | "vocabulary" | string;
export interface CourseUnit { id: number; track: CourseTrack; position: number; title: string }
export interface StudentUnit { unit_id: number; viewed_at: string | null; done_at: string | null }
export interface UnitTask {
  unit_id: number; position: number; skill: string; title: string | null; done_at: string | null;
  raw?: number | null; total?: number | null; band?: number | string | null; review?: "reviewed" | "waiting" | null;
}
export interface SkillResult {
  skill: "listening" | "reading" | "writing" | "speaking"; date: string; title: string;
  raw?: number | null; total?: number | null; band?: number | string | null; kind?: string; repeat?: boolean;
}
export interface CourseMock {
  code: string; title: string; state: "not_started" | "in_progress" | "done"; started_at: string | null; done_at: string | null;
  practice: boolean | null; listening: number | null; reading: number | null;
}
export interface ProgressStudent {
  id: string; name: string; class_name: string | null;
  units: StudentUnit[]; tasks: UnitTask[]; results: SkillResult[]; mocks: CourseMock[];
}
export interface CourseProgress {
  school_id: string;
  scope: { kind: ReportScope; value: string | null; name: string | null };
  generated_at: string; classes: string[]; batches: { id: string; name: string }[];
  units: CourseUnit[]; students: ProgressStudent[]; version: number;
}

export async function courseProgress(schoolId: string, scope: ReportScope = "all", value: string | null = null): Promise<CourseProgress> {
  const { data, error } = await supabase.rpc("rpc_ielts_course_progress", { p_school_id: schoolId, p_scope: scope, p_value: value });
  if (error) throw new Error(error.message?.includes("not_authorized")
    ? "Only the programme lead and school administrators can open course progress."
    : "Course progress could not be opened just now. Nothing was changed. Try again in a moment.");
  return data as CourseProgress;
}

export const COURSE_PROGRESS_NOTE =
  "Listening, Reading and vocabulary show marks, not bands. Speaking and Writing show only bands the teacher confirmed, never AI estimates. Practice results, not an official IELTS result.";
export const TIMELINE_NOTE =
  "Each dot is one piece of work. Tasks differ in length and difficulty, so a higher mark on a later task is not by itself proof of improvement.";
/** Days without a finished unit before a student is flagged "no new unit". */
export const QUIET_DAYS = 10;
const DAY = 86_400_000;

export type UnitState = "done" | "started" | "todo";
export function unitState(student: ProgressStudent, unitId: number): { state: UnitState; at: string | null } {
  const u = student.units.find((x) => x.unit_id === unitId);
  if (u?.done_at) return { state: "done", at: u.done_at };
  if (u?.viewed_at) return { state: "started", at: u.viewed_at };
  return { state: "todo", at: null };
}
export const trackUnits = (units: CourseUnit[], track: CourseTrack) => units.filter((u) => u.track === track);
export function trackDone(student: ProgressStudent, units: CourseUnit[], track: CourseTrack) {
  const list = trackUnits(units, track);
  return { done: list.filter((u) => unitState(student, u.id).state === "done").length, total: list.length };
}
const latest = (dates: (string | null | undefined)[]) => dates.filter(Boolean).sort().at(-1) ?? null;
/** The date the student last finished a unit. */
export const lastUnitAt = (student: ProgressStudent) => latest(student.units.map((u) => u.done_at));
/** Whole days since the last finished unit, or null when the student has finished none. */
export function daysSinceUnit(student: ProgressStudent, now = Date.now()): number | null {
  const at = lastUnitAt(student);
  return at ? Math.floor((now - new Date(at).getTime()) / DAY) : null;
}
export const startedCourse = (student: ProgressStudent) => student.units.length > 0;
export const isQuiet = (student: ProgressStudent, now = Date.now()) => {
  const d = daysSinceUnit(student, now);
  return d !== null && d >= QUIET_DAYS;
};

export function taskResultText(task: Pick<UnitTask, "raw" | "total" | "band" | "review" | "skill">): string {
  if (task.raw != null && task.total) return `${task.raw}/${task.total}`;
  if (task.band != null) return `Band ${Number(task.band).toFixed(1)}`;
  if (task.review === "waiting") return "Waiting for review";
  return "Done";
}
export function taskSummary(student: ProgressStudent, units: CourseUnit[]) {
  const started = new Set(student.units.map((u) => u.unit_id));
  const published = new Set(units.map((u) => u.id));
  const done = student.tasks.filter((t) => published.has(t.unit_id)).length;
  const waiting = student.tasks.filter((t) => t.review === "waiting").length;
  const latestTask = [...student.tasks].sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)))[0];
  return { done, started: started.size, waiting, latest: latestTask ?? null };
}

/** The course's first computer mock open to everyone (Mock Test 2 today). */
export const mainMock = (student: ProgressStudent): CourseMock | null => student.mocks[0] ?? null;
export function mockText(m: CourseMock | null): string {
  if (!m) return "—";
  if (m.state === "not_started") return "Not started";
  if (m.state === "in_progress") return "Started";
  const parts = [m.listening != null ? `L ${m.listening}/40` : "", m.reading != null ? `R ${m.reading}/40` : ""].filter(Boolean);
  return parts.length ? `Done · ${parts.join(" · ")}` : "Done";
}

export function classSummary(data: CourseProgress, now = Date.now()) {
  const students = data.students;
  const main = trackUnits(data.units, "main");
  const avgMain = students.length ? students.reduce((n, s) => n + trackDone(s, data.units, "main").done, 0) / students.length : 0;
  const week = now - 7 * DAY;
  const unitsThisWeek = students.reduce((n, s) => n + s.units.filter((u) => u.done_at && new Date(u.done_at).getTime() >= week).length, 0);
  const active = students.filter((s) => s.units.some((u) => u.done_at && new Date(u.done_at).getTime() >= week)).length;
  const quiet = students.filter((s) => isQuiet(s, now)).length;
  const notStarted = students.filter((s) => !startedCourse(s)).length;
  const mock = students.map(mainMock).filter(Boolean) as CourseMock[];
  return {
    students: students.length, mainTotal: main.length, avgMain: Math.round(avgMain * 10) / 10, unitsThisWeek, active, quiet, notStarted,
    mockTitle: mock[0]?.title ?? null,
    mockDone: mock.filter((m) => m.state === "done").length,
    mockStarted: mock.filter((m) => m.state === "in_progress").length,
    mockNotStarted: mock.filter((m) => m.state === "not_started").length,
  };
}

export type TimelineSkill = SkillResult["skill"];
export const TIMELINE_SKILLS: TimelineSkill[] = ["listening", "reading", "speaking", "writing"];
export interface TimelinePoint { date: string; title: string; text: string; value: number; repeat: boolean; label: string }
const marks = (skill: TimelineSkill) => skill === "listening" || skill === "reading";
export function skillTimeline(student: ProgressStudent, skill: TimelineSkill) {
  const points: TimelinePoint[] = student.results
    .filter((r) => r.skill === skill && (marks(skill) ? r.raw != null && !!r.total : r.band != null))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => {
      const text = marks(skill) ? `${r.raw}/${r.total}` : `Band ${Number(r.band).toFixed(1)}`;
      const label = r.kind === "teacher_speaking_mock" ? "practice mock" : r.kind === "teacher_speaking_interview" ? "interview" : "";
      return { date: r.date, title: r.title, text, value: marks(skill) ? Number(r.raw) / Number(r.total) : Number(r.band), repeat: !!r.repeat, label };
    });
  const fresh = points.filter((p) => !p.repeat);
  const first = fresh[0] ?? null, last = fresh.at(-1) ?? null;
  return {
    points, count: points.length, repeats: points.length - fresh.length, first, last,
    basis: marks(skill) ? "marks" as const : "teacher bands" as const,
    /** Plain facts only: never "up", "improving" or "down" (section 8A.5). */
    summary: !first ? "No results yet" : first === last ? `One result: ${first.text}` : `First ${first.text} · latest ${last!.text}`,
  };
}
/** Positions dots on a 260×90 box: marks on 0–100%, bands on 4.0–9.0. */
export function timelineDots(points: TimelinePoint[], basis: "marks" | "teacher bands") {
  const lo = basis === "marks" ? 0 : 4, hi = basis === "marks" ? 1 : 9;
  const step = points.length > 1 ? 236 / (points.length - 1) : 0;
  return points.map((p, i) => ({
    ...p, x: Math.round(points.length > 1 ? 12 + i * step : 130),
    y: Math.round(82 - (Math.min(hi, Math.max(lo, p.value)) - lo) / (hi - lo) * 72),
  }));
}

/** Units the student finished or started, newest first, with each task's result. */
export function unitHistory(student: ProgressStudent, units: CourseUnit[]) {
  const byId = new Map(units.map((u) => [u.id, u]));
  return student.units
    .filter((u) => byId.has(u.unit_id))
    .map((u) => ({
      unit: byId.get(u.unit_id)!, done_at: u.done_at, viewed_at: u.viewed_at,
      tasks: student.tasks.filter((t) => t.unit_id === u.unit_id).sort((a, b) => a.position - b.position),
    }))
    .sort((a, b) => String(b.done_at ?? b.viewed_at).localeCompare(String(a.done_at ?? a.viewed_at)));
}
