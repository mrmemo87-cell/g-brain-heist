-- Automatic targeted practice, stage 4 (sets): first attempts at course and practice-bank sets as a mistake source
-- (Diagnostic Bible 2.9.3 section 15H rule 3, owner decision 2026-12-15 "All and anywhere").
--
-- The learner's first attempt at a Listening or Reading set whose items carry approved primary construct mappings
-- may start one guided-practice allocation per construct, when the attempt was completed and at least two answered
-- items on that construct were at or below 50%. It is used for choosing practice only: it is not added to
-- private.ielts_student_construct_sources, so the learning record, policy states, teacher views and reports are
-- unchanged. A good set result is never read at all.

alter table private.ielts_auto_targeted_settings add column if not exists set_sources_released_to_all boolean not null default false;

create or replace function private.ielts_student_set_first_low(p_student uuid)
returns table(node_id uuid, skill text, source_key text, at timestamptz, opps int, correct int)
language sql stable security definer set search_path to '' as $$
  with firsts as (
    -- the first attempt at each set; a later attempt at the same set is never read
    (select distinct on (a.set_id) 'reading'::text as skill, a.id, a.set_id, a.answers, a.completed_at
     from public.ielts_reading_attempts a where a.user_id = p_student
     order by a.set_id, coalesce(a.started_at, a.completed_at), a.id)
    union all
    (select distinct on (a.set_id) 'listening'::text, a.id, a.set_id, a.answers, a.completed_at
     from public.ielts_listening_attempts a where a.user_id = p_student
     order by a.set_id, coalesce(a.started_at, a.completed_at), a.id)
  ), items as (
    select f.skill, f.id, f.completed_at, q.question_order, f.answers ->> q.id::text as given, q.correct_answer
    from firsts f join public.ielts_reading_questions q on q.set_id = f.set_id where f.skill = 'reading' and f.completed_at is not null
    union all
    select f.skill, f.id, f.completed_at, q.question_order, f.answers ->> q.id::text, q.correct_answer
    from firsts f join public.ielts_listening_questions q on q.set_id = f.set_id where f.skill = 'listening' and f.completed_at is not null
  ), sets as (
    select f.id, f.set_id from firsts f
  )
  select m.node_id, i.skill, 'set:' || i.skill || ':' || i.id::text, i.completed_at,
         count(*)::int, count(*) filter (where private.ielts_answer_matches(i.given, i.correct_answer))::int
  from items i
  join sets s on s.id = i.id
  join private.ielts_material_construct_maps m
    on m.material_type = 'ielts_' || i.skill || '_set' and m.material_id = s.set_id::text
   and m.item_key = i.question_order::text and m.status = 'approved' and m.role = 'primary'
  where btrim(coalesce(i.given, '')) <> ''
  group by m.node_id, i.skill, i.id, i.completed_at
  -- the registered policy's own minimum: two or more opportunities in one source at or below 50%
  having count(*) >= 2 and count(*) filter (where private.ielts_answer_matches(i.given, i.correct_answer)) * 2 <= count(*);
