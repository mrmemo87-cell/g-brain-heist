// Visual & UX Bible 13.14 (1.29.0): learners without a school see a Speaking practice mock they were given on Home too.
// Nothing renders when there is none, so every other learner's Home is unchanged.
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ENGLISH_CONTENT, useIeltsLocale } from '../../../i18n/ielts/IeltsLocaleContext';
import { MOCK_META, useSpeakingMocks } from './IeltsSpeakingMockWork';

const STATE = { ready: 'New', in_progress: 'In progress', finished: 'Finished', reviewed: 'Checked' } as const;

export default function IeltsHomeSpeakingMock() {
  const navigate = useNavigate();
  const { t, known } = useIeltsLocale();
  const mocks = useSpeakingMocks() ?? [];
  const mock = mocks.find((m) => m.state === 'in_progress') ?? mocks.find((m) => m.state === 'ready') ?? mocks[0];
  if (!mock) return null;
  const open = mock.state === 'ready' || mock.state === 'in_progress';
  const meta = open ? known(MOCK_META) : t(mock.state === 'reviewed' ? 'Your feedback is ready.' : 'Brains Heist will listen to it and share feedback.');
  const label = t(mock.state === 'ready' ? 'Start the mock' : mock.state === 'in_progress' ? 'Continue the mock' : mock.state === 'reviewed' ? 'See feedback' : 'Open');
  return (
    <section aria-labelledby="home-speaking-mock" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.25rem', background: 'var(--bh-ielts-surface)', color: 'var(--bh-ielts-foreground)', border: '1px solid var(--bh-ielts-border)', borderRadius: 'var(--bh-ielts-radius-lg)', boxShadow: 'var(--bh-ielts-shadow-md)' }}>
      <div style={{ flex: '1 1 240px', minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: '.85rem', fontWeight: 700, color: 'var(--bh-ielts-primary)' }}>{t(STATE[mock.state])} · {t('Speaking practice mock')}</p>
        <h2 id="home-speaking-mock" style={{ margin: '.2rem 0', fontSize: '1.15rem' }} {...ENGLISH_CONTENT}>{mock.title}</h2>
        <p style={{ margin: 0, fontSize: '.95rem', lineHeight: 1.5 }}>{meta}</p>
      </div>
      <button type="button" onClick={() => navigate(open ? `/ielts/speaking-mock/${mock.assignment_id}` : '/ielts/speaking-mock')} style={{ border: 0, cursor: 'pointer', font: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: '.7rem 1.2rem', borderRadius: 999, background: 'var(--bh-ielts-primary)', color: '#fff', fontWeight: 700 }}>{label}</button>
    </section>
  );
}
