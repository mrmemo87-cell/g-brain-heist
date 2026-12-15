import { ieltsCourseUnitRoute } from '../../../services/ieltsCourseService';

/**
 * Where "Back" leads from a practice task: the place the student opened it from. A course unit returns to that unit,
 * a teacher's assignment returns to that assignment (opened), anything else to IELTS Home. `label` is null for Home,
 * where each page keeps its own wording.
 */
export function ieltsPracticeExit(courseUnitId: number | null, assignmentId: string | null | undefined): { route: string; label: string | null } {
  if (courseUnitId) return { route: ieltsCourseUnitRoute(courseUnitId), label: 'Back to unit' };
  if (assignmentId) return { route: `/ielts/practice/assigned?assignment=${encodeURIComponent(assignmentId)}`, label: 'Back to assignment' };
  return { route: '/ielts', label: null };
}
