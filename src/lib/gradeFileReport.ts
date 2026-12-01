// Class Progress Report from a grade file: turns a grade book exported from another system (EduPage first) into the
// same leadership report, for a class whose students have no Brains Heist accounts. Pure functions only.
//
// Rules the report follows:
//   * The file is read in the teacher's browser. Nothing in it is saved in Brains Heist.
//   * A student's average is the grade book's own average when the file has one; otherwise the mean of the student's marks.
//   * A grade book of topic tasks has no start and end test, so the default report is a term snapshot and claims no
//     improvement. The teacher may pick two comparable columns as start and end; only students marked in both count.
//   * Behaviour and performance notes are counted per student. Their wording is never copied into the report.
//   * Nothing is invented: a cell with no mark is "not marked", an absence is an absence.
import { BAND_ORDER, DEFAULT_EXPECTED_LEVEL, bandFor, type CprBand } from "./classProgressReport";

export type GfCellStatus = "marked" | "absent" | "missing";
export interface GfCell { status: GfCellStatus; pct: number | null; marks: number }
export interface GfTask { index: number; name: string }
export interface GfStudentRaw { name: string; classCode: string | null; cells: GfCell[]; officialAverage: number | null; concernNotes: number; positiveNotes: number }
export interface GfParsed {
  source: "edupage" | "table";
  title: string;
  groupName: string;
  subject: string | null;
  termLabel: string | null;
  schoolYear: string | null;
  exportedAt: string | null;
  periodFrom: string | null;
  periodTo: string | null;
  tasks: GfTask[];
  students: GfStudentRaw[];
  hasOfficialAverage: boolean;
  hasNotes: boolean;
  /** Classes the teacher can pick from: read from the group name ("06A+06B+06C" gives 6A, 6B, 6C) and any class column. */
  classOptions: string[];
}

export class GradeFileError extends Error {}

const clean = (v: string | undefined) => (v ?? "").replace(/\s+/g, " ").trim();
const num = (v: string) => Number(v.replace(",", "."));

/** Split delimited text into rows of cells, honouring quoted cells that contain the delimiter or line breaks. */
export function splitDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function detectDelimiter(text: string) {
  if (text.includes("\t")) return "\t";
  const sample = text.split(/\r?\n/).slice(0, 40).join("\n");
  return (sample.match(/;/g)?.length ?? 0) > (sample.match(/,/g)?.length ?? 0) ? ";" : ",";
}

interface RawMarks { pcts: number[]; bare: number[]; absent: boolean }

/** Read every mark in one grade-book cell: "5 / 5 = 100%, 4 / 5 = 80%", "34/40", " / 5 (absent)", "85%", "4". */
export function readMarks(cell: string): RawMarks {
  let s = cell;
  let absent = /absent|отсутств|н\/б/i.test(s);
  s = s.replace(/\([^)]*\)/g, " ").replace(/=\s*\d+(?:[.,]\d+)?\s*%/g, " ");
  const pcts: number[] = [];
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/g, (_m, a: string, b: string) => {
    const max = num(b);
    if (max > 0) pcts.push(Math.max(0, Math.min(100, (num(a) / max) * 100)));
    return " ";
  });
  if (/\/\s*\d/.test(s)) { absent = true; s = s.replace(/\/\s*\d+(?:[.,]\d+)?/g, " "); }
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*%/g, (_m, a: string) => { pcts.push(Math.max(0, Math.min(100, num(a)))); return " "; });
  const bare = s.split(/[;,]\s+|\s+/).filter((t) => /^\d+(?:[.,]\d+)?$/.test(t)).map(num);
  return { pcts, bare, absent };
}

/** Marks written as bare numbers carry no maximum; the scale is read from the largest value in the column. */
const scaleFor = (values: number[]) => { const max = Math.max(0, ...values); return max <= 5 ? 5 : max <= 10 ? 10 : max <= 12 ? 12 : 100; };
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** "06A" and "6 a" are the same class as "6A". Anything that is not a short class code is dropped. */
export function normaliseClass(value: string): string | null {
  const v = value.replace(/\s+/g, "").toUpperCase().replace(/^0+(?=\d)/, "");
  return /^\d{1,2}\p{L}{0,2}$/u.test(v) ? v : null;
}
const classesInGroupName = (name: string) => [...name.matchAll(/(?<![\p{L}\d])0?(\d{1,2})\s?(\p{L})(?![\p{L}\d])/gu)].map((m) => `${Number(m[1])}${(m[2] ?? "").toUpperCase()}`);

