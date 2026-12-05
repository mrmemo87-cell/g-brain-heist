import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  COURSE_PROGRESS_NOTE, QUIET_DAYS, TIMELINE_NOTE, TIMELINE_SKILLS, classSummary, courseProgress, daysSinceUnit, isQuiet, lastUnitAt,
  mainMock, mockText, skillTimeline, startedCourse, taskResultText, taskSummary, timelineDots, trackDone, trackUnits, unitHistory, unitState,
  type CourseProgress, type CourseUnit, type ProgressStudent, type TimelineSkill,
} from "../../../../services/ieltsCourseProgressService";
import {
  MOCK_SKILLS, classReport, mockGroupTitle, mockSectionCell, type ClassReport, type ReportScope,
} from "../../../../services/ieltsClassReportService";
import { DISPLAY_DATE, displayDateLocale } from "../../../utils/displayDate";
import "../../../styles/ielts-course-progress.css";

/**
 * Course progress and results over time (Visual & UX Bible 13.17; Diagnostic Bible 2.8.2 section 15.1A).
 * Class view: one row per student with every course unit as a square, task results, last unit and the open computer
 * mock. Student view: results over time per skill (facts only: first and latest, never "improving"), mock tests and
 * the units the student finished with each task's result. Read-only.
 */
const SKILL: Record<string, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking", vocabulary: "Vocabulary" };
const fmt = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString(displayDateLocale(), DISPLAY_DATE) : "—");
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const studentParam = () => new URLSearchParams(window.location.search).get("progressStudent") ?? "";

function Squares({ student, units, label }: { student: ProgressStudent; units: CourseUnit[]; label: string }) {
  return (
    <div className="icp-squares" role="img" aria-label={label}>
      {units.map((u) => {
        const s = unitState(student, u.id);
        const word = s.state === "done" ? `done ${fmt(s.at)}` : s.state === "started" ? `started ${fmt(s.at)}` : "not started";
        return <span key={u.id} className={"icp-sq is-" + s.state} title={`${u.position}. ${u.title} · ${word}`} />;
      })}
    </div>
  );
}

