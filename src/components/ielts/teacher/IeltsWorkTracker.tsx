import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { classReport, type ClassReport, type ReportScope } from "../../../../services/ieltsClassReportService";
import { assignLearningToMany, type AssignManyResult, type LearningAllocation } from "../../../../services/ieltsLearningService";
import { notifyIeltsStudents, type IeltsEmailQueued } from "../../../../services/ieltsEmailService";
import { IeltsEmailOptions, IeltsEmailStatusLine } from "../IeltsEmailControls";
import { SKILLS, skillName, type TargetedTaskLike } from "../../../../services/ieltsTargetedCatalogue";
import {
  ASSIGN_DEFAULT_NOTE, ASSIGN_MAX_STEPS, ASSIGN_MAX_STUDENTS, TRACKER_FILTERS, TRACKER_NOTE, assignSummary, defaultLesson, filterCounts, filterRows,
  lessonLabel, newForStep, noteProblem, stepNote, trackerLessons, trackerRows,
  type TrackerCell, type TrackerFilter, type TrackerStep,
} from "../../../lib/ieltsWorkTracker";

/** "Step 3 of 6" reads as "Step 3" in a narrow heading; the lesson menu already says how many steps there are. */
const short = (stepLabel: string) => stepLabel.replace(/ of \d+$/, "");

/**
 * "Who has what" (Visual & UX Bible 13.17): every student and every step of one lesson on one screen, so a teacher
 * can see what each student was given, what they have done and what is waiting, then give the next steps.
 * One scoped read (the class report). "Give work" (13.18) sends one request for the ticked students and steps; the
 * server checks every one of them as it would a single assignment (Diagnostic Bible 15F).
 */
