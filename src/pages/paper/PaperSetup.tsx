import React, { useState } from "react";
import { paperErrorMessage, savePaperProfile, uploadPaperLogo, type PaperProfile } from "../../../services/paperQuizService";

export default function PaperSetup({ initial, first, email, onSaved, onCancel }: {
  initial: PaperProfile;
  first?: boolean;
  email: string;
  onSaved: (profile: PaperProfile) => void;
  onCancel?: () => void;
}) {
  const [teacherName, setTeacherName] = useState(initial.teacherName);
  const [schoolName, setSchoolName] = useState(initial.schoolName);
  const [logoUrl, setLogoUrl] = useState<string | null>(initial.logoUrl);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!teacherName.trim()) { setError("Enter your name as students know it, for example Mr. Sobbi."); return; }
    setBusy(true); setError("");
    try {
      const profile = { teacherName: teacherName.trim(), schoolName: schoolName.trim(), logoUrl };
      await savePaperProfile(profile);
      onSaved(profile);
    } catch (e) {
      setError(paperErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="pp-card pp-narrow" onSubmit={save} noValidate>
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
      {error && <p className="pp-error" role="alert">{error}</p>}
      <div className="pp-actions">
        <button type="submit" className="pp-btn pp-btn-primary" disabled={busy || uploading}>{busy ? "Saving…" : first ? "Continue" : "Save"}</button>
        {onCancel && <button type="button" className="pp-btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
