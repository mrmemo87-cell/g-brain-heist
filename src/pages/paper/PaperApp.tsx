// Brains Heist Paper: free paper quizzes marked by the teacher's phone. Routes: /paper, /paper/settings, /paper/scan,
// /paper/class/:id, /paper/quiz/:id and /paper/quiz/:id/scan (all registered in index.tsx).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { arrivedFromPasswordReset, supabase } from "../../../services/supabaseClient";
import { isNativeApp, PUBLIC_SITE_URL } from "../../lib/nativePlatform";
import { startOAuthSignIn } from "../../../services/oauthSignIn";
import { getPaperProfile, guessPaperSize, type PaperProfile } from "../../../services/paperQuizService";
import PaperSetup from "./PaperSetup";
import PaperHome from "./PaperHome";
import PaperClassView from "./PaperClassView";
import PaperQuizView from "./PaperQuizView";
import PaperScanView from "./PaperScanView";
import { PaperTour } from "./PaperArt";
import { useRuledPage } from "./useRuledPage";
import { initials } from "../../lib/paperGuide";
import { IS_PAPER_APP } from "../../lib/appFlavor";
import { PAPER_RUNNING_BUILD, PAPER_UPDATE_CHANNEL, PAPER_UPDATE_CHANNEL_DEFAULT, buildLabel } from "../../lib/paperLiveUpdate";
import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource/caveat/700.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "./paper.css";

export type PaperRoute =
  | { name: "home" }
  | { name: "settings" }
  | { name: "class"; id: string }
  | { name: "quiz"; id: string }
  | { name: "scan"; id: string }
  | { name: "scanAny" };

const UUID = "[0-9a-f-]{36}";
export function parsePaperPath(pathname: string): PaperRoute {
  const path = pathname.replace(/\/+$/, "");
  let m = path.match(new RegExp(`^/paper/class/(${UUID})$`, "i"));
  if (m) return { name: "class", id: m[1] };
  m = path.match(new RegExp(`^/paper/quiz/(${UUID})/scan$`, "i"));
  if (m) return { name: "scan", id: m[1] };
  m = path.match(new RegExp(`^/paper/quiz/(${UUID})$`, "i"));
  if (m) return { name: "quiz", id: m[1] };
  if (path === "/paper/scan") return { name: "scanAny" };
  if (path === "/paper/settings") return { name: "settings" };
  return { name: "home" };
}
export function paperPath(route: PaperRoute): string {
  switch (route.name) {
    case "class": return `/paper/class/${route.id}`;
    case "quiz": return `/paper/quiz/${route.id}`;
    case "scan": return `/paper/quiz/${route.id}/scan`;
    case "scanAny": return "/paper/scan";
    case "settings": return "/paper/settings";
    default: return "/paper";
  }
}

export interface PaperNav {
  go: (route: PaperRoute) => void;
}

