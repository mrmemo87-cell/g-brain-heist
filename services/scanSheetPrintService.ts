import QRCode from "qrcode";
import { questionsHtml } from "./teacherAssignmentPrintService";
import { paperOptions } from "./assignmentPaperService";
import {
  LAYOUT,
  guestBookletCode,
  QR_PREFIX,
  bubblePosition,
  rowLabelPosition,
  type ScanSession,
  type ScanSheet,
} from "../src/lib/paperScan/layout";
import { escapeSchoolDocumentHtml as escape } from "../src/lib/schoolDocument";
import type { PaperWorkspace } from "./assignmentPaperService";
import {
  BOOKLET_PRINT_CSS,
  LETTER_PRINT_CSS,
  type PrintPaperSize,
  DEFAULT_BOOKLET_PRINT_SETTINGS,
  prepareBookletPrint,
  type BookletPrintSettings,
} from "../src/lib/paperScan/printBooklets";
import {
  normalizeBrandLogoUrl,
  PRODUCT_LOGO_URL,
} from "../src/lib/schoolBranding";
import { PRODUCT_LOGO_PRINT } from "../src/lib/productLogoPrint";
const text = (x: number, y: number, value: string, size = 20, weight = 400) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="#172438">${escape(value)}</text>`;
const short = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1) + "…" : s;
export function buildBubbleSheetSvg(
  sheet: ScanSheet,
  session: ScanSession,
  packet: PaperWorkspace,
  schoolName: string,
  schoolLogoUrl?: string | null,
): string {
  const logo = normalizeBrandLogoUrl(schoolLogoUrl);
  const schoolLogo = logo !== PRODUCT_LOGO_URL ? logo : null;
  const qr = QRCode.create(QR_PREFIX + sheet.id, { errorCorrectionLevel: "M" });
  const unit = LAYOUT.qr.size / (qr.modules.size + 8);
  let qrPath = "";
  for (let row = 0; row < qr.modules.size; row++)
    for (let col = 0; col < qr.modules.size; col++)
      if (qr.modules.get(row, col)) {
        const x = LAYOUT.qr.x + (col + 4) * unit,
          y = LAYOUT.qr.y + (row + 4) * unit;
        qrPath += `M${x} ${y}h${unit}v${unit}h-${unit}z`;
      }
  const columns = [210, 650];
  const teacher = packet.assignment.teacherName?.trim();
  const dated = new Date(session.assessedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const grid = sheet.questions
    .map((q, row) => {
      const label = rowLabelPosition(row);
      return (
        text(label.x, label.y + 7, String(q.orderIndex), 22, 700) +
        q.options
          .map((_, i) => {
            const p = bubblePosition(row, i);
            return `<circle cx="${p.x}" cy="${p.y}" r="${LAYOUT.radius}" fill="white" stroke="#172438" stroke-width="1.7"/>`;
          })
          .join("")
      );
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LAYOUT.width} ${LAYOUT.height}" width="210mm" height="297mm" role="img" aria-label="Answer sheet for ${escape(sheet.studentName)}" style="font-family:Arial,sans-serif;background:white">
 <rect width="1000" height="1414" fill="white"/>
 ${LAYOUT.markers.map((p) => `<rect x="${p.x - 10}" y="${p.y - 10}" width="20" height="20" fill="black"/>`).join("")}
 <image href="${PRODUCT_LOGO_PRINT}" x="90" y="92" width="62" height="66" preserveAspectRatio="xMidYMid meet"/>
 ${text(166, 118, "BRAINS HEIST", 24, 800)}${text(166, 149, short(schoolName, 44), 19)}
 ${schoolLogo ? `<image href="${escape(schoolLogo)}" x="620" y="90" width="90" height="90" preserveAspectRatio="xMidYMid meet"/>` : ""}
 ${text(90, 181, "Answer sheet", 15, 700)}
 ${text(90, 210, short(packet.assignment.title, 35), 29, 700)}
 ${teacher
   ? (sheet.pageCount > 1 ? text(560, 181, `Page ${sheet.pageNumber} of ${sheet.pageCount}`, 15, 700) : "")
   : text(90, 255, `${packet.code ? `${packet.code} · ` : ""}Page ${sheet.pageNumber} of ${sheet.pageCount}`, 17)}
 <path d="${qrPath}" fill="black"/>
 ${teacher && !(sheet.guestId && !sheet.studentId)
   ? `<rect x="90" y="232" width="636" height="104" rx="10" fill="none" stroke="#172438" stroke-width="2.2"/>
 <text x="110" y="256" font-size="12" font-weight="700" letter-spacing="2" fill="#5b6472">STUDENT</text>
 ${text(110, 291, short(sheet.studentName, 30), 32, 800)}
 <text x="110" y="320" font-size="18" fill="#172438"><tspan font-weight="800">Class ${escape(short(packet.assignment.className || "", 14))}</tspan><tspan fill="#5b6472">   ·   </tspan><tspan>Teacher ${escape(short(teacher, 26))}</tspan><tspan fill="#5b6472">   ·   ${escape(dated)}</tspan></text>`
   : `${sheet.guestId && !sheet.studentId ? text(90, 285, `Booklet ${guestBookletCode(sheet.guestId, sheet.guestNumber!)} · Name: ______________`, 21, 700) : text(90, 300, short(sheet.studentName, 39), 27, 700)}
 ${text(90, 329, `${packet.assignment.className || "Class"} · ${dated}`, 17)}`}
 ${columns.slice(0, sheet.questions.length > 20 ? 2 : 1).map((x) => ["A", "B", "C", "D"].map((letter, i) => teacher
   ? `<text x="${x + i * 48}" y="374" font-size="25" font-weight="800" text-anchor="middle" fill="#172438">${letter}</text>`
   : text(x - 7 + i * 48, 370, letter, 20, 700)).join("")).join("")}
 ${grid}
 <line x1="500" y1="355" x2="500" y2="1180" stroke="#d4d9e0"/>
 <rect x="90" y="1200" width="820" height="105" rx="15" fill="none" stroke="#9aa3ae" stroke-width="1.5"/>
 <circle cx="125" cy="1240" r="12" fill="#172438"/>
 ${text(160, 1247, "Fill one bubble completely.", 21, 700)}
 ${text(160, 1277, "Use dark pencil or pen. Keep the corner squares clear.", 17)}
 ${text(90, 1338, `Form ${session.formHash.slice(0, 8)} · Sheet ${sheet.id.slice(0, 8).toUpperCase()} · ${LAYOUT.version}`, 15)}
 </svg>`;
}
export function openSheetPrintWindow(): Window {
  const win = window.open("", "_blank");
  if (!win) throw new Error("Allow pop-ups to print your sheets.");
  win.document.write(
    '<!doctype html><title>Preparing answer sheets</title><p style="font:18px Arial;padding:32px">Preparing your sheets…</p>',
  );
  win.document.close();
  return win;
}
export function renderSheetPrintWindow(
  win: Window,
  session: ScanSession,
  packet: PaperWorkspace,
  schoolName: string,
  schoolLogoUrl?: string | null,
  includeQuestions = false,
  questionsOnlyCopies = 0,
  printSettings: BookletPrintSettings = DEFAULT_BOOKLET_PRINT_SETTINGS,
  paper: PrintPaperSize = "a4",
) {
  if (win.closed) throw new Error("The print window was closed. Try again.");
  const questionPack = (
    name: string,
    rows?: ScanSheet["questions"],
    booklet?: string | null,
  ) => {
    const logo = normalizeBrandLogoUrl(schoolLogoUrl);
    const badge =
      logo && logo !== PRODUCT_LOGO_URL
        ? `<img class="pack-logo" src="${escape(logo)}" alt="School logo">`
        : "";
    const frozen = new Map(rows?.map((q) => [q.questionId, q.options]));
    const testDate = new Date(session.assessedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `<section class="question-pack"><header><img class="pack-product" src="${PRODUCT_LOGO_PRINT}" alt="Brains Heist logo"><strong>BRAINS HEIST</strong><span>${escape(schoolName)}</span>${badge}</header><h1>${escape(packet.assignment.title)}</h1><p class="pack-meta">${packet.code ? `${escape(packet.code)} · ` : ""}Questions · ${packet.questions.length} items · ${escape(testDate)}${booklet ? ` · Booklet ${escape(booklet)}` : ""}</p>${packet.assignment.teacherName?.trim()
      ? `<div class="pack-student"><span class="pack-label">Student</span><b>${name ? escape(name) : "______________________________"}</b><span><strong>Class ${escape(packet.assignment.className || "")}</strong> · Teacher ${escape(packet.assignment.teacherName.trim())}</span></div>`
      : `<p class="pack-name">Name: ${escape(name)}${name ? "" : "____________________________"}</p>`}<p class="pack-instruction">${escape(packet.assignment.instructions?.trim() || (includeQuestions ? "Write your answers on the matching QR bubble sheet." : "Follow your teacher’s instructions for answering."))}</p>${questionsHtml(packet.questions.map((q) => ({ ...q, options: frozen.has(q.questionId) ? frozen.get(q.questionId)!.map((text) => paperOptions(q).find((o) => o.text === text) || { text }) : paperOptions(q), optionOrderPolicy: "assignment-balanced-v1" as const })))}</section>`;
  };
  let content = "";
  if (questionsOnlyCopies) {
    content = Array.from({ length: questionsOnlyCopies }, (_, index) =>
      `<article class="student-booklet" data-booklet="${index + 1}">${questionPack("")}</article>`,
    ).join("");
  } else {
    const groups = new Map<string, ScanSheet[]>();
    session.sheets.forEach((s) => {
      const key = s.guestId || s.studentId!;
      groups.set(key, [...(groups.get(key) || []), s]);
    });
    content = [...groups.values()]
      .map((pages) => {
        pages.sort((a, b) => a.pageNumber - b.pageNumber);
        const first = pages[0];
        return `<article class="student-booklet" data-booklet="${escape(first.guestId || first.studentId || "")}">` + (
          (includeQuestions
            ? questionPack(
                first.guestId && !first.studentId ? "" : first.studentName,
                pages.flatMap((p) => p.questions),
                first.guestId
                  ? guestBookletCode(first.guestId, first.guestNumber!)
                  : null,
              )
            : "") +
          pages
            .map(
              (sheet) =>
                `<section class="sheet print-page">${buildBubbleSheetSvg(sheet, session, packet, schoolName, schoolLogoUrl)}</section>`,
            )
            .join("")
        ) + "</article>";
      })
      .join("");
  }
  win.document.open();
  win.document
    .write(`<!doctype html><html><head><meta charset="utf-8"><title>${escape(packet.code || packet.assignment.title)} · Answer sheets</title><style>
 ${BOOKLET_PRINT_CSS}${paper === "letter" ? LETTER_PRINT_CSS : ""}
 </style></head><body><div class="bar"><button id="print" disabled>Preparing…</button><div class="bar-copy"><strong id="print-status" role="status">Counting pages and preparing booklets…</strong><span id="printer-reminder"></span></div></div><div class="preview-viewport"><main class="preview-stage">${content}</main></div></body></html>`);
  win.document.close();
  win.document
    .getElementById("print")
    ?.addEventListener("click", () => win.print());
  // Question visuals must finish loading before a pack can be printed.
  const visuals = Array.from(win.document.querySelectorAll("svg image, img"));
  const sourceOf = (element: Element) =>
    element.getAttribute("href") || element.getAttribute("src");
  const sources = [
    ...new Set(visuals.map(sourceOf).filter((src): src is string => !!src)),
  ];
  void Promise.all(
    sources.map(async (src) => {
      const image = win.document.createElement("img");
      image.src = src;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          image.decode(),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("Image unavailable")),
              10000,
            );
          }),
        ]);
        return { src, loaded: true };
      } catch {
        return { src, loaded: false };
      } finally {
        if (timer) clearTimeout(timer);
      }
    }),
  ).then(async (results) => {
    if (win.closed) return;
    let missingQuestion = false,
      missingLogo = false;
    results
      .filter((result) => !result.loaded)
      .forEach(({ src }) => {
        visuals
          .filter((element) => sourceOf(element) === src)
          .forEach((element) => {
            if (element.matches("svg image, .pack-logo, .pack-product")) {
              missingLogo = true;
              element.remove();
            } else missingQuestion = true;
          });
      });
    const button = win.document.getElementById("print") as HTMLButtonElement | null;
    const status = win.document.getElementById("print-status");
    if (missingQuestion) {
      if (button) { button.disabled = true; button.textContent = "Images unavailable"; }
      if (status) status.textContent = "A question image could not load. Close this preview and try again.";
      return;
    }
    try {
      await win.document.fonts?.ready;
      if (win.closed) return;
      const plan = prepareBookletPrint(win.document, printSettings);
      if (status) status.textContent = `${plan.physicalSheets} physical sheets · ${plan.contentPages} content pages · ${plan.blankPages} added blank pages`;
      const reminder = win.document.getElementById("printer-reminder");
      if (reminder) reminder.textContent = `${printSettings.duplex ? "Double-sided" : "Single-sided"} · ${printSettings.pagesPerSide} page${printSettings.pagesPerSide === 1 ? "" : "s"} per side · ${paper === "letter" ? "US Letter" : "A4"} · Actual size · Headers & footers off · Copies: 1 · Print all pages. Use these same settings in the printer dialog.${printSettings.keepTogether ? " Keep blank pages: each booklet starts on a fresh sheet." : " Student separation is off."}${missingLogo ? " School logo unavailable." : ""}`;
      const stage = win.document.querySelector<HTMLElement>(".preview-stage");
      const viewport = win.document.querySelector<HTMLElement>(".preview-viewport");
      const scalePreview = () => {
        if (!stage || !viewport) return;
        const width = stage.offsetWidth;
        const scale = Math.min(1, Math.max(200, win.innerWidth - 24) / width);
        stage.style.transform = `scale(${scale})`;
        viewport.style.width = `${width * scale}px`;
        viewport.style.height = `${stage.offsetHeight * scale}px`;
      };
      scalePreview();
      win.addEventListener("resize", scalePreview);
      if (button) { button.disabled = false; button.textContent = "Print / Save PDF"; }
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : "This pack could not be paginated. Close the preview and try again.";
      if (button) { button.disabled = true; button.textContent = "Check page layout"; }
    }
  });
}
