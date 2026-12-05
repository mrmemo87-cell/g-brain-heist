-- IELTS course progress and results over time, for teachers (Students tab -> Course progress).
-- Owner request (2026-12-05, Asia/Bishkek): "How can the IELTS teacher in that school see how much the students have
-- improved or progressed and how well they're doing and progressing in units and lessons." Preview approved the same day.
-- Diagnostic Bible 2.8.2 section 15.1A. Read-only, like the class report (section 15.1): it writes, scores and adds
-- nothing. Same access and scope as rpc_ielts_class_report: the school's programme lead and administrators, only
-- students they may review, never report test accounts, at most 400 students.
-- What it returns, all from data the platform already governs:
--   units     published course units (main path, then the vocabulary track)
--   per student
--     units    each unit's lesson-viewed and completed dates
--     tasks    the newest attempt at each course unit task: Listening/Reading marks (correct of total), vocabulary
--              marks, and for Writing/Speaking only the band the teacher FINALIZED in this school's review, or the
--              review state; never an AI estimate or an attempt's estimated band
--     results  dated results for the skill timelines: Listening/Reading marks from every completed attempt, Writing/Speaking bands the teacher finalized or confirmed in this school
--              (practice reviews, interviews, Speaking practice mocks). A second or later go at the same task is marked
--              repeat: practice, not fresh evidence (section 8A.3). Marks are never turned into bands.
--     mocks    computer mocks open to the whole course: not started, started or done, with Listening/Reading marks
-- No improvement label is computed here: section 8A.5 says a higher total alone is not improvement.

