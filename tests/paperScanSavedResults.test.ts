import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workspace = readFileSync("components/teacher/PaperScanWorkspace.tsx", "utf8");
const service = readFileSync("services/paperScanService.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261214120000_paper_confirm_scheduled_open.sql", "utf8");

// Reported 14 Dec 2026: checked pages whose confirmation failed vanished from
// the device-local tray, so the teacher could not find them to confirm again.
test("checked but unconfirmed scans are listed from the server and can be confirmed", () => {
  assert.match(service, /export const fetchScanInbox[\s\S]*rpc_teacher_scan_inbox/);
  assert.match(workspace, /fetchScanInbox\(packet\.assignment\.id\)/);
  assert.match(workspace, /Checked, not yet confirmed/);
  assert.match(workspace, /const confirmSaved = async/);
  assert.match(workspace, /confirmScan\(result\.sessionId, result\.studentId, false\)/);
  // Confirmed, held, completed or online-progress students are not offered.
  assert.match(workspace, /reviewedAnswers && !other\.confirmedAt && !other\.heldAt/);
  assert.match(workspace, /student\.status === "completed" \|\| student\.existingAnswerCount/);
});

test("a scheduled assignment past its start time accepts paper results", () => {
  assert.match(migration, /not in \(''published'',''scheduled''\) or v_a\.assigned_at>now\(\)/);
  assert.match(migration, /rpc_teacher_confirm_paper/);
  assert.match(migration, /rpc_teacher_issue_unnamed_sheets/);
  assert.match(migration, /raise exception 'Expected publish-status test not found/);
  assert.doesNotMatch(service, /before issuing unnamed sheets/);
});
