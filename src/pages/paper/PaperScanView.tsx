import React, { useEffect, useRef, useState } from "react";
import { detectedAnswers, loadScanPhoto, rowPreviews } from "../../../services/paperScanImage";
import { MAX_SCAN_BATCH, runScanBatch } from "../../../src/lib/paperScan/batch";
import { fileSheet, type QuizBook } from "../../../src/lib/paperScan/filing";
import type { DetectedRow } from "../../../src/lib/paperScan/layout";
import {
  getPaperProgress,
  getPaperQuiz,
  getPaperSheet,
  LETTERS,
  listPaperClasses,
  listPaperQuizzes,
  listPaperResults,
  listPaperSheets,
  listPaperStudents,
  paperErrorMessage,
  quizStage,
  savePaperResult,
  scoreAnswers,
  type PaperAnswer,
  type PaperStudent,
} from "../../../services/paperQuizService";
import { buildPaperScanSheet } from "../../../services/paperQuizPrint";
import type { PaperNav } from "./PaperApp";
import { AnswerMarks, BubbleMeter, PenCircle } from "./PaperArt";

type ItemState = "reading" | "check" | "saving" | "saved" | "error";
interface ScanItem {
  key: string;
  /** What the teacher sees for this photo: "Your photo", or "Photo 2 of 5". Never the phone's file name. */
  fileName: string;
  /** A small picture of the photo, so a failed one can be recognised. */
  thumb?: string;
  state: ItemState;
  message?: string;
  /** The quiz this sheet was printed for. */
  book?: QuizBook;
  student?: PaperStudent;
  answers?: PaperAnswer[];
  detected?: DetectedRow[];
  previews?: string[];
  replaced?: boolean;
}

/** Rows the camera was not sure about. Clear marks and clean blanks are accepted as read. */
export const needsCheck = (row: DetectedRow) => row.state === "uncertain" || row.state === "multiple";

/** Loads a quiz with its class, students, sheets and marks. */
async function openQuizBook(quizId: string): Promise<QuizBook | null> {
  const quiz = await getPaperQuiz(quizId);
  if (!quiz) return null;
  const [classes, students, sheets, results] = await Promise.all([listPaperClasses(), listPaperStudents(quiz.classId), listPaperSheets(quiz.id), listPaperResults(quiz.id)]);
  return {
    quiz,
    className: classes.find((c) => c.id === quiz.classId)?.name ?? "",
    students: new Map(students.map((s) => [s.id, s])),
    sheets: new Map(sheets.map((s) => [s.id, s])),
    marked: new Set(results.map((r) => r.studentId)),
  };
}

/** A quiz with sheets still to mark, listed before any of its sheets is scanned. */
interface WaitingPile { quizId: string; title: string; className: string; printed: number; marked: number }

async function listWaitingPiles(): Promise<WaitingPile[]> {
  const [classes, quizzes, progress] = await Promise.all([listPaperClasses(), listPaperQuizzes(), getPaperProgress()]);
  const names = new Map(classes.map((c) => [c.id, c.name]));
  return quizzes
    .map((q) => ({ quizId: q.id, title: q.title, className: names.get(q.classId) ?? "", printed: progress.printed.get(q.id) ?? 0, marked: progress.marked.get(q.id) ?? 0 }))
    .filter((p) => quizStage(p.printed, p.marked).stage === "marking");
}

/**
 * Scans answer sheets. Opened from a quiz it shows that quiz's class; opened from the home page
 * (no quizId) it takes a mixed pile. Either way every sheet is filed by its own QR code.
 */