export default function IeltsWorkTracker({ schoolId, tasks, allocations, revision = 0, disabled = false, onAssigned, onAvailable }: {
  schoolId: string;
  tasks: TargetedTaskLike[];
  /** Recent targeted assignments, used only to link a cell to its saved assignment. */
  allocations: LearningAllocation[];
  /** Changes when work was just given, so the tracker reads again. */
  revision?: number;
  disabled?: boolean;
  /** Work was just given: the page reads its own lists again. */
  onAssigned?: () => void;
  /** Tells the page whether the tracker could load, so the earlier list can stand in when it cannot. */
  onAvailable?: (ok: boolean) => void;
}) {
  const [report, setReport] = useState<ClassReport | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [retry, setRetry] = useState(0);
  const [scope, setScope] = useState("all");
  const [family, setFamily] = useState(""), [filter, setFilter] = useState<TrackerFilter>("all");
  const lessons = useMemo(() => trackerLessons(tasks), [tasks]);
  // Give work: the ticked students and steps, an optional note, and what the server says will happen.
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set()), [steps, setSteps] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState(""), [emailOn, setEmailOn] = useState(true);
  const [plan, setPlan] = useState<AssignManyResult | null>(null), [planError, setPlanError] = useState("");
  const [sending, setSending] = useState(false), [sendError, setSendError] = useState(""), [done, setDone] = useState<string[] | null>(null);
  const [emailQueued, setEmailQueued] = useState<IeltsEmailQueued | null>(null), [emailError, setEmailError] = useState("");
  const request = useRef(crypto.randomUUID()), panel = useRef<HTMLDivElement>(null);

  useEffect(() => { setReport(null); setScope("all"); setFamily(""); setFilter("all"); setPicked(new Set()); setSteps(new Set()); setDone(null); }, [schoolId]);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    const at = scope.indexOf(":");
    const kind = (at < 0 ? "all" : scope.slice(0, at)) as ReportScope;
    classReport(schoolId, kind, at < 0 ? null : scope.slice(at + 1))
      .then((r) => { if (alive) { setReport(r); onAvailable?.(true); } })
      .catch((e) => { if (alive) { setError(e instanceof Error ? e.message : "This list could not be opened just now."); onAvailable?.(false); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // onAvailable is a notification only; it must not restart the read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, scope, revision, retry]);

  const students = report?.students ?? [];
  const chosen = family || defaultLesson(lessons, students);
  const lesson = lessons.find((l) => l.family === chosen) ?? lessons[0];
  const now = useMemo(() => Date.now(), [report]);
  const rows = useMemo(() => trackerRows(students, lesson, now), [students, lesson, now]);
  const counts = useMemo(() => filterCounts(rows), [rows]);
  const shown = filterRows(rows, filter);
  const links = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of allocations) if (a.student_id && a.task_code && !map.has(a.student_id + "|" + a.task_code)) map.set(a.student_id + "|" + a.task_code, a.id);
    return map;
  }, [allocations]);

  const names = useMemo(() => new Map(students.map((s) => [s.id, s.name])), [students]);
  const stepCodes = useMemo(() => (lesson ? lesson.steps.filter((s) => steps.has(s.code)).map((s) => s.code) : []), [lesson, steps]);
  const pickedIds = useMemo(() => rows.filter((r) => picked.has(r.id)).map((r) => r.id), [rows, picked]);
  const noteIssue = noteProblem(note);
  const tooMany = pickedIds.length > ASSIGN_MAX_STUDENTS ? `Choose up to ${ASSIGN_MAX_STUDENTS} students at a time.` : stepCodes.length > ASSIGN_MAX_STEPS ? `Choose up to ${ASSIGN_MAX_STEPS} tasks at a time.` : "";
  const ready = pickedIds.length > 0 && stepCodes.length > 0 && !tooMany;
  // Ask the server what this choice would do. Nothing is written by this check.
  useEffect(() => {
    setPlan(null); setPlanError("");
    if (!ready) return;
    let alive = true;
    const timer = setTimeout(() => {
      assignLearningToMany(schoolId, pickedIds, stepCodes, "", crypto.randomUUID(), true)
        .then((r) => { if (alive) setPlan(r); })
        .catch((e) => { if (alive) setPlanError(e instanceof Error ? e.message : "This choice could not be checked just now."); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [schoolId, ready, pickedIds, stepCodes]);
  const choose = (ids: Iterable<string>, codes: Iterable<string>) => { setPicked(new Set(ids)); setSteps(new Set(codes)); setDone(null); setSendError(""); request.current = crypto.randomUUID(); };
  const toggle = (set: ReadonlySet<string>, id: string) => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; };
  const give = (student: string, step: TrackerStep) => {
    choose([student], [step.code]);
    panel.current?.scrollIntoView?.({ block: "nearest" });
    panel.current?.focus?.({ preventScroll: true });
  };
  async function send() {
    if (!plan?.assigned.length || sending || noteIssue) return;
    setSending(true); setSendError(""); setEmailQueued(null); setEmailError("");
    try {
      const result = await assignLearningToMany(schoolId, pickedIds, stepCodes, note, request.current);
      setDone(assignSummary(result, names, true));
      const ids = result.assigned.map((a) => a.id).filter((id): id is string => !!id);
      if (emailOn && ids.length) notifyIeltsStudents("targeted_assigned", ids).then(setEmailQueued)
        .catch(() => setEmailError("The tasks are assigned, but the email could not be queued. Students will still see them on their IELTS home."));
      setPicked(new Set()); setSteps(new Set()); setNote(""); request.current = crypto.randomUUID();
      onAssigned?.();
    } catch (e) {
      setSendError((e instanceof Error ? e.message : "The tasks could not be assigned.") + " Nothing was assigned. Your choice is kept, so you can try again.");
    } finally { setSending(false); }
  }
  const shownIds = shown.map((r) => r.id), allShownPicked = shownIds.length > 0 && shownIds.every((id) => picked.has(id));
  const planLines = plan ? assignSummary(plan, names, false) : [];

  const cell = (c: TrackerCell, student: { id: string; name: string }, step: TrackerStep) => {
    const what = `${student.name} · ${[step.displayCode, step.title].filter(Boolean).join(" · ")} · ${c.label}`;
    const body = <>{c.text}{c.sub ? <small className="itn-cr-booksub">{c.sub}</small> : null}</>;
    const tone = c.state === "none" ? "none" : c.toReview ? "waiting" : c.state;
    const id = c.state === "none" ? undefined : links.get(student.id + "|" + step.code);
    // The app's Link is a button that takes only a class, so the full wording travels inside it for screen readers.
    return id
      ? <span title={what + " · open this assignment"}><Link className={"itn-cr-cell itn-wt-link is-" + tone} to={"/ielts/practice/targeted/" + id}>{body}<span className="isn-sr-only"> · {what} · open this assignment</span></Link></span>
      : <span className={"itn-cr-cell is-" + tone} title={what}>{c.state === "none" ? <><span aria-hidden="true">·</span><span className="isn-sr-only">Not given</span></> : body}</span>;
  };

  return (
    <section className="il-card itn-wt" aria-labelledby="itn-wt-title">
      <div className="itn-cr-head">
        <div>
          <h3 id="itn-wt-title">Who has what</h3>
          <p className="itn-cr-sub">Each student and each step of one lesson: what was given, what is done and what is waiting for you.</p>
        </div>
        <div className="itn-cr-actions">
          <button type="button" className="itn-sd-btn" disabled={loading} onClick={() => setRetry((n) => n + 1)}>{loading && report ? "Refreshing…" : "Refresh"}</button>
        </div>
      </div>
      {error && (
        <p className="isn-waiting" role="alert">{error} <button type="button" className="il-inline-link" onClick={() => setRetry((n) => n + 1)}>Try again</button></p>
      )}
      {!report && loading && <p role="status">Loading who has what…</p>}
      {report && !lessons.length && <p className="isn-waiting">No targeted practice is published for your school yet.</p>}
      {report && lesson && (
        <>
          <div className="itn-cr-controls">
            <label>Students
              <select value={scope} onChange={(e) => { setScope(e.target.value); setFilter("all"); choose([], []); }}>
                <option value="all">All students</option>
                {report.batches.length > 0 && <optgroup label="Course batches">{report.batches.map((b) => <option key={b.id} value={"batch:" + b.id}>{b.name}</option>)}</optgroup>}
                {report.classes.length > 0 && <optgroup label="Classes">{report.classes.map((c) => <option key={c} value={"class:" + c}>{c}</option>)}</optgroup>}
              </select>
            </label>
            <label>Lesson or series
              <select value={lesson.family} onChange={(e) => { setFamily(e.target.value); setFilter("all"); choose(picked, []); }}>
                {SKILLS.filter((s) => lessons.some((l) => l.skill === s)).map((s) => (
                  <optgroup key={s} label={skillName(s)}>
                    {lessons.filter((l) => l.skill === s).map((l) => <option key={l.family} value={l.family}>{l.name} · {l.steps.length} {l.steps.length === 1 ? "task" : l.steps[0].stepLabel ? "steps" : "tasks"}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          <div className="itn-segmented" role="group" aria-label="Show students">
            {TRACKER_FILTERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label} <span className="itn-wt-count">{counts[f.id]}</span></button>
            ))}
          </div>
          {!students.length ? (
            <p className="isn-waiting">No students here yet.</p>
          ) : !shown.length ? (
            <p className="isn-waiting">No students match this filter in {lessonLabel(lesson)}.</p>
          ) : (
            <div className="itn-cr-scroll" role="region" aria-label={`${lessonLabel(lesson)}: each student's steps`} tabIndex={0}>
              <table className="itn-cr-grid itn-wt-grid">
                <caption className="isn-sr-only">{lessonLabel(lesson)}: one row per student, one column per step.</caption>
                <thead>
                  <tr>
                    <th scope="col" className="is-sticky">
                      <label className="itn-wt-pick"><input type="checkbox" checked={allShownPicked} disabled={disabled || sending}
                        onChange={() => { const next = new Set(picked); for (const id of shownIds) { if (allShownPicked) next.delete(id); else next.add(id); } setPicked(next); setDone(null); request.current = crypto.randomUUID(); }}
                        aria-label={allShownPicked ? "Untick every student shown" : "Tick every student shown"} /><span>Student</span></label>
                    </th>
                    {lesson.steps.map((s) => (
                      <th key={s.code} scope="col" title={s.title}>
                        <span className="itn-cr-colskill">{[short(s.stepLabel), s.displayCode].filter(Boolean).join(" · ") || skillName(lesson.skill)}</span>
                        <span className="itn-cr-coltitle">{s.title}</span>
                      </th>
                    ))}
                    <th scope="col">Progress and next step</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <th scope="row" className="is-sticky">
                        <label className="itn-wt-pick"><input type="checkbox" checked={picked.has(r.id)} disabled={disabled || sending}
                          onChange={() => { setPicked(toggle(picked, r.id)); setDone(null); request.current = crypto.randomUUID(); }} aria-label={`Tick ${r.name}`} />
                          <span><span className="itn-wt-name">{r.name}</span>{r.className ? <span className="itn-cr-class">{r.className}</span> : null}</span></label>
                      </th>
                      {r.cells.map((c, i) => <td key={lesson.steps[i].code}>{cell(c, r, lesson.steps[i])}</td>)}
                      <td>
                        <div className="itn-wt-next">
                          <span className={r.given ? "itn-cr-done" : "itn-wt-quiet"}>{r.progress}</span>
                          {r.next
                            ? <button type="button" className="itn-wt-give" disabled={disabled || sending} onClick={() => give(r.id, r.next!)} aria-label={`Give ${r.name} ${r.next.stepLabel ? r.next.stepLabel.toLowerCase() : "the next task"}: ${r.next.title}`}>Give {r.next.stepLabel ? short(r.next.stepLabel).toLowerCase() : "next task"}</button>
                            : <span className="itn-wt-quiet">All given</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="itn-wt-assign" ref={panel} tabIndex={-1} role="group" aria-labelledby="itn-wt-assign-title">
            <h4 id="itn-wt-assign-title">Give work</h4>
            {done && (
              <div className="itn-wt-done" role="status">
                {done.map((line) => <p key={line}>{line}</p>)}
                <IeltsEmailStatusLine queued={emailQueued} error={emailError} />
              </div>
            )}
            <p className="itn-wt-who">
              {pickedIds.length
                ? <><strong>{pickedIds.length} {pickedIds.length === 1 ? "student" : "students"} ticked:</strong> {pickedIds.slice(0, 4).map((id) => names.get(id)).join(", ")}{pickedIds.length > 4 ? ` and ${pickedIds.length - 4} more` : ""}. <button type="button" className="itn-wt-ghost" onClick={() => choose([], steps)}>Untick all</button></>
                : "Tick students in the list above, or use a Give button on a student's row. Then choose the steps."}
            </p>
            <div className="itn-wt-steps" role="group" aria-label={`Steps of ${lessonLabel(lesson)} to give`}>
              {lesson.steps.map((s, i) => {
                const hint = stepNote(newForStep(rows, picked, i));
                return (
                  <button key={s.code} type="button" className="itn-wt-step" aria-pressed={steps.has(s.code)} disabled={disabled || sending}
                    onClick={() => { setSteps(toggle(steps, s.code)); setDone(null); request.current = crypto.randomUUID(); }}>
                    <span className="itn-wt-step-name">{[short(s.stepLabel), s.displayCode].filter(Boolean).join(" · ") || skillName(lesson.skill)}</span>
                    <span className="itn-wt-step-title">{s.title}</span>
                    {hint ? <span className="itn-wt-quiet">{hint}</span> : null}
                  </button>
                );
              })}
            </div>
            {lesson.steps.length > 1 && lesson.steps.length <= ASSIGN_MAX_STEPS && (
              <p><button type="button" className="itn-wt-ghost" disabled={disabled || sending}
                onClick={() => { setSteps(stepCodes.length === lesson.steps.length ? new Set() : new Set(lesson.steps.map((s) => s.code))); setDone(null); request.current = crypto.randomUUID(); }}>
                {stepCodes.length === lesson.steps.length ? "Clear the steps" : `Choose all ${lesson.steps.length} ${lesson.steps[0].stepLabel ? "steps" : "tasks"}`}</button></p>
            )}
            <label className="itn-wt-note">Note to students (optional)
              <textarea rows={2} maxLength={1200} value={note} disabled={disabled || sending} onChange={(e) => setNote(e.target.value)} placeholder={`Leave empty to send: ${ASSIGN_DEFAULT_NOTE}`} />
            </label>
            {noteIssue && <p className="isn-waiting" role="alert">{noteIssue}</p>}
            <IeltsEmailOptions email={emailOn} onEmail={setEmailOn} label="Email these students about their new tasks" />
            <div className="itn-wt-plan" role="status" aria-live="polite">
              {tooMany ? <p>{tooMany}</p> : planError ? <p>{planError}</p> : ready && !plan ? <p>Checking this choice…</p> : planLines.map((line) => <p key={line}>{line}</p>)}
            </div>
            <button type="button" className="itn-wt-send" disabled={disabled || sending || !plan?.assigned.length || !!noteIssue || !!tooMany} onClick={() => void send()}>
              {sending ? "Assigning…" : plan?.assigned.length ? `Assign ${plan.assigned.length} ${plan.assigned.length === 1 ? "task" : "tasks"}` : "Assign"}
            </button>
            {sendError && <p className="isn-waiting" role="alert">{sendError}</p>}
          </div>
          <p className="itn-cr-note">{TRACKER_NOTE}</p>
        </>
      )}
    </section>
  );
}
