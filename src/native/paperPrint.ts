// Printing inside the Brains Heist Paper app (Android).
//
// A web view cannot open a second window or call print(), so the app lays the pages out in a hidden
// frame with the very same code as the website, then hands the finished pages to Android's print
// screen (PaperPrintPlugin.java), where the teacher picks a printer or "Save as PDF".
import { registerPlugin } from '@capacitor/core';

interface PaperPrintPlugin {
  printHtml(options: { html: string; name: string; paper: 'a4' | 'letter'; bothSides: boolean }): Promise<void>;
}
const PaperPrint = registerPlugin<PaperPrintPlugin>('PaperPrint');

const frames = new WeakMap<Window, HTMLIFrameElement>();
const READY_LABEL = 'Print / Save PDF';

/** A hidden, page-wide frame the print code can write into exactly like a pop-up window. */
export function openPrintFrame(doc: Document = document): Window {
  const frame = doc.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  // Laid out (so page counting can measure it) but never seen or touched.
  frame.style.cssText = 'position:fixed;left:-12000px;top:0;width:1000px;height:1400px;border:0;visibility:hidden;pointer-events:none;';
  doc.body.appendChild(frame);
  const win = frame.contentWindow;
  if (!win) { frame.remove(); throw new Error('Printing could not start. Close the app and try again.'); }
  frames.set(win, frame);
  return win;
}

export function closePrintFrame(win: Window): void {
  frames.get(win)?.remove();
  frames.delete(win);
}

export const isPrintFrame = (win: Window): boolean => frames.has(win);

/** What the print frame says about itself: still working, ready, or stopped with a reason. */
export function printFrameState(doc: Document): { state: 'working' | 'ready' } | { state: 'failed'; reason: string } {
  const button = doc.getElementById('print') as HTMLButtonElement | null;
  if (!button) return { state: 'working' };
  const label = (button.textContent ?? '').trim();
  if (!button.disabled && label === READY_LABEL) return { state: 'ready' };
  if (button.disabled && label !== '' && !/preparing/i.test(label)) {
    return { state: 'failed', reason: (doc.getElementById('print-status')?.textContent ?? '').trim() || 'The pages could not be prepared. Try again.' };
  }
  return { state: 'working' };
}

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** Waits for the pages in the frame to be ready, then opens Android's print screen with them. */
export async function printFromFrame(win: Window, name: string, paper: 'a4' | 'letter', bothSides = false, timeoutMs = 90_000): Promise<void> {
  try {
    const started = Date.now();
    for (;;) {
      const now = printFrameState(win.document);
      if (now.state === 'ready') break;
      if (now.state === 'failed') throw new Error(now.reason);
      if (Date.now() - started > timeoutMs) throw new Error('Preparing the pages took too long. Check your connection and try again.');
      await pause(120);
    }
    // Pictures (the school logo) must be in before the pages are copied.
    const pictures = Array.from(win.document.images).filter((image) => !image.complete);
    await Promise.race([Promise.all(pictures.map((image) => new Promise<void>((resolve) => { image.onload = image.onerror = () => resolve(); }))), pause(6000)]);
    const html = `<!doctype html>${win.document.documentElement.outerHTML}`;
    await PaperPrint.printHtml({ html, name: name.trim().slice(0, 80) || 'Brains Heist Paper', paper, bothSides });
  } finally {
    closePrintFrame(win);
  }
}