const RESET_FLAG = "bh-paper-reset";
const readFlag = (key: string): boolean => { try { return window.sessionStorage.getItem(key) === "1"; } catch { return false; } };
const writeFlag = (key: string, on: boolean) => { try { if (on) window.sessionStorage.setItem(key, "1"); else window.sessionStorage.removeItem(key); } catch { /* storage blocked */ } };
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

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
  // A "reset your password" email link lands here signed in: the new password is chosen first.
  const [resetting, setResetting] = useState(() => arrivedFromPasswordReset || readFlag(RESET_FLAG));
  const [gone, setGone] = useState<"account" | "paper" | null>(null);
  const endReset = useCallback(() => { writeFlag(RESET_FLAG, false); setResetting(false); }, []);

  useEffect(() => {
    document.title = "Brains Heist Paper · free paper quizzes marked by your phone";
    if (arrivedFromPasswordReset) writeFlag(RESET_FLAG, true);
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") { writeFlag(RESET_FLAG, true); setResetting(true); }
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // A reset link that did not sign anyone in (expired, or opened twice) must not ask for a new password later.
  useEffect(() => { if (session === null && resetting) endReset(); }, [session, resetting, endReset]);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) { setProfile(undefined); return; }
    let live = true;
    setLoadError("");
    getPaperProfile().then((p) => { if (live) setProfile(p); }).catch((e) => { if (live) setLoadError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, [userId]);

  if (gone) return <PaperShell><PaperGoodbye kind={gone} onBack={() => { setGone(null); setProfile(null); }} /></PaperShell>;
  if (session === undefined) return <PaperShell><p className="pp-muted">Loading…</p></PaperShell>;
  if (!session) return <PaperSignIn />;
  if (resetting) return <PaperShell><PaperNewPassword email={session.user.email ?? ""} onDone={endReset} /></PaperShell>;
  if (loadError) return <PaperShell><div className="pp-card"><p className="pp-error">{loadError}</p><button className="pp-btn" onClick={() => window.location.reload()}>Try again</button></div></PaperShell>;
  if (profile === undefined) return <PaperShell><p className="pp-muted">Loading…</p></PaperShell>;
  if (!profile) {
    return (
      <PaperShell>
        <header>
          <h1>Welcome to your desk</h1>
          <p className="pp-scribble">Here is how it works</p>
        </header>
        <PaperTour compact />
        <div style={{ height: "32px" }} />
        <PaperSetup first email={session.user.email ?? ""} initial={{ teacherName: String(session.user.user_metadata?.["full_name"] ?? ""), schoolName: "", logoUrl: null, paperSize: guessPaperSize(navigator.language) }}
          onSaved={(p) => { setProfile(p); go({ name: "home" }); }} onSignOut={() => void supabase.auth.signOut()} />
      </PaperShell>
    );
  }

  const nav: PaperNav = { go };
  return (
    <PaperShell profile={profile} nav={nav}>
      {route.name === "home" && <PaperHome nav={nav} />}
      {route.name === "settings" && <PaperSetup email={session.user.email ?? ""} initial={profile} onSaved={(p) => { setProfile(p); go({ name: "home" }); }} onCancel={() => go({ name: "home" })}
        onSignOut={() => { go({ name: "home" }); void supabase.auth.signOut(); }}
        onDeleted={(accountDeleted) => { setGone(accountDeleted ? "account" : "paper"); go({ name: "home" }); }} />}
      {route.name === "class" && <PaperClassView key={route.id} classId={route.id} nav={nav} />}
      {route.name === "quiz" && <PaperQuizView key={route.id} quizId={route.id} profile={profile} nav={nav} />}
      {route.name === "scan" && <PaperScanView key={route.id} quizId={route.id} nav={nav} />}
      {route.name === "scanAny" && <PaperScanView key="any" nav={nav} />}
    </PaperShell>
  );
}

function PaperShell({ children, profile, nav }: { children: React.ReactNode; profile?: PaperProfile; nav?: PaperNav }) {
  const page = useRef<HTMLElement>(null);
  useRuledPage(page);
  return (
    <div className="pp">
      <header className="pp-top">
        <button type="button" className="pp-brand" onClick={() => nav?.go({ name: "home" })} disabled={!nav} aria-label="Brains Heist Paper, home">
          <img src="/logo.png" alt="" width="38" height="40" /> <span>Brains Heist · <b>Paper</b></span>
        </button>
        {profile && nav && (
          <div className="pp-top-right">
            <button type="button" className="pp-me" onClick={() => nav.go({ name: "settings" })} aria-label={`Your details: ${profile.teacherName}`} title={profile.teacherName}>
              {profile.logoUrl
                ? <img src={profile.logoUrl} alt="" onError={(e) => { e.currentTarget.replaceWith(document.createTextNode(initials(profile.teacherName))); }} />
                : initials(profile.teacherName)}
            </button>
          </div>
        )}
      </header>
      <main className="pp-main" ref={page}>{children}</main>
      <footer className="pp-foot">Free forever · Made by a teacher · <a href="/privacy.html#paper">Privacy</a> · <a href="mailto:support@brainsheist.com">support@brainsheist.com</a>{IS_PAPER_APP && PAPER_RUNNING_BUILD > 0 && <> · Updated {buildLabel(PAPER_RUNNING_BUILD)}{PAPER_UPDATE_CHANNEL !== PAPER_UPDATE_CHANNEL_DEFAULT && <> · {PAPER_UPDATE_CHANNEL} build {PAPER_RUNNING_BUILD}</>}</>}</footer>
    </div>
  );
}

const ALREADY = "This email already has a Brains Heist account. Sign in with its password, or tap Forgot password.";

function PaperNewPassword({ email, onDone }: { email: string; onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 8) { setError("Use a password of at least 8 characters."); return; }
    if (password !== again) { setError("The two passwords are not the same."); return; }
    setBusy(true); setError("");
    const { error: e } = await supabase.auth.updateUser({ password });
    if (e) {
      setError(/different from the old/i.test(e.message) ? "That is your current password. Choose a different one." : /session|expired|jwt/i.test(e.message) ? "This link has expired. Sign out and ask for a new one." : "The password could not be saved. Check your connection and try again.");
      setBusy(false);
      return;
    }
    onDone();
  };
  return (
    <form className="pp-card pp-narrow" onSubmit={submit} noValidate>
      <h1>Choose a new password</h1>
      <p className="pp-muted">For {email}.</p>
      <label htmlFor="pp-new-password">New password</label>
      <input id="pp-new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <label htmlFor="pp-new-password-again">New password again</label>
      <input id="pp-new-password-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      {error && <p className="pp-error" role="alert">{error}</p>}
      <div className="pp-actions">
        <button type="submit" className="pp-btn pp-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
        <button type="button" className="pp-btn" disabled={busy} onClick={onDone}>Not now</button>
      </div>
    </form>
  );
}

