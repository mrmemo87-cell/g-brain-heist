import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  SubjectData,
  Question,
  AnswerResponse,
  TeacherQuestion,
  QuestionAttemptResult,
  SoloDifficulty,
  SoloMissionSummary,
  SoloQuestionPerformance,
  TopicSummary,
  StudentAssignmentTask,
  QuestionOption,
  SubjectProgress,
  DifficultyProgress,
  Subject,
  UserRole,
  XpStatus,
  Profile,
} from '../types';
import * as GameService from '../services/gameService';
import { QuestionInputGuard, isTransientAssignmentError, setAssignmentSubmissionIntent, hasAssignmentSubmissionIntent, assignmentDraftStorage, readAssignmentDraft, writeAssignmentDraft, clearAssignmentDraft, readTypingDraft, writeTypingDraft, clearTypingDraft } from '../services/assignmentReliability';
import { boundedRead } from '../services/boundedRead';
import { audioService } from '../services/audioService';
import { CoinIcon, GemIcon, XPIcon } from './icons';
import BackButton from './BackButton';
import SubjectIcon from './SubjectIcon';
import { createPortal } from 'react-dom';
import { brainsAlert } from '../src/utils/brainsAlert';
import {
  calculateSoloQuestionScore,
  SoloQuestionScoreBreakdown,
  calculateMissionScore,
  buildMissionSummary,
  normalizeDifficulty,
} from '../src/lib/brains_heist/scoring';
import { getMilestoneReward } from '../src/lib/brains_heist/rewards';
import { recordSoloQuestion, recordMissionSummary } from '../services/adaptiveService';
import DifficultyPicker from './DifficultyPicker';
import UnifiedSubjectPlay from './UnifiedSubjectPlay';
import type { QuestProgress } from '../types';
import QuestionBank from './teacher/QuestionBank';
import { visualAssets, neonIcon } from './visualAssets';
import type { QuestMission, QuestChestResult } from '../types';
import MissionCard from './quest/MissionCard';
import MissionPreview from './quest/MissionPreview';
import MissionBoard from './quest/MissionBoard';
import MissionCompleteOverlay from './quest/MissionCompleteOverlay';
import { emitOnboardingEvent } from '../src/features/onboarding/onboardingAnalytics';
import {
  FTUE_TRAINING_MISSION_ID,
  getTrainingMissionMetadata,
  shouldLaunchFtueTrainingMission,
} from '../src/features/onboarding/trainingMission';
import { getOnboardingState, markOnboardingStepComplete, updateOnboardingState } from '../src/features/onboarding/onboardingService';
import { DISPLAY_DATE, displayDateLocale, DISPLAY_DATE_TIME } from '../src/utils/displayDate';
import { splitQuestionPrompt } from '../src/lib/questionPromptParts';

// Helper to get option text (handles both string and QuestionOption formats)
const getOptionText = (option: string | QuestionOption): string => {
  if (typeof option === 'string') return option;
  return option.text;
};

const MATH_SUBJECT_ALIASES = new Set(['math', 'maths', 'mathematics']);

const canonicalSubjectLabel = (subject?: string | null, fallback = 'General'): string => {
  const trimmed = subject?.trim();
  if (!trimmed) return fallback;
  return MATH_SUBJECT_ALIASES.has(trimmed.toLowerCase()) ? 'Mathematics' : trimmed;
};

const normalizeQuestionBankSubject = (subject?: string): string => canonicalSubjectLabel(subject);

const normalizeMissionSubject = (subject?: string | null): string => canonicalSubjectLabel(subject, '').toLowerCase();

type MissionDifficultyFilter = 'all' | SoloDifficulty;
type MissionTypeFilter = 'all' | QuestMission['mission_type'];
type MissionStatusFilter = 'all' | 'in_progress' | 'completed' | 'unplayed';
type MissionSortMode = 'smart' | 'az' | 'difficulty' | 'popular';

const missionDifficultyOrder: Record<SoloDifficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

const normalizeMissionSearchText = (value?: string | null): string =>
  (value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');

const getMissionSearchCorpus = (mission: QuestMission): string =>
  normalizeMissionSearchText([
    mission.title,
    mission.description,
    mission.subject,
    mission.code,
    mission.difficulty,
    mission.mission_type,
  ].filter(Boolean).join(' '));

const missionMatchesSearch = (mission: QuestMission, query: string): boolean => {
  const tokens = normalizeMissionSearchText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const corpus = getMissionSearchCorpus(mission);
  return tokens.every((token) => corpus.includes(token));
};

const missionMatchesStatus = (mission: QuestMission, status: MissionStatusFilter): boolean => {
  if (status === 'all') return true;
  if (status === 'in_progress') return Boolean(mission.active_run_id);
  if (status === 'completed') return Boolean(mission.best_run);
  return !mission.active_run_id && !mission.best_run;
};

const scoreMissionSmartRank = (mission: QuestMission): number => {
  let score = 0;
  if (mission.active_run_id) score += 100;
  if (!mission.best_run) score += 30;
  if (mission.mission_type === 'daily') score += 18;
  if (mission.mission_type === 'risk') score += 8;
  score += (mission.play_count ?? 0) * 0.5;
  score += (mission.route_question_count ?? 0) * 0.2;
  score -= missionDifficultyOrder[mission.difficulty] * 2;
  return score;
};

const sortMissions = (missions: QuestMission[], sortMode: MissionSortMode): QuestMission[] => {
  return [...missions].sort((a, b) => {
    if (sortMode === 'az') return a.title.localeCompare(b.title);
    if (sortMode === 'difficulty') {
      const difficultyDelta = missionDifficultyOrder[a.difficulty] - missionDifficultyOrder[b.difficulty];
      if (difficultyDelta !== 0) return difficultyDelta;
      return a.sort_order - b.sort_order;
    }
    if (sortMode === 'popular') {
      const popularityDelta = (b.play_count ?? 0) - (a.play_count ?? 0);
      if (popularityDelta !== 0) return popularityDelta;
      return a.title.localeCompare(b.title);
    }
    const smartDelta = scoreMissionSmartRank(b) - scoreMissionSmartRank(a);
    if (smartDelta !== 0) return smartDelta;
    return a.sort_order - b.sort_order;
  });
};


// Resolve Supabase storage-relative URLs to fully qualified public URLs
const resolveQuestionImageUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  // Already absolute
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    return trimmed;
  }

  const normalizedPath = trimmed.replace(/^\/+/, '');
  const withBucket = normalizedPath.startsWith('question-images/') ? normalizedPath : `question-images/${normalizedPath}`;
  return `${supabaseUrl}/storage/v1/object/public/${withBucket}`;
};

// Helper to get option image URL (handles both string and QuestionOption formats)
const getOptionImageUrl = (option: string | QuestionOption): string | undefined => {
  if (typeof option === 'string') return undefined;
  return resolveQuestionImageUrl(option.image_url);
};

type QuestStage = 'loading' | 'subject_selection' | 'unified_subject_play' | 'mission_preview' | 'mission_board' | 'in_progress' | 'completed' | 'assignment_blocked' | 'assignment_unavailable' | 'ftue_training';
type QuestMode = 'practice' | 'teacher' | 'assignment' | 'ftue_training';
type AssignmentAnswerReviewStatus = 'correct' | 'incorrect' | 'under_review' | null;

const MISSION_LOAD_TIMEOUT_MS = 12000;

interface TrainingQuestion {
  id: string;
  prompt: string;
  options: string[];
  correct: string;
  explanation: string;
  byteGuidance: string;
  subject: string;
}

const FTUE_TRAINING_REWARD = { xp: 125, coins: 75, gemstones: 0 };

const TRAINING_QUESTIONS: TrainingQuestion[] = [
  {
    id: 'supply_cache_addition',
    subject: 'Math • Addition',
    prompt: 'A supply cache has 2 coins. Byte adds 3 more. How many coins are in the cache now?',
    options: ['5 coins', '6 coins', '1 coin'],
    correct: '5 coins',
    explanation: '2 + 3 = 5. This is the same kind of quick check you will see in normal missions.',
    byteGuidance: 'Read the question, then tap the answer card you believe is best.',
  },
  {
    id: 'pages_remaining',
    subject: 'Math • Subtraction',
    prompt: 'Your objective is to read 12 pages. You already finished 7 pages. How many pages remain?',
    options: ['5 pages', '19 pages', '4 pages'],
    correct: '5 pages',
    explanation: '12 − 7 = 5. Feedback appears after every answer so you know what happened.',
    byteGuidance: 'This one works like a teacher assignment: solve it, answer, then continue.',
  },
  {
    id: 'capitalization_check',
    subject: 'English • Grammar',
    prompt: 'Choose the sentence with correct capitalization.',
    options: ['The mission starts on Monday.', 'the mission starts on monday.', 'The Mission Starts On monday.'],
    correct: 'The mission starts on Monday.',
    explanation: 'The sentence starts with a capital letter, and Monday is a proper noun.',
    byteGuidance: 'Final check. Clear it to claim your starter chest and unlock the dashboard.',
  },
];

interface RewardParticleProps {
    id: string;
    type: 'xp' | 'coin' | 'gem';
    startRect: DOMRect;
    onComplete: (id: string) => void;
}

