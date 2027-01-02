/**
 * IELTS routes used by staff (teachers, school admins, the owner). They keep the general page translation of the
 * school portal. Every other /ielts route is a learner page: the word-by-word page layer is switched off there,
 * and the page is English, left to right, unless it is translated with `withIeltsLocale`.
 */
const STAFF_ROUTES = [
  '/ielts/programme',
  '/ielts/admin',
  '/ielts/funnel',
  '/ielts/exams/manage',
  '/ielts/reviews',
  '/ielts/reviews/:skill/:attemptId',
  '/ielts/exam/:examEventId/monitor',
  '/ielts/mocks/marking',
  '/ielts/speaking-mock-studio',
  '/ielts/writing-screener/preview',
  '/ielts/writing-screener/reviews',
  '/ielts/writing-screener/reviews/:attemptId',
];

export const isIeltsRoute = (path: string | undefined): boolean => Boolean(path && /^\/ielts(\/|$)/.test(path));
export const isIeltsLearnerRoute = (path: string | undefined): boolean => isIeltsRoute(path) && !STAFF_ROUTES.includes(path as string);

/** Attributes for the wrapper of a learner route: English, left to right, untouched by the page translation layer. */
export const IELTS_LEARNER_ROUTE_LOCK = { lang: 'en', dir: 'ltr', 'data-no-interface-translation': 'true' } as const;

/**
 * The language choice on the Account page. Open to every learner since 31 December 2026, when the last learner page
 * was translated (Visual & UX Bible 14.69). To close it again, set this to false: the owner can then still open it
 * on one device with /ielts/account?languages=1 (and close it with ?languages=0).
 */
export const IELTS_LANGUAGE_CHOICE_OPEN = true;
const PREVIEW_KEY = 'bh-ielts-language-preview';
export function ieltsLanguageChoiceVisible(): boolean {
  if (IELTS_LANGUAGE_CHOICE_OPEN) return true;
  try {
    const asked = new URLSearchParams(window.location.search).get('languages');
    if (asked === '1') window.localStorage.setItem(PREVIEW_KEY, '1');
    if (asked === '0') window.localStorage.removeItem(PREVIEW_KEY);
    return window.localStorage.getItem(PREVIEW_KEY) === '1';
  } catch { return false; }
}

/** The same question for a real address (with ids in it), for code that runs outside the router. */
export function isIeltsLearnerPath(pathname: string): boolean {
  if (!/^\/ielts(\/|$)/.test(pathname)) return false;
  if (/^\/ielts\/exam\/[^/]+\/monitor\/?$/.test(pathname)) return false;
  return !STAFF_ROUTES.filter((route) => !route.includes(':')).some((route) => pathname === route || pathname.startsWith(`${route}/`));
}
