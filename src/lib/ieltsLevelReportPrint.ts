// Diagnostic Bible 2.8.0 section 9.4A: printing the IELTS current level report for a school's administration.
// Brains Heist smart printing (the rules of classroom booklets, certificates and the class reports): fixed A4 pages
// built before printing, the school's logo on every page, an exact sheet count and the printer settings to choose.
// Only bands the teacher has saved are printed.
import { planBookletPrint, type BookletPrintPlan, type BookletPrintSettings } from "./paperScan/printBooklets";
import { createSchoolDocumentId, escapeSchoolDocumentHtml as esc, registerSchoolDocumentRecord } from "./schoolDocument";
import { reportBrand } from "./ieltsClassReportPrint";
import { classProgressPrinterReminder, SMART_PRINT_SHELL_CSS, writeSmartPrintWindow } from "./classProgressReportPrint";
import { PRODUCT_NAME } from "./schoolBranding";
import { LEVEL_REPORT_NOTE, LEVEL_SKILLS, SKILL_LABEL, formatBand, type LevelReportModel, type LevelRow } from "./ieltsLevelReport";

export interface LevelPrintOptions {
  settings: BookletPrintSettings;
  schoolName: string;
  schoolLogoUrl?: string | null;
  schoolId?: string | null;
  documentId?: string;
  generatedAt: string;
}
export interface LevelPrintDocument { html: string; plan: BookletPrintPlan; documentId: string; status: string; reminder: string; title: string; pages: number }

/** Student rows on the first page (under the summary) and on each later page. */
export const LEVEL_ROWS_FIRST_PAGE = 16;
export const LEVEL_ROWS_NEXT_PAGE = 25;

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function head(model: LevelReportModel, options: LevelPrintOptions, brand: string, documentId: string, page: number, total: number) {
  return `<header class="lv-head"><div class="lv-brand">${brand}<div><strong>${esc(options.schoolName)}</strong><small>IELTS current level report</small></div></div>
  <div class="lv-id"><small>Generated ${esc(day(options.generatedAt))} · page ${page} of ${total}</small><strong>${esc(documentId)}</strong></div></header>`;
}

function summary(model: LevelReportModel) {
  const s = model.summary;
  const max = Math.max(1, ...s.distribution.map((d) => d.count));
  const bars = s.distribution.length
    ? s.distribution.map((d) => `<div class="lv-dist-row"><b>${formatBand(d.band)}</b><div class="lv-dist-track"><div style="width:${(d.count / max) * 100}%"></div></div><span>${d.count} student${d.count === 1 ? "" : "s"}</span></div>`).join("")
    : `<p class="lv-empty">No student has all four skill bands yet, so there is no overall band to show.</p>`;
  return `<div class="lv-kpis">
    <div class="lv-kpi"><span>Students</span><b>${s.students}</b><em>${s.withOverall} with an overall band</em></div>
    <div class="lv-kpi"><span>Average expected overall</span><b>${formatBand(s.averageOverall)}</b><em>of ${s.withOverall} student${s.withOverall === 1 ? "" : "s"}</em></div>
    ${LEVEL_SKILLS.map((skill) => `<div class="lv-kpi lv-kpi--skill"><span>${SKILL_LABEL[skill]}</span><b>${formatBand(s.skillAverages[skill])}</b><em>average</em></div>`).join("")}
  </div>
  <section class="lv-dist"><h2>Students by expected overall band</h2>${bars}</section>`;
}

function table(rows: LevelRow[]) {
  const cell = (row: LevelRow, skill: (typeof LEVEL_SKILLS)[number]) => {
    const value = row.bands[skill];
    return `<td class="num${value === null ? " none" : ""}">${formatBand(value)}${row.judgementOnly.includes(skill) ? "<sup>*</sup>" : ""}</td>`;
  };
  return `<table class="lv-table"><thead><tr><th>Student</th><th>Class</th>${LEVEL_SKILLS.map((skill) => `<th class="num">${SKILL_LABEL[skill]}</th>`).join("")}<th class="num overall">Overall</th></tr></thead><tbody>${rows.map((row) =>
    `<tr><td><strong>${esc(row.name)}</strong>${row.note ? `<small>${esc(row.note)}</small>` : ""}</td><td>${esc(row.className ?? "—")}</td>${LEVEL_SKILLS.map((skill) => cell(row, skill)).join("")}<td class="num overall${row.overall === null ? " none" : ""}">${row.overall === null ? (LEVEL_SKILLS.every((skill) => row.bands[skill] === null) ? "Not yet estimated" : "—") : formatBand(row.overall)}</td></tr>`).join("")}</tbody></table>`;
}

