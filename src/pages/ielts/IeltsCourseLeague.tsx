import { useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../../styles/ielts-course.css';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import { Blaze, LEAGUE_TIERS, LeagueAvatar, LeagueShield, leagueTier } from '../../components/ielts/IeltsGameArt';
import { IELTS_COURSE_ROUTE } from '../../../services/ieltsCourseService';
import {
  cachedIeltsLeague,
  fetchIeltsLeague,
  leagueResultSeen,
  markLeagueResultSeen,
  type IeltsLeague,
  type IeltsLeagueResult,
} from '../../../services/ieltsCourseHabitService';

export const IELTS_LEAGUE_ROUTE = '/ielts/league';

function LeagueResultModal({ result, onClose }: { result: IeltsLeagueResult; onClose: () => void }) {
  const { t, known } = useIeltsLocale();
  const up = result.result === 'promoted';
  const tierName = known(result.new_tier_name);
  const down = result.result === 'demoted';
  return (
    <div className="ih-celebrate" role="dialog" aria-modal="true" aria-labelledby="lg-result-title" onClick={onClose}>
      <div className={`ih-celebrate-card lg-result lg-result--${result.result}`} onClick={(e) => e.stopPropagation()}>
        <div className="lg-result-art" aria-hidden="true">
          {up && <span className="lg-result-old"><LeagueShield tier={result.tier} size={64} /></span>}
          <span className={up ? 'lg-result-new' : ''}><LeagueShield tier={result.new_tier} size={128} glow={up} /></span>
        </div>
        <p className="ih-celebrate-kicker">{t('Last week · place {rank} with {xp} XP', { rank: result.rank, xp: result.xp })}</p>
        <h2 id="lg-result-title">{up ? t('Promoted to {tier}!', { tier: tierName }) : down ? t('Back to {tier}', { tier: tierName }) : t('You stay in {tier}', { tier: tierName })}</h2>
        <p>{t(up ? 'You finished in the top five. A tougher group is waiting.' : down ? 'A fresh week, a fresh start. Five places up and you are back.' : 'Finish in the top five this week to move up.')}</p>
        <button type="button" className="ic-btn ic-btn--primary ic-btn--block ic-btn--glow" onClick={onClose} autoFocus>{t("Let's go")}</button>
      </div>
    </div>
  );
}

/** The course map's league card: tier, place and time left. */
export function IeltsLeagueCard() {
  const navigate = useNavigate();
  const { t, known } = useIeltsLocale();
  const [league, setLeague] = useState<IeltsLeague | null>(() => cachedIeltsLeague());
  useEffect(() => { let alive = true; fetchIeltsLeague().then((l) => { if (alive) setLeague(l); }).catch(() => undefined); return () => { alive = false; }; }, []);
  if (!league) return null;
  const me = league.members.find((m) => m.me);
  return (
    <button type="button" className="lg-card" onClick={() => navigate(IELTS_LEAGUE_ROUTE)}
      style={{ ['--tier-a' as string]: leagueTier(league.tier).a, ['--tier-b' as string]: leagueTier(league.tier).b } as React.CSSProperties}>
      <LeagueShield tier={league.tier} size={46} />
      <span className="lg-card-text">
        <b>{t('{tier} League', { tier: known(league.tier_name) })}</b>
        <small>{league.joined && me ? t('Place {rank} of {size}', { rank: me.rank, size: league.size }) : t('Earn XP this week to join')}</small>
      </span>
      <span className="lg-card-go ielts-go" aria-hidden="true">→</span>
    </button>
  );
}

/**
 * Weekly league: up to 20 learners of the same tier race for XP. Top five move up, bottom five (in groups of ten or
 * more) move down. Learners appear as first name and initial with a Blaze avatar; nothing else is shown.
 */
const IeltsCourseLeague: React.FC = () => {
  const navigate = useNavigate();
  const { t, known } = useIeltsLocale();
  const [league, setLeague] = useState<IeltsLeague | null>(() => cachedIeltsLeague());
  const [error, setError] = useState(false);
  const timeLeft = (endsAt: string) => {
    const ms = Math.max(0, new Date(endsAt).getTime() - Date.now());
    const h = Math.floor(ms / 3600000);
    return h >= 24 ? t('{d}d {h}h', { d: Math.floor(h / 24), h: h % 24 }) : t('{h}h {m}m', { h, m: Math.floor((ms % 3600000) / 60000) });
  };
  const [result, setResult] = useState<IeltsLeagueResult | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchIeltsLeague()
      .then((l) => {
        if (!alive) return;
        setLeague(l);
        if (l.last_week && !leagueResultSeen(l.last_week.week_start)) { markLeagueResultSeen(l.last_week.week_start); setResult(l.last_week); }
      })
      .catch(() => { if (alive) setError(true); });
    const timer = window.setInterval(() => tick((n) => n + 1), 60000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  const tier = league ? leagueTier(league.tier) : LEAGUE_TIERS[0];
  const nextName = league && league.tier < 8 ? leagueTier(league.tier + 1).name : null;
  const rows = useMemo(() => league?.members ?? [], [league]);

  return (
    <IeltsStudentShell active="course" focus={{ label: t('Course'), to: IELTS_COURSE_ROUTE }}>
      <div className="ic-page ic-page--embedded">
        <main className="ic-main">
          {result && <LeagueResultModal result={result} onClose={() => setResult(null)} />}
          {error && <div className="ic-notice ic-notice--error" role="alert"><b>{t('The league could not load.')}</b></div>}

          <section className="lg-hero" style={{ ['--tier-a' as string]: tier.a, ['--tier-b' as string]: tier.b, ['--tier-c' as string]: tier.c } as React.CSSProperties} aria-labelledby="lg-title">
            <div className="lg-hero-rays" aria-hidden="true" />
            <LeagueShield tier={league?.tier ?? 1} size={116} glow />
            <h1 id="lg-title">{league ? t('{tier} League', { tier: known(league.tier_name) }) : t('Weekly league')}</h1>
            {league && <p className="lg-hero-time">{t('Time left this week: {time}', { time: timeLeft(league.ends_at) })}</p>}
            <p className="lg-hero-rule">{nextName ? t('The top {n} move up to {tier}.', { n: league?.promote_count ?? 5, tier: known(nextName) }) : t('The top league. Hold your place.')}</p>
          </section>

          <ol className="lg-ladder" aria-label={t('League tiers')}>
            {LEAGUE_TIERS.map((rung) => {
              const state = !league ? 'locked' : rung.tier < league.tier ? 'passed' : rung.tier === league.tier ? 'current' : 'locked';
              return (
                <li key={rung.tier} className={`lg-rung lg-rung--${state}`} aria-label={`${known(rung.name)}${state === 'current' ? `, ${t('your league')}` : state === 'locked' ? `, ${t('Locked')}` : ''}`}>
                  <LeagueShield tier={rung.tier} size={state === 'current' ? 54 : 40} locked={state === 'locked'} />
                  <small>{known(rung.name)}</small>
                </li>
              );
            })}
          </ol>

          {league && !league.joined && (
            <section className="ic-card lg-join">
              <Blaze mood="sleepy" size={84} />
              <h2>{t('Your {tier} group opens with your first step', { tier: known(league.tier_name) })}</h2>
              <p className="ic-muted">{t('Earn any XP this week and you join a group of up to 20 learners racing for the top five.')}</p>
              <button type="button" className="ic-btn ic-btn--primary ic-btn--block ic-btn--glow" onClick={() => navigate(IELTS_COURSE_ROUTE)}>{t('Practise now')} <span aria-hidden="true" className="ielts-go">→</span></button>
            </section>
          )}

          {league?.joined && (
            <section className="lg-board" aria-label={t("This week's ranking")}>
              {rows.map((m, i) => {
                const promote = m.rank <= league.promote_count && m.xp > 0;
                const demote = league.demote_count > 0 && m.rank > league.size - league.demote_count;
                const before = rows[i - 1];
                const showPromoteLine = league.promote_count > 0 && before && before.rank === league.promote_count;
                const showDemoteLine = league.demote_count > 0 && m.rank === league.size - league.demote_count + 1;
                return (
                  <React.Fragment key={`${m.rank}-${m.name}`}>
                    {showPromoteLine && <div className="lg-zone lg-zone--up"><span>{t('Promotion zone')}</span></div>}
                    {showDemoteLine && <div className="lg-zone lg-zone--down"><span>{t('Demotion zone')}</span></div>}
                    <div className={`lg-row${m.me ? ' is-me' : ''}${promote ? ' is-up' : ''}${demote ? ' is-down' : ''}`} style={{ ['--i' as string]: i } as React.CSSProperties}>
                      <span className={`lg-rank lg-rank--${m.rank <= 3 ? m.rank : 'n'}`}>{m.rank}</span>
                      <LeagueAvatar hue={m.hue} me={m.me} />
                      <span className="lg-name"><bdi>{m.name}</bdi>{m.me ? ` (${t('you')})` : ''}</span>
                      <span className="lg-xp" dir="ltr">{m.xp} XP</span>
                    </div>
                  </React.Fragment>
                );
              })}
              {league.size < 5 && <p className="lg-note">{t('More learners join as they practise this week.')}</p>}
              <p className="lg-note">{t('Learners appear as first name and initial. Weekly XP is for fun, never an IELTS score.')}</p>
            </section>
          )}
        </main>
      </div>
    </IeltsStudentShell>
  );
};

export default withIeltsLocale(IeltsCourseLeague);
