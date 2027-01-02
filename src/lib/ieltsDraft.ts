import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../services/supabaseClient';

/**
 * Unfinished IELTS practice answers, kept on this device only so a refresh, a phone call or a closed tab does not
 * lose the work. A draft belongs to one signed-in learner and one task, and is dropped after a week or on hand-in.
 */
import { clearIeltsDraft, ieltsDraftKey, readIeltsDraft, writeIeltsDraft } from './ieltsDraftStore';

export { clearAllIeltsDrafts } from './ieltsDraftStore';

/**
 * Saves `value` while the learner works and gives it back once after a reload.
 * `task` is null until the page knows which task it is; `active` is false once the work is handed in.
 */
export function useIeltsDraft<T>(task: string | null, value: T, restore: (saved: T) => void, options: { active: boolean; isEmpty: (value: T) => boolean }) {
  const { active, isEmpty } = options;
  const [key, setKey] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const ready = useRef(false);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  const valueRef = useRef(value);
  valueRef.current = value;
  const emptyRef = useRef(isEmpty);
  emptyRef.current = isEmpty;

  useEffect(() => {
    let alive = true;
    ready.current = false;
    setKey(null);
    if (!task || typeof window === 'undefined') return undefined;
    void supabase.auth.getSession().then(({ data }) => {
      const userId = data.session?.user?.id;
      if (!alive || !userId) return;
      const k = ieltsDraftKey(userId, task);
      const saved = readIeltsDraft<T>(k, window.localStorage);
      if (saved !== null && !emptyRef.current(saved) && emptyRef.current(valueRef.current)) {
        restoreRef.current(saved);
        setRestored(true);
      }
      ready.current = true;
      setKey(k);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [task]);

  useEffect(() => {
    if (!key || !ready.current || !active || typeof window === 'undefined') return undefined;
    const timer = window.setTimeout(() => {
      if (isEmpty(value)) clearIeltsDraft(key, window.localStorage);
      else writeIeltsDraft(key, value, window.localStorage);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [key, value, active, isEmpty]);

  const clear = useCallback(() => {
    ready.current = false;
    if (key && typeof window !== 'undefined') clearIeltsDraft(key, window.localStorage);
  }, [key]);

  return { restored, dismissRestored: () => setRestored(false), clear };
}

export const IELTS_DRAFT_RESTORED_NOTE = 'Your unfinished answers were saved on this device and are back.';
