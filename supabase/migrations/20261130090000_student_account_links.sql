-- Duplicate student accounts (owner request 2026-11-30: "merge the duplicates").
--
-- private.student_account_links records that a duplicate account belongs to the same student as a primary account.
-- The class progress report then:
--   * lists the student once, under the primary account;
--   * counts the duplicate's assignments, results, answers and intervention plans as the student's (when the same
--     assignment is on both accounts, the marked one counts).
-- The duplicate account is withdrawn from its teaching groups. Nothing is deleted or moved: the duplicate keeps its own
-- rows, so removing the link row undoes the merge. Diagnostic Bible: reporting scope only; no scoring rule changes.
-- rpc_class_progress_report is otherwise identical to 20261128130000_report_test_accounts.sql.

set lock_timeout = '5s';

create table if not exists private.student_account_links (
  duplicate_id uuid primary key references public.users(id) on delete cascade,
  primary_id uuid not null references public.users(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  note text,
  linked_at timestamptz not null default now(),
  check (duplicate_id <> primary_id)
);
create index if not exists student_account_links_primary on private.student_account_links(primary_id);
alter table private.student_account_links enable row level security;
revoke all on private.student_account_links from public, anon, authenticated;

-- Silk Road International School duplicates, found by id and checked by name and school so a wrong id is never linked.
insert into private.student_account_links(duplicate_id, primary_id, school_id, note)
select d.id, p.id, p.school_id, x.note from (values
  ('18166e6d-6258-4ac7-9291-6797a523b55f'::uuid, '8f32a494-3451-4690-b8dd-7623de3b2754'::uuid, 'azubieke jumabay', 'arzubek jumabay', 'Arzubek Jumabay (8C): October account merged into the account he uses now'),
  ('7228fcf7-4132-4398-bfed-a03c87bb6086'::uuid, '46e72d90-edd5-4e31-8a32-2ceeac26e201'::uuid, 'rahmanov emir', 'emir rahamanov', 'Emir Rahmanov (8A): school-email account merged into the account he uses')
) x(dup, pri, dup_name, pri_name, note)
join public.users d on d.id = x.dup and lower(trim(d.full_name)) = x.dup_name
join public.users p on p.id = x.pri and lower(trim(p.full_name)) = x.pri_name and p.school_id = d.school_id
on conflict (duplicate_id) do nothing;

-- The duplicate leaves its teaching groups (reversible: set status back to 'active').
update public.school_subject_group_students m
   set status = 'withdrawn', ends_on = greatest(m.starts_on, current_date), updated_at = now()
 where m.status = 'active' and m.student_id in (select duplicate_id from private.student_account_links);

create or replace function public.rpc_class_progress_report(p_group_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  g record;
  v_subject text;
  v_is_admin boolean;
  v_is_teacher boolean;
  v_result jsonb;
begin
  if v_uid is null or p_group_id is null
     or coalesce((select u.is_banned from public.users u where u.id = v_uid), true) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  select sg.id, sg.school_id, sg.name, sg.status, sg.school_subject_offering_id
    into g from public.school_subject_groups sg where sg.id = p_group_id;
  if g.id is null then raise exception using errcode = '42501', message = 'not_authorized'; end if;

  v_is_admin := public.is_school_admin_of(g.school_id);
  v_is_teacher := exists (
    select 1 from public.school_subject_group_teachers t
    join public.school_members sm on sm.school_id = t.school_id and sm.user_id = t.teacher_user_id
      and sm.status = 'active' and (sm.can_teach or sm.role_in_school = 'teacher')
    where t.group_id = g.id and t.school_id = g.school_id and t.teacher_user_id = v_uid and t.active);
  if not (coalesce(v_is_admin, false) or v_is_teacher) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  select s.name into v_subject
    from public.school_subject_offerings o
    left join public.school_subjects s on s.id = o.school_subject_id
   where o.id = g.school_subject_offering_id;

  with roster as (
    select distinct r.student_id, r.class_code from private.subject_group_roster(g.id) r
     where not private.is_report_test_account(r.student_id)
       and not exists (select 1 from private.student_account_links l where l.duplicate_id = r.student_id)
  ),
  students as (
    select ro.student_id id, coalesce(nullif(trim(u.full_name), ''), u.username, 'Student') name, ro.class_code
      from roster ro join public.users u on u.id = ro.student_id
     where coalesce(u.is_banned, false) = false
  ),
  -- Each student's own account plus any duplicate accounts linked to it: their work counts for the student.
  owned as (
    select st.id student_id, st.id source_id from students st
    union
    select l.primary_id, l.duplicate_id from private.student_account_links l
      join students st on st.id = l.primary_id where l.school_id = g.school_id
  ),
  candidate as (
    select a.id, a.subject_group_id
      from public.assignments a
     where a.school_id = g.school_id and coalesce(a.publish_status, 'published') = 'published'
       and (a.subject_group_id = g.id or a.subject_group_id in (
            select og.id from public.school_subject_groups og
             where og.school_id = g.school_id and og.id <> g.id and og.status = 'archived'
               and og.school_subject_offering_id is not distinct from g.school_subject_offering_id))
  ),
  kept as (
    select c.id from candidate c
     where c.subject_group_id = g.id
        or (select count(*) filter (where sa.student_id in (select source_id from owned))::numeric
              / nullif(count(*), 0) from public.student_assignments sa where sa.assignment_id = c.id) >= 0.5
  ),
  asg as (
    select a.id, a.title, a.topic_name, a.assignment_category, a.delivery_mode, a.assigned_at, a.due_at,
           (a.subject_group_id <> g.id) from_archived_group
      from public.assignments a where a.id in (select id from kept)
  ),
  -- One row per student and assignment. When a student had the same work on two linked accounts, the marked one counts.
  res as (
    select distinct on (sa.assignment_id, o.student_id)
           sa.assignment_id, o.student_id, o.source_id, r.accuracy, r.completed_at, r.submitted_late
      from public.student_assignments sa
      join owned o on o.source_id = sa.student_id
      left join public.student_assignment_results r on r.assignment_id = sa.assignment_id and r.student_id = sa.student_id
     where sa.assignment_id in (select id from asg)
     order by sa.assignment_id, o.student_id, (r.accuracy is null), r.completed_at desc nulls last
  ),
  skills as (
    select ans.assignment_id, coalesce(t.primary_skill_name, '') skill,
           count(*) total, count(*) filter (where ans.is_correct) correct
      from public.student_assignment_answers ans
      join res on res.assignment_id = ans.assignment_id and res.source_id = ans.student_id
      left join public.assignment_questions aq on aq.assignment_id = ans.assignment_id and aq.question_id = ans.question_id
      left join public.verified_question_diagnostic_taxonomy t on t.id = aq.diagnostic_taxonomy_id
     where ans.assignment_id in (select id from asg) and ans.is_correct is not null
     group by 1, 2
  ),
  plans as (
    select i.id, o.student_id, i.status, i.skill, i.topic, i.teaching_action, i.goal, i.created_at, i.target_date
      from public.student_learning_interventions i
      join owned o on o.source_id = i.student_id
     where i.school_id = g.school_id
       and coalesce(i.status, '') not in ('cancelled')
       and (v_subject is null or i.subject is null or lower(trim(i.subject)) = lower(trim(v_subject)))
  )
  select jsonb_build_object(
    'generated_at', now(),
    'school', (select jsonb_build_object(
        'id', s.id, 'name', s.name, 'logo_url', s.logo_url,
        'expected_level', least(95, greatest(40, coalesce(nullif(s.settings->>'progress_report_expected_level', '')::int, 70))),
        'expected_level_set', (s.settings ? 'progress_report_expected_level'))
      from public.schools s where s.id = g.school_id),
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'subject', v_subject, 'archived', g.status = 'archived',
        'teachers', coalesce((select jsonb_agg(coalesce(nullif(trim(u.full_name), ''), u.username) order by 1)
          from public.school_subject_group_teachers t join public.users u on u.id = t.teacher_user_id
          where t.group_id = g.id and t.active), '[]'::jsonb)),
    'viewer', jsonb_build_object('is_school_admin', coalesce(v_is_admin, false), 'is_teacher', v_is_teacher),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'class_code', class_code) order by name) from students), '[]'::jsonb),
    'assignments', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'title', a.title, 'topic', a.topic_name, 'category', a.assignment_category,
        'delivery_mode', a.delivery_mode, 'assigned_at', a.assigned_at, 'due_at', a.due_at,
        'from_archived_group', a.from_archived_group) order by a.assigned_at, a.id) from asg a), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object(
        'assignment_id', r.assignment_id, 'student_id', r.student_id, 'accuracy', r.accuracy,
        'completed_at', r.completed_at, 'late', coalesce(r.submitted_late, false))) from res r), '[]'::jsonb),
    'skills', coalesce((select jsonb_agg(jsonb_build_object(
        'assignment_id', k.assignment_id, 'skill', nullif(k.skill, ''), 'total', k.total, 'correct', k.correct)) from skills k), '[]'::jsonb),
    'interventions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'student_id', p.student_id, 'status', p.status, 'skill', coalesce(p.skill, p.topic),
        'action', coalesce(p.teaching_action, p.goal), 'created_at', p.created_at, 'target_date', p.target_date)
        order by p.created_at) from plans p), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.rpc_class_progress_report(uuid) from public, anon;
grant execute on function public.rpc_class_progress_report(uuid) to authenticated;
