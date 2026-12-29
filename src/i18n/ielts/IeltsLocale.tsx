import React, { useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { languages } from '../language';
import { IeltsLocaleContext, richText, type IeltsLocale } from './IeltsLocaleContext';
import { ieltsIsolate, ieltsTemplate, ieltsTranslate, ieltsTranslateKnown } from './translate';

export * from './IeltsLocaleContext';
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

/** Marks a page as translated: everything inside reads the chosen language. */
export function withIeltsLocale<P extends object>(Page: React.ComponentType<P>): React.FC<P> {
  const Localized: React.FC<P> = (props) => <IeltsLocaleScope><Page {...props} /></IeltsLocaleScope>;
  Localized.displayName = `withIeltsLocale(${Page.displayName || Page.name || 'Page'})`;
  return Localized;
}