function PaperGoodbye({ kind, onBack }: { kind: "account" | "paper"; onBack: () => void }) {
  return (
    <div className="pp-card pp-narrow" role="status">
      <h1>{kind === "account" ? "Your account is deleted" : "Your Paper data is deleted"}</h1>
      {kind === "account"
        ? <p>Your details, classes, student names, quizzes and marks are gone, and so is your sign-in. Thank you for trying Brains Heist Paper.</p>
        : <>
            <p>Your Paper details, classes, student names, quizzes and marks are gone.</p>
            <p>This sign-in is also used elsewhere in Brains Heist (a school, IELTS or game account), so the sign-in itself was kept. To delete that too, see <a href="/delete-account.html">Delete your Brains Heist account</a>.</p>
          </>}
      <div className="pp-actions"><button type="button" className="pp-btn" onClick={onBack}>{kind === "account" ? "Back to the start" : "Start Paper again"}</button></div>
    </div>
  );
}

function PaperSignIn() {
  // An email link that is too old comes back with an error in the address instead of a sign-in.
  const [linkExpired] = useState(() => /error_code=otp_expired|error=access_denied/.test(window.location.hash));
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(linkExpired ? "forgot" : "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(linkExpired ? "That email link has expired or was already used. Ask for a new one below." : "");
  // Email links must open the real website: inside the app the page address is a local one.
  const inApp = isNativeApp();
  const back = `${inApp ? PUBLIC_SITE_URL : window.location.origin}/paper`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(""); setMessage("");
    if (!EMAIL.test(email.trim())) { setError("Enter a valid email address."); return; }
    if (mode === "forgot") { await sendReset(); return; }
    if (password.length < 8 && mode === "signup") { setError("Use a password of at least 8 characters."); return; }
    if (!password) { setError("Enter your password."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: e } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: back } });
        if (e) throw e;
        // An email that already has an account comes back with no sign-in method and no email is sent.
        if (!data.session && data.user && (data.user.identities?.length ?? 0) === 0) {
          setMode("signin"); setPassword("");
          setError(ALREADY);
        } else if (!data.session) setMessage(inApp ? "Check your email and tap the link to confirm your address. Then come back to this app and sign in." : "Check your email and tap the link to finish signing up. It brings you back here.");
      } else {
        const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (e) throw e;
      }
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      const exists = /registered|exists/i.test(text);
      if (exists) { setMode("signin"); setPassword(""); }
      setError(/invalid login/i.test(text) ? "That email and password do not match. If you signed up with Google, use Continue with Google."
        : exists ? ALREADY
        : /not confirmed/i.test(text) ? "Finish signing up first: open the email we sent you and tap the link."
        : /rate limit|too many|only request this after/i.test(text) ? "Too many tries. Wait a minute, then try again."
        : text);
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async () => {
    setBusy(true);
    try {
      const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: back });
      if (e) throw e;
      setMessage(`If this email has an account, a link to choose a new password is on its way. ${inApp ? "It opens in your browser: choose the new password there, then sign in here." : "Open it on this device."} Check the spam folder too.`);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      setError(/rate limit|too many|only request this after/i.test(text) ? "A link was sent a moment ago. Wait a minute before asking for another." : "The email could not be sent. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const switchTo = (next: "signin" | "signup" | "forgot") => { setMode(next); setError(""); setMessage(""); };

  return (
    <PaperShell>
      <section className="pp-hero">
        <div className="pp-hero-copy">
          <p className="pp-eyebrow">Free forever for teachers</p>
          <h1>Paper quizzes, <em>marked by your phone.</em></h1>
          <p className="pp-lead">Type a quiz, or just the answer key for a paper you already have. Print one named answer sheet per student, then photograph the sheets. Marks are saved and the class report is ready to print.</p>
          <PaperTour />
        </div>
        <div className="pp-card pp-auth">
          <h2>{mode === "signup" ? "Create your free account" : mode === "forgot" ? "Choose a new password" : "Sign in"}</h2>
          {mode === "forgot" ? <p className="pp-muted">Enter your email and we will send you a link to choose a new password.</p> : (
            <>
              <button type="button" className="pp-btn pp-btn-google" disabled={busy}
                onClick={async () => { setError(""); const { error: e } = await startOAuthSignIn("google", { redirectTo: back }); if (e) setError(e.message); }}>
                Continue with Google
              </button>
              <div className="pp-or"><span>or with email</span></div>
            </>
          )}
          <form onSubmit={submit} noValidate>
            <label htmlFor="pp-email">Email</label>
            <input id="pp-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {mode !== "forgot" && (
              <>
                <label htmlFor="pp-password">Password</label>
                <input id="pp-password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
              </>
            )}
            <button type="submit" className="pp-btn pp-btn-primary" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Email me a link" : "Sign in"}</button>
          </form>
          {mode === "signin" && <p className="pp-small"><button type="button" className="pp-inline" onClick={() => switchTo("forgot")}>Forgot password?</button></p>}
          {error && <p className="pp-error" role="alert">{error}</p>}
          {message && <p className="pp-ok" role="status">{message}</p>}
          <p className="pp-muted pp-small">
            {mode === "signup" ? "Already have an account? " : mode === "forgot" ? "Remembered it? " : "New here? "}
            <button type="button" className="pp-inline" onClick={() => switchTo(mode === "signin" ? "signup" : "signin")}>
              {mode === "signin" ? "Create a free account" : "Sign in"}
            </button>
          </p>
        </div>
      </section>
    </PaperShell>
  );
}
