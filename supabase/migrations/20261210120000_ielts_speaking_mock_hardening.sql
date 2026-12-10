-- Recorded-examiner Speaking mock: four fixes found by a worst-behaviour test of the student side.
-- Owner request (2026-12-10, Asia/Bishkek): "give it a test like a student and expect the worst behavior every time",
-- then "Fix". Diagnostic Bible 2.8.3 section 10.12.
--   1. A part whose every answer was lost (no audio survived) could never be joined, so the sitting was never
--      submitted and never reached the teacher. Such a part now stays recorded as lost and the sitting is submitted
--      with the parts that have audio. Nothing is invented: no placeholder recording is made.
--   2. The teacher now sees how long the student actually had the Part 2 cue card before speaking.
--   3. Every examiner line could be downloaded when the test started, so later questions could be heard early.
--      A line is now released only when every earlier question has been started.
-- (The fourth fix, an honest last screen, is in the page.) No score, band, evidence rule or access rule changes.

-- True when the part has answer lines and every one of them is recorded as lost.
create or replace function private.ielts_speaking_mock_part_lost(p_session uuid, p_part integer)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists(select 1 from private.ielts_speaking_mock_sittings m
                join private.ielts_speaking_mock_script_lines l on l.script_id=m.script_id
                where m.session_id=p_session and l.part=p_part and l.kind in ('question','long_turn'))
     and not exists(select 1 from private.ielts_speaking_mock_sittings m
                join private.ielts_speaking_mock_script_lines l on l.script_id=m.script_id
                where m.session_id=p_session and l.part=p_part and l.kind in ('question','long_turn')
                  and not exists(select 1 from private.ielts_speaking_mock_answers x
                                 where x.session_id=p_session and x.line_key=l.key and x.missing));
$function$;
revoke all on function private.ielts_speaking_mock_part_lost(uuid,integer) from public,anon,authenticated,service_role;

-- 1a. Joining a part no longer needs the part before it when that part was wholly lost.
do $mig$
declare v_def text; v_old text; v_new text;
begin
  select pg_get_functiondef(p.oid) into strict v_def from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='rpc_ielts_speaking_mock_attach_part';
  v_old := '(p_part>1 and not exists(select 1 from private.ielts_speaking_mock_parts where session_id=s.id and part=p_part-1))';
  v_new := '(p_part>1 and not exists(select 1 from private.ielts_speaking_mock_parts where session_id=s.id and part=p_part-1) and not private.ielts_speaking_mock_part_lost(s.id,p_part-1))';
  if position(v_new in v_def) > 0 then return; end if;
  if position(v_old in v_def) = 0 then raise exception 'rpc_ielts_speaking_mock_attach_part: expected previous-part check not found'; end if;
  execute replace(v_def, v_old, v_new);
end
$mig$;

