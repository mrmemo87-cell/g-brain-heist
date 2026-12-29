import React, { useEffect, useState } from 'react';
import { resolveIeltsExtraPracticeAccess } from '../../../services/ieltsExtraPracticeAccessService';

interface Props { children: React.ReactElement }

const IeltsExtraPracticeGuard: React.FC<Props> = ({ children }) => {
  const [state, setState] = useState<{ loading: boolean; allowed: boolean; error: boolean; school: boolean }>({ loading: true, allowed: false, error: false, school: true });

  useEffect(() => {
    let active = true;
    void resolveIeltsExtraPracticeAccess().then((access) => {
      if (!active) return;
      setState({ loading: false, allowed: access.status === 'ready' && (access.isAdmin || access.enabled), error: access.status === 'error', school: Boolean(access.schoolId) });
    }).catch(() => {
      if (!active) return;
      setState({ loading: false, allowed: false, error: true, school: true });
    });
    return () => { active = false; };
  }, []);

  if (state.loading) return <div style={{ padding: '1rem' }}>Loading…</div>;
  if (state.error) {
    return <div role="alert" style={{ padding: '1.5rem', maxWidth: 640, margin: '2rem auto', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 12, color: '#991b1b' }}>Extra Practice access could not be verified. Refresh the page and try again.</div>;
  }
  if (!state.allowed) {
    // A learner without a school reaches practice through the course, not through a school's Extra Practice switch.
    if (!state.school) {
      return <div style={{ padding: '1.5rem', maxWidth: 640, margin: '2rem auto', background: '#fff7ed', border: '1px solid #fdba74', borderRadius: 12, color: '#9a3412' }}>This task is part of the course. <a href="/ielts/course" style={{ color: '#9a3412', fontWeight: 700 }}>Open your course map</a> and start it from its unit.</div>;
    }
    return <div style={{ padding: '1.5rem', maxWidth: 640, margin: '2rem auto', background: '#fff7ed', border: '1px solid #fdba74', borderRadius: 12, color: '#9a3412' }}>Extra Practice is currently disabled by your school.</div>;
  }
  return children;
};

export default IeltsExtraPracticeGuard;
