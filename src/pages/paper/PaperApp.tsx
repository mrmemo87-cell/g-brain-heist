// Brains Heist Paper: free paper quizzes marked by the teacher's phone. Routes: /paper, /paper/settings,
// /paper/class/:id, /paper/quiz/:id and /paper/quiz/:id/scan (all registered in index.tsx).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../../services/supabaseClient";
import { startOAuthSignIn } from "../../../services/oauthSignIn";
import { getPaperProfile, type PaperProfile } from "../../../services/paperQuizService";
import PaperSetup from "./PaperSetup";
import PaperHome from "./PaperHome";
import PaperClassView from "./PaperClassView";
import PaperQuizView from "./PaperQuizView";
import PaperScanView from "./PaperScanView";
import "./paper.css";

export type PaperRoute =
  | { name: "home" }
  | { name: "settings" }
  | { name: "class"; id: string }
  | { name: "quiz"; id: string }
  | { name: "scan"; id: string };

const UUID = "[0-9a-f-]{36}";
export function parsePaperPath(pathname: string): PaperRoute {
  const path = pathname.replace(/\/+$/, "");
  let m = path.match(new RegExp(`^/paper/class/(${UUID})$`, "i"));
  if (m) return { name: "class", id: m[1] };
  m = path.match(new RegExp(`^/paper/quiz/(${UUID})/scan$`, "i"));
  if (m) return { name: "scan", id: m[1] };
  m = path.match(new RegExp(`^/paper/quiz/(${UUID})$`, "i"));
  if (m) return { name: "quiz", id: m[1] };
  if (path === "/paper/settings") return { name: "settings" };
  return { name: "home" };
}
export function paperPath(route: PaperRoute): string {
  switch (route.name) {
    case "class": return `/paper/class/${route.id}`;
    case "quiz": return `/paper/quiz/${route.id}`;
    case "scan": return `/paper/quiz/${route.id}/scan`;
    case "settings": return "/paper/settings";
    default: return "/paper";
  }
}

export interface PaperNav {
  go: (route: PaperRoute) => void;
}

export default function PaperApp() {
  const navigate = useNavigate();
  // The app's router announces every path change; follow it (and Back/Forward) here.
  const [pathname, setPathname] = useState(() => window.location.pathname);
  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener("bh:routechange", sync);
    window.addEventListener("popstate", sync);
    return () => { window.removeEventListener("bh:routechange", sync); window.removeEventListener("popstate", sync); };
  }, []);
  const route = useMemo(() => parsePaperPath(pathname), [pathname]);
  const go = useCallback((next: PaperRoute) => { navigate(paperPath(next)); window.scrollTo(0, 0); }, [navigate]);

  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<PaperProfile | null | undefined>(undefined);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    document.title = "Brains Heist Paper · free paper quizzes marked by your phone";
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) { setProfile(undefined); return; }
    let live = true;
    setLoadError("");
    getPaperProfile().then((p) => { if (live) setProfile(p); }).catch((e) => { if (live) setLoadError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, [userId]);

  if (session === undefined) return <PaperShell><p className="pp-muted">Loading…</p></PaperShell>;
  if (!session) return <PaperSignIn />;
  if (loadError) return <PaperShell><div className="pp-card"><p className="pp-error">{loadError}</p><button className="pp-btn" onClick={() => window.location.reload()}>Try again</button></div></PaperShell>;
  if (profile === undefined) return <PaperShell><p className="pp-muted">Loading…</p></PaperShell>;
  if (!profile) {
    return (
      <PaperShell>
        <PaperSetup first email={session.user.email ?? ""} initial={{ teacherName: String(session.user.user_metadata?.["full_name"] ?? ""), schoolName: "", logoUrl: null }}
          onSaved={(p) => { setProfile(p); go({ name: "home" }); }} />
      </PaperShell>
    );
  }

  const nav: PaperNav = { go };
  return (
    <PaperShell profile={profile} nav={nav}>
      {route.name === "home" && <PaperHome nav={nav} />}
      {route.name === "settings" && <PaperSetup email={session.user.email ?? ""} initial={profile} onSaved={(p) => { setProfile(p); go({ name: "home" }); }} onCancel={() => go({ name: "home" })} />}
      {route.name === "class" && <PaperClassView key={route.id} classId={route.id} nav={nav} />}
      {route.name === "quiz" && <PaperQuizView key={route.id} quizId={route.id} profile={profile} nav={nav} />}
      {route.name === "scan" && <PaperScanView key={route.id} quizId={route.id} nav={nav} />}
    </PaperShell>
  );
}

