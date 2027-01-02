import type { LearningAllocation } from '../../../../services/ieltsLearningService';
import type { IeltsPracticeStudentAssignment } from '../../../../services/ieltsPracticeAssignmentService';
import { ieltsCourseUnitRoute, type IeltsCourseState } from '../../../../services/ieltsCourseService';
import { ieltsMaterialTitle } from '../../../../services/ieltsMaterialCode';

/**
 * The one thing a student should do next on IELTS Home (Diagnostic Bible 15B.1: "Choose the primary action from the
 * student's actual state: recover pending work, continue an active task, view newly shared feedback, complete an
 * agreed practice step, gather missing evidence or await review").
 *
 * Read-only: it chooses from work the student already has. It starts nothing, scores nothing and adds nothing to
 * evidence. Every route is an existing page for that exact piece of work.
 */
export type IeltsNextStepKind = 'continue' | 'feedback' | 'start' | 'checks' | 'course' | 'waiting' | 'done';

export interface IeltsNextStep {
  kind: IeltsNextStepKind;
  /** Short line above the title, e.g. "Finish what you started". */
  eyebrow: string;
  title: string;
  detail: string;
  label: string;
  to: string;
  skill?: string | null;
  /**
   * The same step for a page that follows the learner's language (Home): catalogue sentences with their values.
   * `material` marks a title that is course or task material and stays English; `unit` is the course unit, if any.
   */
  i18n: { eyebrow: NextStepText; title?: NextStepText; detail: NextStepText; label: NextStepText; material?: boolean; unit?: number };
}
export type NextStepText = [key: string, params?: Record<string, string | number>];

export interface NextStepMock { assignment_id: string; title: string }
export interface NextStepReview { id: string; skill: string; title: string }
export interface NextStepCheck { skill: 'listening' | 'reading' | 'writing'; route: string }

export interface IeltsNextStepInput {
  goingMocks: NextStepMock[];
  goingTasks: LearningAllocation[];
  goingSets: IeltsPracticeStudentAssignment[];
  targetedFeedback: LearningAllocation[];
  practiceFeedback: NextStepReview[];
  newMocks: NextStepMock[];
  newSets: IeltsPracticeStudentAssignment[];
  newTasks: LearningAllocation[];
  /** The first starting check the student can open alone right now, if any. */
  openCheck: NextStepCheck | null;
  /** Teacher tasks that unlock when the starting checks are done. */
  lockedByChecks: number;
  course: IeltsCourseState | null;
  /** Submitted work the teacher has not reviewed yet. */
  waitingReview: number;
}

const time = (iso: string | null | undefined) => (iso && Number.isFinite(Date.parse(iso)) ? Date.parse(iso) : Number.POSITIVE_INFINITY);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const soonest = <T extends { due_at?: string | null }>(rows: T[]): T | undefined =>
  rows.length ? [...rows].sort((a, b) => time(a.due_at) - time(b.due_at))[0] : undefined;
const taskRoute = (t: LearningAllocation) => '/ielts/practice/targeted/' + t.id;
const setRoute = (a: IeltsPracticeStudentAssignment) => `/ielts/practice/assigned?assignment=${encodeURIComponent(a.id)}`;
const mockRoute = (m: NextStepMock) => `/ielts/speaking-mock/${m.assignment_id}`;
const taskTitle = (t: LearningAllocation) => String(ieltsMaterialTitle(t.display_code, t.title));

