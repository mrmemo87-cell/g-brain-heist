import IeltsMaterialProvenance from "../../components/ielts/IeltsMaterialProvenance";
import { ENGLISH_CONTENT, useIeltsLocale, useLocaleAttributes, withIeltsLocale } from '../../i18n/ielts/IeltsLocale';
import { ieltsMaterialTitle } from "../../../services/ieltsMaterialCode";
import '../../styles/ielts-design-system.css';
import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import IeltsPracticeSkillResults from '../../components/ielts/IeltsPracticeSkillResults';
import { fetchPracticeAttemptReview, PRACTICE_QUESTION_COLUMNS, type PracticeAttemptReview } from '../../../services/ieltsPracticeReview';
import { supabase } from '../../../services/supabaseClient';
import { ensureIeltsProfile, getUserTier, isIeltsPrime, saveNotificationPreferences } from '../../../services/ieltsService';
import { rpcIeltsPracticeMarkItemCompleted, rpcIeltsPracticeMarkItemSubmitted, type IeltsPracticeAssignmentProgress } from '../../../services/ieltsPracticeAssignmentService';
import { AssignmentCompletionStatus, readIeltsPracticeAssignmentContext } from './assignmentPracticeUi';
import { ieltsPracticeExit } from './ieltsPracticeExit';
import { ieltsCourseUnitRoute, readIeltsCourseUnitFromSearch } from '../../../services/ieltsCourseService';
import { stopBackgroundMusic, resumeBackgroundMusic } from '../../../services/audioService';
import { buildListeningAttemptPayload, toRawScoreResult } from '../../lib/ieltsPracticeScoring';
import { listeningPlayerPresentation, pauseMeansInterruption } from '../../lib/ieltsListeningPlayer';
import { IELTS_DRAFT_RESTORED_NOTE, useIeltsDraft } from '../../lib/ieltsDraft';
import IeltsListeningTask, { IeltsListeningSkeleton } from '../../components/ielts/listening/IeltsListeningTask';
import IeltsReadingResult, { type ReadingResultItem } from '../../components/ielts/reading/IeltsReadingResult';

interface ListeningSet {
  originality_label?: string | null;
  display_code?: string | null;
  id: number;
  slug: string;
  title: string;
  description: string;
  instructions: string | null;
  example_prompt: string | null;
  example_answer: string | null;
  section_label: string | null;
  question_range_label: string | null;
  level: string;
  est_band_min: number;
  est_band_max: number;
  duration_minutes: number;
  audio_url: string;
  required_tier?: string | null;
}

interface ListeningQuestion {
  id: number;
  set_id: number;
  question_order: number;
  question_type: string;
  body: string;
  options: string[] | null;
  correct_answer?: unknown;
  explanation?: string | null;
}

const emptyAnswers = (value: Record<number, string>) => !Object.values(value).some((v) => String(v ?? '').trim());

