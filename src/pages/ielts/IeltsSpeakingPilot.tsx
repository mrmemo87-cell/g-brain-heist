import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  speakingHome,
  speakingSession,
  speakingRpc,
  speakingAudio,
  speakingAi,
  shareSpeakingResult,
  estimateSpeakingBands,
  type SpeakingAiEstimates,
  speakingBandsFrom,
  emptySpeakingBands,
  SPEAKING_BAND_KEYS,
  type SpeakingBands,
  type SpeakingSessionExtras,
  type SpeakingHome,
} from "../../../services/ieltsSpeakingPilotService";
import {
  SPEAKING_CRITERIA,
  emptySpeakingFeedback,
  validateSpeakingFeedback,
  speakingTime,
  SPEAKING_PRONUNCIATION_PLACEHOLDER,
  pronunciationDraftFromListening,
  type SpeakingSession,
  type SpeakingFeedback,
  type SpeakingKey,
  type SpeakingClip,
} from "../../../services/ieltsSpeakingPilot";
import { SpeakingRecorder } from "../../components/ielts/SpeakingRecorder";
import SpeakingInterviewInsights from "../../components/ielts/SpeakingInterviewInsights";
import SpeakingMockTeacherPanel from "../../components/ielts/SpeakingMockTeacherPanel";
import SpeakingMockAnswerMap from "../../components/ielts/SpeakingMockAnswerMap";
import SpeakingAudioDock, { registerSpeakingAudio, registerSpeakingClipLoader } from "../../components/ielts/SpeakingAudioDock";
import SpeakingBandsPanel, {
  BAND_LABEL,
} from "../../components/ielts/SpeakingBandsPanel";
import "../../styles/ielts-speaking-pilot.css";
import { DISPLAY_DATE, displayDateLocale } from '../../utils/displayDate';
import IeltsTeacherPageBar from '../../components/ielts/teacher/IeltsTeacherPageBar';
type Session = SpeakingSession & { source_hash: string; can_record: boolean };
// Diagnostic Bible 2.7.0 section 10.12: a recorded-examiner mock is always labelled as unsupervised practice.
import { withIeltsLocale } from "../../i18n/ielts/IeltsLocale";
import { ENGLISH_CONTENT, useIeltsLocale } from "../../i18n/ielts/IeltsLocaleContext";
import { ieltsTranslate, type IeltsT } from "../../i18n/ielts/translate";
const english: IeltsT = (key, params) => ieltsTranslate("en", key, params);
const sittingLabel = (kind: string) =>
  kind === "practice_mock" ? "Practice mock · Recorded examiner · unsupervised" as const : kind === "same_form_practice" ? "Same-form practice" as const : "First sitting" as const;
