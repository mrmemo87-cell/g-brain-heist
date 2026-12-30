import { isIeltsLearnerPath } from '../i18n/ielts/routes';
import { readLanguage } from '../i18n/language';

/**
 * One date style for the whole interface: "17 Nov 2026" in English (not the browser's "11/17/2026"), following the
 * interface language for Arabic and Russian. Latin digits in Arabic, matching the rest of the interface.
 */
export const DISPLAY_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

export function displayDateLocale(): string {
  // IELTS learner pages are English unless the page itself is translated, and a translated page formats its own
  // dates (ieltsDateLocale). So a date written with this helper on such a page is always English.
  if (typeof window !== 'undefined' && isIeltsLearnerPath(window.location.pathname)) return 'en-GB';
  const storage = typeof window !== 'undefined' ? window.localStorage : undefined;
  const language = readLanguage(storage);
  if (language === 'ar') return 'ar-u-nu-latn';
  if (language === 'ru') return 'ru-RU';
  return 'en-GB';
}

export const DISPLAY_DATE_TIME: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };
export const DISPLAY_TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
