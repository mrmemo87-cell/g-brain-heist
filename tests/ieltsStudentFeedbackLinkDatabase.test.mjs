// A finished assignment's "View feedback" opens the review of that assignment's own work (Diagnostic Bible 2.11.0 record).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {PGlite} from '@electric-sql/pglite';
const sql=readFileSync('supabase/migrations/20261229100000_ielts_student_feedback_link_and_mock_time_over.sql','utf8');
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`,amy=id(1);
const db=new PGlite();
await db.exec(`create schema auth;create schema private;
create function auth.uid() returns uuid language sql as $$select '${amy}'::uuid$$;
create table users(id uuid,school_id uuid,is_admin boolean,role text);insert into users values('${amy}',null,false,'student');
create table school_members(school_id uuid,user_id uuid,status text,role_in_school text);create table classes(id uuid,school_id uuid,is_active boolean);
create table class_teacher_assignments(class_id uuid,teacher_user_id uuid,active boolean);create table class_students(class_id uuid,student_id uuid);
create function ielts_latest_skill_readiness(uuid) returns table(skill text,estimated_band numeric,source_type text,source_id text,last_activity_at timestamptz,confidence text) language sql as $$select null::text,null::numeric,null::text,null::text,null::timestamptz,null::text where false$$;
create table ielts_practice_assignments(id uuid,title text,due_at timestamptz);
create table ielts_practice_assignment_students(id uuid default gen_random_uuid(),assignment_id uuid,student_id uuid,status text,created_at timestamptz default now(),completed_at timestamptz);
create table ielts_practice_assignment_items(id uuid,assignment_id uuid,skill text,content_id text);
create table ielts_practice_assignment_item_students(assignment_item_id uuid,student_id uuid,practice_attempt_id uuid);
create table ielts_reading_attempts(id uuid,user_id uuid,set_id bigint,raw_score int,total_questions int,percent numeric,est_band numeric,started_at timestamptz,completed_at timestamptz);
create table ielts_listening_attempts(like ielts_reading_attempts);
create table ielts_writing_attempts(id uuid,user_id uuid,task_id bigint);create table ielts_speaking_attempts(id uuid,user_id uuid,task_id bigint);
create table ielts_productive_skill_reviews(id uuid default gen_random_uuid(),attempt_type text,attempt_id text,student_id uuid,review_status text,reviewed_at timestamptz);`);
await db.exec(sql.slice(0,sql.indexOf('CREATE OR REPLACE FUNCTION public.rpc_ielts_mock_cbt_home')));
// Three finished Writing assignments: 1 reviewed, 2 sent and waiting, 3 reviewed but saved before attempts were linked.
for(const n of [1,2,3]){
 await db.query('insert into ielts_practice_assignments values($1,$2,null)',[id(10+n),'Essay '+n]);
 await db.query("insert into ielts_practice_assignment_students(assignment_id,student_id,status,completed_at) values($1,$2,'completed',now()-make_interval(days=>$3::int))",[id(10+n),amy,n]);
 await db.query("insert into ielts_practice_assignment_items values($1,$2,'writing',$3)",[id(20+n),id(10+n),String(100+n)]);
 await db.query('insert into ielts_writing_attempts values($1,$2,$3)',[id(30+n),amy,100+n]);
 if(n<3)await db.query('insert into ielts_practice_assignment_item_students values($1,$2,$3)',[id(20+n),amy,id(30+n)]);
}
await db.query("insert into ielts_productive_skill_reviews(attempt_type,attempt_id,student_id,review_status,reviewed_at) values('writing',$1,$4,'finalized',now()),('writing',$2,$4,'pending',null),('writing',$3,$4,'finalized',now())",[id(31),id(32),id(33),amy]);
test('each finished assignment links only to the review of its own work, and waiting work is never called ready',async()=>{
 const rows=(await db.query('select rpc_ielts_student_journey_entitlement_internal(null) j')).rows[0].j.completed_practice,by=t=>rows.find(r=>r.title===t);
 assert.equal(rows.length,3);
 assert.equal(by('Essay 1').review_result_link,'/ielts/review-result/writing/'+id(31));assert.equal(by('Essay 1').feedback_status,'feedback_ready');
 assert.equal(by('Essay 2').review_result_link,null);assert.equal(by('Essay 2').feedback_status,'awaiting_feedback');assert.equal(by('Essay 2').has_finalized_review,false);
 assert.equal(by('Essay 3').review_result_link,'/ielts/review-result/writing/'+id(33));
 assert.deepEqual(rows.map(r=>r.productive_skill_count),[1,1,1]);
});
test('the mock list says when the open section has run out of time',()=>{
 assert.match(sql,/'time_over', a\.status = 'in_progress' and a\.section_started_at is not null and coalesce\(a\.section_deadline <= now\(\), false\)/);
});
