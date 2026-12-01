// Printing for the Class Progress Report built from a grade file. Same family as the live class report
// (classProgressReportPrint.ts): Brains Heist smart printing, fixed A4 pages, the school's logo on every page, a preview
// of the exact sheets and the printer reminder. The page says where the marks came from.
import { planBookletPrint, type BookletPrintPlan, type BookletPrintSettings } from "./paperScan/printBooklets";
import { createSchoolDocumentId, escapeSchoolDocumentHtml as esc, registerSchoolDocumentRecord } from "./schoolDocument";
import { reportBrand } from "./ieltsClassReportPrint";
import { PRODUCT_NAME } from "./schoolBranding";
import { BAND_LABELS, BAND_ORDER, bandFor, longDate } from "./classProgressReport";
import { CLASS_PROGRESS_PRINT_CSS, classProgressPrinterReminder, writeSmartPrintWindow } from "./classProgressReportPrint";
import type { GfModel, GfStudentRow, GfSupportRow } from "./gradeFileReport";

export interface GradeFilePrintOptions { settings: BookletPrintSettings; teacherNote: string; focus: string[]; documentId?: string; schoolId?: string | null; /** Add the student-by-student pages. Default true. */ studentSummaries?: boolean }
export interface GradeFilePrintDocument { html: string; plan: BookletPrintPlan; documentId: string; status: string; reminder: string; title: string; pages: number }

export const GF_SUPPORT_ROWS_PAGE_2 = 8;
export const GF_SUPPORT_ROWS_NEXT_PAGE = 16;
export const GF_STUDENT_ROWS_PER_PAGE = 22;
/** Height in mm the student cards may fill on their first page (it carries the task key) and on later pages. */
export const GF_CARDS_FIRST_PAGE_MM = 212;
export const GF_CARDS_NEXT_PAGE_MM = 226;

/** A cautious estimate of one summary card's printed height in mm, from the length of its text. */
export function studentCardHeight(student: Pick<GfStudentRow, "summary" | "nextStep">, taskCount: number): number {
  const lines = (text: string, lead = 0) => (text ? Math.ceil((text.length + lead) / 62) : 0);
  return 4.4 + 8 + (Math.min(taskCount, 8) > 6 ? 7.4 : 3.8) + 2.4 + 3.7 * (lines(student.summary) + lines(student.nextStep, 11)) + (student.nextStep ? 0.8 : 0);
}

/** Cards are laid out two to a row; a page takes rows until its height is used. */
export function paginateStudentCards(students: GfStudentRow[], taskCount: number): GfStudentRow[][] {
  const pages: GfStudentRow[][] = [];
  let current: GfStudentRow[] = [], used = 0;
  for (let i = 0; i < students.length; i += 2) {
    const pair = students.slice(i, i + 2);
    const row = Math.max(...pair.map((s) => studentCardHeight(s, taskCount))) + 2.4;
    const budget = pages.length === 0 ? GF_CARDS_FIRST_PAGE_MM : GF_CARDS_NEXT_PAGE_MM;
    if (current.length && used + row > budget) { pages.push(current); current = []; used = 0; }
    current.push(...pair); used += row;
  }
  if (current.length) pages.push(current);
  return pages;
}
/** Task bars on page 1. */
export const GF_TASK_BARS = 6;
/** Task columns that fit beside a readable name column in the every-student table. */
export const taskColumnLimit = (model: Pick<GfModel, "hasNotes" | "compare">) => (model.compare ? (model.hasNotes ? 5 : 7) : model.hasNotes ? 7 : 9);

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);

function header(model: GfModel, brand: string, documentId: string, page: number, total: number) {
  return `<header class="cp-head"><div class="cp-brand">${brand}<div><strong>${esc(model.schoolName)}</strong><small>Class Progress Report · ${model.compare ? "Start to end" : "Term snapshot"}</small></div></div>
  <div class="cp-id"><small>Generated ${esc(longDate(model.generatedAt))} · page ${page} of ${total}</small><strong>${esc(documentId)}</strong></div></header>`;
}
const footer = (model: GfModel, text: string) => `<footer class="cp-foot"><span>${esc(text)}</span><span>${esc(model.schoolName)} · Confidential: for school staff</span></footer>`;

