// Diagnostic Bible 2.8.1 section 9.4A: the IELTS current level report for a school's administration.
// Each band on it is the Teacher's expected band: one exact band per skill that the named teacher sets and saves.
// The platform only offers a starting value from evidence it already governs (official results, the central value of a
// mock's indicative range, the teacher's own confirmed Writing and Speaking bands) and shows that evidence beside the
// box. With more than one such result for a skill, the starting value is their average to the nearest half band.
// A starting value is never an estimate until the teacher saves it, and nothing unsaved is ever printed.
import type { ClassReport, MockSkill, ReportStudent } from "../../services/ieltsClassReportService";

export const LEVEL_SKILLS: MockSkill[] = ["listening", "reading", "writing", "speaking"];
export const SKILL_LABEL: Record<MockSkill, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking" };
/** Bands a teacher can choose: 1.0 to 9.0 in half bands. */
export const BAND_CHOICES: number[] = Array.from({ length: 17 }, (_, i) => 1 + i * 0.5);

export type SkillBands = Record<MockSkill, number | null>;
export interface ExpectedBands extends SkillBands { student_id: string; overall: number | null; note: string | null; set_at: string; set_by: string | null }

export interface SkillEvidence {
  /** A starting value for the teacher's box, or null when the evidence gives none. */
  suggestion: number | null;
  /** Short lines the teacher reads beside the box, newest first (at most two). */
  lines: string[];
  /** True when the student has any result for this skill. */
  tested: boolean;
  /** How many results the starting value averages (0 when there is none). */
  averaged: number;
  /** Eligible results with no band value of their own, such as "Below 5.0": shown, but they cannot be averaged. */
  unvalued: number;
}

/** The mean of some bands to the nearest half band; .25 and .75 round up (Diagnostic Bible 2.6). */
export function averageBand(values: number[]): number | null {
  if (!values.length) return null;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.floor(mean * 2 + 0.5) / 2;
}

export const emptyBands = (): SkillBands => ({ listening: null, reading: null, writing: null, speaking: null });
export const formatBand = (band: number | null | undefined) => (band === null || band === undefined ? "—" : band.toFixed(1));