const RewardParticle: React.FC<RewardParticleProps> = ({ id, type, startRect, onComplete }) => {
    const elRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = elRef.current;
        if (!el) return;

        const destinationId = type === 'xp' ? 'xp-hud' : type === 'coin' ? 'coin-hud' : 'gem-hud';
        const destination = document.getElementById(destinationId);
        if (!destination) {
            onComplete(id);
            return;
        }

        const destRect = destination.getBoundingClientRect();
        const endX = destRect.left + destRect.width / 2;
        const endY = destRect.top + destRect.height / 2;

        const animation = el.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${endX - startRect.left}px, ${endY - startRect.top}px) scale(0.2)`, opacity: 0 }
        ], {
            duration: 800 + Math.random() * 200,
            easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)', // Ease-in curve for arc effect
            fill: 'forwards'
        });

        animation.onfinish = () => onComplete(id);

    }, [id, type, startRect, onComplete]);
    
    const style: React.CSSProperties = {
        position: 'fixed',
        left: startRect.left + (Math.random() - 0.5) * startRect.width,
        top: startRect.top + (Math.random() - 0.5) * startRect.height,
        pointerEvents: 'none',
        zIndex: 100,
    };
    
    const iconColor = type === 'xp'
        ? 'var(--ion-blue)'
        : type === 'coin'
            ? 'var(--amber-warn)'
            : 'var(--plasma-pink)';

    return (
        <div ref={elRef} style={style}>
            <div className="w-6 h-6" style={{ color: iconColor, filter: `drop-shadow(0 0 5px ${iconColor})` }}>
                {type === 'xp' ? <XPIcon /> : type === 'coin' ? <CoinIcon /> : <GemIcon />}
            </div>
        </div>
    );
};


interface QuestViewProps {
  onComplete: () => void;
  onGrantReward: (deltas: { xp: number; coins: number; gemstones?: number }, finalValues?: { xp: number; coins: number; level: number; gemstones: number; xp_status?: XpStatus }) => void;
  viewerRole?: UserRole;
  /**
   * Optional assignment summary supplied by the parent to select the intended assignment.
   */
  initialAssignment?: StudentAssignmentTask | null;
  /**
   * Callback to refresh the global assignment state once the student completes it.
   */
  refreshAssignment?: () => Promise<void> | void;
  /** User's avatar URL for the in-game avatar token */
  avatarUrl?: string;
  /** Optional mission id to open directly from another view (e.g. writing hub recommendations). */
  openMissionId?: string | null;
  /** Called after we consume openMissionId so parent can clear it. */
  onOpenMissionHandled?: () => void;
  /** Current player profile, used only for first-mission completion progress display. */
  currentProfile?: Profile | null;
}

const QuestView: React.FC<QuestViewProps> = ({ onComplete, onGrantReward, initialAssignment, refreshAssignment, avatarUrl, viewerRole = 'student', openMissionId, onOpenMissionHandled, currentProfile }) => {
  const [stage, setStage] = useState<QuestStage>('loading');
  const [mode, setMode] = useState<QuestMode>('practice');
  const [subjects, setSubjects] = useState<SubjectData[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<SubjectData | null>(null);
  const [subjectProgress, setSubjectProgress] = useState<SubjectProgress[]>([]);
  const [teacherQuests, setTeacherQuests] = useState<QuestProgress[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<SoloDifficulty | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [teacherQuestions, setTeacherQuestions] = useState<TeacherQuestion[]>([]);
  const [publicQuestions, setPublicQuestions] = useState<TeacherQuestion[]>([]);
  const [questionBankLoading, setQuestionBankLoading] = useState(false);
  const [questionBankError, setQuestionBankError] = useState<string | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answerResponse, setAnswerResponse] = useState<AnswerResponse | null>(null);
  const [score, setScore] = useState({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
  const [questionScores, setQuestionScores] = useState<SoloQuestionScoreBreakdown[]>([]);
  const [questionPerformances, setQuestionPerformances] = useState<SoloQuestionPerformance[]>([]);
  const [questionStartTime, setQuestionStartTime] = useState<number | null>(null);
  const [soloStreak, setSoloStreak] = useState(0);
  const [missionSummary, setMissionSummary] = useState<SoloMissionSummary | null>(null);
  const [topicSummary, setTopicSummary] = useState<TopicSummary | null>(null);
  const [particles, setParticles] = useState<Omit<RewardParticleProps, 'onComplete'>[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputGuardRef = useRef(new QuestionInputGuard());
  const finalizationLockRef = useRef(false);
  const [answerSaveError, setAnswerSaveError] = useState<string | null>(null);
  const [draftStored, setDraftStored] = useState(false);
  const [answerRecoveryEnabled, setAnswerRecoveryEnabled] = useState(false);
  const [connectionAvailable, setConnectionAvailable] = useState(() => navigator.onLine);
  const [inputCoolingDown, setInputCoolingDown] = useState(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceOnce = (action: () => void) => {
    if (!inputGuardRef.current.advance()) return;
    setInputCoolingDown(true);
    cooldownTimerRef.current = setTimeout(() => setInputCoolingDown(false), 500);
    action();
  };
  useEffect(() => () => { if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current); }, []);
  const [activeAssignment, setActiveAssignment] = useState<StudentAssignmentTask | null>(null);
  const [pendingAssignments, setPendingAssignments] = useState<StudentAssignmentTask[]>([]);
  const [preferredAssignmentId, setPreferredAssignmentId] = useState<string | null>(initialAssignment?.assignment_id ?? null);
  const [hasDeferredAssignments, setHasDeferredAssignments] = useState(false);
  const [isAssignmentLate, setIsAssignmentLate] = useState(false);
  const [lastCompletedAssignment, setLastCompletedAssignment] = useState<StudentAssignmentTask | null>(null);
  const [assignmentStartTime, setAssignmentStartTime] = useState<number | null>(null);
  const [assignmentSubmissionState, setAssignmentSubmissionState] = useState<'idle' | 'finalizing' | 'failed' | 'submitted'>('idle');
  const [assignmentSubmissionError, setAssignmentSubmissionError] = useState<string | null>(null);
  const [nextAction, setNextAction] = useState<(() => void) | null>(null);
  const [nextActionLabel, setNextActionLabel] = useState<string>('');
  const [freeformAnswer, setFreeformAnswer] = useState('');
  const [assignmentAnswerReviewStatus, setAssignmentAnswerReviewStatus] = useState<AssignmentAnswerReviewStatus>(null);
  const [assignmentPendingReviews, setAssignmentPendingReviews] = useState(0);
  const [assignmentAnsweredCount, setAssignmentAnsweredCount] = useState(0);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedMission, setSelectedMission] = useState<QuestMission | null>(null);
  const [launchMission, setLaunchMission] = useState<QuestMission | null>(null);
  const [missionChestResult, setMissionChestResult] = useState<QuestChestResult | null>(null);
  const [availableMissions, setAvailableMissions] = useState<QuestMission[]>([]);
  const [missionsLoading, setMissionsLoading] = useState(false);
  const [missionsError, setMissionsError] = useState<string | null>(null);
  const [selectedMissionZone, setSelectedMissionZone] = useState<string | null>(null);
  const [missionSearchQuery, setMissionSearchQuery] = useState('');
  const [missionDifficultyFilter, setMissionDifficultyFilter] = useState<MissionDifficultyFilter>('all');
  const [missionTypeFilter, setMissionTypeFilter] = useState<MissionTypeFilter>('all');
  const [missionStatusFilter, setMissionStatusFilter] = useState<MissionStatusFilter>('all');
  const [missionSortMode, setMissionSortMode] = useState<MissionSortMode>('smart');
  const [showMissionFilters, setShowMissionFilters] = useState(false);
  const [showMissionCompleteOverlay, setShowMissionCompleteOverlay] = useState(false);
  const [completionStartLevel, setCompletionStartLevel] = useState<number | null>(null);
  const [ftueTrainingEligible, setFtueTrainingEligible] = useState(false);
  const [trainingQuestionIndex, setTrainingQuestionIndex] = useState(0);
  const [trainingSelectedOption, setTrainingSelectedOption] = useState<string | null>(null);
  const [trainingAnswered, setTrainingAnswered] = useState(false);
  const [trainingCorrectCount, setTrainingCorrectCount] = useState(0);
  const [completionFinalProfile, setCompletionFinalProfile] = useState<{ xp: number; coins: number; level: number; gemstones: number; xp_status?: XpStatus } | null>(null);
  const trainingStartedRef = useRef(false);
  const assignmentLoadRef = useRef<AbortController | null>(null);
  const [assignmentLoadError, setAssignmentLoadError] = useState<string | null>(null);
  useEffect(() => () => { assignmentLoadRef.current?.abort(); }, []);
  const firstMissionCompletionTrackedRef = useRef(false);
  const answerFeedbackRef = useRef<HTMLDivElement>(null);
  const missionZonesRef = useRef<HTMLDivElement>(null);
  const missionStagesRef = useRef<HTMLElement>(null);
  const canViewQuestionBank = viewerRole === 'teacher' || viewerRole === 'admin' || viewerRole === 'school_admin';

  const scrollToMissionStages = useCallback(() => {
    requestAnimationFrame(() => {
      missionStagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  // ── Fetch quest missions from DB ──
  const loadMissions = useCallback(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    setMissionsError(null);
    setMissionsLoading(true);

    const missionLoadTimeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error('Mission load timed out. Please retry.'));
      }, MISSION_LOAD_TIMEOUT_MS);
    });

    Promise.race([GameService.quest_get_missions(), missionLoadTimeout])
      .then((rows) => {
        if (cancelled) return;
        const missions: QuestMission[] = rows.map(r => ({
          id: r.id,
          subject: canonicalSubjectLabel(r.subject, 'Training Zone'),
          code: r.code,
          title: r.title,
          description: r.description,
          mission_type: r.mission_type,
          difficulty: (r.difficulty as SoloDifficulty) || 'medium',
          route_template: r.route_template || [],
          energy_cost: r.energy_cost,
          is_active: true,
          sort_order: r.sort_order,
          best_run: r.best_run,
          active_run_id: r.active_run_id,
          play_count: typeof r.play_count === 'number' ? r.play_count : Number(r.play_count ?? 0),
          questions_answered_count: typeof r.questions_answered_count === 'number' ? r.questions_answered_count : Number(r.questions_answered_count ?? 0),
          route_question_count: typeof r.route_question_count === 'number' ? r.route_question_count : Number(r.route_question_count ?? 0),
        }));
        setAvailableMissions(missions);
      })
      .catch((err) => {
        console.error('[QuestView] Failed to fetch missions:', err);
        if (cancelled) return;
        setAvailableMissions([]);
        setMissionsError(err instanceof Error ? err.message : 'Failed to load missions.');
      })
      .finally(() => {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (!cancelled) setMissionsLoading(false);
      });
    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, []);

  useEffect(() => {
    if (ftueTrainingEligible || (stage !== 'subject_selection' && !openMissionId)) {
      setMissionsLoading(false);
      return undefined;
    }
    const cleanup = loadMissions();
    return cleanup;
  }, [ftueTrainingEligible, stage, openMissionId, loadMissions]);

  useEffect(() => {
    const zones = Array.from(new Set(availableMissions.map((mission) => canonicalSubjectLabel(mission.subject, 'Training Zone'))));
    if (!zones.length) {
      setSelectedMissionZone(null);
      return;
    }
    setSelectedMissionZone((prev) => (prev && zones.includes(prev) ? prev : zones[0]));
  }, [availableMissions]);

  useEffect(() => {
    if (ftueTrainingEligible) return;
    if (!openMissionId) return;
    if (missionsLoading) return;
    const mission = availableMissions.find((candidate) => candidate.id === openMissionId);
    if (mission) {
      setSelectedMission(mission);
      setSelectedMissionZone(canonicalSubjectLabel(mission.subject, 'Training Zone'));
      setStage('mission_preview');
    } else if (availableMissions.length > 0) {
      brainsAlert('That mission is no longer available. Please pick another mission card.', 'info');
    }
    onOpenMissionHandled?.();
  }, [ftueTrainingEligible, openMissionId, missionsLoading, availableMissions, onOpenMissionHandled]);


  const beginFtueTrainingMission = useCallback(async () => {
    trainingStartedRef.current = true;
    const now = new Date().toISOString();
    setFtueTrainingEligible(true);
    setMode('ftue_training');
    setStage('ftue_training');
    setTrainingQuestionIndex(0);
    setTrainingSelectedOption(null);
    setTrainingAnswered(false);
    setTrainingCorrectCount(0);
    setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
    setMissionChestResult(null);
    setCompletionFinalProfile(null);
    setCompletionStartLevel(currentProfile?.level ?? null);

    await updateOnboardingState({
      metadata: {
        ftue_training_mission: {
          id: FTUE_TRAINING_MISSION_ID,
          status: 'started',
          started_at: now,
          last_question_index: 0,
        },
      },
    }, currentProfile?.id);

    await emitOnboardingEvent({
      event: 'training_mission_started',
      user_id: currentProfile?.id,
      step: 'mission_started',
      metadata: {
        mission_id: FTUE_TRAINING_MISSION_ID,
        question_count: TRAINING_QUESTIONS.length,
        reward: FTUE_TRAINING_REWARD,
      },
    });
  }, [currentProfile?.id, currentProfile?.level]);

  useEffect(() => {
    if (viewerRole !== 'student' || openMissionId || initialAssignment || trainingStartedRef.current) return;
    let cancelled = false;
    void getOnboardingState(currentProfile?.id).then((state) => {
      if (cancelled || trainingStartedRef.current) return;
      if (shouldLaunchFtueTrainingMission(state)) {
        const metadata = getTrainingMissionMetadata(state);
        if (metadata.last_question_index && metadata.last_question_index > 0) {
          setTrainingQuestionIndex(Math.min(metadata.last_question_index, TRAINING_QUESTIONS.length - 1));
        }
        void beginFtueTrainingMission();
      }
    });
    return () => { cancelled = true; };
  }, [beginFtueTrainingMission, currentProfile?.id, initialAssignment, openMissionId, viewerRole]);

  const missionExplorer = useMemo(() => {
    const filtered = availableMissions.filter((mission) => {
      if (!missionMatchesSearch(mission, missionSearchQuery)) return false;
      if (missionDifficultyFilter !== 'all' && mission.difficulty !== missionDifficultyFilter) return false;
      if (missionTypeFilter !== 'all' && mission.mission_type !== missionTypeFilter) return false;
      if (!missionMatchesStatus(mission, missionStatusFilter)) return false;
      return true;
    });
    const grouped = sortMissions(filtered, missionSortMode).reduce<Record<string, QuestMission[]>>((acc, mission) => {
      const zone = canonicalSubjectLabel(mission.subject, 'Training Zone');
      if (!acc[zone]) acc[zone] = [];
      acc[zone].push(mission);
      return acc;
    }, {});
    return {
      filtered,
      grouped,
      zoneEntries: Object.entries(grouped),
      hasActiveFilters: Boolean(missionSearchQuery.trim())
        || missionDifficultyFilter !== 'all'
        || missionTypeFilter !== 'all'
        || missionStatusFilter !== 'all'
        || missionSortMode !== 'smart',
    };
  }, [availableMissions, missionDifficultyFilter, missionSearchQuery, missionSortMode, missionStatusFilter, missionTypeFilter]);

  const missionSmartSuggestions = useMemo(() => {
    const suggestions: Array<{ label: string; action: () => void; active: boolean }> = [];
    if (availableMissions.some((mission) => mission.active_run_id)) {
      suggestions.push({
        label: 'Resume missions',
        active: missionStatusFilter === 'in_progress',
        action: () => setMissionStatusFilter('in_progress'),
      });
    }
    if (availableMissions.some((mission) => !mission.best_run && !mission.active_run_id)) {
      suggestions.push({
        label: 'New missions',
        active: missionStatusFilter === 'unplayed',
        action: () => setMissionStatusFilter('unplayed'),
      });
    }
    if (availableMissions.some((mission) => mission.mission_type === 'daily')) {
      suggestions.push({
        label: 'Daily missions',
        active: missionTypeFilter === 'daily',
        action: () => setMissionTypeFilter('daily'),
      });
    }
    if (availableMissions.some((mission) => mission.mission_type === 'risk')) {
      suggestions.push({
        label: 'Risk runs',
        active: missionTypeFilter === 'risk',
        action: () => setMissionTypeFilter('risk'),
      });
    }
    suggestions.push({
      label: 'Quick wins',
      active: missionDifficultyFilter === 'easy',
      action: () => setMissionDifficultyFilter('easy'),
    });
    return suggestions;
  }, [availableMissions, missionDifficultyFilter, missionStatusFilter, missionTypeFilter]);

  const resetMissionFilters = useCallback(() => {
    setMissionSearchQuery('');
    setMissionDifficultyFilter('all');
    setMissionTypeFilter('all');
    setMissionStatusFilter('all');
    setMissionSortMode('smart');
  }, []);

  const resolveDifficulty = (questionLike: Question | TeacherQuestion): SoloDifficulty => {
    const difficultyValue = (questionLike as TeacherQuestion).difficulty ?? (questionLike as Question).difficulty;
    if (typeof difficultyValue === 'number') {
      if (difficultyValue >= 3) return 'hard';
      if (difficultyValue >= 2) return 'medium';
      return 'easy';
    }
    return normalizeDifficulty(difficultyValue ?? null);
  };

  const resolveTimeLimit = (questionLike: Question | TeacherQuestion): number => {
    const raw =
      (questionLike as TeacherQuestion).time_limit ??
      (questionLike as any)?.time_limit_seconds ??
      (questionLike as any)?.time_limit ??
      0;
    const parsed = typeof raw === 'string' ? parseInt(raw, 10) : Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    return 40;
  };

  const computeMissionDifficulty = (performances: SoloQuestionPerformance[]): SoloDifficulty => {
    const weights: Record<SoloDifficulty, number> = { easy: 1, medium: 2, hard: 3 };
    const maxWeight = performances.reduce((current, item) => {
      return Math.max(current, weights[item.difficulty]);
    }, 1);
    if (maxWeight >= 3) return 'hard';
    if (maxWeight === 2) return 'medium';
    return 'easy';
  };

  const computeAnswerTime = (timeLimitSeconds: number): number => {
    if (!questionStartTime) {
      return timeLimitSeconds;
    }
    const elapsed = (Date.now() - questionStartTime) / 1000;
    if (!Number.isFinite(elapsed) || elapsed < 0) {
      return timeLimitSeconds;
    }
    return Math.max(0, elapsed);
  };

  const finalizeMission = (
    scores: SoloQuestionScoreBreakdown[],
    performances: SoloQuestionPerformance[],
    branchId: string,
    topicId: string
  ) => {
    if (!scores.length || !performances.length || missionSummary) {
      return;
    }

    const missionScore = calculateMissionScore(scores);
    const missionDifficulty = computeMissionDifficulty(performances);
    const summary = buildMissionSummary(topicId, branchId, missionDifficulty, performances, missionScore);

    setMissionSummary(summary);
    const updatedTopic = recordMissionSummary(summary);
    setTopicSummary(updatedTopic);

    const reward = getMilestoneReward('missionCompleted');
    if (reward.xp || reward.coins) {
      onGrantReward({ xp: reward.xp, coins: reward.coins });
    }
  };

  const applyQuestionTelemetry = (
    questionLike: Question | TeacherQuestion,
    wasCorrect: boolean,
    response: AnswerResponse
  ) => {
    const difficulty = resolveDifficulty(questionLike);
    const timeLimitSeconds = resolveTimeLimit(questionLike);
    const answerTimeSeconds = computeAnswerTime(timeLimitSeconds);
    const topicId = selectedSubject?.id || questionLike.subject || 'unknown_topic';
    const branchId = selectedSubject?.id || questionLike.subject || 'unknown_branch';
    const streakCount = wasCorrect ? soloStreak + 1 : 0;

    const scoreBreakdown = calculateSoloQuestionScore({
      difficulty,
      answerTimeSeconds,
      timeLimitSeconds,
      streakCount,
      wasCorrect,
    });

    response.score = scoreBreakdown.total;

    const performance: SoloQuestionPerformance = {
      topicId,
      branchId,
      difficulty,
      timeLimitSeconds,
      answerTimeSeconds,
      wasCorrect,
      timestamp: new Date().toISOString(),
    };

    const updatedScores = [...questionScores, scoreBreakdown];
    const updatedPerformances = [...questionPerformances, performance];

    setQuestionScores(updatedScores);
    setQuestionPerformances(updatedPerformances);
    setSoloStreak(streakCount);

    if (selectedSubject?.id) {
      recordSoloQuestion(performance);
    }

    return {
      updatedScores,
      updatedPerformances,
      branchId,
      topicId,
      scoreBreakdown,
    };
  };

  // Load subjects and go directly to selection (unified flow)
  const loadSubjects = async () => {
    if (ftueTrainingEligible) {
      setStage('ftue_training');
      return;
    }

    if (activeAssignment && !hasDeferredAssignments) {
      setMode('assignment');
      setStage('assignment_blocked');
      return;
    }

    setStage('loading');
    setQuestionBankLoading(true);
    setQuestionBankError(null);
    
    try {
      // Load regular practice subjects
      const data = await GameService.mcq_subjects_list();
      setSubjects(data);
      
      // Load REAL student progress WITH DIFFICULTY BREAKDOWN
      // Add timeout to prevent infinite loading if the query hangs
      let studentProgress: Awaited<ReturnType<typeof GameService.get_student_subject_progress_with_difficulty>> = [];
      try {
        const progressPromise = GameService.get_student_subject_progress_with_difficulty(data);
        const timeoutPromise = new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Progress fetch timeout')), 10000)
        );
        studentProgress = await Promise.race([progressPromise, timeoutPromise]);
      } catch (progressError) {
        console.warn('[QuestView] Failed to load student progress, using defaults:', progressError);
        // Continue with empty progress - user can still practice
      }
      
      // Map to SubjectProgress format with REAL difficulty data
      const realProgress: SubjectProgress[] = data.map(subject => {
        const progress = studentProgress.find(p => p.id === subject.id);
        const difficulties = progress?.difficulties || {
          easy: { total: 0, completed: 0 },
          medium: { total: 0, completed: 0 },
          hard: { total: 0, completed: 0 }
        };
        
        // Use real difficulty breakdown from database
        return {
          id: subject.id,
          name: subject.name,
          easy: { 
            total: difficulties.easy.total, 
            completed: difficulties.easy.completed,
            answeredWithRewards: difficulties.easy.completed,
            newLeft: Math.max(0, difficulties.easy.total - difficulties.easy.completed)
          },
          medium: { 
            total: difficulties.medium.total, 
            completed: difficulties.medium.completed,
            answeredWithRewards: difficulties.medium.completed,
            newLeft: Math.max(0, difficulties.medium.total - difficulties.medium.completed)
          },
          hard: { 
            total: difficulties.hard.total, 
            completed: difficulties.hard.completed,
            answeredWithRewards: difficulties.hard.completed,
            newLeft: Math.max(0, difficulties.hard.total - difficulties.hard.completed)
          }
        };
      });
      
      setSubjectProgress(realProgress);

      // The question browser loads compact topic counts, then bounded pages on demand.
      setPublicQuestions([]);
      setQuestionBankError(null);
      setStage('subject_selection');
    } catch (error) {
      console.error('Error loading subjects:', error);
      setPublicQuestions([]);
      setQuestionBankError('Unable to load subjects or question bank.');
      setStage('subject_selection');
    } finally {
      setQuestionBankLoading(false);
    }
  };
  
  const handleParticleComplete = (id: string) => {
      setParticles(current => current.filter(p => p.id !== id));
  };

  const spawnRewardParticles = useCallback((
    startRect: DOMRect,
    deltas: { xp?: number; coins?: number; gemstones?: number },
    options: { playCollectSound?: boolean } = {}
  ) => {
    const { playCollectSound = true } = options;
    const newParticles: Omit<RewardParticleProps, 'onComplete'>[] = [];
    const timestamp = Date.now();

    if ((deltas.xp ?? 0) > 0) {
      for (let i = 0; i < 5; i += 1) {
        newParticles.push({ id: `xp_${timestamp}_${i}_${Math.random().toString(36).slice(2)}`, type: 'xp', startRect });
      }
    }
    if ((deltas.coins ?? 0) > 0) {
      for (let i = 0; i < 5; i += 1) {
        newParticles.push({ id: `coin_${timestamp}_${i}_${Math.random().toString(36).slice(2)}`, type: 'coin', startRect });
      }
    }
    const gemstoneCount = deltas.gemstones ?? 0;
    if (gemstoneCount > 0) {
      const particleCount = Math.min(3, gemstoneCount);
      for (let i = 0; i < particleCount; i += 1) {
        newParticles.push({ id: `gem_${timestamp}_${i}_${Math.random().toString(36).slice(2)}`, type: 'gem', startRect });
      }
    }

    if (newParticles.length === 0) return;
    if (playCollectSound) audioService.play('collect');
    setParticles((current) => [...current, ...newParticles]);
  }, []);

  const normalizeAssignmentQuestion = (question: TeacherQuestion): TeacherQuestion => {
    const rawOptions = (question as any).options;
    const normalizeOptions = (): (string | QuestionOption)[] => {
      if (Array.isArray(rawOptions)) {
        return rawOptions.map((value) => {
          if (value == null) return '';
          // Preserve QuestionOption objects with image_url
          if (typeof value === 'object' && value !== null && 'text' in value) {
            return {
              text: String((value as any).text || ''),
              image_url: (value as any).image_url || undefined
            } as QuestionOption;
          }
          return String(value);
        });
      }

      if (typeof rawOptions === 'string') {
        try {
          const parsed = JSON.parse(rawOptions);
          if (Array.isArray(parsed)) {
            return parsed.map((value) => {
              if (value == null) return '';
              // Preserve QuestionOption objects with image_url
              if (typeof value === 'object' && value !== null && 'text' in value) {
                return {
                  text: String((value as any).text || ''),
                  image_url: (value as any).image_url || undefined
                } as QuestionOption;
              }
              return String(value);
            });
          }
        } catch (error) {
          // Ignore JSON parse failures and fall back to defaults
        }
      }

      if (rawOptions && typeof rawOptions === 'object') {
        const values = Object.values(rawOptions as Record<string, unknown>)
          .map((value) => {
            if (value == null) return '';
            // Preserve QuestionOption objects with image_url
            if (typeof value === 'object' && value !== null && 'text' in value) {
              return {
                text: String((value as any).text || ''),
                image_url: (value as any).image_url || undefined
              } as QuestionOption;
            }
            return String(value);
          });
        if (values.length) {
          return values;
        }
      }

      if (question.question_type === 'true_false') {
        return ['True', 'False'];
      }

      return [];
    };

    const resolvedTimeLimitRaw = (question as any).time_limit ?? (question as any).time_limit_seconds;
    const numericTimeLimit = typeof resolvedTimeLimitRaw === 'number' ? resolvedTimeLimitRaw : Number(resolvedTimeLimitRaw);
    const resolvedTimeLimit = Number.isFinite(numericTimeLimit) && numericTimeLimit > 0 ? numericTimeLimit : 30;

    const resolvedPointsRaw = (question as any).points;
    const numericPoints = typeof resolvedPointsRaw === 'number' ? resolvedPointsRaw : Number(resolvedPointsRaw);
    const resolvedPoints = Number.isFinite(numericPoints) && numericPoints >= 0 ? numericPoints : 10;

    return {
      ...question,
      topic_name: question.topic_name || question.topic || 'General',
      options: normalizeOptions(),
      time_limit: resolvedTimeLimit,
      points: resolvedPoints,
    };
  };

  const applyAssignmentState = (assignment: StudentAssignmentTask) => {
    // Check if assignment is past due (but still allow completion)
    const isExpired = (() => {
      if (!assignment.due_at) return false;
      const dueTimestamp = new Date(assignment.due_at).getTime();
      return Number.isFinite(dueTimestamp) && dueTimestamp < Date.now();
    })();

    // Log expiration status for debugging
    if (isExpired) {
      console.log('[QuestView] Assignment is past due, but still allowing completion:', assignment.due_at);
    }

    // REMOVED: Previously we would skip expired assignments and go to practice mode
    // Now we show the assignment regardless, as students should complete mandatory work even if late

    const normalizedQuestions = (assignment.questions || []).map(normalizeAssignmentQuestion);
    if (currentProfile?.id) {
      for (const questionId of assignment.answered_question_ids || []) {
        clearAssignmentDraft(assignmentDraftStorage(), currentProfile.id, assignment.assignment_id, questionId);
        clearTypingDraft(assignmentDraftStorage(), currentProfile.id, assignment.assignment_id, questionId);
      }
    }

    setActiveAssignment({ ...assignment, questions: normalizedQuestions });
    setIsAssignmentLate(isExpired);
    setLastCompletedAssignment(null);
    setMode('assignment');
    setHasDeferredAssignments(false);
    setTeacherQuestions(normalizedQuestions);
    setSelectedSubject({
      id: assignment.subject_id || assignment.subject_name,
      name: assignment.subject_name,
      difficulty: 1,
    });
    setSelectedTopic(assignment.topic_name || assignment.topic || null);
    setStage('assignment_blocked');
    setCurrentQuestionIndex(0);
    setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
    setSelectedOption(null);
    setAnswerResponse(null);
    setNextAction(null);
    setNextActionLabel('');
    setQuestionScores([]);
    setQuestionPerformances([]);
    setMissionSummary(null);
    setTopicSummary(null);
    setAssignmentSubmissionState('idle');
    setAssignmentSubmissionError(null);
    setAssignmentAnswerReviewStatus(null);
    setAssignmentPendingReviews(Math.max(0, Number(assignment.resume_pending_review_count) || 0));
    setFreeformAnswer('');
    setAssignmentStartTime(null);
  };

  const hydrateAssignment = async (options: { showLoading?: boolean; preferredId?: string | null } = {}) => {
    if (trainingStartedRef.current) {
      console.log('[QuestView] Skipping assignment hydration because FTUE training owns this run');
      return;
    }

    assignmentLoadRef.current?.abort();
    const controller = new AbortController();
    assignmentLoadRef.current = controller;
    setAssignmentLoadError(null);
    const { showLoading = false } = options;
    if (showLoading) {
      setStage('loading');
    }
    try {
      console.log('[QuestView] Checking for active assignment...');

      const assignment = await boundedRead(
        signal => GameService.get_student_assignment_summaries(signal),
        15000, controller.signal,
      );
      if (controller.signal.aborted || assignmentLoadRef.current !== controller) return;
      if (trainingStartedRef.current) {
        console.log('[QuestView] Ignoring assignment hydration result because FTUE training started');
        return;
      }

      const assignments = Array.isArray(assignment) ? assignment : assignment ? [assignment] : [];
      setPendingAssignments(assignments);
      const preferredId = options.preferredId ?? preferredAssignmentId ?? initialAssignment?.assignment_id ?? null;
      const selectedAssignment = preferredId
        ? assignments.find((item) => item.assignment_id === preferredId) ?? assignments[0]
        : assignments[0];

      console.log('[QuestView] Active assignment result:', selectedAssignment ? {
        id: selectedAssignment.assignment_id,
        title: selectedAssignment.title,
        questions: selectedAssignment.questions?.length || 0
      } : 'null');

      if (selectedAssignment) {
        setPreferredAssignmentId(selectedAssignment.assignment_id);
        const detail = await boundedRead(
          signal => GameService.get_student_assignment_detail(selectedAssignment.assignment_id, signal),
          15000, controller.signal,
        );
        if (controller.signal.aborted || assignmentLoadRef.current !== controller || trainingStartedRef.current) return;
        applyAssignmentState({ ...selectedAssignment, ...detail,
          questions: detail.questions.map(normalizeAssignmentQuestion),
        });
      } else {
        console.log('[QuestView] No active assignment found, showing subject selection');
        setActiveAssignment(null);
        setTeacherQuestions([]);
        setSelectedSubject(null);
        setHasDeferredAssignments(false);
        if (mode === 'assignment') {
          setMode('practice');
        }
        await loadSubjects();
      }
    } catch (error) {
      console.error('[QuestView] Error loading assignment:', error);
      if (trainingStartedRef.current) {
        return;
      }
      if (controller.signal.aborted || assignmentLoadRef.current !== controller) return;
      setAssignmentLoadError('Your assignment could not be loaded. Retry to continue with your saved progress.');
      setStage('assignment_unavailable');
    }
  };

  const handleSelectAssignment = (assignment: StudentAssignmentTask) => {
    setPreferredAssignmentId(assignment.assignment_id);
    setHasDeferredAssignments(false);
    void hydrateAssignment({ showLoading: true, preferredId: assignment.assignment_id });
  };

  const handleDeferAssignment = async () => {
    setHasDeferredAssignments(true);
    setMode('practice');
    setSelectedSubject(null);
    setSelectedTopic(null);
    setSelectedDifficulty(null);
    setQuestions([]);
    setTeacherQuestions([]);
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setAnswerResponse(null);
    setQuestionScores([]);
    setQuestionPerformances([]);
    setSoloStreak(0);
    setMissionSummary(null);
    setTopicSummary(null);
    setQuestionStartTime(null);
    setNextAction(null);
    setNextActionLabel('');
    setFreeformAnswer('');
    setAssignmentAnswerReviewStatus(null);
    setAssignmentPendingReviews(0);
    await loadSubjects();
    setStage('subject_selection');
  };

  const clearMissionRunState = () => {
    setLaunchMission(null);
    setMissionChestResult(null);
    setShowMissionCompleteOverlay(false);
    setCompletionStartLevel(null);
  };

  const handleSubjectSelect = async (subject: SubjectData) => {
    setSelectedSubject(subject);
    setSelectedTopic(null);
    setStage('loading');
    
    try {
      // No fake "teacher quests" - the Free Practice section shows all available questions
      // Teacher-assigned work only comes from actual assignments (handled separately)
      setTeacherQuests([]);
      setStage('unified_subject_play');
    } catch (err) {
      console.error('Error loading subject:', err);
      setTeacherQuests([]);
      setStage('unified_subject_play');
    }
  };
  
  const handleQuestSelect = async (questId: string) => {
    if (!selectedSubject) return;

    setStage('loading');

    try {
      const mission = availableMissions.find((candidate) => candidate.id === questId);

      if (!mission) {
        brainsAlert('That mission is no longer available. Please pick another mission card.', 'info');
        setStage('unified_subject_play');
        return;
      }

      clearMissionRunState();
      setSelectedMission(mission);
      setStage('mission_preview');
    } catch (err) {
      console.error('Error selecting mission:', err);
      brainsAlert('Unable to open mission right now.', 'error');
      setStage('unified_subject_play');
    }
  };

  const handleUseQuestionSet = (questionIds: string[], subject: Subject, topic: string, loadedQuestions?: TeacherQuestion[]) => {
    const matchedSubject = subjects.find((s) => s.name === subject) || { id: subject, name: subject, difficulty: 1 };
    const selectedQuestions = (loadedQuestions || publicQuestions).filter((question) => questionIds.includes(question.id));

    if (selectedQuestions.length === 0) {
      brainsAlert('No questions available for this set yet.', 'info');
      return;
    }

    const selectedSubjectName = normalizeMissionSubject(matchedSubject.name);
    const normalizedTopic = topic.trim().toLowerCase();
    const normalizeMissionKey = (value?: string | null): string =>
      (value ?? '')
        .trim()
        .toLowerCase()
        .replace(/^csv upload:\s*/i, '')
        .replace(/\s+/g, ' ');

    const topicMissions = availableMissions.filter((mission) => {
      if (normalizeMissionSubject(mission.subject) !== selectedSubjectName) return false;
      const titleKey = normalizeMissionKey(mission.title);
      const codeKey = normalizeMissionKey(mission.code);
      const topicKey = normalizeMissionKey(normalizedTopic);
      return titleKey === topicKey || codeKey === topicKey || titleKey.includes(topicKey) || topicKey.includes(titleKey);
    });

    if (topicMissions.length === 0) {
      brainsAlert('No exact mission matches this set right now. Please pick that mission card directly.', 'info');
      return;
    }

    const extractPartNumber = (title: string): number => {
      const match = title.match(/\(part\s+(\d+)\)/i);
      return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
    };

    const countQuestionNodes = (mission: typeof availableMissions[number]): number =>
      mission.route_template.filter((node) => node.type === 'question' || node.type === 'elite_question').length;

    const topicMission = [...topicMissions].sort((a, b) => {
      const byQuestionCount = countQuestionNodes(b) - countQuestionNodes(a);
      if (byQuestionCount !== 0) return byQuestionCount;
      return extractPartNumber(a.title) - extractPartNumber(b.title);
    })[0];

    setSelectedSubject(matchedSubject);
    clearMissionRunState();
    setSelectedMission(topicMission);
    setStage('mission_preview');
  };

  const handleDifficultySelect = (difficulty: SoloDifficulty) => {
    if (!selectedSubject) return;
    
    inputGuardRef.current.reset();
    setMode('practice');
    setSelectedDifficulty(difficulty);
    setSelectedTopic(null);
    setStage('loading');
    setQuestionScores([]);
    setQuestionPerformances([]);
    setSoloStreak(0);
    setMissionSummary(null);
    setTopicSummary(null);
    setQuestionStartTime(null);
    setCompletionStartLevel(currentProfile?.level ?? null);
    
    // Load questions filtered by difficulty
    // TODO: Update API to accept difficulty parameter
    GameService.mcq_questions_get(selectedSubject.id, 5).then(data => {
      // Filter by difficulty if questions have difficulty property
      const filteredQuestions = data.filter(q => q.difficulty === difficulty);
      setQuestions(filteredQuestions.length > 0 ? filteredQuestions : data);
      setCurrentQuestionIndex(0);
      setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
      setSelectedOption(null);
      setAnswerResponse(null);
      setStage('in_progress');
      setQuestionStartTime(Date.now());
    });
  };

  const handleAssignmentBegin = () => {
    if (!activeAssignment || activeAssignment.delivery_mode === 'paper') return;
    inputGuardRef.current.reset();
    setAnswerSaveError(null);
    setHasDeferredAssignments(false);
    const assignmentQuestions = teacherQuestions.length
      ? teacherQuestions
      : activeAssignment.questions || [];
    if (!teacherQuestions.length && assignmentQuestions.length) {
      setTeacherQuestions(assignmentQuestions);
    }
    const answeredQuestionIds = new Set(activeAssignment.answered_question_ids || []);
    const firstUnansweredIndex = assignmentQuestions.findIndex(
      (question) => !answeredQuestionIds.has(question.id),
    );
    const resumeTimeMs = Math.max(0, Number(activeAssignment.resume_time_taken_ms) || 0);
    const resumedCorrect = Math.max(0, Number(activeAssignment.resume_correct_count) || 0);
    const resumedPendingReviews = Math.max(0, Number(activeAssignment.resume_pending_review_count) || 0);
    const resumedScore = Math.max(0, Number(activeAssignment.resume_score) || 0);

    setStage(firstUnansweredIndex === -1 && assignmentQuestions.length > 0 ? 'completed' : 'in_progress');
    setMode('assignment');
    setCurrentQuestionIndex(firstUnansweredIndex === -1 ? 0 : firstUnansweredIndex);
    setSelectedOption(null);
    setAnswerResponse(null);
    setFreeformAnswer('');
    setAssignmentAnswerReviewStatus(null);
    setAssignmentPendingReviews(resumedPendingReviews);
    setAssignmentAnsweredCount(Number(activeAssignment.resume_answered_count) || 0);
    setScore({
      correct: resumedCorrect,
      xp: resumedScore,
      coins: Math.floor(resumedScore / 2),
      gemstones: 0,
    });
    setQuestionScores([]);
    setQuestionPerformances([]);
    setSoloStreak(0);
    setMissionSummary(null);
    setTopicSummary(null);
    const now = Date.now();
    setCompletionStartLevel(currentProfile?.level ?? null);
    setAssignmentStartTime(now - resumeTimeMs);
    setQuestionStartTime(now);
  };

  useEffect(() => {
    if (stage !== 'in_progress') return;
    const activeQuestion = mode === 'practice' ? questions[currentQuestionIndex] : teacherQuestions[currentQuestionIndex];
    if (activeQuestion) {
      setQuestionStartTime(Date.now());
    }
  }, [stage, currentQuestionIndex, mode, questions, teacherQuestions]);

  useEffect(() => {
    const preferredId = initialAssignment?.assignment_id ?? null;
    if (preferredId) {
      setPreferredAssignmentId(preferredId);
    }
    hydrateAssignment({ showLoading: true, preferredId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAssignment?.assignment_id]);

  useEffect(() => {
    if (mode !== 'assignment' || stage !== 'in_progress' || !activeAssignment || !currentProfile?.id) return;
    const question = teacherQuestions[currentQuestionIndex];
    if (!question) return;
    const draft = readAssignmentDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, question.id);
    if (draft) {
      setSelectedOption(draft.answer);
      setFreeformAnswer(draft.answer);
      setDraftStored(true);
      setAnswerSaveError('Your previous answer is ready to retry.');
      setAnswerRecoveryEnabled(true);
      return;
    }
    // Text typed but not yet submitted survives an app switch, phone lock or page reload.
    if (question.question_type === 'short_answer') {
      const typed = readTypingDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, question.id);
      if (typed) setFreeformAnswer(typed);
    }
  }, [mode, stage, activeAssignment?.assignment_id, currentProfile?.id, currentQuestionIndex, teacherQuestions]);

  // Save short-answer text as the student types (debounced), scoped to account + assignment + question.
  const typingDraftTimerRef = useRef<number | null>(null);
  const persistTypingDraft = useCallback((text: string) => {
    if (mode !== 'assignment' || !activeAssignment?.assignment_id || !currentProfile?.id) return;
    const question = teacherQuestions[currentQuestionIndex];
    if (!question || question.question_type !== 'short_answer') return;
    if (typingDraftTimerRef.current) window.clearTimeout(typingDraftTimerRef.current);
    typingDraftTimerRef.current = window.setTimeout(() => {
      writeTypingDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, question.id, text);
    }, 400);
  }, [mode, activeAssignment?.assignment_id, currentProfile?.id, currentQuestionIndex, teacherQuestions]);
  useEffect(() => () => { if (typingDraftTimerRef.current) window.clearTimeout(typingDraftTimerRef.current); }, []);

  const finalizeAssignmentSubmission = useCallback(async () => {
    if (stage !== 'completed' || mode !== 'assignment' || !activeAssignment) {
      return;
    }

    if (finalizationLockRef.current) return;
    finalizationLockRef.current = true;
    const totalQuestions = teacherQuestions.length;
    const correctCount = score.correct;
    const incorrectCount = Math.max(0, totalQuestions - correctCount);
    const accuracyPercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    // Canonical assignment submit score should be raw earned assignment points.
    // score.xp holds assignment marks here; the server recomputes them from saved answers.
    const assignmentScoreRaw = Math.round(score.xp);
    const assignmentScore = Math.max(0, assignmentScoreRaw); // defensive fallback only (no semantic remap)
    const timeTakenSeconds = assignmentStartTime ? Math.max(0, Math.round((Date.now() - assignmentStartTime) / 1000)) : 0;

    if (currentProfile?.id) setAssignmentSubmissionIntent(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, true);
    setAssignmentSubmissionState('finalizing');
    setAssignmentSubmissionError(null);

    try {
      const submissionResult = await GameService.submit_assignment_result({
        assignmentId: activeAssignment.assignment_id,
        correct: correctCount,
        incorrect: incorrectCount,
        accuracy: accuracyPercent,
        score: assignmentScore,
        timeTakenSeconds,
      });

      if (assignmentScore !== assignmentScoreRaw) {
        console.info('[QuestView] Normalized assignment submit score to non-negative value.', {
          assignmentScoreRaw,
          assignmentScore,
        });
      }

      if (submissionResult.status === 'already_submitted') {
        console.info('[QuestView] Assignment was already submitted on retry. Treating as success.');
      } else {
        setAssignmentPendingReviews(submissionResult.pendingReviewCount ?? assignmentPendingReviews);
        setScore((current) => ({
          ...current,
          correct: submissionResult.correct ?? current.correct,
          xp: submissionResult.score ?? current.xp,
        }));
      }

      if (currentProfile?.id) setAssignmentSubmissionIntent(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, false);
      setAssignmentSubmissionState('submitted');
      setLastCompletedAssignment(activeAssignment);
      setActiveAssignment(null);
      // Achievements are ancillary; they must not delay a confirmed submission.
      void GameService.whoami().then((user) => user?.id
        ? GameService.check_assignment_achievements(user.id) : undefined
      ).catch((error) => console.warn('Failed to check assignment achievements:', error));
    } catch (error) {
      console.error('Failed to submit assignment result:', error);
      const message = error instanceof Error ? error.message : 'Submission failed. Please retry now.';
      setAssignmentSubmissionError(message);
      setAssignmentSubmissionState('failed');
    } finally {
      finalizationLockRef.current = false;
    }
  }, [
    stage,
    mode,
    activeAssignment,
    teacherQuestions.length,
    score.correct,
    score.xp,
    questionScores,
    assignmentStartTime,
    assignmentPendingReviews,
    currentProfile?.id,
  ]);

  useEffect(() => {
    if (stage !== 'completed' || mode !== 'assignment' || !activeAssignment || assignmentSubmissionState !== 'idle') {
      return;
    }
    void finalizeAssignmentSubmission();
  }, [stage, mode, activeAssignment, assignmentSubmissionState, finalizeAssignmentSubmission]);

  const handleExitQuest = useCallback(() => {
    // Once an assignment is confirmed submitted, the parent dashboard still holds
    // the pre-submit assignment snapshot until it is explicitly refreshed. Refresh
    // in the background before/while leaving so completed work disappears and
    // normal practice (or the next assignment) is immediately available.
    if (mode === 'assignment' && assignmentSubmissionState === 'submitted') {
      setPreferredAssignmentId(null);
      void Promise.resolve(refreshAssignment?.()).catch((error) => {
        console.warn('[QuestView] Assignment submitted but dashboard refresh failed:', error);
      });
    }
    onComplete();
  }, [assignmentSubmissionState, mode, onComplete, refreshAssignment]);

  const handleAnswerSubmit = async (option: string) => {
    if (answerResponse || assignmentAnswerReviewStatus || isSubmitting || !inputGuardRef.current.claim()) return;

    setSelectedOption(option);
    setAnswerSaveError(null);
    setAnswerRecoveryEnabled(false);
    setIsSubmitting(true);

    const spawnParticles = (response: AnswerResponse) => {
      if (!response.correct || !answerFeedbackRef.current) return;
      spawnRewardParticles(answerFeedbackRef.current.getBoundingClientRect(), response.deltas);
    };

    const afterAnswerCommon = (
      response: AnswerResponse,
      isLastQuestion: boolean,
      updatedScores: SoloQuestionScoreBreakdown[],
      updatedPerformances: SoloQuestionPerformance[],
      branchId: string,
      topicId: string,
      advanceFn: () => void
    ) => {
      inputGuardRef.current.finish(true);
      setAnswerResponse(response);

      if (response.correct) {
        audioService.play('correct');
      } else {
        audioService.play('wrong');
      }

      const hasRewards = response.deltas.xp > 0 || response.deltas.coins > 0 || (response.deltas.gemstones || 0) > 0;

      // Check if this is a duplicate answer (no rewards given)
      const isDuplicate = response.correct && !hasRewards;
      
      // Keep the server's explanation: a zero payout can mean a cap, not a repeat.

      onGrantReward(response.deltas, response.finalProfileValues);
      
      // Only spawn particles if rewards were actually given
      if (!isDuplicate) {
        spawnParticles(response);
      }

      setScore((prev) => ({
        correct: prev.correct + (response.correct ? 1 : 0),
        xp: prev.xp + response.deltas.xp,
        coins: prev.coins + response.deltas.coins,
        gemstones: prev.gemstones + (response.deltas.gemstones || 0),
      }));

      setTimeout(() => {
        if (answerFeedbackRef.current) {
          answerFeedbackRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 80);

      const proceed = () => {
        setNextAction(null);
        setNextActionLabel('');
        if (isLastQuestion) {
          finalizeMission(updatedScores, updatedPerformances, branchId, topicId);
          audioService.play('tada');
          setStage('completed');
          setAnswerResponse(null);
        } else {
          advanceFn();
          setSelectedOption(null);
          setAnswerResponse(null);
          setQuestionStartTime(Date.now());
        }
      };

      setNextAction(() => () => advanceOnce(proceed));
      setNextActionLabel(isLastQuestion ? 'View results' : 'Next question');
    };

    if (mode === 'practice') {
      const currentQuestion = questions[currentQuestionIndex];
      if (!currentQuestion) {
        console.error('No question available for current index');
        inputGuardRef.current.finish(false);
        setIsSubmitting(false);
        return;
      }

      try {
        console.log('[Quest] Submitting answer for question:', currentQuestion.id);
        const response = await GameService.mcq_answer_submit(currentQuestion, option);
        console.log('[Quest] Answer response received:', { 
          correct: response.correct, 
          deltas: response.deltas,
          finalProfileValues: response.finalProfileValues 
        });

        const telemetry = applyQuestionTelemetry(currentQuestion, response.correct, response);

        const correctAnswerText = currentQuestion.correct_answer || '';
        const explanation = response.correct
          ? response.explanation || 'Correct!'
          : response.explanation || (correctAnswerText ? `Incorrect. The correct answer was ${correctAnswerText}.` : 'Incorrect.');
        response.explanation = explanation;

        setQuestionStartTime(null);

        if (telemetry) {
          afterAnswerCommon(
            response,
            currentQuestionIndex >= questions.length - 1,
            telemetry.updatedScores,
            telemetry.updatedPerformances,
            telemetry.branchId,
            telemetry.topicId,
            () => setCurrentQuestionIndex((prev) => prev + 1)
          );
        }
      } catch (error) {
        inputGuardRef.current.finish(false);
        console.error('[Quest] CRITICAL ERROR submitting answer:', error);
        const errorMsg = error instanceof Error ? error.message : String(error);
        
        // If it's a profile update error, it means rewards failed to save
        if (errorMsg.includes('profile') || errorMsg.includes('persist')) {
          brainsAlert('Your rewards could not be saved.\n\nPlease:\n1. Try again\n2. Refresh the page\n\nIf the problem persists, contact your teacher.', 'error');
        } else {
          brainsAlert('Unable to submit your answer. Please try again.', 'error');
        }
        setSelectedOption(null);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      const currentQuestion = teacherQuestions[currentQuestionIndex];
      if (!currentQuestion) {
        console.error('No teacher question available for current index');
        inputGuardRef.current.finish(false);
        setIsSubmitting(false);
        return;
      }

      try {
        if (mode === 'assignment' && activeAssignment?.assignment_id) {
          const previousDraft = currentProfile?.id
            ? readAssignmentDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, currentQuestion.id)
            : null;
          const draft = previousDraft || { answer: option, timeTakenMs: questionStartTime ? Date.now() - questionStartTime : 0, savedAt: Date.now() };
          setSelectedOption(draft.answer);
          setDraftStored(Boolean(currentProfile?.id && writeAssignmentDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, currentQuestion.id, draft)));
          const grading = await GameService.submit_assignment_answer({
            assignmentId: activeAssignment.assignment_id,
            questionId: currentQuestion.id,
            questionText: currentQuestion.question_text,
            correctAnswer: currentQuestion.correct_answer || '',
            studentAnswer: draft.answer,
            isCorrect: false,
            timeTakenMs: draft.timeTakenMs,
          });
          inputGuardRef.current.finish(true);
          if (currentProfile?.id) {
            clearAssignmentDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, currentQuestion.id);
            if (typingDraftTimerRef.current) window.clearTimeout(typingDraftTimerRef.current);
            clearTypingDraft(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id, currentQuestion.id);
          }
          setDraftStored(false);
          setAssignmentAnsweredCount((count) => count + 1);
          setSoloStreak((streak) => grading.isCorrect === true ? streak + 1 : 0);
          const pendingReview = grading.pendingReview || grading.isCorrect === null;
          const confirmedCorrect = grading.isCorrect === true;
          setAssignmentAnswerReviewStatus(pendingReview ? 'under_review' : confirmedCorrect ? 'correct' : 'incorrect');
          if (pendingReview) setAssignmentPendingReviews((current) => current + 1);
          if (confirmedCorrect) {
            setScore((current) => ({ ...current, correct: current.correct + 1, xp: current.xp + grading.pointsEarned }));
            audioService.play('correct');
          } else if (!pendingReview) {
            audioService.play('wrong');
          }
          setQuestionStartTime(null);
          const savedIds = new Set(activeAssignment.answered_question_ids || []);
          savedIds.add(currentQuestion.id);
          const nextIndex = teacherQuestions.findIndex((question, index) => index > currentQuestionIndex && !savedIds.has(question.id));
          const isLastQuestion = nextIndex < 0;
          const proceed = () => {
            setNextAction(null);
            setNextActionLabel('');
            setAssignmentAnswerReviewStatus(null);
            setFreeformAnswer('');
            setSelectedOption(null);
            if (isLastQuestion) {
              audioService.play('tada');
              setStage('completed');
            } else {
              setCurrentQuestionIndex(nextIndex);
              setQuestionStartTime(Date.now());
            }
          };
          setNextAction(() => () => advanceOnce(proceed));
          setNextActionLabel(isLastQuestion ? 'View results' : 'Next question');
          return;
        }

        const result = await GameService.submit_question_answer(
          currentQuestion.id,
          option,
          undefined,
          undefined
        );

        const response: AnswerResponse = {
          correct: result.is_correct,
          deltas: {
            xp: result.points_earned,
            coins: result.coins_earned ?? (result.is_correct ? Math.floor(result.points_earned / 2) : 0),
            gemstones: 0,
          },
          finalProfileValues: result.final_profile_values,
          explanation: result.is_correct
            ? currentQuestion.explanation || 'Correct!'
            : `Incorrect. ${currentQuestion.explanation || 'The correct answer was ' + currentQuestion.correct_answer}`,
        };

        const telemetry = applyQuestionTelemetry(currentQuestion, response.correct, response);
        setQuestionStartTime(null);

        if (telemetry) {
          afterAnswerCommon(
            response,
            currentQuestionIndex >= teacherQuestions.length - 1,
            telemetry.updatedScores,
            telemetry.updatedPerformances,
            telemetry.branchId,
            telemetry.topicId,
            () => setCurrentQuestionIndex((prev) => prev + 1)
          );
        }
      } catch (error) {
        console.error('Error submitting teacher answer:', error);
        inputGuardRef.current.finish(false);
        if (mode === 'assignment') {
          setAnswerSaveError(error instanceof Error ? error.message : 'Could not save. Please retry.');
          setAnswerRecoveryEnabled(isTransientAssignmentError(error));
        } else {
          brainsAlert('Unable to submit answer. Please try again.', 'error');
          setSelectedOption(null);
        }
      } finally {
        setIsSubmitting(false);
      }
    }
  };


  const recoverAnswerRef = useRef(handleAnswerSubmit);
  recoverAnswerRef.current = handleAnswerSubmit;
  const recoveryStateRef = useRef({ mode, answerSaveError, answerRecoveryEnabled, isSubmitting, selectedOption });
  recoveryStateRef.current = { mode, answerSaveError, answerRecoveryEnabled, isSubmitting, selectedOption };
  // Automatic retries back off (about 15s, 30s, 60s, then every 2 min, with a
  // little jitter) so a class of devices does not keep hitting a struggling
  // database in lockstep. Coming back online still retries at once.
  const answerRetryRef = useRef({ attempts: 0, nextAt: 0 });
  useEffect(() => {
    if (!answerSaveError) {
      answerRetryRef.current = { attempts: 0, nextAt: 0 };
    } else if (answerRetryRef.current.nextAt === 0) {
      // First automatic retry waits ~15s, as before.
      answerRetryRef.current = { attempts: 0, nextAt: Date.now() + 15000 + Math.floor(Math.random() * 5000) };
    }
  }, [answerSaveError]);
  useEffect(() => {
    const recover = (event?: Event) => {
      setConnectionAvailable(navigator.onLine);
      const state = recoveryStateRef.current;
      if (navigator.onLine && state.mode === 'assignment' && state.answerSaveError && state.answerRecoveryEnabled && !state.isSubmitting && state.selectedOption !== null) {
        const retry = answerRetryRef.current;
        const now = Date.now();
        if (event?.type !== 'online' && now < retry.nextAt) return;
        const delayMs = Math.min(15000 * 2 ** (retry.attempts + 1), 120000) + Math.floor(Math.random() * 5000);
        answerRetryRef.current = { attempts: retry.attempts + 1, nextAt: now + delayMs };
        void recoverAnswerRef.current(state.selectedOption);
      }
    };
    const offline = () => setConnectionAvailable(false);
    window.addEventListener('online', recover); window.addEventListener('offline', offline);
    const timer = window.setInterval(() => recover(), 5000);
    return () => { window.removeEventListener('online', recover); window.removeEventListener('offline', offline); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (stage === 'assignment_blocked' && activeAssignment && currentProfile?.id && hasAssignmentSubmissionIntent(assignmentDraftStorage(), currentProfile.id, activeAssignment.assignment_id)) {
      handleAssignmentBegin();
    }
  }, [stage, activeAssignment?.assignment_id, currentProfile?.id]);

  const handleTrainingAnswer = async (option: string, startRect?: DOMRect) => {
    if (trainingAnswered) return;

    const question = TRAINING_QUESTIONS[trainingQuestionIndex];
    const correct = option === question.correct;
    setTrainingSelectedOption(option);
    setTrainingAnswered(true);
    audioService.play(correct ? 'correct' : 'wrong');
    if (correct) {
      setTrainingCorrectCount((prev) => prev + 1);
      if (startRect) {
        spawnRewardParticles(startRect, {
          xp: Math.ceil(FTUE_TRAINING_REWARD.xp / TRAINING_QUESTIONS.length),
          coins: Math.ceil(FTUE_TRAINING_REWARD.coins / TRAINING_QUESTIONS.length),
        });
      }
    }

    await updateOnboardingState({
      metadata: {
        ftue_training_mission: {
          id: FTUE_TRAINING_MISSION_ID,
          status: 'started',
          started_at: getTrainingMissionMetadata(await getOnboardingState(currentProfile?.id)).started_at ?? new Date().toISOString(),
          last_question_index: trainingQuestionIndex,
        },
      },
    }, currentProfile?.id);

    await emitOnboardingEvent({
      event: 'training_question_answered',
      user_id: currentProfile?.id,
      step: 'mission_started',
      metadata: {
        mission_id: FTUE_TRAINING_MISSION_ID,
        question_id: question.id,
        question_index: trainingQuestionIndex,
        correct,
      },
    });
  };

  const completeFtueTraining = async () => {
    const now = new Date().toISOString();
    const finalCorrect = Math.min(trainingCorrectCount, TRAINING_QUESTIONS.length);

    let rewardResult: GameService.FtueTrainingRewardResult | null = null;
    try {
      rewardResult = await GameService.claim_ftue_training_reward();
      setCompletionFinalProfile(rewardResult.final_profile_values);
      onGrantReward(rewardResult.deltas, rewardResult.final_profile_values);
    } catch (error) {
      console.error('[QuestView] Failed to claim FTUE training reward:', error);
      brainsAlert('Starter reward could not be saved. Please try finishing the mission again.', 'error');
      return;
    }

    setScore({
      correct: finalCorrect,
      xp: rewardResult.deltas.xp,
      coins: rewardResult.deltas.coins,
      gemstones: rewardResult.deltas.gemstones || 0,
    });
    setStage('completed');
    setMissionSummary(null);
    setMissionChestResult(null);
    setShowMissionCompleteOverlay(true);
    audioService.play('level_up');
    window.setTimeout(() => audioService.play('tada'), 350);

    await emitOnboardingEvent({
      event: 'training_mission_completed',
      user_id: currentProfile?.id,
      step: 'reward_reveal',
      metadata: {
        mission_id: FTUE_TRAINING_MISSION_ID,
        question_count: TRAINING_QUESTIONS.length,
        reward: rewardResult.deltas,
      },
    });

    await markOnboardingStepComplete('mission_started', {
      nextStep: 'reward_reveal',
      firstValueStarted: true,
      metadata: {
        ftue_training_mission: {
          id: FTUE_TRAINING_MISSION_ID,
          status: 'completed',
          completed_at: now,
          last_question_index: TRAINING_QUESTIONS.length - 1,
        },
      },
    }, currentProfile?.id);

    await markOnboardingStepComplete('reward_reveal', {
      nextStep: 'complete',
      firstValueCompleted: true,
      completeCoreFtue: true,
      metadata: {
        ftue_training_mission: {
          id: FTUE_TRAINING_MISSION_ID,
          status: 'completed',
          completed_at: now,
          last_question_index: TRAINING_QUESTIONS.length - 1,
        },
      },
    }, currentProfile?.id);
  };

  const handleTrainingContinue = () => {
    if (!trainingAnswered) return;
    const isLast = trainingQuestionIndex >= TRAINING_QUESTIONS.length - 1;
    if (isLast) {
      void completeFtueTraining();
      return;
    }
    setTrainingQuestionIndex((prev) => prev + 1);
    setTrainingSelectedOption(null);
    setTrainingAnswered(false);
  };

  const handleSkipTraining = async () => {
    const now = new Date().toISOString();
    setFtueTrainingEligible(false);
    await emitOnboardingEvent({
      event: 'training_mission_skipped',
      user_id: currentProfile?.id,
      step: 'mission_started',
      metadata: { mission_id: FTUE_TRAINING_MISSION_ID, question_index: trainingQuestionIndex },
    });
    await markOnboardingStepComplete('mission_started', {
      nextStep: 'complete',
      completeCoreFtue: true,
      metadata: {
        skipped: true,
        skipped_at_step: 'ftue_training_mission',
        ftue_training_mission: {
          id: FTUE_TRAINING_MISSION_ID,
          status: 'skipped',
          skipped_at: now,
          last_question_index: trainingQuestionIndex,
        },
      },
    }, currentProfile?.id);
    onComplete();
  };

  const renderFtueTraining = () => {
    const question = TRAINING_QUESTIONS[trainingQuestionIndex];
    const correct = trainingSelectedOption === question.correct;

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {createPortal(
          particles.map(p => <RewardParticle key={p.id} {...p} onComplete={handleParticleComplete} />),
          document.body
        )}
        <div className="rounded-3xl border border-cyan-300/25 bg-slate-950/70 p-5 shadow-[0_0_36px_rgba(34,211,238,0.14)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.25em] text-cyan-200">Starter Assignment</p>
              <h1 className="mt-2 font-heading text-3xl text-white">First Signal: Mixed Skills</h1>
              <p className="mt-2 text-sm text-slate-300">Three real warm-up questions in mission style. Finish them to claim enough XP to pass Level 1.</p>
            </div>
            <button
              type="button"
              onClick={() => { void handleSkipTraining(); }}
              className="rounded-2xl border border-white/10 px-4 py-2 text-sm font-bold text-slate-300 transition hover:border-cyan-300/40 hover:text-white"
            >
              Skip FTUE
            </button>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-cyan-300/25 bg-cyan-300/10 p-3">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-200">Questions</p>
              <p className="mt-1 text-lg font-black text-white">{TRAINING_QUESTIONS.length} quick checks</p>
            </div>
            <div className="rounded-2xl border border-amber-300/25 bg-amber-300/10 p-3">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-200">Reward</p>
              <p className="mt-1 text-lg font-black text-white">+{FTUE_TRAINING_REWARD.xp} XP · +{FTUE_TRAINING_REWARD.coins} coins</p>
            </div>
            <div className="rounded-2xl border border-fuchsia-300/25 bg-fuchsia-300/10 p-3">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-fuchsia-200">Unlock</p>
              <p className="mt-1 text-lg font-black text-white">Level 2 ready</p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2" aria-label={`Training question ${trainingQuestionIndex + 1} of ${TRAINING_QUESTIONS.length}`}>
            {TRAINING_QUESTIONS.map((item, index) => (
              <div key={item.id} className={`h-2 rounded-full transition-all ${index <= trainingQuestionIndex ? 'w-10 bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.5)]' : 'w-4 bg-white/15'}`} />
            ))}
          </div>
        </div>
        <div className="card-glass p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-sm text-slate-400">Question {trainingQuestionIndex + 1} / {TRAINING_QUESTIONS.length}</p>
            <span className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-cyan-100">{question.subject}</span>
          </div>
          <h2 className="mt-3 text-2xl font-bold text-white">{question.prompt}</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {question.options.map((option) => {
              const selected = trainingSelectedOption === option;
              const isCorrectChoice = option === question.correct;
              const stateClass = !trainingAnswered
                ? 'border-cyan-500/40 bg-slate-800/70 hover:bg-slate-700/80'
                : isCorrectChoice
                  ? 'border-green-300 bg-green-500/25'
                  : selected
                    ? 'border-red-300 bg-red-500/25'
                    : 'border-slate-600 bg-slate-800/55 text-slate-300';
              return (
                <button
                  key={option}
                  type="button"
                  disabled={trainingAnswered}
                  onClick={(event) => { void handleTrainingAnswer(option, event.currentTarget.getBoundingClientRect()); }}
                  className={`min-h-24 rounded-2xl border p-4 text-left font-semibold text-white transition disabled:cursor-default ${stateClass}`}
                >
                  {option}
                </button>
              );
            })}
          </div>

          {trainingAnswered && (
            <div className={`mt-5 rounded-2xl border p-4 ${correct ? 'border-green-300/50 bg-green-500/10' : 'border-amber-300/50 bg-amber-500/10'}`}>
              <p className={`font-bold ${correct ? 'text-green-200' : 'text-amber-200'}`}>{correct ? 'Nice signal.' : 'Good practice.'}</p>
              {correct && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/40 bg-cyan-400/10 px-3 py-1 text-sm font-bold text-cyan-100">
                    <XPIcon className="h-4 w-4" />
                    +{Math.ceil(FTUE_TRAINING_REWARD.xp / TRAINING_QUESTIONS.length)} XP
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/10 px-3 py-1 text-sm font-bold text-amber-100">
                    <CoinIcon className="h-4 w-4" />
                    +{Math.ceil(FTUE_TRAINING_REWARD.coins / TRAINING_QUESTIONS.length)} coins
                  </span>
                </div>
              )}
              <p className="mt-3 text-sm text-slate-200">{question.explanation}</p>
              <button
                type="button"
                onClick={handleTrainingContinue}
                className="mt-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02]"
              >
                {trainingQuestionIndex >= TRAINING_QUESTIONS.length - 1 ? 'Claim starter chest' : 'Continue'} →
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-4 text-cyan-50">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-200/40 bg-cyan-300/15">◈</div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Byte</p>
              <p className="mt-1 text-sm font-semibold">{question.byteGuidance}</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSubjectSelection = () => (
    <div className="space-y-6">
      {pendingAssignments.length > 0 && (
        <div className="max-w-5xl mx-auto rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 shadow-[0_0_24px_rgba(251,191,36,0.18)]">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-200">Assignments pending</p>
              <p className="text-xs text-amber-100/80">
                {pendingAssignments.length} teacher assignment{pendingAssignments.length === 1 ? '' : 's'} waiting. You can keep questing now and return later.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHasDeferredAssignments(false);
                if (!activeAssignment) {
                  hydrateAssignment({ showLoading: true });
                  return;
                }
                setMode('assignment');
                setStage('assignment_blocked');
              }}
              className="rounded-xl border border-amber-300/60 bg-amber-500/20 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-amber-100 transition hover:border-amber-200/80 hover:bg-amber-500/30"
            >
              Review assignments
            </button>
          </div>
        </div>
      )}
      {canViewQuestionBank && (
        <>
          <div className="max-w-5xl mx-auto p-6 rounded-2xl bg-gradient-to-r from-slate-900/70 via-indigo-900/50 to-fuchsia-900/50 border border-cyan-400/30 shadow-[0_0_32px_rgba(34,211,238,0.18)]">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={visualAssets.mission.quickQuest}
                  alt="Quick Quest"
                  className="w-14 h-14 rounded-xl object-contain drop-shadow-[0_0_12px_rgba(34,211,238,0.4)]"
                  onError={(e) => { (e.target as HTMLImageElement).src = '/BRAINS-loader.webp'; }}
                />
                <div>
                  <h2 className="font-heading text-2xl text-white">Explore the Question Bank</h2>
                  <p className="text-sm text-slate-200">Browse the subjects and grade-level questions assigned by your school.</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm text-slate-200">
                <div className="card-glass p-3 border border-cyan-400/30 text-center">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Subjects</p>
                  <p className="font-heading text-xl text-white">
                    {subjects.length || '—'}
                  </p>
                </div>
                <div className="card-glass p-3 border border-indigo-400/30 text-center">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Topics</p>
                  <p className="font-heading text-xl text-white">
                    {'Browse below'}
                  </p>
                </div>
                <div className="card-glass p-3 border border-fuchsia-400/30 text-center">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Questions</p>
                  <p className="font-heading text-xl text-white">{subjectProgress.reduce((sum, subject) => sum + subject.easy.total + subject.medium.total + subject.hard.total, 0) || '—'}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-6xl mx-auto w-full">
            {questionBankLoading ? (
              <div className="flex justify-center mt-10">
                <img src="/BRAINS-loader.webp" alt="Loading..." className="w-28 h-28 animate-pulse" style={{ filter: 'drop-shadow(0 0 30px rgba(0, 212, 255, 0.6))' }} />
              </div>
            ) : questionBankError ? (
              <div className="card-glass p-6 text-center border border-red-500/40">
                <p className="text-red-300 font-semibold mb-2">We hit a snag loading the question bank.</p>
                <p className="text-gray-300 text-sm">{questionBankError}</p>
              </div>
            ) : (
              <QuestionBank
                questions={publicQuestions}
                remote
                audience="student"
                teacher={null}
                onUseSet={handleUseQuestionSet}
                useActionLabel="Start Quest"
                schoolName={currentProfile?.school_name || 'Your School'}
                schoolLogoUrl={currentProfile?.school_logo_url}
                schoolId={currentProfile?.school_id}
              />
            )}
          </div>
        </>
      )}

      {/* ── Mission Cards Section ── */}
      {(() => {
        if (missionsLoading) return (
          <div className="max-w-5xl mx-auto text-center py-6">
            <span className="text-slate-400 text-sm animate-pulse">Loading quest missions...</span>
          </div>
        );
        if (missionsError) {
          return (
            <div className="max-w-5xl mx-auto py-4">
              <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 text-center">
                <p className="text-sm font-semibold text-amber-200">Couldn’t load quest missions.</p>
                <p className="mt-1 text-xs text-amber-100/90">{missionsError}</p>
                <button
                  type="button"
                  onClick={loadMissions}
                  className="mt-3 rounded-lg border border-amber-300/60 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/10"
                >
                  Retry mission load
                </button>
              </div>
            </div>
          );
        }
        if (availableMissions.length === 0) return null;
        const activeZone = selectedMissionZone && missionExplorer.grouped[selectedMissionZone]
          ? selectedMissionZone
          : missionExplorer.zoneEntries[0]?.[0];
        const visibleMissions = activeZone ? missionExplorer.grouped[activeZone] ?? [] : [];
        return (
          <div className="max-w-5xl mx-auto">
            <div className="mb-4 rounded-3xl border border-cyan-300/25 bg-slate-950/45 p-4 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🗺️</span>
                  <div>
                    <h2 className="font-heading text-xl text-white">Quest Missions</h2>
                    <p className="text-xs text-slate-400">Search by skill, zone, title, or code. Smart filters keep your best next mission in view.</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2">
                    <p className="font-heading text-lg text-white">{missionExplorer.filtered.length}</p>
                    <p className="text-[10px] uppercase tracking-wider text-cyan-100/80">Matches</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2">
                    <p className="font-heading text-lg text-white">{availableMissions.filter((mission) => mission.active_run_id).length}</p>
                    <p className="text-[10px] uppercase tracking-wider text-emerald-100/80">Active</p>
                  </div>
                  <div className="rounded-2xl border border-fuchsia-300/20 bg-fuchsia-300/10 px-3 py-2">
                    <p className="font-heading text-lg text-white">{availableMissions.filter((mission) => mission.best_run).length}</p>
                    <p className="text-[10px] uppercase tracking-wider text-fuchsia-100/80">Cleared</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                <label className="relative block">
                  <span className="sr-only">Search missions</span>
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cyan-200">⌕</span>
                  <input
                    value={missionSearchQuery}
                    onChange={(event) => setMissionSearchQuery(event.target.value)}
                    placeholder="Search missions, subjects, skills, or codes..."
                    className="w-full rounded-2xl border border-cyan-300/25 bg-slate-950/70 py-3 pl-10 pr-4 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-200 focus:ring-2 focus:ring-cyan-300/20"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {missionSmartSuggestions.map((suggestion) => (
                    <button
                      key={suggestion.label}
                      type="button"
                      onClick={suggestion.action}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${suggestion.active ? 'border-cyan-200 bg-cyan-300/20 text-cyan-50' : 'border-slate-600/60 bg-slate-900/60 text-slate-300 hover:border-cyan-300/60 hover:text-cyan-100'}`}
                    >
                      {suggestion.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowMissionFilters((prev) => !prev)}
                    className="rounded-xl border border-indigo-300/40 bg-indigo-400/10 px-3 py-2 text-xs font-bold text-indigo-100 transition hover:bg-indigo-400/20"
                  >
                    {showMissionFilters ? 'Hide filters' : 'More filters'}
                  </button>
                  {missionExplorer.hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetMissionFilters}
                      className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-400/20"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {showMissionFilters && (
                <div className="mt-3 grid gap-3 rounded-2xl border border-slate-700/60 bg-slate-950/55 p-3 md:grid-cols-4">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Difficulty
                    <select value={missionDifficultyFilter} onChange={(event) => setMissionDifficultyFilter(event.target.value as MissionDifficultyFilter)} className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm normal-case tracking-normal text-white">
                      <option value="all">All levels</option>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </label>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Type
                    <select value={missionTypeFilter} onChange={(event) => setMissionTypeFilter(event.target.value as MissionTypeFilter)} className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm normal-case tracking-normal text-white">
                      <option value="all">Any type</option>
                      <option value="standard">Standard</option>
                      <option value="daily">Daily</option>
                      <option value="risk">Risk</option>
                    </select>
                  </label>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Progress
                    <select value={missionStatusFilter} onChange={(event) => setMissionStatusFilter(event.target.value as MissionStatusFilter)} className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm normal-case tracking-normal text-white">
                      <option value="all">Any progress</option>
                      <option value="in_progress">In progress</option>
                      <option value="unplayed">Unplayed</option>
                      <option value="completed">Completed</option>
                    </select>
                  </label>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Sort
                    <select value={missionSortMode} onChange={(event) => setMissionSortMode(event.target.value as MissionSortMode)} className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm normal-case tracking-normal text-white">
                      <option value="smart">Smart recommended</option>
                      <option value="difficulty">Easiest first</option>
                      <option value="popular">Most played</option>
                      <option value="az">A–Z</option>
                    </select>
                  </label>
                </div>
              )}
            </div>

            {missionExplorer.filtered.length === 0 ? (
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/45 p-6 text-center">
                <p className="font-heading text-lg text-white">No missions match those filters.</p>
                <p className="mt-1 text-sm text-slate-400">Try a broader keyword or reset filters to see every zone again.</p>
                <button type="button" onClick={resetMissionFilters} className="mt-4 rounded-xl border border-cyan-300/50 bg-cyan-400/10 px-4 py-2 text-sm font-bold text-cyan-100">Reset filters</button>
              </div>
            ) : (
              <>
                <div ref={missionZonesRef} className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {missionExplorer.zoneEntries.map(([zone, missions]) => {
                    const isActive = zone === activeZone;
                    return (
                      <button
                        key={zone}
                        type="button"
                        onClick={() => {
                          setSelectedMissionZone(zone);
                          scrollToMissionStages();
                        }}
                        className={`rounded-2xl border p-4 text-left transition ${
                          isActive
                            ? 'border-cyan-300/70 bg-cyan-500/15 shadow-[0_0_24px_rgba(56,189,248,0.18)]'
                            : 'border-slate-600/40 bg-slate-900/30 hover:border-cyan-300/50 hover:bg-slate-900/55'
                        }`}
                      >
                        <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Mission Zone</p>
                        <h3 className="mt-1 flex items-center gap-2 text-base font-heading text-cyan-100"><SubjectIcon subject={zone} size={30} className="h-7 w-7 object-contain" fallback={<span aria-hidden="true">🧭</span>} />{zone}</h3>
                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="rounded-full border border-cyan-400/30 bg-slate-950/60 px-2 py-1 text-cyan-100">
                            {missions.length} {missions.length === 1 ? 'Match' : 'Matches'}
                          </span>
                          <span className="text-slate-300">{isActive ? 'Selected' : 'Open zone'}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {activeZone && (
                  <section ref={missionStagesRef} className="rounded-2xl border border-cyan-400/20 bg-slate-900/35 p-3 sm:p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-heading text-sm sm:text-base text-cyan-100 tracking-wide">
                        🧭 {activeZone} Zone
                      </h3>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        {visibleMissions.length} {visibleMissions.length === 1 ? 'Stage' : 'Stages'}
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {visibleMissions.map(m => (
                        <MissionCard
                          key={m.id}
                          mission={m}
                          onSelect={(mission) => {
                            clearMissionRunState();
                            setSelectedMission(mission);
                            setStage('mission_preview');
                          }}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        );
      })()}
    </div>
  );

  const renderInProgress = () => {
    const assignmentQuestions = mode === 'assignment'
      ? (teacherQuestions.length ? teacherQuestions : activeAssignment?.questions || [])
      : [];
    const question = mode === 'practice' ? questions[currentQuestionIndex] : null;
    const teacherQuestion = mode === 'teacher' ? teacherQuestions[currentQuestionIndex] : null;
    const assignmentQuestion = mode === 'assignment' ? assignmentQuestions[currentQuestionIndex] : null;

    if (!question && !teacherQuestion && !assignmentQuestion) return null;

    const getOptionClasses = (option: string, correctAnswer: string) => {
        const baseClass = 'p-4 rounded-2xl border text-left transition-colors duration-300 disabled:cursor-not-allowed text-white shadow-sm';
        if (!answerResponse) {
            if (option === selectedOption) return `${baseClass} bg-cyan-500/20 border-cyan-300 ring-2 ring-cyan-300/40`;
            return `${baseClass} bg-slate-800/70 hover:bg-slate-700/80 border-cyan-500/40`;
        }
        const isCorrectChoice = option === correctAnswer;
        const isUserSelection = option === selectedOption;

        if (isCorrectChoice) {
            return `${baseClass} bg-green-500/30 border-green-300 text-white`;
        }
        if (isUserSelection && !answerResponse.correct) {
            return `${baseClass} bg-red-500/30 border-red-300 text-white`;
        }
        return `${baseClass} bg-slate-800/60 border-slate-600 text-gray-300`;
    };

    const activeTeacherQuestion = mode === 'assignment' ? assignmentQuestion : teacherQuestion;
    const questionText = mode === 'practice' ? question!.body : activeTeacherQuestion!.question_text;
    // A reading text stored with its question is shown as its own card, with line breaks kept.
    const questionPrompt = splitQuestionPrompt(questionText);
    const rawOptions: (string | QuestionOption)[] = mode === 'practice'
      ? question?.options ?? []
      : activeTeacherQuestion?.options ?? [];
    const correctAnswer = mode === 'practice'
      ? question!.correct_answer ?? ''
      : activeTeacherQuestion!.correct_answer ?? '';
    const totalQuestions = mode === 'practice'
      ? questions.length
      : mode === 'assignment'
        ? assignmentQuestions.length
        : teacherQuestions.length;
    const assignmentDetails = mode === 'assignment' ? (activeAssignment || lastCompletedAssignment) : null;

    return (
      <div className="max-w-3xl mx-auto">
        {createPortal(
            particles.map(p => <RewardParticle key={p.id} {...p} onComplete={handleParticleComplete} />),
            document.body
        )}
        <div className="text-center mb-4">
          <p className="font-mono" style={{color: 'var(--mist-400)'}}>Question {currentQuestionIndex + 1} / {totalQuestions}</p>
          <h2 className="font-heading text-2xl mt-2" style={{color: 'var(--ion-blue)'}}>{selectedSubject?.name}</h2>
          {selectedTopic && (
            <div className="flex items-center justify-center gap-2 mt-1">
              <span className="text-xs px-2 py-1 rounded-full bg-amber-500/20 border border-amber-400 text-amber-100">
                {selectedTopic}
              </span>
            </div>
          )}
          {mode === 'teacher' && teacherQuestion && (
            <div className="flex items-center justify-center gap-2 mt-2">
              <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 border border-purple-400">
                {teacherQuestion.difficulty}
              </span>
              <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/20 border border-yellow-400">
                {teacherQuestion.points} XP
              </span>
            </div>
          )}
          {mode === 'assignment' && assignmentDetails && (
            <div className="flex flex-col items-center gap-1 mt-2 text-sm text-gray-300">
              <span>Assigned by {assignmentDetails.teacher_username}</span>
              <span>Due {assignmentDetails.due_at ? new Date(assignmentDetails.due_at).toLocaleString(displayDateLocale(), DISPLAY_DATE_TIME) : 'No deadline'}</span>
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="card-glass p-4 text-center">
            <p className="text-xs uppercase tracking-widest text-gray-400">Mission Score</p>
            <p className="font-heading text-2xl text-white mt-1">
              {mode === 'assignment' ? Math.round(score.xp) : Math.round(calculateMissionScore(questionScores))}
            </p>
            {mode === 'assignment' && (
              <p className="mt-1 text-xs text-slate-400">{score.correct} confirmed correct{assignmentPendingReviews ? ` · ${assignmentPendingReviews} under review` : ''}</p>
            )}
          </div>
          <div className="card-glass p-4 text-center">
            <p className="text-xs uppercase tracking-widest text-gray-400">Accuracy</p>
            <p className="font-heading text-2xl text-white mt-1">
              {mode === 'assignment'
                ? assignmentPendingReviews > 0
                  ? 'Pending review'
                  : (() => {
                      const attempted = assignmentAnsweredCount;
                      return attempted > 0 ? `${Math.round((score.correct / attempted) * 100)}%` : '—';
                    })()
                : questionPerformances.length
                  ? `${Math.round((questionPerformances.filter((item) => item.wasCorrect).length / questionPerformances.length) * 100)}%`
                  : '—'}
            </p>
          </div>
          <div className="card-glass p-4 text-center">
            <p className="text-xs uppercase tracking-widest text-gray-400">Streak</p>
            <p className="font-heading text-2xl text-white mt-1 flex items-center justify-center gap-2">
              <img src={neonIcon('streak')} alt="" className="h-6 w-6 object-contain" />
              {soloStreak}
            </p>
          </div>
        </div>
        <div className="card-glass p-6 mb-6">
            {questionPrompt.passage ? (
              <div className="mb-5 rounded-xl border border-cyan-400/30 bg-slate-900/60 p-4 text-left">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Read</p>
                <p className="whitespace-pre-line text-base leading-relaxed text-gray-100">{questionPrompt.passage}</p>
              </div>
            ) : null}
            <p className="text-xl text-gray-200 whitespace-pre-line">{questionPrompt.stem}</p>
            {/* Display question image if available (for all question types) */}
            {resolveQuestionImageUrl(mode === 'practice' ? question?.image_url : activeTeacherQuestion?.image_url) && (
              <div className="mt-4 flex justify-center">
                <img
                  src={resolveQuestionImageUrl(mode === 'practice' ? question?.image_url : activeTeacherQuestion?.image_url) || ''}
                  alt={(mode === 'practice' ? question?.image_alt_text : activeTeacherQuestion?.image_alt_text) || 'Question visual'}
                  className="max-w-full max-h-64 rounded-lg border border-gray-600 object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
            )}
        </div>
        {mode === 'assignment' && assignmentDetails?.instructions && (
          <div className="card-glass p-4 mb-6 border border-purple-500/30 text-sm text-gray-200">
            {assignmentDetails.instructions}
          </div>
        )}
        {mode === 'assignment' && activeTeacherQuestion?.question_type === 'short_answer' ? (
          <div className="card-glass p-5 border border-cyan-500/30">
            <label className="block text-left">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-200">Your answer</span>
              <textarea
                value={freeformAnswer}
                onChange={(event) => { setFreeformAnswer(event.target.value); persistTypingDraft(event.target.value); }}
                onFocus={(event) => {
                  // On phones the keyboard can cover the field; recentre once it has opened.
                  const el = event.currentTarget;
                  window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
                }}
                disabled={isSubmitting || inputCoolingDown || !!answerSaveError || assignmentAnswerReviewStatus !== null}
                rows={4}
                maxLength={2000}
                className="mt-3 w-full rounded-xl border border-cyan-500/30 bg-slate-950/70 p-4 text-white outline-none transition focus:border-cyan-300 disabled:opacity-60"
                placeholder="Type your answer here…"
              />
            </label>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-400">Equivalent wording or notation may be accepted automatically.</p>
              <button
                type="button"
                disabled={!freeformAnswer.trim() || isSubmitting || inputCoolingDown || !!answerSaveError || assignmentAnswerReviewStatus !== null}
                onClick={() => { void handleAnswerSubmit(freeformAnswer.trim()); }}
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? 'Saving…' : 'Submit answer'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rawOptions.map((option, index) => {
              const optionText = getOptionText(option);
              const optionImageUrl = getOptionImageUrl(option);
              return (
                <button
                  key={`${activeTeacherQuestion?.id || question?.id}:${index}`}
                  disabled={!!answerResponse || isSubmitting || inputCoolingDown || !!answerSaveError || assignmentAnswerReviewStatus !== null}
                  onClick={() => handleAnswerSubmit(optionText)}
                  className={getOptionClasses(optionText, correctAnswer)}
                >
                  <div className="flex flex-col items-start w-full">
                    <div className="flex items-start">
                      <span className="font-bold mr-2">{String.fromCharCode(65 + index)}.</span>
                      <span>{optionText}</span>
                    </div>
                    {optionImageUrl && (
                      <img
                        src={optionImageUrl}
                        alt={`Option ${String.fromCharCode(65 + index)}`}
                        className="mt-2 max-h-24 rounded border border-gray-600 object-contain"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {mode === 'assignment' && (isSubmitting || answerSaveError) && (
          <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-cyan-500/30 bg-slate-900/80 p-4 text-sm text-cyan-100">
            {isSubmitting ? 'Saving your answer…' : <>
              <p>{draftStored ? !answerRecoveryEnabled ? answerSaveError?.includes('ANSWER_ALREADY_SAVED') ? 'A different answer is already saved. Load your progress.' : 'Saved on this device · Needs attention' : connectionAvailable ? 'Saved on this device · Retrying automatically' : 'Saved on this device · Waiting for connection' : 'Not saved yet. Keep this screen open and retry.'}</p>
              <button type="button" onClick={() => { if (selectedOption !== null) void handleAnswerSubmit(selectedOption); }} className="mt-3 rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white">Retry answer</button>
              {answerSaveError?.includes('ANSWER_ALREADY_SAVED') && <button type="button" onClick={() => { void hydrateAssignment({ showLoading: true }); }} className="ml-3 mt-3 rounded-lg border border-cyan-500 px-4 py-2">Load saved progress</button>}
            </>}
          </div>
        )}
        {assignmentAnswerReviewStatus && (
          <div ref={answerFeedbackRef} className={`mt-6 rounded-2xl border-2 p-6 text-center ${
            assignmentAnswerReviewStatus === 'correct'
              ? 'border-green-400/60 bg-green-500/10'
              : assignmentAnswerReviewStatus === 'incorrect'
                ? 'border-red-400/60 bg-red-500/10'
                : 'border-amber-400/60 bg-amber-500/10'
          }`}>
            <div className="text-5xl mb-3">{assignmentAnswerReviewStatus === 'correct' ? '✓' : assignmentAnswerReviewStatus === 'incorrect' ? '✗' : '⏳'}</div>
            <h3 className={`text-2xl font-bold ${assignmentAnswerReviewStatus === 'correct' ? 'text-green-300' : assignmentAnswerReviewStatus === 'incorrect' ? 'text-red-300' : 'text-amber-300'}`}>
              {assignmentAnswerReviewStatus === 'correct' ? 'Correct' : assignmentAnswerReviewStatus === 'incorrect' ? 'Incorrect' : 'Under review'}
            </h3>
            <p className="mt-2 text-sm text-slate-200">
              {assignmentAnswerReviewStatus === 'under_review'
                ? 'Your answer has been saved. You can continue now; your confirmed score will update automatically after review.'
                : assignmentAnswerReviewStatus === 'correct'
                  ? 'Your answer matched the accepted marking scheme.'
                  : 'This answer was marked incorrect by the confirmed marking rules.'}
            </p>
            {activeTeacherQuestion?.question_type !== 'short_answer' && assignmentAnswerReviewStatus === 'incorrect' && (
              <p className="mt-2 text-sm text-slate-200">{activeTeacherQuestion?.explanation || `The correct answer is ${activeTeacherQuestion?.correct_answer || 'shown in your report'}.`}</p>
            )}
            {nextAction && (
              <button onClick={nextAction} className="mt-5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-8 py-3 text-lg font-bold text-white transition hover:scale-105">
                {nextActionLabel || 'Continue'} →
              </button>
            )}
          </div>
        )}
        {answerResponse && (
            <div ref={answerFeedbackRef} className={`mt-6 p-6 rounded-2xl text-center border-2 shadow-2xl ${
              answerResponse.correct && (answerResponse.deltas.xp > 0 || answerResponse.deltas.coins > 0 || (answerResponse.deltas.gemstones || 0) > 0)
                ? 'bg-gradient-to-br from-green-900/30 to-emerald-900/20 border-green-400/60 shadow-green-500/20'
                : answerResponse.correct
                ? 'bg-gradient-to-br from-amber-900/30 to-yellow-900/20 border-amber-400/60 shadow-amber-500/20'
                : 'bg-gradient-to-br from-red-900/30 to-rose-900/20 border-red-400/60 shadow-red-500/20'
            }`}>
                {answerResponse.correct ? (
                  <div className="flex flex-col items-center">
                    {answerResponse.deltas.xp > 0 || answerResponse.deltas.coins > 0 || (answerResponse.deltas.gemstones || 0) > 0 ? (
                      <>
                        <div className="text-7xl mb-3 animate-bounce filter drop-shadow-[0_0_12px_rgba(34,197,94,0.6)]">✓</div>
                        <h3 className="font-bold text-2xl text-green-300 mb-2 animate-pulse">Correct!</h3>
                        <div className="flex gap-3 mb-3">
                          <span className="px-4 py-2 bg-cyan-500/20 border border-cyan-400/50 rounded-full text-cyan-300 font-bold flex items-center gap-2">
                            <XPIcon className="w-5 h-5" />
                            +{answerResponse.deltas.xp} XP
                          </span>
                          <span className="px-4 py-2 bg-amber-500/20 border border-amber-400/50 rounded-full text-amber-300 font-bold flex items-center gap-2">
                            <CoinIcon className="w-5 h-5" />
                            +{answerResponse.deltas.coins} Coins
                          </span>
                        </div>
                        <p className="text-gray-200 leading-relaxed">{answerResponse.explanation}</p>
                      </>
                    ) : (
                      <>
                        <div className="text-7xl mb-3 animate-pulse filter drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]">⚠️</div>
                        <h3 className="font-bold text-2xl text-amber-300 mb-2">Already Answered!</h3>
                        <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-4 mb-3">
                          <p className="text-amber-200 font-semibold mb-2">✓ Your answer is correct, but no rewards given.</p>
                          <p className="text-amber-100/80 text-sm">You've already earned rewards for this question before.</p>
                        </div>
                        <div className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-400/30 rounded-xl p-4">
                          <p className="text-cyan-300 font-bold mb-2">💡 Want to earn more rewards?</p>
                          <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">{answerResponse.explanation}</p>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="text-7xl mb-3 animate-pulse filter drop-shadow-[0_0_12px_rgba(239,68,68,0.6)]">✗</div>
                    <h3 className="font-bold text-2xl text-red-300 mb-2">Incorrect</h3>
                    <div className="bg-red-500/10 border border-red-400/30 rounded-xl p-4">
                      <p className="text-gray-200 leading-relaxed">{answerResponse.explanation}</p>
                    </div>
                  </div>
                )}
                {nextAction && (
                  <button
                    onClick={nextAction}
                    className="mt-6 px-8 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-lg shadow-xl hover:shadow-2xl hover:scale-105 transition-all duration-200 border border-cyan-400/30"
                  >
                    {nextActionLabel || 'Continue'} →
                  </button>
                )}
            </div>
        )}
      </div>
    );
  };
  
  const renderAssignmentBlocker = () => {
    if (!activeAssignment) return null;
    const answeredCount = Math.max(0, Number(activeAssignment.resume_answered_count) || 0);
    const isResuming = activeAssignment.student_status === 'in_progress' || answeredCount > 0;
    const hasAnsweredEveryQuestion = (
      (activeAssignment.questions?.length || 0) > 0
      && answeredCount >= (activeAssignment.questions?.length || 0)
    );
    
    // Check if assignment is late
    const isLate = (activeAssignment as any).isLate || (() => {
      if (!activeAssignment.due_at) return false;
      const dueTimestamp = new Date(activeAssignment.due_at).getTime();
      return Number.isFinite(dueTimestamp) && dueTimestamp < Date.now();
    })();
    
    return (
      <div className="max-w-3xl mx-auto">
        {/* Assignment Mode Header */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-500/20 to-pink-500/20 border-2 border-purple-400/50 shadow-lg mb-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="text-5xl">🎯</div>
            <div className="flex-1">
              <h2 className="font-heading text-2xl text-purple-300">Priority Assignment</h2>
              <p className="text-purple-200 text-sm font-semibold">(Required)</p>
            </div>
          </div>
          
          <div className="bg-slate-900/60 rounded-xl p-4 border border-purple-500/30 mb-4">
            <p className="text-gray-200 leading-relaxed">
              <span className="text-amber-400 font-semibold">Priority assignments are ready.</span> You can complete one now or jump into quests and return later.
            </p>
          </div>
          
          {isLate && (
            <div className="bg-amber-500/20 border border-amber-500/50 rounded-lg p-3 mb-4">
              <p className="text-amber-300 font-semibold">⏰ This assignment is past due!</p>
              <p className="text-amber-200 text-sm">You can still complete it, but it will be marked as late.</p>
            </div>
          )}
        </div>

        {pendingAssignments.length > 1 && (
          <div className="card-glass p-5 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading text-lg text-cyan-200">Choose your next assignment</h3>
              <span className="text-xs uppercase tracking-wide text-slate-400">{pendingAssignments.length} pending</span>
            </div>
            <div className="space-y-3">
              {pendingAssignments.map((assignment) => {
                const isSelected = assignment.assignment_id === activeAssignment.assignment_id;
                return (
                  <button
                    key={assignment.assignment_id}
                    type="button"
                    onClick={() => handleSelectAssignment(assignment)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                      isSelected
                        ? 'border-cyan-400/70 bg-cyan-500/10 shadow-[0_0_18px_rgba(34,211,238,0.15)]'
                        : 'border-slate-700/60 bg-slate-900/40 hover:border-cyan-500/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {assignment.title || assignment.subject_name}
                          {isSelected && <span className="ml-2 text-xs text-cyan-300">(Selected)</span>}
                        </p>
                        <p className="text-xs text-slate-400">{assignment.subject_name} · {assignment.topic_name}</p>
                      </div>
                      <div className="text-xs text-slate-300 text-right">
                        <p>{assignment.question_count ?? assignment.questions?.length ?? 0} questions</p>
                        <p>Due {assignment.due_at ? new Date(assignment.due_at).toLocaleDateString(displayDateLocale(), DISPLAY_DATE) : 'anytime'}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Assignment Details Card */}
        <div className="card-glass p-6">
          <h3 className="font-heading text-xl text-white mb-4">{activeAssignment.title || 'Untitled Assignment'}</h3>
          
          <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
            <div className="card-glass p-3 border border-purple-500/30">
              <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Teacher</p>
              <p className="text-white font-semibold">{activeAssignment.teacher_username}</p>
            </div>
            <div className="card-glass p-3 border border-purple-500/30">
              <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Subject</p>
              <p className="text-white font-semibold">{activeAssignment.subject_name}</p>
            </div>
            <div className="card-glass p-3 border border-purple-500/30">
              <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Questions</p>
              <p className="text-white font-semibold">
                {isResuming
                  ? `${answeredCount} of ${activeAssignment.questions?.length || 0} answered`
                  : activeAssignment.questions?.length || 0}
              </p>
            </div>
            <div className={`card-glass p-3 border ${isLate ? 'border-amber-500/50 bg-amber-500/10' : 'border-purple-500/30'}`}>
              <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Due</p>
              <p className={`font-semibold ${isLate ? 'text-amber-400' : 'text-white'}`}>
                {activeAssignment.due_at ? new Date(activeAssignment.due_at).toLocaleString(displayDateLocale(), DISPLAY_DATE_TIME) : 'No deadline'}
                {isLate && ' (LATE)'}
              </p>
            </div>
          </div>
          
          {activeAssignment.description && (
            <div className="bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-lg p-5 mb-6 border border-blue-400/40">
              <p className="text-blue-300 text-xs uppercase tracking-wide font-semibold mb-2">📚 About This Assignment</p>
              <p className="text-gray-100 leading-relaxed">{activeAssignment.description}</p>
            </div>
          )}
          
          {activeAssignment.instructions && (
            <div className="bg-slate-800/50 rounded-lg p-4 mb-6 border border-gray-600/30">
              <p className="text-gray-400 text-xs uppercase tracking-wide mb-2">Instructions</p>
              <p className="text-gray-200">{activeAssignment.instructions}</p>
            </div>
          )}
          
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={handleAssignmentBegin}
              disabled={activeAssignment.delivery_mode === 'paper'}
              className={`w-full px-6 py-4 rounded-xl text-white font-heading text-lg hover:scale-[1.02] transition-all shadow-lg ${
                isLate
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400'
                  : 'bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400'
              }`}
            >
              {activeAssignment.delivery_mode === 'paper' ? '▤ Complete on paper in class' : hasAnsweredEveryQuestion
                ? '✅ Finish Submission'
                : isResuming
                  ? '▶️ Continue Assignment'
                  : isLate
                    ? '⏰ Complete Late Assignment'
                    : '▶️ Start Assignment'}
            </button>
            <button
              onClick={handleDeferAssignment}
              className="w-full px-6 py-4 rounded-xl border border-cyan-400/40 bg-cyan-500/10 text-cyan-100 font-heading text-lg transition-all hover:border-cyan-300/70 hover:bg-cyan-500/20"
            >
              🧭 Play quests for now
            </button>
          </div>
        </div>
      </div>
    );
  };


  const emitMissionCompletionEvent = useCallback((event: string, metadata: Record<string, unknown> = {}) => {
    const payload = {
      user_id: currentProfile?.id,
      segment: currentProfile?.school_id ? 'school_student' as const : 'solo_learner' as const,
      context_type: currentProfile?.school_id ? 'school' as const : 'solo' as const,
      step: 'reward_reveal' as const,
      metadata: {
        source: 'mission_completion_overlay',
        mission_id: selectedMission?.id ?? launchMission?.id ?? null,
        mission_title: selectedMission?.title ?? launchMission?.title ?? selectedSubject?.name ?? 'Practice mission',
        mode,
        ...metadata,
      },
    };
    void emitOnboardingEvent({ event, ...payload });
  }, [currentProfile?.id, currentProfile?.school_id, launchMission?.id, launchMission?.title, mode, selectedMission?.id, selectedMission?.title, selectedSubject?.name]);

  useEffect(() => {
    if (stage !== 'completed' || mode === 'assignment' || mode === 'ftue_training') return;
    const storageKey = currentProfile?.id ? `brains_heist_first_mission_complete_seen:${currentProfile.id}` : 'brains_heist_first_mission_complete_seen:anonymous';
    const alreadySeen = typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === 'true';
    if (alreadySeen || firstMissionCompletionTrackedRef.current) return;

    firstMissionCompletionTrackedRef.current = true;
    setShowMissionCompleteOverlay(true);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(storageKey, 'true');
    }
    emitMissionCompletionEvent('first_mission_completed', {
      xp: missionChestResult ? missionChestResult.total_run_xp : score.xp,
      coins: missionChestResult ? missionChestResult.total_run_coins : score.coins,
      successful: true,
    });
  }, [currentProfile?.id, emitMissionCompletionEvent, missionChestResult, mode, score.coins, score.xp, stage]);

  const renderCompleted = () => {
    const missionOutcome = missionChestResult;
    const missionRunSummary = missionOutcome?.run_summary;
    const isTrainingRun = mode === 'ftue_training';
    const totalQuestions = isTrainingRun ? TRAINING_QUESTIONS.length : mode === 'practice' ? questions.length : teacherQuestions.length;
    const missionTotal = mode === 'assignment'
      ? Math.round(score.xp)
      : isTrainingRun
      ? null
      : missionOutcome
      ? missionRunSummary?.score
      : Math.round(missionSummary?.missionScore ?? calculateMissionScore(questionScores));
    const accuracyPercent = mode === 'assignment'
      ? assignmentPendingReviews > 0 ? null : Math.round((score.correct / Math.max(1, totalQuestions)) * 100)
      : isTrainingRun
      ? Math.min(100, Math.round((Math.min(score.correct, TRAINING_QUESTIONS.length) / Math.max(1, TRAINING_QUESTIONS.length)) * 100))
      : missionOutcome
      ? (typeof missionRunSummary?.accuracy === 'number' ? Math.round(missionRunSummary.accuracy * 100) : null)
      : missionSummary
        ? Math.round(missionSummary.accuracy * 100)
        : questionPerformances.length
          ? Math.round((questionPerformances.filter((item) => item.wasCorrect).length / questionPerformances.length) * 100)
          : null;
    const fallbackTimeRatio = (() => {
      if (!questionPerformances.length) {
        return 0;
      }
      const totalTime = questionPerformances.reduce((sum, item) => sum + item.answerTimeSeconds, 0);
      const totalLimit = questionPerformances.reduce((sum, item) => sum + item.timeLimitSeconds, 0);
      if (totalLimit <= 0) {
        return 0;
      }
      return totalTime / totalLimit;
    })();
    const timeRatio = missionOutcome
      ? missionRunSummary?.avg_time_ratio
      : (missionSummary?.avgTimeRatio ?? fallbackTimeRatio);
    const avgTimePercent = typeof timeRatio === 'number'
      ? Math.round(Math.min(Math.max(timeRatio, 0), 2) * 100)
      : null;
    const statusLabelMap: Record<TopicSummary['status'], string> = {
      CRUSHED: 'Crushed',
      AVERAGE: 'Holding Steady',
      STRUGGLED: 'Needs Work',
    };
    const topicStatusRaw = topicSummary?.status ?? 'AVERAGE';
    const topicStatus = statusLabelMap[topicStatusRaw] ?? topicStatusRaw;
    const unlockNote = topicSummary
      ? topicSummary.canUnlockNextTopic
        ? '✅ Next topic unlocked'
        : 'Keep pushing to unlock the next topic'
      : 'Run more missions to unlock new branches';

    const assignmentContext = mode === 'assignment' ? (activeAssignment || lastCompletedAssignment) : lastCompletedAssignment;
    const isAssignmentRun = Boolean(mode === 'assignment' || assignmentContext);
    const isAssignmentFinalizing = mode === 'assignment' && assignmentSubmissionState === 'finalizing';
    const isAssignmentSubmissionFailed = mode === 'assignment' && assignmentSubmissionState === 'failed';
    const isAssignmentSubmissionResolved = mode !== 'assignment' || assignmentSubmissionState === 'submitted';
    const isAssignmentSubmissionBlocking = mode === 'assignment' && (assignmentSubmissionState === 'finalizing' || assignmentSubmissionState === 'failed');
    const displayedCorrectAnswers = missionOutcome
      ? (missionRunSummary?.correct_answers ?? missionOutcome.nodes_cleared)
      : score.correct;
    const displayedTotalQuestions = isTrainingRun
      ? TRAINING_QUESTIONS.length
      : missionOutcome
      ? (missionRunSummary?.questions_answered ?? null)
      : totalQuestions;
    const displayedXp = missionOutcome
      ? missionOutcome.total_run_xp
      : score.xp;
    const displayedCoins = missionOutcome
      ? missionOutcome.total_run_coins
      : score.coins;
    const displayedGems = missionOutcome ? 0 : score.gemstones;

    const resetCompletedMission = () => {
      setShowMissionCompleteOverlay(false);
      if (isTrainingRun) {
        setFtueTrainingEligible(false);
        setMode('practice');
        setTrainingQuestionIndex(0);
        setTrainingSelectedOption(null);
        setTrainingAnswered(false);
        setTrainingCorrectCount(0);
        setCompletionFinalProfile(null);
        setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
        setStage('subject_selection');
        loadSubjects();
      } else if (mode === 'assignment' || assignmentContext) {
        // The student acknowledged the completed assignment. Leave the stale
        // completion shell and refresh the parent assignment snapshot so the
        // dashboard/practice catalogue reflects the canonical server state.
        setPreferredAssignmentId(null);
        setLastCompletedAssignment(null);
        setAssignmentSubmissionError(null);
        handleExitQuest();
        return;
      } else {
        setStage('subject_selection');
        setSelectedSubject(null);
        setSelectedTopic(null);
        setQuestions([]);
        setTeacherQuestions([]);
        setCurrentQuestionIndex(0);
        setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
        setQuestionScores([]);
        setQuestionPerformances([]);
        setSoloStreak(0);
        setMissionSummary(null);
        setTopicSummary(null);
        setQuestionStartTime(null);
        setMissionChestResult(null);
        setCompletionFinalProfile(null);
        loadSubjects();
      }
    };

    const handleCompletionOverlayAction = (action: 'next_mission' | 'dashboard' | 'streak') => {
      setShowMissionCompleteOverlay(false);
      if (action === 'dashboard' || isTrainingRun) {
        onComplete();
        return;
      }
      resetCompletedMission();
    };

    const handleShareResults = async () => {
      const subjectName = selectedSubject?.name || assignmentContext?.subject_name || 'Brains Heist';
      const shareTitle = 'My Brains Heist Quest Results';
      const shareScoreLine = typeof missionTotal === 'number' ? `Score: ${missionTotal}\n` : '';
      const shareAccuracyLine = typeof accuracyPercent === 'number' ? `Accuracy: ${accuracyPercent}%\n` : '';
      const rewardLine = `Rewards: +${displayedXp} XP, +${displayedCoins} coins, +${displayedGems} gems`;
      const shareText = `🎯 ${subjectName} quest complete!\n${shareScoreLine}${shareAccuracyLine}${rewardLine}`;

      try {
        if (navigator.share) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
          });
          brainsAlert('Shared successfully!', 'success');
          return;
        }

        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareText);
          brainsAlert('Quest results copied. Paste it anywhere to share!', 'success');
          return;
        }

        brainsAlert('Sharing is not supported on this device.', 'warning');
      } catch (error) {
        console.warn('[QuestView] Share flow failed:', error);
        brainsAlert('Unable to share right now. Please try again.', 'error');
      }
    };

    const missionLabel = isTrainingRun ? 'First Signal: Mixed Skills' : selectedMission?.title || launchMission?.title || selectedSubject?.name || assignmentContext?.subject_name || 'Orientation mission';
    const profileLevel = completionFinalProfile?.xp_status?.level ?? completionFinalProfile?.level ?? currentProfile?.xp_status?.level ?? currentProfile?.level ?? completionStartLevel ?? 1;
    const completionXpStatus = completionFinalProfile?.xp_status ?? currentProfile?.xp_status ?? null;

    return (
      <>
        <MissionCompleteOverlay
          open={showMissionCompleteOverlay && !isAssignmentRun}
          title={isTrainingRun ? 'Level complete' : undefined}
          missionLabel={missionLabel}
          xpGained={displayedXp}
          coinsGained={displayedCoins}
          gemsGained={displayedGems}
          accuracyPercent={accuracyPercent}
          streakPeak={missionOutcome?.streak_peak ?? soloStreak}
          currentLevel={profileLevel}
          previousLevel={completionStartLevel}
          xpStatus={completionXpStatus}
          onSkip={() => {
            setShowMissionCompleteOverlay(false);
            if (isTrainingRun) onComplete();
          }}
          onAction={handleCompletionOverlayAction}
          onEvent={(event, metadata) => emitMissionCompletionEvent(event, metadata)}
          description={isTrainingRun ? 'Starter assignment cleared. You earned real rewards and normal missions are available from the dashboard now.' : undefined}
          rewardHeading={isTrainingRun ? 'Starter chest claimed' : undefined}
          recommendationCopy={isTrainingRun ? 'Level 1 cleared. Return to the dashboard and start normal missions when ready.' : undefined}
        />
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="font-heading text-4xl mb-4 animate-fade-in-up flex items-center justify-center gap-3" style={{ color: 'var(--amber-warn)' }}>
          <img src={neonIcon('quest')} alt="" className="h-9 w-9 object-contain" />
          Quest Complete!
        </h2>
        <div className="card-glass glow-warn p-8 animate-fade-in-up" style={{ borderColor: 'rgba(255, 176, 32, 0.3)' }}>
          <div className="text-6xl mb-4 animate-bounce">🎉</div>
          <img
            src={visualAssets.share.missionComplete}
            alt="Mission Complete"
            className="mx-auto mb-4 w-40 sm:w-52 object-contain drop-shadow-[0_0_16px_rgba(217,70,239,0.3)]"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
          <p className="text-lg mb-3">
            You answered <span className="font-bold text-white">{displayedCorrectAnswers}</span>
            {typeof displayedTotalQuestions === 'number' ? (
              <>
                {' '}out of <span className="font-bold text-white">{displayedTotalQuestions}</span> questions
              </>
            ) : (
              ' questions'
            )} correctly.
          </p>
          {isAssignmentRun && assignmentPendingReviews > 0 && (
            <div className="mb-6 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-left text-sm text-amber-100">
              <p className="font-bold">{assignmentPendingReviews} answer{assignmentPendingReviews === 1 ? '' : 's'} under review</p>
              <p className="mt-1 text-amber-100/80">This is your confirmed result for now. Your stored score will update automatically when review finishes.</p>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {typeof missionTotal === 'number' && (
              <div className="card-glass p-4 border border-cyan-500/30">
                <p className="text-xs uppercase tracking-widest text-gray-400">Mission Score</p>
                <p className="font-heading text-2xl text-white mt-1">{missionTotal}</p>
              </div>
            )}
            {typeof accuracyPercent === 'number' && (
              <div className="card-glass p-4 border border-cyan-500/30">
                <p className="text-xs uppercase tracking-widest text-gray-400">Accuracy</p>
                <p className="font-heading text-2xl text-white mt-1">{accuracyPercent}%</p>
              </div>
            )}
            {typeof avgTimePercent === 'number' && (
              <div className="card-glass p-4 border border-cyan-500/30">
                <p className="text-xs uppercase tracking-widest text-gray-400">Avg Time Used</p>
                <p className="font-heading text-2xl text-white mt-1">{avgTimePercent}%</p>
              </div>
            )}
            <div className="card-glass p-4 border border-cyan-500/30">
              <p className="text-xs uppercase tracking-widest text-gray-400">Current Classification</p>
              <p className="font-heading text-2xl text-white mt-1">{topicStatus}</p>
              <p className="text-xs text-gray-300 mt-2">{unlockNote}</p>
              {topicSummary ? (
                <p className="text-xs text-gray-400 mt-1">
                  Missions cleared: {topicSummary.missionsCompleted} · Avg accuracy {(topicSummary.accuracy * 100).toFixed(0)}%
                </p>
              ) : (
                <p className="text-xs text-gray-400 mt-1">First mission logged for this topic</p>
              )}
            </div>
          </div>
          <div className="text-2xl font-heading space-y-2 mb-6">
            <p>
              XP Gained: <span style={{ color: 'var(--ion-blue)' }}>{displayedXp >= 0 ? `+${displayedXp}` : displayedXp}</span>
            </p>
            <p>
              Coins Earned: <span style={{ color: 'var(--amber-warn)' }}>{displayedCoins >= 0 ? `+${displayedCoins}` : displayedCoins}</span>
            </p>
            <p>
              Gemstones Found:{' '}
              <span style={{ color: 'var(--plasma-pink)' }}>{displayedGems >= 0 ? `+${displayedGems}` : displayedGems}</span>
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-fuchsia-400/40 bg-gradient-to-br from-fuchsia-900/60 via-indigo-900/40 to-sky-900/40 p-5 mb-6 text-left shadow-[0_0_40px_rgba(217,70,239,0.25)]">
            <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-fuchsia-400/20 blur-xl" />
            <div className="absolute -left-8 -bottom-8 h-28 w-28 rounded-full bg-cyan-400/20 blur-xl" />
            <p className="text-xs uppercase tracking-[0.25em] text-fuchsia-200/80 mb-2">Share Preview</p>
            <div className="flex items-center gap-3 mb-1">
              <img
                src={visualAssets.share.streakBrag}
                alt=""
                className="h-10 w-10 rounded-lg object-contain"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              <h3 className="font-heading text-2xl text-white">{selectedSubject?.name || assignmentContext?.subject_name || 'Brains Heist'} Quest</h3>
            </div>
            <p className="text-sm text-cyan-100/90 mb-4">Flex your result and challenge friends to beat it.</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-black/25 p-2 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-gray-300">Score</p>
                <p className="font-heading text-lg text-white">{typeof missionTotal === 'number' ? missionTotal : '—'}</p>
              </div>
              <div className="rounded-lg bg-black/25 p-2 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-gray-300">Accuracy</p>
                <p className="font-heading text-lg text-white">{typeof accuracyPercent === 'number' ? `${accuracyPercent}%` : '—'}</p>
              </div>
              <div className="rounded-lg bg-black/25 p-2 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-gray-300">XP</p>
                <p className="font-heading text-lg text-white">+{displayedXp}</p>
              </div>
            </div>
          </div>
          {isAssignmentRun && assignmentContext && (
            <div className="card-glass p-4 border border-purple-500/40 text-left text-sm text-gray-200 mb-6">
              <p><span className="text-gray-400">Assigned by:</span> {assignmentContext.teacher_username}</p>
              <p><span className="text-gray-400">Subject:</span> {assignmentContext.subject_name} · {assignmentContext.topic_name}</p>
              <p><span className="text-gray-400">Due:</span> {assignmentContext.due_at ? new Date(assignmentContext.due_at).toLocaleString(displayDateLocale(), DISPLAY_DATE_TIME) : 'No deadline'}</p>
            </div>
          )}
          {mode === 'assignment' && (
            <div className={`mb-6 rounded-xl border p-4 text-left ${
              assignmentSubmissionState === 'submitted'
                ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-100'
                : assignmentSubmissionState === 'failed'
                  ? 'border-red-400/60 bg-red-500/10 text-red-100'
                  : 'border-amber-400/60 bg-amber-500/10 text-amber-100'
            }`}>
              {isAssignmentFinalizing && (
                <>
                  <p className="text-sm font-semibold uppercase tracking-wide">Finalizing submission…</p>
                  <p className="mt-2 text-sm text-amber-100/90">
                    Your answers are saved. We are finalizing your assignment now.
                  </p>
                </>
              )}
              {isAssignmentSubmissionFailed && (
                <>
                  <p className="text-sm font-semibold uppercase tracking-wide">Submission failed — retry required</p>
                  <p className="mt-2 text-sm text-red-100/90">
                    Your saved answers are kept. Retry to finish submitting your assignment.
                  </p>
                  {assignmentSubmissionError && (
                    <p className="mt-2 rounded bg-black/20 px-3 py-2 text-xs text-red-100/90">
                      Error: {assignmentSubmissionError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      void finalizeAssignmentSubmission();
                    }}
                    className="mt-3 rounded-lg bg-red-500/25 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-red-100 transition hover:bg-red-500/35"
                  >
                    Retry submission now
                  </button>
                </>
              )}
              {assignmentSubmissionState === 'submitted' && (
                <>
                  <p className="text-sm font-semibold uppercase tracking-wide">Submission complete ✅</p>
                  <p className="mt-2 text-sm text-emerald-100/90">
                    Your assignment has been submitted successfully. Select OK to return to your refreshed dashboard and continue practicing.
                  </p>
                  <button
                    type="button"
                    onClick={resetCompletedMission}
                    className="mt-4 w-full rounded-lg bg-emerald-500/25 px-4 py-3 text-sm font-bold uppercase tracking-wide text-emerald-50 transition hover:bg-emerald-500/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 sm:w-auto"
                  >
                    OK
                  </button>
                </>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8">
            <button
              onClick={() => {
                void handleShareResults();
              }}
              className="px-8 py-4 rounded-lg font-bold text-lg bg-gradient-to-r from-fuchsia-700 to-pink-600 hover:from-fuchsia-600 hover:to-pink-500 hover:scale-105 active:scale-95 transition-all shadow-lg"
            >
              📤 Share Results
            </button>
            {!(mode === 'assignment' && assignmentSubmissionState === 'submitted') && <button
              disabled={isAssignmentSubmissionBlocking || !isAssignmentSubmissionResolved}
              onClick={() => {
                if (isTrainingRun) {
                  setFtueTrainingEligible(false);
                  setMode('practice');
                  setTrainingQuestionIndex(0);
                  setTrainingSelectedOption(null);
                  setTrainingAnswered(false);
                  setTrainingCorrectCount(0);
                  setCompletionFinalProfile(null);
                  setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
                  setStage('subject_selection');
                  loadSubjects();
                } else if (mode === 'assignment' || assignmentContext) {
                  setMode('practice');
                  setSelectedSubject(null);
                  setSelectedTopic(null);
                  setQuestions([]);
                  setTeacherQuestions([]);
                  setCurrentQuestionIndex(0);
                  setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
                  setQuestionScores([]);
                  setQuestionPerformances([]);
                  setSoloStreak(0);
                  setMissionSummary(null);
                  setTopicSummary(null);
                  setQuestionStartTime(null);
                  setAssignmentStartTime(null);
                  loadSubjects();
                  setLastCompletedAssignment(null);
                  setAssignmentSubmissionState('idle');
                  setAssignmentSubmissionError(null);
                  setAssignmentAnswerReviewStatus(null);
                  setAssignmentPendingReviews(0);
                  setFreeformAnswer('');
                  hydrateAssignment({ showLoading: true });
                } else {
                  setStage('subject_selection');
                  setSelectedSubject(null);
                  setSelectedTopic(null);
                  setQuestions([]);
                  setTeacherQuestions([]);
                  setCurrentQuestionIndex(0);
                  setScore({ correct: 0, xp: 0, coins: 0, gemstones: 0 });
                  setQuestionScores([]);
                  setQuestionPerformances([]);
                  setSoloStreak(0);
                  setMissionSummary(null);
                  setTopicSummary(null);
                  setQuestionStartTime(null);
                  setMissionChestResult(null);
                  // Reload subjects to refresh progress counts after answering questions
                  loadSubjects();
                }
              }}
              className={`px-8 py-4 rounded-lg font-bold text-lg transition-all shadow-lg ${
                isAssignmentSubmissionBlocking || !isAssignmentSubmissionResolved
                  ? 'opacity-60 cursor-not-allowed bg-gray-600 text-gray-300'
                  : `gradient-cyan hover:scale-105 active:scale-95 ${mode === 'assignment' ? '' : 'animate-pulse-glow'}`
              }`}
            >
              {isAssignmentFinalizing ? 'Finalizing…' : isAssignmentSubmissionFailed ? 'Resolve submission first' : '🎯 Next Quest'}
            </button>}
            <button
              onClick={handleExitQuest}
              disabled={isAssignmentRun && assignmentSubmissionState !== 'submitted'}
              className={`px-8 py-4 rounded-lg font-bold text-lg transition-all shadow-lg ${
                isAssignmentRun && assignmentSubmissionState !== 'submitted'
                  ? 'cursor-not-allowed bg-gray-700 text-gray-400 opacity-60'
                  : 'bg-gradient-to-r from-gray-700 to-gray-600 hover:from-gray-600 hover:to-gray-500 hover:scale-105 active:scale-95'
              }`}
            >
              ← Back to Dashboard
            </button>
          </div>
        </div>
      </div>
      </>
    );
  };

  const renderContent = () => {
    switch(stage) {
      case 'loading': return <div className="flex justify-center mt-20"><img src="/BRAINS-loader.webp" alt="Loading..." className="w-32 h-32 animate-pulse" style={{ filter: 'drop-shadow(0 0 30px rgba(0, 212, 255, 0.6))' }} /></div>;
      case 'subject_selection': return renderSubjectSelection();
      case 'unified_subject_play': {
        if (!selectedSubject) return null;
        const progress = subjectProgress.find(p => p.id === selectedSubject.id);
        if (!progress) return null;
        return (
          <UnifiedSubjectPlay
            subject={progress}
            teacherQuests={teacherQuests}
            onSelectDifficulty={handleDifficultySelect}
            onSelectQuest={handleQuestSelect}
            onBack={() => {
              setSelectedSubject(null);
              setTeacherQuests([]);
              setStage('subject_selection');
            }}
          />
        );
      }
      case 'mission_preview': {
        if (!selectedMission) return null;
        return (
          <MissionPreview
            key={selectedMission.id}
            mission={selectedMission}
            onStart={() => {
              // Lock run creation to the mission explicitly started from preview.
              setCompletionStartLevel(currentProfile?.level ?? null);
              setLaunchMission(selectedMission);
              setStage('mission_board');
            }}
            onBack={() => {
              setSelectedMission(null);
              clearMissionRunState();
              setStage('subject_selection');
            }}
          />
        );
      }
      case 'mission_board': {
        if (!launchMission) return null;
        return (
          <MissionBoard
            key={launchMission.id}
            missionId={launchMission.id}
            missionTitle={launchMission.title}
            missionSubject={launchMission.subject}
            missionDifficulty={launchMission.difficulty}
            missionType={launchMission.mission_type}
            activeRunId={launchMission.active_run_id}
            avatarUrl={avatarUrl}
            onGrantReward={onGrantReward}
            onComplete={(result) => {
              setMissionChestResult(result);
              setStage('completed');
            }}
            onRetreat={() => {
              setSelectedMission(null);
              clearMissionRunState();
              setStage('subject_selection');
            }}
            onBack={() => {
              setSelectedMission(null);
              clearMissionRunState();
              setStage('subject_selection');
            }}
          />
        );
      }
      case 'ftue_training': return renderFtueTraining();
      case 'in_progress': return renderInProgress();
      case 'completed': return renderCompleted();
      case 'assignment_unavailable': return (
        <div role="alert" className="rounded-xl border border-amber-500/40 bg-slate-900 p-6 text-center">
          <h2 className="text-xl font-semibold">Assignment temporarily unavailable</h2>
          <p className="mt-3 text-slate-300">{assignmentLoadError}</p>
          <button type="button" className="mt-5 rounded-lg bg-cyan-600 px-5 py-3 font-semibold" onClick={() => { void hydrateAssignment({ showLoading: true }); }}>Retry assignment</button>
        </div>
      );
      case 'assignment_blocked': return renderAssignmentBlocker();
      default: return null;
    }
  }

  return (
    <div className="mt-6">
      <BackButton onClick={handleExitQuest} />
      {renderContent()}
    </div>
  );
};

export default QuestView;
