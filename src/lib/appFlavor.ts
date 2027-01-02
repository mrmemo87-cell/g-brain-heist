// Which Brains Heist app this build is.
//
// "main" is the website and the Brains Heist app. "paper" is the Brains Heist Paper app: the same code
// built with VITE_APP_FLAVOR=paper, which starts at /paper and never leaves it. "ielts" is the Brains Heist
// IELTS app: built with VITE_APP_FLAVOR=ielts, it starts at /ielts and never leaves it. The website always
// builds as "main" and serves both at brainsheist.com/paper and brainsheist.com/ielts as before.

export type AppFlavor = 'main' | 'paper' | 'ielts';

export function readAppFlavor(value: unknown): AppFlavor {
  const flavor = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return flavor === 'paper' || flavor === 'ielts' ? flavor : 'main';
}

const env = (import.meta as unknown as { env?: Record<string, unknown> }).env;
export const APP_FLAVOR: AppFlavor = readAppFlavor(env?.['VITE_APP_FLAVOR']);
export const IS_PAPER_APP = APP_FLAVOR === 'paper';
/** The Brains Heist IELTS app: the same code built with VITE_APP_FLAVOR=ielts. It starts at /ielts and never leaves it. */
export const IS_IELTS_APP = APP_FLAVOR === 'ielts';

/** Static pages that ship inside the Paper app next to the tool itself. */
const PAPER_APP_PAGES = /^\/(privacy|delete-account|terms)\.html$/i;

/**
 * Where a Paper-app page load should really go, or null to leave it alone. Everything outside
 * /paper (the app's start page "/", old links, the sign-in return page) lands on /paper, keeping any
 * sign-in details carried after "?" or "#".
 */
export function paperAppRedirect(pathname: string, search = '', hash = ''): string | null {
  if (pathname === '/paper' || pathname.startsWith('/paper/') || PAPER_APP_PAGES.test(pathname)) return null;
  return `/paper${search}${hash}`;
}

/** Pages outside /ielts that the IELTS app still opens: the sign-in return pages and four static pages it links to. */
const IELTS_APP_PAGES = /^\/(auth\/(callback|reset)|(privacy|delete-account|terms|refund)\.html)$/i;

/** True for an address the IELTS app shows itself: IELTS pages and the few pages above. */
export function isIeltsAppPath(pathname: string): boolean {
  return pathname === '/ielts' || pathname.startsWith('/ielts/') || IELTS_APP_PAGES.test(pathname);
}

/**
 * Where an IELTS-app page load should really go, or null to leave it alone. Everything outside IELTS (the
 * app's start page "/", a school or game address, an old link) lands on the IELTS home, keeping any sign-in
 * details carried after "?" or "#".
 */
export function ieltsAppRedirect(pathname: string, search = '', hash = ''): string | null {
  if (isIeltsAppPath(pathname)) return null;
  return `/ielts${search}${hash}`;
}
