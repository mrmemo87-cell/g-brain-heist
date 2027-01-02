import {IeltsPracticeChart} from '../../components/ielts/IeltsPracticeChart';
import { useIeltsLocale, useLocaleAttributes, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import type {CleanupChart} from '../../../services/ieltsLegacyCleanupService';
import {reviewedPracticeDelivery} from '../../../services/ieltsReviewedPracticeService';
import IeltsMaterialProvenance from "../../components/ielts/IeltsMaterialProvenance";
import { ieltsMaterialTitle } from "../../../services/ieltsMaterialCode";
import '../../styles/ielts-design-system.css';
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '../../../services/supabaseClient';
import { ensureIeltsProfile, getUserTier, isIeltsPrime } from '../../../services/ieltsService';
import { rpcIeltsPracticeAssignmentProgress, rpcIeltsPracticeMarkItemCompleted, rpcIeltsPracticeMarkItemSubmitted, type IeltsPracticeAssignmentProgress } from '../../../services/ieltsPracticeAssignmentService';
import { AssignmentCompletionStatus, readIeltsPracticeAssignmentContext } from './assignmentPracticeUi';
import { ieltsPracticeExit } from './ieltsPracticeExit';
import { ieltsCourseUnitRoute, readIeltsCourseUnitFromSearch } from '../../../services/ieltsCourseService';
import { notifyTeachersOfExamGuard } from '../../../services/notificationService';
import { stopBackgroundMusic, resumeBackgroundMusic } from '../../../services/audioService';
import { ExamGuard } from '../../utils/examGuard';
import { logIeltsViolation } from '../../../services/ieltsViolationService';
import { buildWritingAttemptPayload } from '../../lib/ieltsPracticeScoring';
import IeltsPracticeAiFeedback from '../../components/ielts/IeltsPracticeAiFeedback';
import { useIeltsAudience } from '../../lib/ieltsAudience';
import { IELTS_DRAFT_RESTORED_NOTE, useIeltsDraft } from '../../lib/ieltsDraft';
import IeltsWritingTask, { IeltsWritingSkeleton } from '../../components/ielts/writing/IeltsWritingTask';
import IeltsWritingDone from '../../components/ielts/writing/IeltsWritingDone';

interface WritingTask {
  originality_label?: string | null;
  display_code?: string | null;
  id: number;
  slug: string;
  task_type: string;
  title: string;
  prompt: string;
  chart?: CleanupChart|null;
  minimum_words?:number;
  bands_target: string;
  sample_answer: string | null;
  practice_revision?: string;
  practice_scope?: string;
  required_tier?: string | null;
}

const MAX_EXAM_GUARD_VIOLATIONS = 3;
const MIN_MEANINGFUL_WORDS = 50;

const emptyText = (value: string) => !value.trim();

const WritingPractice: React.FC = () => {
  const { t, known } = useIeltsLocale();
  const pageAttributes = useLocaleAttributes();
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const ieltsAudience = useIeltsAudience();
  // Opened from the self-paced course? Then every exit returns to that unit.
  const courseUnitId = readIeltsCourseUnitFromSearch();
  const assignmentContext = readIeltsPracticeAssignmentContext();
  const { assignmentId, assignmentItemId } = assignmentContext;
  // Every exit returns to where the task was opened from: the course unit, the teacher's assignment, or Home.
  const { route: exitRoute, label: exitLabel } = ieltsPracticeExit(courseUnitId, assignmentId);
  
  const [answer, setAnswer] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [startTime] = useState(Date.now());
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [userTier, setUserTier] = useState('free');
  const isPrimeUser = isIeltsPrime({ tier: userTier });
  
  // Success screen state
  const [isAssignmentCompletedBySubmission, setIsAssignmentCompletedBySubmission] = useState(false);
  const [hasFinalizedReview, setHasFinalizedReview] = useState(false);
  const [teacherBand, setTeacherBand] = useState<number | null>(null);
  const promptContainerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const autoSubmitTriggeredRef = useRef(false);
  const studentInfoRef = useRef<{
    id: string;
    name: string;
    className: string | null;
    schoolId: string | null;
  } | null>(null);

  const loadStudentInfo = async () => {
    if (studentInfoRef.current) {
      return studentInfoRef.current;
    }
    const { data: authData } = await supabase.auth.getSession();
    const user = authData.session?.user;
    if (!user) {
      return null;
    }
    const { data: profile } = await supabase
      .from('users')
      .select('id, username, batch, school_id')
      .eq('id', user.id)
      .single();
    if (!profile) {
      return null;
    }
    const info = {
      id: profile.id,
      name: profile.username ?? 'Student',
      className: profile.batch ?? null,
      schoolId: profile.school_id ?? null,
    };
    studentInfoRef.current = info;
    return info;
  };

  // Stop background music when entering IELTS Writing practice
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

  // Timer - stop when submitted
  useEffect(() => {
    if (hasSubmitted) return; // Don't run timer after submission
    
    const timer = setInterval(() => {
      setTimeElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(timer);
  }, [startTime, hasSubmitted]);

  // Word count
  useEffect(() => {
    const words = answer.trim().split(/\s+/).filter(w => w.length > 0);
    setWordCount(words.length);
  }, [answer]);

  // Fetch writing task
  const { data: task, isLoading } = useQuery({
    queryKey: ['writing-task', taskId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ielts_writing_tasks')
        .select('*')
        .eq('id', taskId)
        .single();
      
      if (error) throw error;
      return {...data,...await reviewedPracticeDelivery('ielts_writing_task',taskId!)} as WritingTask;
    },
    enabled: !!taskId,
  });

  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);
  const [assignmentProgress, setAssignmentProgress] = useState<IeltsPracticeAssignmentProgress | null>(null);
  const [submittedText, setSubmittedText] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(Boolean(assignmentItemId));

  // Reopening an assigned task that was already submitted shows the saved response and its feedback
  // instead of a blank editor (pilot finding 2026-10-19). A new attempt is never created by reopening.
  useEffect(() => {
    let alive = true;
    if (!assignmentItemId) { setRestoring(false); return () => { alive = false; }; }
    (async () => {
      try {
        const { data: item } = await supabase
          .from('ielts_practice_assignment_item_students')
          .select('status, practice_attempt_type, practice_attempt_id')
          .eq('assignment_item_id', assignmentItemId)
          .maybeSingle();
        if (!alive || !item?.practice_attempt_id || item.practice_attempt_type !== 'writing' || !['submitted', 'completed'].includes(String(item.status))) return;
        const { data: attempt } = await supabase
          .from('ielts_writing_attempts')
          .select('id, answer_text, word_count, review_status, band_overall')
          .eq('id', item.practice_attempt_id)
          .maybeSingle();
        if (!alive || !attempt) return;
        ExamGuard.stop();
        setLastAttemptId(attempt.id);
        setSubmittedText(attempt.answer_text ?? '');
        setWordCount(attempt.word_count ?? 0);
        setIsAssignmentCompletedBySubmission(item.status === 'completed');
        setHasFinalizedReview(attempt.review_status === 'finalized');
        setTeacherBand(attempt.review_status === 'finalized' && attempt.band_overall != null ? Number(attempt.band_overall) : null);
        setHasSubmitted(true);
        // Without this the progress card reads "0 of N completed" on a reopened, finished assignment.
        if (assignmentId) {
          try {
            const progress = await rpcIeltsPracticeAssignmentProgress(assignmentId);
            if (alive) setAssignmentProgress(progress);
          } catch {
            // The card falls back to its own summary; the saved attempt is unaffected.
          }
        }
      } catch {
        // Fall back to the editor; nothing is lost because the saved attempt is untouched.
      } finally {
        if (alive) setRestoring(false);
      }
    })();
    return () => { alive = false; };
  }, [assignmentId, assignmentItemId]);
  const [assignmentCompletionError, setAssignmentCompletionError] = useState<string | null>(null);

  // Submit mutation
  const submitMutation = useMutation({
    mutationFn: async (data: { taskId: number; answer: string; wordCount: number; timeSpent: number }) => {
      // Ensure user exists in ielts_users
      await ensureIeltsProfile();

      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user) throw new Error('Not authenticated');

      const attemptPayload = buildWritingAttemptPayload({
        user_id: session.session.user.id,
        task_id: data.taskId,
        answer_text: data.answer,
        word_count: data.wordCount,
        submitted_at: new Date().toISOString(),
      });

      const { data: result, error } = await supabase
        .from('ielts_writing_attempts')
        .insert(attemptPayload)
        .select()
        .single();

      if (error) throw error;

      let progress: IeltsPracticeAssignmentProgress | null = null;
      let itemCompletionError: string | null = null;

      const canComplete = data.wordCount >= MIN_MEANINGFUL_WORDS;
      if (assignmentId && assignmentItemId) {
        try {
          progress = await rpcIeltsPracticeMarkItemSubmitted({
            assignmentId,
            assignmentItemId,
            practiceAttemptType: 'writing',
            practiceAttemptId: result?.id ?? null,
          });
          if (canComplete) {
            progress = await rpcIeltsPracticeMarkItemCompleted({
              assignmentId,
              assignmentItemId,
              practiceAttemptType: 'writing',
              practiceAttemptId: result?.id ?? null,
            });
          }
        } catch (completionError) {
          itemCompletionError = completionError instanceof Error ? completionError.message : 'Unable to mark assignment item completed.';
        }
      }

      return { attempt: result, progress, itemCompletionError, canComplete };
    },
    onSuccess: (data) => {
      draft.clear();
      setLastAttemptId(data.attempt?.id);
      setAssignmentProgress(data.progress);
      setAssignmentCompletionError(data.itemCompletionError);
      setIsAssignmentCompletedBySubmission(Boolean(data.canComplete));
      setHasFinalizedReview(data.attempt?.review_status === 'finalized');
      if (!data.canComplete && !data.itemCompletionError) {
        setAssignmentCompletionError(t('Submitted, but not enough writing to complete assignment (minimum {n} words).', { n: MIN_MEANINGFUL_WORDS }));
      }
      setHasSubmitted(true);
    },
  });

  // ExamGuard's auto-submit callback is created once per task, so it must read the latest text from a ref.
  // Before 2026-11-21 it read the text from the first render (empty), and auto-submitted essays were saved blank
  // with 0 words. An empty answer is never submitted, not even by auto-submit; the database also refuses it.
  const draft = useIeltsDraft(taskId ? `writing:${taskId}` : null, answer, setAnswer, { active: !hasSubmitted && !restoring, isEmpty: emptyText });
  const latestRef = useRef({ answer, wordCount, timeElapsed });
  latestRef.current = { answer, wordCount, timeElapsed };
  const handleSubmit = (_forceSubmit = false) => {
    const latest = latestRef.current;
    if (!taskId || !latest.answer.trim()) return;

    ExamGuard.stop();
    submitMutation.mutate({
      taskId: Number(taskId),
      answer: latest.answer.trim(),
      wordCount: latest.wordCount,
      timeSpent: latest.timeElapsed,
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // "task1", "Task 1 Academic" and "Task 1 General" are all Task 1: 150 words unless the reviewed task sets its own minimum.
  const getMinWords = () => task?.minimum_words ?? (/task\s*1/i.test(task?.task_type ?? '') ? 150 : 250);

  useEffect(() => {
    if (!task || !promptContainerRef.current || !editorRef.current) {
      return undefined;
    }

    autoSubmitTriggeredRef.current = false;
    ExamGuard.stop();
    const handleAutoSubmit = async () => {
      if (autoSubmitTriggeredRef.current) {
        return;
      }
      autoSubmitTriggeredRef.current = true;
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (userId) {
        await logIeltsViolation({
          userId,
          module: 'writing',
          moduleType: 'practice',
          attemptId: lastAttemptId ?? null,
          reason: 'auto_submit',
          code: 'examguard_auto_submit',
          metadata: { taskId: task?.id ?? null },
        });
      }
      handleSubmit(true);
    };
    ExamGuard.start({
      promptContainer: promptContainerRef.current,
      editor: editorRef.current,
      onSubmit: handleAutoSubmit,
      onViolation: (event) => {
        console.warn('ExamGuard violation (WritingPractice):', event);
        void (async () => {
          const { data: sessionData } = await supabase.auth.getSession();
          const userId = sessionData.session?.user?.id;
          if (!userId) return;
          await logIeltsViolation({
            userId,
            module: 'writing',
            moduleType: 'practice',
            attemptId: lastAttemptId ?? null,
            reason: 'rule_violation',
            code: event.type,
            metadata: {
              violationsCount: event.violationsCount,
              wordCount: event.wordCount,
              charCount: event.charCount,
              metadata: event.metadata ?? null,
              taskId: task?.id ?? null,
            },
          });
        })();
        if (event.violationsCount >= MAX_EXAM_GUARD_VIOLATIONS) {
          void (async () => {
            try {
              const info = await loadStudentInfo();
              if (!info) {
                return;
              }
              await notifyTeachersOfExamGuard({
                studentId: info.id,
                studentName: info.name,
                studentClass: info.className,
                schoolId: info.schoolId,
                testName: `IELTS Writing Practice ${task?.title ?? ''}`.trim(),
                violationCount: event.violationsCount,
                type: 'new_submission',
                extraData: {
                  taskId: task?.id,
                },
              });
            } catch (error) {
              console.warn('ExamGuard: unable to notify teachers (IELTS writing practice).', error);
            }
          })();
          handleAutoSubmit();
        }
      },
      testId: `ielts-writing-${task.id}`,
      maxViolations: MAX_EXAM_GUARD_VIOLATIONS,
      blurGraceMs: 300,
      suspiciousJump: {
        minDeltaChars: 80,
        maxDeltaMs: 1200,
      },
      actions: {
        warn: true,
        showBanner: true,
        disableEditor: true,
        autosubmit: true,
        blockSelectAll: true,
      },
    });

    return () => {
      ExamGuard.stop();
    };
  }, [task?.id]);

  if (isLoading || restoring) {
    return <IeltsWritingSkeleton />;
  }

  if (!task) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This writing task is not available')}</h1>
        <p>{t('It may have been moved, or your connection dropped while it loaded.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  if ((task?.required_tier ?? 'prime_prep_user') !== 'free' && !isPrimeUser) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This writing task is part of IELTS Prime')}</h1>
        <p>{t('Prime opens all 20 units, every vocabulary lesson, instant feedback on your Writing and Speaking, and a full mock test.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
        <button type="button" className="rd-btn rd-btn--ghost" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  const isTask1 = /task\s*1/i.test(task.task_type);
  const isLetter = isTask1 && /general/i.test(task.task_type);
  const title = <>{ieltsMaterialTitle(task.display_code, task.title || 'Writing Practice')}<IeltsMaterialProvenance label={task.originality_label}/></>;
  const taskMinimum = task.minimum_words ?? (/task\s*1/i.test(task.task_type) ? 150 : 250);

  if (hasSubmitted) {
    return (
      <IeltsWritingDone
        title={title}
        headline={isAssignmentCompletedBySubmission ? t('Writing practice submitted') : t('Writing submitted')}
        lines={isAssignmentCompletedBySubmission
          ? [t('Your response was saved and this assignment item is complete.')]
          : [t('Your response was saved, but it is too short to complete this assignment.'), t('Minimum for assignment completion: {n} words.', { n: MIN_MEANINGFUL_WORDS })]}
        nextLabel={exitLabel ? t('Continue: {label}', { label: known(exitLabel) }) : t('Back to IELTS Home')}
        onNext={() => navigate(exitRoute)}
        stats={[
          { label: t('Word Count'), value: String(wordCount), hint: t('Assignment completion minimum: {n}', { n: MIN_MEANINGFUL_WORDS }) },
          ...(timeElapsed >= 60 ? [{ label: t('Time spent'), value: formatTime(timeElapsed), hint: t('Recommended: 20-40 min') }] : []),
          { label: t('Task word minimum'), value: String(taskMinimum), hint: t('Recommended target words') },
        ]}
        response={(submittedText ?? answer) || null}
        wordCount={wordCount}
        sample={task.sample_answer ? { open: showSample, onToggle: () => setShowSample(!showSample), text: task.sample_answer } : null}
        footer={!isPrimeUser && (
          <aside className="rdr-prime">
            <p>{t('With Prime you get instant feedback on this answer against the four IELTS Writing criteria.')}</p>
            <button type="button" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
          </aside>
        )}
      >
        {lastAttemptId && hasFinalizedReview ? (
          <div className="wrp-teacher">
            <span>{t("Your teacher's feedback is ready.")}</span>
            <button type="button" onClick={() => navigate(`/ielts/review-result/writing/${encodeURIComponent(lastAttemptId)}`)}>{t('View teacher review result')}</button>
          </div>
        ) : lastAttemptId && ieltsAudience === 'school' ? (
          <div className="wrp-teacher"><span>{t('Teacher feedback will appear here after finalization.')}</span></div>
        ) : null}
        {lastAttemptId && <IeltsPracticeAiFeedback attemptId={lastAttemptId} mode="student" autoStart={wordCount >= 50} teacherBand={teacherBand} />}
        <AssignmentCompletionStatus
          context={assignmentContext}
          progress={assignmentProgress}
          completionError={assignmentCompletionError}
          onNavigate={navigate}
        />
      </IeltsWritingDone>
    );
  }

  return (
    <IeltsWritingTask
      kicker={`IELTS Writing · ${isTask1 ? 'Task 1' : 'Task 2'}`}
      title={title}
      scope={task.practice_scope}
      prompt={task.prompt}
      chart={task.chart ? <IeltsPracticeChart chart={task.chart}/> : null}
      promptRef={promptContainerRef}
      editorRef={editorRef}
      tips={isLetter
        ? [t('Cover every bullet point in the task'), t('Match your tone to the reader'), t('Open and close the letter properly'), t('Say why you are writing in the first lines')]
        : isTask1
          ? [t('Summarize the main trends/features'), t('Make comparisons where relevant'), t('Include specific data/figures'), t("Don't give your opinion")]
          : [t('Plan your essay structure first'), t('Include an introduction and conclusion'), t('Support your points with examples'), t('Use a range of vocabulary')]}
      answer={answer}
      onAnswer={setAnswer}
      wordCount={wordCount}
      minWords={getMinWords()}
      handInFloor={50}
      elapsed={formatTime(timeElapsed)}
      onSubmit={() => handleSubmit()}
      submitting={submitMutation.isPending}
      exitLabel={exitLabel ? known(exitLabel) : t('Back to IELTS Home')}
      onExit={() => navigate(exitRoute)}
      kind={isLetter ? 'letter' : isTask1 ? 'report' : 'essay'}
      notice={draft.restored && (
        <span className="rd-notice" role="status">
          <span>{known(IELTS_DRAFT_RESTORED_NOTE)}</span>
          <button type="button" onClick={draft.dismissRestored}>{t('OK')}</button>
        </span>
      )}
    />
  );
};

export default withIeltsLocale(WritingPractice);
