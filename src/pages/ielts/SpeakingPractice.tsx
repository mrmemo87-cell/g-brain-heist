import {reviewedPracticeDelivery} from '../../../services/ieltsReviewedPracticeService';
import { useIeltsLocale, useLocaleAttributes, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import IeltsMaterialProvenance from "../../components/ielts/IeltsMaterialProvenance";
import { ieltsMaterialTitle } from "../../../services/ieltsMaterialCode";
import '../../styles/ielts-design-system.css';
import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '../../../services/supabaseClient';
import { ensureIeltsProfile, getUserTier, isIeltsPrime } from '../../../services/ieltsService';
import { rpcIeltsPracticeMarkItemCompleted, rpcIeltsPracticeMarkItemSubmitted, type IeltsPracticeAssignmentProgress } from '../../../services/ieltsPracticeAssignmentService';
import { AssignmentCompletionStatus, readIeltsPracticeAssignmentContext } from './assignmentPracticeUi';
import { ieltsPracticeExit } from './ieltsPracticeExit';
import IeltsPracticeAiFeedback from '../../components/ielts/IeltsPracticeAiFeedback';
import { useIeltsAudience } from '../../lib/ieltsAudience';
import { downloadOwnRecording } from '../../../services/ieltsPracticeFeedback';
import { ieltsCourseUnitRoute, readIeltsCourseUnitFromSearch } from '../../../services/ieltsCourseService';
import { stopBackgroundMusic, resumeBackgroundMusic } from '../../../services/audioService';
import { buildSpeakingAttemptPayload } from '../../lib/ieltsPracticeScoring';
import { speakingPracticeLimits } from '../../lib/ieltsSpeakingPracticeLimits';
import IeltsSpeakingTask, { IeltsSpeakingSkeleton, type SpeakingPhase } from '../../components/ielts/speaking/IeltsSpeakingTask';
import IeltsWritingDone from '../../components/ielts/writing/IeltsWritingDone';

interface SpeakingTask {
  originality_label?: string | null;
  display_code?: string | null;
  id: number;
  slug: string;
  part: number;
  prompt: string;
  practice_revision?: string;
  practice_scope?: string;
  required_tier?: string | null;
  follow_ups: {
    questions?: string[];
    preparation_time?: number;
    speaking_time?: number;
    time_limit?: number;
    cue_card_points?: string[];
  };
}

const SpeakingPractice: React.FC = () => {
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
  const practiceMode = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('mode');
  const isExamStyleMode = practiceMode === 'exam' || practiceMode === 'controlled_exam';
  
  const [preparationTimeLeft, setPreparationTimeLeft] = useState<number>(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [canPreviewAudio, setCanPreviewAudio] = useState<boolean>(true);
  const [recordingDuration, setRecordingDuration] = useState<number>(0);
  const [userTier, setUserTier] = useState('free');
  const isPrimeUser = isIeltsPrime({ tier: userTier });

  

  const [assignmentProgress, setAssignmentProgress] = useState<IeltsPracticeAssignmentProgress | null>(null);
  const [assignmentCompletionError, setAssignmentCompletionError] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const preparationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recordedSecondsRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);

  // Stop background music when entering IELTS Speaking practice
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

  const { data: task, isLoading } = useQuery({
    queryKey: ['speaking-task', taskId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ielts_speaking_tasks')
        .select('*')
        .eq('id', taskId)
        .single();
      
      if (error) throw error;
      return {...data,...await reviewedPracticeDelivery('ielts_speaking_task',taskId!)} as SpeakingTask;
    },
    enabled: !!taskId,
  });

  // Guided-practice completion means an actual non-empty recording, not an IELTS score.
  // Part 1 is short answers to several questions (about 15-20 seconds each), so it needs 1 minute, not 2.
  // One rule per part for every task, reviewed or not (src/lib/ieltsSpeakingPracticeLimits.ts).
  const limits = speakingPracticeLimits(task?.part);
  const MIN_RECORDING_SECONDS = limits.minSeconds;
  const MAX_RECORDING_SECONDS = limits.maxSeconds;

  const submitMutation = useMutation({
    mutationFn: async (blob: Blob) => {
      setSubmitError(null);
      await ensureIeltsProfile();

      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user) throw new Error('Not authenticated');

      // Upload audio file
      const blobType = blob.type && blob.type.trim() ? blob.type : 'audio/webm';
      const extension = blobType.includes('ogg') ? 'ogg' : blobType.includes('mp4') ? 'm4a' : 'webm';
      const fileName = `speaking/${session.session.user.id}/${task?.id}_${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('ielts-recordings')
        .upload(fileName, blob, {
          contentType: blobType,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Save attempt record - use audio_url (the standard column name in the DB)
      const attemptPayload = buildSpeakingAttemptPayload({
        user_id: session.session.user.id,
        task_id: task?.id,
        audio_url: fileName,
        duration_seconds: recordingDuration > 0 ? recordingDuration : null,
        submitted_at: new Date().toISOString(),
      });

      const { data, error } = await supabase
        .from('ielts_speaking_attempts')
        .insert(attemptPayload)
        .select()
        .single();

      if (error) throw error;

      let progress: IeltsPracticeAssignmentProgress | null = null;
      let itemCompletionError: string | null = null;

      if (assignmentId && assignmentItemId) {
        try {
          progress = await rpcIeltsPracticeMarkItemSubmitted({
            assignmentId,
            assignmentItemId,
            practiceAttemptType: 'speaking',
            practiceAttemptId: data?.id ?? null,
          });
          if (recordingDuration >= MIN_RECORDING_SECONDS) {
            progress = await rpcIeltsPracticeMarkItemCompleted({
              assignmentId,
              assignmentItemId,
              practiceAttemptType: 'speaking',
              practiceAttemptId: data?.id ?? null,
            });
          }
        } catch (completionError) {
          itemCompletionError = completionError instanceof Error ? completionError.message : 'Unable to mark assignment item completed.';
        }
      }

      return { attempt: data, progress, itemCompletionError, canComplete: recordingDuration >= MIN_RECORDING_SECONDS };
    },
    onSuccess: (data) => {
      setSubmitError(null);
      setLastAttemptId(data.attempt?.id);
      setLastAudioPath(data.attempt?.audio_url ?? null);
      setAssignmentProgress(data.progress);
      setAssignmentCompletionError(data.itemCompletionError);
      setHasFinalizedReview(data.attempt?.review_status === 'finalized');
      if (!data.canComplete && !data.itemCompletionError) {
        setAssignmentCompletionError(t('Submitted, but recording is too short to complete assignment (minimum {n} seconds).', { n: MIN_RECORDING_SECONDS }));
      }
      setHasSubmitted(true);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : t('Unknown submission error');
      setSubmitError(t('We could not submit your recording for review. Please try again. Your recording is still available on this page. ({message})', { message }));
    },
  });

  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);
  const [lastAudioPath, setLastAudioPath] = useState<string | null>(null);
  const [hasFinalizedReview, setHasFinalizedReview] = useState(false);
  const isSubmissionEligible = Boolean(audioBlob) && recordingDuration >= MIN_RECORDING_SECONDS;


  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (preparationTimerRef.current) clearInterval(preparationTimerRef.current);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [audioUrl]);

  // Get times from task - with MINIMUM enforced values for realistic IELTS
  // Part 1: 4-5 min total, Part 2: 1 min prep + 2 min speak, Part 3: 4-5 min
  const getDefaultTimes = (part: number) => {
    switch(part) {
      case 1: return { prep: 0, speak: 120 }; // Part 1: No prep, short answers (1 min minimum recording)
      case 2: return { prep: 60, speak: 120 }; // Part 2: 1 min prep, 2 min speak
      case 3: return { prep: 0, speak: 120 }; // Part 3: No prep, 2 min speak
      default: return { prep: 60, speak: 120 };
    }
  };
  
  const defaults = getDefaultTimes(task?.part || 1);
  
  // Use database values only if they're reasonable (> 10 seconds), otherwise use defaults
  const dbPrepTime = task?.follow_ups?.preparation_time;
  const prepTimeBase = (dbPrepTime && dbPrepTime >= 10) ? dbPrepTime : defaults.prep;
  const shouldUsePrepTimer = !assignmentContext.isAssignedPractice || isExamStyleMode;
  const prepTime = shouldUsePrepTimer ? prepTimeBase : 0;

  // Start the entire flow (prep -> recording)
  const startPractice = async () => {
    setMicError(null);
    setHasStarted(true);
    
    // Request microphone permission early
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
    } catch (error) {
      console.error('Error accessing microphone:', error);
      setMicError(t('Unable to access microphone. Please check your permissions and try again.'));
      setHasStarted(false);
      return;
    }
    
    if (prepTime > 0) {
      // Start preparation countdown
      setIsPreparing(true);
      setPreparationTimeLeft(prepTime);

      // Counted in a ref, so the recording is started exactly once when preparation ends.
      let left = prepTime;
      preparationTimerRef.current = setInterval(() => {
        left -= 1;
        setPreparationTimeLeft(Math.max(0, left));
        if (left <= 0) {
          if (preparationTimerRef.current) clearInterval(preparationTimerRef.current);
          preparationTimerRef.current = null;
          setIsPreparing(false);
          // Auto-start recording when prep ends
          startRecordingInternal();
        }
      }, 1000);
    } else {
      startRecordingInternal();
    }
  };

  // Internal recording start (called automatically after prep)
  const startRecordingInternal = () => {
    if (!streamRef.current) return;
    
    const mediaRecorder = new MediaRecorder(streamRef.current);
    mediaRecorderRef.current = mediaRecorder;
    chunksRef.current = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      const mimeType = chunksRef.current[0]?.type || mediaRecorder.mimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: mimeType });
      setPreviewError(null);
      const objectUrl = URL.createObjectURL(blob);
      setAudioBlob(blob);
      setAudioUrl(objectUrl);
      const testAudio = document.createElement('audio');
      testAudio.preload = 'metadata';
      testAudio.src = objectUrl;
      testAudio.onloadedmetadata = () => setCanPreviewAudio(true);
      testAudio.onerror = () => {
        setCanPreviewAudio(false);
        setPreviewError(t('Your recording was saved, but this browser could not preview it here. You can still submit.'));
      };
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };

    mediaRecorder.start();
    setIsRecording(true);
    setRecordingDuration(0);

    // Count-up timer for recording
    // The count lives in a ref so the stop at the limit does not depend on a stale render.
    recordedSecondsRef.current = 0;
    recordingTimerRef.current = setInterval(() => {
      recordedSecondsRef.current = Math.min(recordedSecondsRef.current + 1, MAX_RECORDING_SECONDS);
      setRecordingDuration(recordedSecondsRef.current);
      if (recordedSecondsRef.current >= MAX_RECORDING_SECONDS) stopRecording();
    }, 1000);
  };

  const stopRecording = () => {
    // Ask the recorder itself: the timer calls this from an older render, where isRecording is still false.
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
  };

  const handleSubmit = () => {
    setSubmitError(null);
    if (audioBlob && recordingDuration >= MIN_RECORDING_SECONDS) {
      submitMutation.mutate(audioBlob);
    }
  };

  const restartPractice = () => {
    setHasStarted(false);
    setIsPreparing(false);
    setIsRecording(false);
    setAudioBlob(null);
    setAudioUrl(null);
    setPreviewError(null);
    setCanPreviewAudio(true);
    setSubmitError(null);
    setPreparationTimeLeft(0);
    setRecordingDuration(0);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };
  const minimumRecordingLabel = formatTime(MIN_RECORDING_SECONDS);

  if (isLoading) {
    return <IeltsSpeakingSkeleton />;
  }

  if (!task) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This speaking task is not available')}</h1>
        <p>{t('It may have been moved, or your connection dropped while it loaded.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  if ((task?.required_tier ?? 'prime_prep_user') !== 'free' && !isPrimeUser) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This speaking task is part of IELTS Prime')}</h1>
        <p>{t('Prime opens all 20 units, every vocabulary lesson, instant feedback on your Writing and Speaking, and a full mock test.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
        <button type="button" className="rd-btn rd-btn--ghost" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  if (hasSubmitted) {
    return (
      <IeltsWritingDone
        title={<>{ieltsMaterialTitle(task.display_code, `Speaking Practice · Part ${task.part}`)}<IeltsMaterialProvenance label={task.originality_label}/></>}
        headline={t('Speaking submitted')}
        lines={[t('Your recording was saved.')]}
        nextLabel={exitLabel ? t('Continue: {label}', { label: known(exitLabel) }) : t('Back to IELTS Home')}
        onNext={() => navigate(exitRoute)}
        stats={[
          { label: t('Your recording'), value: formatTime(recordingDuration) },
          { label: t('Minimum recording required'), value: minimumRecordingLabel },
        ]}
        response={null}
        wordCount={0}
      >
        <AssignmentCompletionStatus
          context={assignmentContext}
          progress={assignmentProgress}
          completionError={assignmentCompletionError}
          onNavigate={navigate}
        />
        {lastAttemptId && hasFinalizedReview ? (
          <div className="wrp-teacher">
            <span>{t('Finalized teacher feedback is ready.')}</span>
            <button type="button" onClick={() => navigate(`/ielts/review-result/speaking/${encodeURIComponent(lastAttemptId)}`)}>{t('View teacher review result')}</button>
          </div>
        ) : lastAttemptId && ieltsAudience === 'school' ? (
          <div className="wrp-teacher"><span>{t('Teacher feedback will appear here after finalization.')}</span></div>
        ) : null}
        {lastAttemptId && (
          <IeltsPracticeAiFeedback
            attemptId={lastAttemptId}
            mode="student"
            skill="speaking"
            autoStart={Boolean(audioBlob)}
            loadRecording={async () => audioBlob ?? (lastAudioPath ? downloadOwnRecording(lastAudioPath) : Promise.reject(new Error('recording_unavailable')))}
          />
        )}
      </IeltsWritingDone>
    );
  }

  const phase: SpeakingPhase = audioBlob && audioUrl ? 'recorded' : isRecording ? 'recording' : isPreparing ? 'preparing' : 'ready';
  const showQuestions = Boolean(task.follow_ups?.questions) && (task.part !== 2 || Boolean(audioBlob));
  const submitDisabled = submitMutation.isPending || !isSubmissionEligible;

  return (
    <IeltsSpeakingTask
      kicker={`IELTS Speaking · Part ${task.part}`}
      title={<>{ieltsMaterialTitle(task.display_code, 'Speaking Practice')}<IeltsMaterialProvenance label={task.originality_label}/></>}
      scope={task.practice_scope}
      prompt={task.prompt}
      cuePoints={task.follow_ups?.cue_card_points ?? null}
      questions={showQuestions ? (task.follow_ups.questions ?? null) : null}
      questionsHeading={task.part === 1 ? t('Answer each question in turn, in 2 or 3 sentences:') : t('Discussion Questions:')}
      phase={phase}
      prepSeconds={prepTime}
      prepLabel={shouldUsePrepTimer ? t('Prep Time') : t('Optional planning time')}
      prepLeft={preparationTimeLeft}
      recorded={recordingDuration}
      maxSeconds={MAX_RECORDING_SECONDS}
      minSeconds={MIN_RECORDING_SECONDS}
      stopsAsInExam={limits.stopsAsInExam}
      clock={formatTime}
      onStart={() => { if (!hasStarted) void startPractice(); }}
      onStop={stopRecording}
      onRedo={restartPractice}
      onSubmit={handleSubmit}
      submitDisabled={submitDisabled}
      submitting={submitMutation.isPending}
      submitLabel={submitMutation.isPending
        ? t('Submitting...')
        : !isSubmissionEligible
          ? (assignmentContext.isAssignedPractice ? t('Record at least {time} to complete this assignment.', { time: minimumRecordingLabel }) : t('Record at least {time} to hand in.', { time: minimumRecordingLabel }))
          : t('Submit for Review')}
      playback={canPreviewAudio && audioUrl ? (
        <audio
          controls
          src={audioUrl}
          onError={() => {
            setCanPreviewAudio(false);
            setPreviewError(t('Your recording was saved, but this browser could not preview it here. You can still submit.'));
          }}
        />
      ) : (
        <p className="spk-preview-off">{previewError || t('Audio preview unavailable in this browser.')}</p>
      )}
      micError={micError}
      submitError={submitError}
      notes={!shouldUsePrepTimer && task.part === 2 ? [t('Optional planning time is available, but recording is not blocked in assigned practice.')] : []}
      exitLabel={exitLabel ? known(exitLabel) : t('Back to IELTS Home')}
      onExit={() => navigate(exitRoute)}
    />
  );
};

export default withIeltsLocale(SpeakingPractice);
