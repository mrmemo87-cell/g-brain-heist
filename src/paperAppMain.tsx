// Entry point of the Brains Heist Paper app (VITE_APP_FLAVOR=paper builds only; see vite.config.ts).
//
// The website and the main Brains Heist app start from index.tsx, which knows every screen. The Paper app
// needs only the Paper tool, so it starts here instead: its bundle, and so every live update it downloads,
// holds just the Paper screens and what they use, a few MB instead of the whole site.

import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { paperAppRedirect } from './lib/appFlavor';
import { isNativeApp } from './lib/nativePlatform';
import { startNativeShell } from './native/nativeShell';
import { isMissingSupabaseConfig } from '../services/supabaseClient';
import PaperApp from './pages/paper/PaperApp';

// Every page load outside the tool goes to it before anything is drawn.
const target = paperAppRedirect(window.location.pathname, window.location.search, window.location.hash);
if (target) window.history.replaceState(null, '', target);

if (isNativeApp()) startNativeShell();

const base = document.createElement('style');
base.textContent = 'html,body{margin:0;padding:0;background:#fbfbf8}#root{min-height:100vh}';
document.head.appendChild(base);

/** If a screen crashes, offer a reload instead of a blank page. */
class PaperErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', font: '400 16px/1.45 system-ui, sans-serif', color: '#1b1f24' }}>
        <b style={{ fontSize: 19 }}>Something went wrong</b>
        <span style={{ color: '#4a5560' }}>Your classes and marks are saved. Reload to carry on.</span>
        <button type="button" onClick={() => window.location.replace('/paper')} style={{ minHeight: 44, padding: '0 18px', borderRadius: 999, border: '1.5px solid #1b1f24', background: '#1b1f24', color: '#fbfbf8', font: '600 15px system-ui, sans-serif' }}>Reload</button>
      </div>
    );
  }
}

const router = createBrowserRouter(
  ['/paper', '/paper/settings', '/paper/scan', '/paper/class/:id', '/paper/quiz/:id', '/paper/quiz/:id/scan'].map((path) => ({ path, element: <PaperApp /> }))
    .concat({ path: '*', element: <PaperApp /> }),
);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find root element to mount to');
ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <PaperErrorBoundary>
      {isMissingSupabaseConfig
        ? <p style={{ padding: 24, font: '400 16px system-ui, sans-serif' }}>This build is missing its connection settings.</p>
        : <RouterProvider router={router} />}
    </PaperErrorBoundary>
  </React.StrictMode>,
);
