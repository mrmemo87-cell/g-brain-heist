-- "Outside learners" can also tell the learner by email (owner request 2026-12-21). Sent only when the owner asks, once
-- per gift or mock, through the existing learner email sender. The words live in _shared/outsideLearnerEmail.ts.
create or replace function public.rpc_superadmin_email_outside_learner(p_user_id uuid, p_kind text, p_lang text, p_name text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_key text; v_ends timestamptz; v_id uuid; v_new uuid;
begin
  if auth.uid() is null or not public.is_superadmin(auth.uid()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_kind is null or p_kind not in ('prime', 'mock') or p_lang is null or p_lang not in ('en', 'ar', 'ru') then
    raise exception using errcode = '22023', message = 'invalid_email_choice';
  end if;
  if p_user_id is null or not private.is_outside_learner(p_user_id) then
    raise exception using errcode = 'P0001', message = 'not_an_outside_learner';
  end if;
  if p_kind = 'prime' then
    select s.id, s.current_period_end into v_id, v_ends from public.ielts_prime_subscriptions s
     where s.user_id = p_user_id and s.is_gift and s.status = 'active' and s.current_period_end > now()
     order by s.current_period_end desc limit 1;
    v_key := 'ielts-owner-gift-prime-' || v_id || '-' || extract(epoch from v_ends)::bigint;
  else
    select a.id into v_id from private.ielts_speaking_mock_assignments a
     where a.student_id = p_user_id and a.cancelled_at is null
       and not exists (select 1 from private.ielts_speaking_mock_sittings m where m.assignment_id = a.id)
     order by a.created_at desc limit 1;
    v_key := 'ielts-owner-gift-mock-' || v_id;
  end if;
  if v_id is null then raise exception using errcode = 'P0001', message = 'nothing_to_email'; end if;
  if not exists (select 1 from auth.users au where au.id = p_user_id and au.email_confirmed_at is not null) then
    return jsonb_build_object('email', 'no_confirmed_address');
  end if;
  insert into public.transactional_email_outbox(event_type, category, audience, recipient_user_id, template_key, payload, idempotency_key)
  values ('ielts_owner_gift_' || p_kind, 'academic', 'student', p_user_id, 'ielts_owner_gift_' || p_kind,
    jsonb_strip_nulls(jsonb_build_object('lang', p_lang, 'name', nullif(left(trim(coalesce(p_name, '')), 40), ''), 'ends_at', v_ends)), v_key)
  on conflict (idempotency_key) do nothing returning id into v_new;
  return jsonb_build_object('email', case when v_new is null then 'already_sent' else 'queued' end);
end;
$$;
revoke all on function public.rpc_superadmin_email_outside_learner(uuid, text, text, text) from public, anon;
grant execute on function public.rpc_superadmin_email_outside_learner(uuid, text, text, text) to authenticated;

-- The learner sender picks these two templates up; the school sender leaves them alone.
do $$
declare f text; d text; old_text constant text := '''owner_ielts_manual_payment'')';
begin
  foreach f in array array['public.rpc_claim_ielts_learner_outbox(integer)', 'public.rpc_claim_transactional_email_outbox(integer)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('ielts_owner_gift_prime' in d) > 0 then continue; end if;
    if (length(d) - length(replace(d, old_text, ''))) / length(old_text) <> 1 then raise exception 'email_claim_changed: %', f; end if;
    execute replace(d, old_text, '''owner_ielts_manual_payment'', ''ielts_owner_gift_prime'', ''ielts_owner_gift_mock'')');
  end loop;
end $$;

-- The minute schedule calls the learner sender only when one of its templates is waiting, so it must know these too.
do $$
declare j record; old_text constant text := '''owner_ielts_manual_payment'')';
begin
  if to_regclass('cron.job') is null then return; end if;
  select jobid, command into j from cron.job where jobname = 'ielts-learner-email-dispatcher';
  if not found or position('ielts_owner_gift_prime' in j.command) > 0 then return; end if;
  if position(old_text in j.command) = 0 then raise exception 'learner_email_schedule_changed'; end if;
  perform cron.alter_job(j.jobid, command => replace(j.command, old_text, '''owner_ielts_manual_payment'', ''ielts_owner_gift_prime'', ''ielts_owner_gift_mock'')'));
end $$;
