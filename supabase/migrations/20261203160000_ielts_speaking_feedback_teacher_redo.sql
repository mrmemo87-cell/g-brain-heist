-- IELTS Speaking practice: a school teacher may redo AI practice feedback with the latest AI check.
-- Diagnostic Bible 2.8.1 sections 10.5 and 10.7: "older practice feedback can be upgraded by a school teacher; a
-- failed upgrade keeps the earlier feedback". Until now a teacher could only upgrade feedback made before highlights
-- existed. p_redo lets the teacher redo any ready, not yet confirmed feedback. The client offers it only when the
-- feedback came from an older prompt version.
-- Safeguards kept: teacher-only (school access checked, never the student), blocked once the teacher has confirmed
-- the feedback, the same 60-a-day teacher limit, and the earlier fields are kept in previous_fields so a failed redo
-- restores them (rpc_ielts_practice_speaking_feedback_finish). No scoring, range or label rule changes.

drop function if exists public.rpc_ielts_practice_speaking_feedback_claim_review(uuid, text);

create or replace function public.rpc_ielts_practice_speaking_feedback_claim_review(p_attempt uuid, p_model text, p_redo boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare a public.ielts_speaking_attempts; t public.ielts_speaking_tasks; f private.ielts_practice_speaking_feedback; st public.users;
begin
 select * into a from public.ielts_speaking_attempts where id = p_attempt;
 if a.id is null or auth.uid() is null or a.user_id = auth.uid() then raise exception 'not_available'; end if;
 select * into st from public.users where id = a.user_id;
 if st.id is null or not public.can_manage_ielts_practice_school(st.school_id) then raise exception 'not_authorized'; end if;
 select * into t from public.ielts_speaking_tasks where id = a.task_id;
 if t.id is null then raise exception 'not_available'; end if;
 if coalesce(a.duration_seconds, a.duration, 0) < 15 then raise exception 'too_short'; end if;
 select * into f from private.ielts_practice_speaking_feedback where attempt_id = a.id for update;
 if coalesce(p_redo, false) and f.status = 'ready' and f.confirmed_at is not null then raise exception 'already_confirmed'; end if;
 if f.status = 'ready' and f.fields ? 'highlights' and not coalesce(p_redo, false) then
   return jsonb_build_object('id', f.id, 'ready', true, 'feedback', private.ielts_practice_speaking_feedback_json(f));
 end if;
 if f.status = 'working' and f.updated_at > now() - interval '2 minutes' then raise exception 'ai_already_working'; end if;
 if (select count(*) from private.ielts_practice_speaking_feedback where requested_by = auth.uid() and updated_at > now() - interval '1 day') >= 60
 then raise exception 'ai_rate_limit'; end if;
 if f.id is null then
  insert into private.ielts_practice_speaking_feedback(attempt_id, student_id, model, requested_by)
  values (a.id, a.user_id, left(coalesce(p_model,''),80), auth.uid()) returning * into f;
 else
  update private.ielts_practice_speaking_feedback set status = 'working', model = left(coalesce(p_model,''),80), requested_by = auth.uid(),
   previous_fields = coalesce(fields, previous_fields), fields = null, updated_at = now()
  where id = f.id returning * into f;
 end if;
 return jsonb_build_object('id', f.id, 'ready', false, 'context', jsonb_build_object(
   'part', t.part, 'prompt', t.prompt, 'follow_ups', coalesce(t.follow_ups, '{}'::jsonb),
   'audio_path', 'speaking/' || auth.uid()::text || '/feedback/' || a.id::text || '.wav'));
end $function$;

revoke all on function public.rpc_ielts_practice_speaking_feedback_claim_review(uuid, text, boolean) from public, anon;
grant execute on function public.rpc_ielts_practice_speaking_feedback_claim_review(uuid, text, boolean) to authenticated;
