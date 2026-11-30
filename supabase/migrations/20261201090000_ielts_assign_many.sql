-- Diagnostic Bible 2.9.0 section 15F (owner decision 2026-12-01): give several targeted-practice tasks to several
-- students in one action, with an optional note.
-- Every assignment still goes through the canonical allocator (rpc_ielts_learning_allocate), which re-checks the
-- teacher's authority, the student's school and seat, the task's release and each student's own reviewed starting
-- evidence. What changes: the platform finds that evidence itself for each student, and a student without it is
-- named in the answer and given nothing, as is a student who already has the task. Nothing is skipped silently.
-- With p_dry_run the same checks run and nothing is written, so the form can say what will happen before sending.
create or replace function public.rpc_ielts_learning_assign_many(
  p_school uuid, p_students uuid[], p_tasks text[], p_note text, p_due timestamptz, p_request uuid, p_dry_run boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_students uuid[]; v_codes text[]; v_task private.ielts_learning_tasks; v_student uuid; v_code text;
  v_source uuid; v_sub uuid; v_found uuid; v_why text;
  v_reason text := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Next steps of your lesson.');
  v_assigned jsonb := '[]'; v_skipped jsonb := '[]';
begin
  if auth.uid() is null or not public.can_manage_ielts_practice_school(p_school)
     or coalesce((select is_banned from public.users where id = auth.uid()), true) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_request is null or p_students is null or p_tasks is null
     or array_position(p_students, null) is not null or array_position(p_tasks, null) is not null then
    raise exception 'assignment_details_required';
  end if;
  select array_agg(distinct s order by s) into v_students from unnest(p_students) s;
  select array_agg(d.c order by d.o) into v_codes from (select u.c, min(u.o) as o from unnest(p_tasks) with ordinality u(c, o) group by u.c) d;
  if coalesce(cardinality(v_students), 0) not between 1 and 200 or coalesce(cardinality(v_codes), 0) not between 1 and 12
     or length(v_reason) not between 10 and 1200 or p_due <= now() then
    raise exception 'assignment_details_required';
  end if;
  if not coalesce(p_dry_run, false) then perform pg_advisory_xact_lock(hashtextextended(p_request::text, 0)); end if;

  foreach v_code in array v_codes loop
    select t.* into v_task from private.ielts_learning_tasks t
     where t.code = v_code and private.ielts_learning_publicly_released(t.code) and private.ielts_practice_material_allowed('targeted', t.code);
    if v_task.code is null then raise exception 'released_practice_required'; end if;
    foreach v_student in array v_students loop
      v_sub := md5(p_request::text || ':' || v_student::text || ':' || v_code)::uuid;
      select a.id into v_found from private.ielts_learning_allocations a where a.request_id = v_sub;
      if v_found is not null then
        -- The same request sent again: answer with what it already did.
        v_assigned := v_assigned || jsonb_build_object('student_id', v_student, 'task_code', v_code, 'id', v_found);
        continue;
      end if;
      v_why := null; v_source := null;
      if not exists (select 1 from public.school_members m where m.school_id = p_school and m.user_id = v_student and m.status = 'active')
         or not private.ielts_speaking_student_eligible(v_student) then
        v_why := 'not_eligible';
      elsif exists (select 1 from private.ielts_learning_allocations a where a.student_id = v_student and a.task_code = v_code) then
        -- Repeats and a second look at an independent check stay a deliberate, one-student decision.
        v_why := 'already_given';
      elsif exists (select 1 from private.ielts_learning_deferred_allocations d where d.student_id = v_student and d.task_code = v_code and d.status = 'waiting') then
        v_why := 'already_waiting';
      else
        v_source := private.ielts_batch_practice_source(p_school, v_student, v_task.skill);
        if v_source is null then v_why := 'needs_screener'; end if;
      end if;
      if v_why is not null then
        v_skipped := v_skipped || jsonb_build_object('student_id', v_student, 'task_code', v_code, 'skill', v_task.skill, 'why', v_why);
      elsif coalesce(p_dry_run, false) then
        v_assigned := v_assigned || jsonb_build_object('student_id', v_student, 'task_code', v_code, 'id', null);
      else
        v_found := public.rpc_ielts_learning_allocate(p_school, v_student, v_code, v_source, v_reason, p_due, v_sub);
        v_assigned := v_assigned || jsonb_build_object('student_id', v_student, 'task_code', v_code, 'id', v_found);
      end if;
    end loop;
  end loop;
  return jsonb_build_object('assigned', v_assigned, 'skipped', v_skipped, 'dry_run', coalesce(p_dry_run, false), 'note', v_reason);
end; $$;

revoke all on function public.rpc_ielts_learning_assign_many(uuid, uuid[], text[], text, timestamptz, uuid, boolean) from public, anon;
grant execute on function public.rpc_ielts_learning_assign_many(uuid, uuid[], text[], text, timestamptz, uuid, boolean) to authenticated;