-- 1b. Submit when every part is either joined or wholly lost.
create or replace function public.rpc_ielts_speaking_mock_submit(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare s private.ielts_speaking_sessions; begin
 select * into s from private.ielts_speaking_sessions where id=p_session_id for update;
 if not found or s.delivery_mode<>'recorded_examiner' then raise exception 'speaking_mock_session_required'; end if;
 if s.status='submitted' then return jsonb_build_object('submitted',true); end if;
 if not exists(select 1 from private.ielts_speaking_mock_sittings where session_id=s.id and student_finished_at is not null) then raise exception 'speaking_mock_not_finished'; end if;
 if exists(select 1 from generate_series(1,3) g(part)
    where not exists(select 1 from private.ielts_speaking_mock_parts p where p.session_id=s.id and p.part=g.part)
      and not private.ielts_speaking_mock_part_lost(s.id,g.part)) then raise exception 'speaking_three_parts_required'; end if;
 update private.ielts_speaking_sessions set status='submitted',submitted_at=now() where id=s.id;
 return jsonb_build_object('submitted',true);
end; $function$;
revoke all on function public.rpc_ielts_speaking_mock_submit(uuid) from public,anon,authenticated,service_role;
grant execute on function public.rpc_ielts_speaking_mock_submit(uuid) to service_role;

-- 1c and 2. The answer map lists a wholly lost part (no recording, its questions named) and, for reviewers,
-- the real Part 2 preparation time: from the cue card appearing to the talk starting.
create or replace function public.rpc_ielts_speaking_mock_segments(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare s private.ielts_speaking_sessions; reviewer boolean; m private.ielts_speaking_mock_sittings; begin
 select * into s from private.ielts_speaking_sessions where id=p_session_id;
 if not found or not private.can_access_ielts_speaking(s.id) then raise exception using errcode='42501',message='not_authorized'; end if;
 if s.delivery_mode<>'recorded_examiner' then return jsonb_build_object('mock',false); end if;
 reviewer:=private.can_review_ielts_speaking_student(s.student_id);
 select * into m from private.ielts_speaking_mock_sittings where session_id=s.id;
 return jsonb_build_object('mock',true,
  'parts',(select coalesce(jsonb_agg(q.row order by q.part),'[]'::jsonb) from (
     select p.part, jsonb_build_object('part',p.part,'clip_id',p.clip_id,
       'answers',(select coalesce(jsonb_agg(jsonb_build_object('line_key',seg->>'line_key','start',(seg->>'start')::numeric,'end',(seg->>'end')::numeric,
           'question',case when reviewer then l.body end,'interrupted',coalesce(x.interrupted,false)) order by (seg->>'start')::numeric),'[]'::jsonb)
         from jsonb_array_elements(p.segments) seg
         left join private.ielts_speaking_mock_script_lines l on l.script_id=m.script_id and l.key=seg->>'line_key'
         left join private.ielts_speaking_mock_answers x on x.session_id=s.id and x.line_key=seg->>'line_key'),
       'lost',(select coalesce(jsonb_agg(case when reviewer then l.body else l.key end order by l.position),'[]'::jsonb)
         from private.ielts_speaking_mock_answers x join private.ielts_speaking_mock_script_lines l on l.script_id=m.script_id and l.key=x.line_key
         where x.session_id=s.id and x.part=p.part and x.missing)) row
     from private.ielts_speaking_mock_parts p where p.session_id=s.id
     union all
     select g.part, jsonb_build_object('part',g.part,'clip_id',null,'answers','[]'::jsonb,
       'lost',(select coalesce(jsonb_agg(case when reviewer then l.body else l.key end order by l.position),'[]'::jsonb)
         from private.ielts_speaking_mock_answers x join private.ielts_speaking_mock_script_lines l on l.script_id=m.script_id and l.key=x.line_key
         where x.session_id=s.id and x.part=g.part and x.missing)) row
     from generate_series(1,3) g(part)
     where not exists(select 1 from private.ielts_speaking_mock_parts p where p.session_id=s.id and p.part=g.part)
       and private.ielts_speaking_mock_part_lost(s.id,g.part)) q),
  'checks',case when reviewer then (select checks from private.ielts_speaking_mock_sittings where session_id=s.id) end,
  'replays',case when reviewer then (select count(*) from private.ielts_speaking_mock_replays r where r.session_id=s.id) end,
  'preparation_seconds',case when reviewer then (select greatest(0,round(extract(epoch from (x.started_at-s.preparation_started_at))))::int
     from private.ielts_speaking_mock_answers x join private.ielts_speaking_mock_script_lines l on l.script_id=m.script_id and l.key=x.line_key
     where x.session_id=s.id and l.kind='long_turn' and s.preparation_started_at is not null limit 1) end);
end; $function$;
revoke all on function public.rpc_ielts_speaking_mock_segments(uuid) from public,anon,service_role;
grant execute on function public.rpc_ielts_speaking_mock_segments(uuid) to authenticated;

-- 3. An examiner line is released to the student only when every earlier question has been started.
create or replace function private.ielts_speaking_examiner_audio_access(p_path text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
 select auth.uid() is not null and (public.is_superadmin(auth.uid()) or exists(
   select 1 from private.ielts_speaking_mock_audio a
   join private.ielts_speaking_mock_script_lines l on l.audio_key=a.audio_key
   join private.ielts_speaking_mock_sittings m on m.script_id=l.script_id
   join private.ielts_speaking_sessions s on s.id=m.session_id
   where a.path=p_path and a.approved_at is not null and s.student_id=auth.uid() and s.status='in_progress'
     and private.ielts_speaking_student_eligible(auth.uid())
     and not exists(select 1 from private.ielts_speaking_mock_script_lines e
        where e.script_id=l.script_id and e.position<l.position and e.kind in ('question','long_turn')
          and not exists(select 1 from private.ielts_speaking_mock_answers y where y.session_id=s.id and y.line_key=e.key))));
$function$;
