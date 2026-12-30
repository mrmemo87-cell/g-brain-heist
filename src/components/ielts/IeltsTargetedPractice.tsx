import React from 'react';
import { Link } from 'react-router-dom';
import IeltsMaterialProvenance from './IeltsMaterialProvenance';
import IeltsShellIcon from './IeltsShellIcon';
import { ieltsMaterialTitle } from '../../../services/ieltsMaterialCode';
import type { LearningAllocation } from '../../../services/ieltsLearningService';
import { IeltsCardGroup } from './student/IeltsStudentShell';
import IeltsWorkCard, { skillName, type IeltsWorkTone } from './student/IeltsWorkCard';
import '../../styles/ielts-navigation.css';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../i18n/ielts/IeltsLocaleContext';
import { ieltsDateLocale, type IeltsT } from '../../i18n/ielts/translate';
import type { Language } from '../../i18n/language';

// Whole calendar days on this device, in the page language (the same rule as Home).
const dueLine = (iso: string | null | undefined, t: IeltsT, language: Language) => {
  if (!iso || !Number.isFinite(Date.parse(iso))) return '';
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(date) - startOfDay(new Date())) / 86400000);
  const day = date.toLocaleDateString(ieltsDateLocale(language), { day: 'numeric', month: 'short' });
  return days < 0 ? t('Was due {day}', { day }) : days === 0 ? t('Due today') : days === 1 ? t('Due tomorrow') : t('Due {day}', { day });
};

const status = (task: LearningAllocation) => task.status === 'closed' ? 'Closed · saved work' as const : task.reviewed ? 'Teacher feedback ready' as const : task.status === 'submitted' ? 'Submitted · awaiting review' as const : task.status === 'in_progress' ? 'In progress' as const : 'Ready to start' as const;
const actionLabel = (task: LearningAllocation) => task.status === 'closed' ? 'View saved work' as const : task.reviewed ? 'View teacher feedback' as const : task.status === 'submitted' ? 'View saved work' as const : task.status === 'in_progress' ? 'Continue task' as const : 'Start task' as const;
const tone = (task: LearningAllocation): IeltsWorkTone => task.status === 'closed' ? 'closed' : task.reviewed ? 'feedback' : task.status === 'submitted' ? 'waiting' : task.status === 'in_progress' ? 'continue' : 'new';

function TaskCard({ task, index }: { task: LearningAllocation; index: number }) {
  const kind = tone(task);
  const { t, language } = useIeltsLocale();
  return (
    <IeltsWorkCard index={index} tone={kind} chip={t(status(task))} kicker={`${skillName(task.skill)} · ${t(task.purpose === 'independent_check' ? 'fresh check' : task.origin === 'automatic' ? 'chosen for you' : 'guided practice')}`} skill={task.skill} noteLabel={t(task.origin === 'automatic' ? 'Why this task' : 'Teacher’s note')}
      title={<span {...ENGLISH_CONTENT}>{ieltsMaterialTitle(task.display_code, task.title)}</span>} meta={dueLine(task.due_at, t, language) || undefined} note={task.reason}
      extra={<IeltsMaterialProvenance label={task.originality_label} />}
      action={{ label: t(actionLabel(task)) + ' →', to: '/ielts/practice/targeted/' + task.id, quiet: kind === 'waiting' || kind === 'closed' }} />
  );
}

/**
 * Targeted practice, grouped: what to do and feedback to read stay open; work waiting for the teacher and closed work
 * fold away so the page shows only what matters now.
 */
/** Tasks a teacher assigned to the whole batch stay locked until the student's starting checks are done. */
export function IeltsWaitingForScreeners({ count }: { count: number }) {
  const { t } = useIeltsLocale();
  if (count <= 0) return null;
  return (
    <Link to="/ielts/journey" className="isn-locked">
      <span className="isn-locked-icon" aria-hidden="true"><IeltsShellIcon name="lock" /></span>
      <span className="isn-locked-text"><strong>{t('Tasks from your teacher that are waiting: {n}', { n: count })}</strong><small>{t('They appear here when you finish your Listening, Reading and Writing starting checks.')}</small></span>
      <span className="isn-locked-go ielts-go" aria-hidden="true">→</span>
    </Link>
  );
}

export function IeltsTargetedGroups({ tasks, waiting: locked = 0 }: { tasks: LearningAllocation[]; waiting?: number }) {
  const { t } = useIeltsLocale();
  if (tasks.length === 0) {
    if (locked > 0) return <div className="isn-groups"><IeltsWaitingForScreeners count={locked} /></div>;
    return (
      <div className="it-task isn-empty">
        <span aria-hidden="true">🎯</span>
        <div><h3>{t('No targeted tasks yet')}</h3><p>{t('Short tasks appear here when your results show a skill to practise. Your saved results are in Journey.')}</p><Link to="/ielts/journey">{t('Open Journey')} <span aria-hidden="true" className="ielts-go">→</span></Link></div>
      </div>
    );
  }
  const todo = tasks.filter((x) => x.status === 'assigned' || x.status === 'in_progress').sort((a, b) => Number(b.status === 'in_progress') - Number(a.status === 'in_progress'));
  const feedback = tasks.filter((x) => x.reviewed && x.status !== 'closed');
  const waiting = tasks.filter((x) => x.status === 'submitted' && !x.reviewed);
  const closed = tasks.filter((x) => x.status === 'closed');
  let n = 0;
  // Every group starts folded closed; the heading shows its count (UX Bible 13.14, 1.23.2).
  return (
    <div className="isn-groups">
      <IeltsWaitingForScreeners count={locked} />
      {todo.length > 0 && <IeltsCardGroup title={t('To do')} count={todo.length} tone="todo" defaultOpen={false}>{todo.map((x) => <TaskCard key={x.id} task={x} index={n++} />)}</IeltsCardGroup>}
      {feedback.length > 0 && <IeltsCardGroup title={t('Feedback ready')} count={feedback.length} tone="feedback" defaultOpen={false}>{feedback.map((x) => <TaskCard key={x.id} task={x} index={n++} />)}</IeltsCardGroup>}
      {todo.length === 0 && feedback.length === 0 && <p className="isn-waiting"><span aria-hidden="true">✓</span> {t('Nothing to do here right now.')}</p>}
      {waiting.length > 0 && <IeltsCardGroup title={t('Waiting for your teacher')} count={waiting.length} tone="waiting" defaultOpen={false}>{waiting.map((x) => <TaskCard key={x.id} task={x} index={n++} />)}</IeltsCardGroup>}
      {closed.length > 0 && <IeltsCardGroup title={t('Closed')} count={closed.length} tone="done" defaultOpen={false}>{closed.map((x) => <TaskCard key={x.id} task={x} index={n++} />)}</IeltsCardGroup>}
    </div>
  );
}