/** Every graded student as one dot on a 0–100 line, so the spread of the class is visible at a glance. */
function spread(model: GfModel) {
  const stacks = new Map<number, number>();
  const dots = model.students.filter((s) => s.average !== null).map((s) => {
    const x = Math.round((s.average as number) / 2) * 2;
    const level = stacks.get(x) ?? 0;
    stacks.set(x, level + 1);
    return level < 7 ? `<i class="b-${bandFor(s.average as number, model.expectedLevel)}" style="left:${x}%;bottom:${(level * 3.1).toFixed(1)}mm"></i>` : "";
  }).join("");
  const tallest = Math.min(7, Math.max(1, ...stacks.values()));
  return `<div class="gf-spread" style="height:${(tallest * 3.1 + 1).toFixed(1)}mm">${dots}<b style="left:${model.expectedLevel}%"></b></div>
  <div class="gf-axis"><span style="left:0">0%</span><span style="left:25%">25</span><span style="left:50%">50</span><span style="left:75%">75</span><span style="left:100%">100%</span></div>`;
}

function pageOne(model: GfModel, brand: string, documentId: string, total: number) {
  const period = [model.termLabel, model.periodFrom && model.periodTo ? `${longDate(model.periodFrom)} – ${longDate(model.periodTo)}` : null, model.schoolYear].filter(Boolean).join(" · ") || longDate(model.generatedAt);
  const who = [model.teacherName ? `Teacher: ${model.teacherName}` : "", `${model.rosterSize} students`, model.subject ?? ""].filter(Boolean).join(" · ");
  const recorded = model.marksPossible ? Math.round((model.marksRecorded / model.marksPossible) * 100) : null;
  const c = model.compare;
  const third = c
    ? `<div class="cp-kpi"><span>Start to end</span><b>${c.change >= 0 ? "+" : ""}${c.change}</b><em>pts · ${c.averageStart}% → ${c.averageEnd}%</em><i class="${c.change >= 0 ? "pos" : "neg"}">${c.improving} of ${c.matched} improving</i></div>`
    : `<div class="cp-kpi"><span>Marks recorded</span><b>${esc(pct(recorded))}</b><em>${model.marksRecorded} / ${model.marksPossible}</em><i class="${model.absences ? "warn" : "mut"}">${model.absences ? `${model.absences} absent` : "No absences"}</i></div>`;
  const kpis = `<div class="cp-kpis">
    <div class="cp-kpi"><span>Class average</span><b>${esc(pct(model.classAverage))}</b><em>${model.graded} graded</em><i class="mut">${model.lowest !== null ? `Range ${model.lowest}%–${model.highest}%` : "—"}</i></div>
    <div class="cp-kpi"><span>At or above expected</span><b>${model.atOrAbove}</b><em>of ${model.graded}</em><i class="${model.belowExpected ? "warn" : "pos"}">${model.belowExpected ? `${model.belowExpected} below ${model.expectedLevel}%` : "None below"}</i></div>
    ${third}
    <div class="cp-kpi cp-kpi--warn"><span>Need support</span><b>${model.support.length}</b><em>students</em><i class="warn">${model.support.length ? "Next steps · p. 2" : "None flagged"}</i></div>
  </div>`;

  const shown = model.tasks.length > GF_TASK_BARS ? [...model.tasks].sort((a, b) => (a.average ?? 101) - (b.average ?? 101)).slice(0, GF_TASK_BARS).sort((a, b) => a.index - b.index) : model.tasks;
  const bars = shown.map((t) => {
    const flag = t === model.weakestTask ? `<em class="gf-flag gf-flag--low">Hardest</em>` : t === model.strongestTask ? `<em class="gf-flag">Strongest</em>` : "";
    const detail = [`${t.marked} marked`, t.absent ? `${t.absent} absent` : "", t.missing ? `${t.missing} not marked` : ""].filter(Boolean).join(" · ");
    return `<div class="cp-skill gf-task"><div><strong>${esc(t.name)}</strong><small>${esc(detail)}</small></div>
      <div class="cp-bars"><div class="cp-track cp-track--now"><div class="cp-bar ${t.average !== null && t.average < model.expectedLevel ? "gf-bar--low" : "cp-bar--now"}" style="width:${t.average ?? 0}%"></div></div><div class="cp-level" style="left:${model.expectedLevel}%"></div></div>
      <div class="cp-skill-n"><strong>${esc(pct(t.average))}</strong>${flag}</div></div>`;
  }).join("");
  const bandBar = model.graded ? `<div class="cp-band gf-band">${BAND_ORDER.map((b) => model.bands[b] ? `<div class="b-${b}" style="width:${(model.bands[b] / model.graded) * 100}%">${model.bands[b]}</div>` : "").join("")}</div>` : "";

  return `<section class="print-page cp-page">${header(model, brand, documentId, 1, total)}
  <div class="cp-title"><div><p>${esc(period)}</p><h1>${esc(model.groupName)}</h1><span>${esc(who)}</span></div>
  <div class="cp-status cp-status--${model.status.tone}"><i></i>${esc(model.status.label)}</div></div>
  ${kpis}
  <div class="cp-callout"><strong>In short:</strong> ${esc(model.summary)}</div>
  <section><h2>Results by task</h2>
    <div class="cp-legend"><span><i class="now"></i>Class average</span><span><i class="gf-low"></i>Below expected</span><span><i class="level"></i>Expected level ${model.expectedLevel}%</span>${model.tasks.length > GF_TASK_BARS ? `<span>Showing the ${GF_TASK_BARS} lowest of ${model.tasks.length} tasks</span>` : ""}</div>
    ${bars}</section>
  <section><h2>Where the class stands</h2><p class="cp-sub">Each dot is one student's average${model.noGrades ? ` · ${model.noGrades} with no grades not shown` : ""}</p>
    ${spread(model)}${bandBar}
    <div class="cp-band-key gf-key">${BAND_ORDER.map((b) => `<span><i class="b-${b}"></i>${esc(BAND_LABELS[b])}</span>`).join("")}</div></section>
  ${cards(model)}
  ${footer(model, `Marks come from ${model.sourceLabel}${model.exportedAt ? `, exported ${longDate(model.exportedAt)}` : ""}; they were not set or marked in Brains Heist. Expected level ${model.expectedLevel}% ${model.expectedLevelSet ? "set by the school" : "(school default)"}.`)}</section>`;
}

