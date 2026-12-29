import type { Language } from '../language';
import { ieltsMessages, type IeltsMessageKey } from './messages';

/** The words of IELTS pages, without React: used by the pages and by the tests. */
export type IeltsParams = Record<string, string | number>;
export type IeltsT = (key: IeltsMessageKey, params?: IeltsParams) => string;

const LRI = '\u2066';
const FSI = '\u2068';
const PDI = '\u2069';

/**
 * Keeps a value in one piece inside right-to-left text. Without this, Arabic shows "$34.50" as "34.50$" and splits
 * "IELTS Prime · 3 months" apart. Values with no Arabic letters (prices, numbers, e-mail, names in Latin letters)
 * read left to right; values with Arabic letters take their own direction. Other languages are returned unchanged.
 */
export function ieltsIsolate(language: Language, value: string | number): string {
  const text = String(value);
  if (language !== 'ar' || !text) return text;
  return `${/[\u0590-\u08FF]/.test(text) ? FSI : LRI}${text}${PDI}`;
}

export function ieltsTranslate(language: Language, key: IeltsMessageKey, params: IeltsParams = {}): string {
  const entry = ieltsMessages[key] as { ru: string; ar: string } | undefined;
  const template = language === 'en' || !entry ? key : entry[language] || key;
  return template.replace(/\{(\w+)\}/g, (token, name: string) => (Object.hasOwn(params, name) ? ieltsIsolate(language, params[name] as string | number) : token));
}

/** For text that arrives from a service: translated when it is a known message, shown as it came otherwise. */
export function ieltsTranslateKnown(language: Language, text: string): string {
  return Object.hasOwn(ieltsMessages, text) ? ieltsTranslate(language, text as IeltsMessageKey) : text;
}

/** The words of a sentence with run-time values left as `{name}`. */
export function ieltsTemplate(language: Language, key: IeltsMessageKey): string {
  const entry = ieltsMessages[key] as { ru: string; ar: string } | undefined;
  return language === 'en' || !entry ? key : entry[language] || key;
}

/** Dates in the page language, always with Western digits so they match prices and scores. */
export function ieltsDateLocale(language: Language): string {
  return language === 'ru' ? 'ru-RU' : language === 'ar' ? 'ar-u-nu-latn' : 'en-GB';
}
export function ieltsNumberLocale(language: Language): string {
  return language === 'ru' ? 'ru-RU' : language === 'ar' ? 'ar-u-nu-latn' : 'en-US';
}
