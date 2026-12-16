-- Automatic targeted practice, stage 1 (Diagnostic Bible 2.9.0 section 15H, policy bh-auto-targeted-v1, provisional).
--
-- Stage 1 scope: learners with a school IELTS seat, Listening and Reading, read from the sources the learning record
-- already uses (private.ielts_student_construct_sources: server-marked starting checks, mocks, earlier targeted tasks).
-- Learners without a school, first attempts at course sets, and Writing/Speaking are later stages and are NOT enabled here.
--
-- Nothing here scores, rates or labels a learner. It only chooses which reviewed, released guided-practice task comes
-- next for a construct whose state under bh-learning-policy-v1 is a difficulty state. Released to named pilot accounts
-- first (private.ielts_auto_targeted_pilot); private.ielts_auto_targeted_settings.released_to_all opens it to everyone.

-- 1. Allocation origin. Rows a teacher made keep their shape: a teacher and exactly one reviewed source.
alter table private.ielts_learning_allocations
  add column if not exists origin text not null default 'teacher',
  add column if not exists auto_node_id uuid,
  add column if not exists auto_basis jsonb;
alter table private.ielts_learning_allocations alter column teacher_id drop not null;
alter table private.ielts_learning_allocations drop constraint if exists ielts_learning_allocations_origin_check;
alter table private.ielts_learning_allocations add constraint ielts_learning_allocations_origin_check check (origin in ('teacher', 'automatic'));
alter table private.ielts_learning_allocations drop constraint if exists ielts_learning_one_source;
alter table private.ielts_learning_allocations add constraint ielts_learning_one_source check (
  (origin = 'teacher' and teacher_id is not null and num_nonnulls(source_attempt_id, source_speaking_session_id) = 1)
  or (origin = 'automatic' and teacher_id is null and auto_node_id is not null and auto_basis is not null
      and num_nonnulls(source_attempt_id, source_speaking_session_id) = 0));
create index if not exists ielts_learning_allocations_student_status_idx on private.ielts_learning_allocations (student_id, status);

