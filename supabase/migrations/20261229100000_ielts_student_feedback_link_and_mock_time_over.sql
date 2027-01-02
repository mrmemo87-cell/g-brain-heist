-- IELTS student fixes (owner approval 2026-12-29).
-- 1. Journey: "View feedback" on a finished assignment opens the review of that assignment's own work, and says it is
--    ready only when that work is reviewed.
-- 2. Mock test list: an open section whose timer has ended says so (time_over). Read-only additions; no marks change.
CREATE OR REPLACE FUNCTION public.rpc_ielts_student_journey_entitlement_internal(p_student_id uuid DEFAULT auth.uid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_student_id uuid := coalesce(p_student_id, auth.uid());
  v_student_school_id uuid;
  v_actor_id uuid := auth.uid();
  v_can_view boolean := false;
  v_reading numeric;
  v_listening numeric;
  v_writing numeric;
  v_speaking numeric;
  v_overall numeric;
  v_estimate_count int := 0;
  v_recent_practice jsonb := '[]'::jsonb;
  v_recent_exam_submissions jsonb := '[]'::jsonb;
  v_assigned_summary jsonb := jsonb_build_object('total', 0, 'assigned', 0, 'in_progress', 0, 'completed', 0, 'overdue', 0);
  v_assigned_total int := 0;
  v_activity_count int := 0;
  v_confidence text := 'low';
  v_weak_skill text;
  v_next_recommendation text;
  v_assigned_practice jsonb := '[]'::jsonb;
  v_completed_practice jsonb := '[]'::jsonb;
  v_teacher_feedback jsonb := '[]'::jsonb;
begin
  if v_actor_id is null then raise exception 'not_authenticated'; end if;
  if v_student_id is null then raise exception 'student_required'; end if;
  select u.school_id into v_student_school_id from public.users u where u.id = v_student_id;
  v_can_view := v_student_id = v_actor_id;

  if not v_can_view and v_student_school_id is not null then
    select exists (select 1 from public.users u where u.id = v_actor_id and (coalesce(u.is_admin, false) = true or coalesce(u.role, '') in ('admin', 'superadmin') or (coalesce(u.role, '') = 'school_admin' and u.school_id = v_student_school_id)))
      or exists (select 1 from public.school_members sm where sm.school_id = v_student_school_id and sm.user_id = v_actor_id and sm.status = 'active' and sm.role_in_school in ('school_admin', 'admin', 'superadmin'))
      or exists (
        select 1 from public.classes c
        join public.class_teacher_assignments cta on cta.class_id = c.id
        join public.class_students cs on cs.class_id = c.id
        where c.school_id = v_student_school_id and coalesce(c.is_active, true) = true and cta.teacher_user_id = v_actor_id and coalesce(cta.active, true) = true and cs.student_id = v_student_id
      ) into v_can_view;
  end if;
  if not v_can_view then raise exception 'forbidden'; end if;

  select max(estimated_band) filter (where skill = 'reading'),
         max(estimated_band) filter (where skill = 'listening'),
         max(estimated_band) filter (where skill = 'writing'),
         max(estimated_band) filter (where skill = 'speaking')
  into v_reading, v_listening, v_writing, v_speaking
  from public.ielts_latest_skill_readiness(v_student_id);

  select count(*) filter (where value is not null), round(avg(value)::numeric, 1)
  into v_estimate_count, v_overall
  from (values (v_reading), (v_listening), (v_writing), (v_speaking)) estimates(value);

  select skill into v_weak_skill
  from (values ('reading', v_reading), ('listening', v_listening), ('writing', v_writing), ('speaking', v_speaking)) skills(skill, value)
  where value is not null
  order by value asc
  limit 1;

  select coalesce(jsonb_agg(jsonb_build_object('source', source_type, 'skill', skill, 'id', source_id, 'occurred_at', last_activity_at, 'estimated_band', estimated_band, 'confidence', confidence) order by last_activity_at desc nulls last), '[]'::jsonb)
  into v_recent_practice
  from (select * from public.ielts_latest_skill_readiness(v_student_id) order by last_activity_at desc nulls last limit 5) r;

  if to_regclass('public.ielts_practice_assignment_students') is not null then
    select jsonb_build_object(
      'total', coalesce(count(s.id), 0),
      'assigned', coalesce(count(s.id) filter (where s.status = 'assigned'), 0),
      'in_progress', coalesce(count(s.id) filter (where s.status = 'in_progress'), 0),
      'completed', coalesce(count(s.id) filter (where s.status = 'completed'), 0),
      'overdue', coalesce(count(s.id) filter (where s.status = 'overdue' or (a.due_at is not null and a.due_at < now() and s.status not in ('completed', 'excused'))), 0)
    ), count(s.id)
    into v_assigned_summary, v_assigned_total
    from public.ielts_practice_assignment_students s
    left join public.ielts_practice_assignments a on a.id = s.assignment_id
    where s.student_id = v_student_id;

    select coalesce(jsonb_agg(jsonb_build_object('assignment_id', s.assignment_id, 'title', coalesce(a.title, 'IELTS Practice'), 'status', s.status, 'assigned_at', coalesce((to_jsonb(s)->>'assigned_at')::timestamptz, s.created_at), 'started_at', (to_jsonb(s)->>'started_at')::timestamptz, 'completed_at', s.completed_at, 'due_at', a.due_at) order by coalesce(a.due_at, coalesce((to_jsonb(s)->>'assigned_at')::timestamptz, s.created_at)) asc nulls last), '[]'::jsonb)
    into v_assigned_practice
    from public.ielts_practice_assignment_students s
    left join public.ielts_practice_assignments a on a.id = s.assignment_id
    where s.student_id = v_student_id and s.status in ('assigned', 'in_progress', 'overdue');

    select coalesce(jsonb_agg(jsonb_build_object(
      'assignment_id', s.assignment_id,
      'title', coalesce(a.title, 'IELTS Practice'),
      'status', s.status,
      'completed_at', s.completed_at,
      'due_at', a.due_at,
      'skills', coalesce(meta.skills, '[]'::jsonb),
      'objective_skill_count', coalesce(meta.objective_skill_count, 0),
      'productive_skill_count', coalesce(meta.productive_skill_count, 0),
      'has_finalized_review', coalesce(meta.has_finalized_review, false),
      'review_result_link', meta.review_result_link,
      'objective_attempt_id', meta.objective_attempt_id,
      'objective_result_link', meta.objective_result_link,
      'score_correct', meta.score_correct,
      'score_total', meta.score_total,
      'percent_correct', meta.percent_correct,
      'estimated_band', meta.estimated_band,
      'feedback_status', case when coalesce(meta.productive_skill_count, 0) = 0 then 'not_required' when coalesce(meta.has_finalized_review, false) then 'feedback_ready' else 'awaiting_feedback' end,
      'feedback_preview', case when coalesce(meta.productive_skill_count, 0) = 0 then 'Result available.' when coalesce(meta.has_finalized_review, false) then 'Reviewed IELTS feedback is ready.' else 'Teacher feedback will appear after finalization.' end
    ) order by s.completed_at desc nulls last), '[]'::jsonb)
    into v_completed_practice
    from public.ielts_practice_assignment_students s
    left join public.ielts_practice_assignments a on a.id = s.assignment_id
    left join lateral (
      select
        jsonb_agg(distinct i.skill) filter (where i.skill is not null) as skills,
        count(*) filter (where i.skill in ('reading', 'listening')) as objective_skill_count,
        count(*) filter (where i.skill in ('writing', 'speaking')) as productive_skill_count,
        max(case when i.skill = 'reading' then '/ielts/reading/result/' || ra_match.id::text when i.skill = 'listening' then '/ielts/listening/result/' || la_match.id::text else null end) filter (where i.skill in ('reading', 'listening') and coalesce(ra_match.id, la_match.id) is not null) as objective_result_link,
        max(coalesce(ra_match.id::text, la_match.id::text)) filter (where i.skill in ('reading', 'listening')) as objective_attempt_id,
        max(coalesce(ra_match.raw_score, la_match.raw_score)) as score_correct,
        max(coalesce(ra_match.total_questions, la_match.total_questions)) as score_total,
        max(coalesce(ra_match.percent, la_match.percent)) as percent_correct,
        max(case when coalesce(ra_match.total_questions, la_match.total_questions, 0) > 0 and coalesce(ra_match.percent, la_match.percent, 0) >= 1 then coalesce(ra_match.est_band, la_match.est_band, ra_match.estimated_band, la_match.estimated_band) else null end) as estimated_band,
bool_or(own_review.link is not null) as has_finalized_review,
        (array_agg(own_review.link order by own_review.reviewed_at desc nulls last) filter (where own_review.link is not null))[1] as review_result_link
      from public.ielts_practice_assignment_items i
      left join lateral (
        select ra.id, ra.raw_score, ra.total_questions, ra.percent, ra.est_band, null::numeric as estimated_band
        from public.ielts_reading_attempts ra
        where i.skill = 'reading'
          and ra.user_id = v_student_id
          and ra.set_id::text = i.content_id
          and coalesce(ra.completed_at, ra.started_at) is not null
        order by coalesce(ra.completed_at, ra.started_at) desc, ra.started_at desc, ra.id desc
        limit 1
      ) ra_match on true
      left join lateral (
        select la.id, la.raw_score, la.total_questions, la.percent, la.est_band, null::numeric as estimated_band
        from public.ielts_listening_attempts la
        where i.skill = 'listening'
          and la.user_id = v_student_id
          and la.set_id::text = i.content_id
          and coalesce(la.completed_at, la.started_at) is not null
        order by coalesce(la.completed_at, la.started_at) desc, la.started_at desc, la.id desc
        limit 1
      ) la_match on true
      -- Only a review of the student's own work on THIS task counts. It used to match any reviewed work of the same
      -- skill, so one reviewed essay was offered as the feedback of every other Writing assignment.
      left join lateral (
        select '/ielts/review-result/' || r.attempt_type || '/' || r.attempt_id as link, r.reviewed_at
        from public.ielts_productive_skill_reviews r
        where r.student_id = v_student_id
          and r.attempt_type = i.skill
          and (r.review_status = 'finalized' or r.review_status is null)
          and case
            when exists (select 1 from public.ielts_practice_assignment_item_students x
                         where x.assignment_item_id = i.id and x.student_id = v_student_id and x.practice_attempt_id is not null)
              then exists (select 1 from public.ielts_practice_assignment_item_students x
                           where x.assignment_item_id = i.id and x.student_id = v_student_id and x.practice_attempt_id::text = r.attempt_id)
            when i.skill = 'writing' then exists (select 1 from public.ielts_writing_attempts w
                                                  where w.id::text = r.attempt_id and w.user_id = v_student_id and w.task_id::text = i.content_id)
            when i.skill = 'speaking' then exists (select 1 from public.ielts_speaking_attempts sp
                                                   where sp.id::text = r.attempt_id and sp.user_id = v_student_id and sp.task_id::text = i.content_id)
            else false end
        order by r.reviewed_at desc nulls last limit 1
      ) own_review on true
      where i.assignment_id = s.assignment_id
    ) meta on true
    where s.student_id = v_student_id and s.status = 'completed';
  end if;

  return jsonb_build_object('student_id', v_student_id,'target_band', null,'current_estimates', jsonb_build_object('reading', v_reading, 'listening', v_listening, 'writing', v_writing, 'speaking', v_speaking, 'overall', v_overall),'confidence_level', v_confidence,'recent_practice', v_recent_practice,'recent_exam_mode_submissions', v_recent_exam_submissions,'assigned_practice_summary', coalesce(v_assigned_summary, jsonb_build_object('total', 0, 'assigned', 0, 'in_progress', 0, 'completed', 0, 'overdue', 0)),'assigned_practice', v_assigned_practice,'completed_practice', v_completed_practice,'teacher_feedback', v_teacher_feedback,'weak_skill', v_weak_skill,'next_recommendation', v_next_recommendation);
end;
$function$;

CREATE OR REPLACE FUNCTION public.rpc_ielts_mock_cbt_home()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception using errcode = '42501', message = 'not_authenticated'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code', f.code, 'title', private.ielts_mock_cbt_title(f, pr.practice), 'version', f.version,
      'kind', private.ielts_mock_cbt_kind(f, pr.practice), 'sections', to_jsonb(private.ielts_mock_cbt_sections(f)),
      'practice', pr.practice,
      'available', private.ielts_mock_cbt_can_take(f.code) and private.ielts_mock_cbt_attempts_left(f, v_actor),
      'minutes', (select round(sum(extract(epoch from private.ielts_mock_cbt_duration(f, x))) / 60)
                  from unnest(private.ielts_mock_cbt_sections(f)) x),
      'attempts', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', a.id, 'status', a.status, 'section', a.section, 'attempt_no', a.attempt_no, 'practice', a.exposed,
          'started_at', a.started_at, 'completed_at', a.completed_at,
          'time_over', a.status = 'in_progress' and a.section_started_at is not null and coalesce(a.section_deadline <= now(), false),
          'listening', (select s.raw from private.ielts_mock_cbt_scores s where s.attempt_id = a.id and s.section = 'listening' order by s.scored_at desc, s.id desc limit 1),
          'reading', (select s.raw from private.ielts_mock_cbt_scores s where s.attempt_id = a.id and s.section = 'reading' order by s.scored_at desc, s.id desc limit 1),
          'writing_reviewed', exists(select 1 from private.ielts_mock_cbt_writing_reviews w where w.attempt_id = a.id)
            or (exists(select 1 from private.ielts_mock_cbt_writing_links l where l.mock_attempt_id = a.id)
                and not exists(select 1 from private.ielts_mock_cbt_writing_links l
                               left join public.ielts_productive_skill_reviews r on r.attempt_type = 'writing' and r.attempt_id = l.writing_attempt_id::text
                               where l.mock_attempt_id = a.id and not coalesce(r.finalized, false))),
          'writing_tasks', private.ielts_mock_cbt_writing_status(a.id))
          order by a.started_at desc), '[]'::jsonb)
        from private.ielts_mock_cbt_attempts a where a.student_id = v_actor and a.mock_code = f.code))
    order by f.code)
    from private.ielts_mock_cbt_forms f
    cross join lateral (select coalesce((select a.exposed from private.ielts_mock_cbt_attempts a where a.student_id = v_actor and a.mock_code = f.code
                                         order by a.started_at desc limit 1), private.ielts_mock_cbt_seen_rewrite(f, v_actor)) practice) pr
    where private.ielts_mock_cbt_can_take(f.code)
       or exists(select 1 from private.ielts_mock_cbt_attempts a where a.student_id = v_actor and a.mock_code = f.code)), '[]'::jsonb);
end $function$;

-- Access is unchanged: the journey function is internal, the mock list is for signed-in learners.
revoke all on function public.rpc_ielts_student_journey_entitlement_internal(uuid) from public, anon, authenticated;
revoke all on function public.rpc_ielts_mock_cbt_home() from public, anon;
grant execute on function public.rpc_ielts_mock_cbt_home() to authenticated;
