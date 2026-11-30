import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { classReport, type ClassReport, type ReportScope } from "../../../../services/ieltsClassReportService";
import type { LearningAllocation } from "../../../../services/ieltsLearningService";
import { SKILLS, skillName, type TargetedTaskLike } from "../../../../services/ieltsTargetedCatalogue";
import {
  TRACKER_FILTERS, TRACKER_NOTE, defaultLesson, filterCounts, filterRows, lessonLabel, trackerLessons, trackerRows,
  type TrackerCell, type TrackerFilter, type TrackerStep,
} from "../../../lib/ieltsWorkTracker";

/** "Step 3 of 6" reads as "Step 3" in a narrow heading; the lesson menu already says how many steps there are. */
const short = (stepLabel: string) => stepLabel.replace(/ of \d+$/, "");

/**
 * "Who has what" (Visual & UX Bible 13.17): every student and every step of one lesson on one screen, so a teacher
 * can see what each student was given, what they have done and what is waiting, then give the next step.
 * One scoped read (the class report); nothing is written here.
 */
export default function IeltsWorkTracker({ schoolId, tasks, allocations, revision = 0, disabled = false, onGive, onAvailable }: {
  schoolId: string;
  tasks: TargetedTaskLike[];
  /** Recent targeted assignments, used only to link a cell to its saved assignment. */
  allocations: LearningAllocation[];
  /** Changes when work was just given, so the tracker reads again. */
  revision?: number;
  disabled?: boolean;
  onGive: (student: { id: string; name: string }, step: TrackerStep) => void;
  /** Tells the page whether the tracker could load, so the earlier list can stand in when it cannot. */
  onAvailable?: (ok: boolean) => void;
}) {
  const [report, setReport] = useState<ClassReport | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [retry, setRetry] = useState(0);
  const [scope, setScope] = useState("all");
  const [family, setFamily] = useState(""), [filter, setFilter] = useState<TrackerFilter>("all");
  const lessons = useMemo(() => trackerLessons(tasks), [tasks]);

  useEffect(() => { setReport(null); setScope("all"); setFamily(""); setFilter("all"); }, [schoolId]);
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
              <select value={scope} onChange={(e) => { setScope(e.target.value); setFilter("all"); }}>
                <option value="all">All students</option>
                {report.batches.length > 0 && <optgroup label="Course batches">{report.batches.map((b) => <option key={b.id} value={"batch:" + b.id}>{b.name}</option>)}</optgroup>}
                {report.classes.length > 0 && <optgroup label="Classes">{report.classes.map((c) => <option key={c} value={"class:" + c}>{c}</option>)}</optgroup>}
              </select>
            </label>
            <label>Lesson or series
              <select value={lesson.family} onChange={(e) => { setFamily(e.target.value); setFilter("all"); }}>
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
                    <th scope="col" className="is-sticky">Student</th>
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
                      <th scope="row" className="is-sticky"><span className="itn-wt-name">{r.name}</span>{r.className ? <span className="itn-cr-class">{r.className}</span> : null}</th>
                      {r.cells.map((c, i) => <td key={lesson.steps[i].code}>{cell(c, r, lesson.steps[i])}</td>)}
                      <td>
                        <div className="itn-wt-next">
                          <span className={r.given ? "itn-cr-done" : "itn-wt-quiet"}>{r.progress}</span>
                          {r.next
                            ? <button type="button" className="itn-wt-give" disabled={disabled} onClick={() => onGive({ id: r.id, name: r.name }, r.next!)} aria-label={`Give ${r.name} ${r.next.stepLabel ? r.next.stepLabel.toLowerCase() : "the next task"}: ${r.next.title}`}>Give {r.next.stepLabel ? short(r.next.stepLabel).toLowerCase() : "next task"}</button>
                            : <span className="itn-wt-quiet">All given</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="itn-cr-note">{TRACKER_NOTE}</p>
        </>
      )}
    </section>
  );
}
