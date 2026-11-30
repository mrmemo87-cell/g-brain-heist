import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { ClassReport, MockSkill } from "../../../../services/ieltsClassReportService";
import { fetchExpectedBands, saveExpectedBands } from "../../../../services/ieltsExpectedBandService";
import {
  BAND_CHOICES, LEVEL_REPORT_NOTE, LEVEL_SKILLS, SKILL_LABEL, buildLevelReport, emptyBands, formatBand, overallBand, skillEvidence,
  type ExpectedBands, type SkillBands,
} from "../../../lib/ieltsLevelReport";
import { openLevelReportPrint } from "../../../lib/ieltsLevelReportPrint";
import { DEFAULT_BOOKLET_PRINT_SETTINGS } from "../../../lib/paperScan/printBooklets";

/**
 * Diagnostic Bible 2.8.1 section 9.4A · Visual & UX Bible 1.26.1 section 13.16.
 * The IELTS current level report for the school's administration. The teacher sets one exact expected band per skill
 * for each student; boxes start from the student's results where there are any, with that evidence beside the box.
 * Nothing counts, and nothing is printed, until the teacher saves.
 */
export default function IeltsLevelReport({ report, schoolId, schoolName, schoolLogoUrl, scopeName, onClose }: {
  report: ClassReport; schoolId: string; schoolName?: string; schoolLogoUrl?: string | null; scopeName: string; onClose: () => void;
}) {
  const [saved, setSaved] = useState<ExpectedBands[] | null>(null);
  const [draft, setDraft] = useState<Record<string, SkillBands>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const evidence = useMemo(() => new Map(report.students.map((student) => [student.id, skillEvidence(student)])), [report]);

  const start = useCallback((entries: ExpectedBands[]) => {
    const byStudent = new Map(entries.map((entry) => [entry.student_id, entry]));
    const nextDraft: Record<string, SkillBands> = {}; const nextNotes: Record<string, string> = {};
    for (const student of report.students) {
      const entry = byStudent.get(student.id);
      const offered = evidence.get(student.id)!;
      const bands = emptyBands();
      // A saved band is the teacher's; otherwise the box starts from the evidence, or empty when there is none.
      for (const skill of LEVEL_SKILLS) bands[skill] = entry ? entry[skill] : offered[skill].suggestion;
      nextDraft[student.id] = bands; nextNotes[student.id] = entry?.note ?? "";
    }
    setDraft(nextDraft); setNotes(nextNotes);
  }, [report, evidence]);

  useEffect(() => {
    let active = true;
    fetchExpectedBands(schoolId)
      .then((entries) => { if (active) { setSaved(entries); start(entries); } })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : "The expected bands could not be loaded."); });
    return () => { active = false; };
  }, [schoolId, start]);

  const savedByStudent = useMemo(() => new Map((saved ?? []).map((entry) => [entry.student_id, entry])), [saved]);
  const isSaved = (studentId: string, skill: MockSkill) => {
    const entry = savedByStudent.get(studentId);
    return !!entry && entry[skill] === (draft[studentId]?.[skill] ?? null);
  };
  const unsaved = report.students.filter((student) => {
    const entry = savedByStudent.get(student.id); const bands = draft[student.id] ?? emptyBands();
    const note = (notes[student.id] ?? "").trim();
    if (!entry) return LEVEL_SKILLS.some((skill) => bands[skill] !== null) || !!note;
    return LEVEL_SKILLS.some((skill) => entry[skill] !== bands[skill]) || (entry.note ?? "") !== note;
  }).length;

  const save = async (): Promise<ExpectedBands[] | null> => {
    setBusy(true); setError(""); setMessage("");
    try {
      const count = await saveExpectedBands(schoolId, report.students.map((student) => ({
        student_id: student.id, ...(draft[student.id] ?? emptyBands()), note: (notes[student.id] ?? "").trim() || null,
      })));
      const fresh = await fetchExpectedBands(schoolId);
      setSaved(fresh);
      setMessage(count ? `Saved your expected bands for ${count} student${count === 1 ? "" : "s"}.` : "Everything was already saved.");
      return fresh;
    } catch (e) {
      setError(e instanceof Error ? e.message : "The expected bands were not saved.");
      return null;
    } finally { setBusy(false); }
  };

  const print = async () => {
    // Reserve the window on the click, then save: only saved bands are printed.
    const reserved = window.open("", "_blank");
    const fresh = unsaved || !saved ? await save() : saved;
    if (!fresh) { reserved?.close(); return; }
    const model = buildLevelReport(report, fresh, scopeName);
    const win = openLevelReportPrint(model, {
      settings: DEFAULT_BOOKLET_PRINT_SETTINGS, schoolName: schoolName ?? "", schoolLogoUrl, schoolId, generatedAt: new Date().toISOString(),
    }, reserved);
    if (!win) setError("Your browser blocked the print preview. Allow pop-ups for Brains Heist and try again.");
  };

  const setBand = (studentId: string, skill: MockSkill, value: string) => {
    setMessage("");
    setDraft((current) => ({ ...current, [studentId]: { ...(current[studentId] ?? emptyBands()), [skill]: value === "" ? null : Number(value) } }));
  };

  return (
    <section className="itn-lv" aria-labelledby="itn-lv-title">
      <div className="itn-cr-top">
        <button type="button" className="itn-see-all" onClick={onClose}>← Back to the class report</button>
      </div>
      <header className="itn-cr-head">
        <div>
          <p className="isn-eyebrow">Current level report · for school administration</p>
          <h2 id="itn-lv-title">{scopeName}</h2>
          <p className="itn-cr-sub">Set your expected band for each skill. Boxes start from the student's results where there are any; change any of them to your own judgement. Empty boxes have no result yet: choose your estimate.</p>
        </div>
        <div className="itn-cr-actions">
          <button type="button" className="itn-sd-btn" disabled={busy || !saved || !unsaved} onClick={() => void save()}>{busy ? "Saving…" : unsaved ? `Save (${unsaved} changed)` : "Saved"}</button>
          <button type="button" className="itn-sd-btn is-main" disabled={busy || !saved} onClick={() => void print()}>{unsaved ? "Save and print" : "Print or save as PDF"}</button>
        </div>
      </header>

      {error && <p className="itn-message is-error" role="alert">{error}</p>}
      {message && <p className="itn-message" role="status">{message}</p>}
      {!saved && !error ? <div className="isn-skeletons" role="status" aria-label="Loading expected bands"><span /><span /><span /></div> : null}

      {saved && (
        <>
          <div className="itn-lv-list">
            {report.students.map((student) => {
              const bands = draft[student.id] ?? emptyBands();
              const offered = evidence.get(student.id)!;
              const overall = overallBand(bands);
              return (
                <article key={student.id} className="itn-lv-card" aria-label={student.name}>
                  <header>
                    <div><h3>{student.name}</h3>{student.class_name ? <span>{student.class_name}</span> : null}</div>
                    <p className="itn-lv-overall"><span>Overall</span><strong>{formatBand(overall)}</strong></p>
                  </header>
                  <div className="itn-lv-skills">
                    {LEVEL_SKILLS.map((skill) => {
                      const value = bands[skill];
                      const state = value === null ? "is-empty" : isSaved(student.id, skill) ? "is-saved" : "is-draft";
                      return (
                        <label key={skill} className={`itn-lv-skill ${state}`}>
                          <span className="itn-lv-skill-name">{SKILL_LABEL[skill]}</span>
                          <select value={value === null ? "" : String(value)} onChange={(e) => setBand(student.id, skill, e.target.value)}
                            aria-label={`${student.name} · ${SKILL_LABEL[skill]} expected band`}>
                            <option value="">Not set</option>
                            {BAND_CHOICES.map((band) => <option key={band} value={band}>{band.toFixed(1)}</option>)}
                          </select>
                          <small>{value === null ? "" : state === "is-saved" ? "Your saved band" : savedByStudent.has(student.id) ? "Changed · not saved" : value !== offered[skill].suggestion ? "Your change · not saved" : offered[skill].averaged > 1 ? `Average of ${offered[skill].averaged} results · not saved` : "From 1 result · not saved"}</small>
                          <span className="itn-lv-evidence">{offered[skill].lines.length ? offered[skill].lines.map((line) => <span key={line}>{line}</span>) : <span>No result yet · your judgement</span>}{offered[skill].unvalued ? <span className="itn-lv-warn">{offered[skill].unvalued === 1 ? "1 result has" : `${offered[skill].unvalued} results have`} no exact band (for example Below 5.0) and {offered[skill].averaged ? "is not in the average" : "gives no starting value"}</span> : null}</span>
                        </label>
                      );
                    })}
                  </div>
                  <label className="itn-lv-note">
                    <span>Note for administration (optional)</span>
                    <input type="text" maxLength={300} value={notes[student.id] ?? ""} onChange={(e) => { setMessage(""); setNotes((current) => ({ ...current, [student.id]: e.target.value })); }} />
                  </label>
                </article>
              );
            })}
          </div>
          <p className="itn-cr-hint"><strong>Not an official IELTS result.</strong> {LEVEL_REPORT_NOTE} Only saved bands are printed. Students do not see this report.</p>
        </>
      )}
    </section>
  );
}
