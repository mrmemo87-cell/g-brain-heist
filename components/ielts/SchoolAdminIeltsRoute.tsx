import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { resolveMySchoolCapabilities } from '../../services/schoolAdminService';
import { getEntitlements } from '../../services/entitlementService';
import { subscribeToAccountChanges } from '../../src/lib/accountChange';
import {
  isValidSchoolAdminIeltsReviewAttemptId,
  isValidSchoolAdminIeltsRouteExamId,
  schoolAdminIeltsUrl,
  type SchoolAdminIeltsTab,
  type SchoolAdminIeltsReviewSkill,
} from '../../src/lib/schoolAdminIeltsNavigation';

interface SchoolAdminIeltsRouteProps {
  children: React.ReactNode;
  ieltsTab: SchoolAdminIeltsTab;
  reviewFromRoute?: boolean;
  monitorFromRoute?: boolean;
}

type AdminAccessState = 'loading' | 'school_admin' | 'not_school_admin' | 'error';

// A learner's answer from an earlier page ("not a school admin, show the page"). Every page still asks again, but a
// learner moving between pages starts from it and does not see "Opening the authorised workspace…" each time. Only
// that answer is kept: an admin is always checked afresh, and a change of account clears it.
let learnerBefore = false;
// Signing out, or signing in as someone else, forgets it even when no IELTS page is open at that moment.
try { subscribeToAccountChanges(() => { learnerBefore = false; }); } catch { /* no sign-in events here */ }

const SchoolAdminIeltsRoute: React.FC<SchoolAdminIeltsRouteProps> = ({ children, ieltsTab, reviewFromRoute = false, monitorFromRoute = false }) => {
  const [adminAccess, setAccess] = useState<AdminAccessState>(() => (learnerBefore ? 'not_school_admin' : 'loading'));
  const setAdminAccess = useCallback((next: AdminAccessState) => { learnerBefore = next === 'not_school_admin'; setAccess(next); }, []);
  const requestIdRef = useRef(0);
  const params = useParams<{ skill?: string; attemptId?: string; examEventId?: string }>();

  const checkAccess = useCallback(async (quiet = false) => {
    const requestId = ++requestIdRef.current;
    if (!quiet) setAdminAccess('loading');
    const resolution = await resolveMySchoolCapabilities();
    if (requestId !== requestIdRef.current) return;
    if (resolution.status === 'error') {
      // A check that fails behind a page the learner is already using leaves that page alone.
      if (!quiet) setAdminAccess('error');
      return;
    }
    if (!resolution.capabilities?.can_administer) {
      setAdminAccess('not_school_admin');
      return;
    }
    // Only a school whose agreement includes IELTS has an IELTS admin workspace; staff of other schools use IELTS
    // as learners.
    const schoolHasIelts = await getEntitlements()
      .then((e) => e.programmeAccess.ielts.available || e.programmeAccess.ielts.purchased)
      .catch(() => true);
    if (requestId !== requestIdRef.current) return;
    setAdminAccess(schoolHasIelts ? 'school_admin' : 'not_school_admin');
  }, [setAdminAccess]);

  useEffect(() => {
    void checkAccess(learnerBefore);
    // Only a different account re-checks access; token refreshes on tab return keep the workspace mounted.
    const unsubscribe = subscribeToAccountChanges(() => { void checkAccess(); });
    return () => {
      requestIdRef.current += 1;
      unsubscribe();
    };
  }, [checkAccess]);

  if (adminAccess === 'loading') {
    return <div className="ielts-page-wait" role="status" aria-label="Opening the authorised workspace…"><span aria-hidden="true" /></div>;
  }

  if (adminAccess === 'error') {
    return (
      <div role="alert" className="min-h-screen bg-white p-6 text-center text-slate-700">
        <p className="font-semibold">School administration access could not be verified.</p>
        <p className="mt-2 text-sm text-slate-600">Check your connection, then try again. No standalone administrator tools have been opened.</p>
        <button type="button" onClick={() => void checkAccess()} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          Try again
        </button>
      </div>
    );
  }

  if (adminAccess === 'school_admin') {
    const skill = params.skill === 'speaking' ? 'speaking' : params.skill === 'writing' ? 'writing' : null;
    const attemptId = params.attemptId?.trim() ?? '';
    const review = reviewFromRoute && skill && isValidSchoolAdminIeltsReviewAttemptId(attemptId)
      ? { skill: skill as SchoolAdminIeltsReviewSkill, attemptId }
      : null;
    const routeExamId = params.examEventId?.trim() ?? '';
    const monitorExamId = monitorFromRoute && isValidSchoolAdminIeltsRouteExamId(routeExamId)
      ? routeExamId
      : null;
    return <Navigate replace to={schoolAdminIeltsUrl(ieltsTab, review, monitorExamId)} />;
  }

  return <>{children}</>;
};

export default SchoolAdminIeltsRoute;
