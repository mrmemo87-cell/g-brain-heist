import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../../../services/supabaseClient";
import {
  localSpeaking,
  speakingRpc,
  uploadSpeakingAudio,
  type LocalSpeakingAudio,
} from "../../../services/ieltsSpeakingPilotService";
import {
  speakingTime,
  type SpeakingSession,
} from "../../../services/ieltsSpeakingPilot";
import { stopBackgroundMusic } from "../../../services/audioService";
export interface RecordingWorkflow<T> {
  begin: (id: string, clip: string, part: number) => Promise<unknown>;
  upload: (audio: LocalSpeakingAudio) => Promise<T>;
  incident: (id: string) => Promise<unknown>;
  abandon: (id: string, clip: string) => Promise<unknown>;
}
import { useIeltsLocale } from "../../i18n/ielts/IeltsLocaleContext";
import { ieltsTranslate, type IeltsT } from "../../i18n/ielts/translate";
const english: IeltsT = (key, params) => ieltsTranslate("en", key, params);
interface Props<T extends { id: string }> {
  workflow?: RecordingWorkflow<T>;
  session: T;
  part: number;
  onSaved: (session: T) => void;
  enabled: boolean;
  onActiveChange: (active: boolean) => void;
}
export function SpeakingRecorder<T extends { id: string } = SpeakingSession>({
  session,
  part,
  onSaved,
  enabled,
  onActiveChange,
  workflow,
}: Props<T>) {
  // The practice recorder follows the page language; the teacher-led interview recorder stays English.
  const locale = useIeltsLocale();
  const t = workflow ? locale.t : english;
  const known = workflow ? locale.known : (text: string) => text;
  const [recording, setRecording] = useState(false),
    [busy, setBusy] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [error, setError] = useState("");
  // Set when a recording stops by itself (page hidden, microphone lost, device storage failed): shown as a full-width
  // "Not recording" bar until the next recording starts, so a stopped clip is never mistaken for a running one.
  const [lost, setLost] = useState<{ part: number; seconds: number } | null>(null);
  const [pending, setPending] = useState<LocalSpeakingAudio[]>([]),
    [tested, setTested] = useState(false),
    [testUrl, setTestUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    current = useRef<LocalSpeakingAudio | null>(null);
  const writes = useRef<Promise<unknown>>(Promise.resolve()),
    mounted = useRef(true),
    started = useRef(0),
    timer = useRef<ReturnType<typeof setInterval> | null>(null),
    lock = useRef(false);
  const latest = useRef({ session, onSaved, workflow });
  latest.current = { session, onSaved, workflow };
  const testUrlRef = useRef("");
  useEffect(() => {
    onActiveChange(recording || busy || pending.some((a) => !a.archived));
  }, [recording, busy, pending, onActiveChange]);
  const stop = (interrupted = false) => {
    if (current.current && interrupted) current.current.interrupted = true;
    if (interrupted && recorder.current?.state === "recording" && mounted.current) {
      setLost({ part: current.current?.part ?? part, seconds: (Date.now() - started.current) / 1000 });
      try {
        navigator.vibrate?.([300, 150, 300, 150, 300]);
      } catch {
        /* vibration is optional */
      }
    }
    if (recorder.current?.state === "recording") recorder.current.stop();
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => {
    mounted.current = true;
    stopBackgroundMusic();
    const recover = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (!data.user) return;
        const rows = (await localSpeaking("list")).filter(
          (a) => a.ownerId === data.user!.id && a.sessionId === session.id,
        );
        if (mounted.current) {
          setPending(rows);
          if (rows.some((a) => !a.complete))
            setError(
              "An interrupted recording was recovered. Save it as an interrupted clip before continuing.",
            );
        }
      } catch {
        if (mounted.current)
          setError(
            "Recording recovery is unavailable on this device. Check browser storage settings before starting.",
          );
      }
    };
    void recover();
    const background = () => {
      if (document.hidden && recorder.current?.state === "recording") {
        stop(true);
        if (mounted.current)
          setError(
            "Recording stopped when the page was hidden. Keep this tab open. Save the interrupted clip, then continue in a new clip.",
          );
      }
    };
    const offline = () => {
      if (recorder.current?.state === "recording") {
        if (current.current) current.current.interrupted = true;
        void Promise.resolve(
          latest.current.workflow
            ? latest.current.workflow.incident(session.id)
            : supabase.rpc("rpc_ielts_speaking_incident", {
                p_session_id: session.id,
                p_incident_id: crypto.randomUUID(),
                p_reason: "connection",
              }),
        ).catch(() => {});
      }
    };
    const unload = (e: BeforeUnloadEvent) => {
      if (recorder.current?.state === "recording" || lock.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", background);
    window.addEventListener("offline", offline);
    window.addEventListener("beforeunload", unload);
    return () => {
      mounted.current = false;
      stop(true);
      document.removeEventListener("visibilitychange", background);
      window.removeEventListener("offline", offline);
      window.removeEventListener("beforeunload", unload);
      if (testUrlRef.current) URL.revokeObjectURL(testUrlRef.current);
    };
  }, [session.id]);
  const checkMic = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      )
        throw new Error(
          "This browser cannot record audio. Use a supported browser with microphone access.",
        );
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const r = new MediaRecorder(s);
      const chunks: Blob[] = [];
      recorder.current = r;
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      await new Promise<void>((resolve, reject) => {
        r.onstop = () => {
          if (testUrlRef.current) URL.revokeObjectURL(testUrlRef.current);
          const url = URL.createObjectURL(
            new Blob(chunks, { type: r.mimeType }),
          );
          testUrlRef.current = url;
          if (mounted.current) {
            setTestUrl(url);
            setTested(false);
          }
          resolve();
        };
        r.onerror = () => reject(new Error("Microphone check failed."));
        r.start();
        setTimeout(() => {
          if (r.state === "recording") r.stop();
          s.getTracks().forEach((t) => t.stop());
        }, 3000);
      });
    } catch (reason) {
      if (mounted.current)
        setError(
          reason instanceof Error
            ? reason.message
            : "Allow microphone access, then try again.",
        );
    } finally {
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      recorder.current = null;
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const start = async () => {
    if (lock.current || !enabled || pending.some((a) => !a.archived)) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Sign in again before recording.");
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const preferred = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/webm",
      ].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(
        s,
        preferred ? { mimeType: preferred } : undefined,
      );
      recorder.current = r;
      const audio: LocalSpeakingAudio = {
        id: crypto.randomUUID(),
        ownerId: data.user.id,
        sessionId: session.id,
        part,
        chunks: [],
        interrupted: false,
        complete: false,
      };
      current.current = audio;
      await localSpeaking("put", audio);
      await (workflow
        ? workflow.begin(session.id, audio.id, part)
        : speakingRpc("rpc_ielts_begin_speaking_capture", {
            p_session_id: session.id,
            p_clip_id: audio.id,
            p_part: part,
          }));
      writes.current = Promise.resolve();
      r.ondataavailable = (e) => {
        if (e.data.size) {
          audio.chunks.push(e.data);
          const snapshot = { ...audio, chunks: [...audio.chunks] };
          writes.current = writes.current
            .then(() => localSpeaking("put", snapshot))
            .catch(() => {
              audio.interrupted = true;
              stop(true);
              if (mounted.current)
                setError(
                  "Your device could not protect the recording. Keep this page open and save the clip now.",
                );
            });
        }
      };
      r.onstop = () => {
        stop();
        audio.complete = true;
        writes.current = writes.current
          .then(() => localSpeaking("put", { ...audio }))
          .catch(() => {})
          .then(() => {
            if (mounted.current) {
              setPending((old) => [
                ...old.filter((a) => a.id !== audio.id),
                audio,
              ]);
              setRecording(false);
              setBusy(false);
            }
            lock.current = false;
            recorder.current = null;
            current.current = null;
          });
      };
      r.onerror = () => {
        audio.interrupted = true;
        stop(true);
        if (mounted.current)
          setError(
            "The microphone stopped. Save the interrupted clip, then check the microphone before continuing.",
          );
      };
      s.getAudioTracks().forEach(
        (t) =>
          (t.onended = () => {
            if (r.state === "recording") {
              stop(true);
              if (mounted.current)
                setError(
                  "The microphone was taken away (a call, another app or a disconnected microphone). Save the interrupted clip, then record this part again.",
                );
            }
          }),
      );
      r.start(1000);
      started.current = Date.now();
      setLost(null);
      setElapsed(0);
      setRecording(true);
      setBusy(false);
      timer.current = setInterval(() => {
        const seconds = (Date.now() - started.current) / 1000;
        if (mounted.current) setElapsed(seconds);
        const cap = workflow ? 120 : part === 2 ? 120 : 300;
        if (seconds >= cap) stop();
      }, 250);
    } catch (reason) {
      stop(true);
      if (current.current && current.current.chunks.length === 0) {
        if (workflow)
          await workflow
            .abandon(session.id, current.current.id)
            .catch(() => {});
        await localSpeaking("delete", current.current.id).catch(() => {});
        current.current = null;
      }
      recorder.current = null;
      lock.current = false;
      setBusy(false);
      setError(
        reason instanceof Error
          ? reason.message
          : "We could not start recording. Check microphone permission.",
      );
    }
  };
  const save = async (audio: LocalSpeakingAudio) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const recovered = {
        ...audio,
        interrupted: audio.interrupted || !audio.complete,
        complete: true,
      };
      const value = workflow
        ? await workflow.upload(recovered)
        : ((await uploadSpeakingAudio(recovered)) as unknown as T);
      if (mounted.current) {
        setPending((old) => old.filter((a) => a.id !== audio.id));
        latest.current.onSaved(value);
      }
    } catch (reason) {
      if (mounted.current)
        setError(
          reason instanceof Error
            ? reason.message
            : "Upload could not finish. Keep this page open and retry.",
        );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <section
      className="sp-recorder"
      aria-label={workflow ? t("Practice recording") : "Interview recording"}
      aria-busy={busy}
    >
      {lost && (
        <div className="sp-not-recording" role="alert" data-testid="speaking-not-recording">
          <strong>{t("Not recording")}</strong>
          {workflow ? (<>
            <p>{t("Your response stopped after {time}. Anything said after that was not captured.", { time: speakingTime(lost.seconds) })}</p>
            <p>{t("Save the interrupted clip, then record your response again before moving on.")}</p>
          </>) : (<>
            <p>{`Part ${lost.part}`} stopped after {speakingTime(lost.seconds)}. Anything said after that was not captured.</p>
            <p>Save the interrupted clip, then record {`Part ${lost.part}`} again before moving on.</p>
          </>)}
        </div>
      )}
      {error && (
        <p role="alert" className="sp-alert">
          {known(error)}
        </p>
      )}
      {!recording && !pending.some((a) => !a.archived) && (
        <>
          <button
            className="sp-secondary"
            type="button"
            disabled={busy}
            onClick={() => void checkMic()}
          >
            {t(busy ? "Checking microphone…" : "Check microphone · 3 seconds")}
          </button>
          {testUrl && (
            <div>
              <audio src={testUrl} controls aria-label={t("Microphone test")} />
              <label className="sp-check">
                <input
                  type="checkbox"
                  checked={tested}
                  onChange={(e: { target: { checked: boolean } }) =>
                    setTested(e.target.checked)
                  }
                />
                {workflow
                  ? t("I listened: my voice can be heard clearly.")
                  : "I listened: both voices can be heard clearly."}
              </label>
            </div>
          )}
          <button
            className="sp-primary"
            type="button"
            disabled={!tested || busy || !enabled}
            onClick={() => void start()}
          >
            {workflow ? t("Record my response") : `Record Part ${part}`}
          </button>
        </>
      )}
      {recording && (
        <div className="sp-recording">
          <span className="sp-record-dot" aria-hidden="true" />
          <strong>{t("Recording")} · <bdi dir="ltr">{speakingTime(elapsed)}</bdi></strong>
          <button className="sp-secondary" type="button" onClick={() => stop()}>
            {t("Stop and protect clip")}
          </button>
          <p>
            {t("Keep this tab open.")}{" "}
            {workflow
              ? t("Aim for 45–90 seconds. Recording stops at 2:00.")
              : part === 2
                ? "The long turn stops at 2:00."
                : "Aim for 4–5 minutes. Recording stops at 5:00."}
          </p>
        </div>
      )}
      {pending.map((a) => (
        <div key={a.id} className="sp-local">
          <strong>
            {workflow ? t("Your response") : `Part ${a.part}`} ·{" "}
            {t(a.interrupted || !a.complete
              ? "Interrupted clip"
              : "Clip ready to save")}
          </strong>
          <p>
            {t(a.archived
              ? "Kept as a device backup after an interruption. It has not been submitted as assessment evidence."
              : "Upload this clip before continuing. Keep this page open if a device-saving warning appears.")}
          </p>
          <button
            className="sp-primary"
            type="button"
            disabled={busy || !!a.archived}
            onClick={() => void save(a)}
          >
            {t(busy ? "Checking and uploading…" : "Save recording")}
          </button>
          <button
            className="sp-secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              const blob =
                a.blob ??
                new Blob(a.chunks, { type: a.chunks[0]?.type || "audio/webm" });
              const url = URL.createObjectURL(blob),
                link = document.createElement("a");
              link.href = url;
              link.download = `speaking-part-${a.part}-backup.${blob.type.includes("wav") ? "wav" : blob.type.includes("mp4") ? "m4a" : "webm"}`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            {t("Download device backup")}
          </button>
          {error && !a.archived && (
            <button
              className="sp-secondary"
              type="button"
              disabled={busy}
              onClick={async () => {
                if (lock.current) return;
                lock.current = true;
                setBusy(true);
                try {
                  await (workflow
                    ? workflow.abandon(session.id, a.id)
                    : speakingRpc("rpc_ielts_speaking_incident", {
                        p_session_id: session.id,
                        p_incident_id: crypto.randomUUID(),
                        p_reason: "microphone",
                      }));
                  const backup = { ...a, archived: true, interrupted: true };
                  await localSpeaking("put", backup);
                  setPending((old) =>
                    old.map((row) => (row.id === a.id ? backup : row)),
                  );
                  setError(
                    "The interrupted backup is kept. Record a new clip to continue; your teacher must note the interruption.",
                  );
                } catch {
                  setError(
                    "We could not record the interruption. Keep the backup and try again when connected.",
                  );
                } finally {
                  lock.current = false;
                  setBusy(false);
                }
              }}
            >
              {t("Keep interrupted backup and record a new clip")}
            </button>
          )}
        </div>
      ))}
      {busy && (
        <p role="status">
          {t("Please keep this page open while this step finishes.")}
        </p>
      )}
    </section>
  );
}