-- 2. Release scope, pilot accounts, append-only record, and the time of each learner's last run.
create table if not exists private.ielts_auto_targeted_settings (
  singleton boolean primary key default true check (singleton),
  released_to_all boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into private.ielts_auto_targeted_settings (singleton) values (true) on conflict do nothing;

create table if not exists private.ielts_auto_targeted_pilot (
  student_id uuid primary key,
  note text,
  added_at timestamptz not null default now()
);
-- Standing pre-publication pilot account (AGENTS.md, owner instruction 2026-10-07). Added only where that account exists.
insert into private.ielts_auto_targeted_pilot (student_id, note)
select u.id, 'Standing pilot account (AGENTS.md)' from public.users u
where u.id = 'b30e9c28-96f1-4d34-83e9-9b28b4926f42'::uuid and u.role = 'student'
on conflict do nothing;

create table if not exists private.ielts_auto_targeted_events (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  school_id uuid,
  node_id uuid,
  kind text not null check (kind in ('allocated', 'gap', 'not_allocated', 'removed')),
  allocation_id uuid,
  task_code text,
  policy text not null default 'bh-auto-targeted-v1',
  detail jsonb not null default '{}'::jsonb,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists ielts_auto_targeted_events_lookup on private.ielts_auto_targeted_events (student_id, node_id, kind, created_at desc);

create table if not exists private.ielts_auto_targeted_runs (
  student_id uuid primary key,
  last_run_at timestamptz not null
);

alter table private.ielts_auto_targeted_settings enable row level security;
alter table private.ielts_auto_targeted_pilot enable row level security;
alter table private.ielts_auto_targeted_events enable row level security;
alter table private.ielts_auto_targeted_runs enable row level security;
revoke all on private.ielts_auto_targeted_settings, private.ielts_auto_targeted_pilot, private.ielts_auto_targeted_events, private.ielts_auto_targeted_runs from public, anon, authenticated;

-- The record is append-only (15H "Record").
create or replace function private.ielts_auto_targeted_events_append_only() returns trigger
language plpgsql set search_path to '' as $$
begin
  raise exception 'ielts_auto_targeted_events is append-only';
end $$;
drop trigger if exists ielts_auto_targeted_events_append_only on private.ielts_auto_targeted_events;
create trigger ielts_auto_targeted_events_append_only before update or delete on private.ielts_auto_targeted_events
for each row execute function private.ielts_auto_targeted_events_append_only();

-- 3. The allocator for one learner. Bounded and idempotent; never part of an answer-save or scoring transaction.
create or replace function private.ielts_auto_targeted_run(p_student uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_school uuid; v_open_auto int; v_skills text[];
  v_allocated int := 0; v_gaps int := 0; v_new uuid; v_reason text; v_kind text;
  v_code text; v_hash text; v_ids jsonb := '[]'::jsonb;
  c record;
begin
  -- Two runs for one learner at the same moment produce one allocation, not two.
  perform pg_advisory_xact_lock(hashtextextended('ielts-auto-targeted:' || p_student::text, 0));

  select u.school_id into v_school from public.users u
  where u.id = p_student and u.role = 'student' and not coalesce(u.is_banned, false);
  -- Rule 1, stage 1: an active member of a school with an IELTS seat. Everyone else receives nothing here.
  if v_school is null or not private.ielts_speaking_student_eligible(p_student)
     or not exists(select 1 from public.school_members m where m.school_id = v_school and m.user_id = p_student and m.status = 'active') then
    return jsonb_build_object('allocated', 0, 'reason', 'not_eligible');
  end if;

  -- Rule 5: at most three open automatic allocations, and at most one per skill.
  select count(*) filter (where a.origin = 'automatic' and a.status in ('assigned', 'in_progress')),
         coalesce(array_agg(distinct t.skill) filter (where a.origin = 'automatic' and a.status in ('assigned', 'in_progress')), '{}')
    into v_open_auto, v_skills
  from private.ielts_learning_allocations a join private.ielts_learning_tasks t on t.code = a.task_code
  where a.student_id = p_student;

  insert into private.ielts_auto_targeted_runs (student_id, last_run_at) values (p_student, now())
  on conflict (student_id) do update set last_run_at = excluded.last_run_at;

  if v_open_auto >= 3 then return jsonb_build_object('allocated', 0, 'reason', 'open_cap'); end if;

  for c in
    with src as (
      select s.* from private.ielts_student_construct_sources(p_student) s where s.skill in ('listening', 'reading')
    ), practice as (
      -- latest completed guided practice per construct (targeted submissions), as the teacher batch view reads it
      select (q->>'taxonomy_node_id')::uuid as node_id, max(s.submitted_at) as practice_at
      from private.ielts_learning_allocations al
      join private.ielts_learning_submissions s on s.allocation_id = al.id
      join private.ielts_learning_tasks t on t.code = al.task_code
      cross join lateral jsonb_array_elements(t.questions) q
      where al.student_id = p_student and t.purpose = 'guided_practice' and q ? 'taxonomy_node_id'
      group by 1
    ), states as (
      select src.node_id, min(src.skill) as skill,
             private.ielts_policy_v1_state(
               jsonb_agg(jsonb_build_object('at', src.at, 'opps', src.opps, 'correct', src.correct, 'independent', src.independent)),
               (select p.practice_at from practice p where p.node_id = src.node_id)) as st,
             -- the newest qualifying low source names where the task came from; otherwise the newest qualifying source
             coalesce((array_agg(src.kind order by src.at desc) filter (where src.independent and src.opps >= 2 and src.correct * 2 <= src.opps))[1],
                      (array_agg(src.kind order by src.at desc) filter (where src.independent))[1]) as source_kind,
             jsonb_agg(jsonb_build_object('kind', src.kind, 'source', src.source_key, 'at', src.at, 'opps', src.opps, 'correct', src.correct, 'independent', src.independent) order by src.at) as sources
      from src group by src.node_id
    )
    select st.node_id, st.skill, st.st, st.source_kind, st.sources, n.name,
           case st.st->>'state' when 'persistent_candidate' then 1 when 'repeated_difficulty' then 2
                when 'difficulty_observed_again' then 3 else 4 end as priority
    from states st join public.academic_skill_registry_nodes n on n.id = st.node_id
    -- Rule 2: only the registered policy's difficulty states. One missed question is never one of them.
    where st.st->>'state' in ('persistent_candidate', 'repeated_difficulty', 'difficulty_observed_again', 'possible_difficulty')
    order by 7, (st.st->>'newest_at')::timestamptz desc, st.node_id
  loop
    exit when v_open_auto >= 3;
    continue when c.skill = any(v_skills);
    -- Rule 6: a construct a teacher removed is not allocated again automatically for 30 days.
    continue when exists(select 1 from private.ielts_auto_targeted_events e
      where e.student_id = p_student and e.node_id = c.node_id and e.kind = 'removed' and e.created_at > now() - interval '30 days');
    -- The learner already has open work on this construct, from any origin.
    continue when exists(select 1 from private.ielts_learning_allocations a
      join private.ielts_learning_tasks t on t.code = a.task_code
      cross join lateral jsonb_array_elements(t.questions) q
      where a.student_id = p_student and a.status in ('assigned', 'in_progress') and q->>'taxonomy_node_id' = c.node_id::text);

    -- Rule 4: a reviewed, released guided-practice task of that skill mapped to the construct, never allocated to this learner.
    v_code := null; v_hash := null;
    select t.code, t.content_sha256 into v_code, v_hash
    from private.ielts_learning_tasks t
    where t.skill = c.skill and t.purpose = 'guided_practice'
      and exists(select 1 from jsonb_array_elements(t.questions) q where q->>'taxonomy_node_id' = c.node_id::text)
      and private.ielts_learning_publicly_released(t.code)
      and private.ielts_practice_material_allowed('targeted', t.code)
      and not exists(select 1 from private.ielts_learning_allocations a where a.student_id = p_student and a.task_code = t.code)
    order by (select count(*) from jsonb_array_elements(t.questions) q where q->>'taxonomy_node_id' = c.node_id::text) desc, t.code
    limit 1;

    if v_code is null then
      -- Practice bank gap (section 7.5): recorded, never filled with an unrelated task.
      if not exists(select 1 from private.ielts_auto_targeted_events e
          where e.student_id = p_student and e.node_id = c.node_id and e.kind = 'gap' and e.created_at > now() - interval '30 days') then
        insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, detail)
        values (p_student, v_school, c.node_id, 'gap', jsonb_build_object('skill', c.skill, 'state', c.st));
      end if;
      v_gaps := v_gaps + 1;
      continue;
    end if;

    v_kind := case c.source_kind when 'mock' then 'mock test' when 'targeted' then 'practice task' else 'starting check' end;
    -- Rule 7: a plain reason naming the source and the skill focus. No code, policy name, percentage, band or level.
    v_reason := 'Chosen from your ' || initcap(c.skill) || ' ' || v_kind || ': ' || lower(left(c.name, 1)) || substr(c.name, 2) || '.';
    begin
      insert into private.ielts_learning_allocations
        (school_id, student_id, task_code, reason, teacher_id, request_id, due_at, origin, auto_node_id, auto_basis)
      values (v_school, p_student, v_code, v_reason, null,
              md5('ielts-auto-targeted:' || p_student::text || ':' || v_code)::uuid, null, 'automatic', c.node_id,
              jsonb_build_object('policy', 'bh-auto-targeted-v1', 'learning_policy', c.st->>'policy', 'state', c.st,
                                 'source_kind', c.source_kind, 'sources', c.sources, 'construct', c.name,
                                 'task_content_sha256', v_hash))
      returning id into v_new;
    exception when others then
      -- An existing allocation gate refused it (release, originality, practice boundary): recorded, nothing substituted.
      if not exists(select 1 from private.ielts_auto_targeted_events e
          where e.student_id = p_student and e.task_code = v_code and e.kind = 'not_allocated' and e.created_at > now() - interval '30 days') then
        insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, task_code, detail)
        values (p_student, v_school, c.node_id, 'not_allocated', v_code, jsonb_build_object('error', left(sqlerrm, 300)));
      end if;
      continue;
    end;
    insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, allocation_id, task_code, detail)
    values (p_student, v_school, c.node_id, 'allocated', v_new, v_code,
            jsonb_build_object('state', c.st->>'state', 'source_kind', c.source_kind, 'task_content_sha256', v_hash));
    v_allocated := v_allocated + 1; v_open_auto := v_open_auto + 1;
    v_skills := v_skills || c.skill; v_ids := v_ids || to_jsonb(v_new);
  end loop;

  return jsonb_build_object('allocated', v_allocated, 'gaps', v_gaps, 'allocation_ids', v_ids);