function PaperShell({ children, profile, nav }: { children: React.ReactNode; profile?: PaperProfile; nav?: PaperNav }) {
  return (
    <div className="pp">
      <header className="pp-top">
        <button type="button" className="pp-brand" onClick={() => nav?.go({ name: "home" })} disabled={!nav}>
          <img src="/logo.png" alt="" /> <span>Brains Heist <b>Paper</b></span>
        </button>
        {profile && nav && (
          <div className="pp-top-right">
            <button type="button" className="pp-link" onClick={() => nav.go({ name: "settings" })}>
              {profile.logoUrl && <img className="pp-top-logo" src={profile.logoUrl} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
              <span>{profile.teacherName}</span>
            </button>
            <button type="button" className="pp-link" onClick={() => void supabase.auth.signOut()}>Sign out</button>
          </div>
        )}
      </header>
      <main className="pp-main">{children}</main>
      <footer className="pp-foot">Free forever · Made by a teacher · <a href="/privacy.html">Privacy</a> · <a href="mailto:support@brainsheist.com">support@brainsheist.com</a></footer>
    </div>
  );
}

function PaperSignIn() {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const back = `${window.location.origin}/paper`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(""); setMessage("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    if (password.length < 8) { setError("Use a password of at least 8 characters."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: e } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: back } });
        if (e) throw e;
        if (!data.session) setMessage("Check your email and tap the link to finish signing up. It brings you back here.");
      } else {
        const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (e) throw e;
      }
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      setError(/invalid login/i.test(text) ? "That email and password do not match." : /registered|exists/i.test(text) ? "This email already has an account. Sign in instead." : text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PaperShell>
      <section className="pp-hero">
        <div className="pp-hero-copy">
          <p className="pp-eyebrow">Free forever for teachers</p>
          <h1>Paper quizzes, <em>marked by your phone.</em></h1>
          <p className="pp-lead">Write a quiz or pick questions, print one named answer sheet per student, then photograph the sheets. Marks are saved and the class report is ready to print.</p>
          <ol className="pp-steps">
            <li><b>Set up once.</b> Your name, school, logo and class lists.</li>
            <li><b>Make a quiz.</b> Your own questions with the correct answers.</li>
            <li><b>Print.</b> Every student gets a sheet with their name and a QR code.</li>
            <li><b>Scan.</b> Photograph the sheets. Each one is marked and saved.</li>
            <li><b>Report.</b> Marks for each student and the questions to reteach.</li>
          </ol>
        </div>
        <div className="pp-card pp-auth">
          <h2>{mode === "signup" ? "Create your free account" : "Sign in"}</h2>
          <button type="button" className="pp-btn pp-btn-google" disabled={busy}
            onClick={async () => { setError(""); const { error: e } = await startOAuthSignIn("google", { redirectTo: back }); if (e) setError(e.message); }}>
            Continue with Google
          </button>
          <div className="pp-or"><span>or with email</span></div>
          <form onSubmit={submit} noValidate>
            <label htmlFor="pp-email">Email</label>
            <input id="pp-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <label htmlFor="pp-password">Password</label>
            <input id="pp-password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" className="pp-btn pp-btn-primary" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
          </form>
          {error && <p className="pp-error" role="alert">{error}</p>}
          {message && <p className="pp-ok" role="status">{message}</p>}
          <p className="pp-muted pp-small">
            {mode === "signup" ? "Already have an account? " : "New here? "}
            <button type="button" className="pp-inline" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); setMessage(""); }}>
              {mode === "signup" ? "Sign in" : "Create a free account"}
            </button>
          </p>
        </div>
      </section>
    </PaperShell>
  );
}