const isoDate = (d: string) => { const m = d.match(/(\d{2})\.(\d{2})\.(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}T00:00:00Z` : null; };

/** Parse a grade book: an EduPage export (CSV, or the table pasted from a spreadsheet) or a plain student-by-task table. */
export function parseGradeFile(input: string): GfParsed {
  const text = input.replace(/^﻿/, "");
  if (!text.trim()) throw new GradeFileError("The file is empty.");
  if (text.startsWith("PK")) throw new GradeFileError("This is an Excel file. Save it as CSV, or copy the table and paste it here.");
  const rows = splitDelimited(text, detectDelimiter(text)).map((r) => r.map(clean));
  const filled = (r: string[]) => r.filter(Boolean).length;

  let headerAt = rows.findIndex((r) => r[0] === "#" && filled(r) >= 3);
  const source: GfParsed["source"] = headerAt >= 0 ? "edupage" : "table";
  if (headerAt < 0) headerAt = rows.findIndex((r) => filled(r) >= 3);
  if (headerAt < 0) throw new GradeFileError("No grade table was found. The file needs one row per student and one column per task.");
  const header = rows[headerAt] ?? [];

  const isSectionBreak = (r: string[]) => filled(r) === 0 || /^(заметки|примечания|notes)$/i.test(r.find(Boolean) ?? "");
  let end = headerAt + 1;
  while (end < rows.length && !isSectionBreak(rows[end] ?? [])) end += 1;
  const body = rows.slice(headerAt + 1, end);
  if (!body.length) throw new GradeFileError("The grade table has no student rows.");

  const looksLikeName = (v: string) => /\p{L}{2,}/u.test(v) && !/\d/.test(v);
  let nameCol = 0, best = -1;
  for (let c = 0; c < 4; c += 1) {
    const score = body.filter((r) => looksLikeName(r[c] ?? "")).length;
    if (score > best) { best = score; nameCol = c; }
  }
  if (best <= 0) throw new GradeFileError("No student names were found in the grade table.");

  const width = Math.max(header.length, ...body.map((r) => r.length));
  const taskCols: number[] = [];
  let avgCol = -1, finalCol = -1, classCol = -1;
  for (let c = nameCol + 1; c < width; c += 1) {
    const h = header[c] ?? "";
    if (!h) continue; // an unlabelled column holds free remarks, which the report does not copy
    if (/^(class|form|класс)$/i.test(h)) classCol = c;
    else if (/средн|average|\bavg\b|\bmean\b/i.test(h)) avgCol = c;
    else if (/итог|final|overall|\btotal\b/i.test(h)) finalCol = c;
    else taskCols.push(c);
  }
  if (!taskCols.length) throw new GradeFileError("No task columns were found. Each graded task needs a column with a heading.");
  if (avgCol < 0 && finalCol >= 0 && body.some((r) => /\d/.test(r[finalCol] ?? ""))) avgCol = finalCol;

  const studentRows = body.filter((r) => looksLikeName(r[nameCol] ?? ""));
  const raw = studentRows.map((r) => taskCols.map((c) => readMarks(r[c] ?? "")));
  const scales = taskCols.map((_c, t) => scaleFor(raw.flatMap((cells) => cells[t]?.bare ?? [])));
  const averages = avgCol >= 0 ? studentRows.map((r) => { const v = (r[avgCol] ?? "").replace("%", ""); return /^\d+(?:[.,]\d+)?$/.test(v) ? num(v) : null; }) : [];
  const avgScale = scaleFor(averages.filter((v): v is number => v !== null));

  const students: GfStudentRaw[] = studentRows.map((r, i) => {
    const cells: GfCell[] = (raw[i] ?? []).map((m, t) => {
      const pcts = [...m.pcts, ...m.bare.map((v) => Math.min(100, (v / (scales[t] ?? 100)) * 100))];
      const pct = mean(pcts);
      return pct !== null ? { status: "marked", pct, marks: pcts.length } : { status: m.absent ? "absent" : "missing", pct: null, marks: 0 };
    });
    const official = averages[i] ?? null;
    return { name: clean(r[nameCol]).replace(/\s+,/g, ","), classCode: classCol >= 0 ? normaliseClass(r[classCol] ?? "") : null, cells, officialAverage: official === null ? null : (official / avgScale) * 100, concernNotes: 0, positiveNotes: 0 };
  });

  // EduPage notes: one row per note, the student's name only on the first row of a run. Counted, never copied.
  let hasNotes = false;
  const notesAt = rows.findIndex((r, i) => i >= end && /^(заметки|примечания|notes)$/i.test(r.find(Boolean) ?? ""));
  if (notesAt >= 0) {
    const byName = new Map(students.map((s) => [s.name.toLowerCase(), s]));
    let current: GfStudentRaw | undefined;
    for (const r of rows.slice(notesAt + 2)) {
      const name = clean(r[1]).replace(/\s+,/g, ",").toLowerCase();
      if (name) current = byName.get(name);
      const type = r[4] ?? "", body2 = r[5] ?? "";
      if (!current || (!type && !body2)) continue;
      hasNotes = true;
      if (/active|praise|excellent|good|well done|positive|актив|похвал|отличн|хорош/i.test(type)) current.positiveNotes += 1;
      else current.concernNotes += 1;
    }
  }

  const heading = rows.slice(0, headerAt).filter((r) => filled(r) === 1).map((r) => r.find(Boolean) ?? "");
  const title = heading[0] ?? "";
  const subjectMatch = title.match(/по предмету\s+(.+?),\s*(.+)$/i);
  const meta = heading[1] ?? "";
  const dates = [...meta.matchAll(/\d{2}\.\d{2}\.\d{4}/g)].map((m) => isoDate(m[0]));
  const term = meta.match(/(?:четверть|триместр|семестр|term|quarter)\s+(\d+)\s*\/\s*(\d+)/i);
  return {
    source, title,
    groupName: subjectMatch?.[2] ?? title,
    subject: subjectMatch?.[1] ?? null,
    termLabel: term ? `Term ${term[1]} of ${term[2]}` : null,
    schoolYear: meta.match(/\d{4}\/\d{4}/)?.[0] ?? null,
    exportedAt: dates.length === 1 || dates.length >= 3 ? dates[0] ?? null : null,
    periodFrom: dates.length >= 3 ? dates[1] ?? null : dates.length === 2 ? dates[0] ?? null : null,
    periodTo: dates.length >= 3 ? dates[2] ?? null : dates.length === 2 ? dates[1] ?? null : null,
    tasks: taskCols.map((c, index) => ({ index, name: header[c] ?? `Task ${index + 1}` })),
    classOptions: [...new Set([...classesInGroupName(subjectMatch?.[2] ?? title), ...students.map((st) => st.classCode).filter((v): v is string => Boolean(v))])],
    students,
    hasOfficialAverage: avgCol >= 0 && students.some((s) => s.officialAverage !== null),
    hasNotes,
  };
}

// ---------------------------------------------------------------------------------------------------------------------

export interface GfStudentRow {
  name: string; average: number | null; band: CprBand | null; cells: GfCell[];
  marked: number; absent: number; missing: number; concernNotes: number; positiveNotes: number;
  start: number | null; end: number | null; change: number | null;
  classCode: string | null;
  /** One or two plain sentences drafted from the marks, and one next step. Nothing here is a judgement the marks do not show. */
  summary: string; nextStep: string;
}
export interface GfTaskRow { index: number; name: string; average: number | null; marked: number; absent: number; missing: number }
export interface GfSupportRow { student: GfStudentRow; concern: string; nextStep: string }
export interface GfOptions {
  schoolName: string; schoolLogoUrl?: string | null; teacherName?: string; groupName?: string; subject?: string | null;
  expectedLevel?: number | null; expectedLevelSet?: boolean; startTask?: number | null; endTask?: number | null; now?: number;
  /** The class of each student, by the student's name as it appears in the file. Overrides a class column. */
  classes?: Record<string, string>;
}
export interface GfModel {
  schoolName: string; schoolLogoUrl: string | null; teacherName: string; groupName: string; subject: string | null;
  termLabel: string | null; schoolYear: string | null; periodFrom: string | null; periodTo: string | null; exportedAt: string | null;
  generatedAt: string; sourceLabel: string; expectedLevel: number; expectedLevelSet: boolean; officialAverage: boolean;
  rosterSize: number; graded: number; noGrades: number;
  classAverage: number | null; lowest: number | null; highest: number | null;
  atOrAbove: number; belowExpected: number; bands: Record<CprBand, number>;
  marksRecorded: number; marksPossible: number; absences: number;
  tasks: GfTaskRow[]; weakestTask: GfTaskRow | null; strongestTask: GfTaskRow | null;
  students: GfStudentRow[]; support: GfSupportRow[]; top: GfStudentRow[];
  hasNotes: boolean; concernNotes: number; concernStudents: number; positiveNotes: number; positiveStudents: number;
  compare: null | { startName: string; endName: string; matched: number; averageStart: number; averageEnd: number; change: number; improving: number; dropped: number; improved: GfStudentRow[] };
  status: { tone: "good" | "working" | "watch" | "below"; label: string };
  summary: string; highlights: string[]; teacherNote: string; focus: string[];
}

/** A column that grades conduct rather than a topic: it can be low, but it is not something to reteach. */
export const isConductTask = (name: string) => /participation|behaviou?r|attendance|effort|conduct|attitude|участ|поведен|посещ/i.test(name);
const round = (v: number | null) => (v === null ? null : Math.round(v));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function analyseGradeFile(parsed: GfParsed, options: GfOptions): GfModel {
  const level = options.expectedLevel ?? DEFAULT_EXPECTED_LEVEL;
  const startTask = options.startTask ?? null, endTask = options.endTask ?? null;
  const comparing = startTask !== null && endTask !== null && startTask !== endTask;

  const students: GfStudentRow[] = parsed.students.map((s) => {
    const marks = s.cells.filter((c) => c.pct !== null).map((c) => c.pct as number);
    const average = round(s.officialAverage ?? mean(marks));
    const start = comparing ? round(s.cells[startTask as number]?.pct ?? null) : null;
    const end = comparing ? round(s.cells[endTask as number]?.pct ?? null) : null;
    return {
      name: s.name, average, band: average === null ? null : bandFor(average, level), cells: s.cells,
      marked: s.cells.filter((c) => c.status === "marked").length, absent: s.cells.filter((c) => c.status === "absent").length,
      missing: s.cells.filter((c) => c.status === "missing").length, concernNotes: s.concernNotes, positiveNotes: s.positiveNotes,
      start, end, change: start !== null && end !== null ? end - start : null,
      classCode: normaliseClass(options.classes?.[s.name] ?? "") ?? s.classCode, summary: "", nextStep: "",
    };
  });

  const tasks: GfTaskRow[] = parsed.tasks.map((t) => {
    const cells = students.map((s) => s.cells[t.index]).filter((c): c is GfCell => Boolean(c));
    return {
      index: t.index, name: t.name, average: round(mean(cells.filter((c) => c.pct !== null).map((c) => c.pct as number))),
      marked: cells.filter((c) => c.status === "marked").length, absent: cells.filter((c) => c.status === "absent").length,
      missing: cells.filter((c) => c.status === "missing").length,
    };
  });
  const scored = tasks.filter((t) => t.average !== null && !isConductTask(t.name) && t.marked >= Math.max(1, Math.ceil(students.length / 2)));
  const weakestTask = scored.length > 1 ? [...scored].sort((a, b) => (a.average as number) - (b.average as number))[0] ?? null : null;
  const strongestTask = scored.length > 1 ? [...scored].sort((a, b) => (b.average as number) - (a.average as number))[0] ?? null : null;

  const gradedRows = students.filter((s) => s.average !== null);
  const averages = gradedRows.map((s) => s.average as number);
  const classAverage = round(mean(averages));
  const bands = Object.fromEntries(BAND_ORDER.map((b) => [b, gradedRows.filter((s) => s.band === b).length])) as Record<CprBand, number>;
  const atOrAbove = bands.at + bands.above, belowExpected = bands.below + bands.working;
  const noGrades = students.length - gradedRows.length;

  const taskCount = tasks.length;
  const support: GfSupportRow[] = [];
  for (const s of students) {
    const reasons: string[] = [];
    if (s.average === null) reasons.push("No grades recorded this term");
    else if (s.band === "below") reasons.push(`Well below the expected level (${s.average}%)`);
    else if (s.band === "working") reasons.push(`Below the expected level (${s.average}%)`);
    const gaps = s.missing + s.absent;
    if (s.average !== null && taskCount >= 3 && gaps / taskCount >= 0.4) reasons.push(`${gaps} of ${taskCount} tasks not marked${s.absent ? ` (${s.absent} absent)` : ""}`);
    if (!reasons.length) continue;
    if (s.concernNotes >= 2) reasons.push(`${s.concernNotes} behaviour or performance notes on record`);
    const low = s.cells.map((c, i) => ({ c, i, name: parsed.tasks[i]?.name ?? "" })).filter((x) => x.c.pct !== null && (x.c.pct as number) < level).sort((a, b) => (a.c.pct as number) - (b.c.pct as number));
    const weakCell = low.find((x) => !isConductTask(x.name));
    const nextStep = s.average === null ? "Confirm attendance and enrolment, then set a first graded task"
      : s.band === null || s.band === "at" || s.band === "above" ? "Catch-up on the tasks that were missed"
      : weakCell ? `Small-group reteach: ${weakCell.name}`
      : low.length ? "Agree a participation target and review it in two weeks" : "Targeted practice and a recheck in two weeks";
    support.push({ student: s, concern: reasons.join(" · "), nextStep });
  }
  support.sort((a, b) => (a.student.average ?? -1) - (b.student.average ?? -1));

  // A short summary and one next step for every student, drafted from the marks alone.
  const supportStep = new Map(support.map((r) => [r.student, r.nextStep]));
  const levelPhrase: Record<CprBand, string> = { above: "above the expected level", at: "at the expected level", working: "below the expected level", below: "well below the expected level" };
  for (const s of students) {
    if (s.average === null || s.band === null) { s.summary = "No grades are recorded this term."; s.nextStep = supportStep.get(s) ?? ""; continue; }
    const marked = s.cells.map((c, i) => ({ pct: c.pct === null ? null : Math.round(c.pct), name: parsed.tasks[i]?.name ?? "" })).filter((x): x is { pct: number; name: string } => x.pct !== null);
    const topics = marked.filter((x) => !isConductTask(x.name));
    const best = [...topics].sort((a, b) => b.pct - a.pct)[0], worst = [...topics].sort((a, b) => a.pct - b.pct)[0];
    const conduct = marked.find((x) => isConductTask(x.name) && x.pct < level);
    const parts = [`Average ${s.average}%, ${levelPhrase[s.band]}.`];
    if (best && worst && topics.length >= 2) parts.push(best.pct === worst.pct ? `${best.pct}% on every marked task.` : `Strongest: ${best.name} (${best.pct}%). Weakest: ${worst.name} (${worst.pct}%).`);
    else if (best) parts.push(`One task marked: ${best.name} (${best.pct}%).`);
    if (conduct) parts.push(`${conduct.name} mark: ${conduct.pct}%.`);
    if (s.absent) parts.push(`Absent for ${plural(s.absent, "task", "tasks")}.`);
    if (s.missing) parts.push(`${plural(s.missing, "task", "tasks")} not marked.`);
    if (s.change !== null) parts.push(`Start to end: ${s.change > 0 ? "+" : ""}${s.change} points.`);
    s.summary = parts.join(" ");
    s.nextStep = supportStep.get(s) ?? (worst && worst.pct < level + 10 ? `Revise ${worst.name}`
      : s.absent + s.missing > 0 ? "Catch-up on the tasks that were missed"
      : s.band === "above" && s.average >= 90 ? "Offer extension tasks" : "Keep up the current work");
  }

  let compare: GfModel["compare"] = null;
  if (comparing) {
    const both = students.filter((s) => s.change !== null);
    if (both.length) {
      const a = round(mean(both.map((s) => s.start as number))) as number, b = round(mean(both.map((s) => s.end as number))) as number;
      compare = {
        startName: parsed.tasks[startTask as number]?.name ?? "Start", endName: parsed.tasks[endTask as number]?.name ?? "End",
        matched: both.length, averageStart: a, averageEnd: b, change: b - a,
        improving: both.filter((s) => (s.change as number) >= 3).length, dropped: both.filter((s) => (s.change as number) <= -3).length,
        improved: both.filter((s) => (s.change as number) >= 3).sort((x, y) => (y.change as number) - (x.change as number)).slice(0, 4),
      };
    }
  }

  const share = gradedRows.length ? atOrAbove / gradedRows.length : 0;
  const status: GfModel["status"] = !gradedRows.length ? { tone: "watch", label: "No grades yet" }
    : share >= 0.8 ? { tone: "good", label: "On track" }
    : share >= 0.6 ? { tone: "working", label: "Mostly on track" }
    : { tone: "below", label: "Below expected" };

  const marksPossible = students.length * taskCount;
  const marksRecorded = students.reduce((n, s) => n + s.marked, 0);
  const absences = students.reduce((n, s) => n + s.absent, 0);
  const groupName = options.groupName?.trim() || parsed.groupName || "Class";
  const term = parsed.termLabel ?? "this term";
  const top = [...gradedRows].sort((a, b) => (b.average as number) - (a.average as number) || a.name.localeCompare(b.name)).slice(0, 4);
  const full = gradedRows.filter((s) => s.average === 100).length;

  const summary = !gradedRows.length ? "The grade file holds no marks yet, so there is nothing to report."
    : `${atOrAbove} of ${plural(gradedRows.length, "graded student", "graded students")} ${atOrAbove === 1 ? "is" : "are"} at or above the school's ${level}% expected level; the class average is ${classAverage}%.`
      + (weakestTask ? ` The hardest task was ${weakestTask.name} (${weakestTask.average}%).` : "")
      + (support.length ? ` ${plural(support.length, "student needs", "students need")} support.` : "")
      + (compare ? ` From ${compare.startName} to ${compare.endName} the ${compare.matched} students marked in both ${compare.change === 0 ? "did not change" : `moved ${compare.change > 0 ? "+" : ""}${compare.change} points`}.` : "");
  const highlights = [
    full ? `${plural(full, "student has", "students have")} a 100% average.` : top[0] ? `Highest average: ${top[0].average}%.` : "",
    strongestTask && strongestTask !== weakestTask ? `Strongest task: ${strongestTask.name} (${strongestTask.average}%).` : "",
    marksPossible ? `${Math.round((marksRecorded / marksPossible) * 100)}% of the marks for the term are recorded.` : "",
  ].filter(Boolean);
  const teacherNote = !gradedRows.length ? "" : [
    `This snapshot covers ${plural(taskCount, "graded task", "graded tasks")} from the grade book for ${term}.`,
    `The class average is ${classAverage}% and ${atOrAbove} of ${gradedRows.length} graded students are at or above the expected level.`,
    weakestTask ? `${weakestTask.name} was the hardest task (${weakestTask.average}%), so it will be revisited.` : "",
    support.length ? `${plural(support.length, "student is", "students are")} listed for support with a next step for each.` : "No student is flagged for support.",
  ].filter(Boolean).join(" ");
  const focus = [
    weakestTask ? `Reteach ${weakestTask.name} (class average ${weakestTask.average}%)` : "",
    absences + students.reduce((n, s) => n + s.missing, 0) > 0 ? "Catch-up tasks for students with absent or missing marks" : "",
    support.some((r) => r.student.band === "below" || r.student.band === "working") ? "Small-group support for students below the expected level" : "",
    compare ? "" : "One mixed test at the start and end of next term, so progress can be measured",
  ].filter(Boolean).slice(0, 4);

  return {
    schoolName: options.schoolName, schoolLogoUrl: options.schoolLogoUrl ?? null, teacherName: options.teacherName?.trim() ?? "",
    groupName, subject: options.subject === undefined ? parsed.subject : options.subject,
    termLabel: parsed.termLabel, schoolYear: parsed.schoolYear, periodFrom: parsed.periodFrom, periodTo: parsed.periodTo, exportedAt: parsed.exportedAt,
    generatedAt: new Date(options.now ?? Date.now()).toISOString(), sourceLabel: parsed.source === "edupage" ? "EduPage grade book" : "the teacher's grade file",
    expectedLevel: level, expectedLevelSet: options.expectedLevelSet ?? false, officialAverage: parsed.hasOfficialAverage,
    rosterSize: students.length, graded: gradedRows.length, noGrades,
    classAverage, lowest: averages.length ? Math.min(...averages) : null, highest: averages.length ? Math.max(...averages) : null,
    atOrAbove, belowExpected, bands, marksRecorded, marksPossible, absences,
    tasks, weakestTask, strongestTask, students, support, top,
    hasNotes: parsed.hasNotes,
    concernNotes: students.reduce((n, s) => n + s.concernNotes, 0), concernStudents: students.filter((s) => s.concernNotes).length,
    positiveNotes: students.reduce((n, s) => n + s.positiveNotes, 0), positiveStudents: students.filter((s) => s.positiveNotes).length,
    compare, status, summary, highlights, teacherNote, focus,
  };
}