$$;
revoke all on function private.ielts_student_set_first_low(uuid) from public, anon, authenticated;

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
  c record; k record; v_from timestamptz; v_sets boolean;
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

  select s.fresh_checks_from into v_from from private.ielts_auto_targeted_settings s;
  -- Stage 4 (sets): on for everyone once released, and for pilot accounts before that.
  v_sets := coalesce((select s.set_sources_released_to_all from private.ielts_auto_targeted_settings s), false)
            or exists(select 1 from private.ielts_auto_targeted_pilot p where p.student_id = p_student);
  -- Rule 9: after guided practice on a construct is submitted, one unseen independent check on that construct.
  -- It comes before new practice in its skill, so the loop "practice, then a fresh check" closes before the next one opens.
  for k in
    select x.node_id, x.skill, x.practice_at, x.practice_id, n.name
    from (
      select distinct on ((q->>'taxonomy_node_id')::uuid)
             (q->>'taxonomy_node_id')::uuid as node_id, t.skill, s.submitted_at as practice_at, al.id as practice_id
      from private.ielts_learning_allocations al
      join private.ielts_learning_submissions s on s.allocation_id = al.id
      join private.ielts_learning_tasks t on t.code = al.task_code
      cross join lateral jsonb_array_elements(t.questions) q
      where al.student_id = p_student and al.withdrawn_at is null and t.purpose = 'guided_practice'
        and t.skill in ('listening', 'reading') and q ? 'taxonomy_node_id'
        and (v_from is null or s.submitted_at >= v_from)
      order by (q->>'taxonomy_node_id')::uuid, s.submitted_at desc
    ) x
    join public.academic_skill_registry_nodes n on n.id = x.node_id
    -- no check on this construct has been given since that practice
    where not exists(select 1 from private.ielts_learning_allocations a2
      join private.ielts_learning_tasks t2 on t2.code = a2.task_code
      cross join lateral jsonb_array_elements(t2.questions) q2
      where a2.student_id = p_student and a2.withdrawn_at is null and t2.purpose = 'independent_check'
        and q2->>'taxonomy_node_id' = x.node_id::text and a2.created_at > x.practice_at)
    order by x.practice_at desc, x.node_id
  loop
    exit when v_open_auto >= 3;
    continue when k.skill = any(v_skills);
    continue when exists(select 1 from private.ielts_auto_targeted_events e
      where e.student_id = p_student and e.node_id = k.node_id and e.kind = 'removed' and e.created_at > now() - interval '30 days');

    v_code := null; v_hash := null;
    select t.code, t.content_sha256 into v_code, v_hash
    from private.ielts_learning_tasks t
    where t.skill = k.skill and t.purpose = 'independent_check'
      and exists(select 1 from jsonb_array_elements(t.questions) q where q->>'taxonomy_node_id' = k.node_id::text)
      and private.ielts_learning_publicly_released(t.code)
      and private.ielts_practice_material_allowed('targeted', t.code)
      -- a check must be unseen: any earlier allocation of it to this learner rules it out, withdrawn or not
      and not exists(select 1 from private.ielts_learning_allocations a where a.student_id = p_student and a.task_code = t.code)
    order by (select count(*) from jsonb_array_elements(t.questions) q where q->>'taxonomy_node_id' = k.node_id::text) desc, t.code
    limit 1;

    if v_code is null then
      -- Content gap: recorded once, nothing substituted.
      if not exists(select 1 from private.ielts_auto_targeted_events e
          where e.student_id = p_student and e.node_id = k.node_id and e.kind = 'gap' and e.detail->>'for' = 'fresh_check'
            and e.created_at > now() - interval '30 days') then
        insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, detail)
        values (p_student, v_school, k.node_id, 'gap', jsonb_build_object('for', 'fresh_check', 'skill', k.skill, 'practice_allocation_id', k.practice_id));
      end if;
      v_gaps := v_gaps + 1;
      continue;
    end if;

    v_reason := 'A fresh check after your ' || initcap(k.skill) || ' practice: ' || lower(left(k.name, 1)) || substr(k.name, 2) || '.';
    begin
      insert into private.ielts_learning_allocations
        (school_id, student_id, task_code, reason, teacher_id, request_id, due_at, origin, auto_node_id, auto_basis)
      values (v_school, p_student, v_code, v_reason, null,
              md5('ielts-auto-targeted:' || p_student::text || ':' || v_code)::uuid, null, 'automatic', k.node_id,
              jsonb_build_object('policy', 'bh-auto-targeted-v1', 'kind', 'fresh_check', 'source_kind', 'practice',
                                 'practice_allocation_id', k.practice_id, 'practice_submitted_at', k.practice_at,
                                 'construct', k.name, 'task_content_sha256', v_hash))
      returning id into v_new;
    exception when others then
      -- The exposure or variant-family gate (or another allocation gate) refused it: recorded, nothing substituted.
      if not exists(select 1 from private.ielts_auto_targeted_events e
          where e.student_id = p_student and e.task_code = v_code and e.kind = 'not_allocated' and e.created_at > now() - interval '30 days') then
        insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, task_code, detail)
        values (p_student, v_school, k.node_id, 'not_allocated', v_code, jsonb_build_object('for', 'fresh_check', 'error', left(sqlerrm, 300)));
      end if;
      continue;
    end;
    insert into private.ielts_auto_targeted_events (student_id, school_id, node_id, kind, allocation_id, task_code, detail)
    values (p_student, v_school, k.node_id, 'allocated', v_new, v_code,
            jsonb_build_object('for', 'fresh_check', 'practice_allocation_id', k.practice_id, 'task_content_sha256', v_hash));
    v_allocated := v_allocated + 1; v_open_auto := v_open_auto + 1;
    v_skills := v_skills || k.skill; v_ids := v_ids || to_jsonb(v_new);
  end loop;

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
    , governed as (
    select st.node_id, st.skill, st.st, st.source_kind, st.sources, n.name,
           case st.st->>'state' when 'persistent_candidate' then 1 when 'repeated_difficulty' then 2
                when 'difficulty_observed_again' then 3 else 4 end as priority
    from states st join public.academic_skill_registry_nodes n on n.id = st.node_id
    -- Rule 2: only the registered policy's difficulty states. One missed question is never one of them.
    where st.st->>'state' in ('persistent_candidate', 'repeated_difficulty', 'difficulty_observed_again', 'possible_difficulty')
    ), from_sets as (
    -- Rule 3, second sentence: a first attempt at a mapped course or practice-bank set may start an allocation.
    -- It never enters the learning record or the policy state: it can only add a candidate, after every governed one.
    select f.node_id, f.skill,
           jsonb_build_object('state', 'possible_difficulty', 'basis', 'practice_set_first_attempt', 'policy', 'bh-learning-policy-v1',
                              'newest_at', f.at, 'opportunities', f.opps, 'correct', f.correct) as st,
           'set'::text as source_kind,
           jsonb_build_array(jsonb_build_object('kind', 'set', 'source', f.source_key, 'at', f.at, 'opps', f.opps, 'correct', f.correct, 'independent', false)) as sources,
           n.name, 5 as priority
    from (select distinct on (x.node_id) x.* from private.ielts_student_set_first_low(p_student) x order by x.node_id, x.at desc) f
    join public.academic_skill_registry_nodes n on n.id = f.node_id
    where v_sets
      and not exists(select 1 from governed g where g.node_id = f.node_id)
      -- newer governed evidence on this construct decides alone
      and not exists(select 1 from src s where s.node_id = f.node_id and s.independent and s.at > f.at)
      -- one set attempt starts at most one allocation per construct
      and not exists(select 1 from private.ielts_auto_targeted_events e
                     where e.student_id = p_student and e.node_id = f.node_id and e.kind = 'allocated' and e.detail->>'set_source' = f.source_key)
    )
    select u.* from (select * from governed union all select * from from_sets) u
    order by u.priority, (u.st->>'newest_at')::timestamptz desc, u.node_id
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
    cross join lateral private.ielts_targeted_task_place(t.title, t.skill) pl
    where t.skill = c.skill and t.purpose = 'guided_practice'
      and exists(select 1 from jsonb_array_elements(t.questions) q where q->>'taxonomy_node_id' = c.node_id::text)
      and private.ielts_learning_publicly_released(t.code)
      and private.ielts_practice_material_allowed('targeted', t.code)
      -- never given to this learner; a teacher task withdrawn before it was started was never seen, so it does not count
      and not exists(select 1 from private.ielts_learning_allocations a
                     where a.student_id = p_student and a.task_code = t.code and a.withdrawn_at is null)
    order by
      -- a lesson in teaching order: a single task, a first step, or the step after one the learner was already given
      case when pl.step is null or pl.step <= 1 or exists(
             select 1 from private.ielts_learning_allocations a
             join private.ielts_learning_tasks pt on pt.code = a.task_code
             cross join lateral private.ielts_targeted_task_place(pt.title, pt.skill) pp
             where a.student_id = p_student and a.withdrawn_at is null and pp.family = pl.family and pp.step = pl.step - 1)
           then 0 else 1 end,
      coalesce(pl.step, 0),
      (select count(*) from jsonb_array_elements(t.questions) q where q->>'taxonomy_node_id' = c.node_id::text) desc,
      t.code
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

    v_kind := case c.source_kind when 'mock' then 'mock test' when 'targeted' then 'practice task' when 'set' then 'practice set' else 'starting check' end;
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
            jsonb_build_object('state', c.st->>'state', 'source_kind', c.source_kind, 'task_content_sha256', v_hash)
            || case when c.source_kind = 'set' then jsonb_build_object('set_source', c.sources->0->>'source') else '{}'::jsonb end);
    v_allocated := v_allocated + 1; v_open_auto := v_open_auto + 1;
    v_skills := v_skills || c.skill; v_ids := v_ids || to_jsonb(v_new);
  end loop;

  return jsonb_build_object('allocated', v_allocated, 'gaps', v_gaps, 'allocation_ids', v_ids);
end $$;
revoke all on function private.ielts_auto_targeted_run(uuid) from public, anon, authenticated;
