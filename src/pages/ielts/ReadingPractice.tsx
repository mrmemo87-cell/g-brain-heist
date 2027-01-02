import IeltsMaterialProvenance from "../../components/ielts/IeltsMaterialProvenance";
import { useIeltsLocale, useLocaleAttributes, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { ieltsMaterialTitle } from "../../../services/ieltsMaterialCode";
import '../../styles/ielts-design-system.css';
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import IeltsPracticeSkillResults from '../../components/ielts/IeltsPracticeSkillResults';
import { fetchPracticeAttemptReview, PRACTICE_QUESTION_COLUMNS, type PracticeAttemptReview } from '../../../services/ieltsPracticeReview';
import {
  fetchActiveReadingSets,
  fetchReadingQuestions,
  getUserTier,
  isIeltsPrime,
  saveNotificationPreferences,
  submitReadingAttempt,
} from '../../../services/ieltsService';
import { stopBackgroundMusic, resumeBackgroundMusic } from '../../../services/audioService';
import { rpcIeltsPracticeMarkItemCompleted, rpcIeltsPracticeMarkItemSubmitted, type IeltsPracticeAssignmentProgress } from '../../../services/ieltsPracticeAssignmentService';
import { AssignmentCompletionStatus, readIeltsPracticeAssignmentContext } from './assignmentPracticeUi';
import { ieltsPracticeExit } from './ieltsPracticeExit';
import { ieltsCourseUnitRoute, readIeltsCourseUnitFromSearch } from '../../../services/ieltsCourseService';
import type { IELTSReadingQuestion } from '../../../types';
import { toRawScoreResult } from '../../lib/ieltsPracticeScoring';
import { IELTS_DRAFT_RESTORED_NOTE, useIeltsDraft } from '../../lib/ieltsDraft';
import { splitPassage } from '../../lib/ieltsReadingEvidence';
import IeltsReadingTask, { IeltsReadingSkeleton } from '../../components/ielts/reading/IeltsReadingTask';
import IeltsReadingResult, { type ReadingResultItem } from '../../components/ielts/reading/IeltsReadingResult';

interface Answer {
  questionId: number;
  answer: string;
}

const emptyAnswers = (value: Record<number, string>) => !Object.values(value).some((v) => String(v ?? '').trim());

const ReadingPractice: React.FC = () => {
  const { t, known } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  const { setId } = useParams<{ setId: string }>();
  const navigate = useNavigate();
  // Opened from the self-paced course? Then every exit returns to that unit.
  const courseUnitId = readIeltsCourseUnitFromSearch();
  const assignmentContext = readIeltsPracticeAssignmentContext();
  const { assignmentId, assignmentItemId } = assignmentContext;
  // Every exit returns to where the task was opened from: the course unit, the teacher's assignment, or Home.
  const { route: exitRoute, label: exitLabel } = ieltsPracticeExit(courseUnitId, assignmentId);
  
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [startTime] = useState(Date.now());
  const [showResults, setShowResults] = useState(false);
  // The sentence the learner marked as proof for each question. Kept on this page only; never sent or scored.
  const [proofs, setProofs] = useState<Record<number, number>>({});
  const draft = useIeltsDraft(setId ? `reading:${setId}` : null, answers, setAnswers, { active: !showResults, isEmpty: emptyAnswers });
  const [userTier, setUserTier] = useState('free');
  const isPrimeUser = isIeltsPrime({ tier: userTier });

  // Success screen state
  const [alternateEmail, setAlternateEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notifyByEmail, setNotifyByEmail] = useState(true);
  const [notifyBySms, setNotifyBySms] = useState(false);
  const [notifyInApp, setNotifyInApp] = useState(true);

  // Stop background music when entering IELTS Reading practice
  useEffect(() => {
    stopBackgroundMusic();
    return () => {
      resumeBackgroundMusic();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    getUserTier()
      .then((tier) => {
        if (isMounted) {
          setUserTier(tier);
        }
      })
      .catch(() => {
        if (isMounted) {
          setUserTier('free');
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const { data: readingSets, isLoading: loadingSets } = useQuery({
    queryKey: ['reading-sets'],
    queryFn: fetchActiveReadingSets,
  });

  const { data: questions, isLoading: loadingQuestions } = useQuery({
    queryKey: ['reading-questions', setId],
    queryFn: () => fetchReadingQuestions(Number(setId)),
    enabled: !!setId,
  });

  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);
  const [review, setReview] = useState<PracticeAttemptReview | null>(null);
  const keyFor = (questionId: number) => review?.items.find((item) => item.question_id === questionId) ?? null;
  const [assignmentProgress, setAssignmentProgress] = useState<IeltsPracticeAssignmentProgress | null>(null);
  const [assignmentCompletionError, setAssignmentCompletionError] = useState<string | null>(null);
  const [isMeaningfulSubmission, setIsMeaningfulSubmission] = useState(true);
  const [answeredCountAtSubmit, setAnsweredCountAtSubmit] = useState(0);
  const [showSubmitWithBlanksPrompt, setShowSubmitWithBlanksPrompt] = useState(false);

  const submitMutation = useMutation({
    mutationFn: async (data: { setId: number; answers: Record<number, string>; timeSpent: number }) => {
      const attemptScore = calculateResults();
      const attempt = await submitReadingAttempt(data.setId, data.answers, data.timeSpent, {
        rawScore: attemptScore.correct,
        totalQuestions: attemptScore.total,
        percent: attemptScore.percentage,
      });
      let progress: IeltsPracticeAssignmentProgress | null = null;
      let itemCompletionError: string | null = null;
      const totalQuestions = questions?.length ?? 0;
      const answeredCount = Object.values(data.answers).filter((answer) => String(answer ?? '').trim().length > 0).length;
      const canComplete = totalQuestions > 0 && answeredCount >= totalQuestions;

      if (assignmentId && assignmentItemId) {
        try {
          progress = await rpcIeltsPracticeMarkItemSubmitted({
            assignmentId,
            assignmentItemId,
            practiceAttemptType: 'reading',
            practiceAttemptId: attempt?.id ?? null,
          });
          if (canComplete) {
            progress = await rpcIeltsPracticeMarkItemCompleted({
              assignmentId,
              assignmentItemId,
              practiceAttemptType: 'reading',
              practiceAttemptId: attempt?.id ?? null,
            });
          }
        } catch (error) {
          itemCompletionError = error instanceof Error ? error.message : t('Unable to mark assignment item completed.');
        }
      }

      const review = attempt?.id ? await fetchPracticeAttemptReview('reading', attempt.id) : null;
      return { attempt, review, progress, itemCompletionError, answeredCount, totalQuestions };
    },
    onSuccess: (data) => {
      setReview(data.review);
      setLastAttemptId(data.attempt?.id);
      setAssignmentProgress(data.progress);
      setAssignmentCompletionError(data.itemCompletionError);
      setIsMeaningfulSubmission(data.answeredCount > 0);
      setAnsweredCountAtSubmit(data.answeredCount);
      draft.clear();
      setShowResults(true);
    },
  });

  // Save notification preferences when user updates them
  const savePreferencesMutation = useMutation({
    mutationFn: () => {
      if (!lastAttemptId) throw new Error('No attempt ID');
      return saveNotificationPreferences({
        attemptType: 'reading',
        attemptId: lastAttemptId,
        alternateEmail,
        phoneNumber,
        notifyByEmail,
        notifyBySms,
        showInApp: notifyInApp,
      });
    },
  });

  // Auto-save preferences when they change (after submission)
  useEffect(() => {
    if (lastAttemptId && showResults) {
      const timer = setTimeout(() => {
        savePreferencesMutation.mutate();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [alternateEmail, phoneNumber, notifyByEmail, notifyBySms, notifyInApp, lastAttemptId, showResults]);

  const currentSet = readingSets?.find((set: any) => set.id === Number(setId));
  const currentQuestion = questions?.[currentQuestionIndex];
  const paragraphs = useMemo(() => splitPassage(currentSet?.passage_text), [currentSet?.passage_text]);
  const canAccessRequiredTier = (requiredTier?: string | null) => !requiredTier || requiredTier === 'free' || isPrimeUser;

  const handleAnswer = (answer: string) => {
    if (!currentQuestion) return;
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: answer }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < (questions?.length || 0) - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const submitNow = () => {
    if (!setId) return;
    const timeSpent = Math.floor((Date.now() - startTime) / 1000);
    submitMutation.mutate({
      setId: Number(setId),
      answers,
      timeSpent,
    });
  };

  const handleSubmit = () => {
    const totalQuestions = questions?.length ?? 0;
    const answeredCount = Object.values(answers).filter((answer) => String(answer ?? '').trim().length > 0).length;
    if (Math.max(totalQuestions - answeredCount, 0) > 0) {
      setShowSubmitWithBlanksPrompt(true);
      return;
    }
    submitNow();
  };

  // Scored by the database from the real keys; the browser never has them before submitting.
  const calculateResults = () => {
    if (!review) return { correct: 0, total: questions?.length ?? 0, percentage: 0 };
    return toRawScoreResult(review.raw_score, review.total);
  };

  if (loadingSets || loadingQuestions) {
    return <IeltsReadingSkeleton />;
  }

  if (!currentSet || !questions || questions.length === 0) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This reading task is not available')}</h1>
        <p>{t('It may have been moved, or your connection dropped while it loaded.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  if (!canAccessRequiredTier(currentSet.required_tier)) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This reading set is part of IELTS Prime')}</h1>
        <p>{t('Prime opens all 20 units, every vocabulary lesson, instant feedback on your Writing and Speaking, and a full mock test.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
        <button type="button" className="rd-btn rd-btn--ghost" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  const typeLabel = (q: IELTSReadingQuestion) => (q.question_type === 'true_false_ng' ? 'True / False / Not given' : q.question_type === 'multiple_choice' ? t('Multiple choice') : q.question_type === 'fill_blank' ? t('Fill the gap') : t('Question'));
  const title = <>{ieltsMaterialTitle(currentSet.display_code, currentSet.title)}<IeltsMaterialProvenance label={currentSet.originality_label}/></>;

  if (showResults) {
    const results = calculateResults();
    const totalQuestions = questions?.length ?? 0;
    const isPartialAssignedSubmission = assignmentContext.isAssignedPractice && answeredCountAtSubmit > 0 && answeredCountAtSubmit < totalQuestions;
    const assignmentSubmissionNotice = assignmentContext.isAssignedPractice
      ? (answeredCountAtSubmit === 0
        ? t('Submitted with no answers recorded.')
        : (answeredCountAtSubmit < totalQuestions
          ? t('Answered {answered}/{total}. Complete all questions to finish this assignment item.', { answered: answeredCountAtSubmit, total: totalQuestions })
          : null))
      : null;
    const warning = !isMeaningfulSubmission
      ? t('Submitted with no answers recorded.')
      : isPartialAssignedSubmission ? t('Answered {answered} of {total}.', { answered: answeredCountAtSubmit, total: totalQuestions }) : null;
    // Answer Review (Practice-only fallback; assigned/exam controlled by settings)
    const items: ReadingResultItem[] | null = assignmentContext.isAssignedPractice ? null : questions.map((q: IELTSReadingQuestion) => {
      const reviewed = keyFor(q.id);
      const correctAnswer = reviewed?.correct_answer ?? null;
      return {
        id: q.id,
        body: q.body,
        typeLabel: typeLabel(q),
        yourAnswer: String(answers[q.id] ?? '').trim(),
        correctAnswer: Array.isArray(correctAnswer) ? correctAnswer.join(' / ') : String(correctAnswer ?? ''),
        isCorrect: reviewed?.is_correct ?? false,
        explanation: reviewed?.explanation ?? null,
      };
    });

    return (
      <IeltsReadingResult
        title={title}
        correct={results.correct}
        total={results.total}
        warning={warning}
        note={t('Practice result only — this score is not a verified IELTS readiness band.')}
        nextLabel={exitLabel ? t('Continue: {label}', { label: known(exitLabel) }) : t('Back to IELTS Home')}
        onNext={() => navigate(exitRoute)}
        items={items}
        paragraphs={paragraphs}
        proofs={proofs}
        footer={<>
          <IeltsPracticeSkillResults review={review} />
          {!isPrimeUser && (
            <aside className="rdr-prime">
              <p>{t('Prime opens all 20 units, every vocabulary lesson, instant feedback on your Writing and Speaking, and a full mock test.')}</p>
              <button type="button" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
            </aside>
          )}
        </>}
      >
        <AssignmentCompletionStatus
          context={assignmentContext}
          progress={assignmentProgress}
          completionError={assignmentCompletionError}
          submissionNotice={assignmentSubmissionNotice}
          onNavigate={navigate}
        />
      </IeltsReadingResult>
    );
  }

  // options is already parsed from JSONB, no need to JSON.parse
  const optionsOf = (q: IELTSReadingQuestion): string[] => (q?.options
    ? (Array.isArray(q.options) ? q.options : typeof q.options === 'string' ? JSON.parse(q.options) : [])
    : []).map((option: unknown) => String(option));
  const unanswered = (questions?.length ?? 0) - Object.values(answers).filter((answer) => String(answer ?? '').trim().length > 0).length;

  return (
    <IeltsReadingTask
      title={title}
      paragraphs={paragraphs}
      questions={questions.map((q: IELTSReadingQuestion) => ({ id: q.id, body: q.body, question_type: q.question_type, options: optionsOf(q) }))}
      index={currentQuestionIndex}
      answers={answers}
      proofs={proofs}
      onAnswer={handleAnswer}
      onProof={(questionId, sentence) => setProofs((prev) => {
        const next = { ...prev };
        if (sentence === null) delete next[questionId]; else next[questionId] = sentence;
        return next;
      })}
      onGo={(i) => { if (i >= 0 && i < questions.length) { setShowSubmitWithBlanksPrompt(false); setCurrentQuestionIndex(i); } }}
      onSubmit={handleSubmit}
      submitting={submitMutation.isPending}
      exitLabel={exitLabel ? known(exitLabel) : t('Back to IELTS Home')}
      onExit={() => navigate(exitRoute)}
      notice={draft.restored && (
        <span className="rd-notice" role="status">
          <span>{known(IELTS_DRAFT_RESTORED_NOTE)}</span>
          <button type="button" onClick={draft.dismissRestored}>{t('OK')}</button>
        </span>
      )}
      prompt={showSubmitWithBlanksPrompt && (
        <div className="rd-prompt" role="alert">
          <span>
            {t('Unanswered questions: {n}.', { n: unanswered })} {assignmentContext.isAssignedPractice ? t('You can submit now, but this assignment item will not be completed until all questions are answered.') : t('There is no penalty for a guess in IELTS.')}
          </span>
          <div>
            <button type="button" onClick={() => setShowSubmitWithBlanksPrompt(false)}>{t('Go back and answer')}</button>
            <button type="button" className="is-main" onClick={() => { setShowSubmitWithBlanksPrompt(false); submitNow(); }}>{t('Submit anyway')}</button>
          </div>
        </div>
      )}
    />
  );
};

export default withIeltsLocale(ReadingPractice);
