// Brains Heist IELTS app only: download newer web code at start-up and restart into it.
// The rules are in src/lib/paperLiveUpdate.ts (shared) and src/lib/ieltsLiveUpdate.ts. This file follows
// src/native/paperLiveUpdate.ts step for step and is kept separate from it on purpose: Paper's updater is
// delivered to teachers' phones by live update, so it is not touched for the sake of another app.
// Every step is best effort: with no connection, a slow network or any error, the app simply keeps running
// the code it already has.

import {
  IELTS_PLAY_URL,
  IELTS_RUNNING_BUILD,
  IELTS_UPDATE_CHANNEL as CHANNEL,
  decideIeltsUpdate,
  ieltsManifestUrl,
  readManifest,
} from '../lib/ieltsLiveUpdate';
import { LANGUAGE_STORAGE_KEY } from '../i18n/language';
import { ieltsTranslate } from '../i18n/ielts/translate';
import type { IeltsMessageKey } from '../i18n/ielts/messages';

const APPLIED_KEY = 'bh:ielts-update-applied';
const STORE_ASKED_KEY = 'bh:ielts-store-asked-at';

const store = {
  get: (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k: string) => { try { window.localStorage.removeItem(k); } catch { /* private mode */ } },
};

/** The learner's chosen page language; these two screens appear before any page does. */
function pageLanguage(): 'en' | 'ru' | 'ar' {
  const saved = store.get(LANGUAGE_STORAGE_KEY);
  return saved === 'ru' || saved === 'ar' ? saved : 'en';
}
const say = (key: IeltsMessageKey): string => ieltsTranslate(pageLanguage(), key);

export async function startIeltsLiveUpdate(): Promise<void> {
  let updater: typeof import('@capgo/capacitor-updater')['CapacitorUpdater'];
  try {
    ({ CapacitorUpdater: updater } = await import('@capgo/capacitor-updater'));
    // First thing: tell the plugin this code started. Without it, downloaded code that fails to start is undone.
    await updater.notifyAppReady();
  } catch { return; }
  if (!IELTS_RUNNING_BUILD) return; // a local build: nothing to compare with

  try {
    const [{ App }, { CapacitorHttp }] = await Promise.all([import('@capacitor/app'), import('@capacitor/core')]);
    const info = await App.getInfo();

    // A build we restarted into last time but are not running now did not stick: never try it again.
    const failed: number[] = [];
    const applied = Number(store.get(APPLIED_KEY) || 0);
    if (applied && IELTS_RUNNING_BUILD < applied) failed.push(applied);
    if (applied && IELTS_RUNNING_BUILD >= applied) store.del(APPLIED_KEY);
    try {
      const { bundles } = await updater.list();
      for (const b of bundles) if (b.status === 'error') failed.push(Number(b.version));
    } catch { /* the list only helps skip known failures */ }

    const res = await CapacitorHttp.get({
      url: `${ieltsManifestUrl(CHANNEL)}?t=${Date.now()}`,
      headers: { 'Cache-Control': 'no-cache' },
      connectTimeout: 8000,
      readTimeout: 8000,
    });
    if (res.status !== 200) return;
    const manifest = readManifest(typeof res.data === 'string' ? JSON.parse(res.data) : res.data);
    const decision = decideIeltsUpdate({ runningBuild: IELTS_RUNNING_BUILD, nativeVersion: info.version, manifest, failedBuilds: failed });

    if (decision.action === 'store') {
      const last = Number(store.get(STORE_ASKED_KEY) || 0);
      if (Date.now() - last > 24 * 60 * 60 * 1000 && !inATest()) { store.set(STORE_ASKED_KEY, String(Date.now())); showStorePrompt(); }
      return;
    }
    if (decision.action !== 'download') return;
    // Never pull the page out from under someone sitting a test or recording an answer: the update waits for the
    // next time the app is opened.
    if (inATest()) return;

    const bar = showUpdatingBar();
    const listener = await updater.addListener('download', (e) => bar.progress(e.percent));
    try {
      const bundle = await updater.download({ url: decision.manifest.url, version: String(decision.manifest.build), checksum: decision.manifest.checksum });
      store.set(APPLIED_KEY, String(decision.manifest.build));
      bar.progress(100);
      await updater.set({ id: bundle.id }); // restarts the app into the new code; nothing after this runs
    } catch {
      store.del(APPLIED_KEY);
      bar.remove();
    } finally {
      void listener.remove();
    }
  } catch { /* no update this time */ }
}

