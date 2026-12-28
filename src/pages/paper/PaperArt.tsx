// Brains Heist Paper: the drawn parts of the "teacher's desk" look. Everything here is plain SVG and
// CSS (see the "Motion" part of paper.css): the red-pen circle that draws itself round a score, the
// row of bubbles that fills as sheets are scanned, and the four small scenes that show a new teacher
// how the tool works. With "reduce motion" on, each one simply shows its finished state.
import React, { useEffect, useRef, useState } from "react";

/** A mark in the teacher's red pen, circled by hand. The circle draws itself once. */
export function PenCircle({ children, label, className = "" }: { children: React.ReactNode; label?: string; className?: string }) {
  return (
    <span className={`pp-circle ${className}`} role={label ? "img" : undefined} aria-label={label}>
      <span className="pp-pen" aria-hidden={label ? true : undefined}>{children}</span>
      <svg aria-hidden="true" viewBox="0 0 120 80" preserveAspectRatio="none" fill="none">
        <path pathLength={1} d="M17 44C12 21 42 7 68 8c26 1 44 14 41 34-3 20-30 31-56 30C27 71 9 60 14 39c3-11 12-19 24-22" />
      </svg>
    </span>
  );
}

/** A red-pen tick that draws itself. */
export function PenTick({ className = "" }: { className?: string }) {
  return (
    <svg className={`pp-tick ${className}`} aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path pathLength={1} d="M4 13.5l5 5.5L20.5 5" />
    </svg>
  );
}

/** One small bubble per sheet: filled in pencil once that sheet is marked. */
export function BubbleMeter({ done, total, label }: { done: number; total: number; label: string }) {
  const shown = Math.min(total, 48);
  const filled = total > 48 ? Math.round((done / total) * 48) : done;
  return (
    <span className="pp-meter" role="img" aria-label={label}>
      {Array.from({ length: shown }, (_, i) => <i key={i} className={i < filled ? "is-on" : ""} style={{ "--i": i } as React.CSSProperties} />)}
    </span>
  );
}

/** A sheet of paper lying on two others: the frame for "the quiz waiting to be marked". */
export function SheetStack({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`pp-sheets ${className}`}>
      <span aria-hidden="true" /><span aria-hidden="true" />
      <div className="pp-card pp-sheet">{children}</div>
    </div>
  );
}

/**
 * One pen mark per question after a scan, drawn in turn: a tick when right, a cross when wrong, a short
 * dash when left blank (or when the quiz has no key for it). Shows at a glance which questions a student missed.
 */
export function AnswerMarks({ keys, answers }: { keys: readonly (number | null)[]; answers: readonly (number | null)[] }) {
  const n = keys.length;
  if (!n) return null;
  const kind = keys.map((k, i) => (answers[i] === null || answers[i] === undefined || k === null ? "blank" : answers[i] === k ? "right" : "wrong"));
  const wrong = kind.flatMap((k, i) => (k === "wrong" ? [`Q${i + 1}`] : []));
  const blank = kind.flatMap((k, i) => (k === "blank" ? [`Q${i + 1}`] : []));
  const label = [wrong.length ? `Wrong: ${wrong.join(", ")}` : "No wrong answers", blank.length ? `Blank: ${blank.join(", ")}` : ""].filter(Boolean).join(". ");
  // The whole row takes about a second, however long the quiz.
  const step = `${Math.round(Math.min(160, 900 / n))}ms`;
  return (
    <ol className="pp-marksrow" aria-label={label}>
      {kind.map((k, i) => (
        <li key={i} className={`is-${k}`} aria-hidden="true" style={{ "--i": i, "--step": step } as React.CSSProperties}>
          <svg viewBox="0 0 20 20">
            {k === "right" && <path pathLength={1} d="M4 10.5l4 4 8-9" />}
            {k === "wrong" && <path pathLength={1} d="M5 5l10 10M15 5L5 15" />}
            {k === "blank" && <path pathLength={1} d="M6 10h8" />}
          </svg>
          <span>{i + 1}</span>
        </li>
      ))}
    </ol>
  );
}