function ClassView({ data, now, onOpen }: { data: CourseProgress; now: number; onOpen: (id: string) => void }) {
  const sum = classSummary(data, now);
  const main = trackUnits(data.units, "main"), vocab = trackUnits(data.units, "vocabulary");
  return (
    <>
      <section className="icp-tiles" aria-label="Summary">
        <div className="icp-tile"><span>Main path, average</span><strong>{sum.avgMain} of {sum.mainTotal} units</strong>
          <small className={sum.unitsThisWeek ? "is-good" : ""}>{plural(sum.unitsThisWeek, "unit")} finished in the last 7 days</small></div>
        <div className="icp-tile"><span>Active in the last 7 days</span><strong>{sum.active} of {sum.students}</strong>
          <small>finished at least one unit{sum.notStarted ? ` · ${sum.notStarted} not started the course` : ""}</small></div>
        <div className="icp-tile"><span>No new unit</span><strong className={sum.quiet ? "is-warn" : ""}>{plural(sum.quiet, "student")}</strong>
          <small>no unit finished for {QUIET_DAYS}+ days</small></div>
        <div className="icp-tile"><span>{sum.mockTitle ?? "Computer mock"}</span><strong>{sum.mockDone} of {sum.students} done</strong>
          <small>{sum.mockNotStarted} not started · {sum.mockStarted} started</small></div>
      </section>

      {data.students.length === 0 ? (
        <p className="icp-empty">No students in this group yet.</p>
      ) : (
        <section className="icp-table-wrap" aria-label="Students">
          <table className="icp-table">
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Main path · {main.length} units</th>
                {vocab.length > 0 && <th scope="col">Vocabulary · {vocab.length}</th>}
                <th scope="col">Unit tasks</th>
                <th scope="col">Last unit</th>
                <th scope="col">{sum.mockTitle ?? "Computer mock"}</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((s) => {
                const m = trackDone(s, data.units, "main"), v = trackDone(s, data.units, "vocabulary");
                const t = taskSummary(s, data.units);
                const mock = mainMock(s);
                const days = daysSinceUnit(s, now);
                return (
                  <tr key={s.id}>
                    <th scope="row">
                      <button type="button" className="icp-name" onClick={() => onOpen(s.id)}>{s.name}</button>
                      <span>{s.class_name ? `Class ${s.class_name} · ` : ""}{m.done} of {m.total} units</span>
                    </th>
                    <td><Squares student={s} units={main} label={`Main path: ${m.done} of ${m.total} units done`} /></td>
                    {vocab.length > 0 && <td><Squares student={s} units={vocab} label={`Vocabulary: ${v.done} of ${v.total} units done`} /></td>}
                    <td>
                      <strong>{t.done ? plural(t.done, "task") + " done" : "—"}</strong>
                      <small className={t.waiting ? "is-warn" : ""}>
                        {t.waiting ? `${t.waiting} waiting for your review` : t.latest ? `Latest: ${SKILL[t.latest.skill] ?? t.latest.skill} ${taskResultText(t.latest)}` : ""}
                      </small>
                    </td>
                    <td>
                      <strong>{startedCourse(s) ? fmt(lastUnitAt(s)) : "Not started"}</strong>
                      {isQuiet(s, now) && <small className="is-warn">No new unit for {days} days</small>}
                    </td>
                    <td><span className={"icp-chip is-" + (mock?.state ?? "none")}>{mockText(mock)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      <div className="icp-legend">
        <span><i className="icp-sq is-done" aria-hidden="true" />Unit done</span>
        <span><i className="icp-sq is-started" aria-hidden="true" />Started, not finished</span>
        <span><i className="icp-sq is-todo" aria-hidden="true" />Not started</span>
        <span>Hover a square for the unit and its date. Open a student to see every unit and result.</span>
      </div>
    </>
  );
}

function SkillCard({ student, skill, since }: { student: ProgressStudent; skill: TimelineSkill; since: number | null }) {
  const all = skillTimeline(student, skill);
  const points = since ? all.points.filter((p) => new Date(p.date).getTime() >= since) : all.points;
  const tl = since ? { ...all, points, ...(() => { const f = points.filter((p) => !p.repeat); return { first: f[0] ?? null, last: f.at(-1) ?? null }; })() } : all;
  const summary = !tl.first ? "No results yet" : tl.first === tl.last ? `One result: ${tl.first.text}` : `First ${tl.first.text} · latest ${tl.last!.text}`;
  const dots = timelineDots(points, all.basis);
  return (
    <article className="icp-skill">
      <header><h3>{SKILL[skill]}</h3><span className="icp-chip is-none">{plural(points.length, "result")}</span></header>
      <p className="icp-skill-fact">{summary}</p>
      <svg viewBox="0 0 260 90" role="img" aria-label={`${SKILL[skill]}: ${points.map((p) => p.text).join(", ") || "no results"}`}>
        <line x1="0" y1="86" x2="260" y2="86" className="icp-axis" />
        {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r="5" className={d.repeat ? "icp-dot is-repeat" : "icp-dot"}><title>{`${fmt(d.date)} · ${d.title} · ${d.text}${d.label ? " · " + d.label : ""}${d.repeat ? " · repeat (practice)" : ""}`}</title></circle>)}
      </svg>
      <p className="icp-skill-list">{points.length ? points.map((p) => p.text + (p.repeat ? " (repeat)" : "")).join(" · ") : "Nothing yet in this period."}</p>
      <p className="icp-skill-basis">{all.basis === "marks" ? "Marks on each task (correct out of total)" : "Bands the teacher confirmed"}</p>
    </article>
  );
}

function StudentView({ data, student, schoolId, now, onBack }: { data: CourseProgress; student: ProgressStudent; schoolId: string; now: number; onBack: () => void }) {
  const [range, setRange] = useState<"all" | "4w">("all");
  const [mocks, setMocks] = useState<ClassReport | null>(null);
  const [mockError, setMockError] = useState(false);
  useEffect(() => {
    let alive = true;
    classReport(schoolId, data.scope.kind, data.scope.kind === "all" ? null : data.scope.value)
      .then((r) => { if (alive) setMocks(r); }).catch(() => { if (alive) setMockError(true); });
    return () => { alive = false; };
  }, [schoolId, data.scope.kind, data.scope.value]);
  const m = trackDone(student, data.units, "main"), v = trackDone(student, data.units, "vocabulary");
  const history = unitHistory(student, data.units);
  const firstSeen = student.units.map((u) => u.viewed_at).filter(Boolean).sort()[0] ?? null;
  const since = range === "4w" ? now - 28 * 86_400_000 : null;
  const t = taskSummary(student, data.units);
  const bands = student.results.filter((r) => r.band != null).length;
  const markbook = mocks?.students.find((s) => s.id === student.id)?.markbook?.mocks ?? [];
  return (
    <section className="icp-student" aria-labelledby="icp-student-name">
      <button type="button" className="itn-see-all" onClick={onBack}>← Course progress</button>
      <header className="icp-head">
        <div>
          <p className="isn-eyebrow">Student progress</p>
          <h2 id="icp-student-name">{student.name}</h2>
          <p className="itn-cr-sub">
            {student.class_name ? `Class ${student.class_name} · ` : ""}{firstSeen ? `started ${fmt(firstSeen)} · ` : "not started the course · "}
            {m.done} of {m.total} units{lastUnitAt(student) ? ` · last unit ${fmt(lastUnitAt(student))}` : ""}
          </p>
        </div>
        <div className="itn-segmented" role="group" aria-label="Time range">
          <button type="button" aria-pressed={range === "4w"} onClick={() => setRange("4w")}>Last 4 weeks</button>
          <button type="button" aria-pressed={range === "all"} onClick={() => setRange("all")}>Since the start</button>
        </div>
      </header>

      <section className="icp-facts" aria-label="At a glance">
        <p>{plural(m.done, "main unit")} and {plural(v.done, "vocabulary unit")} finished · {plural(t.done, "course task")} done · {plural(bands, "teacher-confirmed band")}</p>
        <div>
          <span className="icp-chip is-none">{plural(student.results.filter((r) => r.raw != null).length, "marked task")}</span>
          {t.waiting > 0 && <span className="icp-chip is-in_progress">{t.waiting} waiting for your review</span>}
          {isQuiet(student, now) && <span className="icp-chip is-not_started">No new unit for {daysSinceUnit(student, now)} days</span>}
        </div>
      </section>

      <section className="icp-skills" aria-label="Results over time">
        {TIMELINE_SKILLS.map((k) => <SkillCard key={k} student={student} skill={k} since={since} />)}
      </section>
      <p className="icp-note">{TIMELINE_NOTE}</p>

      <section className="icp-card" aria-labelledby="icp-mocks">
        <h3 id="icp-mocks">Mock tests</h3>
        {mockError ? <p className="icp-empty">Mock results could not load just now.</p>
          : !mocks ? <p className="icp-empty" role="status">Loading mock results…</p>
          : markbook.length === 0 ? <p className="icp-empty">No mock tests yet{mainMock(student) ? ` · ${mainMock(student)!.title}: not started` : ""}.</p>
          : (
            <div className="icp-table-wrap">
              <table className="icp-table is-compact">
                <thead><tr><th scope="col">Mock</th>{MOCK_SKILLS.map((k) => <th key={k} scope="col">{SKILL[k]}</th>)}</tr></thead>
                <tbody>
                  {markbook.map((mk) => (
                    <tr key={mk.key}>
                      <th scope="row"><strong>{mockGroupTitle(mk)}</strong>{mk.delivery === "computer" && <span>{fmt(mk.sat_on)}</span>}{mk.practice && <span>practice (repeat)</span>}</th>
                      {MOCK_SKILLS.map((k) => { const c = mockSectionCell(mk.sections[k], k, mk); return <td key={k} title={c.title}><strong>{c.text}</strong>{c.sub && <small>{c.sub}</small>}</td>; })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        <p className="icp-note">Mock marks are out of 40. Ranges are indicative, not official (confidence: low).</p>
      </section>

      <section className="icp-card" aria-labelledby="icp-units">
        <div className="icp-card-head"><h3 id="icp-units">Course units, newest first</h3><span>{m.done} of {m.total} main · {v.done} of {v.total} vocabulary</span></div>
        {history.length === 0 ? <p className="icp-empty">No units opened yet.</p> : (
          <ul className="icp-units">
            {history.map((h) => (
              <li key={h.unit.id}>
                <span className="icp-unit-date">{h.done_at ? fmt(h.done_at) : "Started"}</span>
                <strong>{h.unit.track === "vocabulary" ? `${h.unit.title} (vocabulary)` : `${h.unit.position}. ${h.unit.title}`}</strong>
                <span>{h.tasks.length ? h.tasks.map((x) => `${SKILL[x.skill] ?? x.skill} ${taskResultText(x)}`).join(" · ") : h.done_at ? "Done" : "Lesson opened, no task yet"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="icp-note">{COURSE_PROGRESS_NOTE}</p>
    </section>
  );
}

export default function IeltsCourseProgress({ schoolId, schoolName, onClose }: { schoolId: string; schoolName?: string; onClose: () => void }) {
  const [data, setData] = useState<CourseProgress | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState<ReportScope>("all");
  const [value, setValue] = useState("");
  const [studentId, setStudentId] = useState(studentParam);
  const now = useMemo(() => Date.now(), [data]);

  const load = useCallback(async (s: ReportScope, v: string) => {
    setLoading(true); setError("");
    try { setData(await courseProgress(schoolId, s, s === "all" ? null : v)); }
    catch (e) { setError(e instanceof Error ? e.message : "Course progress could not be opened just now."); }
    finally { setLoading(false); }
  }, [schoolId]);
  useEffect(() => { void load("all", ""); }, [load]);
  useEffect(() => {
    const sync = () => setStudentId(studentParam());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const openStudent = (id: string) => {
    const u = new URL(window.location.href);
    if (id) u.searchParams.set("progressStudent", id); else u.searchParams.delete("progressStudent");
    window.history.pushState({}, "", u.pathname + u.search + u.hash);
    setStudentId(id);
    window.scrollTo?.({ top: 0 });
  };
  const choose = (s: ReportScope, v: string) => { setScope(s); setValue(v); if (s === "all" || v) void load(s, v); };
  const student = studentId ? data?.students.find((s) => s.id === studentId) : undefined;
  const scopeName = data?.scope.kind === "batch" ? `Course batch · ${data.scope.name}` : data?.scope.kind === "class" ? `Class ${data.scope.name ?? ""}` : "All students";

  if (data && student) return <StudentView data={data} student={student} schoolId={schoolId} now={now} onBack={() => openStudent("")} />;

  return (
    <section className="icp" aria-labelledby="icp-title">
      <div><button type="button" className="itn-see-all" onClick={onClose}>← Back to students</button></div>
      <header className="icp-head">
        <div>
          <p className="isn-eyebrow">Students · course progress{schoolName ? " · " + schoolName : ""}</p>
          <h2 id="icp-title">Course progress</h2>
          {data && <p className="itn-cr-sub">{scopeName} · {plural(data.students.length, "student")} · updated {fmt(data.generated_at)}</p>}
        </div>
        <label className="icp-scope">Group
          <select value={scope === "all" ? "all" : `${scope}:${value}`} onChange={(e) => {
            const v = e.target.value;
            if (v === "all") choose("all", "");
            else { const [s, ...rest] = v.split(":"); choose(s as ReportScope, rest.join(":")); }
          }}>
            <option value="all">All students</option>
            {!!data?.batches.length && <optgroup label="Course batch">{data.batches.map((b) => <option key={b.id} value={`batch:${b.id}`}>{b.name}</option>)}</optgroup>}
            {!!data?.classes.length && <optgroup label="Class">{data.classes.map((c) => <option key={c} value={`class:${c}`}>Class {c}</option>)}</optgroup>}
          </select>
        </label>
      </header>

      {error ? (
        <div className="isn-alert" role="alert"><p>{error}</p><button type="button" className="itn-see-all" onClick={() => void load(scope, value)}>Try again</button></div>
      ) : loading && !data ? (
        <div className="isn-skeletons" role="status" aria-label="Opening course progress"><span /><span /><span /></div>
      ) : data ? (
        <>
          {studentId && !student && <p className="isn-alert" role="status">That student is not in this group. Choose "All students" to find them.</p>}
          <ClassView data={data} now={now} onOpen={openStudent} />
          <p className="icp-note">{COURSE_PROGRESS_NOTE}</p>
        </>
      ) : null}
    </section>
  );
}
