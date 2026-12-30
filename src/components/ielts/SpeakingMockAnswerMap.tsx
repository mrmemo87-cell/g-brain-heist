// Diagnostic Bible 2.7.0 section 10.12: in a recorded-examiner mock the examiner's voice is not in the
// recording, so the teacher sees which question each answer belongs to and can play from its start.
import React, { useEffect, useState } from "react";
import { mockSegments, type MockSegments } from "../../../services/ieltsSpeakingMockService";
import { playSpeakingClipFrom } from "./SpeakingAudioDock";
import "../../styles/ielts-speaking-mock.css";
import { useIeltsLocale } from "../../i18n/ielts/IeltsLocaleContext";
import { ieltsTranslate, type IeltsT } from "../../i18n/ielts/translate";
const english: IeltsT = (key, params) => ieltsTranslate("en", key, params);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function SpeakingMockAnswerMap({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<MockSegments | null>(null);
  const locale = useIeltsLocale();
  useEffect(() => {
    let live = true;
    mockSegments(sessionId).then((d) => live && setData(d)).catch(() => {});
    return () => { live = false; };
  }, [sessionId]);
  if (!data?.mock || !data.parts?.length) return null;
  const teacher = typeof data.replays === "number" || data.parts.some((p) => p.answers.some((a) => a.question));
  const t = teacher ? english : locale.t;
  return (
    <section className="sp-card sp-mock-map" aria-labelledby="sp-mock-map-heading">
      <h2 id="sp-mock-map-heading">{teacher ? "Questions and answers" : t("Your answers")}</h2>
      <p className="sp-note">
        {teacher ? "Recorded examiner · the student took this practice mock alone, without supervision." : t("Recorded examiner · you took this practice mock alone, without supervision.")}
        {typeof data.replays === "number" ? ` Part 1 replays used: ${data.replays}.` : ""}
        {typeof data.preparation_seconds === "number" ? ` Part 2 preparation: ${clock(data.preparation_seconds)} (set time 1:00).` : ""}
      </p>
      {data.parts.map((p) => (
        <div key={p.part} className="sp-mock-part">
          <h3 translate="no">Part {p.part}</h3>
          <ol>
            {p.answers.map((a) => (
              <li key={a.line_key}>
                <button type="button" className="sp-secondary" onClick={() => p.clip_id && playSpeakingClipFrom(p.clip_id, a.start)}
                  aria-label={t("Play this answer from {time}", { time: clock(a.start) })}><span aria-hidden="true">▶</span> <bdi dir="ltr">{clock(a.start)}</bdi></button>
                <span>{a.question ? <span lang="en" dir="ltr" translate="no">{a.question}</span> : t("Answer")}{a.interrupted ? ` · ${t("interrupted")}` : ""}</span>
              </li>
            ))}
          </ol>
          {p.answers.length === 0 && <p className="sp-note">{t("No recording for this part.")}</p>}
          {p.lost.length > 0 && <p className="sp-note">{t("No audio survived for:")} <span translate="no">{p.lost.join(" · ")}</span></p>}
        </div>
      ))}
    </section>
  );
}
