import { supabase } from './supabaseClient.js';

export type IeltsAccountDeletion =
  | { deleted: true }
  | { deleted: false; reason: 'school_account' | 'active_subscription' | 'requested' };

/** Removes what this device kept for the learner: unfinished answers and remembered IELTS choices. */
function clearDeviceData(): void {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('bh-ielts-draft:') || k.startsWith('bh_ielts_') || k.startsWith('ielts_'))) window.localStorage.removeItem(k);
    }
    window.sessionStorage.removeItem('ielts_auth_intent');
  } catch { /* storage blocked: nothing kept there */ }
}

export async function signOutOfIelts(): Promise<void> {
  clearDeviceData();
  await supabase.auth.signOut().catch(() => supabase.auth.signOut({ scope: 'local' }).catch(() => undefined));
}

/**
 * Deletes the signed-in learner's own account. School accounts and running subscriptions are refused by the server;
 * when the account cannot be removed cleanly straight away the server records a request instead ("requested").
 */
export async function deleteIeltsAccount(): Promise<IeltsAccountDeletion> {
  const { data, error } = await supabase.rpc('ielts_delete_account');
  if (error) throw new Error('Your account could not be deleted. Check your connection and try again.');
  const payload = (data ?? {}) as { deleted?: boolean; reason?: string };
  if (payload.deleted === true) {
    clearDeviceData();
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return { deleted: true };
  }
  const reason = payload.reason === 'school_account' || payload.reason === 'active_subscription' ? payload.reason : 'requested';
  if (reason === 'requested') {
    clearDeviceData();
    await supabase.auth.signOut().catch(() => undefined);
  }
  return { deleted: false, reason };
}