end $$;
revoke all on function private.ielts_auto_targeted_run(uuid) from public, anon, authenticated;

-- 4. The learner's own page asks for a run before it reads the task list. Pilot accounts only until released to all.
create or replace function public.rpc_ielts_auto_targeted_refresh()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_uid uuid := auth.uid(); v_last timestamptz; v_result jsonb := jsonb_build_object('allocated', 0);
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'not_authorized'; end if;
  if coalesce((select s.released_to_all from private.ielts_auto_targeted_settings s), false)
     or exists(select 1 from private.ielts_auto_targeted_pilot p where p.student_id = v_uid) then
    select r.last_run_at into v_last from private.ielts_auto_targeted_runs r where r.student_id = v_uid;
    -- At most one run every ten minutes, unless the learner has submitted a targeted task since the last run.
    if v_last is null or v_last <= now() - interval '10 minutes'
       or exists(select 1 from private.ielts_learning_submissions s join private.ielts_learning_allocations a on a.id = s.allocation_id
                 where a.student_id = v_uid and s.submitted_at > v_last) then
      v_result := private.ielts_auto_targeted_run(v_uid);
    else
      v_result := jsonb_build_object('allocated', 0, 'reason', 'recently_checked');
    end if;
  else
    v_result := jsonb_build_object('allocated', 0, 'reason', 'not_released');
  end if;
  -- The learner's automatic tasks, so the page can label them "Chosen for you" without a second request.
  return v_result || jsonb_build_object('automatic', coalesce((
    select jsonb_agg(a.id) from private.ielts_learning_allocations a where a.student_id = v_uid and a.origin = 'automatic'), '[]'::jsonb));
