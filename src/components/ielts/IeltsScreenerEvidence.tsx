import React from 'react';
import { responseCoverage, coverageLabel, studentCoverageLabel, coverageNextStep } from '../../../services/ieltsResponseCoverage';
import type { IeltsDiagnosticResult } from '../../../services/ieltsDiagnosticEvidenceService';
import { IeltsNotice } from './IeltsUi';
import type { IeltsT } from '../../i18n/ielts/translate';

/**
 * The saved result of a short Reading or Listening check. One body for the saved-result page and for the exam room
 * straight after submitting, so a learner never meets two different results for the same work.
 */
export function IeltsScreenerEvidence({ result, back, staff, t, known }: {
  result: IeltsDiagnosticResult;
  back: { href: string; label: string };
  staff: boolean;
  t: IeltsT;
  known: (text: string) => string;
}) {
  const coverage = responseCoverage(result.confidence.items_answered, result.confidence.items_possible);
  const warnings = [...new Set(result.warnings)];
  return <>
    <section className="ix-panel isr-evidence" aria-labelledby="isr-score-heading">
      <div className="isr-evidence-header"><h2 id="isr-score-heading">{coverage === 'complete' ? t('Starting evidence') : staff ? coverageLabel(coverage) : known(studentCoverageLabel(coverage))}</h2><span className="ix-status">{t('Short check · More evidence needed')}</span></div>
      <dl className="isr-metrics">
        <div className="isr-score"><dt>{t('Screener score')}</dt><dd><bdi dir="ltr">{result.raw_score} <span>/ {result.marks_possible}</span></bdi><small>{t('Marks recorded in this short check')}</small></dd></div>
        <div><dt>{t('Items answered')}</dt><dd><bdi dir="ltr">{result.confidence.items_answered} <span>/ {result.confidence.items_possible}</span></bdi><small>{t('Response coverage')}</small></dd></div>
        <div><dt>{t('Skill areas attempted')}</dt><dd><bdi dir="ltr">{result.confidence.constructs_with_responses} <span>/ {result.confidence.constructs_sampled}</span></bdi><small>{t('An area counts when you answer at least one question. This does not show mastery.')}</small></dd></div>
      </dl>
      {result.integrity_state === 'review_required' && <IeltsNotice>{t('Assessment conditions need teacher review before this result is interpreted.')}</IeltsNotice>}
    </section>
    <section className="ix-panel isr-next" aria-labelledby="isr-next-heading">
      <p className="ix-eyebrow">{t('The next step')}</p><h2 id="isr-next-heading">{t(staff ? 'Guide the next learning conversation' : 'Make the next check count')}</h2>
      <p>{known(coverageNextStep(coverage, result.next_step))}</p>
      <a className="ix-button ix-button--primary" href={back.href}>{known(back.label)} <span aria-hidden="true" className="ielts-go">→</span></a>
    </section>
    <section className="ix-panel isr-notes" aria-labelledby="isr-notes-heading">
      <h2 id="isr-notes-heading">{t('How to read this result')}</h2>
      <p>{t('Confidence in this evidence is low because the check is short. This describes the amount of evidence, not the student’s ability.')}</p>
      <p>{t('This is starting evidence from a short check, not a full IELTS skill assessment or an official IELTS result. It does not establish a band or a persistent weakness.')}</p>
      {warnings.length > 0 && <ul>{warnings.map(w => <li key={w}>{known(w)}</li>)}</ul>}
    </section>
  </>;
}
