import { supabase } from './supabaseClient';
import type { MockDeskState } from './ieltsSpeakingMockService';
import type { GiftKind, GiftLang } from '../supabase/functions/_shared/outsideLearnerEmail';

export interface OutsideLearner {
  id: string;
  name: string;
  username: string | null;
  email: string | null;
  signed_up: string;
  last_sign_in: string | null;
  checks_started: number;
  checks_finished: number;
  units_done: number;
  prime_active: boolean;
  gift_ends_at: string | null;
  mocks_had: number;
  mock: { assignment_id: string; title: string; session_id: string | null; state: Exclude<MockDeskState, 'none'> } | null;
}

const MESSAGES: Record<string, string> = {
  not_authorized: 'Only the platform owner can do this.',
  not_an_outside_learner: 'This person is now in a school, so free Prime cannot be given here.',
  already_has_paid_prime: 'This person already pays for Prime. Nothing was changed.',
  invalid_end_date: 'Choose a day from tomorrow up to one year ahead.',
};

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const key = Object.keys(MESSAGES).find((k) => error.message?.includes(k));
    throw new Error(key ? MESSAGES[key] : 'We could not reach Brains Heist. Please try again.');
  }
  return data as T;
}

export const listOutsideLearners = () => rpc<OutsideLearner[]>('rpc_superadmin_outside_learners');
export const giveFreePrime = (userId: string, endsAt: string) =>
  rpc<{ ends_at: string }>('rpc_superadmin_give_free_prime', { p_user_id: userId, p_ends_at: endsAt });
export const endFreePrime = (userId: string) => rpc<{ ended: boolean }>('rpc_superadmin_end_free_prime', { p_user_id: userId });
/** Emails the learner about the free Prime or mock they have now. Repeating it for the same gift sends nothing. */
export const emailOutsideLearner = (userId: string, kind: GiftKind, lang: GiftLang, name: string) =>
  rpc<{ email: 'queued' | 'already_sent' | 'no_confirmed_address' }>('rpc_superadmin_email_outside_learner', { p_user_id: userId, p_kind: kind, p_lang: lang, p_name: name });