function SoundMark() {
  return (
    <svg
      className="sp-sound-mark"
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="80" cy="80" r="67" stroke="currentColor" opacity=".16" />
      <circle cx="80" cy="80" r="51" stroke="currentColor" opacity=".28" />
      {[22, 42, 66, 88, 54, 32, 18].map((h, i) => (
        <path
          key={i}
          d={`M${38 + i * 14} ${80 - h / 2}v${h}`}
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
function Cue({ session, t = english }: { session: SpeakingSession; t?: IeltsT }) {
  const card = session.package.parts.find((p) => p.part === 2)?.cue_card;
  return card ? (
    <article className="sp-cue">
      <span className="sp-eyebrow"><span translate="no">Part 2</span> · {t("Topic card")}</span>
      <div {...ENGLISH_CONTENT}>
      <h2>{card.topic}</h2>
      <p>You should say:</p>
      <ul>
        {card.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="sp-cue-explain">{card.explain}</p>
      </div>
      <small>{t("One minute to prepare. Speak for up to two minutes. You may make notes on paper.")}</small>
    </article>
  ) : null;
}
function ClipPlayer({ clip, t = english }: { clip: SpeakingClip; t?: IeltsT }) {
  const [url, setUrl] = useState(""),
    [error, setError] = useState<"" | "We could not open this clip. Please try again." | "Playback expired or failed. Open the recording again.">(""),
    [busy, setBusy] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  // The floating player follows whichever recording was played last.
  useEffect(() => {
    if (!url || !audio.current) return;
    return registerSpeakingAudio(audio.current, `Part ${clip.part}`, clip.id);
  }, [url, clip.part, clip.id]);
  // Lets the transcript open this recording when the reader chooses "play from here".
  const loadRef = useRef<() => void>(() => undefined);
  useEffect(() => registerSpeakingClipLoader(clip.id, () => loadRef.current()), [clip.id]);
  const load = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setUrl(await speakingAudio(clip.path));
    } catch {
      setError("We could not open this clip. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  loadRef.current = () => { if (!url) void load(); };
  return (
    <article className="sp-clip">
      <div>
        <strong>
          <span translate="no">Part {clip.part}</span> · <bdi dir="ltr">{speakingTime(clip.duration_seconds)}</bdi>
        </strong>
        <span className="sp-pill">
          {t(clip.interrupted
            ? "Interrupted · review conditions"
            : "Saved recording")}
        </span>
      </div>
      {url ? (
        <audio
          ref={audio}
          controls
          src={url}
          preload="metadata"
          aria-label={`Part ${clip.part} recording`}
          onError={() => {
            setUrl("");
            setError("Playback expired or failed. Open the recording again.");
          }}
        />
      ) : (
        <button
          type="button"
          className="sp-secondary"
          disabled={busy}
          onClick={() => void load()}
        >
          {t(busy ? "Opening…" : "Listen to recording")}
        </button>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </article>
  );
}
function IeltsSpeakingPilot() {
  const { sessionId } = useParams<{ sessionId?: string }>();
  const navigate = useNavigate();
  const [home, setHome] = useState<SpeakingHome | null>(null),
    [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0);
  const [part, setPart] = useState(1),
    [question, setQuestion] = useState(0),
    [consent, setConsent] = useState(false),
    [approval, setApproval] = useState(false),
    [reviewNotes, setReviewNotes] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<string | undefined>(),
    [studentSearch, setStudentSearch] = useState(""),
    [appliedSearch, setAppliedSearch] = useState("");
  const [feedback, setFeedback] = useState<SpeakingFeedback>(
      emptySpeakingFeedback,
    ),
    [confirmed, setConfirmed] = useState(false),
    [dirty, setDirty] = useState(false),
    [aiId, setAiId] = useState<string | null>(null),
    [aiBusy, setAiBusy] = useState(false);
  const [active, setActive] = useState<SpeakingKey>("fluency_coherence"),
    [clipId, setClipId] = useState(""),
    [start, setStart] = useState("0"),
    [end, setEnd] = useState("10"),
    [now, setNow] = useState(Date.now()),
    [recordActive, setRecordActive] = useState(false);
  const actionLock = useRef(false),
    request = useRef<AbortController | null>(null),
    reviewId = useRef<string | null>(null),
    startId = useRef<string | null>(null),
    beforeAi = useRef<SpeakingFeedback | null>(null),
    autoDrafted = useRef(false),
    bandsTouched = useRef(false),
    shareRef = useRef<HTMLElement | null>(null);
  // Guided review (Diagnostic Bible 2.3.0 section 10.8): bands are set before sharing and sent with the feedback.
  const [bands, setBands] = useState<SpeakingBands>(emptySpeakingBands),
    [extras, setExtras] = useState<SpeakingSessionExtras | null>(null),
    [shareGaps, setShareGaps] = useState<string[]>([]),
    [shareError, setShareError] = useState(""),
    [sharedAt, setSharedAt] = useState<string | null>(null),
    [aiEstimates, setAiEstimates] = useState<SpeakingAiEstimates | null>(null),
    [estimating, setEstimating] = useState(false),
    [estimateError, setEstimateError] = useState("");
  const estimateTried = useRef(false);
  // Before an interview is finished: a part whose saved recordings add up to under 20 seconds almost always means the
  // microphone stopped (17 Nov 2026: a Part 1 clip of half a second). The teacher re-records it or confirms they
  // listened and the answers are in the saved recordings.
  const [shortConfirmed, setShortConfirmed] = useState(false);
  const shortParts = [1, 2, 3]
    .map((p) => ({
      part: p,
      seconds: (session?.clips ?? []).filter((c) => c.part === p).reduce((sum, c) => sum + (c.duration_seconds || 0), 0),
      saved: (session?.clips ?? []).some((c) => c.part === p),
    }))
    .filter((p) => p.saved && p.seconds < 20);
  const clipCount = session?.clips?.length ?? 0;
  useEffect(() => {
    setShortConfirmed(false);
  }, [session?.id, clipCount]);
  useEffect(() => {
    let alive = true;
    request.current?.abort();
    request.current = null;
    setLoading(true);
    setSession(null);
    setHome(null);
    setError("");
    setDirty(false);
    setAiId(null);
    setConfirmed(false);
    setPart(1);
    setQuestion(0);
    setRecordActive(false);
    reviewId.current = null;
    beforeAi.current = null;
    autoDrafted.current = false;
    bandsTouched.current = false;
    setBands(emptySpeakingBands());
    setExtras(null);
    setShareGaps([]);
    setShareError("");
    setSharedAt(null);
    setAiEstimates(null);
    setEstimating(false);
    setEstimateError("");
    estimateTried.current = false;
    (sessionId
      ? speakingSession(sessionId)
      : speakingHome(selectedStudent, appliedSearch)
    )
      .then((value) => {
        if (!alive) return;
        if (sessionId) {
          const s = value as Session;
          setSession(s);
          setFeedback(s.review?.fields ?? emptySpeakingFeedback());
          setClipId(s.clips[0]?.id ?? "");
        } else setHome(value as SpeakingHome);
      })
      .catch(() => {
        if (alive)
          setError(
            "We could not open this Speaking workspace. Check your access and connection, then try again.",
          );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      request.current?.abort();
      request.current = null;
    };
  }, [sessionId, retry, selectedStudent, appliedSearch]);
  useEffect(() => {
    if (session?.status !== "in_progress" || !session.preparation_started_at)
      return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [session?.status, session?.preparation_started_at]);
  useEffect(() => {
    if (!dirty) return;
    const protect = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  const act = async (fn: () => Promise<void>) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "We could not confirm that step. Try again.",
      );
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };
  const edit = (
    key: SpeakingKey,
    patch: Partial<SpeakingFeedback["observations"][SpeakingKey]>,
  ) => {
    setFeedback((f) => ({
      ...f,
      observations: {
        ...f.observations,
        [key]: { ...f.observations[key], ...patch },
      },
    }));
    setConfirmed(false);
    setDirty(true);
    reviewId.current = null;
  };
  const draft = async () => {
    if (!session || request.current || busy) return;
    const source = session;
    const controller = new AbortController();
    request.current = controller;
    setAiBusy(true);
    setError("");
    const timeout = setTimeout(() => controller.abort(), 100000);
    try {
      const d = await speakingAi(source.id, controller.signal);
      if (request.current !== controller) return;
      if (d.source_hash !== source.source_hash)
        throw new Error(
          "The recording changed. Reload the review before using AI.",
        );
      const f = validateSpeakingFeedback(d.fields, source.clips);
      beforeAi.current = structuredClone(feedback);
      setFeedback(f);
      setAiId(d.id);
      setConfirmed(false);
      setDirty(true);
      reviewId.current = null;
    } catch (reason) {
      if (request.current === controller)
        setError(
          reason instanceof Error
            ? reason.message
            : "AI could not finish. Your notes are unchanged.",
        );
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setAiBusy(false);
      }
    }
  };
  const addEvidence = () => {
    try {
      const span = {
        clip_id: clipId,
        start_seconds: Number(start),
        end_seconds: Number(end),
      };
      const clip = session?.clips.find((c) => c.id === span.clip_id);
      if (
        !clip ||
        !start.trim() ||
        !end.trim() ||
        !Number.isFinite(span.start_seconds) ||
        !Number.isFinite(span.end_seconds) ||
        span.start_seconds < 0 ||
        span.end_seconds <= span.start_seconds ||
        span.end_seconds > clip.duration_seconds
      )
        throw new Error(
          "Choose a saved clip and a start/end time within its duration.",
        );
      edit(active, {
        evidence: [...feedback.observations[active].evidence, span].slice(-3),
      });
      setError("");
    } catch (reason) {
      setError((reason as Error).message);
    }
  };
  const readiness = (() => {
    if (!session) return false;
    try {
      validateSpeakingFeedback(feedback, session.clips);
      return !(
        (session.incidents || session.clips.some((c) => c.interrupted)) &&
        feedback.delivery_comment.trim().length < 10
      );
    } catch {
      return false;
    }
  })();
  // Usernames (no space) read badly in sentences; use the first name only when a real name is stored.
  const studentFirstName = (() => {
    const n = session?.student_name?.trim() ?? "";
    return /\s/.test(n) ? n.split(/\s+/)[0] : "the student";
  })();
  // What is still missing before sharing, in plain words (Visual & UX Bible 1.9.0 section 13.9).
  const feedbackGaps = (): string[] => {
    if (!session) return [];
    const gaps: string[] = [];
    for (const c of SPEAKING_CRITERIA) {
      const o = feedback.observations[c.key];
      if (o.comment.trim().length < 20)
        gaps.push(`Step 2 · ${c.label}: write a comment of at least 20 characters.`);
      else if (SPEAKING_PRONUNCIATION_PLACEHOLDER.test(o.comment))
        gaps.push(
          `Step 2 · ${c.label}: the AI listening check found no words to report, so this comment is yours. Write what you heard in one or two sentences.` +
            (aiEstimates?.reasons?.pronunciation ? ` AI listening note for you only: “${aiEstimates.reasons.pronunciation}”` : ""),
        );
      else if (o.status !== "insufficient_evidence" && !o.evidence.length)
        gaps.push(`Step 2 · ${c.label}: attach one audio time span.`);
    }
    if (feedback.next_step.trim().length < 10)
      gaps.push("Step 2 · Next practice step: write at least 10 characters.");
    if (
      (session.incidents || session.clips.some((c) => c.interrupted)) &&
      feedback.delivery_comment.trim().length < 10
    )
      gaps.push("Step 2 · Interview conditions: add a short note about the interruption.");
    if (!gaps.length && !readiness)
      gaps.push("Step 2: check the audio time spans; one is outside its recording.");
    return gaps;
  };
  const bandGaps = SPEAKING_BAND_KEYS.filter((k) => bands[k] === null).map(
    (k) => `Step 3 · Choose the ${BAND_LABEL[k] === "Teacher Speaking band" ? "Teacher Speaking band" : `${BAND_LABEL[k]} band`}.`,
  );
  const setBand = (key: keyof SpeakingBands, value: number | null) => {
    bandsTouched.current = true;
    setBands((b) => ({ ...b, [key]: value }));
    setConfirmed(false);
    setDirty(true);
    setShareGaps([]);
    reviewId.current = null;
  };
  // When the AI draft was written from text it leaves a "not assessed" placeholder for Pronunciation. If the audio
  // listening pass (Diagnostic Bible 10.7) heard mispronounced words, use those as the Pronunciation draft so the
  // teacher checks a real comment instead of writing one from nothing. The teacher still confirms before sharing.
  const pronunciationComment = feedback.observations.pronunciation.comment;
  useEffect(() => {
    if (!session?.can_review || !extras || !SPEAKING_PRONUNCIATION_PLACEHOLDER.test(pronunciationComment)) return;
    const heard = pronunciationDraftFromListening(extras.analysis, session.clips);
    if (!heard) return;
    setFeedback((current) =>
      SPEAKING_PRONUNCIATION_PLACEHOLDER.test(current.observations.pronunciation.comment)
        ? { ...current, observations: { ...current.observations, pronunciation: heard } }
        : current,
    );
    setConfirmed(false);
    setDirty(true);
  }, [session?.can_review, session?.clips, extras, pronunciationComment]);
  const onExtras = (next: SpeakingSessionExtras) => {
    setExtras(next);
    if (next.ai_estimates) setAiEstimates(next.ai_estimates);
    if (!bandsTouched.current && next.part_bands)
      setBands(speakingBandsFrom(next.part_bands));
  };
  const share = () => {
    if (!session) return;
    const gaps = [
      ...feedbackGaps(),
      ...bandGaps,
      ...(confirmed ? [] : ["Tick the box to confirm you listened to all three parts."]),
    ];
    setShareGaps(gaps);
    setShareError("");
    if (gaps.length) return;
    void act(async () => {
      reviewId.current ??= crypto.randomUUID();
      try {
        const s = await shareSpeakingResult<Session>({
          sessionId: session.id,
          reviewId: reviewId.current,
          expectedReviewId: session.review?.id ?? null,
          sourceHash: session.source_hash,
          fields: feedback,
          confirmed,
          aiDraftId: aiId,
          bands,
        });
        reviewId.current = null;
        bandsTouched.current = false;
        setSession(s);
        setDirty(false);
        setConfirmed(false);
        setSharedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      } catch (e) {
        setShareError((e as Error).message);
      }
    });
  };
  // Teacher-only AI band estimates (Bible 2.5.0 section 10.10) start once the transcripts are ready; one per recording set.
  useEffect(() => {
    if (
      !session?.can_review ||
      session.status !== "submitted" ||
      !extras ||
      extras.missing_clips ||
      !extras.analysis.length ||
      extras.ai_estimates ||
      estimateTried.current
    )
      return;
    estimateTried.current = true;
    setEstimating(true);
    setEstimateError("");
    estimateSpeakingBands(session.id)
      .then((e) => setAiEstimates(e))
      .catch((e) => setEstimateError((e as Error).message))
      .finally(() => setEstimating(false));
  }, [session?.id, session?.can_review, session?.status, extras]);
  const applyEstimates = () => {
    if (!aiEstimates) return;
    bandsTouched.current = true;
    setBands((b) => {
      const next = { ...b };
      for (const k of SPEAKING_BAND_KEYS) {
        const v = aiEstimates.bands[k];
        if (v !== null && v !== undefined) next[k] = v;
      }
      return next;
    });
    setConfirmed(false);
    setDirty(true);
    setShareGaps([]);
    reviewId.current = null;
  };
  // The AI draft starts by itself when the teacher has written nothing yet; a ready draft is reused, not paid again.
  useEffect(() => {
    if (
      !session ||
      !session.can_review ||
      session.status !== "submitted" ||
      session.review ||
      autoDrafted.current ||
      aiId ||
      aiBusy ||
      dirty
    )
      return;
    const empty =
      SPEAKING_CRITERIA.every((c) => !feedback.observations[c.key].comment.trim()) &&
      !feedback.next_step.trim();
    if (!empty) return;
    autoDrafted.current = true;
    void draft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, session?.status, session?.review, aiId, aiBusy, dirty]);
  // The learner's view follows the page language; the teacher's studio stays English (IELTS Visual & UX Bible 14.66).
  const locale = useIeltsLocale();
  const learner = home ? !home.can_teacher : session ? !session.can_review : true;
  const t = learner ? locale.t : english;
  const known = learner ? locale.known : (text: string) => text;
  const page = learner ? { dir: locale.dir, lang: locale.language, "data-ielts-language": locale.language } : { dir: "ltr" as const, lang: "en" };
  const header = (
    <header className="sp-hero">
      <div>
        <a className="sp-back" href="/ielts">
          <span aria-hidden="true" className="ielts-go">←</span> {learner ? t("IELTS home") : "IELTS dashboard"}
        </a>
        <span className="sp-eyebrow">Brains Heist · {learner ? t("Speaking interview") : "Speaking studio"}</span>
        <h1>
          {session?.status === "submitted"
            ? session.can_review
              ? "Listen. Notice. Guide."
              : t(session.review
                ? "Your voice. Your next step."
                : "Your interview is saved.")
            : t("A conversation that reveals your starting point.")}
        </h1>
        <p>
          {session
            ? learner ? <><span {...ENGLISH_CONTENT}>{session.student_name}</span> · {t(sittingLabel(session.evidence_kind))} · {t("Confidence: low")}</> : `${session.student_name} · ${sittingLabel(session.evidence_kind)} · Confidence: low`
            : t("Three parts. A real conversation. Clear feedback from your teacher.")}
        </p>
      </div>
      <SoundMark />
    </header>
  );
  return (
    <>
    <IeltsTeacherPageBar active={sessionId ? "reviews" : "speaking"} />
    <main className="sp-page" {...page}>
      {header}
      {error && (
        <div className="sp-alert" role="alert">
          {known(error)}
          <button
            className="sp-secondary"
            type="button"
            onClick={() => setRetry((n) => n + 1)}
            disabled={busy || recordActive || aiBusy || dirty}
          >
            {t("Check access again")}
          </button>
        </div>
      )}
      {loading ? (
        <section className="sp-card" role="status">
          {t("Opening your Speaking workspace…")}
        </section>
      ) : home ? (
        home.available ? (
          <>
            <section className="sp-card sp-intro">
              <span className="sp-pill">
                {t(home.published
                  ? "Reviewed Speaking interview"
                  : home.approved
                    ? "Named-user pilot"
                    : "Content review · draft")}
              </span>
              <h2>
                {home.can_teacher
                  ? home.student_name
                    ? `Interview with ${home.student_name}`
                    : "Choose your student"
                  : t("Your Speaking starting point")}
              </h2>
              <p>
                {home.can_teacher
                  ? "Conduct the interview in person. This device records both speakers. The student can open the topic card from their account."
                  : t("Your teacher will guide the interview and record your answers. Your feedback will appear here after review.")}
              </p>
              {home.can_teacher && home.published && (
                <fieldset disabled={busy}>
                  <legend>Choose an eligible student</legend>
                  <label>
                    Find a student by name
                    <input
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                  </label>
                  <button
                    className="sp-secondary"
                    type="button"
                    onClick={() => {
                      setConsent(false);
                      startId.current = null;
                      setAppliedSearch(studentSearch.trim());
                      setSelectedStudent(undefined);
                      setRetry((n) => n + 1);
                    }}
                  >
                    Find students
                  </button>
                  <label>
                    Student · up to 50 matches
                    <select
                      value={home.student_id ?? ""}
                      onChange={(e) => {
                        setConsent(false);
                        startId.current = null;
                        setSelectedStudent(e.target.value || undefined);
                      }}
                    >
                      {!home.student_id && (
                        <option value="">No matching students</option>
                      )}
                      {home.student_id &&
                        !home.students?.some(
                          (s) => s.id === home.student_id,
                        ) && (
                          <option value={home.student_id}>
                            {home.student_name}
                          </option>
                        )}
                      {home.students?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!home.students?.length && (
                    <p>No matching eligible students. Try another name.</p>
                  )}
                </fieldset>
              )}
              <div className="sp-three">
                {([
                  "Familiar topics",
                  "Your long turn",
                  "Deeper discussion",
                ] as const).map((name, i) => (
                  <div key={name}>
                    <span>{i + 1} · {t(name)}</span>
                    <strong>
                      {t(i === 1 ? "1 min to prepare" : "4–5 minutes")}
                    </strong>
                    <small>
                      {t(i === 1
                        ? "Then speak for up to 2 minutes"
                        : "Natural answers and follow-up questions")}
                    </small>
                  </div>
                ))}
              </div>
              {home.can_teacher && home.approved && home.student_id && (
                <>
                  <label className="sp-check">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    The student agrees to recording and understands that the
                    teacher may use AI to draft feedback.
                  </label>
                  <button
                    className="sp-primary"
                    disabled={busy || !consent}
                    onClick={() =>
                      void act(async () => {
                        startId.current ??= crypto.randomUUID();
                        const id = await speakingRpc<string>(
                          "rpc_ielts_start_speaking_interview",
                          {
                            p_student_id: home.student_id,
                            p_session_id: startId.current,
                            p_consent: true,
                          },
                        );
                        navigate(`/ielts/speaking-pilot/${id}`);
                      })
                    }
                  >
                    {busy
                      ? "Preparing…"
                      : home.sessions?.some((s) => s.status === "in_progress")
                        ? "Continue interview"
                        : "Start interview"}
                  </button>
                </>
              )}
              {!home.approved && !home.can_teacher && (
                <p>{t("The teacher is reviewing the interview questions before the pilot begins.")}</p>
              )}
            </section>
            {home.can_teacher && home.package && (
              <details className="sp-card" open={!home.approved}>
                <summary>
                  Review the interview package · {home.package.version}
                </summary>
                <p>{home.package.rights}</p>
                <h3>Teacher guidance</h3>
                <ol>
                  {home.package.teacher_instructions.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
                {home.package.parts.map((p) => (
                  <section key={p.part}>
                    <h3>
                      Part {p.part} · {p.title}
                    </h3>
                    {p.cue_card && (
                      <>
                        <p>
                          <strong>{p.cue_card.topic}</strong>
                        </p>
                        <ul>
                          {p.cue_card.points.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                        <p>{p.cue_card.explain}</p>
                      </>
                    )}
                    <ol>
                      {[...p.questions, ...(p.follow_ups ?? [])].map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ol>
                    <small>
                      Samples: {p.constructs.join(", ").replaceAll("_", " ")}
                    </small>
                  </section>
                ))}
                <h3>Assessment criteria</h3>
                {home.package.criteria.map((c) => (
                  <p key={c.key}>
                    <strong>{c.label}:</strong> {c.focus}
                  </p>
                ))}
                {!home.approved && home.can_approve && (
                  <fieldset disabled={busy}>
                    <legend>
                      Approve this exact version for Gulzada’s pilot
                    </legend>
                    <label className="sp-check">
                      <input
                        type="checkbox"
                        checked={approval}
                        onChange={(e) => setApproval(e.target.checked)}
                      />
                      I reviewed the instructions, task design, skill mapping,
                      timing and original-content rights.
                    </label>
                    <label>
                      Review note
                      <textarea
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        placeholder="What you checked and any conditions for this pilot"
                      />
                    </label>
                    <button
                      className="sp-primary"
                      disabled={!approval || reviewNotes.trim().length < 10}
                      onClick={() =>
                        void act(async () =>
                          setHome(
                            await speakingRpc<SpeakingHome>(
                              "rpc_ielts_approve_speaking_pilot",
                              {
                                p_content_hash: home.content_hash,
                                p_review_record: {
                                  editorial: true,
                                  task_design: true,
                                  taxonomy: true,
                                  difficulty_timing: true,
                                  rights: true,
                                  notes: reviewNotes,
                                },
                              },
                            ),
                          ),
                        )
                      }
                    >
                      Approve and enable Gulzada’s pilot
                    </button>
                    <p>
                      This enables only the named pilot. Public access remains
                      closed.
                    </p>
                  </fieldset>
                )}
              </details>
            )}
            {home.can_teacher && home.student_id && (
              <SpeakingMockTeacherPanel studentId={home.student_id} studentName={home.student_name} students={home.students} />
            )}
            {!!home.sessions?.length && (
              <section className="sp-card">
                <h2>Saved interviews</h2>
                {home.sessions.map((s) => (
                  <article className="sp-session-row" key={s.id}>
                    <div>
                      <strong>
                        {s.reviewed
                          ? "Teacher feedback ready"
                          : s.status === "submitted"
                            ? "Awaiting teacher review"
                            : "Interview in progress"}
                      </strong>
                      <p>
                        {new Date(s.created_at).toLocaleDateString(displayDateLocale(), DISPLAY_DATE)} ·{" "}
                        {sittingLabel(s.evidence_kind)}
                      </p>
                    </div>
                    <button
                      className="sp-secondary"
                      onClick={() => navigate(`/ielts/speaking-pilot/${s.id}`)}
                    >
                      Open interview →
                    </button>
                  </article>
                ))}
              </section>
            )}
          </>
        ) : (
          <section className="sp-card">
            <h2>{t("Speaking is not available for this account.")}</h2>
            <p>{t("Continue with your available IELTS practice from the dashboard.")}</p>
          </section>
        )
      ) : session ? (
        <>
          {session.status === "in_progress" && session.can_record ? (
            <>
              <nav className="sp-steps" aria-label="Interview parts">
                {session.package.parts.map((p) => (
                  <button
                    key={p.part}
                    aria-current={part === p.part ? "step" : undefined}
                    className={part === p.part ? "is-active" : ""}
                    disabled={
                      recordActive ||
                      busy ||
                      (p.part > 1 &&
                        !session.clips.some((c) => c.part === p.part - 1))
                    }
                    onClick={() => {
                      setPart(p.part);
                      setQuestion(0);
                    }}
                  >
                    <span>0{p.part}</span>
                    {p.title}
                    <small>
                      {session.clips.some((c) => c.part === p.part)
                        ? "Recording saved"
                        : "To record"}
                    </small>
                  </button>
                ))}
              </nav>
              <div className="sp-interview-grid">
                <section className="sp-card sp-question">
                  {part === 2 ? (
                    <>
                      <Cue session={session} />
                      <div className="sp-preparation">
                        <strong>
                          {session.preparation_started_at
                            ? speakingTime(
                                Math.max(
                                  0,
                                  60 -
                                    (now -
                                      Date.parse(
                                        session.preparation_started_at,
                                      )) /
                                      1000,
                                ),
                              )
                            : "1:00"}
                        </strong>
                        <p>
                          {session.preparation_started_at
                            ? "Preparation time remaining"
                            : "Give the student the topic card and paper for notes."}
                        </p>
                        {!session.preparation_started_at && (
                          <button
                            className="sp-primary"
                            disabled={busy || recordActive}
                            onClick={() =>
                              void act(async () =>
                                setSession(
                                  await speakingRpc<Session>(
                                    "rpc_ielts_speaking_prepare",
                                    { p_session_id: session.id },
                                  ),
                                ),
                              )
                            }
                          >
                            Start one-minute preparation
                          </button>
                        )}
                      </div>
                      <details>
                        <summary>
                          Brief follow-up questions after the long turn
                        </summary>
                        <ul>
                          {session.package.parts[1].follow_ups?.map((q) => (
                            <li key={q}>{q}</li>
                          ))}
                        </ul>
                        <p>
                          Ask these aloud after stopping the two-minute
                          recording. Record a separate brief follow-up clip if
                          needed.
                        </p>
                      </details>
                    </>
                  ) : (
                    <>
                      <span className="sp-eyebrow">
                        Part {part} · Question {question + 1}
                      </span>
                      <h2>
                        {
                          session.package.parts.find((p) => p.part === part)
                            ?.questions[question]
                        }
                      </h2>
                      <p className="sp-coach">
                        Ask naturally, then listen. Use a neutral follow-up when
                        helpful. Move on without correcting the student.
                      </p>
                      <div className="sp-actions">
                        <button
                          className="sp-secondary"
                          disabled={question === 0}
                          onClick={() => setQuestion((q) => q - 1)}
                        >
                          Previous
                        </button>
                        <button
                          className="sp-primary"
                          disabled={
                            question >=
                            (session.package.parts.find((p) => p.part === part)
                              ?.questions.length ?? 0) -
                              1
                          }
                          onClick={() => setQuestion((q) => q + 1)}
                        >
                          Next question →
                        </button>
                      </div>
                    </>
                  )}
                  <details>
                    <summary>Interview guidance</summary>
                    <ul>
                      {session.package.teacher_instructions.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </details>
                </section>
                <aside className="sp-card">
                  <h2>Capture the conversation</h2>
                  <SpeakingRecorder
                    session={session}
                    part={part}
                    onSaved={(s) => setSession(s as Session)}
                    onActiveChange={setRecordActive}
                    enabled={
                      part !== 2 ||
                      (!!session.preparation_started_at &&
                        now - Date.parse(session.preparation_started_at) >=
                          60000)
                    }
                  />
                  <p className="sp-muted">
                    Record both voices. Microphone checks are discarded;
                    interview clips remain in the attempt.
                  </p>
                </aside>
              </div>
              <section className="sp-card">
                <h2>Saved evidence</h2>
                {session.clips.map((c) => (
                  <ClipPlayer key={c.id} clip={c} />
                ))}
                {session.clips.length === 0 && (
                  <p>
                    Your recordings will appear here after upload is confirmed.
                  </p>
                )}
                {shortParts.length > 0 && (
                  <div className="sp-alert" role="alert" data-testid="speaking-short-parts">
                    <p>
                      {shortParts
                        .map((p) => `Part ${p.part} is only ${speakingTime(p.seconds)}`)
                        .join(" · ")}
                      . A recording that short usually means the microphone stopped. Record{" "}
                      {shortParts.length === 1 ? "it" : "them"} again before finishing.
                    </p>
                    <label className="sp-check">
                      <input
                        type="checkbox"
                        checked={shortConfirmed}
                        onChange={(e: { target: { checked: boolean } }) => setShortConfirmed(e.target.checked)}
                      />
                      I listened: the answers for {shortParts.map((p) => `Part ${p.part}`).join(" and ")} are in the saved recordings. Finish anyway.
                    </label>
                  </div>
                )}
                <button
                  className="sp-primary"
                  disabled={
                    busy ||
                    recordActive ||
                    (shortParts.length > 0 && !shortConfirmed) ||
                    ![1, 2, 3].every((p) =>
                      session.clips.some((c) => c.part === p),
                    )
                  }
                  onClick={() =>
                    void act(async () =>
                      setSession(
                        await speakingRpc<Session>(
                          "rpc_ielts_submit_speaking_pilot",
                          { p_session_id: session.id },
                        ),
                      ),
                    )
                  }
                >
                  Finish interview and open review
                </button>
                <p>
                  Short or interrupted answers are preserved as limited
                  evidence. Timing alone never becomes a language score.
                </p>
              </section>
            </>
          ) : session.status === "in_progress" ? (
            <section className="sp-card">
              {session.evidence_kind === "practice_mock" ? (
                <p>
                  {session.can_review
                    ? "The student is taking this practice mock on their own. It appears for review once all three parts are saved."
                    : t("Your practice mock is still open. Continue it from your Journey.")}
                </p>
              ) : (
                <>
                  <p>{t("Your teacher is guiding and recording the interview. Open this topic card when your teacher tells you to.")}</p>
                  <Cue session={session} t={t} />
                </>
              )}
              <button
                className="sp-secondary"
                onClick={() => setRetry((n) => n + 1)}
              >
                {t("Check for saved feedback")}
              </button>
            </section>
          ) : (
            <>
              {session.can_review && (
                <nav className="sp-steps" aria-label="Review steps">
                  {[
                    {
                      n: 1,
                      label: "Listen and read",
                      hint: extras
                        ? extras.missing_clips
                          ? "Transcripts on the way"
                          : "Transcripts ready"
                        : "Loading transcripts",
                      done: !!extras && !extras.missing_clips && extras.analysis.length > 0,
                      href: "#sp-step-1",
                    },
                    {
                      n: 2,
                      label: "Check feedback",
                      hint: aiBusy
                        ? "AI is drafting…"
                        : readiness
                          ? "Ready"
                          : `${feedbackGaps().length} to finish`,
                      done: readiness,
                      href: "#sp-step-2",
                    },
                    {
                      n: 3,
                      label: "Bands and share",
                      hint:
                        session.review && !dirty
                          ? "Shared with the student"
                          : bandGaps.length
                            ? `${bandGaps.length} of 8 bands to set`
                            : "Ready to share",
                      done: !!session.review && !dirty,
                      href: "#sp-step-3",
                    },
                  ].map((st) => (
                    <a
                      key={st.n}
                      href={st.href}
                      className={`sp-step${st.done ? " is-done" : ""}`}
                    >
                      <span className="sp-step-dot" aria-hidden="true">
                        {st.done ? "✓" : st.n}
                      </span>
                      <span className="sp-step-text">
                        <b>{st.label}</b>
                        <small>{st.hint}</small>
                      </span>
                    </a>
                  ))}
                </nav>
              )}
              {/* Once shared, the result hero says it all; this card stays only for waiting students or special notes. */}
              {!session.can_review &&
                (!session.review ||
                  session.evidence_kind === "same_form_practice" ||
                  session.incidents > 0 ||
                  session.clips.some((c) => c.interrupted)) && (
              <section className="sp-card">
                {!session.review && (
                  <>
                    <span className="sp-pill">
                      {t("Awaiting teacher review")} · {t("Confidence: low")}
                    </span>
                    <h2>{t("Your Speaking starting point")}</h2>
                    <p>{t("This interview samples all three parts. Your teacher listens to every part and gives a Speaking band, a band for each part and a band for each criterion. It is not an official IELTS result.")}</p>
                  </>
                )}
                {session.evidence_kind === "same_form_practice" && (
                  <p>{t("These questions were used before. This repeat is practice and does not measure improvement.")}</p>
                )}
                {(session.incidents > 0 ||
                  session.clips.some((c) => c.interrupted)) && (
                  <p className="sp-alert">{t("An interruption was recorded. Your teacher will consider the conditions when reviewing.")}</p>
                )}
              </section>
              )}
              {!session.can_review && (
                <SpeakingInterviewInsights session={session} />
              )}
              <SpeakingAudioDock />
              <div
                className={
                  session.can_review ? "sp-review-flow" : "sp-review-grid"
                }
              >
                <section className="sp-card" id="sp-step-1">
                  <span className="sp-eyebrow">{t("Original recordings")}</span>
                  <h2>{t(learner ? "Listen to your recordings" : "Listen to the evidence")}</h2>
                  {session.clips.map((c) => (
                    <ClipPlayer key={c.id} clip={c} t={t} />
                  ))}
                  {session.evidence_kind === "practice_mock" && <SpeakingMockAnswerMap sessionId={session.id} />}
                  <details>
                    <summary>{t("Questions and topic card")}</summary>
                    {session.package.parts.map((p) => (
                      <section key={p.part} {...ENGLISH_CONTENT}>
                        <h3>Part {p.part}</h3>
                        <ul>
                          {p.questions.map((q) => (
                            <li key={q}>{q}</li>
                          ))}
                        </ul>
                      </section>
                    ))}
                    <Cue session={session} t={t} />
                  </details>
                </section>
                {session.can_review && (
                  <SpeakingInterviewInsights
                    session={session}
                    onExtras={onExtras}
                  />
                )}
                {session.can_review ? (
                  <>
                  <section className="sp-card sp-review" id="sp-step-2">
                    <div className="sp-ai" aria-busy={aiBusy}>
                      <span className="sp-eyebrow">
                        Step 2 · Check feedback
                      </span>
                      <h2>AI writes the first draft. You make it right.</h2>
                      <p>
                        {aiBusy
                          ? "AI is listening to all three parts and writing a comment for each criterion, a next step and audio time spans. It takes about a minute."
                          : aiId
                            ? "The AI draft is in the boxes below. Read each criterion, change anything you disagree with, then go to step 3. AI never sets a band."
                            : "AI can listen to the saved audio and write a first comment for each criterion. You check and edit everything before it is shared. AI never sets a band."}
                      </p>
                      <button
                        className="sp-primary"
                        disabled={aiBusy || busy || !!aiId}
                        onClick={() => void draft()}
                      >
                        {aiBusy
                          ? "Listening and preparing your feedback…"
                          : aiId
                            ? "AI draft added"
                            : "Draft feedback with AI"}
                      </button>
                      {aiBusy && (
                        <div className="sp-loading" role="status">
                          AI is listening to the interview. Your notes stay
                          unchanged until the complete draft is ready.
                        </div>
                      )}
                      {aiId &&
                        beforeAi.current &&
                        (SPEAKING_CRITERIA.some(
                          (c) =>
                            beforeAi.current!.observations[c.key].comment.trim(),
                        ) ||
                          !!beforeAi.current.next_step.trim()) && (
                        <button
                          className="sp-secondary"
                          disabled={busy}
                          onClick={() => {
                            setFeedback(beforeAi.current!);
                            beforeAi.current = null;
                            setAiId(null);
                            setConfirmed(false);
                            setDirty(true);
                          }}
                        >
                          Restore my notes
                        </button>
                      )}
                    </div>
                    <fieldset disabled={busy || aiBusy}>
                      <legend className="sp-sr">Teacher review</legend>
                      <nav className="sp-criteria" aria-label="Review criteria">
                        {SPEAKING_CRITERIA.map((c) => (
                          <button
                            className={active === c.key ? "is-active" : ""}
                            key={c.key}
                            type="button"
                            onClick={() => {
                              setActive(c.key);
                              setError("");
                            }}
                            aria-pressed={active === c.key}
                          >
                            {c.label}
                            <small>
                              {feedback.observations[c.key].comment.trim()
                                .length >= 20 &&
                              (feedback.observations[c.key].status ===
                                "insufficient_evidence" ||
                                feedback.observations[c.key].evidence.length)
                                ? "Draft complete"
                                : "Needs input"}
                            </small>
                          </button>
                        ))}
                      </nav>
                      <h3>
                        {SPEAKING_CRITERIA.find((c) => c.key === active)?.label}
                      </h3>
                      <p>
                        {SPEAKING_CRITERIA.find((c) => c.key === active)?.focus}
                      </p>
                      <label>
                        Observation
                        <select
                          value={feedback.observations[active].status}
                          onChange={(e) =>
                            edit(active, {
                              status: e.target
                                .value as SpeakingFeedback["observations"][SpeakingKey]["status"],
                            })
                          }
                        >
                          <option value="insufficient_evidence">
                            Not enough evidence
                          </option>
                          <option value="observed">
                            Observed in this interview
                          </option>
                          <option value="developing">Practise next</option>
                        </select>
                      </label>
                      <label>
                        ★ Your feedback to the student
                        <textarea
                          value={feedback.observations[active].comment}
                          maxLength={900}
                          rows={5}
                          onChange={(e) =>
                            edit(active, { comment: e.target.value })
                          }
                          placeholder="What went well? What should the student try next? Use simple language."
                        />
                      </label>
                      <div className="sp-evidence">
                        <strong>Audio evidence</strong>
                        <p>
                          {feedback.observations[active].status ===
                          "insufficient_evidence"
                            ? "Optional when there is not enough evidence."
                            : "Attach at least one time span that supports your observation."}{" "}
                          Listen to the clip and check the suggested times.
                        </p>
                        {feedback.observations[active].evidence.map((e, i) => (
                          <div key={i} className="sp-span">
                            Part{" "}
                            {
                              session.clips.find((c) => c.id === e.clip_id)
                                ?.part
                            }{" "}
                            · {speakingTime(e.start_seconds)}–
                            {speakingTime(e.end_seconds)}
                            <button
                              type="button"
                              onClick={() =>
                                edit(active, {
                                  evidence: feedback.observations[
                                    active
                                  ].evidence.filter((_, n) => n !== i),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        <label>
                          Recording
                          <select
                            value={clipId}
                            onChange={(e) => setClipId(e.target.value)}
                          >
                            <option value="">Choose a clip</option>
                            {session.clips.map((c, i) => (
                              <option key={c.id} value={c.id}>
                                Part {c.part} · Clip {i + 1} ·{" "}
                                {speakingTime(c.duration_seconds)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="sp-time-inputs">
                          <label>
                            Start · seconds
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              value={start}
                              onChange={(e) => setStart(e.target.value)}
                            />
                          </label>
                          <label>
                            End · seconds
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              value={end}
                              onChange={(e) => setEnd(e.target.value)}
                            />
                          </label>
                          <button
                            className="sp-secondary"
                            type="button"
                            onClick={addEvidence}
                          >
                            Attach span
                          </button>
                        </div>
                      </div>
                      <label>
                        ★ Next practice step
                        <textarea
                          value={feedback.next_step}
                          maxLength={900}
                          onChange={(e) => {
                            setFeedback((f) => ({
                              ...f,
                              next_step: e.target.value,
                            }));
                            setConfirmed(false);
                            setDirty(true);
                            reviewId.current = null;
                          }}
                        />
                      </label>
                      <label>
                        ★ Note on interview conditions
                        <textarea
                          value={feedback.delivery_comment}
                          maxLength={900}
                          onChange={(e) => {
                            setFeedback((f) => ({
                              ...f,
                              delivery_comment: e.target.value,
                            }));
                            setConfirmed(false);
                            setDirty(true);
                            reviewId.current = null;
                          }}
                          placeholder="Required after an interruption. Explain the conditions without guessing their effect."
                        />
                      </label>
                    </fieldset>
                  </section>
                  <section
                    className="sp-card sp-share"
                    id="sp-step-3"
                    ref={shareRef}
                    aria-labelledby="sp-step-3-title"
                  >
                    <span className="sp-eyebrow">Step 3 · Bands and share</span>
                    <h2 id="sp-step-3-title">Give your bands, then share once.</h2>
                    <p>
                      AI suggests a cautious estimate for every band. Check each
                      one against what you heard, change any you disagree with,
                      then confirm. The Teacher Speaking band is what{" "}
                      {studentFirstName} sees first. Everything is sent
                      together.
                    </p>
                    <SpeakingBandsPanel
                      estimates={aiEstimates}
                      estimating={estimating}
                      estimateError={estimateError}
                      onUseEstimates={applyEstimates}
                      bands={bands}
                      onChange={setBand}
                      disabled={busy}
                      studentName={studentFirstName}
                      partTitles={Object.fromEntries(
                        session.package.parts.map((p) => [p.part, p.title]),
                      )}
                    />
                    <label className="sp-check">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => {
                          setConfirmed(e.target.checked);
                          setShareGaps([]);
                        }}
                      />
                      I listened to all three parts, checked the feedback and
                      chose these bands myself.
                    </label>
                    <button
                      className="sp-primary sp-share-button"
                      aria-busy={busy}
                      onClick={share}
                    >
                      {busy
                        ? "Sharing…"
                        : session.review
                          ? `Share updated result with ${studentFirstName}`
                          : `Share result with ${studentFirstName}`}
                    </button>
                    {shareGaps.length > 0 && (
                      <div className="sp-gaps" role="alert">
                        <strong>Almost there. Still to do:</strong>
                        <ul>
                          {shareGaps.map((g) => (
                            <li key={g}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {shareError && (
                      <p className="sp-alert" role="alert">
                        {shareError}
                      </p>
                    )}
                    {session.review && !dirty && (
                      <p className="sp-shared" role="status">
                        ✓ Shared{sharedAt ? ` at ${sharedAt}` : ""}.{" "}
                        {studentFirstName} can see the feedback and every band
                        now. Change anything and share again to update it.
                      </p>
                    )}
                    <p className="sp-fine">
                      Every band is your judgment. It is labelled “Not an
                      official IELTS result” for the student.
                    </p>
                  </section>
                  </>
                ) : (
                  <section className="sp-card">
                    {session.review ? (
                      <>
                        <span className="sp-eyebrow">{t("Teacher feedback")}</span>
                        <h2>{t("Your next step starts here.")}</h2>
                        {SPEAKING_CRITERIA.map((c) => (
                          <article key={c.key} className="sp-student-note">
                            <h3 {...ENGLISH_CONTENT}>{c.label}</h3>
                            <span className="sp-pill">
                              {t(session.review!.fields.observations[c.key]
                                .status === "insufficient_evidence"
                                ? "More evidence needed"
                                : session.review!.fields.observations[c.key]
                                      .status === "developing"
                                  ? "Practise next"
                                  : "Observed in this interview")}
                            </span>
                            <p>
                              <strong>{t("Your teacher says")}</strong>
                            </p>
                            <p {...ENGLISH_CONTENT}>
                              {
                                session.review!.fields.observations[c.key]
                                  .comment
                              }
                            </p>
                          </article>
                        ))}
                        <article className="sp-student-note">
                          <h3>{t("Your teacher’s next practice step")}</h3>
                          <p {...ENGLISH_CONTENT}>{session.review.fields.next_step}</p>
                        </article>
                        {session.review.fields.delivery_comment && (
                          <article className="sp-student-note">
                            <h3>{t("Your teacher’s note on conditions")}</h3>
                            <p {...ENGLISH_CONTENT}>{session.review.fields.delivery_comment}</p>
                          </article>
                        )}
                      </>
                    ) : (
                      <>
                        <h2>{t("Your teacher will review your interview.")}</h2>
                        <p>{t("Your recordings are saved. Come back here to read your teacher’s feedback and next practice step.")}</p>
                        <button
                          className="sp-secondary"
                          onClick={() => setRetry((n) => n + 1)}
                        >
                          {t("Check for feedback")}
                        </button>
                      </>
                    )}
                  </section>
                )}
              </div>
            </>
          )}
        </>
      ) : null}
      <footer className="sp-footer">
        {learner ? <>Brains Heist · {t("Not an official IELTS result")}</> : "Brains Heist development snapshot · Not an official IELTS result."}
      </footer>
    </main>
    </>
  );
}
export default withIeltsLocale(IeltsSpeakingPilot);