export function pickIeltsNextStep(input: IeltsNextStepInput): IeltsNextStep {
  // 1. Continue an active task. A started Speaking mock first: its recordings are the easiest work to lose.
  const goingMock = input.goingMocks[0];
  if (goingMock) return { kind: 'continue', eyebrow: 'Finish what you started', title: goingMock.title, detail: 'Your Speaking practice mock is saved where you stopped.', label: 'Continue the mock', to: mockRoute(goingMock), skill: 'speaking', i18n: { eyebrow: ['Finish what you started'], detail: ['Your Speaking practice mock is saved where you stopped.'], label: ['Continue the mock'], material: true } };
  const goingTask = soonest(input.goingTasks);
  if (goingTask) return { kind: 'continue', eyebrow: 'Finish what you started', title: taskTitle(goingTask), detail: `${cap(goingTask.skill)} task · your answers so far are saved.`, label: 'Continue task', to: taskRoute(goingTask), skill: goingTask.skill, i18n: { eyebrow: ['Finish what you started'], detail: ['{skill} task · your answers so far are saved.', { skill: cap(goingTask.skill) }], label: ['Continue task'], material: true } };
  const goingSet = soonest(input.goingSets);
  if (goingSet) return { kind: 'continue', eyebrow: 'Finish what you started', title: goingSet.title, detail: 'Assignment from your teacher · your work so far is saved.', label: 'Continue', to: setRoute(goingSet), i18n: { eyebrow: ['Finish what you started'], detail: ['Assignment from your teacher · your work so far is saved.'], label: ['Continue'], material: true } };

  // 2. Newly shared feedback.
  const fbTask = input.targetedFeedback[0];
  if (fbTask) return { kind: 'feedback', eyebrow: 'Your teacher replied', title: taskTitle(fbTask), detail: 'Read the feedback before you start something new.', label: 'Read feedback', to: taskRoute(fbTask), skill: fbTask.skill, i18n: { eyebrow: ['Your teacher replied'], detail: ['Read the feedback before you start something new.'], label: ['Read feedback'], material: true } };
  const fbPractice = input.practiceFeedback[0];
  if (fbPractice) return { kind: 'feedback', eyebrow: 'Your teacher replied', title: fbPractice.title, detail: 'Read the feedback before you start something new.', label: 'Read feedback', to: `/ielts/review-result/${fbPractice.skill}/${encodeURIComponent(fbPractice.id)}`, skill: fbPractice.skill, i18n: { eyebrow: ['Your teacher replied'], detail: ['Read the feedback before you start something new.'], label: ['Read feedback'], material: true } };

  // 3. The agreed practice step: work with a due date first (soonest), then the mock, a set, a task.
  const dated = soonest([...input.newSets, ...input.newTasks].filter((w) => Number.isFinite(time(w.due_at))) as Array<LearningAllocation | IeltsPracticeStudentAssignment>);
  const isTask = (w: LearningAllocation | IeltsPracticeStudentAssignment): w is LearningAllocation => 'skill' in w && 'reviewed' in w;
  const startTask = (t: LearningAllocation): IeltsNextStep => ({ kind: 'start', eyebrow: 'Start here', title: taskTitle(t), detail: `${cap(t.skill)} task chosen for you.`, label: 'Start task', to: taskRoute(t), skill: t.skill, i18n: { eyebrow: ['Start here'], detail: ['{skill} task chosen for you.', { skill: cap(t.skill) }], label: ['Start task'], material: true } });
  const startSet = (a: IeltsPracticeStudentAssignment): IeltsNextStep => ({ kind: 'start', eyebrow: 'Start here', title: a.title, detail: 'Assignment from your teacher.', label: 'Start', to: setRoute(a), i18n: { eyebrow: ['Start here'], detail: ['Assignment from your teacher.'], label: ['Start'], material: true } });
  if (dated) return isTask(dated) ? startTask(dated) : startSet(dated);
  const newMock = input.newMocks[0];
  if (newMock) return { kind: 'start', eyebrow: 'Start here', title: newMock.title, detail: 'Speaking practice mock · about 15 minutes · not an official IELTS test.', label: 'Start the mock', to: mockRoute(newMock), skill: 'speaking', i18n: { eyebrow: ['Start here'], detail: ['Speaking practice mock · about 15 minutes · not an official IELTS test.'], label: ['Start the mock'], material: true } };
  if (input.newSets[0]) return startSet(input.newSets[0]);
  if (input.newTasks[0]) return startTask(input.newTasks[0]);

  // 4. Gather missing evidence: a starting check the student can open alone.
  if (input.openCheck) {
    const s = cap(input.openCheck.skill);
    return {
      kind: 'checks', eyebrow: 'Start here', title: `Your ${s} starting check`,
      detail: input.lockedByChecks > 0
        ? `${input.lockedByChecks === 1 ? '1 task from your teacher opens' : `${input.lockedByChecks} tasks from your teacher open`} when your starting checks are done.`
        : 'A short check, so your practice fits you.',
      label: 'Open check', to: input.openCheck.route, skill: input.openCheck.skill,
      i18n: {
        eyebrow: ['Start here'], title: ['Your {skill} starting check', { skill: s }], label: ['Open check'],
        detail: input.lockedByChecks > 0
          ? ['Tasks from your teacher that open when your starting checks are done: {n}', { n: input.lockedByChecks }]
          : ['A short check, so your practice fits you.'],
      },
    };
  }

  // 5. The self-paced course.
  const course = input.course;
  const unit = course?.units.find((u) => u.id === course.current_unit_id) ?? null;
  if (course && unit && unit.unlocked) {
    const started = course.units_completed > 0 || unit.lesson_viewed;
    return { kind: 'course', eyebrow: started ? 'Keep going' : 'Start here', title: `Unit ${unit.position} · ${unit.title}`, detail: `Course · ${course.units_completed} of ${course.units_total} units done.`, label: started ? 'Continue the course' : 'Start the course', to: ieltsCourseUnitRoute(unit.id), i18n: { eyebrow: [started ? 'Keep going' : 'Start here'], detail: ['Units done: {done} of {total}', { done: course.units_completed, total: course.units_total }], label: [started ? 'Continue the course' : 'Start the course'], material: true, unit: unit.position } };
  }

  // 6. Await review, or nothing left.
  if (input.waitingReview > 0) return { kind: 'waiting', eyebrow: 'Nothing to do right now', title: `Your teacher is checking ${input.waitingReview === 1 ? '1 piece of work' : `${input.waitingReview} pieces of work`}`, detail: 'Feedback appears here when it is ready.', label: 'See my work', to: '/ielts/journey', i18n: { eyebrow: ['Nothing to do right now'], title: ['Work your teacher is checking: {n}', { n: input.waitingReview }], detail: ['Feedback appears here when it is ready.'], label: ['See my work'] } };
  return { kind: 'done', eyebrow: 'Nothing to do right now', title: 'You are up to date', detail: 'New work from your teachers appears here.', label: 'See my work', to: '/ielts/journey', i18n: { eyebrow: ['Nothing to do right now'], title: ['You are up to date'], detail: ['New work from your teachers appears here.'], label: ['See my work'] } };
}

