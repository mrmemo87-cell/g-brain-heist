import React, { createContext, createElement, Fragment, useContext } from 'react';
import type { Language } from '../language';
import type { IeltsMessageKey } from './messages';
import { ieltsTemplate, ieltsTranslate, type IeltsParams, type IeltsT } from './translate';

/**
 * The language of the IELTS page a component is shown on (IELTS Visual & UX Bible 1.37.0). This file is light on
 * purpose: components read the language from here without pulling in the whole app's language provider.
 * Outside a translated page everything is English, left to right.
 */
export interface IeltsLocale {
  /** False on pages that are not translated yet: they stay English, left to right. */
  localized: boolean;
  language: Language;
  dir: 'ltr' | 'rtl';
  t: IeltsT;
  known: (text: string) => string;
  /** For a value joined to translated text by hand, such as a price after a button label. */
  isolate: (value: string | number) => string;
  /** A sentence with elements inside it: `rich('Write to {email}.', { email: <a>…</a> })`. */
  rich: (key: IeltsMessageKey, parts: Record<string, React.ReactNode>) => React.ReactNode;
  setLanguage: (language: Language) => void;
}

export function richText(template: string, parts: Record<string, React.ReactNode>): React.ReactNode {
  return template.split(/(\{\w+\})/).map((piece, index) => {
    const name = piece.match(/^\{(\w+)\}$/)?.[1];
    return name && Object.hasOwn(parts, name) ? createElement(Fragment, { key: index }, parts[name]) : piece;
  });
}

const ENGLISH: IeltsLocale = {
  localized: false, language: 'en', dir: 'ltr',
  t: (key, params) => ieltsTranslate('en', key, params),
  known: (text) => text,
  isolate: (value) => String(value),
  rich: (key, parts) => richText(key, parts),
  setLanguage: () => undefined,
};

export const IeltsLocaleContext = createContext<IeltsLocale>(ENGLISH);

/** English, left to right, outside a translated page. */
export const useIeltsLocale = (): IeltsLocale => useContext(IeltsLocaleContext);

/** `lang` and `dir` for the outermost element of a translated page. */
export const localeAttributes = (locale: IeltsLocale) => ({ lang: locale.language, dir: locale.dir, 'data-ielts-language': locale.language });

/** `lang` and `dir` for the outermost element of a screen: set on a translated page, nothing elsewhere. */
export function useLocaleAttributes(): Record<string, string> {
  const locale = useIeltsLocale();
  return locale.localized ? localeAttributes(locale) : {};
}

/** For test material inside a translated page: it stays English and reads left to right. */
export const ENGLISH_CONTENT = { lang: 'en', dir: 'ltr', translate: 'no' } as const;