function cards(model: GfModel) {
  const c = model.compare;
  const list = c
    ? (c.improved.length ? c.improved.map((s) => `<div class="cp-li"><span>${esc(s.name)}</span><strong class="pos">+${s.change} pts</strong></div>`).join("") : `<p class="cp-empty">No improvement to show yet.</p>`)
    : (model.top.length ? model.top.map((s) => `<div class="cp-li"><span>${esc(s.name)}</span><strong>${s.average}%</strong></div>`).join("") : `<p class="cp-empty">No grades yet.</p>`);
  const notes = model.hasNotes
    ? `<div>${model.concernNotes} behaviour or performance ${model.concernNotes === 1 ? "note" : "notes"} for ${model.concernStudents} ${model.concernStudents === 1 ? "student" : "students"}; ${model.positiveNotes} positive for ${model.positiveStudents}. The wording stays in the grade book.</div>`
    : "";
  const highlights = [...model.highlights.map((h) => `<div>${esc(h)}</div>`), notes].join("") || `<p class="cp-empty">No highlights yet.</p>`;
  return `<div class="cp-two"><div class="cp-card"><strong>${c ? "Most improved" : "Highest averages"}</strong>${list}</div><div class="cp-card"><strong>Highlights</strong><div class="cp-hl">${highlights}</div></div></div>`;
}