/** The lists the chooser reads, built the same way on every page so Home and Journey always agree. */
export function ieltsNextStepWork(input: {
  tasks: LearningAllocation[];
  sets: IeltsPracticeStudentAssignment[];
  mocks: Array<NextStepMock & { state: string }>;
  practiceReviews: NextStepReview[];
  seen: Set<string>;
}) {
  const open = (a: IeltsPracticeStudentAssignment) => a.status !== 'closed' && a.student_status !== 'completed';
  return {
    goingMocks: input.mocks.filter((m) => m.state === 'in_progress'),
    goingTasks: input.tasks.filter((t) => t.status === 'in_progress'),
    goingSets: input.sets.filter((a) => open(a) && a.student_status === 'in_progress'),
    targetedFeedback: input.tasks.filter((t) => t.reviewed && t.status !== 'closed' && !input.seen.has(t.id)),
    practiceFeedback: input.practiceReviews.filter((r) => !input.seen.has(`practice:${r.id}`)),
    newMocks: input.mocks.filter((m) => m.state === 'ready'),
    newSets: input.sets.filter((a) => open(a) && a.student_status !== 'in_progress'),
    newTasks: input.tasks.filter((t) => t.status === 'assigned'),
    waitingReview: input.tasks.filter((t) => t.status === 'submitted' && !t.reviewed).length,
  };
}