export default function PaperScanView({ quizId, nav }: { quizId?: string; nav: PaperNav }) {
  const [home, setHome] = useState<QuizBook | null | undefined>(undefined);
  const [piles, setPiles] = useState<WaitingPile[]>([]);
  // The quizzes opened so far. A ref, because a batch in progress must see a quiz opened by the photo before it.
  const books = useRef(new Map<string, QuizBook>());
  const [, redraw] = useState(0);
  const [items, setItems] = useState<ScanItem[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  const thumbs = useRef<string[]>([]);

  const open = async (id: string): Promise<QuizBook | null> => {
    const known = books.current.get(id);
    if (known) return known;
    const book = await openQuizBook(id);
    if (book) { books.current.set(id, book); redraw((n) => n + 1); }
    return book;
  };

  useEffect(() => {
    if (quizId) open(quizId).then(setHome).catch((e) => setError(paperErrorMessage(e)));
    // The piles only guide the teacher: scanning works without them.
    else listWaitingPiles().then(setPiles).catch(() => undefined);
    return () => { abort.current?.abort(); thumbs.current.forEach((url) => URL.revokeObjectURL(url)); thumbs.current = []; };
  }, [quizId]);

  if (quizId && home === undefined) return error ? <p className="pp-error">{error}</p> : <p className="pp-muted">Loading…</p>;
  if (quizId && !home) return <div className="pp-card"><p>This quiz was not found.</p><button className="pp-btn" onClick={() => nav.go({ name: "home" })}>Back</button></div>;

  const update = (key: string, patch: Partial<ScanItem>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const save = async (item: ScanItem, answers: PaperAnswer[]) => {
    if (!item.student || !item.book) return;
    update(item.key, { state: "saving", answers });
    try {
      await savePaperResult(item.book.quiz.id, item.student.id, answers, "scan");
      item.book.marked.add(item.student.id);
      update(item.key, { state: "saved", answers, message: undefined });
    } catch (e) {
      update(item.key, { state: "check", answers, message: paperErrorMessage(e) });
    }
  };

  const read = async (file: File, key: string, signal: AbortSignal) => {
    const photo = await loadScanPhoto(file, signal);
    const { book, sheet, student } = await fileSheet(photo.sheetId, books.current.values(), getPaperSheet, open);
    const { quiz } = book;
    const scanSheet = buildPaperScanSheet(quiz, sheet, student);
    const found = detectedAnswers(photo, scanSheet);
    const detected = quiz.questions.map((q) => found[q.id]);
    const answers = detected.map((row) => (row.state === "clear" ? row.choice : null));
    const previews = (() => { try { const p = rowPreviews(photo, scanSheet); return quiz.questions.map((q) => p[q.id]); } catch { return []; } })();
    const replaced = book.marked.has(student.id);
    const item: ScanItem = { key, fileName: student.fullName, state: "check", book, student, answers, detected, previews, replaced };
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

  const active = home ? [...home.students.values()].filter((s) => !s.removedAt) : [];
  const waiting = active.filter((s) => !home?.marked.has(s.id));
  // Every quiz still waiting, plus any quiz this pile has touched, with live counts.
  const trays: WaitingPile[] = [
    ...piles.map((p) => books.current.get(p.quizId) ?? p),
    ...[...books.current.values()].filter((b) => b !== home && !piles.some((p) => p.quizId === b.quiz.id)),
  ].map((t) => ("quiz" in t ? { quizId: t.quiz.id, title: t.quiz.title, className: t.className, printed: t.sheets.size, marked: [...t.sheets.values()].filter((s) => t.marked.has(s.studentId)).length } : t));
  const toCheck = items.filter((i) => i.state === "check");

  return (
    <div className="pp-stack">
      <button type="button" className="pp-back" onClick={() => nav.go(home ? { name: "quiz", id: home.quiz.id } : { name: "home" })}>‹ {home ? home.quiz.title : "Your desk"}</button>
      <section className="pp-card">
        <h1>{home ? "Scan answer sheets" : "Scan any sheet"}</h1>
        {!home && <p className="pp-scribble">Any class, any quiz, any order</p>}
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
        {home && active.length > 0 && <BubbleMeter done={active.length - waiting.length} total={active.length} label={`${active.length - waiting.length} of ${active.length} students marked`} />}
        <p className="pp-small" role="status">{home ? `${active.length - waiting.length} of ${active.length} marked` : ""}{home && toCheck.length ? " · " : ""}{toCheck.length ? `${toCheck.length} need${toCheck.length === 1 ? "s" : ""} a quick check` : ""}</p>
        {error && <p className="pp-error" role="alert">{error}</p>}
      </section>

      {trays.length > 0 && (
        <section className="pp-card">
          <h2>{home ? "Sheets from other quizzes" : "Where they go"}</h2>
          <ul className="pp-trays">
            {trays.map((t) => (
              <li key={t.quizId}>
                <p className="pp-label">{t.className}</p>
                <b>{t.title}</b>
                {t.printed > 0 && t.marked >= t.printed ? <span className="pp-stamp">Marked</span> : <span className="pp-pen">{t.printed - t.marked} left</span>}
                <BubbleMeter done={t.marked} total={t.printed} label={`${t.marked} of ${t.printed} sheets marked`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {items.map((item) => <ScanCard key={item.key} item={item} filed={item.book !== home} onSave={(answers) => void save(item, answers)} />)}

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

function ScanCard({ item, filed, onSave }: { item: ScanItem; filed: boolean; onSave: (answers: PaperAnswer[]) => void }) {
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

  if (!item.book) return null;
  const { quiz, className } = item.book;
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
          <p className="pp-label">{filed ? `${className} · ${quiz.title}` : "Name"}</p>
          <h2 style={{ margin: "0.1rem 0 0" }}>{item.student?.fullName}</h2>
        </div>
        <PenCircle className="is-big" label={`${sc.correct} out of ${sc.total}`}>{sc.correct}<small style={{ fontSize: "0.6em" }}>/{sc.total}</small></PenCircle>
      </div>
      <AnswerMarks keys={quiz.questions.map((q) => q.correct)} answers={answers} />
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