function supportTable(rows: GfSupportRow[]) {
  if (!rows.length) return `<p class="cp-empty">No student is flagged for support.</p>`;
  return `<table class="cp-table gf-support"><thead><tr><th>Student</th><th>Concern</th><th>Suggested next step</th><th>Average</th></tr></thead><tbody>${rows.map((r) =>
    `<tr><td><strong>${esc(r.student.name)}</strong>${r.student.classCode ? ` <span class="gf-cls">· ${esc(r.student.classCode)}</span>` : ""}</td><td>${esc(r.concern)}</td><td>${esc(r.nextStep)}</td><td class="${r.student.band === "below" || r.student.average === null ? "st-needs_plan" : ""}"><strong>${esc(pct(r.student.average))}</strong></td></tr>`).join("")}</tbody></table>`;
}

function pageTwo(model: GfModel, brand: string, documentId: string, total: number, rows: GfSupportRow[], more: number, options: GradeFilePrintOptions) {
  const c = model.compare;
  const focus = options.focus.map((f) => f.trim()).filter(Boolean);
  const note = options.teacherNote.trim();
  return `<section class="print-page cp-page">${header(model, brand, documentId, 2, total)}
  <section><h2>Students who need support</h2>${supportTable(rows)}<p class="cp-sub">${more ? `Continued on the next page (${more} more). ` : ""}Listed for a low average, no grades, or many tasks not marked.</p></section>
  ${note ? `<div class="cp-note"><div><strong>Teacher's note</strong><small>Written by the teacher</small></div><p>${esc(note)}</p></div>` : ""}
  ${focus.length ? `<section><h2>Focus for next term</h2><ol class="cp-focus">${focus.map((f) => `<li>${esc(f)}</li>`).join("")}</ol></section>` : ""}
  <div class="cp-sign"><div>Teacher · ${esc(model.teacherName)}</div><div>Reviewed by · Head of Department</div></div>
  ${footer(model, c ? `Start to end compares ${c.startName} with ${c.endName} for the ${c.matched} students marked in both.` : "A term snapshot: the grade book has no start and end test, so this report makes no claim about improvement.")}</section>`;
}

function continuationPage(model: GfModel, brand: string, documentId: string, page: number, total: number, rows: GfSupportRow[]) {
  return `<section class="print-page cp-page">${header(model, brand, documentId, page, total)}
  <section><h2>Students who need support · continued</h2>${supportTable(rows)}</section>
  ${footer(model, "Listed for a low average, no grades, or many tasks not marked.")}</section>`;
}

function studentsPage(model: GfModel, brand: string, documentId: string, page: number, total: number, rows: GfStudentRow[], first: boolean) {
  const showTasks = model.tasks.length <= taskColumnLimit(model);
  const support = new Set(model.support.map((r) => r.student.name));
  const cell = (s: GfStudentRow, i: number) => {
    const c = s.cells[i];
    if (!c || c.status === "missing") return `<td class="num gf-c">—</td>`;
    if (c.status === "absent") return `<td class="num gf-c gf-abs">abs</td>`;
    const v = Math.round(c.pct as number);
    return `<td class="num gf-c gf-${bandFor(v, model.expectedLevel)}">${v}</td>`;
  };
  const body = rows.map((s) => {
    const notes = [s.concernNotes ? `${s.concernNotes} concern` : "", s.positiveNotes ? `${s.positiveNotes} positive` : ""].filter(Boolean).map((n) => `<span>${n}</span>`).join("");
    const sub = [s.classCode ?? "", s.average === null ? "No grades recorded · p. 2" : support.has(s.name) ? "Needs support · p. 2" : ""].filter(Boolean).join(" · ");
    const change = model.compare ? `<td class="num ${s.change === null ? "" : s.change >= 3 ? "pos" : s.change <= -3 ? "neg" : ""}">${s.change === null ? "—" : `${s.change > 0 ? "+" : ""}${s.change}`}</td>` : "";
    return `<tr><td><strong>${esc(s.name)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</td>${showTasks ? model.tasks.map((t) => cell(s, t.index)).join("") : `<td class="num">${s.marked} / ${model.tasks.length}</td>`}${change}<td class="num"><strong>${esc(pct(s.average))}</strong></td><td class="gf-lvl">${esc(s.band ? BAND_LABELS[s.band] : "—")}</td>${model.hasNotes ? `<td class="gf-n">${notes}</td>` : ""}</tr>`;
  }).join("");
  const key = showTasks ? `<p class="cp-sub gf-tkey">${model.tasks.map((t) => `<b>T${t.index + 1}</b> ${esc(t.name)}`).join(" &nbsp;·&nbsp; ")}</p>` : "";
  const heads = showTasks ? model.tasks.map((t) => `<th class="num gf-c">T${t.index + 1}</th>`).join("") : `<th class="num">Marked</th>`;
  return `<section class="print-page cp-page">${header(model, brand, documentId, page, total)}
  <section><h2>Every student${first ? "" : " · continued"}</h2>${first ? `<p class="cp-sub">Marks in percent for each task · level against the ${model.expectedLevel}% expected level</p>${key}` : ""}
  <table class="cp-table gf-all"><thead><tr><th>Student</th>${heads}${model.compare ? `<th class="num">Change</th>` : ""}<th class="num">Average</th><th class="gf-lv">Level</th>${model.hasNotes ? `<th class="gf-nh">Notes</th>` : ""}</tr></thead><tbody>${body}</tbody></table></section>
  ${footer(model, `${model.officialAverage ? "Average is the grade book's own figure. " : "Average is the mean of the student's marks. "}abs = absent · — = not marked.${model.hasNotes ? " Notes are counted from the grade book." : ""}`)}</section>`;
}

function cardsPage(model: GfModel, brand: string, documentId: string, page: number, total: number, rows: GfStudentRow[], first: boolean, offset: number) {
  const support = new Set(model.support.map((r) => r.student.name));
  const cardsHtml = rows.map((s, i) => {
    const tone = s.average === null ? "none" : support.has(s.name) ? "support" : "ok";
    const marks = model.tasks.slice(0, 8).map((t) => {
      const c = s.cells[t.index];
      const v = !c || c.status === "missing" ? "—" : c.status === "absent" ? "abs" : `${Math.round(c.pct as number)}`;
      return `<span><b>T${t.index + 1}</b> ${v}</span>`;
    }).join("");
    return `<article class="gf-card gf-card--${tone}"><header><strong>${offset + i + 1}. ${esc(s.name)}</strong><span>${[s.classCode ? esc(s.classCode) : "", s.band ? esc(BAND_LABELS[s.band]) : "No grades"].filter(Boolean).join(" · ")}</span><b>${esc(pct(s.average))}</b></header>
      <div class="gf-card-marks">${marks}</div><p>${esc(s.summary)}</p>${s.nextStep ? `<p class="gf-card-next"><b>Next step:</b> ${esc(s.nextStep)}</p>` : ""}</article>`;
  }).join("");
  return `<section class="print-page cp-page">${header(model, brand, documentId, page, total)}
  <section><h2>Student by student${first ? "" : " · continued"}</h2>${first ? `<p class="cp-sub gf-tkey">Marks in percent · ${model.tasks.slice(0, 8).map((t) => `<b>T${t.index + 1}</b> ${esc(t.name)}`).join(" &nbsp;·&nbsp; ")}</p>` : ""}
  <div class="gf-cards">${cardsHtml}</div></section>
  ${footer(model, "Summaries are drafted by Brains Heist from the marks in the grade book: average, strongest and weakest task, absences. They are not the teacher's written comments.")}</section>`;
}

const css = `${CLASS_PROGRESS_PRINT_CSS}
  .gf-cls { color:#5d6b82; font-size:8pt; font-weight:400; white-space:nowrap; }
  .gf-cards { display:grid; grid-template-columns:1fr 1fr; gap:2.4mm 4mm; margin-top:2mm; }
  .gf-card { border:1px solid #dce3ed; border-left:1.4mm solid #0b2f70; border-radius:1.6mm; padding:2mm 2.6mm 2.2mm; break-inside:avoid; min-width:0; }
  .gf-card--support { border-left-color:#f0b440; background:#fffaf0; } .gf-card--none { border-left-color:#b9c4d4; background:#f7f9fc; }
  .gf-card header { display:grid; grid-template-columns:1fr auto; column-gap:2mm; align-items:baseline; }
  .gf-card header strong { font-size:9.5pt; color:#13213c; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .gf-card header b { grid-row:1 / span 2; grid-column:2; align-self:center; font-size:13pt; color:#0b2f70; }
  .gf-card header span { font-size:7.5pt; color:#5d6b82; }
  .gf-card-marks { display:flex; flex-wrap:wrap; gap:.6mm 2.4mm; margin:1.2mm 0; font-size:7.5pt; color:#13213c; font-variant-numeric:tabular-nums; } .gf-card-marks b { color:#5d6b82; font-weight:700; }
  .gf-card p { margin:0; font-size:8pt; line-height:1.35; color:#27344d; } .gf-card p.gf-card-next { margin-top:.8mm; color:#13213c; }
  .gf-task { grid-template-columns:72mm 1fr 26mm; margin-bottom:1.8mm; } .gf-task > div:first-child { min-width:0; } .gf-task > div:first-child strong { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .gf-bar--low { background:#f0b440; } .cp-legend i.gf-low { background:#f0b440; }
  .gf-task .cp-skill-n strong { font-size:11pt; }
  .gf-flag { display:block; font-style:normal; font-size:7.5pt; font-weight:800; color:#087f5b; } .gf-flag--low { color:#b42318; }
  .gf-spread { position:relative; margin:1mm 2mm 0; border-bottom:1px solid #b9c4d4; }
  .gf-spread i { position:absolute; width:2.6mm; height:2.6mm; margin-left:-1.3mm; border-radius:50%; margin-bottom:.6mm; }
  .gf-spread b { position:absolute; top:-1mm; bottom:-1mm; width:.6mm; margin-left:-.3mm; background:#b42318; }
  .gf-axis { position:relative; height:4.4mm; margin:0 2mm 1.6mm; font-size:7pt; color:#5d6b82; }
  .gf-axis span { position:absolute; top:.8mm; transform:translateX(-50%); } .gf-axis span:first-child { transform:none; } .gf-axis span:last-child { transform:translateX(-100%); }
  .gf-band { margin-bottom:1.6mm; } .gf-key { padding-left:0; }
  .gf-support th:nth-child(2) { width:58mm; } .gf-support th:last-child { width:19mm; text-align:right; } .gf-support td:last-child { text-align:right; }
  .gf-all th:first-child { width:auto; } .gf-all th.num { width:16mm; text-align:right; } .gf-all th.gf-c { width:10.5mm; text-align:center; padding-left:0; padding-right:0; }
  .gf-all td:first-child strong, .gf-all td:first-child small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .gf-all th.gf-lv { width:28mm; } .gf-all th.gf-nh { width:19mm; } .gf-all td.gf-lvl { white-space:nowrap; font-size:8.5pt; }
  .gf-all td { padding-top:1.3mm; padding-bottom:1.3mm; } .gf-all td.num { text-align:right; font-variant-numeric:tabular-nums; }
  .gf-all td small { display:block; color:#5d6b82; font-size:7.5pt; font-weight:400; }
  .gf-all td.gf-c { text-align:center; padding-left:0; padding-right:0; border-left:.6mm solid white; }
  .gf-all td.gf-below { background:#fde3df; color:#8f1c13; font-weight:800; } .gf-all td.gf-working { background:#fff0cc; color:#6b4100; font-weight:700; }
  .gf-all td.gf-at { background:#e6eeff; } .gf-all td.gf-above { background:#d5e2fb; font-weight:700; } .gf-all td.gf-abs { color:#5d6b82; font-style:italic; font-size:8pt; }
  .gf-all td.gf-n { font-size:7.5pt; line-height:1.25; color:#5d6b82; } .gf-all td.gf-n span { display:block; white-space:nowrap; } .gf-all td.pos { color:#087f5b; font-weight:800; } .gf-all td.neg { color:#b42318; font-weight:800; }
  .gf-tkey { line-height:1.5; } .gf-tkey b { color:#0b2f70; }`;

export function buildGradeFilePrint(model: GfModel, options: GradeFilePrintOptions): GradeFilePrintDocument {
  const documentId = options.documentId ?? createSchoolDocumentId("class");
  const brand = reportBrand(model.schoolName || PRODUCT_NAME, model.schoolLogoUrl);
  const firstRows = model.support.slice(0, GF_SUPPORT_ROWS_PAGE_2);
  const rest = model.support.slice(GF_SUPPORT_ROWS_PAGE_2);
  const chunks: GfSupportRow[][] = [];
  for (let i = 0; i < rest.length; i += GF_SUPPORT_ROWS_NEXT_PAGE) chunks.push(rest.slice(i, i + GF_SUPPORT_ROWS_NEXT_PAGE));
  const studentChunks: GfStudentRow[][] = [];
  for (let i = 0; i < model.students.length; i += GF_STUDENT_ROWS_PER_PAGE) studentChunks.push(model.students.slice(i, i + GF_STUDENT_ROWS_PER_PAGE));
  const cardChunks = options.studentSummaries !== false ? paginateStudentCards(model.students, model.tasks.length) : [];
  const cardOffsets = cardChunks.map((_rows, i) => cardChunks.slice(0, i).reduce((n, rows) => n + rows.length, 0));
  const total = 2 + chunks.length + studentChunks.length + cardChunks.length;
  const pages = [
    pageOne(model, brand, documentId, total),
    pageTwo(model, brand, documentId, total, firstRows, rest.length, options),
    ...chunks.map((rows, i) => continuationPage(model, brand, documentId, 3 + i, total, rows)),
    ...studentChunks.map((rows, i) => studentsPage(model, brand, documentId, 3 + chunks.length + i, total, rows, i === 0)),
    ...cardChunks.map((rows, i) => cardsPage(model, brand, documentId, 3 + chunks.length + studentChunks.length + i, total, rows, i === 0, cardOffsets[i] ?? 0)),
  ];
  const settings = { ...options.settings, keepTogether: false };
  const plan = planBookletPrint([pages.length], settings);
  const status = `${plan.physicalSheets} physical sheet${plan.physicalSheets === 1 ? "" : "s"} · ${plan.contentPages} page${plan.contentPages === 1 ? "" : "s"}`;
  const reminder = classProgressPrinterReminder(settings);
  const title = `Class progress report · ${model.groupName}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head>
<body><div class="bar"><button type="button" id="back" class="back">← Back to Brains Heist</button><button type="button" id="print" disabled>Preparing…</button><div class="bar-copy"><strong id="print-status" role="status">${esc(status)}</strong><span id="printer-reminder">${esc(reminder)}</span></div></div>
<div class="preview-viewport"><main class="preview-stage"><article class="student-booklet">${pages.join("")}</article></main></div></body></html>`;
  return { html, plan, documentId, status, reminder, title, pages: pages.length };
}

/** Open the smart print preview and register the document. Only its title and id are registered, never the marks. */
export function openGradeFilePrint(model: GfModel, options: GradeFilePrintOptions, reserved?: Window | null): Window | null {
  const doc = buildGradeFilePrint(model, options);
  const win = writeSmartPrintWindow(doc.html, reserved);
  if (!win) return null;
  void registerSchoolDocumentRecord({
    meta: {
      documentId: doc.documentId, templateVersion: "grade-file-progress-report-v1", title: doc.title, schoolName: model.schoolName, schoolLogoUrl: model.schoolLogoUrl,
      audience: "internal", status: "final", confidentiality: "confidential", generatedAt: model.generatedAt, schoolId: options.schoolId ?? null,
      visibilityScope: "school_staff", sourceType: "grade_file_progress_report", documentTypeLabel: "Class progress report",
    },
    bodyHtml: "", persistPayload: false, orientation: "portrait", paper: "A4",
  });
  return win;
}
