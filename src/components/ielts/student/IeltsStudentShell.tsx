import { IS_IELTS_APP } from '../../../lib/appFlavor';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSmartCollapsedNavigation } from '../../../hooks/useSmartCollapsedNavigation';
import { openSet, openTargeted, useIeltsStudentWork } from './useIeltsStudentWork';
import { useIeltsAccount, useIeltsAudience } from '../../../lib/ieltsAudience';
import IeltsShellIcon, { type IeltsShellIconName } from '../IeltsShellIcon';
import { localeAttributes, useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';
import type { IeltsMessageKey } from '../../../i18n/ielts/messages';
import { warmIeltsScreens } from '../../../utils/lazyRetry';
import '../../../styles/ielts-navigation.css';
import '../../../styles/ielts-student-shell.css';
import '../../../styles/ielts-account.css';

/** Browsers without matchMedia (old webviews, test DOMs) keep a plain, always-visible bar. */
const useNavMotion: typeof useSmartCollapsedNavigation = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? useSmartCollapsedNavigation
  : () => ({ navigationRef: React.useRef<HTMLElement | null>(null), revealNavigation: () => undefined }) as unknown as ReturnType<typeof useSmartCollapsedNavigation>;

export type IeltsStudentTab = 'home' | 'course' | 'assigned' | 'targeted' | 'journey';

const TABS: { id: IeltsStudentTab; route: string; label: IeltsMessageKey; icon: IeltsShellIconName; hint: IeltsMessageKey }[] = [
  { id: 'home', route: '/ielts', label: 'Home', icon: 'home', hint: 'What is new for you' },
  { id: 'course', route: '/ielts/course', label: 'Course', icon: 'lessons', hint: 'The self-paced IELTS course' },
  { id: 'assigned', route: '/ielts/practice/assigned', label: 'Assignments', icon: 'practice', hint: 'Practice sets from your teachers' },
  { id: 'targeted', route: '/ielts/practice/targeted', label: 'Targeted', icon: 'target', hint: 'Short tasks chosen for you' },
  { id: 'journey', route: '/ielts/journey', label: 'Journey', icon: 'journey', hint: 'Checks, feedback and your record' },
];

/** Teacher assignments and targeted tasks exist only for learners whose school includes IELTS. */
const SCHOOL_ONLY_TABS: IeltsStudentTab[] = ['assigned', 'targeted'];

/**
 * The IELTS student navigation, styled like the Brains Heist student bar: a bottom bar with badges on phones and
 * tablets (it slides away while scrolling down and returns when scrolling up), a sticky tab bar on desktop.
 */
function IeltsStudentNav({ active }: { active: IeltsStudentTab }) {
  const navigate = useNavigate();
  const { t } = useIeltsLocale();
  const schoolLearner = useIeltsAudience() === 'school';
  const work = useIeltsStudentWork(schoolLearner);
  const tabs = TABS.filter((t) => schoolLearner || t.id === active || !SCHOOL_ONLY_TABS.includes(t.id));
  const { navigationRef, revealNavigation } = useNavMotion(active, '(max-width: 1024px)');
  const badges: Partial<Record<IeltsStudentTab, number>> = {
    assigned: (work.sets ?? []).filter(openSet).length,
    targeted: (work.tasks ?? []).filter(openTargeted).length,
  };
  const index = tabs.findIndex((t) => t.id === active);
  return (
    <nav
      ref={navigationRef}
      aria-label={t('IELTS navigation')}
      className="isn-nav"
      style={{ ['--isn-i' as string]: Math.max(0, index), ['--isn-cols' as string]: tabs.length } as React.CSSProperties}
      onFocus={revealNavigation}
    >
      <button type="button" className="smart-mobile-nav-reveal isn-reveal" onClick={revealNavigation} aria-label={t('Show IELTS navigation')}><span aria-hidden="true" /></button>
      <span className="isn-indicator" aria-hidden="true" />
      {tabs.map((tab) => {
        const badge = badges[tab.id] ?? 0;
        return (
          <a
            key={tab.id}
            href={tab.route}
            title={t(tab.hint)}
            aria-current={tab.id === active ? 'page' : undefined}
            className={'isn-link' + (tab.id === active ? ' is-active' : '')}
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              revealNavigation();
              navigate(tab.route);
            }}
          >
            <span className="isn-icon" aria-hidden="true">
              <IeltsShellIcon name={tab.icon} />
              {badge > 0 && <span className="isn-badge" aria-hidden="true">{badge > 9 ? '9+' : badge}</span>}
            </span>
            <span className="isn-label">{t(tab.label)}{badge > 0 && <span className="isn-sr-only"> {t('({n} to do)', { n: badge })}</span>}</span>
            {badge > 0 && <span className="isn-badge isn-badge--inline" aria-hidden="true">{badge > 9 ? '9+' : badge}</span>}
          </a>
        );
      })}
    </nav>
  );
}