/** True on the pages where an interruption could cost a learner their work: tests, mocks and the tasks themselves. */
export function isIeltsTestPath(pathname: string): boolean {
  return /^\/ielts\/(exam\/|mocks\/(?!marking(\/|$))[^/]+|(reading|listening|writing|speaking)\/|trial-test|(listening|writing|reading)-screener|speaking-pilot|speaking-mock)/.test(pathname);
}
const inATest = (): boolean => { try { return isIeltsTestPath(window.location.pathname); } catch { return false; } };

// ── What the learner sees: the IELTS canvas, in their language ─────────────────────────────────────────────

const INK = '#0f172a';
const MUTED = '#475569';
const CANVAS = '#f4f6fb';
const BRAND = '#1d4ed8';

function frame(role: string): HTMLDivElement {
  const language = pageLanguage();
  const wrap = document.createElement('div');
  wrap.setAttribute('role', role);
  wrap.setAttribute('lang', language);
  wrap.setAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
  wrap.setAttribute('translate', 'no');
  wrap.setAttribute('data-no-interface-translation', 'true');
  return wrap;
}

export function showUpdatingBar(): { progress: (percent: number) => void; remove: () => void } {
  const wrap = frame('status');
  wrap.setAttribute('aria-live', 'polite');
  wrap.style.cssText = `position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:${CANVAS};color:${INK};font:700 18px/1.4 system-ui,sans-serif;text-align:center;padding:24px`;
  const title = document.createElement('div');
  title.textContent = say('Updating Brains Heist IELTS…');
  const track = document.createElement('div');
  track.style.cssText = 'width:min(280px,80vw);height:10px;border-radius:999px;overflow:hidden;background:#dbe3f0';
  const fill = document.createElement('div');
  fill.style.cssText = `height:100%;width:4%;border-radius:999px;background:${BRAND};transition:width .2s ease`;
  track.appendChild(fill);
  const note = document.createElement('div');
  note.style.cssText = `font-weight:500;font-size:14px;color:${MUTED}`;
  note.textContent = say('A few seconds. Your progress is safe.');
  wrap.append(title, track, note);
  document.body.appendChild(wrap);
  return {
    progress: (percent) => { fill.style.width = `${Math.max(4, Math.min(100, Math.round(percent)))}%`; },
    remove: () => wrap.remove(),
  };
}

export function showStorePrompt(): void {
  const wrap = frame('dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-labelledby', 'bh-ielts-store-title');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.5);padding:20px';
  const card = document.createElement('div');
  card.style.cssText = `max-width:360px;width:100%;background:#fff;border-radius:20px;padding:22px 20px;color:${INK};font:500 15px/1.5 system-ui,sans-serif;box-shadow:0 24px 60px rgba(15,23,42,.25)`;
  const h = document.createElement('h2');
  h.id = 'bh-ielts-store-title';
  h.textContent = say('Please update Brains Heist IELTS');
  h.style.cssText = 'margin:0 0 8px;font-size:19px;font-weight:800';
  const p = document.createElement('p');
  p.textContent = say('A new version is on Google Play. Update to get the newest features and fixes. You can keep using this version for now.');
  p.style.cssText = `margin:0 0 16px;color:${MUTED}`;
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap';
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = say('Later');
  later.style.cssText = `min-height:48px;padding:0 18px;border:2px solid #dbe3f0;border-radius:14px;background:#fff;color:${INK};font:700 15px system-ui,sans-serif`;
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = say('Update on Google Play');
  go.style.cssText = `min-height:48px;padding:0 18px;border:0;border-radius:14px;background:${BRAND};color:#fff;font:700 15px system-ui,sans-serif`;
  later.onclick = () => wrap.remove();
  go.onclick = () => {
    wrap.remove();
    void import('@capacitor/browser').then(({ Browser }) => Browser.open({ url: IELTS_PLAY_URL })).catch(() => { window.open(IELTS_PLAY_URL, '_blank'); });
  };
  row.append(later, go);
  card.append(h, p, row);
  wrap.appendChild(card);
  document.body.appendChild(wrap);
  go.focus();
}
