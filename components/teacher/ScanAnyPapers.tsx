// Scan from the Classwork tab: photograph answer sheets from any of the
// teacher's assignments in one pile. Each sheet's QR says which assignment and
// student it belongs to; the photos are sorted here and handed to that
// assignment's normal review-and-confirm screen. Nothing is graded here.
import React, { lazy, Suspense, useRef, useState } from "react";
import { loadScanPhoto } from "../../services/paperScanImage";
import { locateScanSheet, type LocatedSheet } from "../../services/paperScanService";
import { MAX_SCAN_BATCH } from "../../src/lib/paperScan/batch";
import { groupLocatedPhotos, type SortedPhoto } from "../../src/lib/paperScan/sortPhotos";
import "./ScanAnyPapers.css";

const PaperAssignmentWorkspace = lazy(() => import("./PaperAssignmentWorkspace"));

type Props = {
  userId: string;
  schoolName: string;
  schoolLogoUrl?: string | null;
  teacherName: string;
  onClose: () => void;
  onRecorded: () => void;
};
type Failed = { id: string; name: string; file: File; error: string };
const errorText = (e: unknown) => (e instanceof Error ? e.message : "This photo could not be read. Try again.");

export default function ScanAnyPapers(props: Props) {
  const [sorted, setSorted] = useState<SortedPhoto[]>([]);
  const [failed, setFailed] = useState<Failed[]>([]);
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState<{ assignmentId: string; files: File[] } | null>(null);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const upload = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const working = useRef(false);
  const groups = groupLocatedPhotos(sorted);

  const add = async (files: File[]) => {
    if (working.current || !files.length) return;
    working.current = true;
    try {
      let done = 0;
      for (const file of files) {
        setBusy(`Reading photo ${++done} of ${files.length}…`);
        try {
          const photo = await loadScanPhoto(file);
          const sheet: LocatedSheet = await locateScanSheet(photo.sheetId);
          setSorted((list) => list.some((item) => item.sheet.sheetId === sheet.sheetId)
            ? list : [...list, { id: crypto.randomUUID(), file, sheet }]);
        } catch (e) {
          setFailed((list) => [...list, { id: crypto.randomUUID(), name: file.name, file, error: errorText(e) }]);
        }
      }
    } finally { working.current = false; setBusy(""); }
  };
  const retry = (item: Failed) => {
    setFailed((list) => list.filter((other) => other.id !== item.id));
    void add([item.file]);
  };

  if (open)
    return (
      <Suspense fallback={<div role="status" className="sap-layer sap-opening">Opening review…</div>}>
        <PaperAssignmentWorkspace
          initialMode="scan" initialPhotos={open.files} assignmentId={open.assignmentId}
          userId={props.userId} schoolName={props.schoolName} schoolLogoUrl={props.schoolLogoUrl} teacherName={props.teacherName}
          onRecorded={props.onRecorded}
          onClose={() => {
            // The photos now live in that assignment's tray and on the server.
            setSorted((list) => list.filter((item) => item.sheet.assignmentId !== open.assignmentId));
            setReviewed((list) => [...list, open.assignmentId]);
            setOpen(null);
          }}
        />
      </Suspense>
    );

  return (
    <div className="sap-layer" role="dialog" aria-modal="true" aria-labelledby="sap-title">
      <div className="sap-panel">
        <header className="sap-head">
          <div>
            <span className="sap-eyebrow">Classwork</span>
            <h2 id="sap-title">Scan papers</h2>
            <p>Photograph answer sheets from any assignment. Each sheet's QR code sorts it to the right assignment and student.</p>
          </div>
          <button type="button" className="sap-close" aria-label="Close" onClick={props.onClose} disabled={!!busy}>×</button>
        </header>
        <div className="sap-actions">
          <button type="button" className="sap-button primary" disabled={!!busy} onClick={() => camera.current?.click()}>+ Take photo</button>
          <button type="button" className="sap-button" disabled={!!busy} onClick={() => upload.current?.click()}>+ Add photos</button>
          <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden
            onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ""; void add(files); }} />
          <input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
            onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ""; void add(files); }} />
        </div>
        {busy ? <p className="sap-status" role="status">{busy}</p> : null}
        {!groups.length && !failed.length && !busy ? (
          <p className="sap-empty">{reviewed.length ? "All sorted sheets have been opened for review. Add more photos, or close." : "No photos yet. Lay each sheet flat with its QR code and four corner squares in view."}</p>
        ) : null}
        {groups.map((group) => (
          <section key={group.assignmentId} className="sap-group">
            <div>
              <h3>{group.code ? `${group.code} · ` : ""}{group.title || "Assignment"}</h3>
              <p>{group.groupName ? `${group.groupName} · ` : ""}{group.photos.length} {group.photos.length === 1 ? "sheet" : "sheets"}</p>
              <ul>{group.photos.map((photo) => <li key={photo.id}>{photo.sheet.studentName || "Unnamed sheet"}{photo.sheet.pageCount > 1 ? ` · page ${photo.sheet.pageNumber}` : ""}</li>)}</ul>
              {group.photos.length > MAX_SCAN_BATCH ? <p className="sap-note">The first {MAX_SCAN_BATCH} open now. Scan the rest after confirming them.</p> : null}
            </div>
            <button type="button" className="sap-button primary" disabled={!!busy}
              onClick={() => setOpen({ assignmentId: group.assignmentId, files: group.photos.slice(0, MAX_SCAN_BATCH).map((photo) => photo.file) })}>
              Check and confirm {Math.min(group.photos.length, MAX_SCAN_BATCH)} →
            </button>
          </section>
        ))}
        {failed.length ? (
          <section className="sap-failed" aria-label="Photos that need another look">
            <h3>{failed.length} {failed.length === 1 ? "photo needs" : "photos need"} another look</h3>
            <ul>{failed.map((item) => (
              <li key={item.id}>
                <span><strong>{item.name}</strong> {item.error}</span>
                <span>
                  <button type="button" className="sap-link" disabled={!!busy} onClick={() => retry(item)}>Retry</button>
                  <button type="button" className="sap-link" disabled={!!busy} onClick={() => setFailed((list) => list.filter((other) => other.id !== item.id))}>Remove</button>
                </span>
              </li>
            ))}</ul>
          </section>
        ) : null}
        <p className="sap-foot">Marks are recorded only after you check and confirm each assignment. Photos stay on this device.</p>
      </div>
    </div>
  );
}
