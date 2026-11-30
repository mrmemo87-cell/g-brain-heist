// Visual & UX Bible 1.27.0 section 13.17: "Who has what" on Assign.
// A read-only view of targeted practice, one row per student and one column per step of a lesson. It is built from
// the class report read (Diagnostic Bible 15.1), so it shows only what that report may show: true work states and,
// for Listening and Reading, marks (never a band). It writes nothing and adds nothing to evidence.
import { cellState, latestFor, resultText, type CellState, type ReportItem, type ReportStudent } from "../../services/ieltsClassReportService";
import { SKILLS, skillName, targetedCatalogue, type TargetedSkill, type TargetedTaskLike } from "../../services/ieltsTargetedCatalogue";

export interface TrackerStep {
  /** The task's own code, as the assign form uses it. */
  code: string;
  /** The short code teachers see (L-033). */
  displayCode: string | null;
  title: string;
  stepLabel: string;
}
export interface TrackerLesson {
  family: string;
  skill: TargetedSkill;
  /** "Lesson 10", "Vocabulary V2", "Green roofs". */
  name: string;
  steps: TrackerStep[];
}

export type TrackerCellState = CellState | "none";
export interface TrackerCell {
  state: TrackerCellState;
  /** The words in the cell: a state, or marks such as "4 / 6". */
  text: string;
  /** A second, quieter line: what happens next with finished work. */
  sub: string;
  /** The full state in words, for the hover text and screen readers. */
  label: string;
  /** Finished work that still needs the teacher's feedback. */
  toReview: boolean;
  item?: ReportItem;
}
export interface TrackerRow {
  id: string;
  name: string;
  className: string | null;
  cells: TrackerCell[];
  given: number;
  done: number;
  toReview: number;
  notStarted: number;
  started: number;
  /** The first step of this lesson the student has not been given. */
  next: TrackerStep | null;
  progress: string;
}
export type TrackerFilter = "all" | "review" | "not_started" | "started" | "none";
export const TRACKER_FILTERS: { id: TrackerFilter; label: string }[] = [
  { id: "all", label: "Everyone" },
  { id: "review", label: "To review" },
  { id: "started", label: "Started" },
  { id: "not_started", label: "Not started" },
  { id: "none", label: "Nothing given" },
];

/** The words every copy of the tracker carries (Diagnostic Bible 8A.6, 9.1 and 15.1). */
export const TRACKER_NOTE =
  "Marks are correct answers out of the total, not IELTS bands, and not an official IELTS result. Finishing a task shows participation, not improvement.";

/** Lessons and series in teaching order, skill by skill. */
export function trackerLessons<T extends TargetedTaskLike>(tasks: T[]): TrackerLesson[] {
  const catalogue = targetedCatalogue(tasks);
  const out: TrackerLesson[] = [];
  for (const skill of SKILLS) for (const f of catalogue[skill]) {
    out.push({
      family: f.family, skill, name: f.familyName,
      steps: f.tasks.map(({ task, place }) => ({ code: task.code, displayCode: task.display_code ?? null, title: place.shortTitle, stepLabel: place.stepLabel })),
    });
  }
  return out;
}
export const lessonLabel = (l: TrackerLesson) => `${skillName(l.skill)} · ${l.name}`;
const itemKey = (code: string) => "targeted:" + code;

/** Open on the lesson a teacher gave work from most recently; with nothing given yet, the first lesson. */
export function defaultLesson(lessons: TrackerLesson[], students: ReportStudent[]): string {
  let best = "", latest = "";
  const byKey = new Map<string, string>();
  for (const l of lessons) for (const s of l.steps) byKey.set(itemKey(s.code), l.family);
  for (const st of students) for (const i of st.items) {
    const family = i.kind === "targeted_practice" ? byKey.get(i.key) : undefined;
    if (family && i.assigned_at > latest) { latest = i.assigned_at; best = family; }
  }
  return best || lessons[0]?.family || "";
}

export function trackerCell(item: ReportItem | undefined, now = Date.now()): TrackerCell {
  if (!item) return { state: "none", text: "·", sub: "", label: "Not given", toReview: false };
  const state = cellState(item, now);
  const marks = resultText(item);
  const toReview = item.status === "done" && item.review === "waiting";
  const shared = item.status === "done" && item.review === "reviewed";
  const sub = toReview ? "to review" : shared ? "feedback shared" : "";
  switch (state) {
    case "result": return { state, text: marks, sub, label: `Done · ${marks}${sub ? " · " + sub : ""}`, toReview, item };
    case "waiting": return { state, text: "To review", sub: "", label: "Done · waiting for your review", toReview: true, item };
    case "done": return { state, text: shared ? "Feedback shared" : "Submitted", sub: "", label: shared ? "Done · feedback shared" : "Submitted", toReview, item };
    case "in_progress": return { state, text: "Started", sub: "", label: "Started, not submitted", toReview: false, item };
    case "overdue": return { state, text: "Overdue", sub: "", label: "Overdue, not submitted", toReview: false, item };
    case "excused": return { state, text: "Excused", sub: "", label: "Excused", toReview: false, item };
    case "skipped": return { state, text: "Skipped", sub: "", label: "Skipped", toReview: false, item };
    default: return { state: "not_started", text: "Not started", sub: "", label: "Given, not started", toReview: false, item };
  }
}

export function trackerRows(students: ReportStudent[], lesson: TrackerLesson | undefined, now = Date.now()): TrackerRow[] {
  if (!lesson) return [];
  return students.map((s) => {
    const cells = lesson.steps.map((step) => trackerCell(latestFor(s, itemKey(step.code)), now));
    let given = 0, done = 0, toReview = 0, notStarted = 0, started = 0;
    for (const c of cells) {
      if (c.state === "none" || c.state === "excused" || c.state === "skipped") continue;
      given += 1;
      if (c.state === "result" || c.state === "done" || c.state === "waiting") done += 1;
      if (c.toReview) toReview += 1;
      if (c.state === "not_started" || c.state === "overdue") notStarted += 1;
      if (c.state === "in_progress") started += 1;
    }
    const at = cells.findIndex((c) => c.state === "none");
    const progress = given ? `${done} of ${given} done${toReview ? ` · ${toReview} to review` : ""}` : "Nothing given yet";
    return { id: s.id, name: s.name, className: s.class_name, cells, given, done, toReview, notStarted, started, next: at < 0 ? null : lesson.steps[at], progress };
  });
}

const matches = (r: TrackerRow, f: TrackerFilter) =>
  f === "all" || (f === "review" && r.toReview > 0) || (f === "not_started" && r.notStarted > 0) || (f === "started" && r.started > 0) || (f === "none" && r.given === 0);
export const filterRows = (rows: TrackerRow[], f: TrackerFilter) => rows.filter((r) => matches(r, f));
export function filterCounts(rows: TrackerRow[]): Record<TrackerFilter, number> {
  const out = { all: 0, review: 0, not_started: 0, started: 0, none: 0 } as Record<TrackerFilter, number>;
  for (const r of rows) for (const f of TRACKER_FILTERS) if (matches(r, f.id)) out[f.id] += 1;
  return out;
}