const ListeningPractice: React.FC = () => {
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
  
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const draft = useIeltsDraft(setId ? `listening:${setId}` : null, answers, setAnswers, { active: !showResults, isEmpty: emptyAnswers });
  const [startTime] = useState(Date.now());
  const [audioPlayed, setAudioPlayed] = useState(false);
  const [audioStarted, setAudioStarted] = useState(false);
  const [audioEnded, setAudioEnded] = useState(false);
  // Set when the phone/browser paused playback (app switch, lock screen, call). The learner
  // resumes from the same position; the recording is still heard once and never replayed.
  const [audioInterrupted, setAudioInterrupted] = useState(false);
  const [currentSection, setCurrentSection] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [userTier, setUserTier] = useState('free');
  const isPrimeUser = isIeltsPrime({ tier: userTier });
  
  // Success screen state
  const [alternateEmail, setAlternateEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notifyByEmail, setNotifyByEmail] = useState(true);
  const [notifyBySms, setNotifyBySms] = useState(false);
  const [notifyInApp, setNotifyInApp] = useState(true);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // The <audio> element renders only after the listening set loads, so the event wiring below must re-run when the
  // element appears. Without this, play/pause/time events were never connected: the timer stayed at 0, the button kept
  // showing play, and a tab switch paused the recording with no resume control.
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const attachAudio = React.useCallback((node: HTMLAudioElement | null) => {
    audioRef.current = node;
    setAudioElement(node);
  }, []);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastAudioTimeRef = useRef(0);
  const allowAutoResumeRef = useRef(true);

  // Stop background music when entering IELTS Listening practice
  useEffect(() => {
    stopBackgroundMusic();
    return () => {
      resumeBackgroundMusic();
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      allowAutoResumeRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
      }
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

  useEffect(() => {
    const stopAudio = () => {
      allowAutoResumeRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopAudio();
      }
    };

    window.addEventListener('pagehide', stopAudio);
    window.addEventListener('beforeunload', stopAudio);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', stopAudio);
      window.removeEventListener('beforeunload', stopAudio);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Audio time tracking
  useEffect(() => {
    const audio = audioElement;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setAudioCurrentTime(audio.currentTime);
      lastAudioTimeRef.current = audio.currentTime;
    };

    const handleLoadedMetadata = () => {
      setAudioDuration(audio.duration);
    };

    const handlePlay = () => {
      setIsAudioPlaying(true);
      setAudioPlayed(true);
      setAudioStarted(true);
    };

    const handlePause = () => {
      setIsAudioPlaying(false);
      const state = { started: audioStarted, ended: audioEnded, interrupted: false };
      if (pauseMeansInterruption(state, allowAutoResumeRef.current)) {
        setAudioInterrupted(true);
        return;
      }
      if (audioStarted && !audioEnded && allowAutoResumeRef.current) {
        void audio.play();
      }
    };

    const handleEnded = () => {
      setIsAudioPlaying(false);
      setAudioEnded(true);
    };

    const handleSeeking = () => {
      if (audioStarted && !audioEnded) {
        audio.currentTime = lastAudioTimeRef.current;
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('seeking', handleSeeking);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('seeking', handleSeeking);
    };
  }, [audioElement, audioStarted, audioEnded]);

  const startAudio = async () => {
    if (audioEnded) return;
    const audio = audioRef.current;
    if (!audio) return;
    if (audioStarted && !audioInterrupted) return;

    try {
      if (audioInterrupted) {
        // Continue from the paused position: the seeking guard keeps currentTime in place.
        allowAutoResumeRef.current = true;
        setAudioInterrupted(false);
      }
      await audio.play();
      // Do not rely only on the 'play' event for the first start.
      setAudioStarted(true);
      setAudioPlayed(true);
      setIsAudioPlaying(true);
    } catch (error) {
      console.error('Audio play failed:', error);
      if (audioStarted) {
        allowAutoResumeRef.current = false;
        setAudioInterrupted(true);
      }
    }
  };

  const playerUi = listeningPlayerPresentation({ started: audioStarted, ended: audioEnded, interrupted: audioInterrupted });

  // Fetch listening set
  const { data: listeningSet, isLoading: loadingSet } = useQuery({
    queryKey: ['listening-set', setId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ielts_listening_sets')
        .select('*')
        .eq('id', setId)
        .single();
      
      if (error) throw error;
      return data as ListeningSet;
    },
    enabled: !!setId,
  });

  // Fetch questions
  const { data: questions, isLoading: loadingQuestions } = useQuery({
    queryKey: ['listening-questions', setId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ielts_listening_questions')
        .select(PRACTICE_QUESTION_COLUMNS)
        .eq('set_id', setId)
        .order('question_order', { ascending: true });
      
      if (error) throw error;
      return data as ListeningQuestion[];
    },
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

  // Submit mutation
  const submitMutation = useMutation({
    mutationFn: async (data: { setId: number; answers: Record<number, string>; timeSpent: number }) => {
      // Ensure user exists in ielts_users
      await ensureIeltsProfile();

      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user) throw new Error('Not authenticated');

      const attemptScore = calculateResults();
      const attemptPayload = buildListeningAttemptPayload(
        {
          user_id: session.session.user.id,
          set_id: data.setId,
          answers: data.answers,
          time_spent_seconds: data.timeSpent,
          completed_at: new Date().toISOString(),
        },
        {
          rawScore: attemptScore.correct,
          totalQuestions: attemptScore.total,
          percent: attemptScore.percentage,
        },
      );

      const { data: result, error } = await supabase
        .from('ielts_listening_attempts')
        .insert(attemptPayload)
        .select()
        .single();

      if (error) throw error;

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
            practiceAttemptType: 'listening',
            practiceAttemptId: result?.id ?? null,
          });
          if (canComplete) {
            progress = await rpcIeltsPracticeMarkItemCompleted({
              assignmentId,
              assignmentItemId,
              practiceAttemptType: 'listening',
              practiceAttemptId: result?.id ?? null,
            });
          }
        } catch (completionError) {
          itemCompletionError = completionError instanceof Error ? completionError.message : t('Unable to mark assignment item completed.');
        }
      }

      const review = result?.id ? await fetchPracticeAttemptReview('listening', result.id) : null;
      return { attempt: result, review, progress, itemCompletionError, answeredCount, canComplete, totalQuestions };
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
        attemptType: 'listening',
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

  const handleAnswer = (questionId: number, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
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

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Group questions by sections (10 questions per section, IELTS-style)
  const groupedQuestions: ListeningQuestion[][] = questions ? 
    questions.reduce((acc: ListeningQuestion[][], q: ListeningQuestion, idx: number) => {
      const sectionIndex = Math.floor(idx / 10);
      if (!acc[sectionIndex]) acc[sectionIndex] = [];
      acc[sectionIndex].push(q);
      return acc;
    }, [] as ListeningQuestion[][]) : [];

  if (loadingSet || loadingQuestions) {
    return <IeltsListeningSkeleton />;
  }

  if (!listeningSet || !questions || questions.length === 0) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('No listening content available for this task')}</h1>
        <p>{t('This task may have been moved, or your connection dropped while it loaded. Go back and open another task.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  if ((listeningSet?.required_tier ?? 'prime_prep_user') !== 'free' && !isPrimeUser) {
    return (
      <div className="rd-page rd-empty" {...pageAttributes}>
        <h1>{t('This listening set is part of IELTS Prime')}</h1>
        <p>{t('Prime opens all 20 units, every vocabulary lesson, instant feedback on your Writing and Speaking, and a full mock test.')}</p>
        <button type="button" className="rd-btn rd-btn--next" onClick={() => navigate('/ielts/apply-prime')}>{t('See Prime plans')}</button>
        <button type="button" className="rd-btn rd-btn--ghost" onClick={() => navigate(exitRoute)}>{exitLabel ? known(exitLabel) : t('Back to Home')}</button>
      </div>
    );
  }

  const title = <>{ieltsMaterialTitle(listeningSet.display_code, listeningSet.title)}<IeltsMaterialProvenance label={listeningSet.originality_label}/></>;
  const optionsOf = (q: ListeningQuestion): string[] => (q.options ? (Array.isArray(q.options) ? q.options : []) : []).map((option: unknown) => String(option));
  const answeredNow = Object.values(answers).filter((answer) => String(answer ?? '').trim().length > 0).length;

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
    const items: ReadingResultItem[] | null = assignmentContext.isAssignedPractice ? null : questions.map((q: ListeningQuestion) => {
      const reviewed = keyFor(q.id);
      const correctAnswer = reviewed?.correct_answer ?? null;
      return {
        id: q.id,
        body: q.body,
        typeLabel: optionsOf(q).length > 0 ? t('Multiple choice') : t('Write the answer'),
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
        paragraphs={[]}
        proofs={{}}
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

  const hasAudio = Boolean(listeningSet.audio_url && !listeningSet.audio_url.startsWith('/audio/'));
  const sectionNames = groupedQuestions.map((_: ListeningQuestion[], idx: number) => listeningSet.section_label?.trim() || t('Section {n}', { n: idx + 1 }));

  return (
    <IeltsListeningTask
      title={title}
      player={playerUi}
      playing={isAudioPlaying}
      currentTime={audioCurrentTime}
      duration={audioDuration}
      onPlay={startAudio}
      audio={hasAudio ? (
        <audio ref={attachAudio} preload="metadata">
          <source src={listeningSet.audio_url} type="audio/mpeg" />
          {t('Your browser does not support the audio element.')}
        </audio>
      ) : null}
      instructions={listeningSet.instructions?.trim() ? <span {...ENGLISH_CONTENT}>{listeningSet.instructions.trim()}</span> : t('Answer the questions as you listen to the recording.')}
      example={listeningSet.example_prompt?.trim() && listeningSet.example_answer?.trim() ? { prompt: listeningSet.example_prompt, answer: listeningSet.example_answer } : null}
      sections={sectionNames}
      section={currentSection}
      onSection={(index) => { if (index >= 0 && index < groupedQuestions.length) { setShowSubmitWithBlanksPrompt(false); setCurrentSection(index); } }}
      rangeLabel={listeningSet.question_range_label?.trim() || t('Questions {from} - {to}', { from: currentSection * 10 + 1, to: Math.min((currentSection + 1) * 10, questions.length) })}
      questions={(groupedQuestions[currentSection] ?? []).map((q: ListeningQuestion, idx: number) => ({ id: q.id, number: currentSection * 10 + idx + 1, body: q.body, options: optionsOf(q) }))}
      answers={answers}
      answered={answeredNow}
      total={questions.length}
      onAnswer={handleAnswer}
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
            {t('Unanswered questions: {n}.', { n: questions.length - answeredNow })} {assignmentContext.isAssignedPractice ? t('You can submit now, but this assignment item will not be completed until all questions are answered.') : t('There is no penalty for a guess in IELTS.')}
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

export default withIeltsLocale(ListeningPractice);
