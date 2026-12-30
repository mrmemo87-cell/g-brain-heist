import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IELTS_DAILY_GOALS,
  readHabitSeen,
  IELTS_XP_RULES,
  cachedIeltsCourseHabit,
  dueHabitCelebration,
  fetchIeltsCourseHabit,
  markHabitSeen,
  saveIeltsCourseHabitSettings,
  type HabitCelebration,
  type IeltsCourseHabit,
} from '../../../services/ieltsCourseHabitService';
import { enablePushOnThisDevice, getPushAvailability, isPushEnabledOnThisDevice } from '../../../services/pushService';
import { BadgeMedal } from './IeltsGameArt';
import { BlazeLive } from './BlazeLive';
import { EffectsControl } from './AppEffectsControl';
import { useSheetDismiss } from './useSheetDismiss';
import { isNativeApp } from '../../lib/nativePlatform';
import { haptic } from '../../native/effects/haptics';
import { playSfx } from '../../native/effects/sfx';
import { playBrandSound, playBrandSoundOncePerDay } from '../../native/effects/brandSounds';
import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { ieltsDateLocale } from '../../i18n/ielts/translate';
import { askNotificationPermission, notificationPermission, syncStreakState } from '../../native/effects/streakReminders';

const readHabitSeenBadges = () => readHabitSeen().badges ?? [];
const reducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Loads the habit state (cached first, then fresh). `refresh` returns the new state for before/after comparisons. */
export function useIeltsCourseHabit() {
  const [habit, setHabit] = useState<IeltsCourseHabit | null>(() => cachedIeltsCourseHabit());
  const refresh = useCallback(async () => {
    try {
      const next = await fetchIeltsCourseHabit();
      setHabit(next);
      return next;
    } catch {
      return null;
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return { habit, setHabit, refresh };
}

const DayTick = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>
);
const DayFreeze = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" /></svg>
);
const Flame = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d="M12 2c1 3.5 5.5 5.600 5.500 11A5.500 5.500 0 0 1 12 18.500 5.500 5.500 0 0 1 6.500 13c0-2 .9-3.400 2-4.500.3 1.600 1 2.400 2 2.700C10 8 10.800 5 12 2z" /></svg>
);

/** 'No streak yet' rather than a count of nought. */
function useStreakTitle() {
  const { t } = useIeltsLocale();
  return (streak: number) => (streak > 0 ? t('{n} day streak', { n: streak }) : t('No streak yet'));
}

/** One line under the streak: what today still needs. Never guilt wording. */
function useStatusLine() {
  const { t } = useIeltsLocale();
  return (habit: IeltsCourseHabit) => {
    if (habit.today_done && habit.goal_done) return t('Daily goal done. See you tomorrow!');
    if (habit.today_done) return t('{n} XP to your daily goal.', { n: Math.max(habit.daily_goal_xp - habit.today_xp, 0) });
    if (habit.streak > 0) return t('One step today makes it {n} days in a row.', { n: habit.streak + 1 });
    return t('Start a streak today. One short step is enough.');
  };
}

