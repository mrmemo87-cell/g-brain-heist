import { supabase } from './supabaseClient';

export type ArabicBookAccessStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type ArabicBookKind = 'student' | 'workbook' | 'teacher' | 'copybook' | 'reader';

export const ARABIC_BOOK_LEVELS = [
  { id: 'l1', title: 'المستوى الأول' },
  { id: 'l2', title: 'المستوى الثاني' },
] as const;

export const ARABIC_BOOKS: { kind: ArabicBookKind; title: string; color: string }[] = [
  { kind: 'student', title: 'كتاب الطالب', color: '#1E6FD9' },
  { kind: 'workbook', title: 'كتاب التدريبات', color: '#2E9E4F' },
  { kind: 'teacher', title: 'كتاب المعلّم', color: '#7B3FC4' },
  { kind: 'copybook', title: 'كرّاسة الخطّ', color: '#E8891A' },
  { kind: 'reader', title: 'كتيّب القراءة', color: '#C7286B' },
];

/** Kids' levels that already have a grammar book (كتاب القواعد). */
export const ARABIC_KIDS_GRAMMAR_LEVELS: string[] = ['l1', 'l2', 'l3', 'l4', 'l5'];
export const ARABIC_KIDS_GRAMMAR = { kind: 'grammar', title: 'كتاب القواعد', color: '#0C8F9B' } as const;

/** The pre-school level: two books; its games and placement test are public pages. */
export const ARABIC_KG_BOOKS: { kind: 'activity' | 'teacher'; title: string; color: string }[] = [
  { kind: 'activity', title: 'كتاب النشاط', color: '#F2A91C' },
  { kind: 'teacher', title: 'دليل المعلّم', color: '#7B3FC4' },
];

/** «العربية للكبار»: the adult branch, level 1 so far (units 1–2); its interactive units are public pages. */
export const ARABIC_ADULT_BOOKS: { kind: 'student' | 'workbook' | 'teacher'; title: string; color: string }[] = [
  { kind: 'student', title: 'كتاب الطالب', color: '#3F51B5' },
  { kind: 'workbook', title: 'كتاب التدريبات', color: '#0C97A3' },
  { kind: 'teacher', title: 'دليل المعلّم', color: '#0E8F9E' },
];

/** Grammar reference for adult beginners: one book, three editions. */
export const ARABIC_GRAMMAR_BOOKS: { kind: string; title: string; file: string; color: string }[] = [
  { kind: 'grammar-ar', title: 'قواعد العربية: النسخة العربية', file: 'قواعد-العربية-للكبار.pdf', color: '#0B8793' },
  { kind: 'grammar-en', title: 'Arabic Grammar: English', file: 'Arabic-Grammar-for-Adults-English.pdf', color: '#3554C4' },
  { kind: 'grammar-ru', title: 'Грамматика: русский', file: 'Arabic-Grammar-for-Adults-Russian.pdf', color: '#C23A6E' },
];

/** Level 3 (seven chapters): all five books; audio pages are public. */
/** A kids level's book list, with its grammar book when that book exists. */
export const kidsBooksFor = (level: string): { kind: string; title: string; color: string }[] =>
  ARABIC_KIDS_GRAMMAR_LEVELS.includes(level) ? [...ARABIC_BOOKS, ARABIC_KIDS_GRAMMAR] : ARABIC_BOOKS;

export const ARABIC_L3_BOOKS = ARABIC_BOOKS;

/** Level 4 (seven chapters): all five books; audio pages are public. */
export const ARABIC_L4_BOOKS = ARABIC_BOOKS;
export const ARABIC_L5_BOOKS = ARABIC_BOOKS;

const BUCKET = 'arabic-books';
const message = (error: unknown, fallback: string) =>
  error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string'
    ? (error as { message: string }).message
    : fallback;

export async function getMyArabicBookAccess(): Promise<{ status: ArabicBookAccessStatus; reviewNote: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('signed-out');
  const { data: admin } = await supabase.rpc('is_superadmin');
  if (admin === true) return { status: 'approved', reviewNote: null };
  const { data, error } = await supabase
    .from('arabic_book_access')
    .select('status, review_note')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error(message(error, 'Access status could not be loaded.'));
  if (!data) return { status: 'none', reviewNote: null };
  return { status: data.status as ArabicBookAccessStatus, reviewNote: data.review_note ?? null };
}

export async function requestArabicBookAccess(note: string): Promise<ArabicBookAccessStatus> {
  const { data, error } = await supabase.rpc('request_arabic_book_access', { p_note: note || null });
  if (error) throw new Error(message(error, 'The request could not be sent.'));
  return data as ArabicBookAccessStatus;
}

export async function signedArabicBookUrl(path: string, downloadName?: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 60 * 10, downloadName ? { download: downloadName } : undefined);
  if (error || !data?.signedUrl) throw new Error(message(error, 'The file could not be opened.'));
  return data.signedUrl;
}

