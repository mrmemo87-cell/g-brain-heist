import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { groupLocatedPhotos, type SortedPhoto } from "../src/lib/paperScan/sortPhotos";

const photo = (id: string, assignmentId: string, studentName: string | null, pageNumber = 1): SortedPhoto<string> => ({
  id, file: id,
  sheet: { sheetId: id, assignmentId, assignmentCode: assignmentId.toUpperCase(), title: `Title ${assignmentId}`, groupName: "Grade 8 ESL", studentName, pageNumber, pageCount: 2 },
});

test("photos are grouped by assignment, students in name order, pages in order, duplicates dropped", () => {
  const groups = groupLocatedPhotos([
    photo("1", "bh-2", "Zoe"), photo("2", "bh-1", "Emir", 2), photo("3", "bh-2", "Adil"),
    photo("4", "bh-1", "Emir", 1), photo("3", "bh-2", "Adil"), photo("5", "bh-2", null),
  ]);
  assert.deepEqual(groups.map((g) => g.assignmentId), ["bh-2", "bh-1"]);
  assert.deepEqual(groups[0].photos.map((p) => p.sheet.studentName), ["Adil", "Zoe", null]);
  assert.deepEqual(groups[1].photos.map((p) => p.sheet.pageNumber), [1, 2]);
  assert.equal(groups[0].code, "BH-2");
});

test("Classwork offers Scan papers, which sorts by QR and hands photos to the normal review", () => {
  const classwork = readFileSync("components/teacher/Classwork.tsx", "utf8");
  const portal = readFileSync("components/TeacherPortal.tsx", "utf8");
  const scanner = readFileSync("components/teacher/ScanAnyPapers.tsx", "utf8");
  const workspace = readFileSync("components/teacher/PaperScanWorkspace.tsx", "utf8");
  const migration = readFileSync("supabase/migrations/20261221060000_scan_sheet_locate.sql", "utf8");
  assert.match(classwork, /className="classwork__scan" onClick=\{props\.onScanPapers\}[\s\S]*>Scan papers</);
  assert.match(classwork, /className="classwork__print" onClick=\{props\.onPrintExport\}[\s\S]*>Print or export</);
  // The motion is decoration: it never runs for people who ask for less motion.
  const css = readFileSync("components/teacher/Classwork.css", "utf8");
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*classwork-sweep[\s\S]*classwork-feed/);
  assert.match(portal, /onScanPapers=\{\(\) => setScanAnyOpen\(true\)\}/);
  assert.match(scanner, /locateScanSheet\(photo\.sheetId\)/);
  assert.match(scanner, /initialMode="scan" initialPhotos=\{open\.files\}/);
  // The scanner itself never confirms or grades.
  assert.doesNotMatch(scanner, /confirmScan|reviewScan|saveScan/);
  assert.match(workspace, /addPhotos\(initialPhotos\.slice\(0, MAX_SCAN_BATCH\)\)/);
  // Reported 21 Dec 2026: confirming remounts the scan screen, and the same
  // photos were read again ("already has a completed result"). They are
  // handed over once per opened assignment.
  const host = readFileSync("components/teacher/PaperAssignmentWorkspace.tsx", "utf8");
  assert.match(host, /const handedPhotos = useRef\(props\.initialPhotos\)/);
  assert.match(host, /onInitialPhotosTaken=\{\(\) => \{ handedPhotos\.current = undefined; \}\}/);
  assert.match(workspace, /onInitialPhotosTaken\?\.\(\);\s*addPhotos/);
  assert.match(migration, /private\.scan_session\(v_sheet\.session_id\)/);
  assert.match(migration, /revoke all on function public\.rpc_teacher_locate_scan_sheet\(uuid\) from public, anon/);
});
