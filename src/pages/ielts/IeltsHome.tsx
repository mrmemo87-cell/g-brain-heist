import IeltsSkillTrack from '../../components/ielts/IeltsSkillTrack';
import { ieltsMaterialTitle } from "../../../services/ieltsMaterialCode";
import '../../styles/ielts-design-system.css';
import { lazyRetry } from '../../utils/lazyRetry';
const IeltsProgrammeWorkspace = lazyRetry(() => import('./IeltsProgrammeWorkspace'), 'IeltsProgrammeWorkspace');
import IeltsScreenerHub from '../../components/ielts/IeltsScreenerHub';
import IeltsCourseEntryCard from '../../components/ielts/IeltsCourseEntryCard';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchActiveListeningSets,
  fetchActiveReadingSets,
  fetchActiveSpeakingTasks,
  fetchActiveWritingTasks,
  fetchPublicIeltsTaskPreviews,
  fetchUserCompletedTasks,
  getUserTier,
  isIeltsPrime,
  UserCompletedTasks,
} from '../../../services/ieltsService';
import type { IELTSListeningSet, IELTSReadingSet, IELTSSpeakingTask, IELTSWritingTask } from '../../../types';
import { stopBackgroundMusic, resumeBackgroundMusic } from '../../../services/audioService';
import { supabase } from '../../../services/supabaseClient';
import { resolveIeltsExtraPracticeAccess } from '../../../services/ieltsExtraPracticeAccessService';
import { canAccessIeltsReviewQueue, normalizeIeltsRole } from '../../../services/ieltsReviewAccess';
import { resolveMySchoolCapabilities } from '../../../services/schoolAdminService';
import { trackIeltsFunnelEvent } from '../../../services/ieltsFunnelAnalytics';
import { fetchIeltsDashboardSummary, type IeltsDashboardSummary } from '../../../services/ieltsDashboardService';
import { schoolAdminIeltsUrl } from '../../lib/schoolAdminIeltsNavigation';
import IeltsAnimatedHero from '../../components/ielts/IeltsAnimatedHero';
import IeltsPrimeDashboard from '../../components/ielts/IeltsPrimeDashboard';
import IeltsSchoolLearnerLinks from '../../components/ielts/IeltsSchoolLearnerLinks';
import IeltsStudentShell from '../../components/ielts/student/IeltsStudentShell';
import IeltsStudentHome from '../../components/ielts/student/IeltsStudentHome';
import IeltsHomeSpeakingMock from '../../components/ielts/student/IeltsHomeSpeakingMock';
import { createIeltsViewCache } from '../../lib/ieltsViewCache';
import { useIeltsAccount } from '../../lib/ieltsAudience';
import { displayDateLocale } from '../../utils/displayDate';

/**
 * What this learner's IELTS home looked like on the last visit in this tab. Returning to Home paints it at once
 * instead of a full-screen loader; the profile and dashboard are still re-read in the background every visit.
 * Wiped automatically when the signed-in account changes.
 */
type IeltsHomeSnapshot = {
  userId: string;
  role: string;
  platformAdmin: boolean;
  canAdminister: boolean;
  hasSchool: boolean;
  summary: IeltsDashboardSummary | null;
};
const homeSnapshotCache = createIeltsViewCache<IeltsHomeSnapshot>();

