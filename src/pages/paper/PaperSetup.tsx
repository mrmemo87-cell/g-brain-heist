import React, { useState } from "react";
import { deletePaperAccount, paperErrorMessage, savePaperProfile, uploadPaperLogo, type PaperProfile, type PaperSize } from "../../../services/paperQuizService";

export default function PaperSetup({ initial, first, email, onSaved, onCancel, onSignOut, onDeleted }: {
  initial: PaperProfile;
  first?: boolean;
  email: string;
  onSaved: (profile: PaperProfile) => void;
  onCancel?: () => void;
  onSignOut?: () => void;
  onDeleted?: (accountDeleted: boolean) => void;
}) {
  const [teacherName, setTeacherName] = useState(initial.teacherName);
  const [schoolName, setSchoolName] = useState(initial.schoolName);
  const [logoUrl, setLogoUrl] = useState<string | null>(initial.logoUrl);
  const [paperSize, setPaperSize] = useState<PaperSize>(initial.paperSize);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!teacherName.trim()) { setError("Enter your name as students know it, for example Mr. Sobbi."); return; }
    setBusy(true); setError("");
    try {
      const profile = { teacherName: teacherName.trim(), schoolName: schoolName.trim(), logoUrl, paperSize };
      await savePaperProfile(profile);
      onSaved(profile);
    } catch (e) {
      setError(paperErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pp-stack pp-narrow">
    <form className="pp-card" onSubmit={save} noValidate>
      <h1>{first ? "Set up once" : "Your details"}</h1>
      <p className="pp-muted">{first ? "These go on every answer sheet and report. You can change them later." : `Signed in as ${email}.`}</p>
      <label htmlFor="pp-teacher">Your name</label>
      <input id="pp-teacher" value={teacherName} maxLength={80} placeholder="e.g. Mr. Sobbi" onChange={(e) => setTeacherName(e.target.value)} />
      <label htmlFor="pp-school">School name</label>
      <input id="pp-school" value={schoolName} maxLength={120} placeholder="e.g. Silk Road International School" onChange={(e) => setSchoolName(e.target.value)} />
      <label htmlFor="pp-logo">School logo <span className="pp-muted">(optional)</span></label>
      <div className="pp-logo-row">
        <div className="pp-logo-box">{logoUrl ? <img src={logoUrl} alt="School logo" /> : <span>No logo</span>}</div>
        <div>
          <input id="pp-logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setUploading(true); setError("");
              try { setLogoUrl(await uploadPaperLogo(file)); } catch (err) { setError(err instanceof Error ? err.message : paperErrorMessage(err)); } finally { setUploading(false); }
            }} />
          {uploading && <p className="pp-muted pp-small">Uploading…</p>}
          {logoUrl && <button type="button" className="pp-inline" onClick={() => setLogoUrl(null)}>Remove logo</button>}
        </div>
      </div>
      <label htmlFor="pp-paper-size">Paper in your printer</label>
      <select id="pp-paper-size" value={paperSize} onChange={(e) => setPaperSize(e.target.value === "letter" ? "letter" : "a4")}>
        <option value="a4">A4 (210 × 297 mm)</option>
        <option value="letter">US Letter (8.5 × 11 in)</option>
      </select>
      {error && <p className="pp-error" role="alert">{error}</p>}
      <div className="pp-actions">
        <button type="submit" className="pp-btn pp-btn-primary" disabled={busy || uploading}>{busy ? "Saving…" : first ? "Continue" : "Save"}</button>
        {onCancel && <button type="button" className="pp-btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
    {onSignOut && <button type="button" className="pp-back" onClick={onSignOut}>{first ? `Not ${email}? Sign out` : "Sign out"}</button>}
    {onDeleted && <DeleteAccount onDeleted={onDeleted} />}
    </div>
  );
}

function DeleteAccount({ onDeleted }: { onDeleted: (accountDeleted: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = word.trim().toUpperCase() === "DELETE";
  if (!open) return <button type="button" className="pp-danger" onClick={() => setOpen(true)}>Delete my account</button>;
  return (
    <section className="pp-card pp-delete" aria-labelledby="pp-delete-title">
      <h2 id="pp-delete-title">Delete my account</h2>
      <p>This deletes your details, every class and student name, every quiz and all marks, straight away. <b>It cannot be undone.</b> Sheets you have already printed will no longer scan.</p>
      <p className="pp-muted pp-small">Print or save any class report you still need first.</p>
      <label htmlFor="pp-delete-word">Type DELETE to confirm</label>
      <input id="pp-delete-word" value={word} autoComplete="off" autoCapitalize="characters" onChange={(e) => setWord(e.target.value)} />
      {error && <p className="pp-error" role="alert">{error}</p>}
      <div className="pp-actions">
        <button type="button" className="pp-btn pp-btn-danger" disabled={!ready || busy} onClick={async () => {
          setBusy(true); setError("");
          try { onDeleted((await deletePaperAccount()).accountDeleted); }
          catch (e) { setError(e instanceof Error && !/PAPER_/.test(e.message) ? e.message : paperErrorMessage(e, "Your account could not be deleted. Check your connection and try again.")); setBusy(false); }
        }}>{busy ? "Deleting…" : "Delete everything"}</button>
        <button type="button" className="pp-btn" disabled={busy} onClick={() => { setOpen(false); setWord(""); setError(""); }}>Keep my account</button>
      </div>
    </section>
  );
}
