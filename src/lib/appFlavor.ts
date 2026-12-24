// Which Brains Heist app this build is.
//
// "main" is the website and the Brains Heist app. "paper" is the Brains Heist Paper app: the same code
// built with VITE_APP_FLAVOR=paper, which starts at /paper and never leaves it. The website always
// builds as "main" and serves Paper at brainsheist.com/paper as before.

export type AppFlavor = 'main' | 'paper';

export function readAppFlavor(value: unknown): AppFlavor {
  return typeof value === 'string' && value.trim().toLowerCase() === 'paper' ? 'paper' : 'main';
}

const env = (import.meta as unknown as { env?: Record<string, unknown> }).env;
export const APP_FLAVOR: AppFlavor = readAppFlavor(env?.['VITE_APP_FLAVOR']);
export const IS_PAPER_APP = APP_FLAVOR === 'paper';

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