const IeltsHome: React.FC = () => {
  const [warm] = useState(() => homeSnapshotCache.get());
  const navigate = useNavigate();
  const dashboardEventTrackedRef = useRef(false);
  const landingEventTrackedRef = useRef(false);
  const authUserIdRef = useRef<string | null>(warm?.userId ?? null);
  const primeRedirectUrl = '/ielts/apply-prime';
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [readingSets, setReadingSets] = useState<IELTSReadingSet[]>([]);
  const [listeningSets, setListeningSets] = useState<IELTSListeningSet[]>([]);
  const [writingTasks, setWritingTasks] = useState<IELTSWritingTask[]>([]);
  const [speakingTasks, setSpeakingTasks] = useState<IELTSSpeakingTask[]>([]);
  const [completedTasks, setCompletedTasks] = useState<UserCompletedTasks>({ reading: [], listening: [], writing: [], speaking: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userTier, setUserTier] = useState('free');
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(warm));
  const [authUserId, setAuthUserId] = useState<string | null>(warm?.userId ?? null);
  const [authResolved, setAuthResolved] = useState(Boolean(warm));
  const [userRole, setUserRole] = useState<string>(warm?.role ?? 'student');
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(warm?.platformAdmin ?? false);
  const [canAdministerSchool, setCanAdministerSchool] = useState(warm?.canAdminister ?? false);
  const [hasSchoolMembership, setHasSchoolMembership] = useState(warm?.hasSchool ?? false);
  const [profileContextLoaded, setProfileContextLoaded] = useState(Boolean(warm));
  const [profileContextError, setProfileContextError] = useState(false);
  const [profileContextRetry, setProfileContextRetry] = useState(0);
  const [extraPracticeEnabled, setExtraPracticeEnabled] = useState<boolean | null>(null);
  const [extraPracticeAccessError, setExtraPracticeAccessError] = useState(false);
  const [extraPracticeRetry, setExtraPracticeRetry] = useState(0);
  const [dashboardSummary, setDashboardSummary] = useState<IeltsDashboardSummary | null>(warm?.summary ?? null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardLoaded, setDashboardLoaded] = useState(Boolean(warm?.summary));
  const isPrimeUser = isIeltsPrime({ tier: userTier });
  const ieltsAccount = useIeltsAccount();
  // Owner decision 2026-11-05: practice outside the course is part of IELTS Prime. Learners without Prime or a school
  // IELTS seat open tasks only through the course (free Unit 1 and V1); every catalog task leads them to Prime.
  const canAccessRequiredTier = (requiredTier?: string | null) =>
    isPrimeUser || (ieltsAccount?.audience === 'school' && (!requiredTier || requiredTier === 'free'));
  // IELTS access model (owner decision 2026-11-05): staff get the programme workspace only when their school's
  // agreement includes IELTS; school learners get the school home only with an IELTS seat. Everyone else, including
  // school students without a seat, uses the independent learner home (course, Prime).
  const schoolLearner = ieltsAccount?.audience === 'school';
  const isSchoolStaffRole = canAdministerSchool || normalizeIeltsRole(userRole) === 'teacher';
  const waitingForIeltsAccount = isAuthenticated && !isPlatformAdmin && isSchoolStaffRole && !ieltsAccount;
  const isIeltsAdminLandingRole = isPlatformAdmin || (isSchoolStaffRole && schoolLearner);
  const isSchoolStudentWorkspace = profileContextLoaded && !profileContextError && schoolLearner && !isIeltsAdminLandingRole && new URLSearchParams(window.location.search).get('view') !== 'library';
  const shouldUseSchoolAdminShell = profileContextLoaded
    && canAdministerSchool
    && schoolLearner
    && !isPlatformAdmin
    && !profileContextError;
  const canOpenReviewQueue = canAccessIeltsReviewQueue({
    role: userRole,
    is_admin: isPlatformAdmin,
    can_administer_school: canAdministerSchool,
  });

  // Stop background music when entering IELTS section
  useEffect(() => {
    stopBackgroundMusic();
    return () => {
      if (musicEnabled) {
        resumeBackgroundMusic();
      }
    };
  }, []);

  const toggleMusic = () => {
    if (musicEnabled) {
      stopBackgroundMusic();
      setMusicEnabled(false);
    } else {
      resumeBackgroundMusic();
      setMusicEnabled(true);
    }
  };

  const redirectToPrime = () => {
    if (!isAuthenticated) {
      requireGoogleSignIn(primeRedirectUrl);
      return;
    }
    navigate(primeRedirectUrl);
  };

  const requireGoogleSignIn = (destination: string) => {
    window.sessionStorage.setItem('ielts_auth_intent', destination);
    navigate(destination === primeRedirectUrl ? '/ielts/apply-prime' : destination);
  };

  const openTask = (destination: string, isLocked: boolean) => {
    if (!isAuthenticated && destination !== '/ielts/trial-test-2') {
      requireGoogleSignIn(destination);
      return;
    }
    if (isLocked) {
      redirectToPrime();
      return;
    }
    navigate(destination);
  };

  useEffect(() => {
    let active = true;
    const syncSession = (session: { user?: { id?: string | null } | null } | null) => {
      if (!active) return;
      const nextUserId = session?.user?.id ?? null;
      if (authUserIdRef.current !== nextUserId) {
        authUserIdRef.current = nextUserId;
        dashboardEventTrackedRef.current = false;
        landingEventTrackedRef.current = false;
        setProfileContextLoaded(false);
        setProfileContextError(false);
        setUserRole('student');
        setCanAdministerSchool(false);
        setIsPlatformAdmin(false);
        setHasSchoolMembership(false);
        setDashboardSummary(null);
        setDashboardLoaded(false);
        setExtraPracticeEnabled(null);
      }
      setAuthUserId(nextUserId);
      setIsAuthenticated(Boolean(nextUserId));
      setAuthResolved(true);
    };

    supabase.auth.getSession()
      .then(({ data }) => {
        if (active) {
          syncSession(data.session);
        }
      })
      .catch(() => {
        if (active) {
          syncSession(null);
        }
      });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      syncSession(session);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (!profileContextLoaded || profileContextError || isSchoolStudentWorkspace || isIeltsAdminLandingRole) return;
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
  }, [authUserId, profileContextLoaded, profileContextError, isSchoolStudentWorkspace, isIeltsAdminLandingRole]);

  useEffect(() => {
    let active = true;

    const loadProfileContext = async () => {
      if (!authResolved) return;

      const warmProfile = Boolean(authUserId) && homeSnapshotCache.get()?.userId === authUserId;
      if (!warmProfile) {
        setProfileContextLoaded(false);
        setCanAdministerSchool(false);
        setHasSchoolMembership(false);
      }
      setProfileContextError(false);

      if (!isAuthenticated || !authUserId) {
        setUserRole('student');
        setIsPlatformAdmin(false);
        setProfileContextLoaded(true);
        return;
      }

      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError || !auth?.user || auth.user.id !== authUserId) {
        setProfileContextError(true);
        setProfileContextLoaded(true);
        return;
      }

      const [{ data: profile, error: profileError }, capabilityResolution] = await Promise.all([
        supabase
          .from('users')
          .select('role, is_admin')
          .eq('id', auth.user.id)
          .maybeSingle(),
        resolveMySchoolCapabilities(),
      ]);
      if (!active) return;

      const typedProfile = profile as { role?: string | null; is_admin?: boolean | null } | null;
      const resolvedRole = normalizeIeltsRole(typedProfile?.role);
      const platformAdmin = !profileError && (
        Boolean(typedProfile?.is_admin)
        || resolvedRole === 'admin'
        || resolvedRole === 'superadmin'
      );
      const schoolCapabilities = capabilityResolution.status === 'ready'
        ? capabilityResolution.capabilities
        : null;

      setUserRole(typedProfile?.role || 'student');
      setIsPlatformAdmin(platformAdmin);
      setCanAdministerSchool(Boolean(schoolCapabilities?.can_administer));
      setHasSchoolMembership(Boolean(schoolCapabilities));

      if ((profileError && !schoolCapabilities?.can_administer) || (capabilityResolution.status === 'error' && !platformAdmin)) {
        setProfileContextError(true);
        homeSnapshotCache.clear();
      } else {
        const previous = homeSnapshotCache.get();
        homeSnapshotCache.set({
          userId: auth.user.id,
          role: typedProfile?.role || 'student',
          platformAdmin,
          canAdminister: Boolean(schoolCapabilities?.can_administer),
          hasSchool: Boolean(schoolCapabilities),
          summary: previous?.userId === auth.user.id ? previous.summary : null,
        });
      }
      setProfileContextLoaded(true);
    };

    void loadProfileContext().catch(() => {
      if (!active) return;
      setProfileContextError(true);
      setProfileContextLoaded(true);
    });
    return () => { active = false; };
  }, [authResolved, authUserId, isAuthenticated, profileContextRetry]);

  useEffect(() => {
    if (!profileContextLoaded || profileContextError || isIeltsAdminLandingRole) return;
    if (landingEventTrackedRef.current) return;
    landingEventTrackedRef.current = true;
    trackIeltsFunnelEvent('landing_view', {
      user_type: hasSchoolMembership ? 'school' : 'independent',
    });
  }, [profileContextLoaded, profileContextError, isIeltsAdminLandingRole, hasSchoolMembership]);

  useEffect(() => {
    if (!shouldUseSchoolAdminShell) return;
    navigate(schoolAdminIeltsUrl('ielts-overview'), { replace: true });
  }, [navigate, shouldUseSchoolAdminShell]);


  useEffect(() => {
    let active = true;
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    if (!profileContextLoaded || profileContextError || !isAuthenticated || isIeltsAdminLandingRole) {
      setDashboardSummary(null);
      setDashboardLoading(false);
      setDashboardLoaded(false);
      return () => { active = false; };
    }

    if (isSchoolStudentWorkspace) return () => { active = false; };

    const loadDashboard = async () => {
      const warmSummary = homeSnapshotCache.get()?.userId === authUserId && Boolean(homeSnapshotCache.get()?.summary);
      if (!warmSummary) {
        setDashboardLoading(true);
        setDashboardLoaded(false);
      }
      const recentSubmittedAt = Number(window.localStorage.getItem('ielts_diagnostic_submitted_recently') || 0);
      const shouldRetryDiagnostic = recentSubmittedAt > 0 && Date.now() - recentSubmittedAt < 2 * 60 * 1000;
      const maxAttempts = shouldRetryDiagnostic ? 3 : 1;
      let latestSummary: IeltsDashboardSummary | null = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          latestSummary = await fetchIeltsDashboardSummary();
        } catch {
          latestSummary = null;
        }
        if (!active) return;
        if (!shouldRetryDiagnostic || latestSummary?.diagnostic.completed || attempt === maxAttempts) break;
        await wait(450);
      }

      if (!active) return;
      const snapshot = homeSnapshotCache.get();
      if (snapshot && snapshot.userId === authUserId) homeSnapshotCache.set({ ...snapshot, summary: latestSummary });
      setDashboardSummary(latestSummary);
      setDashboardLoaded(true);
      setDashboardLoading(false);
      if (shouldRetryDiagnostic) window.localStorage.removeItem('ielts_diagnostic_submitted_recently');

      if (latestSummary && !dashboardEventTrackedRef.current) {
        dashboardEventTrackedRef.current = true;
        trackIeltsFunnelEvent(latestSummary.isPrimeActive ? 'prime_dashboard_viewed' : 'dashboard_viewed', {
          skill: latestSummary.diagnostic.skill,
          task_id: latestSummary.diagnostic.taskId,
          score_percent: latestSummary.diagnostic.practiceScorePercent,
          plan: latestSummary.subscription.plan,
          user_type: hasSchoolMembership ? 'school' : 'independent',
        });
      }
    };

    void loadDashboard();
    return () => { active = false; };
  }, [profileContextLoaded, profileContextError, authUserId, isAuthenticated, isIeltsAdminLandingRole, hasSchoolMembership, isSchoolStudentWorkspace]);

  useEffect(() => {
    let active = true;
    const loadExtraPracticeSetting = async () => {
      if (!profileContextLoaded || profileContextError || isIeltsAdminLandingRole || isSchoolStudentWorkspace) return;
      if (!isAuthenticated) {
        if (active) {
          setExtraPracticeEnabled(true);
          setExtraPracticeAccessError(false);
        }
        return;
      }
      setExtraPracticeEnabled(null);
      setExtraPracticeAccessError(false);
      try {
        const access = await resolveIeltsExtraPracticeAccess();
        if (!active) return;
        setExtraPracticeEnabled(access.enabled);
        setExtraPracticeAccessError(access.status === 'error');
      } catch {
        if (!active) return;
        setExtraPracticeEnabled(false);
        setExtraPracticeAccessError(true);
      }
    };
    void loadExtraPracticeSetting();
    return () => { active = false; };
  }, [authUserId, isAuthenticated, extraPracticeRetry, profileContextLoaded, profileContextError, isIeltsAdminLandingRole, isSchoolStudentWorkspace]);

  useEffect(() => {
    const loadTasks = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!isAuthenticated) {
          const previews = await fetchPublicIeltsTaskPreviews();
          const excludedListeningTitles = new Set([
            'IELTS Listening Sample Task 1 (Form Completion)',
            'IELTS Listening Sample Task 2 (Form Completion)',
          ]);
          setReadingSets(previews.filter((item) => item.skill === 'reading').map((item) => ({
            id: item.id,
            slug: item.slug || `reading-${item.id}`,
            title: item.title,
            description: item.description,
            level: item.level || 'IELTS',
            est_band_min: item.est_band_min,
            est_band_max: item.est_band_max,
            duration_minutes: item.duration_minutes || 60,
            passage_text: null,
            required_tier: item.required_tier,
            created_by: null,
            created_at: item.sort_order || '',
            is_active: true,
          } as IELTSReadingSet)));
          setListeningSets(previews.filter((item) => item.skill === 'listening' && !excludedListeningTitles.has(item.title)).map((item) => ({
            id: item.id,
            slug: item.slug || `listening-${item.id}`,
            title: item.title,
            description: item.description,
            instructions: null,
            example_prompt: null,
            example_answer: null,
            section_label: null,
            question_range_label: null,
            level: item.level || 'IELTS',
            est_band_min: item.est_band_min,
            est_band_max: item.est_band_max,
            duration_minutes: item.duration_minutes || 30,
            audio_url: '',
            created_by: null,
            created_at: item.sort_order || '',
            is_active: true,
          } as IELTSListeningSet)));
          setWritingTasks(previews.filter((item) => item.skill === 'writing').map((item) => ({
            id: item.id,
            slug: item.slug || `writing-${item.id}`,
            task_type: item.level || 'task2',
            title: item.title,
            prompt: item.description || 'Sign in with Google to view the full writing prompt.',
            bands_target: item.est_band_max ? String(item.est_band_max) : '6.5+',
            sample_answer: null,
            created_by: null,
            created_at: item.sort_order || '',
            is_active: true,
          } as IELTSWritingTask)));
          setSpeakingTasks(previews.filter((item) => item.skill === 'speaking').map((item) => ({
            id: item.id,
            slug: item.slug || `speaking-${item.id}`,
            part: Number(item.level?.replace(/[^0-9]/g, '')) || 1,
            prompt: item.description || item.title,
            follow_ups: null,
            created_by: null,
            created_at: item.sort_order || '',
            is_active: true,
          } as IELTSSpeakingTask)));
          setCompletedTasks({ reading: [], listening: [], writing: [], speaking: [] });
          return;
        }

        const [reading, listening, writing, speaking, completed] = await Promise.all([
          fetchActiveReadingSets(),
          fetchActiveListeningSets(),
          fetchActiveWritingTasks(),
          fetchActiveSpeakingTasks(),
          fetchUserCompletedTasks(),
        ]);

        setReadingSets(reading.map((set, index) => ({ ...set, required_tier: set.required_tier || (index > 0 ? 'prime_prep_user' : 'free') })));
        const excludedListeningTitles = new Set([
          'IELTS Listening Sample Task 1 (Form Completion)',
          'IELTS Listening Sample Task 2 (Form Completion)',
        ]);
        const filteredListening = listening.filter((set) => !excludedListeningTitles.has(set.title));
        setListeningSets(filteredListening);
        setWritingTasks(writing);
        setSpeakingTasks(speaking);
        setCompletedTasks(completed);
      } catch (loadError) {
        const message = loadError instanceof Error ? loadError.message : 'Failed to load IELTS tasks.';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    };

    if (profileContextLoaded && !profileContextError && !isIeltsAdminLandingRole && !isSchoolStudentWorkspace) {
      void loadTasks();
      return;
    }
    setIsLoading(false);
  }, [authUserId, isAuthenticated, profileContextLoaded, profileContextError, isIeltsAdminLandingRole, isSchoolStudentWorkspace]);

  // GSAP is already installed in this project and powers the IELTS hero components.

  const startDiagnostic = () => {
    openTask('/ielts/listening-screener', false);
  };

  // One front door: a signed-out visitor gets the same start page the adverts lead to, not a second, different pitch.
  const sendToFrontDoor = authResolved && !isAuthenticated && typeof window !== 'undefined' && !window.location.search && !window.location.hash;
  useEffect(() => {
    if (!sendToFrontDoor) return;
    const native = Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
    if (native) { navigate('/ielts/start', { replace: true }); return; }
    try { window.location.replace('/ielts-prep'); } catch { /* stay on this page */ }
  }, [sendToFrontDoor, navigate]);

  const shouldShowDashboardLoading = !authResolved || (isAuthenticated && !isIeltsAdminLandingRole && (
    !profileContextLoaded
    || (!isSchoolStudentWorkspace && (dashboardLoading || (!dashboardLoaded && !dashboardSummary)))
  ));

  if (isAuthenticated && profileContextLoaded && profileContextError) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg,#0f172a,#172554 48%,#4c1d95)', color: '#e0f2fe', display: 'grid', placeItems: 'center', padding: '1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <div role="alert" style={{ width: 'min(100%, 520px)', background: 'rgba(15,23,42,0.82)', border: '1px solid rgba(248,113,113,0.42)', borderRadius: '1.25rem', padding: 'clamp(1.5rem,4vw,2.25rem)', textAlign: 'center', boxShadow: '0 24px 70px rgba(2,6,23,0.35)' }}>
          <h1 style={{ margin: 0, color: '#fff', fontSize: 'clamp(1.45rem,5vw,2.15rem)' }}>Your IELTS access could not be verified.</h1>
          <p style={{ margin: '0.75rem auto 0', color: '#cbd5e1', lineHeight: 1.6, maxWidth: 420 }}>No administrator or student workspace has been opened. Check your connection and try again.</p>
          <button type="button" onClick={() => setProfileContextRetry((value) => value + 1)} style={{ marginTop: '1rem', border: 0, borderRadius: 999, background: '#fff', color: '#1e3a8a', padding: '.75rem 1rem', fontWeight: 700, cursor: 'pointer' }}>Try again</button>
        </div>
      </div>
    );
  }

  if (shouldShowDashboardLoading || shouldUseSchoolAdminShell || waitingForIeltsAccount) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg,#0f172a,#172554 48%,#4c1d95)', color: '#e0f2fe', display: 'grid', placeItems: 'center', padding: '1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        <div style={{ width: 'min(100%, 520px)', background: 'rgba(15,23,42,0.72)', border: '1px solid rgba(125,211,252,0.24)', borderRadius: '1.25rem', padding: 'clamp(1.5rem,4vw,2.25rem)', textAlign: 'center', boxShadow: '0 24px 70px rgba(2,6,23,0.35)' }}>
          <div style={{ fontSize: '2.25rem', marginBottom: '0.75rem' }}>🎧</div>
          <p style={{ margin: '0 0 0.45rem', color: '#67e8f9', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>Brains Heist IELTS</p>
          <h1 style={{ margin: 0, color: '#fff', fontSize: 'clamp(1.45rem,5vw,2.25rem)', letterSpacing: '-0.04em' }}>Loading your IELTS dashboard…</h1>
          <p style={{ margin: '0.75rem auto 0', color: '#cbd5e1', lineHeight: 1.6, maxWidth: 420 }}>We’re checking your profile and diagnostic result.</p>
        </div>
      </div>
    );
  }

  if (isIeltsAdminLandingRole) {
    return <React.Suspense fallback={<p role="status">Loading IELTS programme…</p>}><IeltsProgrammeWorkspace /></React.Suspense>;
  }


  if (isSchoolStudentWorkspace) {
    return <IeltsStudentShell active="home"><IeltsStudentHome key={authUserId + '-home'} /></IeltsStudentShell>;
  }

  const formatDate = (value?: string | null) => {
    if (!value) return 'Not available yet';
    if (value === 'Practice activity available') return value;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Not available yet' : date.toLocaleDateString(displayDateLocale(), { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (isAuthenticated && dashboardSummary && !isIeltsAdminLandingRole) {
    const summary = dashboardSummary;
    const activePrime = summary.isPrimeActive;
    const lapsedPrime = Boolean(summary.subscription.status && summary.subscription.status !== 'active');
    const recommendedSkill = summary.weakestSkill || 'reading';
    const recommendedRoute = '/ielts/course';
    const taskTotal = Object.values(summary.tasks).reduce((sum, list) => sum + list.length, 0);
    const completedTotal = Object.values(summary.skillProgress).reduce((sum, progress) => sum + progress.completedTaskCount, 0);
    const shell: React.CSSProperties = { minHeight: '100vh', background: 'var(--bh-ielts-background)', color: 'var(--bh-ielts-foreground)', fontFamily: 'var(--bh-ielts-font-body)', padding: 'clamp(1rem,3vw,2rem)' };
    const whiteCard: React.CSSProperties = { background: 'rgba(255,255,255,0.92)', border: '1px solid rgba(148,163,184,0.28)', borderRadius: '1.25rem', padding: '1.1rem', boxShadow: '0 18px 45px rgba(15,23,42,0.08)' };
    const skillCards = [
      { skill: 'reading' as const, label: 'Reading', benefit: 'Build speed, scanning, and evidence matching.', progress: summary.skillProgress.reading },
      { skill: 'writing' as const, label: 'Writing', benefit: 'Structure essays and get feedback when Prime tools are available.', progress: summary.skillProgress.writing },
      { skill: 'listening' as const, label: 'Listening', benefit: 'Improve detail accuracy and distractor control.', progress: summary.skillProgress.listening },
      { skill: 'speaking' as const, label: 'Speaking', benefit: 'Practise fluent answers with clear response patterns.', progress: summary.skillProgress.speaking },
    ];
    if (!summary.diagnostic.completed) {
      return <IeltsStudentShell active="home" eyebrow="Brains Heist IELTS" title="Your IELTS home" lead="Your course, your starting checks and saved results in one place."><div style={{ display: 'grid', gap: '1rem' }}><IeltsHomeSpeakingMock /><IeltsCourseEntryCard onNavigate={navigate} /><IeltsScreenerHub key={authUserId} />{schoolLearner && <IeltsSchoolLearnerLinks onNavigate={navigate} />}</div></IeltsStudentShell>;
    }
    if (activePrime) {
      return (
        <IeltsPrimeDashboard
          summary={summary}
          lapsedPrime={lapsedPrime}
          taskTotal={taskTotal}
          completedTotal={completedTotal}
          recommendedSkill={recommendedSkill}
          recommendedRoute={recommendedRoute}
          onNavigate={navigate}
          onRedirectToPrime={redirectToPrime}
          formatDate={formatDate}
          showSchoolLinks={schoolLearner}
        />
      );
    }
    return <div style={shell}><main style={{ maxWidth: 1120, margin: '0 auto', display: 'grid', gap: '1rem' }}><section style={{ ...whiteCard, background: 'linear-gradient(135deg,#0f172a,#172554 48%,#4c1d95)', color: '#fff', padding: 'clamp(1.3rem,4vw,2.2rem)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}><div><span style={{ display: 'inline-flex', background: activePrime ? 'rgba(34,197,94,.16)' : 'rgba(251,191,36,.16)', border: '1px solid rgba(255,255,255,.22)', borderRadius: 999, padding: '.35rem .7rem', fontWeight: 700, color: activePrime ? '#bbf7d0' : '#fde68a' }}>{activePrime ? 'IELTS Prime Active' : lapsedPrime ? 'Prime access needs renewal' : 'Listening screener complete'}</span><h1 style={{ margin: '.8rem 0 .35rem', fontSize: 'clamp(2rem,5vw,3.7rem)', letterSpacing: '-0.05em' }}>Welcome back, {summary.displayName || 'IELTS learner'}.</h1><p style={{ margin: 0, color: '#cbd5e1' }}>{activePrime ? 'Continue your premium IELTS practice dashboard.' : 'Your screener gives you one useful practice signal. Broader evidence is needed before Brains Heist shows IELTS readiness.'}</p></div><button type="button" onClick={() => navigate(recommendedRoute)} style={{ alignSelf: 'center', background: '#fff', color: '#312e81', border: 0, borderRadius: 999, padding: '.9rem 1.15rem', fontWeight: 700, cursor: 'pointer' }}>Continue Learning →</button></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '.75rem', marginTop: '1.1rem' }}>{[['Screener score', summary.diagnostic.practiceScorePercent !== null ? `${Math.round(summary.diagnostic.practiceScorePercent)}%` : 'Completed'], ['Target Band', summary.targetBand ? `${summary.targetBand}.0` : 'Set when ready'], ['Plan', summary.subscription.plan || (activePrime ? 'Prime access active' : 'Free')], ['Status', summary.subscription.status || (activePrime ? 'active' : 'free')], ['Started', formatDate((summary.subscription as any).current_period_start)], ['Renewal', formatDate(summary.subscription.current_period_end)]].map(([k,v]) => <div key={k} style={{ background: 'rgba(15,23,42,.48)', border: '1px solid rgba(148,163,184,.22)', borderRadius: '.9rem', padding: '.85rem' }}><div style={{ color: '#94a3b8', fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase' }}>{k}</div><div style={{ color: '#fff', fontWeight: 700, marginTop: '.2rem' }}>{v}</div></div>)}</div></section><IeltsHomeSpeakingMock /><IeltsCourseEntryCard onNavigate={navigate} /><IeltsScreenerHub key={authUserId} />{schoolLearner && <IeltsSchoolLearnerLinks onNavigate={navigate} />}<section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '1rem' }}><div style={whiteCard}><b>Listening screener complete</b><p>Completed {formatDate(summary.diagnostic.completedAt)}</p></div><div style={whiteCard}><b>Tasks completed</b><p>{completedTotal} completed · {taskTotal || 'No'} available</p></div><div style={whiteCard}><b>Suggested next track</b><p>{recommendedSkill ? recommendedSkill[0].toUpperCase()+recommendedSkill.slice(1) : 'Reading'}</p></div><div style={whiteCard}><b>Recent activity</b><p>{formatDate(summary.recentActivity)}</p></div></section><section style={whiteCard}><h2 style={{ marginTop: 0 }}>{activePrime ? 'Skill tracks' : 'Your screener result and next step'}</h2>{!activePrime && <p style={{ color: '#475569' }}>IELTS Prime helps turn this practice signal into a broader study path. Prime sections are previewed below without pretending the screener is a full readiness result.</p>}<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: '.8rem' }}>{skillCards.map(card => <IeltsSkillTrack key={card.skill} label={card.label} benefit={card.benefit} progress={card.progress} locked={!activePrime && ['writing','speaking'].includes(card.skill)} onNavigate={navigate} onUnlock={redirectToPrime}/>)}</div></section>{!activePrime && <section style={{ ...whiteCard, borderColor: '#c4b5fd' }}><h2 style={{ marginTop: 0 }}>{lapsedPrime ? 'Renew IELTS Prime' : 'Unlock IELTS Prime'}</h2><p style={{ color: '#475569' }}>Writing feedback, Speaking practice, full progress tracking, and a structured IELTS improvement plan are available with Prime. Readiness estimates appear only when the evidence is sufficient.</p><button type="button" onClick={redirectToPrime} style={{ background: 'linear-gradient(135deg,#7c3aed,#2563eb)', color: '#fff', border: 0, borderRadius: 999, padding: '.85rem 1.1rem', fontWeight: 700, cursor: 'pointer' }}>{lapsedPrime ? 'Renew IELTS Prime' : 'Explore IELTS Prime'}</button></section>}{activePrime && summary.subscription.management_url && <a href={summary.subscription.management_url} style={{ color: '#334155', fontWeight: 700 }}>Manage subscription</a>}{ieltsAccount?.inSchool && <button onClick={() => navigate('/')} style={{ padding: '.75rem', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '.75rem', cursor: 'pointer' }}>← Back to Brains Heist Game</button>}</main></div>;
  }

  const shouldShowSchoolTools = schoolLearner || canOpenReviewQueue;
  const showPracticeCatalog = extraPracticeEnabled === true && isAuthenticated;
  const practiceCatalogRestricted = isAuthenticated
    && (extraPracticeAccessError || extraPracticeEnabled === false);
  const practiceCatalogResolving = isAuthenticated && extraPracticeEnabled === null;
  const getItems = ['Reviewed original content', 'Clear practice score', 'Task-specific evidence', 'Development areas', 'Next practice step'];
  const steps = [
    { title: 'Start with reviewed content', text: 'Original, reviewed content and server-scored results help you identify what to practise next.', icon: '01' },
    { title: 'See a clear task snapshot', text: 'Review a practice score and the evidence that supports each task-specific observation.', icon: '02' },
    { title: 'Build evidence over time', text: 'Move into broader practice and reviewed feedback before Brains Heist shows readiness conclusions.', icon: '03' },
    { title: 'Upgrade when ready', text: 'Prime tools appear after your result, not before.', icon: '04' },
  ];
  const skills = [
    { title: 'Reading', text: 'Build speed while proving every answer with evidence.', accent: '#0ea5e9' },
    { title: 'Listening', text: 'Catch details, traps, and distractors under test pressure.', accent: '#7c3aed' },
    { title: 'Writing', text: 'Turn structure and feedback into cleaner Task 1 and Task 2 responses.', accent: '#f59e0b' },
    { title: 'Speaking', text: 'Practise fluency, confidence, and complete answers.', accent: '#10b981' },
  ];
  const primeTools = ['Guided practice', 'Writing/Speaking feedback', 'Progress tracking', 'Skill-by-skill dashboard'];
  const sectionTitle: React.CSSProperties = { margin: '0 0 1rem', color: '#0f172a', fontSize: 'clamp(1.55rem,4vw,2.45rem)', letterSpacing: '-0.04em', lineHeight: 1.05 };
  const card: React.CSSProperties = { background: 'rgba(255,255,255,0.92)', border: '1px solid rgba(148,163,184,0.22)', borderRadius: '1.35rem', padding: '1.1rem', boxShadow: '0 18px 48px rgba(15,23,42,0.08)' };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bh-ielts-background)', color: 'var(--bh-ielts-foreground)', fontFamily: 'var(--bh-ielts-font-body)', overflowX: 'hidden' }}>
      <button onClick={toggleMusic} style={{ position: 'fixed', bottom: '1.25rem', right: '1.25rem', width: '3rem', height: '3rem', borderRadius: '50%', background: musicEnabled ? '#dbeafe' : '#ffffff', border: '1px solid #bfdbfe', color: '#1e3a8a', cursor: 'pointer', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, boxShadow: '0 14px 30px rgba(37,99,235,0.16)' }} title={musicEnabled ? 'Turn off music' : 'Turn on music'}>
        {musicEnabled ? '🔊' : '🔇'}
      </button>

      <main style={{ maxWidth: '1140px', margin: '0 auto', padding: '1rem 1rem 4rem' }}>
        <IeltsAnimatedHero onStartDiagnostic={startDiagnostic} authenticated={isAuthenticated} compact={isAuthenticated} />{isAuthenticated && <IeltsReadingEntry />}{isAuthenticated && <div style={{ marginBottom: '1.25rem' }}><IeltsCourseEntryCard onNavigate={navigate} /></div>}

        {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: '0.85rem', padding: '0.85rem', marginBottom: '1rem' }}>{error}</div>}
        {shouldShowSchoolTools && (
          <section style={{ ...card, marginBottom: '1.25rem' }}>
            <h2 style={{ margin: '0 0 0.8rem', color: '#0f172a', fontSize: '1rem' }}>School tools</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
              {schoolLearner && <button type="button" onClick={() => navigate('/ielts/practice/assigned')} style={{ padding: '0.85rem', borderRadius: '0.85rem', border: '1px solid #c4b5fd', background: '#f5f3ff', color: '#5b21b6', fontWeight: 700, cursor: 'pointer' }}>📌 Assigned Practice →</button>}
              {isAuthenticated && <button type="button" onClick={() => navigate('/ielts/journey')} style={{ padding: '0.85rem', borderRadius: '0.85rem', border: '1px solid #bae6fd', background: '#f0f9ff', color: '#075985', fontWeight: 700, cursor: 'pointer' }}>🧭 My IELTS Journey →</button>}
              {canOpenReviewQueue && (
                <button type="button" onClick={() => navigate('/ielts/reviews')} style={{ padding: '0.85rem', borderRadius: '0.85rem', border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#166534', fontWeight: 700, cursor: 'pointer' }}>📝 Review Queue →</button>
              )}
            </div>
          </section>
        )}

        <section style={{ marginBottom: '1.4rem' }}>
          <h2 style={sectionTitle}>What you get</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: '.8rem' }}>{getItems.map((item) => <div key={item} style={card}><span style={{ color: '#2563eb', fontWeight: 700 }}>✓</span><h3 style={{ margin: '.45rem 0 0', fontSize: '1rem' }}>{item}</h3></div>)}</div>
        </section>

        <section style={{ marginBottom: '1.4rem' }}>
          <h2 style={sectionTitle}>How it works</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '.85rem' }}>{steps.map((step) => <div key={step.title} style={card}><span style={{ color: '#2563eb', fontWeight: 700, letterSpacing: '.08em' }}>{step.icon}</span><h3 style={{ margin: '.65rem 0 .35rem' }}>{step.title}</h3><p style={{ margin: 0, color: '#64748b', lineHeight: 1.55 }}>{step.text}</p></div>)}</div>
        </section>

        <section style={{ marginBottom: '1.4rem' }}>
          <h2 style={sectionTitle}>Skill paths</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: '.85rem' }}>{skills.map(skill => <article key={skill.title} className="ix-skill-track"><h3>{skill.title}</h3><p className="ix-muted">{skill.text}</p></article>)}</div>
        </section>

        <section style={{ ...card, marginBottom: '1.4rem', background: 'linear-gradient(135deg,#ffffff,#f5f3ff)' }}>
          <h2 style={sectionTitle}>Prime starts after you see your result — not before.</h2>
          <p style={{ color: '#475569', lineHeight: 1.7, maxWidth: 760 }}>Prime is a focused next step for learners who want deeper feedback and a clearer plan after the free diagnostic has shown the gap.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: '.75rem', marginTop: '1rem' }}>{primeTools.map((tool) => <div key={tool} style={{ border: '1px solid #ddd6fe', background: '#fff', borderRadius: '1rem', padding: '.9rem', color: '#4c1d95', fontWeight: 700 }}>🔒 {tool}</div>)}</div>
        </section>

        <section style={{ textAlign: 'center', padding: '1.7rem 1rem 2.2rem' }}>
          <button type="button" onClick={startDiagnostic} style={{ background: 'linear-gradient(135deg,#0ea5e9,#2563eb,#7c3aed)', color: '#fff', border: 'none', borderRadius: '9999px', padding: '1rem 1.45rem', fontWeight: 700, cursor: 'pointer', fontSize: '1rem' }}>View Listening Screener Update →</button>
        </section>

        {practiceCatalogRestricted ? (
          <section
            role={extraPracticeAccessError ? 'alert' : undefined}
            aria-labelledby="ielts-extra-practice-catalog-heading"
            style={{ ...card, marginBottom: '1rem', borderColor: extraPracticeAccessError ? '#fecaca' : '#bae6fd' }}
          >
            <h2 id="ielts-extra-practice-catalog-heading" style={{ margin: 0, color: '#0f172a', fontSize: '1rem' }}>Extra practice catalog</h2>
            <p style={{ margin: '.55rem 0 0', color: '#475569', lineHeight: 1.6 }}>
              {extraPracticeAccessError
                ? 'Extra Practice access could not be verified. Optional practice remains closed until you retry.'
                : schoolLearner
                  ? 'Extra Practice is currently disabled by your school. Assigned work and your IELTS journey remain available.'
                  : 'Extra Practice is not available for this account. Your IELTS dashboard and saved progress remain available.'}
            </p>
            {extraPracticeAccessError ? (
              <button type="button" onClick={() => setExtraPracticeRetry((value) => value + 1)} style={{ marginTop: '.8rem', border: 0, borderRadius: 999, background: '#1d4ed8', color: '#fff', padding: '.7rem 1rem', fontWeight: 700, cursor: 'pointer' }}>Try again</button>
            ) : null}
          </section>
        ) : practiceCatalogResolving ? (
          <section role="status" aria-live="polite" style={{ ...card, marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, color: '#0f172a', fontSize: '1rem' }}>Extra practice catalog</h2>
            <p style={{ margin: '.55rem 0 0', color: '#64748b' }}>Checking Extra Practice access…</p>
          </section>
        ) : showPracticeCatalog ? (
          <details style={{ ...card, marginBottom: '1rem' }}>
            <summary style={{ cursor: 'pointer', color: '#0f172a', fontWeight: 700 }}>Extra practice catalog</summary>
            {/* Free Trial Test Banner · Reading · Listening · Writing · Speaking */}
            <p style={{ color: '#64748b' }}>Full IELTS practice remains available for signed-in learners and school students after the diagnostic funnel.</p>
            {isLoading ? <p style={{ color: '#64748b' }}>Loading practice…</p> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.65rem' }}>
              <button onClick={() => openTask('/ielts/trial-test', !isPrimeUser)} style={{ padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid #fcd34d', background: '#fffbeb', color: '#92400e', fontWeight: 700, cursor: 'pointer' }}>Prime Listening Test 1</button>
              {readingSets.slice(0, 3).map((set, index) => <button key={set.id} onClick={() => openTask(`/ielts/reading/${set.id}`, !canAccessRequiredTier(set.required_tier) || (!isPrimeUser && index > 0 && !set.required_tier))} style={{ padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid #bae6fd', background: '#f0f9ff', color: '#075985', textAlign: 'left', cursor: 'pointer' }}>{ieltsMaterialTitle(set.display_code, set.title)}</button>)}
              {writingTasks.slice(0, 2).map((task, index) => <button key={task.id} onClick={() => openTask(`/ielts/writing/${task.id}`, !canAccessRequiredTier(task.required_tier) || (!isPrimeUser && index > 0 && !task.required_tier))} style={{ padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#166534', textAlign: 'left', cursor: 'pointer' }}>{ieltsMaterialTitle(task.display_code, task.title || "Writing Practice")}</button>)}
              {speakingTasks.slice(0, 2).map((task, index) => <button key={task.id} onClick={() => openTask(`/ielts/speaking/${task.id}`, !canAccessRequiredTier(task.required_tier) || (!isPrimeUser && index > 0 && !task.required_tier))} style={{ padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid #fed7aa', background: '#fff7ed', color: '#9a3412', textAlign: 'left', cursor: 'pointer' }}>{ieltsMaterialTitle(task.display_code, `Speaking Part ${task.part}`)}</button>)}
            </div>}
          </details>
        ) : null}

        {ieltsAccount?.inSchool && <button onClick={() => navigate('/')} style={{ width: '100%', padding: '0.75rem', background: '#ffffff', color: '#475569', border: '1px solid #e2e8f0', borderRadius: '0.75rem', cursor: 'pointer', fontWeight: 700 }}>← Back to Brains Heist Game</button>}
      </main>
    </div>
  );

};

export default IeltsHome;
