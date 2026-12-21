-- Outside learners (owner request 2026-12-21): the platform owner sees every learner without a school and can give
-- free IELTS Prime until a chosen day. Speaking practice mocks use the existing assign/cancel functions unchanged
-- (Diagnostic Bible 2.10.0 section 10.12). Only a superadmin can call these functions. No payment is created.
alter table public.ielts_prime_subscriptions
  add column if not exists is_gift boolean not null default false,
  add column if not exists gifted_by uuid;
comment on column public.ielts_prime_subscriptions.is_gift is 'Given free by the platform owner. Never counted as a sale.';

create or replace function private.is_outside_learner(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.users u
    where u.id = p_user_id and u.role = 'student' and u.school_id is null
      and not coalesce(u.is_banned, false) and not coalesce(u.is_admin, false)
      and not exists (select 1 from public.school_members m where m.user_id = u.id and m.status = 'active')
      and not exists (select 1 from public.superadmins sa where sa.user_id = u.id));
$$;
revoke all on function private.is_outside_learner(uuid) from public, anon, authenticated;

create or replace function public.rpc_superadmin_outside_learners()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_superadmin(auth.uid()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  return (select coalesce(jsonb_agg(row order by signed_up desc), '[]'::jsonb) from (
    select au.created_at as signed_up, jsonb_build_object(
      'id', u.id, 'name', coalesce(nullif(trim(u.full_name), ''), u.username), 'username', u.username, 'email', au.email,
      'signed_up', au.created_at, 'last_sign_in', au.last_sign_in_at,
      'checks_started', (select count(*) from private.ielts_diagnostic_attempt_evidence e where e.student_id = u.id),
      'checks_finished', (select count(*) from private.ielts_diagnostic_attempt_evidence e
        join public.ielts_exam_attempts x on x.id = e.attempt_id where e.student_id = u.id and x.submitted_at is not null),
      'units_done', (select count(*) from public.ielts_course_progress p join public.ielts_course_units c on c.id = p.unit_id
        where p.user_id = u.id and p.completed_at is not null and c.track = 'main'),
      'prime_active', private.ielts_user_has_active_prime(u.id),
      'gift_ends_at', (select max(s.current_period_end) from public.ielts_prime_subscriptions s
        where s.user_id = u.id and s.is_gift and s.status = 'active' and s.current_period_end > now()),
      'mocks_had', (select count(*) from private.ielts_speaking_mock_assignments a where a.student_id = u.id and a.cancelled_at is null),
      'mock', (select jsonb_build_object('assignment_id', a.id, 'title', p.content->>'title', 'session_id', m.session_id,
          'state', case when s.id is null then 'ready'
            when exists (select 1 from private.ielts_speaking_reviews r where r.session_id = s.id and r.teacher_confirmed) then 'reviewed'
            when s.status = 'submitted' or m.student_finished_at is not null then 'to_review' else 'in_progress' end)
        from private.ielts_speaking_mock_assignments a
        join private.ielts_speaking_packages p on p.code = a.package_code
        left join private.ielts_speaking_mock_sittings m on m.assignment_id = a.id
        left join private.ielts_speaking_sessions s on s.id = m.session_id
        where a.student_id = u.id and a.cancelled_at is null order by a.created_at desc, a.id limit 1)) as row
    from public.users u join auth.users au on au.id = u.id
    where private.is_outside_learner(u.id)
    order by au.created_at desc limit 500) q);
end;
$$;

-- Gives, extends or shortens free Prime so it ends when p_ends_at says. Repeating the same call changes nothing.
create or replace function public.rpc_superadmin_give_free_prime(p_user_id uuid, p_ends_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_plan text;
begin
  if auth.uid() is null or not public.is_superadmin(auth.uid()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_user_id is null or not private.is_outside_learner(p_user_id) then
    raise exception using errcode = 'P0001', message = 'not_an_outside_learner';
  end if;
  if p_ends_at is null or p_ends_at <= now() or p_ends_at > now() + interval '1 year 2 days' then
    raise exception using errcode = '22023', message = 'invalid_end_date';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('ielts-gift:' || p_user_id::text, 0));
  select s.id into v_id from public.ielts_prime_subscriptions s
   where s.user_id = p_user_id and s.is_gift and s.status = 'active' and s.current_period_end > now()
   order by s.current_period_end desc limit 1 for update;
  if v_id is null and private.ielts_user_has_active_prime(p_user_id) then
    raise exception using errcode = 'P0001', message = 'already_has_paid_prime';
  end if;
  v_plan := case when p_ends_at <= now() + interval '45 days' then 'monthly'
                 when p_ends_at <= now() + interval '135 days' then 'quarterly' else 'yearly' end;
  if v_id is null then
    insert into public.ielts_prime_subscriptions(user_id, provider, plan, status, current_period_start, current_period_end, last_event_at, is_gift, gifted_by)
    values (p_user_id, 'manual', v_plan, 'active', now(), p_ends_at, now(), true, auth.uid());
  else
    update public.ielts_prime_subscriptions set current_period_end = p_ends_at, plan = v_plan, last_event_at = now(), gifted_by = auth.uid() where id = v_id;
  end if;
  return jsonb_build_object('ends_at', p_ends_at);
end;
$$;

-- Ends a free gift now. Paid Prime is never touched.
create or replace function public.rpc_superadmin_end_free_prime(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or not public.is_superadmin(auth.uid()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  update public.ielts_prime_subscriptions set status = 'cancelled', current_period_end = now(), last_event_at = now()
   where user_id = p_user_id and is_gift and status = 'active' and current_period_end > now();
  get diagnostics v_n = row_count;
  return jsonb_build_object('ended', v_n > 0);
end;
$$;

revoke all on function public.rpc_superadmin_outside_learners() from public, anon;
revoke all on function public.rpc_superadmin_give_free_prime(uuid, timestamptz) from public, anon;
revoke all on function public.rpc_superadmin_end_free_prime(uuid) from public, anon;
grant execute on function public.rpc_superadmin_outside_learners() to authenticated;
grant execute on function public.rpc_superadmin_give_free_prime(uuid, timestamptz) to authenticated;
grant execute on function public.rpc_superadmin_end_free_prime(uuid) to authenticated;

-- The growth report's "paid" step counts sales only. Edited in place so the rest of the live function is unchanged.
do $$
declare d text := pg_get_functiondef('private.ielts_growth_report_internal(integer)'::regprocedure);
  old_text constant text := 's.user_id = h.user_id and s.created_at >= v_since) as paid';
begin
  if position('not s.is_gift' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_text, ''))) / length(old_text) <> 1 then raise exception 'growth_report_changed'; end if;
  execute replace(d, old_text, 's.user_id = h.user_id and not s.is_gift and s.created_at >= v_since) as paid');
end $$;
