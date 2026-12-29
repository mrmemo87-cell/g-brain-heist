import {reviewedPracticeDelivery} from '../../../services/ieltsReviewedPracticeService';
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
  const [canPreviewAudio, setCanPreviewAudio] = useState<boolean>(true);
  const [recordingDuration, setRecordingDuration] = useState<number>(0);
  const [userTier, setUserTier] = useState('free');
  const isPrimeUser = isIeltsPrime({ tier: userTier });

  const MAX_RECORDING_SECONDS = 600;
  

  const [assignmentProgress, setAssignmentProgress] = useState<IeltsPracticeAssignmentProgress | null>(null);
  const [assignmentCompletionError, setAssignmentCompletionError] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const preparationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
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
  const MIN_RECORDING_SECONDS = task?.practice_revision ? 1 : task?.part === 1 ? 60 : 120;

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
        setAssignmentCompletionError(`Submitted, but recording is too short to complete assignment (minimum ${MIN_RECORDING_SECONDS} seconds).`);
      }
      setHasSubmitted(true);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : 'Unknown submission error';
      setSubmitError(`We could not submit your recording for review. Please try again. Your recording is still available on this page. (${message})`);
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
    setHasStarted(true);
    
    // Request microphone permission early
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Unable to access microphone. Please check your permissions and try again.');
      setHasStarted(false);
      return;
    }
    
    if (prepTime > 0) {
      // Start preparation countdown
      setIsPreparing(true);
      setPreparationTimeLeft(prepTime);

      preparationTimerRef.current = setInterval(() => {
        setPreparationTimeLeft(prev => {
          if (prev <= 1) {
            if (preparationTimerRef.current) clearInterval(preparationTimerRef.current);
            setIsPreparing(false);
            // Auto-start recording when prep ends
            startRecordingInternal();
            return 0;
          }
          return prev - 1;
        });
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
        setPreviewError('Your recording was saved, but this browser could not preview it here. You can still submit.');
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
    recordingTimerRef.current = setInterval(() => {
      setRecordingDuration(prev => {
        const next = prev + 1;
        if (next >= MAX_RECORDING_SECONDS) {
          stopRecording();
          return MAX_RECORDING_SECONDS;
        }
        return next;
      });
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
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
    return (
      <div style={{ 
        minHeight: '100vh', 
        background: 'linear-gradient(135deg, #15243A 0%, #193E65 55%, #15243A 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <img 
          src="/BRAINS.svg" 
          alt="Loading..." 
          style={{ width: '200px', height: '200px', filter: 'drop-shadow(0 0 30px rgba(0, 212, 255, 0.6))' }}
        />
      </div>
    );
  }

  if (!task) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{ textAlign: 'center', color: '#1e293b' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1rem' }}>Task not found</h2>
          <button
            onClick={() => navigate(exitRoute)}
            style={{
              padding: '0.5rem 1.5rem',
              background: '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            {exitLabel ?? 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  if ((task?.required_tier ?? 'prime_prep_user') !== 'free' && !isPrimeUser) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        background: 'linear-gradient(135deg, #15243A 0%, #234566 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{ textAlign: 'center', color: '#e2e8f0', maxWidth: '500px', padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1rem' }}>Prime access required</h2>
          <p style={{ fontSize: '0.95rem', marginBottom: '1.5rem' }}>
            Speaking evaluations are available to IELTS Prime members. Upgrade to unlock speaking practice.
          </p>
          <button
            onClick={() => navigate('/ielts/apply-prime')}
            style={{
              padding: '0.75rem 1.75rem',
              background: '#22c55e',
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              cursor: 'pointer',
              fontWeight: 600
            }}
          >
            Upgrade to Prime
          </button>
        </div>
      </div>
    );
  }

  if (hasSubmitted) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
        padding: 'clamp(1rem, 3vw, 2rem)'
      }}>
        <div style={{
          maxWidth: '42rem',
          margin: '0 auto',
          background: 'white',
          borderRadius: '1rem',
          padding: 'clamp(1.5rem, 4vw, 2.5rem)',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          textAlign: 'center'
        }}>
          {/* Success Icon */}
          <div style={{
            width: 'clamp(3.5rem, 10vw, 5rem)',
            height: 'clamp(3.5rem, 10vw, 5rem)',
            background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem'
          }}>
            <svg style={{ width: 'clamp(1.75rem, 5vw, 2.5rem)', height: 'clamp(1.75rem, 5vw, 2.5rem)', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          
          <h1 style={{ fontSize: 'clamp(1.5rem, 5vw, 2rem)', fontWeight: 'bold', color: '#1e293b', marginBottom: '0.5rem' }}>
            Speaking submitted
          </h1>
          <p>{ieltsMaterialTitle(task.display_code, `Speaking Practice · Part ${task.part}`)}<IeltsMaterialProvenance label={task.originality_label}/></p>
          <p style={{ fontSize: 'clamp(0.9rem, 2.5vw, 1.125rem)', color: '#64748b', marginBottom: '1rem' }}>
            Your recording was saved.
          </p>
          <p style={{ fontSize: '0.875rem', color: '#475569', marginBottom: '2rem' }}>
            Minimum recording required: {minimumRecordingLabel}
          </p>

          <AssignmentCompletionStatus
            context={assignmentContext}
            progress={assignmentProgress}
            completionError={assignmentCompletionError}
            onNavigate={navigate}
            style={{ textAlign: 'left' }}
          />

          {lastAttemptId && hasFinalizedReview ? (
            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.75rem', padding: '1rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ color: '#1e3a8a', fontWeight: 600 }}>Finalized teacher feedback is ready.</span>
              <button
                type="button"
                onClick={() => navigate(`/ielts/review-result/speaking/${encodeURIComponent(lastAttemptId)}`)}
                style={{ background: '#2563eb', color: 'white', border: 'none', borderRadius: '0.5rem', padding: '0.625rem 1rem', cursor: 'pointer', fontWeight: 700 }}
              >
                View teacher review result
              </button>
            </div>
          ) : lastAttemptId && ieltsAudience === 'school' ? (
            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.75rem', padding: '1rem', marginBottom: '1rem' }}>
              <span style={{ color: '#1e3a8a', fontWeight: 600 }}>Teacher feedback will appear here after finalization.</span>
            </div>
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

          <button
            onClick={() => navigate(exitRoute)}
            style={{
              padding: '0.875rem 2rem',
              background: 'linear-gradient(135deg, #1746B0 0%, #103B9A 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '1rem'
            }}
          >
            {exitLabel ? `← ${exitLabel}` : '← Back to IELTS Home'}
          </button>
        </div>
      </div>
    );
  }

  // Use the already calculated prepTime and speakingTime for display
  const displayPrepTime = prepTime;
  const displayMaxTime = MAX_RECORDING_SECONDS;
  const prepProgress = displayPrepTime > 0 ? ((displayPrepTime - preparationTimeLeft) / displayPrepTime) * 100 : 0;
  const recordProgress = displayMaxTime > 0 ? (recordingDuration / displayMaxTime) * 100 : 0;

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
      padding: '0.75rem'
    }}>
      <div style={{ maxWidth: '56rem', margin: '0 auto' }}>
        {/* Header */}
        <div style={{
          background: 'white',
          borderRadius: '0.75rem',
          padding: '1rem',
          marginBottom: '1rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#6366f1', marginBottom: '0.125rem' }}>
                IELTS Speaking - Part {task.part}
              </div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: '#1e293b', margin: 0 }}>
                {ieltsMaterialTitle(task.display_code, "Speaking Practice")}<IeltsMaterialProvenance label={task.originality_label}/>
              </h1>
            </div>
            <button
              onClick={() => navigate(exitRoute)}
              style={{
                padding: '0.375rem 0.75rem',
                background: '#f1f5f9',
                color: '#475569',
                border: '1px solid #e2e8f0',
                borderRadius: '0.375rem',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              Exit
            </button>
          </div>
          <p style={{ color: '#64748b', fontSize: '0.8125rem', margin: 0 }}>Free sample for skill evaluation</p>
        </div>

        {/* Task Card */}
        <div style={{
          background: 'white',
          borderRadius: '0.75rem',
          padding: '1rem',
          marginBottom: '1rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
        }}>
          <div style={{ marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: '#1e293b', marginBottom: '0.5rem' }}>
              Task Prompt
            </h2>
            <p style={{ fontSize: '0.9375rem', color: '#334155', lineHeight: 1.6 }}>{task.prompt}</p>
          </div>

          {task.follow_ups?.cue_card_points && (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '0.5rem',
              padding: '1rem',
              marginBottom: '1rem'
            }}>
              <h3 style={{ fontSize: '0.875rem', fontWeight: '600', color: '#1e293b', marginBottom: '0.5rem' }}>
                You should say:
              </h3>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {task.follow_ups.cue_card_points.map((point, idx) => (
                  <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', color: '#475569', marginBottom: '0.375rem', fontSize: '0.875rem' }}>
                    <span style={{ color: '#6366f1' }}>•</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {task.follow_ups?.questions && (task.part !== 2 || Boolean(audioBlob)) && (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '0.5rem',
              padding: '1rem',
              marginBottom: '1rem'
            }}>
              <h3 style={{ fontSize: '0.875rem', fontWeight: '600', color: '#1e293b', marginBottom: '0.5rem' }}>
                {task.part === 1 ? 'Answer each question in turn, in 2 or 3 sentences:' : 'Discussion Questions:'}
              </h3>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {task.follow_ups.questions.map((question, idx) => (
                  <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', color: '#475569', marginBottom: '0.375rem', fontSize: '0.875rem' }}>
                    <span style={{ color: '#6366f1', flexShrink: 0 }}>{idx + 1}.</span>
                    <span>{question}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Timer Instructions */}
          <div style={{ display: 'grid', gridTemplateColumns: displayPrepTime > 0 ? '1fr 1fr' : '1fr', gap: '0.75rem', marginBottom: '1rem' }}>
            {displayPrepTime > 0 && (
              <div style={{
                background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                border: '1px solid #93c5fd',
                borderRadius: '0.5rem',
                padding: '0.75rem',
                textAlign: 'center',
              }}>
              <div style={{ fontSize: '0.75rem', color: '#3b82f6', marginBottom: '0.125rem' }}>
                {shouldUsePrepTimer ? 'Prep Time' : 'Optional planning time'}
              </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: '#1e40af' }}>{formatTime(displayPrepTime)}</div>
              </div>
            )}
            <div style={{
              background: 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)',
              border: '1px solid #c4b5fd',
              borderRadius: '0.5rem',
              padding: '0.75rem',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: '0.75rem', color: '#7c3aed', marginBottom: '0.125rem' }}>Speaking Time</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: '#5b21b6' }}>{formatTime(displayMaxTime)}</div>
            </div>
          </div>
          <p style={{ margin: '-0.25rem 0 1rem', color: '#475569', fontSize: '0.875rem', fontWeight: 600 }}>
            Minimum recording required: {minimumRecordingLabel}
          </p>
          {!shouldUsePrepTimer && task.part === 2 && (
            <p style={{ margin: '-0.25rem 0 1rem', color: '#64748b', fontSize: '0.8125rem' }}>
              Optional planning time is available, but recording is not blocked in assigned practice.
            </p>
          )}

          {/* Start Recording Button - Only shown before practice begins */}
          {!hasStarted && !isPreparing && !isRecording && !audioBlob && (
            <button
              onClick={startPractice}
              style={{
                width: '100%',
                padding: '0.875rem 1rem',
                background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem'
              }}
            >
              <svg style={{ width: '1.25rem', height: '1.25rem' }} fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z"/>
              </svg>
              Start recording
            </button>
          )}

          {/* Preparation Phase - Countdown Display */}
          {isPreparing && (
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div style={{ fontSize: 'clamp(0.75rem, 2.5vw, 0.875rem)', color: '#3b82f6', marginBottom: '0.5rem', fontWeight: '600' }}>
                ⏱️ Preparation Time
              </div>
              <div style={{ fontSize: 'clamp(1.75rem, 7vw, 3rem)', fontWeight: 'bold', color: '#3b82f6', marginBottom: '0.75rem' }}>
                {formatTime(preparationTimeLeft)}
              </div>
              <div style={{ width: '100%', background: '#e2e8f0', borderRadius: '9999px', height: '0.5rem', marginBottom: '1rem' }}>
                <div
                  style={{ 
                    background: 'linear-gradient(90deg, #3b82f6 0%, #2563eb 100%)', 
                    height: '0.5rem', 
                    borderRadius: '9999px', 
                    transition: 'width 0.3s',
                    width: `${prepProgress}%` 
                  }}
                />
              </div>
              <p style={{ color: '#64748b' }}>Prepare your thoughts... Recording will start automatically.</p>
            </div>
          )}

          {/* Recording Phase - Countdown Display */}
          {isRecording && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 'clamp(0.75rem, 2.5vw, 0.875rem)', color: '#dc2626', marginBottom: '0.5rem', fontWeight: '600' }}>
                🎙️ Recording in Progress
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(0.5rem, 2vw, 1rem)', marginBottom: '1rem' }}>
                <div style={{ 
                  width: 'clamp(0.75rem, 2.5vw, 1rem)', 
                  height: 'clamp(0.75rem, 2.5vw, 1rem)', 
                  background: '#ef4444', 
                  borderRadius: '50%',
                  animation: 'pulse 1s infinite'
                }} />
                <div style={{ fontSize: 'clamp(2rem, 8vw, 4rem)', fontWeight: 'bold', color: '#dc2626' }}>
                  {formatTime(recordingDuration)}
                </div>
              </div>
              <div style={{ width: '100%', background: '#e2e8f0', borderRadius: '9999px', height: '0.5rem', marginBottom: '1rem' }}>
                <div
                  style={{ 
                    background: 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)', 
                    height: '0.5rem', 
                    borderRadius: '9999px', 
                    transition: 'width 0.3s',
                    width: `${recordProgress}%` 
                  }}
                />
              </div>
              <p style={{ color: '#64748b', marginBottom: '1rem' }}>
                Speak now! Recording will stop automatically at {formatTime(MAX_RECORDING_SECONDS)}.
              </p>
              <p style={{ color: '#475569', margin: '-0.5rem 0 1rem', fontSize: '0.8125rem', fontWeight: 600 }}>
                Minimum recording required: {minimumRecordingLabel}
              </p>
              <button
                onClick={stopRecording}
                style={{
                  padding: '0.75rem 2rem',
                  background: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #e2e8f0',
                  borderRadius: '0.5rem',
                  cursor: 'pointer',
                  fontWeight: 500
                }}
              >
                Stop recording
              </button>
            </div>
          )}

          {/* Playback & Submit */}
          {audioBlob && audioUrl && (
            <div>
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '0.75rem',
                padding: 'clamp(1rem, 3vw, 1.5rem)',
                marginBottom: '1rem'
              }}>
                <h3 style={{ fontSize: 'clamp(0.875rem, 2.5vw, 1rem)', fontWeight: '600', color: '#1e293b', marginBottom: '1rem' }}>
                  Your Recording
                </h3>
                {canPreviewAudio ? (
                  <audio
                    controls
                    src={audioUrl}
                    onError={() => {
                      setCanPreviewAudio(false);
                      setPreviewError('Your recording was saved, but this browser could not preview it here. You can still submit.');
                    }}
                    style={{ width: '100%', marginBottom: '0.5rem' }}
                  />
                ) : (
                  <p style={{ color: '#92400e', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: '0.5rem', padding: '0.625rem' }}>
                    {previewError || 'Audio preview unavailable in this browser.'}
                  </p>
                )}
                <div style={{ fontSize: 'clamp(0.75rem, 2vw, 0.875rem)', color: '#64748b' }}>
                  Duration: {formatTime(recordingDuration)}
                </div>
                <div style={{ fontSize: 'clamp(0.7rem, 1.8vw, 0.8rem)', color: '#94a3b8', marginTop: '0.25rem' }}>
                  Minimum {minimumRecordingLabel} required • Max {formatTime(MAX_RECORDING_SECONDS)}
                </div>
                {recordingDuration < MIN_RECORDING_SECONDS && (
                  <p style={{ fontSize: '0.8125rem', color: '#b91c1c', marginTop: '0.5rem', marginBottom: 0, fontWeight: 600 }}>
                    Record at least {minimumRecordingLabel} to complete this assignment.
                  </p>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <button
                  onClick={restartPractice}
                  style={{
                    width: '100%',
                    padding: 'clamp(0.625rem, 2vw, 0.75rem) 1rem',
                    background: '#f1f5f9',
                    color: '#475569',
                    border: '1px solid #e2e8f0',
                    borderRadius: '0.5rem',
                    cursor: 'pointer',
                    fontSize: 'clamp(0.875rem, 2.5vw, 1rem)'
                  }}
                >
                  Re-record
                </button>
                {submitError && (
                  <p role="alert" style={{ fontSize: '0.875rem', color: '#991b1b', background: '#fee2e2', border: '1px solid #fecaca', borderRadius: '0.5rem', padding: '0.75rem', margin: 0 }}>
                    {submitError}
                  </p>
                )}
                <button
                  onClick={handleSubmit}
                  disabled={submitMutation.isPending || !isSubmissionEligible}
                  style={{
                    width: '100%',
                    padding: 'clamp(0.625rem, 2vw, 0.75rem) 1rem',
                    background: submitMutation.isPending || !isSubmissionEligible
                      ? '#9ca3af'
                      : 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.5rem',
                    cursor: submitMutation.isPending || !isSubmissionEligible ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    fontSize: 'clamp(0.875rem, 2.5vw, 1rem)'
                  }}
                >
                  {submitMutation.isPending
                    ? 'Submitting...'
                    : !isSubmissionEligible
                      ? 'Record at least 2:00 to complete this assignment.'
                      : 'Submit for Review'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Info Box */}
        <div style={{
          background: 'white',
          border: '1px solid #bfdbfe',
          borderRadius: '0.75rem',
          padding: 'clamp(1rem, 3vw, 1.5rem)'
        }}>
          <h3 style={{ fontSize: 'clamp(0.875rem, 2.5vw, 1rem)', fontWeight: '600', color: '#1e40af', marginBottom: '0.75rem' }}>
            💡 Tips for Success
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, color: '#475569', fontSize: 'clamp(0.75rem, 2vw, 0.875rem)' }}>
            <li style={{ marginBottom: '0.5rem' }}>• Speak clearly and at a natural pace</li>
            <li style={{ marginBottom: '0.5rem' }}>• Use a variety of vocabulary and grammatical structures</li>
            <li style={{ marginBottom: '0.5rem' }}>• Organize your ideas logically</li>
            <li style={{ marginBottom: '0.5rem' }}>• Don't worry about minor mistakes - fluency matters more</li>
            <li>• Make sure you're in a quiet environment</li>
          </ul>
        </div>
      </div>
      
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
};

export default SpeakingPractice;
