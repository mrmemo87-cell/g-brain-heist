// Diagnostic Bible 2.9.0 section 15F: several tasks to several students in one action. The function's shape is the
// contract: it may not assign by itself, skip silently, or be called by anyone but the school's IELTS staff.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const sql = readFileSync('supabase/migrations/20261201090000_ielts_assign_many.sql', 'utf8');
const body = sql.slice(sql.indexOf('as $$'), sql.lastIndexOf('$$;'));

test('only signed-in IELTS staff of the school may call it, and it runs with an empty search path', () => {
  assert.match(sql, /security definer set search_path = ''/);
  assert.match(body, /auth\.uid\(\) is null or not public\.can_manage_ielts_practice_school\(p_school\)/);
  assert.match(body, /is_banned/);
  assert.match(body, /errcode = '42501', message = 'not_authorized'/);
  assert.match(sql, /revoke all on function public\.rpc_ielts_learning_assign_many\([^)]*\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.rpc_ielts_learning_assign_many\([^)]*\) to authenticated;/);
});

test('every assignment goes through the canonical allocator with the student\'s own source; it never writes allocations itself', () => {
  assert.match(body, /private\.ielts_batch_practice_source\(p_school, v_student, v_task\.skill\)/);
  assert.match(body, /public\.rpc_ielts_learning_allocate\(p_school, v_student, v_code, v_source, v_reason, p_due, v_sub\)/);
  assert.doesNotMatch(body, /insert\s+into/i);
  assert.doesNotMatch(body, /update\s+private|delete\s+from/i);
  assert.match(body, /private\.ielts_learning_publicly_released\(t\.code\) and private\.ielts_practice_material_allowed\('targeted', t\.code\)/);
  assert.match(body, /raise exception 'released_practice_required'/);
});

test('a student left out is reported with the reason, never skipped silently', () => {
  for (const why of ['not_eligible', 'already_given', 'already_waiting', 'needs_screener']) assert.match(body, new RegExp(`v_why := '${why}'`));
  assert.match(body, /v_skipped := v_skipped \|\| jsonb_build_object\('student_id', v_student, 'task_code', v_code, 'skill', v_task\.skill, 'why', v_why\)/);
  assert.match(body, /'assigned', v_assigned, 'skipped', v_skipped/);
});

test('requests are bounded, repeatable without giving anything twice, and a dry run writes nothing', () => {
  assert.match(body, /not between 1 and 200/);
  assert.match(body, /not between 1 and 12/);
  assert.match(body, /length\(v_reason\) not between 10 and 1200/);
  assert.match(body, /'Next steps of your lesson\.'/);
  assert.match(body, /v_sub := md5\(p_request::text \|\| ':' \|\| v_student::text \|\| ':' \|\| v_code\)::uuid/);
  assert.match(body, /where a\.request_id = v_sub/);
  assert.match(body, /pg_advisory_xact_lock/);
  const dry = body.indexOf("elsif coalesce(p_dry_run, false) then"), allocate = body.indexOf('public.rpc_ielts_learning_allocate(');
  assert.ok(dry > 0 && dry < allocate, 'the dry-run branch comes before the only write');
});
