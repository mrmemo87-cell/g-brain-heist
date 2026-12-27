// Brains Heist Paper app: live updates of its web code, without a Google Play release.
//
// Every push to main builds the Paper web code, zips it and publishes it with a small manifest on the
// repository's "paper-live" GitHub release (.github/workflows/paper-live-update.yml). When the app opens it
// reads the manifest; if the manifest's build is newer than the code it is running, it downloads the zip
// and restarts into it (@capgo/capacitor-updater, self-hosted: nothing is sent to Capgo).
//
// Google Play allows this for code that runs in the WebView. Anything native (a new plugin, permission,
// icon) still needs a Play release: such a change raises minNativeVersion in scripts/paper-live-update.json,
// and older apps then show "update on Google Play" instead of downloading code they cannot run.
//
// This file holds only the rules, free of Capacitor, so they can be tested.

export const PAPER_UPDATE_REPO = "mrmemo87-cell/g-brain-heist";
export const PAPER_UPDATE_CHANNEL_DEFAULT = "paper-live";
export const PAPER_PLAY_URL = "https://play.google.com/store/apps/details?id=com.brainsheist.paper";

const env = (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};
/** The build of the code running now, baked in by the Paper app builds (seconds of the commit). 0 elsewhere. */
export const PAPER_RUNNING_BUILD = Number(env["VITE_PAPER_WEB_BUILD"] ?? 0) || 0;
/** Which release the app reads updates from: "paper-live", or a test channel for test builds. */
export const PAPER_UPDATE_CHANNEL = typeof env["VITE_PAPER_UPDATE_CHANNEL"] === "string" && /^[a-z0-9-]{1,40}$/.test(env["VITE_PAPER_UPDATE_CHANNEL"] as string)
  ? (env["VITE_PAPER_UPDATE_CHANNEL"] as string) : PAPER_UPDATE_CHANNEL_DEFAULT;

export interface PaperUpdateManifest {
  /** When the code was committed, in seconds: a number that only grows from one build to the next. */
  build: number;
  /** The zip of the web code (index.html at its root). */
  url: string;
  /** SHA-256 of the zip, checked by the plugin before the code is used. */
  checksum: string;
  /** The oldest app version (versionName, e.g. "1.0.3") that can run this code. */
  minNativeVersion: string;
}

export const manifestUrl = (channel: string = PAPER_UPDATE_CHANNEL_DEFAULT): string =>
  `https://github.com/${PAPER_UPDATE_REPO}/releases/download/${encodeURIComponent(channel)}/paper-update.json`;

/** The manifest as the app may trust it, or null when anything is missing or odd. */
export function readManifest(value: unknown): PaperUpdateManifest | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const build = typeof v["build"] === "number" ? v["build"] : Number(v["build"]);
  const url = v["url"];
  const checksum = v["checksum"];
  const minNativeVersion = v["minNativeVersion"];
  if (!Number.isSafeInteger(build) || build <= 0) return null;
  if (typeof url !== "string" || !url.startsWith(`https://github.com/${PAPER_UPDATE_REPO}/releases/download/`) || !url.endsWith(".zip")) return null;
  if (typeof checksum !== "string" || !/^[0-9a-f]{64}$/.test(checksum)) return null;
  if (typeof minNativeVersion !== "string" || !/^\d+(\.\d+){0,3}$/.test(minNativeVersion)) return null;
  return { build, url, checksum, minNativeVersion };
}

/** Compares "1.0.10" and "1.0.9" as versions: negative, zero or positive. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export type PaperUpdateDecision =
  | { action: "none" }
  | { action: "download"; manifest: PaperUpdateManifest }
  | { action: "store" };

/**
 * What to do at start-up.
 * - The app itself is too old for the newest code: ask for a Google Play update (and keep running what it has).
 * - The newest code is newer than what is running, and has not failed on this phone before: download it.
 * - Otherwise nothing.
 */
export function decidePaperUpdate(input: {
  runningBuild: number;
  nativeVersion: string;
  manifest: PaperUpdateManifest | null;
  failedBuilds?: readonly number[];
}): PaperUpdateDecision {
  const { runningBuild, nativeVersion, manifest } = input;
  if (!manifest) return { action: "none" };
  if (manifest.build <= runningBuild) return { action: "none" };
  if (compareVersions(nativeVersion, manifest.minNativeVersion) < 0) return { action: "store" };
  if ((input.failedBuilds ?? []).includes(manifest.build)) return { action: "none" };
  return { action: "download", manifest };
}

/** "28 Dec 2026, 14:05" for a build number (seconds), for the footer; "" when unknown. */
export function buildLabel(build: number, locale = "en-GB", timeZone?: string): string {
  if (!Number.isSafeInteger(build) || build <= 0) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone }).format(new Date(build * 1000));
}
