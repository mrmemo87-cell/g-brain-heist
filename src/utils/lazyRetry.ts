import React, { useState } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const reactLazy: (factory: () => Promise<{ default: any }>) => any = (React as any).lazy;

/**
 * Wraps React.lazy with automatic retry + cache-bust for stale deployment chunks.
 *
 * After a new deployment Vite generates fresh hashed filenames for every chunk.
 * Users whose browser still holds the old index.html will request chunk URLs that
 * no longer exist on the server, producing:
 *   "Failed to fetch dynamically imported module: …"
 *
 * This helper:
 *  1. Retries the dynamic import up to `maxRetries` times with a short delay.
 *  2. On failure, forces a single hard page reload (cache-bust) so the browser
 *     fetches the new index.html with updated chunk references.
 *  3. Uses sessionStorage to prevent infinite reload loops — if the page was
 *     already reloaded once for this specific chunk, it gives up.
 */

const RELOAD_KEY_PREFIX = 'chunk-reload:';

function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk') ||
    msg.includes('dynamically imported module')
  );
}

// Every lazily loaded screen registers a preloader here, so the installed app can load them all
// ahead of time (see preloadLazyScreens). A successful preload is reused by React.lazy.
const registeredPreloaders: Array<() => Promise<unknown>> = [];

export function lazyRetry(
  importFn: () => Promise<{ default: any }>,
  chunkName?: string,
  maxRetries = 2
) {
  let preloaded: Promise<{ default: any }> | null = null;
  // Preloading never triggers the retry/reload path: a failure just leaves the screen to load on demand.
  registeredPreloaders.push(() => {
    if (!preloaded) {
      preloaded = importFn();
      preloaded.catch(() => { preloaded = null; });
    }
    return preloaded;
  });
  return reactLazy(() => (preloaded
    ? preloaded.catch(() => retryImport(importFn, chunkName, maxRetries))
    : retryImport(importFn, chunkName, maxRetries)));
}

// ── Screens that swap without a loading screen (IELTS learner pages, Visual & UX Bible 14.71) ──────────────────────
const warmScreens: Array<() => void> = [];

/**
 * Like `lazyRetry`, for a page a learner moves to and from. Once the page's code is in memory (it was opened before,
 * or it was fetched ahead by `warmIeltsScreens`), the page is drawn at once, with no loading screen in between.
 * `React.lazy` alone always shows the loading screen for at least one frame, even for code it already has.
 */
export function lazyScreen(
  importFn: () => Promise<{ default: any }>,
  chunkName?: string,
  options?: { warm?: boolean },
) {
  let ready: { default: any } | null = null;
  let fetching = false;
  const remember = (module: { default: any }) => { ready = module; return module; };
  const Lazy = lazyRetry(() => importFn().then(remember), chunkName);
  // Fetching ahead never triggers the retry or reload path: a failure leaves the page to load when it is opened.
  const preload = () => {
    if (ready || fetching) return;
    fetching = true;
    importFn().then(remember).catch(() => undefined).finally(() => { fetching = false; });
  };
  if (options?.warm) warmScreens.push(preload);
  // The choice is made once for each visit to the page, so the page never changes type under the learner.
  const Screen = (props: Record<string, unknown>) => {
    const [Component] = useState(() => (ready ? ready.default : Lazy));
    return React.createElement(Component, props);
  };
  Screen.displayName = `Screen(${chunkName ?? 'page'})`;
  Screen.preload = preload;
  return Screen;
}

let warmed = false;
/**
 * Fetch the code of the main IELTS pages while the device is idle, one after another, so moving between them does
 * not wait for the network. Skipped for a learner who asked the browser to save data, and on the slowest connections.
 */
export function warmIeltsScreens(): void {
  if (warmed || typeof window === 'undefined') return;
  warmed = true;
  const connection = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '')) return;
  const idle: (run: () => void) => void = 'requestIdleCallback' in window
    ? (run) => (window as unknown as { requestIdleCallback: (cb: () => void, o: { timeout: number }) => void }).requestIdleCallback(run, { timeout: 4000 })
    : (run) => window.setTimeout(run, 1200);
  const queue = [...warmScreens];
  const next = () => { const preload = queue.shift(); if (!preload) return; preload(); window.setTimeout(() => idle(next), 250); };
  idle(next);
}

/**
 * Load every registered screen in the background, one at a time while the device is idle, so later
 * navigation never waits for code. Used only inside the installed app, where the files are local;
 * websites keep loading screens on demand.
 */
export async function preloadLazyScreens(isIdle: () => Promise<void> = idle): Promise<number> {
  let count = 0;
  for (const preload of registeredPreloaders.slice()) {
    await isIdle();
    try { await preload(); count += 1; } catch { /* the screen will load (with retries) when opened */ }
  }
  return count;
}

const idle = () => new Promise<void>((resolve) => {
  const w = typeof window === 'undefined' ? undefined : (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number });
  if (w?.requestIdleCallback) w.requestIdleCallback(() => resolve(), { timeout: 500 });
  else setTimeout(resolve, 16);
});

async function retryImport(
  importFn: () => Promise<{ default: any }>,
  chunkName?: string,
  retriesLeft = 2
): Promise<{ default: any }> {
  try {
    return await importFn();
  } catch (error) {
    // Only handle chunk-load errors; re-throw everything else immediately
    if (!isChunkLoadError(error)) throw error;

    // Still have retries? Wait briefly and try again (transient network blip)
    if (retriesLeft > 0) {
      await new Promise((r) => setTimeout(r, 1000));
      return retryImport(importFn, chunkName, retriesLeft - 1);
    }

    // Out of retries — attempt a one-time hard reload to bust the cache
    const key = RELOAD_KEY_PREFIX + (chunkName ?? 'unknown');
    const alreadyReloaded = sessionStorage.getItem(key);

    if (!alreadyReloaded) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
      // Return a never-resolving promise so React doesn't try to render
      // the failed component while the browser is reloading
      return new Promise(() => {});
    }

    // Already reloaded once for this chunk — clear flag and let the error
    // propagate so the ErrorBoundary can display a proper message
    sessionStorage.removeItem(key);
    throw error;
  }
}

export default lazyRetry;
