import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getEnvVar } from './env.js';
import { rememberAuthenticatedAccount } from './rememberedAccount';

// Supabase configuration from environment variables
// Use getEnvVar (non-throwing) so the app can render a friendly error screen
// instead of hard-crashing with a white page when vars are missing.
const supabaseUrl = getEnvVar('VITE_SUPABASE_URL') ?? '';
const supabaseAnonKey = getEnvVar('VITE_SUPABASE_ANON_KEY') ?? '';

/** True when required Supabase env vars are missing. UI should show a config
 *  error screen instead of attempting network requests. */
export const isMissingSupabaseConfig = !supabaseUrl || !supabaseAnonKey;

/** Public project URL and anon key, for public endpoints that must not wait on the signed-in session. */
export const publicSupabaseConfig = { url: supabaseUrl, anonKey: supabaseAnonKey };

if (isMissingSupabaseConfig) {
  console.error(
    '[supabaseClient] Missing required environment variables: ' +
      [!supabaseUrl && 'VITE_SUPABASE_URL', !supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY']
        .filter(Boolean)
        .join(', ') +
      '. The app will display a configuration error screen.',
  );
}

// Create Supabase client instance with enhanced settings
// (client is still created with empty strings so downstream imports don't blow up;
//  all runtime calls will be gated behind the isMissingSupabaseConfig check.)
const browserAuthStorage = (() => {
  try { return typeof window !== 'undefined' ? window.localStorage : undefined; }
  catch { return undefined; } // Let the SDK fall back when browser storage is blocked.
})();
// True when this page load came from a "reset your password" email link. Read here, before the
// client below consumes the link details from the address bar.
export const arrivedFromPasswordReset: boolean = (() => {
  try { return typeof window !== 'undefined' && /(^#|&)type=recovery(&|$)/.test(window.location.hash); }
  catch { return false; }
})();
export const supabase: SupabaseClient = createClient(supabaseUrl || 'https://placeholder.supabase.co', supabaseAnonKey || 'placeholder', {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: browserAuthStorage,
  },
  global: {
    // Set fetch options for better connection handling
    fetch: (url, options = {}) => {
      // Edge Functions need longer timeout (GPT calls can take 30-60s)
      const isEdgeFunction = typeof url === 'string' && url.includes('/functions/v1/');
      // File uploads (a long Speaking recording is about 10 MB) cannot finish in 30s on a slow
      // connection; the cut-off showed students "Fetch is aborted" and nothing was saved.
      const method = ((options as RequestInit).method ?? 'GET').toUpperCase();
      const isStorageUpload = typeof url === 'string' && url.includes('/storage/v1/object/') && (method === 'POST' || method === 'PUT');
      const timeoutMs = isStorageUpload ? 600000 : isEdgeFunction ? 120000 : 30000; // 10 min for uploads, 2 min for functions, 30s for others
      
      const controller = new AbortController();
      const requestOptions = options as RequestInit;
      const upstreamSignal = requestOptions.signal;
      const abortFromUpstream = () => controller.abort();

      if (upstreamSignal) {
        if (upstreamSignal.aborted) {
          controller.abort();
        } else {
          upstreamSignal.addEventListener('abort', abortFromUpstream, { once: true });
        }
      }

      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      
      return fetch(url, {
        ...requestOptions,
        signal: controller.signal,
      }).finally(() => {
        clearTimeout(timeoutId);
        upstreamSignal?.removeEventListener('abort', abortFromUpstream);
      });
    },
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
  db: {
    schema: 'public',
  },
});

// Local display hints only: no extra auth requests and no async work inside the callback.
supabase.auth.onAuthStateChange((_event, session) => {
  if (session?.user) rememberAuthenticatedAccount(session.user);
});

// Helper function to get current user
export const getCurrentUser = async () => {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
};

// Helper function to get current session
export const getCurrentSession = async () => {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
};

// Export types for convenience
export type { User, Session } from '@supabase/supabase-js';