export async function signedArabicBookCovers(): Promise<Record<string, string>> {
  const paths = [
    ...ARABIC_KG_BOOKS.map((b) => `kg/${b.kind}-cover.jpg`),
    ...ARABIC_ADULT_BOOKS.map((b) => `ad/${b.kind}-cover.jpg`),
    ...ARABIC_GRAMMAR_BOOKS.map((b) => `ad/${b.kind}-cover.jpg`),
    ...ARABIC_L3_BOOKS.map((b) => `l3/${b.kind}-cover.jpg`),
    ...ARABIC_L4_BOOKS.map((b) => `l4/${b.kind}-cover.jpg`),
    ...ARABIC_L5_BOOKS.map((b) => `l5/${b.kind}-cover.jpg`),
    ...ARABIC_BOOK_LEVELS.flatMap((l) => ARABIC_BOOKS.map((b) => `${l.id}/${b.kind}-cover.jpg`)),
    ...ARABIC_KIDS_GRAMMAR_LEVELS.map((l) => `${l}/grammar-cover.jpg`),
  ];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
  if (error || !data) return {};
  return Object.fromEntries(data.filter((x) => x.signedUrl && x.path).map((x) => [x.path as string, x.signedUrl]));
}

export interface ArabicBookAccessRequest {
  userId: string;
  status: Exclude<ArabicBookAccessStatus, 'none'>;
  note: string | null;
  reviewNote: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  name: string;
  email: string | null;
}

export async function listArabicBookAccess(status: 'pending' | 'approved' | 'rejected' | 'all'): Promise<ArabicBookAccessRequest[]> {
  const { data, error } = await supabase.rpc('superadmin_list_arabic_book_access', { p_status: status });
  if (error) throw new Error(message(error, 'Requests could not be loaded.'));
  type Row = { user_id: string; status: string; note: string | null; review_note: string | null; requested_at: string;
    reviewed_at: string | null; full_name: string | null; username: string | null; email: string | null };
  return ((data || []) as Row[]).map((r) => ({
    userId: r.user_id,
    status: r.status as ArabicBookAccessRequest['status'],
    note: r.note,
    reviewNote: r.review_note,
    requestedAt: r.requested_at,
    reviewedAt: r.reviewed_at,
    name: r.full_name || r.username || r.email || 'Unknown account',
    email: r.email,
  }));

}

export async function decideArabicBookAccess(userId: string, decision: 'approved' | 'rejected', note: string): Promise<void> {
  const { error } = await supabase.rpc('superadmin_decide_arabic_book_access', {
    p_user_id: userId, p_decision: decision, p_note: note || null,
  });
  if (error) throw new Error(message(error, 'The request could not be updated.'));
}

/** A «رحلة ميمو» lesson page from the private bucket, as a same-origin blob URL the player can frame. */
export async function arabicLessonUrl(level: 'l1' | 'l2' | 'l3' | 'l4' | 'l5', chapter: number, lesson: number): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).download(`${level}/play/c${chapter}l${lesson}.html`);
  if (error || !data) throw new Error(message(error, 'The lesson could not be opened.'));
  const html = await data.text();
  return URL.createObjectURL(new Blob([html], { type: 'text/html' }));
}

export function arabicLessonStars(level: 'l1' | 'l2' | 'l3' | 'l4' | 'l5', chapter: number, lesson: number): number {
  try {
    const raw = window.localStorage.getItem(`arabi${level.slice(1)}_c${chapter}l${lesson}`);
    const parsed = raw ? JSON.parse(raw) as { stars?: number[] } : null;
    return parsed?.stars ? parsed.stars.reduce((a, b) => a + b, 0) : 0;
  } catch {
    return 0;
  }
}

/** Book-library accounts: a plain teacher account with no school, for people who only need the Arabic books. */
export async function signUpForArabicBooks(name: string, email: string, password: string): Promise<'signed-in' | 'confirm-email'> {
  const username = (email.split('@')[0] || 'teacher').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 24) || 'teacher';
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/arabic-books`,
      data: { username, role: 'teacher', full_name: name.trim(), signup_source: 'arabic_books' },
    },
  });
  if (error) throw new Error(/registered|exists/i.test(error.message) ? 'هذا البريد مسجّل من قبل. سجّل الدخول بدلًا من ذلك.' : message(error, 'تعذّر إنشاء الحساب.'));
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('هذا البريد مسجّل من قبل. سجّل الدخول بدلًا من ذلك.');
  }
  return data.session ? 'signed-in' : 'confirm-email';
}

export async function signInForArabicBooks(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(/confirm/i.test(error.message) ? 'أكّد بريدك الإلكتروني أولًا من الرسالة التي وصلتك.' : 'البريد أو كلمة المرور غير صحيحة.');
}
