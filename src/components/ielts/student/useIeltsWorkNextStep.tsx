import { useMemo } from 'react';
import { useIeltsAudience } from '../../../lib/ieltsAudience';
import { useSpeakingMocks } from './IeltsSpeakingMockWork';
import { ieltsNextStepWork, pickIeltsNextStep, type IeltsNextStep } from './ieltsNextStep';
import { seenFeedback, useIeltsPracticeReviews, useIeltsStudentWork } from './useIeltsStudentWork';

/**
 * The same next step Home shows, for other student pages, but only when it is real work the student already has
 * (something started, new teacher feedback, or new work). null while reading, for learners without a school, and
 * when there is no such work, so the page keeps its own next step.
 */
export function useIeltsWorkNextStep(): IeltsNextStep | null {
  const schoolLearner = useIeltsAudience() === 'school';
  const work = useIeltsStudentWork(schoolLearner);
  const reviews = useIeltsPracticeReviews(schoolLearner);
  const mocks = useSpeakingMocks();
  return useMemo(() => {
    if (!schoolLearner || work.tasks === null || work.tasksError || reviews === null || mocks === undefined) return null;
    const step = pickIeltsNextStep({
      ...ieltsNextStepWork({ tasks: work.tasks, sets: work.sets ?? [], mocks, practiceReviews: reviews, seen: seenFeedback() }),
      openCheck: null, lockedByChecks: 0, course: null,
    });
    return step.kind === 'continue' || step.kind === 'feedback' || step.kind === 'start' ? step : null;
  }, [schoolLearner, work.tasks, work.tasksError, work.sets, reviews, mocks]);
}