const css = `${SMART_PRINT_SHELL_CSS}
  .lv-page { position:relative; padding:11mm 13mm 24mm; display:flex; flex-direction:column; gap:4mm; font-size:9.5pt; }
  .lv-page h2 { margin:0 0 2mm; font-size:12pt; color:#0b2f70; }
  .lv-head { display:flex; justify-content:space-between; align-items:center; gap:8mm; padding-bottom:3mm; border-bottom:1px solid #dce3ed; }
  .lv-brand { display:flex; align-items:center; gap:3mm; } .lv-brand strong { display:block; font-size:10.5pt; }
  .lv-brand small { display:block; color:#5d6b82; font-size:7.5pt; letter-spacing:.08em; text-transform:uppercase; }
  .lv-id { text-align:right; } .lv-id small { display:block; color:#5d6b82; font-size:7.5pt; } .lv-id strong { font:700 8pt/1.3 "Courier New",monospace; }
  .lv-title p { margin:0; font-size:7.5pt; font-weight:900; letter-spacing:.14em; text-transform:uppercase; color:#165dff; }
  .lv-title h1 { margin:1.2mm 0 .8mm; font-size:20pt; line-height:1.1; letter-spacing:-.02em; } .lv-title span { color:#5d6b82; font-size:9.5pt; }
  .lv-kpis { display:grid; grid-template-columns:1fr 1.3fr repeat(4,minmax(0,1fr)); gap:2.4mm; }
  .lv-kpi { border:1px solid #dce3ed; border-radius:2.6mm; padding:2.4mm 3mm; background:#f4f7fb; }
  .lv-kpi span { display:block; font-size:7.5pt; font-weight:700; color:#5d6b82; } .lv-kpi b { display:block; font-size:17pt; font-weight:900; line-height:1.15; }
  .lv-kpi em { font-style:normal; font-size:7.5pt; color:#5d6b82; } .lv-kpi--skill { background:#fff; }
  .lv-dist { border:1px solid #dce3ed; border-radius:2.6mm; padding:3mm 3.6mm; }
  .lv-dist-row { display:grid; grid-template-columns:10mm 1fr 24mm; gap:3mm; align-items:center; margin-bottom:1.2mm; }
  .lv-dist-row b { font-size:10pt; } .lv-dist-row span { font-size:8.5pt; color:#5d6b82; }
  .lv-dist-track { height:3.6mm; border-radius:1mm; background:#f0f3f8; } .lv-dist-track div { height:100%; border-radius:1mm; background:#0b2f70; }
  .lv-table { width:100%; border-collapse:collapse; font-size:9.5pt; table-layout:fixed; }
  .lv-table th { background:#0b2f70; color:white; text-align:left; font-size:7.5pt; text-transform:uppercase; letter-spacing:.04em; padding:1.8mm 2.2mm; }
  .lv-table th:nth-child(2) { width:16mm; } .lv-table th.num { width:21mm; text-align:center; } .lv-table th.overall { width:30mm; background:#165dff; }
  .lv-table td { border-bottom:1px solid #dce3ed; padding:1.5mm 2.2mm; vertical-align:middle; overflow-wrap:anywhere; }
  .lv-table td small { display:block; color:#5d6b82; font-size:7.5pt; font-weight:400; }
  .lv-table td.num { text-align:center; font-weight:700; font-variant-numeric:tabular-nums; } .lv-table td.none { color:#8794a8; font-weight:400; font-size:8pt; }
  .lv-table td.overall { background:#eef4ff; font-weight:900; font-size:11pt; } .lv-table td.overall.none { font-size:8pt; font-weight:400; }
  .lv-table sup { color:#9a6700; font-weight:900; }
  .lv-sign { margin-top:auto; display:grid; grid-template-columns:1fr 1fr; gap:10mm; padding-top:2mm; }
  .lv-sign div { border-top:1px solid #13213c; padding-top:1.4mm; font-size:8pt; color:#5d6b82; }
  .lv-foot { position:absolute; left:13mm; right:13mm; bottom:6mm; border-top:1px solid #dce3ed; padding-top:1.5mm; color:#5d6b82; font-size:7pt; line-height:1.4; }
  .lv-foot strong { color:#13213c; }
  .lv-empty { margin:0; color:#5d6b82; font-size:9pt; }`;