end $$;
revoke all on function public.rpc_ielts_auto_targeted_refresh() from public, anon;
grant execute on function public.rpc_ielts_auto_targeted_refresh() to authenticated;

-- 5. Teachers see which tasks Brains Heist chose, with the construct and where it came from (rule 6).
create or replace function public.rpc_ielts_auto_targeted_list(p_school uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null or coalesce((select is_banned from public.users where id = auth.uid()), true)
     or not public.can_manage_ielts_practice_school(p_school) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'construct', a.auto_basis->>'construct', 'source_kind', a.auto_basis->>'source_kind',
                                        'removable', a.status = 'assigned') order by a.created_at desc)
    from private.ielts_learning_allocations a
    where a.school_id = p_school and a.origin = 'automatic' and private.can_access_ielts_learning(a.id, true)), '[]'::jsonb);
end $$;
revoke all on function public.rpc_ielts_auto_targeted_list(uuid) from public, anon;
grant execute on function public.rpc_ielts_auto_targeted_list(uuid) to authenticated;

-- 6. A teacher may remove an automatic task that has not been started. The construct then rests for 30 days.
create or replace function public.rpc_ielts_auto_targeted_remove(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare a private.ielts_learning_allocations%rowtype;
begin
  if not private.can_access_ielts_learning(p_id, true) then raise exception using errcode = '42501', message = 'not_authorized'; end if;
  select * into a from private.ielts_learning_allocations where id = p_id for update;
  if a.origin <> 'automatic' then raise exception 'not_automatic'; end if;
  if a.status = 'closed' and exists(select 1 from private.ielts_auto_targeted_events e where e.allocation_id = p_id and e.kind = 'removed') then
    return jsonb_build_object('removed', true);
  end if;
  if a.status <> 'assigned' then raise exception 'already_started'; end if;
  update private.ielts_learning_allocations set status = 'closed', updated_at = now() where id = p_id;
  insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, allocation_id, task_code, actor_id)
  values (a.student_id, a.school_id, a.auto_node_id, 'removed', a.id, a.task_code, auth.uid());
  return jsonb_build_object('removed', true);
end $$;
revoke all on function public.rpc_ielts_auto_targeted_remove(uuid) from public, anon;
grant execute on function public.rpc_ielts_auto_targeted_remove(uuid) to authenticated;

-- 7. Automatic only (owner decision 2026-12-16 11:10 Asia/Bishkek): "no more targeted from teachers or anyone else".
--    Every path that used to create a teacher allocation (single assign, batch assign, release after screeners) now
--    fails closed here, whatever its caller.
create or replace function private.ielts_targeted_automatic_only() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.origin is distinct from 'automatic' then
    raise exception using errcode = 'P0001', message = 'targeted_practice_is_automatic';
  end if;
  return new;
end $$;
drop trigger if exists ielts_targeted_automatic_only on private.ielts_learning_allocations;
create trigger ielts_targeted_automatic_only before insert on private.ielts_learning_allocations
for each row execute function private.ielts_targeted_automatic_only();

-- 8. Teacher tasks that were never started are withdrawn, not deleted (owner decision 2026-12-16): students no longer
--    see them, the school keeps the record. Tasks holding student work (submitted or in progress) are untouched.
alter table private.ielts_learning_allocations
  add column if not exists withdrawn_at timestamptz,
  add column if not exists withdrawn_note text;

create or replace function private.can_access_ielts_learning(p_id uuid, p_write_teacher boolean default false)
returns boolean
language sql
stable security definer
set search_path to ''
as $$
 select auth.uid() is not null and exists(select 1 from private.ielts_learning_allocations a
 join public.users actor on actor.id=auth.uid()
 where a.id=p_id and not coalesce(actor.is_banned,false)
 and exists(select 1 from public.school_members m where m.school_id=a.school_id and m.user_id=a.student_id and m.status='active')
 and private.ielts_speaking_student_eligible(a.student_id)
 and (public.can_manage_ielts_practice_school(a.school_id)
 or (not p_write_teacher and a.student_id=auth.uid() and a.withdrawn_at is null)));
$$;

update private.ielts_learning_allocations
set status = 'closed', withdrawn_at = now(), updated_at = now(),
    withdrawn_note = 'Owner decision 2026-12-16: targeted practice is chosen automatically. This teacher task was never started.'
where origin = 'teacher' and status = 'assigned' and withdrawn_at is null;

do $$
begin
  if to_regclass('private.ielts_learning_deferred_allocations') is not null then
    update private.ielts_learning_deferred_allocations
    set status = 'cancelled', note = 'automatic_only', resolved_at = now()
    where status = 'waiting';
  end if;
end $$;
