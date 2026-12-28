// Printing for Brains Heist Paper. Answer sheets reuse the school product's QR bubble-sheet
// layout and print engine unchanged, so the same in-browser scanner reads them.

import { LAYOUT, type ScanSession, type ScanSheet } from "../src/lib/paperScan/layout";
import { isNativeApp } from "../src/lib/nativePlatform";
import { PRODUCT_LOGO_PRINT } from "../src/lib/productLogoPrint";
import { closePrintFrame, isPrintFrame, openPrintFrame, printFromFrame } from "../src/native/paperPrint";
import { escapeSchoolDocumentHtml as escape } from "../src/lib/schoolDocument";
import type { PaperWorkspace } from "./assignmentPaperService";
import { openSheetPrintWindow, renderSheetPrintWindow } from "./scanSheetPrintService";
import {
  LETTERS,
  questionStats,
  scoreAnswers,
  type PaperClass,
  type PaperProfile,
  type PaperQuiz,
  type PaperResult,
  type PaperSheet,
  type PaperStudent,
} from "./paperQuizService";

export const quizCode = (quizId: string) => `BHP-${quizId.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

/** A short fingerprint of the bubble layout, printed in the sheet footer. */
export function layoutFingerprint(quiz: PaperQuiz): string {
  let h = 0x811c9dc5;
  for (const ch of quiz.questions.map((q) => q.options.length).join(",") + quiz.id) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function scanQuestions(quiz: PaperQuiz): ScanSheet["questions"] {
  return quiz.questions.map((q, i) => ({ questionId: q.id, orderIndex: i + 1, options: q.options }));
}

export function buildPaperScanSheet(quiz: PaperQuiz, sheet: PaperSheet, student: PaperStudent): ScanSheet {
  return {
    id: sheet.id,
    studentId: student.id,
    studentName: student.fullName,
    pageNumber: 1,
    pageCount: 1,
    layoutVersion: LAYOUT.version,
    questions: scanQuestions(quiz),
  };
}

function packetFor(quiz: PaperQuiz, cls: PaperClass, profile?: PaperProfile): PaperWorkspace {
  return {
    assignment: {
      id: quiz.id,
      title: quiz.title,
      subjectName: "",
      topicName: "",
      instructions: "Fill one bubble for each question on your answer sheet.",
      assignedAt: new Date().toISOString(),
      className: cls.name,
      teacherName: profile?.teacherName ?? null,
    },
    // No code on Paper prints: the QR code already ties each sheet to its quiz, and a code means nothing to a teacher.
    code: "",
    formHash: layoutFingerprint(quiz),
    deliveryMode: "paper",
    students: [],
    questions: quiz.questions.map((q, i) => ({
      questionId: q.id,
      orderIndex: i + 1,
      questionText: q.text,
      questionType: "multiple_choice",
      options: q.options.map((text) => ({ text })),
      optionOrderPolicy: "assignment-balanced-v1" as const,
    })),
  };
}

export type PaperPrintMode = "booklets" | "sheets" | "questions";

/**
 * Opens the print window first (before any await) so pop-up blockers allow it. Inside the app there
 * are no pop-ups: the pages are laid out in a hidden frame and sent to the phone's print screen.
 */
export function openPaperPrintWindow(): Window {
  return isNativeApp() ? openPrintFrame() : openSheetPrintWindow();
}

/** Gives up on a print window or frame that will not be used. */
export function closePaperPrint(win: Window): void {
  if (isPrintFrame(win)) closePrintFrame(win);
  else win.close();
}

/** In the app: wait for the pages, then open the phone's print screen. On the website: nothing to do. */
const sendToPhonePrinter = (win: Window, name: string, paper: PaperProfile["paperSize"], bothSides = false): Promise<void> =>
  isPrintFrame(win) ? printFromFrame(win, name, paper, bothSides) : Promise.resolve();

/** Answers this short sit two to a row, so a small quiz fits on one page. */
export const SHORT_ANSWER = 36;

const COMPACT_CSS = `.document-card ol.two-up{display:grid;grid-template-columns:1fr 1fr;column-gap:8mm}
.document-card ol li::marker{font-weight:800;font-size:1.2em;color:#172438}
.document-card ol li{padding-left:1mm}
.pack-student{display:flex;flex-direction:column;gap:1mm;margin:5mm 0 4mm;padding:3mm 4mm;border:0.6mm solid #172438;border-radius:2.5mm;max-width:130mm}
.pack-student .pack-label{font-size:8.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#5b6472}
.pack-student b{font-size:20px;font-weight:800;line-height:1.15}
.pack-student span:last-child{font-size:13px;color:#172438}`;

/** Puts short answers side by side. Runs before the pages are counted. */
export function compactAnswers(doc: Document): void {
  const style = doc.createElement("style");
  style.textContent = COMPACT_CSS;
  doc.head.appendChild(style);
  doc.querySelectorAll<HTMLElement>(".question-pack .document-card ol").forEach((list) => {
    const items = Array.from(list.children);
    if (items.length > 1 && items.every((li) => (li.textContent ?? "").trim().length <= SHORT_ANSWER)) list.classList.add("two-up");
  });
}

export function renderPaperPrint(
  win: Window,
  input: {
    mode: PaperPrintMode;
    profile: PaperProfile;
    cls: PaperClass;
    quiz: PaperQuiz;
    students: PaperStudent[];
    sheets: PaperSheet[];
    questionCopies?: number;
    /** Printing on both sides of the paper: each student then starts on a new sheet, with blank backs where needed. */
    bothSides?: boolean;
  },
): Promise<void> {
  const { mode, profile, cls, quiz, students, sheets, bothSides = false } = input;
  const byStudent = new Map(sheets.map((s) => [s.studentId, s]));
  const session: ScanSession = {
    id: quiz.id,
    assignmentId: quiz.id,
    assessedAt: new Date().toISOString(),
    formHash: layoutFingerprint(quiz),
    sheets: mode === "questions" ? [] : students
      .filter((st) => byStudent.has(st.id))
      .map((st) => buildPaperScanSheet(quiz, byStudent.get(st.id)!, st)),
  };
  renderSheetPrintWindow(
    win,
    session,
    packetFor(quiz, cls, profile),
    profile.schoolName || profile.teacherName,
    profile.logoUrl,
    mode === "booklets",
    mode === "questions" ? Math.max(1, Math.min(200, input.questionCopies ?? students.length)) : 0,
    { keepTogether: true, duplex: bothSides, pagesPerSide: 1, separateAnswerSheet: true },
    profile.paperSize,
  );
  compactAnswers(win.document);
  return sendToPhonePrinter(win, `${quiz.title} ${cls.name}`, profile.paperSize, bothSides);
}

// ---------------------------------------------------------------------------------------
// Report

const REPORT_CSS = `
*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#172438;background:#e8edf4}
.bar{position:sticky;top:0;display:flex;gap:12px;align-items:center;padding:10px 16px;background:#0b1326;color:#fff;z-index:2}
.bar button{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:#22d3ee;color:#06202a;font-weight:700;font-size:15px;cursor:pointer}
.page{width:210mm;min-height:297mm;margin:12px auto;padding:14mm 14mm 16mm;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.12)}
header.r{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #172438;padding-bottom:4mm;margin-bottom:5mm}
header.r .who{display:flex;align-items:center;gap:4mm}header.r img{max-height:16mm;max-width:30mm;object-fit:contain}
header.r .bh{display:flex;align-items:center;gap:2.5mm}header.r .bh img{height:11mm}
header.r b{font-size:12pt}header.r span{display:block;font-size:9.5pt;color:#53637d}
h1{font-size:19pt;margin:0 0 1mm}p.meta{margin:0 0 5mm;font-size:10pt;color:#53637d}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin-bottom:6mm}.tile{border:1px solid #d6e1f0;border-radius:3mm;padding:3mm}
.tile b{display:block;font-size:16pt}.tile span{font-size:8.5pt;color:#53637d;text-transform:uppercase;letter-spacing:.06em}
h2{font-size:12.5pt;margin:6mm 0 2.5mm}table{width:100%;border-collapse:collapse;font-size:10pt}
th,td{text-align:left;padding:1.8mm 2mm;border-bottom:1px solid #e2e8f0}th{font-size:8.5pt;color:#53637d;text-transform:uppercase;letter-spacing:.05em}
td.n{text-align:right;font-variant-numeric:tabular-nums}.bar-cell{width:30%}.meter{height:3mm;background:#eef2f7;border-radius:2mm;overflow:hidden}.meter i{display:block;height:100%;background:#0e7490}
tr.flag td{background:#fff4e5}.ring{position:relative;display:inline-block;padding:0 1.4mm}.ring svg{position:absolute;left:-1.6mm;top:-1.6mm;width:calc(100% + 3.2mm);height:calc(100% + 3.2mm);overflow:visible}.ring path{fill:none;stroke:#c8102e;stroke-width:1.5;stroke-linecap:round;stroke-dasharray:1;vector-effect:non-scaling-stroke}@media screen and (prefers-reduced-motion:no-preference){.ring path{animation:ring-draw .6s cubic-bezier(.6,0,.3,1) both;animation-delay:calc(var(--i,0)*.3s + .4s)}}@keyframes ring-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}.tag{display:inline-block;font-size:8pt;font-weight:700;padding:.5mm 2mm;border-radius:2mm;background:#b45309;color:#fff}
.note{font-size:9.5pt;color:#53637d;margin-top:3mm}
.slips{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.slip{border:1px dashed #94a3b8;border-radius:3mm;padding:4mm;break-inside:avoid}
.slip b{font-size:11.5pt}.slip .s{font-size:20pt;font-weight:700;margin:1mm 0}.slip .w{font-size:9pt;color:#53637d;line-height:1.45}
footer.r{margin-top:6mm;font-size:8.5pt;color:#94a3b8}
@media print{@page{size:A4;margin:0}body{background:#fff}.bar{display:none}.page{margin:0;box-shadow:none;page-break-after:always}}
`;

const REPORT_LETTER_CSS = `.page{width:215.9mm;min-height:279.4mm}@media print{@page{size:Letter;margin:0}}`;

export function renderPaperReport(
  win: Window,
  input: { profile: PaperProfile; cls: PaperClass; quiz: PaperQuiz; students: PaperStudent[]; results: PaperResult[]; slips: boolean },
): Promise<void> {
  const { profile, cls, quiz, students, results } = input;
  const resultBy = new Map(results.map((r) => [r.studentId, r]));
  const listed = students.filter((s) => !s.removedAt || resultBy.has(s.id));
  const marked = listed.filter((s) => resultBy.has(s.id));
  const scores = marked.map((s) => ({ student: s, score: scoreAnswers(quiz.questions, resultBy.get(s.id)!.answers) }));
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b.score.percent, 0) / scores.length) : 0;
  const stats = questionStats(quiz.questions, marked.map((s) => resultBy.get(s.id)!));
  const reteach = stats.filter((s) => s.reteach);
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const logo = profile.logoUrl ? `<img src="${escape(profile.logoUrl)}" alt="">` : "";
  const head = `<header class="r"><div class="who">${logo}<div><b>${escape(profile.schoolName || "")}</b><span>${escape(profile.teacherName)} · ${escape(cls.name)}</span></div></div><div class="bh"><img src="${PRODUCT_LOGO_PRINT}" alt=""><div><b>Brains Heist Paper</b><span>${escape(date)}</span></div></div></header>`;

  const studentRows = [...listed]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName))
    .map((s) => {
      const r = resultBy.get(s.id);
      if (!r) return `<tr><td>${escape(s.fullName)}</td><td class="n" colspan="3" style="color:#94a3b8">Not scanned</td></tr>`;
      const sc = scoreAnswers(quiz.questions, r.answers);
      const blanks = sc.total - sc.answered;
      return `<tr><td>${escape(s.fullName)}</td><td class="n"><b>${sc.correct}</b> / ${sc.total}</td><td class="n">${sc.percent}%</td><td class="n">${blanks ? `${blanks} blank` : ""}</td></tr>`;
    }).join("");

  const questionRows = stats.map((st) => {
    const q = quiz.questions[st.index];
    const wrongPick = st.choices
      .map((count, i) => ({ count, i }))
      .filter((c) => c.i !== q.correct && c.count > 0)
      .sort((a, b) => b.count - a.count)[0];
    return `<tr class="${st.reteach ? "flag" : ""}"><td class="n">${st.index + 1}</td><td>${escape(q.text.length > 70 ? q.text.slice(0, 69) + "…" : q.text || `Question ${st.index + 1}`)}${st.reteach ? ` <span class="tag">Reteach</span>` : ""}</td><td class="n">${q.correct !== null ? LETTERS[q.correct] : "–"}</td><td class="bar-cell"><div class="meter"><i style="width:${st.percentCorrect}%"></i></div></td><td class="n">${st.reteach ? `<span class="ring" style="--i:${reteach.indexOf(st)}">${st.percentCorrect}%<svg viewBox="0 0 60 30" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M50 6C40 0 10 1 5 12 1 24 30 30 48 25 60 21 58 8 44 4"/></svg></span>` : `${st.percentCorrect}%`}</td><td class="n">${wrongPick ? `${LETTERS[wrongPick.i]} (${wrongPick.count})` : ""}</td></tr>`;
  }).join("");

  const classPage = `<section class="page">${head}
<h1>${escape(quiz.title)}</h1><p class="meta">Class report · ${quiz.questions.length} questions</p>
<div class="tiles"><div class="tile"><b>${marked.length} / ${listed.length}</b><span>Sheets marked</span></div><div class="tile"><b>${avg}%</b><span>Class average</span></div>
<div class="tile"><b>${scores.length ? Math.max(...scores.map((s) => s.score.percent)) : 0}%</b><span>Highest</span></div><div class="tile"><b>${reteach.length}</b><span>Questions to reteach</span></div></div>
<h2>Students</h2><table><thead><tr><th>Name</th><th class="n">Mark</th><th class="n">Score</th><th class="n"></th></tr></thead><tbody>${studentRows}</tbody></table>
<h2>Questions</h2><table><thead><tr><th class="n">#</th><th>Question</th><th class="n">Key</th><th>Correct</th><th class="n">%</th><th class="n">Most common wrong</th></tr></thead><tbody>${questionRows}</tbody></table>
<p class="note">Reteach: a third of the marked class or more got this question wrong, so it is worth teaching again to everyone. Fewer misses can be fixed in a small group.</p>
<footer class="r">Made with Brains Heist Paper · free at brainsheist.com/paper</footer></section>`;

  const slips = input.slips && scores.length
    ? `<section class="page">${head}<h1>${escape(quiz.title)}</h1><p class="meta">Result slips · cut along the dashed lines</p><div class="slips">${scores
        .sort((a, b) => a.student.sortOrder - b.student.sortOrder || a.student.fullName.localeCompare(b.student.fullName))
        .map(({ student, score }) => {
          const answers = resultBy.get(student.id)!.answers;
          const wrong = quiz.questions.map((q, i) => ({ q, i, a: answers[i] })).filter((x) => x.a !== x.q.correct).map((x) => String(x.i + 1));
          return `<div class="slip"><b>${escape(student.fullName)}</b><div class="s">${score.correct} / ${score.total}</div><div class="w">${wrong.length ? `Look again at question${wrong.length > 1 ? "s" : ""} ${wrong.join(", ")}` : "Every answer correct. Well done!"}</div></div>`;
        }).join("")}</div></section>`
    : "";

  win.document.open();
  win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(quiz.title)} · Report</title><style>${REPORT_CSS}${profile.paperSize === "letter" ? REPORT_LETTER_CSS : ""}</style></head><body><div class="bar"><button id="print">Print / Save PDF</button><span>${marked.length} of ${listed.length} sheets marked</span></div>${classPage}${slips}</body></html>`);
  win.document.close();
  win.document.getElementById("print")?.addEventListener("click", () => win.print());
  return sendToPhonePrinter(win, `${quiz.title} ${cls.name} report`, profile.paperSize);
}

export function openPaperReportWindow(): Window {
  if (isNativeApp()) return openPrintFrame();
  const win = window.open("", "_blank");
  if (!win) throw new Error("Allow pop-ups to open the report.");
  win.document.write('<!doctype html><title>Preparing report</title><p style="font:18px Arial;padding:32px">Preparing your report…</p>');
  win.document.close();
  return win;
}
