import React, { createContext, useContext, useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { languages, type Language } from '../language';
import type { IeltsMessageKey } from './messages';
import { ieltsIsolate, ieltsTemplate, ieltsTranslate, ieltsTranslateKnown, type IeltsParams, type IeltsT } from './translate';

export { ieltsDateLocale, ieltsIsolate, ieltsNumberLocale, ieltsTranslate, ieltsTranslateKnown } from './translate';
export type { IeltsParams, IeltsT } from './translate';

/**
 * IELTS interface languages (IELTS Visual & UX Bible 1.37.0): English, Russian, Arabic.
 *
 * IELTS pages are translated here, sentence by sentence, never by the word-by-word page layer: that layer is
 * switched off for IELTS learner routes. A page is translated only when it is wrapped in `withIeltsLocale`;
 * every other IELTS page stays in English, left to right, whatever language is chosen.
 * Test material (passages, questions, prompts, audio, feedback on the learner's English) is never translated.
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

function richText(template: string, parts: Record<string, React.ReactNode>): React.ReactNode {
  return template.split(/(\{\w+\})/).map((piece, index) => {
    const name = piece.match(/^\{(\w+)\}$/)?.[1];
    return name && Object.hasOwn(parts, name) ? <React.Fragment key={index}>{parts[name]}</React.Fragment> : piece;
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

const IeltsLocaleContext = createContext<IeltsLocale>(ENGLISH);

export function IeltsLocaleScope({ children }: { children: React.ReactNode }) {
  const { language, setLanguage } = useLanguage();
  const value = useMemo<IeltsLocale>(() => ({
    localized: true,
    language,
    dir: languages[language].direction,
    t: (key, params) => ieltsTranslate(language, key, params),
    known: (text) => ieltsTranslateKnown(language, text),
    isolate: (value) => ieltsIsolate(language, value),
    rich: (key, parts) => richText(ieltsTemplate(language, key), parts),
    setLanguage,
  }), [language, setLanguage]);
  return <IeltsLocaleContext.Provider value={value}>{children}</IeltsLocaleContext.Provider>;
}

/** English, left to right, outside a translated page. */
export const useIeltsLocale = (): IeltsLocale => useContext(IeltsLocaleContext);

/** Marks a page as translated: everything inside reads the chosen language. */
export function withIeltsLocale<P extends object>(Page: React.ComponentType<P>): React.FC<P> {
  const Localized: React.FC<P> = (props) => <IeltsLocaleScope><Page {...props} /></IeltsLocaleScope>;
  Localized.displayName = `withIeltsLocale(${Page.displayName || Page.name || 'Page'})`;
  return Localized;
}

/** `lang` and `dir` for the outermost element of a translated page. */
export const localeAttributes = (locale: IeltsLocale) => ({ lang: locale.language, dir: locale.dir, 'data-ielts-language': locale.language });
