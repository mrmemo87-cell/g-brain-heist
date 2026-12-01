import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchProgressExpectedLevel } from '../../services/classProgressReportService';
import { analyseGradeFile, parseGradeFile, GradeFileError, type GfParsed } from '../../src/lib/gradeFileReport';
import { openGradeFilePrint } from '../../src/lib/gradeFileReportPrint';
import { DEFAULT_BOOKLET_PRINT_SETTINGS, type BookletPrintSettings } from '../../src/lib/paperScan/printBooklets';

interface Props {
  schoolId: string | null;
  schoolName: string;
  schoolLogoUrl: string | null;
  teacherName: string;
  onClose: () => void;
}

const MAX_FILE_BYTES = 2_000_000;

/**
 * Class Progress Report from a grade file (EduPage export or a pasted grade table), for a class whose students have no
 * Brains Heist accounts. The file is read in this browser only; nothing in it is saved.
 */
const GradeFileReportDialog: React.FC<Props> = ({ schoolId, schoolName, schoolLogoUrl, teacherName, onClose }) => {
  const [parsed, setParsed] = useState<GfParsed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState('');
  const [groupName, setGroupName] = useState('');
  const [teacher, setTeacher] = useState(teacherName);
  const [startTask, setStartTask] = useState('');
  const [endTask, setEndTask] = useState('');
  const [level, setLevel] = useState<{ level: number; set: boolean }>({ level: 70, set: false });
  const [note, setNote] = useState('');
  const [focus, setFocus] = useState('');
  const [edited, setEdited] = useState(false);
  const [classes, setClasses] = useState<Record<string, string>>({});
  const [summaries, setSummaries] = useState(true);
  const [settings, setSettings] = useState<BookletPrintSettings>(DEFAULT_BOOKLET_PRINT_SETTINGS);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!schoolId) return;
    let active = true;
    // A teacher who cannot read the setting simply gets the school default.
    fetchProgressExpectedLevel(schoolId).then((value) => { if (active) setLevel(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [schoolId]);

  const read = (text: string) => {
    try {
      const value = parseGradeFile(text);
      setParsed(value); setError(null); setGroupName(value.groupName); setStartTask(''); setEndTask(''); setEdited(false);
      setClasses(Object.fromEntries(value.students.filter((st) => st.classCode).map((st) => [st.name, st.classCode as string])));
    } catch (err) {
      setParsed(null);
      setError(err instanceof GradeFileError ? err.message : 'The file could not be read. Export the grade book as CSV, or copy the table and paste it here.');
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) { setParsed(null); setError('The file is too large to be a class grade book (2 MB limit).'); return; }
    read(await file.text());
  };

  const model = useMemo(() => (parsed ? analyseGradeFile(parsed, {
    schoolName, schoolLogoUrl, teacherName: teacher, groupName, expectedLevel: level.level, expectedLevelSet: level.set, classes,
    startTask: startTask === '' ? null : Number(startTask), endTask: endTask === '' ? null : Number(endTask),
  }) : null), [parsed, schoolName, schoolLogoUrl, teacher, groupName, level, startTask, endTask, classes]);

  // The note and focus are drafted from the data until the teacher edits them.
  useEffect(() => {
    if (!model || edited) return;
    setNote(model.teacherNote);
    setFocus(model.focus.join('\n'));
  }, [model, edited]);

  const print = () => {
    if (!model) return;
    const reserved = window.open('', '_blank');
    const win = openGradeFilePrint(model, { settings, teacherNote: note, focus: focus.split('\n'), schoolId, studentSummaries: summaries }, reserved);
    setPopupBlocked(!win);
  };

  const field = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';

  return createPortal(
    <div className="cpr-dialog fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="grade-file-report-title">
      <button type="button" className="absolute inset-0 bg-slate-950/60" onClick={onClose} aria-label="Close progress report" />
      <div className="cpr-dialog-card relative flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Class progress report · from a grade file</p>
          <h3 id="grade-file-report-title" className="mt-1 text-xl font-bold text-slate-900">{parsed ? groupName || 'Class' : 'Report from your grade book'}</h3>
          <p className="mt-1 text-sm text-slate-600">For a class without Brains Heist accounts. Bring the grades from EduPage and print the same report with the school logo.</p>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {!parsed ? <>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
              <li>In EduPage, open the class grade book and export it (CSV), or select the grade table and copy it.</li>
              <li>Choose the file here, or paste the table below.</li>
            </ol>
            <div>
              <input ref={fileInput} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" data-testid="grade-file-input"
                onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
              <button type="button" className="w-full rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 px-4 py-6 text-sm font-semibold text-blue-800"
                onClick={() => fileInput.current?.click()}>
                Choose the grade file
              </button>
            </div>
            <label className="block text-sm">
              <span className="font-semibold text-slate-800">Or paste the grade table</span>
              <textarea className={field} rows={5} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste the copied table here" />
            </label>
            {pasted.trim() ? <button type="button" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => read(pasted)}>Read the pasted table</button> : null}
            {error ? <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p> : null}
            <p className="text-xs text-slate-500">The grades are read on this device only. Brains Heist does not save the file, the marks or the notes; it records only that a report was printed.</p>
          </> : null}

          {parsed && model ? <>
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
              Read {model.rosterSize} students and {model.tasks.length} graded tasks{parsed.source === 'edupage' ? ' from an EduPage grade book' : ''}{parsed.termLabel ? ` · ${parsed.termLabel}` : ''}.
              {' '}<button type="button" className="font-semibold underline" onClick={() => { setParsed(null); setPasted(''); }}>Use another file</button>
            </p>

            <section className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold text-slate-800">Class name on the report</span>
                <input className={field} value={groupName} maxLength={60} onChange={(e) => setGroupName(e.target.value)} />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-slate-800">Teacher</span>
                <input className={field} value={teacher} maxLength={60} onChange={(e) => setTeacher(e.target.value)} />
              </label>
            </section>

            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Class average', model.classAverage === null ? '—' : `${model.classAverage}%`, `${model.graded} graded`],
                ['At or above', `${model.atOrAbove}`, `of ${model.graded}`],
                ['Hardest task', model.weakestTask ? `${model.weakestTask.average}%` : '—', model.weakestTask?.name ?? ''],
                ['Need support', `${model.support.length}`, model.status.label],
              ].map(([title, value, sub]) => (
                <div key={title} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-500">{title}</p>
                  <p className="text-xl font-black text-slate-900">{value}</p>
                  <p className="truncate text-xs text-slate-600">{sub}</p>
                </div>
              ))}
            </section>
            <p className="text-xs text-slate-500">
              Expected level {model.expectedLevel}% · {model.expectedLevelSet ? 'set by your school' : 'school default'}.
              {' '}{model.officialAverage ? 'Each student\'s average is the grade book\'s own figure.' : 'Each student\'s average is the mean of their marks.'}
            </p>

            <section className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold text-slate-800">Start test (optional)</span>
                <select className={field} value={startTask} onChange={(e) => setStartTask(e.target.value)}>
                  <option value="">None — term snapshot</option>
                  {model.tasks.map((t) => <option key={t.index} value={t.index} disabled={String(t.index) === endTask}>{t.name} · {t.marked} marked</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-slate-800">End test (optional)</span>
                <select className={field} value={endTask} onChange={(e) => setEndTask(e.target.value)}>
                  <option value="">None — term snapshot</option>
                  {model.tasks.map((t) => <option key={t.index} value={t.index} disabled={String(t.index) === startTask}>{t.name} · {t.marked} marked</option>)}
                </select>
              </label>
              <p className="text-xs text-slate-500 sm:col-span-2">
                {model.compare
                  ? `The report compares the ${model.compare.matched} students marked in both. Choose two tests of the same kind, or the change will not mean progress.`
                  : 'Leave both empty unless the grade book has two comparable tests. Topic tasks are not a start and an end, so the report shows where the class stands and claims no improvement.'}
              </p>
            </section>

            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                Each student's class (optional) · {Object.values(classes).filter(Boolean).length} of {model.rosterSize} set
              </summary>
              <p className="mt-2 text-xs text-slate-500">The grade file does not say which class a student is in. Set it here and it prints beside the name.</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {model.students.map((st) => (
                  <label key={st.name} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-slate-800">{st.name}</span>
                    {parsed.classOptions.length >= 2 ? (
                      <select className="w-24 rounded-lg border border-slate-300 px-2 py-1" aria-label={`Class of ${st.name}`} value={classes[st.name] ?? ''}
                        onChange={(e) => setClasses((c) => ({ ...c, [st.name]: e.target.value }))}>
                        <option value="">—</option>
                        {parsed.classOptions.map((code) => <option key={code} value={code}>{code}</option>)}
                      </select>
                    ) : (
                      <input className="w-24 rounded-lg border border-slate-300 px-2 py-1" aria-label={`Class of ${st.name}`} placeholder="6A" maxLength={4} value={classes[st.name] ?? ''}
                        onChange={(e) => setClasses((c) => ({ ...c, [st.name]: e.target.value }))} />
                    )}
                  </label>
                ))}
              </div>
            </details>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={summaries} onChange={(e) => setSummaries(e.target.checked)} />
              <span><span className="font-semibold text-slate-800">Add a short summary for every student</span>
                <span className="block text-xs text-slate-500">Extra pages with each student's marks, level, strongest and weakest task, and one next step, drafted from the marks.</span></span>
            </label>

            <label className="block text-sm">
              <span className="font-semibold text-slate-800">Teacher's note</span>
              <span className="ml-2 text-xs text-slate-500">Drafted from the grades — edit before printing</span>
              <textarea className={field} rows={5} maxLength={900} value={note} onChange={(e) => { setEdited(true); setNote(e.target.value); }} />
            </label>
            <label className="block text-sm">
              <span className="font-semibold text-slate-800">Focus for next term</span>
              <span className="ml-2 text-xs text-slate-500">One point per line (up to 4)</span>
              <textarea className={field} rows={4} maxLength={600} value={focus} onChange={(e) => { setEdited(true); setFocus(e.target.value.split('\n').slice(0, 4).join('\n')); }} />
            </label>
            {edited ? <button type="button" className="text-xs font-semibold text-blue-700 underline" onClick={() => setEdited(false)}>Restore the drafted note and focus</button> : null}

            <section className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold text-slate-800">Print sides</span>
                <select className={field} value={settings.duplex ? 'double' : 'single'} onChange={(e) => setSettings((s) => ({ ...s, duplex: e.target.value === 'double' }))}>
                  <option value="double">Double-sided</option>
                  <option value="single">Single-sided</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-slate-800">Pages per side</span>
                <select className={field} value={settings.pagesPerSide} onChange={(e) => setSettings((s) => ({ ...s, pagesPerSide: Number(e.target.value) as 1 | 2 | 4 }))}>
                  <option value={1}>1 (recommended)</option>
                  <option value={2}>2</option>
                </select>
              </label>
            </section>
            {popupBlocked ? <p className="text-sm text-red-700" role="alert">The print preview was blocked. Allow pop-ups for Brains Heist and try again.</p> : null}
          </> : null}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700" onClick={onClose}>Close</button>
          <button type="button" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={!model || !model.graded} onClick={print}>
            Preview &amp; print
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default GradeFileReportDialog;
