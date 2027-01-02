// Brains Heist IELTS app: live updates of its web code, without a Google Play release.
//
// The same scheme as the Paper app (src/lib/paperLiveUpdate.ts, which holds the shared rules: what a trusted
// manifest is, how versions compare, what to do at start-up). Every push to main builds the IELTS web code, zips
// it and publishes it with a small manifest on the repository's "ielts-live" GitHub release
// (.github/workflows/ielts-live-update.yml). When the app opens it reads the manifest; if the manifest's build is
// newer than the code it is running, it downloads the zip and restarts into it.
//
// Anything native (a new plugin, permission, icon) still needs a Play release: such a change raises
// minNativeVersion in scripts/ielts-live-update.json, and older apps then show "update on Google Play" instead of
// downloading code they cannot run.
//
// This file holds only names and numbers, free of Capacitor, so they can be tested.

import { PAPER_UPDATE_REPO } from "./paperLiveUpdate";

export { buildLabel, compareVersions, decidePaperUpdate as decideIeltsUpdate, readManifest } from "./paperLiveUpdate";

export const IELTS_UPDATE_CHANNEL_DEFAULT = "ielts-live";
export const IELTS_PLAY_URL = "https://play.google.com/store/apps/details?id=com.brainsheist.ielts";

const env = (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};
/** The build of the code running now, baked in by the IELTS app builds (seconds of the commit). 0 elsewhere. */
export const IELTS_RUNNING_BUILD = Number(env["VITE_IELTS_WEB_BUILD"] ?? 0) || 0;
/** Which release the app reads updates from: "ielts-live", or a test channel for test builds. */
export const IELTS_UPDATE_CHANNEL = typeof env["VITE_IELTS_UPDATE_CHANNEL"] === "string" && /^[a-z0-9-]{1,40}$/.test(env["VITE_IELTS_UPDATE_CHANNEL"] as string)
  ? (env["VITE_IELTS_UPDATE_CHANNEL"] as string) : IELTS_UPDATE_CHANNEL_DEFAULT;

export const ieltsManifestUrl = (channel: string = IELTS_UPDATE_CHANNEL_DEFAULT): string =>
  `https://github.com/${PAPER_UPDATE_REPO}/releases/download/${encodeURIComponent(channel)}/ielts-update.json`;