export function buildLevelReportPrint(model: LevelReportModel, options: LevelPrintOptions): LevelPrintDocument {
  const documentId = options.documentId ?? createSchoolDocumentId("class");
  const brand = reportBrand(options.schoolName || PRODUCT_NAME, options.schoolLogoUrl);
  // Pages are filled by height: a row with a note is taller, and each extra bar in the distribution takes room on page 1.
  const firstCapacity = LEVEL_ROWS_FIRST_PAGE + 0.4 - 0.7 * Math.max(0, model.summary.distribution.length - 2);
  const chunks: LevelRow[][] = [[]];
  let used = 0;
  for (const row of model.rows) {
    const height = row.note ? 1.35 : 1;
    const capacity = chunks.length === 1 ? firstCapacity : LEVEL_ROWS_NEXT_PAGE;
    if (used + height > capacity && chunks[chunks.length - 1].length) { chunks.push([]); used = 0; }
    chunks[chunks.length - 1].push(row); used += height;
  }
  const total = chunks.length;
  const who = model.setBy.length ? model.setBy.join(", ") : "the teacher";
  const when = model.lastSetAt ? `, last updated ${day(model.lastSetAt)}` : "";
  const foot = `<footer class="lv-foot"><strong>Not an official IELTS result.</strong> ${esc(LEVEL_REPORT_NOTE)} Set by ${esc(who)}${esc(when)}. Confidential: for school staff.</footer>`;
  const pages = chunks.map((rows, index) => `<section class="print-page lv-page">${head(model, options, brand, documentId, index + 1, total)}
    ${index === 0 ? `<div class="lv-title"><p>Teacher's expected bands · ${esc(day(options.generatedAt))}</p><h1>${esc(model.title)}</h1><span>${model.summary.students} students · estimates by ${esc(who)}${model.missing ? ` · ${model.missing} not yet estimated` : ""}</span></div>${summary(model)}` : ""}
    <section><h2>${index === 0 ? "Each student's expected band" : "Each student's expected band · continued"}</h2>${table(rows)}</section>
    ${index === total - 1 ? `<div class="lv-sign"><div>Teacher · ${esc(model.setBy[0] ?? "")}</div><div>Received by · School administration</div></div>` : ""}
    ${foot}</section>`);
  const settings = { ...options.settings, keepTogether: false };
  const plan = planBookletPrint([pages.length], settings);
  const status = `${plan.physicalSheets} physical sheet${plan.physicalSheets === 1 ? "" : "s"} · ${plan.contentPages} page${plan.contentPages === 1 ? "" : "s"}`;
  const reminder = classProgressPrinterReminder(settings);
  const title = `IELTS current level report · ${model.title}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head>
<body><div class="bar"><button type="button" id="back" class="back">← Back to Brains Heist</button><button type="button" id="print" disabled>Preparing…</button><div class="bar-copy"><strong id="print-status" role="status">${esc(status)}</strong><span id="printer-reminder">${esc(reminder)}</span></div></div>
<div class="preview-viewport"><main class="preview-stage"><article class="student-booklet">${pages.join("")}</article></main></div></body></html>`;
  return { html, plan, documentId, status, reminder, title, pages: pages.length };
}

export function openLevelReportPrint(model: LevelReportModel, options: LevelPrintOptions, reserved?: Window | null): Window | null {
  const doc = buildLevelReportPrint(model, options);
  const win = writeSmartPrintWindow(doc.html, reserved);
  if (!win) return null;
  void registerSchoolDocumentRecord({
    meta: {
      documentId: doc.documentId, templateVersion: "ielts-level-report-v1", title: doc.title, schoolName: options.schoolName, schoolLogoUrl: options.schoolLogoUrl ?? null,
      audience: "internal", status: "final", confidentiality: "confidential", generatedAt: options.generatedAt, schoolId: options.schoolId ?? null,
      visibilityScope: "school_staff", sourceType: "ielts_level_report", documentTypeLabel: "IELTS current level report",
    },
    bodyHtml: "", persistPayload: false, orientation: "portrait", paper: "A4",
  });
  return win;
}
