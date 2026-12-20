import type { VercelRequest, VercelResponse } from '@vercel/node';

// Records one request for the free Grade 7 teacher pack (brainsheist.com/teacher-pack).
// The teacher's name, email and school are stored for the owner's follow-up through
// rpc_teacher_pack_request; approximate country and city come from Vercel's edge headers.
// No IP address is stored. The pack itself is a public file, so this never blocks a download.

const header = (request: VercelRequest, name: string): string | null => {
  const value = request.headers[name];
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  try { return decodeURIComponent(raw); } catch { return raw; }
};

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|scanner/i;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;

export default async function handler(request: VercelRequest, response: VercelResponse) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ ok: false });
  }

  const userAgent = header(request, 'user-agent') || '';
  if (!userAgent || BOT.test(userAgent)) return response.status(400).json({ ok: false });

  let body: Record<string, unknown> = {};
  try {
    body = typeof request.body === 'string' ? JSON.parse(request.body) : (request.body ?? {});
  } catch {
    return response.status(400).json({ ok: false });
  }

  // Honeypot: real visitors never fill this hidden field.
  if (text(body['website'], 200)) return response.status(200).json({ ok: true });

  const fullName = text(body['name'], 120);
  const email = text(body['email'], 200);
  if (!fullName || fullName.length < 2 || !email || !EMAIL.test(email)) {
    return response.status(400).json({ ok: false, error: 'Please enter your name and a valid email.' });
  }

  const url = process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'];
  const key = process.env['SUPABASE_ANON_KEY'] || process.env['VITE_SUPABASE_ANON_KEY'];
  if (!url || !key) return response.status(200).json({ ok: true });

  const utmInput = body['utm'];
  const utm: Record<string, string> = {};
  if (utmInput && typeof utmInput === 'object') {
    for (const [name, value] of Object.entries(utmInput as Record<string, unknown>)) {
      const clean = text(value, 120);
      if (/^utm_(source|medium|campaign|content|term)$/.test(name) && clean) utm[name] = clean;
    }
  }

  try {
    await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/rpc_teacher_pack_request`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_full_name: fullName,
        p_email: email,
        p_school: text(body['school'], 160),
        p_role: text(body['role'], 60),
        p_country: header(request, 'x-vercel-ip-country'),
        p_city: header(request, 'x-vercel-ip-city'),
        p_utm: utm,
        p_referrer_host: text(body['referrerHost'], 120),
      }),
    });
  } catch (error) {
    console.error('[teacher-pack] insert failed', error instanceof Error ? error.message : error);
  }
  // The download is never held back by a storage problem.
  return response.status(200).json({ ok: true });
}