function WeekStrip({ habit }: { habit: IeltsCourseHabit }) {
  const { t, language } = useIeltsLocale();
  const dayName = (iso: string, width: 'short' | 'long') => new Date(`${iso}T12:00:00`).toLocaleDateString(ieltsDateLocale(language), { weekday: width });
  return (
    <ol className="ih-week" aria-label={t('This week')}>
      {habit.week.map((d) => {
        const state = d.xp > 0 ? 'done' : d.frozen ? 'frozen' : d.today ? 'today' : 'missed';
        const said = state === 'done' ? `${d.xp} XP` : state === 'frozen' ? t('streak freeze used') : state === 'today' ? t('today, not yet') : t('no practice');
        return (
          <li key={d.day} className={`ih-day ih-day--${state}`} aria-label={`${dayName(d.day, 'long')}: ${said}`}>
            <span className="ih-day-dot" aria-hidden="true">{state === 'done' ? <DayTick /> : state === 'frozen' ? <DayFreeze /> : null}</span>
            <span className="ih-day-letter" aria-hidden="true">{dayName(d.day, 'short')}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Keeps the phone's streak reminder in step and plays the freeze shimmer once. Shared by the chip and the card. */
function useStreakSideEffects(habit: IeltsCourseHabit | null) {
  useEffect(() => {
    if (habit) void syncStreakState(habit);
  }, [habit?.streak, habit?.today_done, habit?.reminders]); // eslint-disable-line react-hooks/exhaustive-deps
  const frozenDay = habit?.week.find((d) => d.frozen && !d.today && d.xp <= 0)?.day;
  useEffect(() => {
    if (frozenDay) playBrandSoundOncePerDay('streakFreeze', `ielts-freeze-${frozenDay}`);
  }, [frozenDay]);
}

/** The small streak button in the Course header. Tapping it opens goals, streak freezes and reminders. */
export function IeltsStreakChip({ habit, onChange }: { habit: IeltsCourseHabit | null; onChange: (next: IeltsCourseHabit) => void }) {
  const [open, setOpen] = useState(false);
  const { t } = useIeltsLocale();
  const streakTitle = useStreakTitle();
  useStreakSideEffects(habit);
  if (!habit) return <span className="ih-chip ih-chip--loading" aria-busy="true" />;
  return (
    <>
      <button type="button" className={`ih-chip${habit.today_done ? ' is-lit' : ''}`} onClick={() => setOpen(true)}
        aria-label={`${streakTitle(habit.streak)}. ${t('Open streak details')}`}>
        <Flame /><b dir="ltr">{habit.streak}</b>
      </button>
      {open && <IeltsCourseHabitSheet habit={habit} onClose={() => setOpen(false)} onChange={onChange} />}
    </>
  );
}

/** The streak card at the top of Home: Blaze, the streak, what today needs, and the week. Opens the same sheet. */
export function IeltsStreakCard({ habit, onChange, greeting, compact = false }: { habit: IeltsCourseHabit | null; onChange: (next: IeltsCourseHabit) => void; greeting?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { t } = useIeltsLocale();
  const statusLine = useStatusLine();
  const streakTitle = useStreakTitle();
  useStreakSideEffects(habit);
  if (!habit) return <div className={`ih-card ih-card--loading${compact ? ' ih-card--compact' : ''}`} aria-busy="true" />;
  const atRisk = !habit.today_done && habit.streak > 0;
  return (
    <>
      <button type="button" className={`ih-card${compact ? ' ih-card--compact' : ''}${habit.today_done ? ' is-lit' : ''}${atRisk ? ' is-waiting' : ''}`} onClick={() => setOpen(true)}
        aria-label={`${streakTitle(habit.streak)}. ${statusLine(habit)} ${t('Open streak details')}`}>
        <span className="ih-card-row">
          <span className="ih-card-blaze" aria-hidden="true"><BlazeLive mood={habit.today_done ? 'happy' : 'sleepy'} size={compact ? 42 : 58} streak={habit.streak} todayDone={habit.today_done} /></span>
          <span className="ih-card-text">
            {greeting && <small>{greeting}</small>}
            <b>{streakTitle(habit.streak)}</b>
            {!compact && <small>{statusLine(habit)}</small>}
          </span>
          {compact
            ? <span className="ih-card-goal">{t(habit.today_done ? 'Done today' : 'Not done today')}</span>
            : <span className="ih-card-goal" dir="ltr">{habit.today_xp}/{habit.daily_goal_xp} XP</span>}
        </span>
        {!compact && <WeekStrip habit={habit} />}
      </button>
      {open && <IeltsCourseHabitSheet habit={habit} onClose={() => setOpen(false)} onChange={onChange} />}
    </>
  );
}

function ReminderControl({ habit, onChange }: { habit: IeltsCourseHabit; onChange: (next: IeltsCourseHabit) => void }) {
  const [device, setDevice] = useState<'checking' | 'unavailable' | 'off' | 'on' | 'busy'>('checking');
  const [note, setNote] = useState<string | null>(null);
  const { t } = useIeltsLocale();
  useEffect(() => {
    let alive = true;
    if (isNativeApp()) {
      // In the app the reminder is scheduled on the phone itself (works offline, no server needed).
      void notificationPermission().then((p) => { if (alive) setDevice(p === 'granted' ? 'on' : 'off'); });
      return () => { alive = false; };
    }
    const availability = getPushAvailability();
    if (!availability.ok) { setDevice('unavailable'); return () => { alive = false; }; }
    void isPushEnabledOnThisDevice().then((on) => { if (alive) setDevice(on ? 'on' : 'off'); });
    return () => { alive = false; };
  }, []);
  const toggle = async (next: boolean) => {
    setNote(null);
    try { onChange(await saveIeltsCourseHabitSettings({ reminders: next })); } catch { setNote(t('Could not save. Please try again.')); }
  };
  const enableDevice = async () => {
    setDevice('busy');
    const result = isNativeApp()
      ? ((await askNotificationPermission()) ? { ok: true as const } : { ok: false as const, reason: 'denied' as const })
      : await enablePushOnThisDevice();
    setDevice(result.ok ? 'on' : 'off');
    if (!result.ok) setNote(t(result.reason === 'denied' ? 'Notifications are blocked in your phone settings.' : 'Could not turn on notifications. Please try again.'));
    else if (!habit.reminders) await toggle(true);
    else if (isNativeApp()) void syncStreakState(habit);
  };
  return (
    <section className="ih-section">
      <h3>{t('Evening reminder')}</h3>
      <p className="ih-muted">{t('One message at about 7 pm, only on days you have not practised. Never at night.')}</p>
      {device === 'unavailable' ? (
        <p className="ih-muted">{t('This browser cannot show notifications. On iPhone, add Brains Heist to your Home Screen first.')}</p>
      ) : device === 'on' ? (
        <label className="ih-switch">
          <input type="checkbox" role="switch" checked={habit.reminders} onChange={(e) => void toggle(e.target.checked)} />
          <span>{t(habit.reminders ? 'Reminder on' : 'Reminder off')}</span>
        </label>
      ) : (
        <button type="button" className="ic-btn ic-btn--ghost" disabled={device === 'busy' || device === 'checking'} onClick={() => void enableDevice()}>
          {t(device === 'busy' ? 'Turning on…' : 'Turn on reminders')}
        </button>
      )}
      {note && <p className="ih-note" role="alert">{note}</p>}
    </section>
  );
}

export function IeltsCourseHabitSheet({ habit, onClose, onChange }: { habit: IeltsCourseHabit; onClose: () => void; onChange: (next: IeltsCourseHabit) => void }) {
  const [saving, setSaving] = useState<number | null>(null);
  const sheetRef = useSheetDismiss<HTMLDivElement>(onClose);
  const { t, known } = useIeltsLocale();
  const streakTitle = useStreakTitle();
  const toGo = habit.next_milestone ? habit.next_milestone - habit.streak : 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const chooseGoal = async (xp: number) => {
    setSaving(xp);
    try { onChange(await saveIeltsCourseHabitSettings({ goal: xp })); } finally { setSaving(null); }
  };
  return (
    <div className="ic-sheet-backdrop" onClick={onClose}>
      <div ref={sheetRef} className="ic-sheet ih-sheet" role="dialog" aria-modal="true" aria-labelledby="ih-sheet-title" onClick={(e) => e.stopPropagation()}>
        <span className="ic-sheet-grip" aria-hidden="true" />
        <div className="ih-hero">
          <span className="ih-hero-flame"><BlazeLive mood={habit.today_done ? 'cheer' : 'sleepy'} size={84} streak={habit.streak} todayDone={habit.today_done} interactive /></span>
          <div>
            <h2 id="ih-sheet-title">{streakTitle(habit.streak)}</h2>
            <p>{habit.next_milestone ? (toGo === 1 ? t('1 more day to reach {m}.', { m: habit.next_milestone }) : t('{n} more days to reach {m}.', { n: toGo, m: habit.next_milestone })) : t('A legendary streak.')} {habit.longest_streak === 1 ? t('Best: 1 day.') : t('Best: {n} days.', { n: habit.longest_streak })}</p>
          </div>
        </div>
        <WeekStrip habit={habit} />
        <div className="ih-stats">
          <span><b>{habit.today_xp}</b> {t('XP today')}</span>
          <span><b>{habit.total_xp}</b> {t('XP total')}</span>
          <span><b>{habit.freezes}</b> {t('streak freezes')}</span>
        </div>
        <p className="ih-muted">{t('Streak freezes protect your streak on a day you miss. You earn one every 7 days in a row and can hold two.')}</p>

        <section className="ih-section">
          <h3>{t('Daily goal')}</h3>
          <div className="ih-goals" role="radiogroup" aria-label={t('Daily goal')}>
            {IELTS_DAILY_GOALS.map((g) => (
              <button key={g.xp} type="button" role="radio" aria-checked={habit.daily_goal_xp === g.xp} disabled={saving !== null}
                className={`ih-goal-option${habit.daily_goal_xp === g.xp ? ' is-on' : ''}`} onClick={() => void chooseGoal(g.xp)}>
                <b>{known(g.label)}</b><span dir="ltr">{g.xp} XP</span><small>{known(g.hint)}</small>
              </button>
            ))}
          </div>
        </section>

        {habit.badges && habit.badges.length > 0 && (
          <section className="ih-section">
            <h3>{t('Badges')} <small className="ih-count-chip" dir="ltr">{habit.badges.filter((b) => b.earned).length}/{habit.badges.length}</small></h3>
            <ul className="ih-badges">
              {habit.badges.map((b) => (
                <li key={b.id} className={b.earned ? 'is-earned' : ''} title={known(b.detail)}>
                  <BadgeMedal family={b.family} earned={b.earned} progress={b.goal ? b.value / b.goal : 0} size={62} />
                  <b>{known(b.title)}</b>
                  <small>{b.earned ? known(b.detail) : <span dir="ltr">{b.value}/{b.goal}</span>}</small>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ReminderControl habit={habit} onChange={onChange} />
        <EffectsControl />

        <details className="ih-section">
          <summary>{t('How XP works')}</summary>
          <ul className="ih-rules">
            {IELTS_XP_RULES.map((r) => <li key={r.label}><span>{known(r.label)}</span><b>{known(r.xp)}</b></li>)}
          </ul>
          <p className="ih-muted">{t('Each task counts once a day. XP and streaks are for motivation only, never an IELTS score.')}</p>
        </details>
        <button type="button" className="ic-btn ic-btn--ghost ic-btn--block" onClick={onClose}>{t('Close')}</button>
      </div>
    </div>
  );
}


/**
 * Full-screen celebration, once per day per device: first when today's practice extends the streak, then when the
 * daily goal is met. Shown on the course map, unit pages and after a vocabulary step.
 */
export function IeltsHabitCelebration({ habit }: { habit: IeltsCourseHabit | null }) {
  const [shown, setShown] = useState<HabitCelebration | null>(null);
  const [count, setCount] = useState(0);
  const { t, known } = useIeltsLocale();
  const streakLine = (streak: number, milestone: boolean) => {
    if (streak === 1) return t('Day one. Come back tomorrow to make it two.');
    if (milestone) return t('{n} days in a row. That is a real habit now.', { n: streak });
    return t('{n} days in a row. Keep the fire going tomorrow.', { n: streak });
  };
  useEffect(() => {
    if (shown) return;
    const due = dueHabitCelebration(habit);
    if (!due || !habit) return;
    markHabitSeen(due.kind === 'streak' ? { streakDay: habit.today }
      : due.kind === 'goal' ? { goalDay: habit.today }
        : { badges: [...new Set([...(readHabitSeenBadges()), due.badge.id])] });
    setShown(due);
    // App only (silent on the website): a strong buzz plus the streak flame (a roar on milestones) or a coin.
    void haptic('celebrate');
    if (due.kind === 'streak') playBrandSound(due.milestone ? 'streakMilestone' : 'streakFlare');
    else playSfx('coin');
  }, [habit, shown]);
  useEffect(() => {
    if (!shown || shown.kind !== 'streak') return;
    if (reducedMotion()) { setCount(shown.streak); return; }
    setCount(Math.max(shown.streak - 1, 0));
    const t = window.setTimeout(() => setCount(shown.streak), 650);
    return () => window.clearTimeout(t);
  }, [shown]);
  const sparks = useMemo(() => Array.from({ length: 18 }).map((_, i) => ({ left: (i * 53) % 100, delay: (i % 6) * 90 })), []);
  if (!shown) return null;
  const close = () => setShown(null);
  return (
    <div className="ih-celebrate" role="dialog" aria-modal="true" aria-labelledby="ih-celebrate-title" onClick={close}>
      <div className={`ih-celebrate-card ih-celebrate-card--${shown.kind}`} onClick={(e) => e.stopPropagation()}>
        {!reducedMotion() && <div className="ih-sparks" aria-hidden="true">{sparks.map((s, i) => <i key={i} style={{ left: `${s.left}%`, animationDelay: `${s.delay}ms` }} />)}</div>}
        {shown.kind === 'streak' ? (
          <>
            <span className="ih-big-flame" aria-hidden="true"><BlazeLive mood="cheer" size={132} streak={shown.streak} todayDone /></span>
            <span className="ih-count" aria-live="polite">{count}</span>
            <h2 id="ih-celebrate-title">{shown.streak === 1 ? t('Streak started!') : shown.milestone ? t('{n}-day milestone!', { n: shown.streak }) : t('Streak extended!')}</h2>
            <p>{streakLine(shown.streak, shown.milestone)}</p>
          </>
        ) : shown.kind === 'goal' ? (
          <>
            <span className="ih-big-flame" aria-hidden="true"><BlazeLive mood="cheer" size={120} hue={110} streak={habit?.streak ?? 1} todayDone /></span>
            <h2 id="ih-celebrate-title">{t('Daily goal reached!')}</h2>
            <p>{t('{xp} XP today, goal {goal}. Anything more is a bonus.', { xp: shown.xp, goal: shown.goal })}</p>
          </>
        ) : (
          <>
            <span className="ih-medal-pop" aria-hidden="true"><BadgeMedal family={shown.badge.family} earned size={140} /></span>
            <p className="ih-celebrate-kicker">{t('New badge')}</p>
            <h2 id="ih-celebrate-title">{known(shown.badge.title)}</h2>
            <p>{known(shown.badge.detail)}</p>
          </>
        )}
        <button type="button" className="ic-btn ic-btn--primary ic-btn--block ic-btn--glow" onClick={close} autoFocus>{t('Continue')}</button>
      </div>
    </div>
  );
}