create or replace function public.rpc_ielts_course_progress(p_school_id uuid, p_scope text default 'all', p_value text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare students jsonb; classes jsonb; batches jsonb; units jsonb; scope_name text; v_batch uuid;
begin
 if auth.uid() is null or p_school_id is null or not public.can_manage_ielts_practice_school(p_school_id)
    or coalesce((select is_banned from public.users where id=auth.uid()),true) then
   raise exception using errcode='42501',message='not_authorized'; end if;
 if coalesce(p_scope,'') not in ('all','class','batch') or length(coalesce(p_value,''))>120
    or (p_scope in ('class','batch') and coalesce(p_value,'')='') then raise exception 'invalid_scope'; end if;
 if p_scope='batch' then
   begin v_batch:=p_value::uuid; exception when others then raise exception 'invalid_scope'; end;
   select b.name into scope_name from private.ielts_course_batches b
    where b.id=v_batch and b.school_id=p_school_id and b.deleted_at is null;
   if scope_name is null then raise exception 'invalid_scope'; end if;
 elsif p_scope='class' then scope_name:=p_value; else scope_name:=null; end if;

 select coalesce(jsonb_agg(c order by c),'[]') into classes from (
  select distinct nullif(trim(u.batch),'') c from public.users u
  where u.role='student' and u.school_id=p_school_id and coalesce(u.is_banned,false)=false
    and nullif(trim(u.batch),'') is not null and private.can_review_ielts_speaking_student(u.id)) q;
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'name',b.name) order by b.name,b.id),'[]') into batches
  from private.ielts_course_batches b where b.school_id=p_school_id and b.deleted_at is null and b.archived_at is null;
 select coalesce(jsonb_agg(jsonb_build_object('id',cu.id,'track',cu.track,'position',cu.position,'title',cu.title)
    order by case when cu.track='main' then 0 else 1 end,cu.track,cu.position,cu.id),'[]') into units
  from public.ielts_course_units cu where cu.is_published;

 with scope as (
  select u.id,coalesce(nullif(u.full_name,''),u.username) name,nullif(trim(u.batch),'') class_name
  from public.users u
  where u.role='student' and u.school_id=p_school_id and coalesce(u.is_banned,false)=false
    and private.can_review_ielts_speaking_student(u.id)
    and not private.is_report_test_account(u.id)
    and (p_scope='all' or (p_scope='class' and nullif(trim(u.batch),'')=p_value)
      or (p_scope='batch' and exists(select 1 from private.ielts_course_batch_members m where m.batch_id=v_batch and m.student_id=u.id and m.left_at is null)))
  order by 2,1 limit 400),
 unit_rows as (
  select cp.user_id student_id,jsonb_build_object('unit_id',cp.unit_id,'viewed_at',cp.lesson_viewed_at,'done_at',cp.completed_at) row
  from public.ielts_course_progress cp join scope on scope.id=cp.user_id
  join public.ielts_course_units cu on cu.id=cp.unit_id and cu.is_published),
 task_rows as (
  select sc.id student_id,jsonb_build_object('unit_id',t.unit_id,'position',t.position,'skill',t.skill,
    'title',case when t.skill='vocabulary' then coalesce(private.ielts_course_vocab_label(t.task_code)->>'title','Vocabulary set')
      else private.ielts_course_task_label(t.skill,t.task_id)->>'title' end) || r.result row
  from scope sc cross join public.ielts_course_unit_tasks t
  join public.ielts_course_units cu on cu.id=t.unit_id and cu.is_published
  cross join lateral (select case t.skill
    when 'listening' then (select jsonb_build_object('done_at',a.completed_at,'raw',a.raw_score,'total',a.total_questions)
       from public.ielts_listening_attempts a where a.user_id=sc.id and a.set_id=t.task_id and a.completed_at is not null
       order by a.completed_at desc limit 1)
    when 'reading' then (select jsonb_build_object('done_at',a.completed_at,'raw',a.raw_score,'total',a.total_questions)
       from public.ielts_reading_attempts a where a.user_id=sc.id and a.set_id=t.task_id and a.completed_at is not null
       order by a.completed_at desc limit 1)
    when 'writing' then (select jsonb_build_object('done_at',a.submitted_at,
         'review',case when pr.finalized then 'reviewed' else 'waiting' end)
         || case when pr.finalized and pr.overall_band is not null then jsonb_build_object('band',pr.overall_band) else '{}'::jsonb end
       from public.ielts_writing_attempts a
       left join public.ielts_productive_skill_reviews pr on pr.attempt_type='writing' and pr.attempt_id=a.id::text and pr.school_id=p_school_id
       where a.user_id=sc.id and a.task_id=t.task_id and a.submitted_at is not null order by a.submitted_at desc limit 1)
    when 'speaking' then (select jsonb_build_object('done_at',a.submitted_at,
         'review',case when pr.finalized then 'reviewed' else 'waiting' end)
         || case when pr.finalized and pr.overall_band is not null then jsonb_build_object('band',pr.overall_band) else '{}'::jsonb end
       from public.ielts_speaking_attempts a
       left join public.ielts_productive_skill_reviews pr on pr.attempt_type='speaking' and pr.attempt_id=a.id::text and pr.school_id=p_school_id
       where a.user_id=sc.id and a.task_id=t.task_id and a.submitted_at is not null order by a.submitted_at desc limit 1)
    when 'vocabulary' then (select jsonb_build_object('done_at',a.submitted_at,'raw',a.score,'total',a.total)
       from private.ielts_course_vocab_attempts a where a.user_id=sc.id and a.task_code=t.task_code
       order by a.submitted_at desc limit 1)
    end result) r
  where r.result is not null),
 result_rows as (
  select a.user_id student_id,jsonb_build_object('skill','listening','date',a.completed_at,'raw',a.raw_score,'total',a.total_questions,
    'title',coalesce(nullif(s.title,''),'Listening task'),
    'repeat',exists(select 1 from public.ielts_listening_attempts p where p.user_id=a.user_id and p.set_id=a.set_id and p.completed_at<a.completed_at)) row
  from public.ielts_listening_attempts a join scope on scope.id=a.user_id
  left join public.ielts_listening_sets s on s.id=a.set_id
  where a.completed_at is not null and a.raw_score is not null and coalesce(a.total_questions,0)>0
  union all
  select a.user_id,jsonb_build_object('skill','reading','date',a.completed_at,'raw',a.raw_score,'total',a.total_questions,
    'title',coalesce(nullif(s.title,''),'Reading task'),
    'repeat',exists(select 1 from public.ielts_reading_attempts p where p.user_id=a.user_id and p.set_id=a.set_id and p.completed_at<a.completed_at))
  from public.ielts_reading_attempts a join scope on scope.id=a.user_id
  left join public.ielts_reading_sets s on s.id=a.set_id
  where a.completed_at is not null and a.raw_score is not null and coalesce(a.total_questions,0)>0
  union all
  select a.user_id,jsonb_build_object('skill','writing','date',a.submitted_at,'band',pr.overall_band,'kind','teacher_writing',
    'title',coalesce(nullif(wt.title,''),'Writing task'),
    'repeat',exists(select 1 from public.ielts_writing_attempts p where p.user_id=a.user_id and p.task_id=a.task_id and p.submitted_at<a.submitted_at))
  from public.ielts_productive_skill_reviews pr
  join public.ielts_writing_attempts a on a.id::text=pr.attempt_id and a.user_id=pr.student_id
  join scope on scope.id=a.user_id
  left join public.ielts_writing_tasks wt on wt.id=a.task_id
  where pr.attempt_type='writing' and pr.school_id=p_school_id and pr.finalized and pr.overall_band is not null
    and a.submitted_at is not null
  union all
  select a.user_id,jsonb_build_object('skill','speaking','date',a.submitted_at,'band',pr.overall_band,'kind','teacher_speaking',
    'title','Speaking Part '||coalesce(st.part::text,''),
    'repeat',exists(select 1 from public.ielts_speaking_attempts p where p.user_id=a.user_id and p.task_id=a.task_id and p.submitted_at<a.submitted_at))
  from public.ielts_productive_skill_reviews pr
  join public.ielts_speaking_attempts a on a.id::text=pr.attempt_id and a.user_id=pr.student_id
  join scope on scope.id=a.user_id
  left join public.ielts_speaking_tasks st on st.id=a.task_id
  where pr.attempt_type='speaking' and pr.school_id=p_school_id and pr.finalized and pr.overall_band is not null
    and a.submitted_at is not null
  union all
  select s.student_id,jsonb_build_object('skill','speaking','date',coalesce(s.submitted_at,s.created_at),'band',pb.overall,
    'kind',case when s.evidence_kind='practice_mock' then 'teacher_speaking_mock' else 'teacher_speaking_interview' end,
    'title',case when s.evidence_kind='practice_mock' then 'Speaking practice mock' else 'Speaking interview' end)
  from private.ielts_speaking_sessions s join scope on scope.id=s.student_id
  cross join lateral (select b.overall from private.ielts_speaking_part_bands b where b.session_id=s.id and b.overall is not null
    order by b.created_at desc limit 1) pb
  where s.school_id=p_school_id and s.status='submitted'
    and exists(select 1 from private.ielts_speaking_reviews r where r.session_id=s.id and r.teacher_confirmed)),
 mock_rows as (
  select sc.id student_id,jsonb_build_object('code',f.code,'title',coalesce(f.payload->>'title',mf.title,f.code),
    'state',case when a.id is null then 'not_started' when a.completed_at is not null then 'done' else 'in_progress' end,
    'started_at',a.started_at,'done_at',a.completed_at,'practice',a.exposed,
    'listening',(select s.raw from private.ielts_mock_cbt_scores s where s.attempt_id=a.id and s.section='listening' order by s.scored_at desc,s.id desc limit 1),
    'reading',(select s.raw from private.ielts_mock_cbt_scores s where s.attempt_id=a.id and s.section='reading' order by s.scored_at desc,s.id desc limit 1)) row
  from scope sc cross join private.ielts_mock_cbt_forms f
  left join private.ielts_mock_forms mf on mf.code=f.code
  left join lateral (select x.* from private.ielts_mock_cbt_attempts x where x.student_id=sc.id and x.mock_code=f.code
    order by x.attempt_no desc limit 1) a on true
  where f.release_scope='full_access')
 select coalesce(jsonb_agg(jsonb_build_object('id',sc.id,'name',sc.name,'class_name',sc.class_name,
   'units',coalesce((select jsonb_agg(u.row order by (u.row->>'unit_id')::bigint) from unit_rows u where u.student_id=sc.id),'[]'),
   'tasks',coalesce((select jsonb_agg(t.row order by (t.row->>'unit_id')::bigint,(t.row->>'position')::int) from task_rows t where t.student_id=sc.id),'[]'),
   'results',coalesce((select jsonb_agg(r.row order by r.row->>'date') from result_rows r where r.student_id=sc.id),'[]'),
   'mocks',coalesce((select jsonb_agg(m.row order by m.row->>'code') from mock_rows m where m.student_id=sc.id),'[]'))
   order by sc.name,sc.id),'[]') into students from scope sc;

 return jsonb_build_object('school_id',p_school_id,'scope',jsonb_build_object('kind',p_scope,'value',p_value,'name',scope_name),
   'generated_at',now(),'classes',classes,'batches',batches,'units',units,'students',students,'version',1);
end; $function$;

revoke all on function public.rpc_ielts_course_progress(uuid, text, text) from public, anon;
grant execute on function public.rpc_ielts_course_progress(uuid, text, text) to authenticated;
