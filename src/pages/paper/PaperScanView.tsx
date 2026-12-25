import React, { useEffect, useRef, useState } from "react";
import { detectedAnswers, loadScanPhoto, rowPreviews } from "../../../services/paperScanImage";
import { MAX_SCAN_BATCH, runScanBatch } from "../../../src/lib/paperScan/batch";
import type { DetectedRow } from "../../../src/lib/paperScan/layout";
import {
  getPaperQuiz,
  getPaperSheet,
  LETTERS,
  listPaperResults,
  listPaperSheets,
  listPaperStudents,
  paperErrorMessage,
  savePaperResult,
  scoreAnswers,
  type PaperAnswer,
  type PaperQuiz,
  type PaperSheet,
  type PaperStudent,
} from "../../../services/paperQuizService";
import { buildPaperScanSheet } from "../../../services/paperQuizPrint";
import type { PaperNav } from "./PaperApp";
import { BubbleMeter, PenCircle } from "./PaperArt";

type ItemState = "reading" | "check" | "saving" | "saved" | "error";
interface ScanItem {
  key: string;
  /** What the teacher sees for this photo: "Your photo", or "Photo 2 of 5". Never the phone's file name. */
  fileName: string;
  /** A small picture of the photo, so a failed one can be recognised. */
  thumb?: string;
  state: ItemState;
  message?: string;
  student?: PaperStudent;
  answers?: PaperAnswer[];
  detected?: DetectedRow[];
  previews?: string[];
  replaced?: boolean;
}

/** Rows the camera was not sure about. Clear marks and clean blanks are accepted as read. */
export const needsCheck = (row: DetectedRow) => row.state === "uncertain" || row.state === "multiple";