/** IELTS overall (Diagnostic Bible 2.6): the mean of four bands to the nearest half band; .25 and .75 round up. */
export function overallBand(bands: SkillBands): number | null {
  const values = LEVEL_SKILLS.map((skill) => bands[skill]);
  if (values.some((value) => value === null || value === undefined)) return null;
  const mean = (values as number[]).reduce((sum, value) => sum + value, 0) / 4;
  return Math.floor(mean * 2 + 0.5) / 2;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const isHalfBand = (value: unknown): value is number => typeof value === "number" && value >= 1 && value <= 9 && Number.isInteger(value * 2);

interface Dated { at: string; line: string; suggestion: number | null; unvalued?: boolean }

/** What the platform already holds for each skill of one student, and the starting value it offers. */
export function skillEvidence(student: ReportStudent): Record<MockSkill, SkillEvidence> {
  const found: Record<MockSkill, Dated[]> = { listening: [], reading: [], writing: [], speaking: [] };

  for (const official of student.markbook?.official ?? []) {
    for (const skill of LEVEL_SKILLS) {
      const value = Number(official[skill]);
      found[skill].push({ at: official.test_date, line: `Real IELTS · ${shortDate(official.test_date)} · ${formatBand(value)}`, suggestion: isHalfBand(value) ? value : null });
    }
  }

  for (const mock of student.markbook?.mocks ?? []) {
    for (const skill of LEVEL_SKILLS) {
      const section = mock.sections[skill];
      if (!section || section.state !== "result") continue;
      const marks = typeof section.raw === "number" && (skill === "listening" || skill === "reading") ? `${section.raw}/40` : "";
      const range = section.indicative?.label ?? "";
      const practice = mock.practice || section.practice_reason === "rewrite";
      const detail = [marks, range && !practice ? range : "", practice ? "practice" : ""].filter(Boolean).join(" · ");
      const central = section.indicative?.central;
      found[skill].push({
        at: mock.sat_on,
        line: `${mock.title} · ${shortDate(mock.sat_on)}${detail ? ` · ${detail}` : ""}`,
        // A repeated or rewritten mock is practice (sections 9.5, 12B): shown, never used as a starting value.
        suggestion: !practice && isHalfBand(central) ? central : null,
        unvalued: !practice && !isHalfBand(central),
      });
    }
  }

  for (const item of student.items) {
    if (!item.band || !item.done_at) continue;
    const value = Number(item.band.value);
    if (item.kind === "reviewed_writing") {
      found.writing.push({ at: item.done_at, line: `${item.band.label} · ${shortDate(item.done_at)} · ${formatBand(value)}`, suggestion: isHalfBand(value) ? value : null });
    } else if (item.kind === "speaking_interview") {
      found.speaking.push({ at: item.done_at, line: `${item.band.label} · ${shortDate(item.done_at)} · ${formatBand(value)}`, suggestion: isHalfBand(value) ? value : null });
    } else if (item.kind === "speaking_mock") {
      // The recorded-examiner mock is practice (section 10.12): shown, never a starting value.
      found.speaking.push({ at: item.done_at, line: `Speaking practice mock · ${shortDate(item.done_at)} · ${formatBand(value)} · practice`, suggestion: null });
    }
  }

  const result = {} as Record<MockSkill, SkillEvidence>;
  for (const skill of LEVEL_SKILLS) {
    const ordered = found[skill].sort((a, b) => b.at.localeCompare(a.at));
    const values = ordered.map((entry) => entry.suggestion).filter((value): value is number => value !== null);
    result[skill] = {
      suggestion: averageBand(values),
      lines: ordered.slice(0, 2).map((entry) => entry.line),
      tested: ordered.length > 0,
      averaged: values.length,
      unvalued: ordered.filter((entry) => entry.unvalued).length,
    };
  }
  return result;
}

export interface LevelRow {
  id: string;
  name: string;
  className: string | null;
  bands: SkillBands;
  overall: number | null;
  /** Skills whose band rests on the teacher's judgement alone (no result on the platform). */
  judgementOnly: MockSkill[];
  note: string | null;
}
export interface LevelSummary {
  students: number;
  withOverall: number;
  averageOverall: number | null;
  /** Overall bands and how many students have each, highest first. */
  distribution: { band: number; count: number }[];
  skillAverages: Record<MockSkill, number | null>;
  judgementOnlyBands: number;
}
export interface LevelReportModel {
  title: string;
  rows: LevelRow[];
  summary: LevelSummary;
  setBy: string[];
  lastSetAt: string | null;
  /** Students with no saved estimate at all: listed on the report as "Not yet estimated". */
  missing: number;
}

/** The printed report: only what the teacher has saved. Students with nothing saved appear with blanks. */
export function buildLevelReport(report: ClassReport, saved: ExpectedBands[], title: string): LevelReportModel {
  const byStudent = new Map(saved.map((entry) => [entry.student_id, entry]));
  const rows: LevelRow[] = report.students.map((student) => {
    const entry = byStudent.get(student.id);
    const bands: SkillBands = entry
      ? { listening: entry.listening, reading: entry.reading, writing: entry.writing, speaking: entry.speaking }
      : emptyBands();
    const evidence = skillEvidence(student);
    return {
      id: student.id, name: student.name, className: student.class_name, bands, overall: overallBand(bands),
      judgementOnly: LEVEL_SKILLS.filter((skill) => bands[skill] !== null && !evidence[skill].tested),
      note: entry?.note ?? null,
    };
  });
  const overalls = rows.map((row) => row.overall).filter((value): value is number => value !== null);
  const counts = new Map<number, number>();
  for (const value of overalls) counts.set(value, (counts.get(value) ?? 0) + 1);
  const mean = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null);
  const skillAverages = {} as Record<MockSkill, number | null>;
  for (const skill of LEVEL_SKILLS) skillAverages[skill] = mean(rows.map((row) => row.bands[skill]).filter((v): v is number => v !== null));
  const mine = report.students.map((student) => byStudent.get(student.id)).filter((entry): entry is ExpectedBands => !!entry);
  return {
    title, rows,
    summary: {
      students: rows.length, withOverall: overalls.length, averageOverall: mean(overalls),
      distribution: [...counts.entries()].sort((a, b) => b[0] - a[0]).map(([band, count]) => ({ band, count })),
      skillAverages, judgementOnlyBands: rows.reduce((sum, row) => sum + row.judgementOnly.length, 0),
    },
    setBy: [...new Set(mine.map((entry) => entry.set_by).filter((name): name is string => !!name))],
    lastSetAt: mine.map((entry) => entry.set_at).sort().pop() ?? null,
    missing: rows.filter((row) => LEVEL_SKILLS.every((skill) => row.bands[skill] === null)).length,
  };
}

/** The words every copy of the report carries (Diagnostic Bible 9.4A). */
export const LEVEL_REPORT_NOTE =
  "Teacher's expected band: the teacher's own professional estimate of each student's current level, from the student's tests, marked work and lessons so far. It is not a test score, not a calibrated prediction and not an official IELTS result. Overall is the IELTS average of the teacher's four skill bands. * marks a band set from the teacher's judgement alone, because the student has no result for that skill yet.";