type ShellProps = {
  /** The tab this page belongs to. Omit together with `focus` while a student is inside a task. */
  active?: IeltsStudentTab;
  /** Inside a task: hide the navigation and show one clear way back instead. */
  focus?: { label: string; to: string };
  eyebrow?: string;
  title?: React.ReactNode;
  lead?: React.ReactNode;
  children: React.ReactNode;
};

export default function IeltsStudentShell({ active, focus, eyebrow, title, lead, children }: ShellProps) {
  const navigate = useNavigate();
  const showNav = !focus && active;
  // Learners without a school came for IELTS only: no way back into the game from the top bar.
  const account = useIeltsAccount();
  const independent = account ? !account.inSchool : false;
  // On a translated page the shell carries the language and its direction; elsewhere it stays English.
  const locale = useIeltsLocale();
  const { t } = locale;
  // Once a learner is inside IELTS, fetch the code of its main pages in idle time: moving between them then waits for nothing.
  React.useEffect(() => { warmIeltsScreens(); }, []);
  return (
    <div className={'isn-page' + (showNav ? ' has-nav' : ' is-focus')} data-ielts-student-shell="" {...(locale.localized ? localeAttributes(locale) : {})}>
      <div className="isn-glow" aria-hidden="true" />
      <header className="isn-top">
        {focus || (!independent && !IS_IELTS_APP) ? (
          <button type="button" className="isn-back" onClick={() => navigate(focus ? focus.to : '/')}>
            <span className="isn-back-arrow" aria-hidden="true">←</span> {focus ? focus.label : 'Brains Heist'}
          </button>
        ) : <span aria-hidden="true" />}
        <span className="isn-top-end">
          <span className="isn-brand" aria-label="Brains Heist IELTS"><span className="isn-mark" aria-hidden="true">IELTS</span><span className="isn-brand-text">Brains Heist</span></span>
          {showNav && (
            <button type="button" className="isn-account" aria-label={t('Account')} title={t('Account')} onClick={() => navigate('/ielts/account')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>
            </button>
          )}
        </span>
      </header>
      {showNav && <IeltsStudentNav active={active} />}
      <main className="isn-main">
        {(title || eyebrow) && (
          <div className="isn-head">
            {eyebrow && <p className="isn-eyebrow">{eyebrow}</p>}
            {title && <h1>{title}</h1>}
            {lead && <p className="isn-lead">{lead}</p>}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

/** A collapsible group of cards with a count: open groups for what needs doing, closed ones for history. */
export function IeltsCardGroup({ title, count, tone = 'default', defaultOpen = true, children, id }: {
  title: string; count: number | string; tone?: 'todo' | 'feedback' | 'waiting' | 'done' | 'default'; defaultOpen?: boolean; children: React.ReactNode; id?: string;
}) {
  return (
    <details className={'isn-group isn-tone-' + tone} open={defaultOpen} id={id}>
      <summary>
        <span className="isn-group-title">{title}</span>
        <span className="isn-count" dir={/^[\d\s/]+$/.test(String(count)) ? 'ltr' : undefined}>{count}</span>
        <span className="isn-chevron" aria-hidden="true" />
      </summary>
      <div className="isn-group-body">{children}</div>
    </details>
  );
}