export default function PaperScanView({ quizId, nav }: { quizId: string; nav: PaperNav }) {
  const [quiz, setQuiz] = useState<PaperQuiz | null | undefined>(undefined);
  const [students, setStudents] = useState<Map<string, PaperStudent>>(new Map());
  const [sheets, setSheets] = useState<Map<string, PaperSheet>>(new Map());
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [items, setItems] = useState<ScanItem[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  const thumbs = useRef<string[]>([]);

  useEffect(() => {
    (async () => {
      const q = await getPaperQuiz(quizId);
      setQuiz(q);
      if (!q) return;
      const [st, sh, rs] = await Promise.all([listPaperStudents(q.classId), listPaperSheets(q.id), listPaperResults(q.id)]);
      setStudents(new Map(st.map((s) => [s.id, s])));
      setSheets(new Map(sh.map((s) => [s.id, s])));
      setMarked(new Set(rs.map((r) => r.studentId)));
    })().catch((e) => setError(paperErrorMessage(e)));
    return () => { abort.current?.abort(); thumbs.current.forEach((url) => URL.revokeObjectURL(url)); thumbs.current = []; };
  }, [quizId]);

  if (quiz === undefined) return error ? <p className="pp-error">{error}</p> : <p className="pp-muted">Loading…</p>;
  if (!quiz) return <div className="pp-card"><p>This quiz was not found.</p><button className="pp-btn" onClick={() => nav.go({ name: "home" })}>Back</button></div>;

  const update = (key: string, patch: Partial<ScanItem>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const save = async (item: ScanItem, answers: PaperAnswer[]) => {
    if (!item.student) return;
    update(item.key, { state: "saving", answers });
    try {
      await savePaperResult(quiz.id, item.student.id, answers, "scan");
      setMarked((m) => new Set(m).add(item.student!.id));
      update(item.key, { state: "saved", answers, message: undefined });
    } catch (e) {
      update(item.key, { state: "check", answers, message: paperErrorMessage(e) });
    }
  };

  const read = async (file: File, key: string, signal: AbortSignal) => {
    const photo = await loadScanPhoto(file, signal);
    let sheet = sheets.get(photo.sheetId);
    if (!sheet) {
      const other = await getPaperSheet(photo.sheetId);
      if (!other) throw new Error("This sheet was not printed from your account.");
      const otherQuiz = await getPaperQuiz(other.quizId);
      throw new Error(`This sheet belongs to another quiz${otherQuiz ? `: “${otherQuiz.title}”` : ""}.`);
    }
    const student = students.get(sheet.studentId);
    if (!student) throw new Error("The student on this sheet is no longer in the class.");
    if (sheet.layout.length !== quiz.questions.length || sheet.layout.some((n, i) => n !== quiz.questions[i].options.length))
      throw new Error("This sheet was printed for an older version of the quiz.");
    const scanSheet = buildPaperScanSheet(quiz, sheet, student);
    const found = detectedAnswers(photo, scanSheet);
    const detected = quiz.questions.map((q) => found[q.id]);
    const answers = detected.map((row) => (row.state === "clear" ? row.choice : null));
    const previews = (() => { try { const p = rowPreviews(photo, scanSheet); return quiz.questions.map((q) => p[q.id]); } catch { return []; } })();
    const replaced = marked.has(student.id);
    const item: ScanItem = { key, fileName: student.fullName, state: "check", student, answers, detected, previews, replaced };
    update(key, item);
    if (!detected.some(needsCheck)) await save(item, answers);
  };

  const pick = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const files = Array.from(fileList).slice(0, MAX_SCAN_BATCH);
    setError(fileList.length > MAX_SCAN_BATCH ? `Up to ${MAX_SCAN_BATCH} photos at a time. The first ${MAX_SCAN_BATCH} are being read.` : "");
    const batch = files.map((file, i) => ({ file, key: `${Date.now()}-${i}-${file.name}` }));
    const label = (i: number) => (files.length > 1 ? `Photo ${i + 1} of ${files.length}` : "Your photo");
    const thumb = (file: File) => { try { const url = URL.createObjectURL(file); thumbs.current.push(url); return url; } catch { return undefined; } };
    setItems((list) => [...batch.map(({ file, key }, i) => ({ key, fileName: label(i), thumb: thumb(file), state: "reading" as const })), ...list]);
    abort.current = new AbortController();
    setRunning(true);
    await runScanBatch(batch, ({ file, key }) => read(file, key, abort.current!.signal),
      ({ key }, e) => update(key, { state: "error", message: e instanceof Error ? e.message : "This photo could not be read. Try again." }),
      abort.current.signal);
    setRunning(false);
  };

  const active = [...students.values()].filter((s) => !s.removedAt);
  const waiting = active.filter((s) => !marked.has(s.id));
  const toCheck = items.filter((i) => i.state === "check");

  return (
    <div className="pp-stack">
      <button type="button" className="pp-back" onClick={() => nav.go({ name: "quiz", id: quiz.id })}>‹ {quiz.title}</button>
      <section className="pp-card">
        <h1>Scan answer sheets</h1>
        <p className="pp-muted">Lay each sheet flat in good light. Keep all four corner squares and the QR code in the photo. You can take one photo at a time or choose many from your gallery.</p>
        <div className="pp-print-options">
          <label className="pp-btn pp-btn-primary pp-file">
            Take a photo
            {/* accept must be exactly image/* here: the Android app only opens the camera for that value, and shows the gallery for anything else. */}
            <input type="file" accept="image/*" capture="environment" disabled={running} onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
          </label>
          <label className="pp-btn pp-file">
            Choose photos
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={running} onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
          </label>
          {running && <button type="button" className="pp-btn" onClick={() => abort.current?.abort()}>Stop</button>}
        </div>
        {active.length > 0 && <BubbleMeter done={marked.size} total={active.length} label={`${marked.size} of ${active.length} students marked`} />}
        <p className="pp-small" role="status">{marked.size} of {active.length} marked{toCheck.length ? ` · ${toCheck.length} need${toCheck.length === 1 ? "s" : ""} a quick check` : ""}</p>
        {error && <p className="pp-error" role="alert">{error}</p>}
      </section>

      {items.map((item) => <ScanCard key={item.key} item={item} quiz={quiz} onSave={(answers) => void save(item, answers)} />)}

      {waiting.length > 0 && items.length > 0 && (
        <section className="pp-card">
          <h2>Not scanned yet ({waiting.length})</h2>
          <p className="pp-muted">{waiting.map((s) => s.fullName).join(", ")}</p>
        </section>
      )}
    </div>
  );
}

/** Rows read as empty. They are saved as read, and shown so a missed faint mark can be put right. */
export const readAsBlank = (row: DetectedRow) => row.state === "blank";

function ScanCard({ item, quiz, onSave }: { item: ScanItem; quiz: PaperQuiz; onSave: (answers: PaperAnswer[]) => void }) {
  const [answers, setAnswers] = useState<PaperAnswer[]>(item.answers ?? []);
  useEffect(() => { if (item.answers) setAnswers(item.answers); }, [item.answers]);

  const photo = (
    <div className="pp-photo">
      {item.thumb && <img src={item.thumb} alt="" />}
      <b>{item.fileName}</b>
    </div>
  );
  if (item.state === "reading") return <section className="pp-card pp-scan pp-reading"><p className="pp-label">Reading the bubbles</p>{photo}</section>;
  if (item.state === "error") return <section className="pp-card pp-scan is-error"><p className="pp-label">Could not read this photo</p>{photo}<p className="pp-error">{item.message}</p></section>;

  const sc = scoreAnswers(quiz.questions, answers);
  const rows = (item.detected ?? []).map((row, i) => ({ row, i }));
  const flagged = rows.filter(({ row }) => needsCheck(row));
  const blanks = rows.filter(({ row }) => readAsBlank(row));
  const changed = item.state === "saved" && answers.some((a, i) => a !== (item.answers?.[i] ?? null));
  const rowLine = ({ row, i }: { row: DetectedRow; i: number }) => (
    <li key={i}>
      <span className="pp-qnum">{String(i + 1).padStart(2, "0")}</span>
      {item.previews?.[i] && <img src={item.previews[i]} alt={`Photo of question ${i + 1} bubbles`} />}
      <span className="pp-row-actions">
        {quiz.questions[i].options.map((_, k) => (
          <button key={k} type="button" aria-pressed={answers[i] === k} className={`pp-bubble${answers[i] === k ? " is-on" : ""}`}
            onClick={() => setAnswers(answers.map((a, j) => (j === i ? k : a)))}>{LETTERS[k]}</button>
        ))}
        <button type="button" aria-pressed={answers[i] === null} className={`pp-bubble pp-blank${answers[i] === null ? " is-on" : ""}`}
          onClick={() => setAnswers(answers.map((a, j) => (j === i ? null : a)))}>Blank</button>
      </span>
      {needsCheck(row) && <span className="pp-small pp-muted">{row.state === "multiple" ? "More than one bubble filled" : "Faint mark"}</span>}
    </li>
  );
  return (
    <section className={`pp-card pp-scan${item.state === "saved" ? " is-saved" : ""}`}>
      <div className="pp-title-row">
        <div>
          <p className="pp-label">Name</p>
          <h2 style={{ margin: "0.1rem 0 0" }}>{item.student?.fullName}</h2>
        </div>
        <PenCircle className="is-big" label={`${sc.correct} out of ${sc.total}`}>{sc.correct}<small style={{ fontSize: "0.6em" }}>/{sc.total}</small></PenCircle>
      </div>
      {item.state === "saved" && <p><span className="pp-stamp">Saved</span>{item.replaced ? <span className="pp-small pp-muted"> · replaced the earlier mark</span> : null}</p>}
      {item.state === "saving" && <p className="pp-muted">Saving…</p>}
      {item.state === "check" && (
        <>
          <p className="pp-note">{flagged.length ? `Check ${flagged.length} question${flagged.length === 1 ? "" : "s"} the camera was not sure about, then save.` : "Ready to save."}</p>
          <ol className="pp-check">{flagged.map(rowLine)}</ol>
        </>
      )}
      {(item.state === "check" || item.state === "saved") && blanks.length > 0 && (
        <details className="pp-blanks" open={blanks.length <= 6}>
          <summary>Read as blank: {blanks.map(({ i }) => `Q${i + 1}`).join(", ")}</summary>
          <p className="pp-small pp-muted">If the photo shows an answer the camera missed, tap its letter.</p>
          <ol className="pp-check">{blanks.map(rowLine)}</ol>
        </details>
      )}
      {item.message && item.state !== "saving" && <p className="pp-error">{item.message}</p>}
      {item.state === "check" && <button type="button" className="pp-btn pp-btn-primary" onClick={() => onSave(answers)}>Save marks</button>}
      {changed && <button type="button" className="pp-btn pp-btn-primary" onClick={() => onSave(answers)}>Save correction</button>}
    </section>
  );
}
