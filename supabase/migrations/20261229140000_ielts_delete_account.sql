-- Brains Heist IELTS: a learner can delete their own account from the Account page (Google Play requires this inside the app).
--
-- Who can use it: learners who use IELTS on their own. A school learner's account belongs to the school, and a learner
-- with a running card or Google Play subscription must cancel it first so they are not charged for a deleted account.
-- If something else in Brains Heist still points at the sign-in, nothing is half-deleted: a request is recorded for the
-- Brains Heist team instead and the learner is told so.

create table if not exists private.ielts_account_deletion_requests (
  user_id uuid primary key,
  email text,
  reason text not null,
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table private.ielts_account_deletion_requests enable row level security;
revoke all on table private.ielts_account_deletion_requests from public, anon, authenticated;

create or replace function public.ielts_delete_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
begin
  if v_uid is null then
    raise exception 'IELTS_SIGN_IN_REQUIRED' using errcode = '28000';
  end if;

  if exists (select 1 from public.users u where u.id = v_uid and (u.school_id is not null or u.role <> 'student'))
     or exists (select 1 from public.school_members where user_id = v_uid)
     or exists (select 1 from public.class_students where student_id = v_uid)
     or exists (select 1 from public.teachers where user_id = v_uid)
     or exists (select 1 from public.admin_roles where user_id = v_uid)
     or exists (select 1 from public.superadmins where user_id = v_uid)
     or exists (select 1 from public.guardian_accounts where user_id = v_uid) then
    return jsonb_build_object('deleted', false, 'reason', 'school_account');
  end if;

  if exists (select 1 from public.ielts_prime_subscriptions s
             where s.user_id = v_uid and s.status in ('active', 'trialing', 'past_due')
               and not coalesce(s.cancel_at_period_end, false) and not coalesce(s.is_gift, false)) then
    return jsonb_build_object('deleted', false, 'reason', 'active_subscription');
  end if;

  select au.email into v_email from auth.users au where au.id = v_uid;

  begin
    -- Learner-owned records that do not follow the sign-in by themselves.
    delete from private.ielts_practice_ai_feedback where student_id = v_uid or requested_by = v_uid;
    delete from private.ielts_practice_speaking_feedback where student_id = v_uid or requested_by = v_uid;
    delete from private.ielts_mock_cbt_attempts where student_id = v_uid;
    delete from private.ielts_diagnostic_attempt_evidence where student_id = v_uid;
    delete from private.ielts_plan_ai_drafts where student_id = v_uid;
    delete from private.ielts_learning_recordings where owner_id = v_uid;
    delete from private.ielts_reviewed_practice where owner_id = v_uid;
    -- Emails queued or sent to this learner: personal data, and they would otherwise block the sign-in removal.
    delete from public.transactional_email_outbox where recipient_user_id = v_uid;
    delete from public.ielts_prime_subscriptions where user_id = v_uid;
    delete from public.ielts_users where id = v_uid;
    delete from public.users where id = v_uid;
    delete from auth.users where id = v_uid;
  exception when others then
    -- Everything in the block above is undone. Record the request so the team can finish it by hand.
    insert into private.ielts_account_deletion_requests (user_id, email, reason)
    values (v_uid, v_email, left(sqlerrm, 500))
    on conflict (user_id) do update set requested_at = now(), reason = excluded.reason, completed_at = null;
    return jsonb_build_object('deleted', false, 'reason', 'requested');
  end;

  delete from private.ielts_account_deletion_requests where user_id = v_uid;
  return jsonb_build_object('deleted', true);
end
$$;
revoke all on function public.ielts_delete_account() from public, anon;
grant execute on function public.ielts_delete_account() to authenticated;

comment on function public.ielts_delete_account() is
  'Brains Heist IELTS: deletes the caller''s own account and IELTS records. School accounts and running subscriptions are refused; anything that cannot be removed cleanly becomes a recorded request.';
