/** Response coverage is availability, never attainment or assessment validity. */
export type ResponseCoverage = 'empty' | 'partial' | 'complete' | 'unknown';
export function responseCoverage(answered: unknown, total: unknown): ResponseCoverage {
  if (typeof answered !== 'number' || typeof total !== 'number'
    || !Number.isInteger(answered) || !Number.isInteger(total)
    || total < 1 || answered < 0 || answered > total) return 'unknown';
  return answered === 0 ? 'empty' : answered < total ? 'partial' : 'complete';
}
export function coverageLabel(coverage: ResponseCoverage): string {
  return coverage === 'empty' ? 'No assessment evidence'
    : coverage === 'partial' ? 'Incomplete evidence'
    : coverage === 'complete' ? 'All questions answered' : 'Response coverage unavailable';
}
/** The same state in the student's own words. Teachers keep the evidence wording above. */
export function studentCoverageLabel(coverage: ResponseCoverage): string {
  return coverage === 'empty' ? 'No answers saved'
    : coverage === 'partial' ? 'Some questions unanswered' : coverageLabel(coverage);
}
export function coverageNextStep(coverage: ResponseCoverage, fallback: string): string {
  return coverage === 'empty'
    ? 'No answers were recorded. This does not show your reading or listening ability. Ask your teacher to arrange a supervised fresh check; you can complete the other available screeners meanwhile.'
    : coverage === 'partial'
      ? 'This check is done. Some questions were unanswered, so it shows less than a full check. Continue with your next step; repeating the same questions is practice, not an independent check.'
      : coverage === 'unknown'
        ? 'Your saved record needs a response-coverage check before it can be interpreted. Ask your teacher for help.' : fallback;
}
