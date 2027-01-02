// Brains Heist Paper app only: download newer web code at start-up and restart into it.
// The rules are in src/lib/paperLiveUpdate.ts. Every step is best effort: with no connection, a slow
// network or any error, the app simply keeps running the code it already has.

import {
  PAPER_PLAY_URL,
  PAPER_RUNNING_BUILD,
  PAPER_UPDATE_CHANNEL as CHANNEL,
  decidePaperUpdate,
  manifestUrl,
  readManifest,
} from '../lib/paperLiveUpdate';


const APPLIED_KEY = 'bh:paper-update-applied';
const STORE_ASKED_KEY = 'bh:paper-store-asked-at';

const store = {
  get: (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k: string) => { try { window.localStorage.removeItem(k); } catch { /* private mode */ } },
};

export async function startPaperLiveUpdate(): Promise<void> {
  let updater: typeof import('@capgo/capacitor-updater')['CapacitorUpdater'];
  try {
    ({ CapacitorUpdater: updater } = await import('@capgo/capacitor-updater'));
    // First thing: tell the plugin this code started. Without it, downloaded code that fails to start is undone.
    await updater.notifyAppReady();
  } catch { return; }
  if (!PAPER_RUNNING_BUILD) return; // a local build: nothing to compare with

  try {
    const [{ App }, { CapacitorHttp }] = await Promise.all([import('@capacitor/app'), import('@capacitor/core')]);
    const info = await App.getInfo();

    // A build we restarted into last time but are not running now did not stick: never try it again.
    const failed: number[] = [];
    const applied = Number(store.get(APPLIED_KEY) || 0);
    if (applied && PAPER_RUNNING_BUILD < applied) failed.push(applied);
    if (applied && PAPER_RUNNING_BUILD >= applied) store.del(APPLIED_KEY);
    try {
      const { bundles } = await updater.list();
      for (const b of bundles) if (b.status === 'error') failed.push(Number(b.version));
    } catch { /* the list only helps skip known failures */ }

    const res = await CapacitorHttp.get({
      url: `${manifestUrl(CHANNEL)}?t=${Date.now()}`,
      headers: { 'Cache-Control': 'no-cache' },
      connectTimeout: 8000,
      readTimeout: 8000,
    });
    if (res.status !== 200) return;
    const manifest = readManifest(typeof res.data === 'string' ? JSON.parse(res.data) : res.data);
    const decision = decidePaperUpdate({ runningBuild: PAPER_RUNNING_BUILD, nativeVersion: info.version, manifest, failedBuilds: failed });

    if (decision.action === 'store') {
      const last = Number(store.get(STORE_ASKED_KEY) || 0);
      if (Date.now() - last > 24 * 60 * 60 * 1000) { store.set(STORE_ASKED_KEY, String(Date.now())); showStorePrompt(); }
      return;
    }
    if (decision.action !== 'download') return;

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

// ── What the teacher sees ───────────────────────────────────────────────────────────────────────────

const INK = '#1b1f24';
const PAPER = '#fbfbf8';

function showUpdatingBar(): { progress: (percent: number) => void; remove: () => void } {
  const wrap = document.createElement('div');
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'polite');
  wrap.style.cssText = `position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:${PAPER};color:${INK};font:600 17px/1.4 system-ui,sans-serif;padding:24px;text-align:center`;
  const title = document.createElement('div');
  title.textContent = 'Updating BH Paper…';
  const track = document.createElement('div');
  track.style.cssText = `width:min(280px,80vw);height:10px;border:1.5px solid ${INK};border-radius:2px;overflow:hidden;background:#fff`;
  const fill = document.createElement('div');
  fill.style.cssText = `height:100%;width:4%;background:${INK};transition:width .2s ease`;
  track.appendChild(fill);
  const note = document.createElement('div');
  note.style.cssText = 'font-weight:400;font-size:14px;color:#4a5560';
  note.textContent = 'A few seconds. Your classes and marks are safe.';
  wrap.append(title, track, note);
  document.body.appendChild(wrap);
  return {
    progress: (percent) => { fill.style.width = `${Math.max(4, Math.min(100, Math.round(percent)))}%`; },
    remove: () => wrap.remove(),
  };
}

function showStorePrompt(): void {
  const wrap = document.createElement('div');
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-labelledby', 'bh-paper-store-title');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;background:rgba(27,31,36,.45);padding:20px';
  const card = document.createElement('div');
  card.style.cssText = `max-width:360px;width:100%;background:#fff;border:1.5px solid ${INK};border-radius:2px;padding:22px 20px;color:${INK};font:400 15px/1.45 system-ui,sans-serif`;
  const h = document.createElement('h2');
  h.id = 'bh-paper-store-title';
  h.textContent = 'Please update BH Paper';
  h.style.cssText = 'margin:0 0 8px;font-size:19px';
  const p = document.createElement('p');
  p.textContent = 'A new version is on Google Play. Update to get the newest features and fixes. You can keep using this version for now.';
  p.style.cssText = 'margin:0 0 16px;color:#4a5560';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap';
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = 'Later';
  later.style.cssText = `min-height:44px;padding:0 16px;border:1.5px solid ${INK};border-radius:999px;background:#fff;color:${INK};font:600 15px system-ui,sans-serif`;
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = 'Update on Google Play';
  go.style.cssText = `min-height:44px;padding:0 16px;border:1.5px solid ${INK};border-radius:999px;background:${INK};color:${PAPER};font:600 15px system-ui,sans-serif`;
  later.onclick = () => wrap.remove();
  go.onclick = () => {
    wrap.remove();
    void import('@capacitor/browser').then(({ Browser }) => Browser.open({ url: PAPER_PLAY_URL })).catch(() => { window.open(PAPER_PLAY_URL, '_blank'); });
  };
  row.append(later, go);
  card.append(h, p, row);
  wrap.appendChild(card);
  document.body.appendChild(wrap);
  go.focus();
}
