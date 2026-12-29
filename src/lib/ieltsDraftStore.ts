/** Unfinished IELTS practice answers kept on the device. Pure storage helpers (no React, no network). */
const PREFIX = 'bh-ielts-draft:v1:';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type Stored<T> = { at: number; value: T };

export function ieltsDraftKey(userId: string, task: string): string {
  return `${PREFIX}${userId}:${task}`;
}

export function readIeltsDraft<T>(key: string, storage: Pick<Storage, 'getItem' | 'removeItem'>, now = Date.now()): T | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored<T> | null;
    if (!parsed || typeof parsed.at !== 'number' || now - parsed.at > MAX_AGE_MS) {
      storage.removeItem(key);
      return null;
    }
    return parsed.value ?? null;
  } catch {
    return null;
  }
}

export function writeIeltsDraft<T>(key: string, value: T, storage: Pick<Storage, 'setItem'>, now = Date.now()): void {
  try { storage.setItem(key, JSON.stringify({ at: now, value } satisfies Stored<T>)); } catch { /* storage full or blocked: the page still works */ }
}

export function clearIeltsDraft(key: string, storage: Pick<Storage, 'removeItem'>): void {
  try { storage.removeItem(key); } catch { /* nothing kept */ }
}

/** Removes every IELTS draft on this device (sign-out and account deletion). */
export function clearAllIeltsDrafts(storage: Pick<Storage, 'length' | 'key' | 'removeItem'>): void {
  try {
    for (let i = storage.length - 1; i >= 0; i -= 1) {
      const k = storage.key(i);
      if (k?.startsWith(PREFIX)) storage.removeItem(k);
    }
  } catch { /* nothing kept */ }
}