/** The Print card's preview: a few of the class's named sheets laid out like a hand of cards, then "+N more". */
export function SheetFan({ names, subtitle }: { names: readonly string[]; subtitle: string }) {
  const shown = names.slice(0, 4);
  const more = names.length - shown.length;
  const label = `Sheets for ${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
  return (
    <div className="pp-fan" role="img" aria-label={label}>
      {shown.map((name, i) => (
        // Each sheet sits a name's height lower than the one behind it, so every name stays readable.
        <div key={`${name}-${i}`} className="pp-fan-sheet" style={{ "--i": i, "--r": `${[-1.2, 0.8, -0.6, 0.5][i]}deg`, left: `${i * 14}px`, top: `${i * 24}px` } as React.CSSProperties}>
          <b>{name}</b>
          {i === shown.length - 1 && <small>{subtitle}</small>}
          <svg className="pp-fan-qr" viewBox="0 0 21 21" aria-hidden="true">
            <path d="M0 0h7v7H0zM2 2v3h3V2zM14 0h7v7h-7zM16 2v3h3V2zM0 14h7v7H0zM2 16v3h3v-3zM9 0h2v2H9zM9 4h3v3H9zM12 9h2v2h-2zM9 9h2v3H9zM15 9h2v2h-2zM18 10h3v2h-3zM9 14h2v2H9zM12 13h2v4h-2zM15 14h3v2h-3zM19 15h2v3h-2zM9 18h3v3H9zM14 18h3v3h-3zM18 19h1v2h-1z" fillRule="evenodd" />
          </svg>
          <svg className="pp-fan-bubbles" viewBox="0 0 92 30" aria-hidden="true">
            {[0, 1].map((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={6 + c * 22} cy={7 + r * 15} r="4.6" />))}
          </svg>
        </div>
      ))}
      {more > 0 && <span className="pp-fan-more" style={{ left: `${(shown.length - 1) * 14}px`, top: `${(shown.length - 1) * 24 + 112}px` }}>+{more} more</span>}
    </div>
  );
}

export interface TourStep { title: string; text: string }
export const PAPER_TOUR: TourStep[] = [
  { title: "Fill in the answers", text: "Type your questions, or just tap the right letter for a paper you already have." },
  { title: "Print a sheet for everyone", text: "Each student gets a bubble sheet with their own name on it." },
  { title: "Photograph the sheets", text: "Your phone reads the bubbles. Anything it is unsure of, it asks you." },
  { title: "The marks are done", text: "Scores for every student, and the questions worth teaching again." },
];

/** The four scenes. Each is drawn once and animated by the `pp-scene-N` rules in paper.css. */
function Scene({ step }: { step: number }) {
  const ink = "var(--pp-ink)", pen = "var(--pp-pen)";
  if (step === 0) {
    // An answer key: one bubble per row gets shaded, top to bottom.
    const pick = [1, 3, 0];
    return (
      <svg className="pp-scene pp-scene-0" viewBox="0 0 240 150" aria-hidden="true">
        <rect x="44" y="12" width="152" height="126" fill="#fff" stroke={ink} strokeWidth="1.5" />
        {[0, 1, 2].map((r) => (
          <g key={r}>
            <text x="58" y={48 + r * 36} fontSize="10" fill="var(--pp-muted)" fontFamily="var(--pp-mono)">{`0${r + 1}`}</text>
            {[0, 1, 2, 3].map((c) => (
              <g key={c}>
                <circle cx={90 + c * 28} cy={44 + r * 36} r="10" fill="#fff" stroke={ink} strokeWidth="1.5" />
                {pick[r] === c && <circle className="pp-fill" style={{ "--d": r } as React.CSSProperties} cx={90 + c * 28} cy={44 + r * 36} r="10" fill={ink} />}
              </g>
            ))}
          </g>
        ))}
        {/* A real pencil, point first: graphite, sharpened wood with the scalloped paint edge, three yellow
            facets (light, mid, shade), metal band and a pink eraser. Drawn lying flat with the point at 0,0,
            then turned to 45°, so the animation (which moves 0,0) puts the point on each bubble. */}
        <g className="pp-pencil">
          <g transform="rotate(-45) scale(0.9)">
            <path d="M6 -1.95 L14 -4.6 L14 4.6 L6 1.95 Z" fill="#EBCB9F" />
            <rect x="14" y="-4.6" width="31" height="9.2" fill="#F4C430" />
            <rect x="14" y="-4.6" width="31" height="3.07" fill="#FFDA5C" />
            <rect x="14" y="1.53" width="31" height="3.07" fill="#D9A21B" />
            <path d="M14 -4.6 Q16.8 -3.07 14 -1.53 Q16.8 0 14 1.53 Q16.8 3.07 14 4.6 Z" fill="#EBCB9F" stroke={ink} strokeWidth="0.8" strokeLinejoin="round" />
            <path d="M0 0 L6 -1.95 L6 1.95 Z" fill="#2f343a" />
            <rect x="45" y="-4.6" width="5.5" height="9.2" fill="#C3C8CF" />
            <path d="M46.8 -4.6 V4.6 M48.7 -4.6 V4.6" stroke="#8C939C" strokeWidth="0.7" />
            <path d="M50.5 -4.6 H55 Q56.5 -4.6 56.5 -3 V3 Q56.5 4.6 55 4.6 H50.5 Z" fill="#F08F9A" />
            <path d="M0 0 L14 -4.6 H50.5 M0 0 L14 4.6 H50.5 M45 -4.6 V4.6 M50.5 -4.6 V4.6 M50.5 -4.6 H55 Q56.5 -4.6 56.5 -3 V3 Q56.5 4.6 55 4.6 H50.5" fill="none" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        </g>
      </svg>
    );
  }
  if (step === 1) {
    // Three named sheets land on a pile.
    return (
      <svg className="pp-scene pp-scene-1" viewBox="0 0 240 150" aria-hidden="true">
        {["Emma", "Leo", "Sofia"].map((name, i) => (
          <g key={name} className="pp-drop" style={{ "--d": i, "--r": `${[-5, 3, -1][i]}deg` } as React.CSSProperties}>
            <rect x="72" y="18" width="96" height="118" fill="#fff" stroke={ink} strokeWidth="1.5" />
            <rect x="79" y="25" width="6" height="6" fill={ink} /><rect x="155" y="25" width="6" height="6" fill={ink} />
            <rect x="79" y="123" width="6" height="6" fill={ink} /><rect x="155" y="123" width="6" height="6" fill={ink} />
            <text x="92" y="48" fontSize="12" fontWeight="700" fill={ink} fontFamily="var(--pp-head)">{name}</text>
            {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={98 + c * 16} cy={64 + r * 15} r="4.5" fill="#fff" stroke={ink} strokeWidth="1.2" />))}
          </g>
        ))}
      </svg>
    );
  }
  if (step === 2) {
    // A filled-in sheet in the camera frame; a line of light reads down it.
    const marks = [1, 3, 0, 2];
    return (
      <svg className="pp-scene pp-scene-2" viewBox="0 0 240 150" aria-hidden="true">
        <rect x="76" y="14" width="88" height="122" fill="#fff" stroke={ink} strokeWidth="1.5" />
        {marks.map((m, r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={96 + c * 16} cy={44 + r * 22} r="5.5" fill={m === c ? ink : "#fff"} stroke={ink} strokeWidth="1.2" />))}
        <rect className="pp-beam" x="70" y="14" width="100" height="5" fill={pen} />
        <g className="pp-frame" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round">
          <path d="M58 22V6h16M182 22V6h-16M58 128v16h16M182 128v16h-16" />
        </g>
      </svg>
    );
  }
  // A register: scores written in, then the class average circled.
  return (
    <svg className="pp-scene pp-scene-3" viewBox="0 0 240 150" aria-hidden="true">
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <line x1="24" x2="138" y1={52 + r * 30} y2={52 + r * 30} stroke="var(--pp-rule)" strokeWidth="1.5" />
          <rect x="24" y={36 + r * 30} width={[58, 44, 64][r]} height="7" rx="3.5" fill={ink} />
          <text className="pp-write" style={{ "--d": r } as React.CSSProperties} x="112" y={47 + r * 30} fontSize="20" fontWeight="700" fill={pen} fontFamily="var(--pp-hand)">{["17", "19", "14"][r]}</text>
        </g>
      ))}
      <text className="pp-write" style={{ "--d": 3 } as React.CSSProperties} x="160" y="86" fontSize="30" fontWeight="700" fill={pen} fontFamily="var(--pp-hand)">83%</text>
      <path className="pp-ring" pathLength={1} d="M152 78c-4-22 22-34 44-33 22 1 36 13 33 31-3 18-26 27-48 26-21-1-36-10-32-29 2-9 9-16 19-19" fill="none" stroke={pen} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * "How it works" in four short scenes. It plays through by itself until the teacher touches it, and
 * never moves by itself when the device asks for reduced motion.
 */
export function PaperTour({ compact = false }: { compact?: boolean }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(() => typeof window !== "undefined" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!auto) return;
    timer.current = window.setTimeout(() => setStep((s) => (s + 1) % PAPER_TOUR.length), 4200);
    return () => window.clearTimeout(timer.current);
  }, [auto, step]);
  const go = (n: number) => { setAuto(false); setStep(n); };
  const current = PAPER_TOUR[step];
  return (
    <section className={`pp-tour${compact ? " is-compact" : ""}`} aria-label="How Brains Heist Paper works">
      <div className="pp-tour-stage" key={step}><Scene step={step} /></div>
      <p className="pp-tour-text" aria-live={auto ? "off" : "polite"}><b>{current.title}.</b> {current.text}</p>
      <div className="pp-tour-steps" role="group" aria-label="Steps">
        {PAPER_TOUR.map((s, i) => (
          <button key={s.title} type="button" className={`pp-bubble${i === step ? " is-on" : ""}`} aria-pressed={i === step} aria-label={`Step ${i + 1}: ${s.title}`} onClick={() => go(i)}>{i + 1}</button>
        ))}
      </div>
    </section>
  );
}
