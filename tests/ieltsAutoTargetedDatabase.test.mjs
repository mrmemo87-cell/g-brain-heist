// Diagnostic Bible 2.9.0 section 15H (bh-auto-targeted-v1): the acceptance cases, run against the real migration and
// the real bh-learning-policy-v1 function. Dependencies outside the migration are small stand-ins.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const school=id(1),other=id(2),teacher=id(3),amy=id(4),ben=id(5),noSeat=id(6),banned=id(7),solo=id(8),outsider=id(9),cap=id(10),gate=id(11);
const N={headings:id(101),detail:id(102),numbers:id(103),dates:id(104),gapOnly:id(105)};
const policy=readFileSync('supabase/migrations/20261019070000_ielts_learning_policy_v1.sql','utf8');
await db.exec(`create role anon;create role authenticated;create schema private;create schema auth;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table public.users(id uuid primary key,school_id uuid,role text default 'student',is_banned boolean default false,eligible boolean default true,username text);
create table public.school_members(school_id uuid,user_id uuid,status text);
create table public.academic_skill_registry_nodes(id uuid primary key,name text,code text);
create table private.ielts_learning_tasks(code text primary key,skill text,purpose text,questions jsonb,content_sha256 text default 'hash',released boolean default true,allowed boolean default true,title text default 'Single task');
create table private.ielts_learning_allocations(id uuid primary key default gen_random_uuid(),school_id uuid not null,student_id uuid not null,task_code text not null references private.ielts_learning_tasks(code),
 source_attempt_id uuid,source_speaking_session_id uuid,reason text not null check(length(trim(reason)) between 10 and 1200),teacher_id uuid not null,request_id uuid not null unique,status text not null default 'assigned',due_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),constraint ielts_learning_one_source check(num_nonnulls(source_attempt_id,source_speaking_session_id)=1));
create table private.ielts_learning_submissions(allocation_id uuid,submitted_at timestamptz,outcomes jsonb);
create table private.ielts_learning_deferred_allocations(id uuid primary key default gen_random_uuid(),student_id uuid,status text,note text,resolved_at timestamptz);
create table private.fixture_sources(student uuid,node_id uuid,skill text,kind text,source_key text,at timestamptz,opps int,correct int,independent boolean);
create function private.ielts_student_construct_sources(p uuid) returns table(node_id uuid,skill text,kind text,source_key text,at timestamptz,opps int,correct int,independent boolean) language sql stable as $$select node_id,skill,kind,source_key,at,opps,correct,independent from private.fixture_sources where student=p$$;
create function private.ielts_speaking_student_eligible(uuid) returns boolean language sql stable as $$select exists(select 1 from public.users where id=$1 and eligible and not is_banned and role='student')$$;
create function private.ielts_learning_publicly_released(text) returns boolean language sql stable as $$select exists(select 1 from private.ielts_learning_tasks where code=$1 and released)$$;
create function private.ielts_practice_material_allowed(text,text) returns boolean language sql stable as $$select exists(select 1 from private.ielts_learning_tasks where code=$2 and allowed)$$;
create function public.can_manage_ielts_practice_school(uuid) returns boolean language sql stable as $$select $1='${school}'::uuid and auth.uid()='${teacher}'::uuid$$;
create function private.can_access_ielts_learning(p_id uuid,p_write_teacher boolean default false) returns boolean language sql stable as $$select exists(select 1 from private.ielts_learning_allocations a where a.id=p_id and (public.can_manage_ielts_practice_school(a.school_id) or (not p_write_teacher and a.student_id=auth.uid())))$$;
-- an existing allocation gate that refuses one task, as the originality or practice-boundary triggers can
create function private.refuse() returns trigger language plpgsql as $$begin if new.task_code='R-REFUSED' then raise exception 'assessment_material_not_assignable_as_practice'; end if; if new.task_code='F-CHECK-VARIANT' then raise exception 'This student has already been exposed to this material or its variant family.'; end if; return new; end $$;
create trigger gate before insert on private.ielts_learning_allocations for each row execute function private.refuse();`);
await db.exec(policy.slice(policy.indexOf('create or replace function private.ielts_policy_v1_state'),policy.indexOf('end $$;')+7));
const q=n=>JSON.stringify([{id:'q1',taxonomy_node_id:n},{id:'q2',taxonomy_node_id:n}]);
await db.exec(`insert into public.users(id,school_id,role,is_banned,eligible,username) values
 ('${teacher}','${school}','teacher',false,true,'T'),('${amy}','${school}','student',false,true,'Amy'),('${ben}','${school}','student',false,true,'Ben'),
 ('${noSeat}','${school}','student',false,false,'NoSeat'),('${banned}','${school}','student',true,true,'Banned'),('${solo}',null,'student',false,true,'Solo'),
 ('${outsider}','${other}','student',false,true,'Out'),('${cap}','${school}','student',false,true,'Cap'),('${gate}','${school}','student',false,true,'Gate'),
 ('b30e9c28-96f1-4d34-83e9-9b28b4926f42','${school}','student',false,true,'Pilot');
insert into public.school_members select school_id,id,'active' from public.users where school_id is not null and id<>'${outsider}';
insert into public.academic_skill_registry_nodes values('${N.headings}','Match headings to paragraphs','x.r.h'),('${N.detail}','Locate specific detail','x.r.d'),('${N.numbers}','Numerical information','x.l.n'),('${N.dates}','Dates and times','x.l.d'),('${N.gapOnly}','Identify viewpoint and attitude','x.r.v');
insert into private.ielts_learning_tasks(code,skill,purpose,questions,released,allowed) values
 ('R-HEAD-1','reading','guided_practice','${q(N.headings)}',true,true),('R-HEAD-2','reading','guided_practice','${q(N.headings)}',true,true),
 ('R-HEAD-CHECK','reading','independent_check','${q(N.headings)}',true,true),('R-DETAIL-1','reading','guided_practice','${q(N.detail)}',true,true),
 ('L-NUM-1','listening','guided_practice','${q(N.numbers)}',true,true),('L-DATE-1','listening','guided_practice','${q(N.dates)}',true,true),
 ('R-VIEW-UNRELEASED','reading','guided_practice','${q(N.gapOnly)}',false,true),('R-VIEW-HELD','reading','guided_practice','${q(N.gapOnly)}',true,false),
 ('R-VIEW-CHECK','reading','independent_check','${q(N.gapOnly)}',true,true),('R-REFUSED','reading','guided_practice','${q(N.detail)}',true,true),
 ('W-ANY','writing','guided_practice','${q(N.detail)}',true,true);`);
// Teacher allocations written before the migration: one never started, one half done, one finished; and a waiting queue row.
await db.exec(`insert into private.ielts_learning_allocations(school_id,student_id,task_code,source_attempt_id,reason,teacher_id,request_id,status) values
 ('${school}','${ben}','R-HEAD-1','${id(900)}','Teacher gave this task after the check.','${teacher}','${id(901)}','assigned'),
 ('${school}','${ben}','R-DETAIL-1','${id(900)}','Teacher gave this task after the check.','${teacher}','${id(902)}','in_progress'),
 ('${school}','${ben}','L-NUM-1','${id(900)}','Teacher gave this task after the check.','${teacher}','${id(903)}','submitted'),
 ('${school}','${cap}','R-DETAIL-1','${id(900)}','Teacher gave this task after the check.','${teacher}','${id(904)}','in_progress');
insert into private.ielts_learning_deferred_allocations(student_id,status) values('${ben}','waiting'),('${ben}','released');`);
await db.exec(readFileSync('supabase/migrations/20261216090000_ielts_auto_targeted_practice.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261216100000_ielts_auto_targeted_lesson_order.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261216110000_ielts_auto_fresh_checks.sql','utf8'));
// Stand-ins for the course and practice-bank set tables the stage 4 (sets) migration reads.
await db.exec(`create table public.ielts_reading_attempts(id uuid primary key default gen_random_uuid(),user_id uuid,set_id bigint,started_at timestamptz,completed_at timestamptz,answers jsonb);
create table public.ielts_listening_attempts(like public.ielts_reading_attempts including all);
create table public.ielts_reading_questions(id bigint primary key,set_id bigint,question_order int,correct_answer jsonb);
create table public.ielts_listening_questions(like public.ielts_reading_questions including all);
create table private.ielts_material_construct_maps(material_type text,material_id text,item_key text,node_id uuid,status text,role text);
create function private.ielts_answer_matches(text,jsonb) returns boolean language sql immutable as $$select lower(btrim(coalesce($1,'')))=lower($2 #>> '{}')$$;`);
await db.exec(readFileSync('supabase/migrations/20261216120000_ielts_auto_targeted_set_sources.sql','utf8'));
const src=(student,node,skill,opps,correct,{kind='screener',at='2026-12-01',independent=true,key}={})=>db.query('insert into private.fixture_sources values($1,$2,$3,$4,$5,$6,$7,$8,$9)',[student,node,skill,kind,key??`${kind}:${node}:${at}`,at,opps,correct,independent]);
const run=async s=>(await db.query('select private.ielts_auto_targeted_run($1) j',[s])).rows[0].j;
const allocs=async s=>(await db.query("select task_code,origin,status,reason,teacher_id,auto_node_id,auto_basis from private.ielts_learning_allocations where student_id=$1 order by created_at,task_code",[s])).rows;
const as=async(user,sql,params=[])=>{await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user??'']);try{return await db.query(sql,params);}finally{await db.query("select set_config('request.jwt.claim.sub','',false)");}};
const events=async(s,kind)=>(await db.query('select * from private.ielts_auto_targeted_events where student_id=$1 and kind=$2 order by created_at',[s,kind])).rows;

test('teacher tasks: never-started ones are withdrawn and hidden from the student, work in hand is kept, and no new one can be made',async()=>{
 const rows=(await db.query("select task_code,status,origin,withdrawn_at is not null w,withdrawn_note,id from private.ielts_learning_allocations where student_id=$1 order by task_code",[ben])).rows;
 assert.deepEqual(rows.map(r=>[r.task_code,r.status,r.origin,r.w]),[['L-NUM-1','submitted','teacher',false],['R-DETAIL-1','in_progress','teacher',false],['R-HEAD-1','closed','teacher',true]]);
 assert.match(rows[2].withdrawn_note,/never started/);
 const can=async(user,id,w=false)=>(await as(user,'select private.can_access_ielts_learning($1,$2) ok',[id,w])).rows[0].ok;
 assert.equal(await can(ben,rows[2].id),false,'the student no longer sees the withdrawn task');assert.equal(await can(teacher,rows[2].id,true),true,'the school keeps the record');
 assert.equal(await can(ben,rows[0].id),true);assert.equal(await can(ben,rows[1].id),true);assert.equal(await can(amy,rows[0].id),false);
 assert.deepEqual((await db.query("select status,note from private.ielts_learning_deferred_allocations order by status")).rows,[{status:'cancelled',note:'automatic_only'},{status:'released',note:null}]);
 await assert.rejects(db.query("insert into private.ielts_learning_allocations(school_id,student_id,task_code,source_attempt_id,reason,teacher_id,request_id) values($1,$2,'R-HEAD-2',$3,'A teacher tries to assign a task.',$4,gen_random_uuid())",[school,ben,id(905),teacher]),/targeted_practice_is_automatic/);
 await assert.rejects(db.query("insert into private.ielts_learning_allocations(school_id,student_id,task_code,reason,request_id,origin) values($1,$2,'R-HEAD-2','Automatic with no construct recorded.',gen_random_uuid(),'automatic')",[school,ben]),/ielts_learning_one_source/);
});
test('one missed question allocates nothing; a tested skill is not a weak skill',async()=>{
 await src(amy,N.detail,'reading',1,0);await src(amy,N.numbers,'listening',4,4);
 const r=await run(amy);assert.equal(r.allocated,0);assert.deepEqual(await allocs(amy),[]);
});
test('a single low source of two or more questions allocates one guided-practice task with a plain reason and a full record',async()=>{
 await src(amy,N.headings,'reading',4,1,{at:'2026-12-05'});
 const r=await run(amy);assert.equal(r.allocated,1);const [a]=await allocs(amy);
 assert.deepEqual([a.task_code,a.origin,a.status,a.teacher_id,a.auto_node_id],['R-HEAD-1','automatic','assigned',null,N.headings]);
 assert.equal(a.reason,'Chosen from your Reading starting check: match headings to paragraphs.');
 assert.doesNotMatch(a.reason,/\d|%|band|level|weak|x\.r\.h|policy/i);
 assert.equal(a.auto_basis.policy,'bh-auto-targeted-v1');assert.equal(a.auto_basis.learning_policy,'bh-learning-policy-v1');assert.equal(a.auto_basis.state.state,'possible_difficulty');
 assert.equal(a.auto_basis.task_content_sha256,'hash');assert.equal(a.auto_basis.sources.length,1);
 const [e]=await events(amy,'allocated');assert.equal(e.task_code,'R-HEAD-1');assert.equal(e.policy,'bh-auto-targeted-v1');
});
test('a second run changes nothing: one open automatic task per skill, and never the same task twice',async()=>{
 const r=await run(amy);assert.equal(r.allocated,0);assert.equal((await allocs(amy)).length,1);
});
test('each skill gets at most one open automatic task; the other skill is served from its own evidence',async()=>{
 await src(amy,N.detail,'reading',3,0,{at:'2026-12-06',key:'second'});await src(amy,N.dates,'listening',2,0,{at:'2026-12-06',kind:'mock'});
 const r=await run(amy);assert.equal(r.allocated,1);const rows=await allocs(amy);
 assert.deepEqual(rows.map(x=>x.task_code).sort(),['L-DATE-1','R-HEAD-1']);
 assert.equal(rows.find(x=>x.task_code==='L-DATE-1').reason,'Chosen from your Listening mock test: dates and times.');
});
test('after a task is finished the next one is chosen by policy order; an exposed task is never allocated again and a check never',async()=>{
 await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 and task_code='R-HEAD-1'",[amy]);
 assert.equal((await run(amy)).allocated,1);let codes=(await allocs(amy)).map(x=>x.task_code);
 assert.ok(codes.includes('R-DETAIL-1'),'detail is now a repeated difficulty (two sources), so it comes before a possible difficulty');
 await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 and task_code='R-DETAIL-1'",[amy]);
 assert.equal((await run(amy)).allocated,1);codes=(await allocs(amy)).map(x=>x.task_code);
 assert.ok(codes.includes('R-HEAD-2'),'the only detail task left is refused by a gate, so the next construct is served');
 assert.ok(!codes.includes('R-REFUSED'));assert.equal((await events(amy,'not_allocated')).length,1);
 await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 and task_code='R-HEAD-2'",[amy]);
 assert.equal((await run(amy)).allocated,0);codes=(await allocs(amy)).map(x=>x.task_code);
 assert.ok(!codes.includes('R-HEAD-CHECK'),'an independent check is never allocated automatically');assert.equal(codes.filter(c=>c==='R-HEAD-1').length,1);
 assert.equal((await events(amy,'gap')).filter(e=>e.node_id===N.headings).length,1,'the exhausted construct is recorded as a practice bank gap');
 assert.equal((await events(amy,'not_allocated')).length,1,'a refusal is recorded once, not on every run');
});
test('a construct with only unreleased, held or check material records one gap and allocates nothing unrelated',async()=>{
 await src(ben,N.gapOnly,'reading',2,0);
 await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1",[ben]);
 const r=await run(ben);assert.deepEqual([r.allocated,r.gaps],[0,1]);await run(ben);
 assert.equal((await events(ben,'gap')).length,1,'recorded once, not on every run');assert.equal((await allocs(ben)).filter(a=>a.origin==='automatic').length,0);
});
test('teacher work still in hand does not block a chosen task, but its own skill focus is not doubled',async()=>{
 await src(cap,N.detail,'reading',2,0,{at:'2026-12-07'});await src(cap,N.headings,'reading',2,0,{at:'2026-12-01'});
 const r=await run(cap);assert.equal(r.allocated,1);
 assert.deepEqual((await allocs(cap)).map(a=>[a.task_code,a.origin]),[['R-DETAIL-1','teacher'],['R-HEAD-1','automatic']],'detail is already being practised, so headings is chosen');
});
test('a refused task is recorded and nothing is substituted for it in that run',async()=>{
 await db.query("update private.ielts_learning_tasks set allowed=false where code='R-DETAIL-1'");
 await src(gate,N.detail,'reading',2,0);const r=await run(gate);
 assert.equal(r.allocated,0);assert.deepEqual(await allocs(gate),[]);const [e]=await events(gate,'not_allocated');
 assert.equal(e.task_code,'R-REFUSED');assert.match(e.detail.error,/not_assignable/);
 await db.query("update private.ielts_learning_tasks set allowed=true where code='R-DETAIL-1'");
});
test('learners without a seat, banned, without a school or outside the school membership receive nothing',async()=>{
 for(const s of [noSeat,banned,solo,outsider]){await src(s,N.headings,'reading',2,0);const r=await run(s);assert.deepEqual([r.allocated,r.reason],[0,'not_eligible'],s);assert.deepEqual(await allocs(s),[]);}
});
test('assisted or repeated work never starts an allocation, and Writing is not served in this stage',async()=>{
 const s=id(12);await db.query("insert into public.users(id,school_id,username) values($1,$2,'Rep')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await src(s,N.headings,'reading',6,0,{independent:false});await src(s,N.detail,'writing',2,0);
 assert.equal((await run(s)).allocated,0);assert.deepEqual(await allocs(s),[]);
});
test('the learner page run is for pilot accounts until released to all, is rate limited, and lists the learner’s automatic tasks',async()=>{
 const pilot='b30e9c28-96f1-4d34-83e9-9b28b4926f42',fresh=id(13);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'Fresh')",[fresh,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,fresh]);
 await src(pilot,N.headings,'reading',2,0);await src(fresh,N.headings,'reading',2,0);
 await assert.rejects(as(null,'select public.rpc_ielts_auto_targeted_refresh() j'),/not_authorized/);
 const no=(await as(fresh,'select public.rpc_ielts_auto_targeted_refresh() j')).rows[0].j;assert.deepEqual([no.allocated,no.reason,no.automatic],[0,'not_released',[]]);
 const yes=(await as(pilot,'select public.rpc_ielts_auto_targeted_refresh() j')).rows[0].j;assert.equal(yes.allocated,1);assert.equal(yes.automatic.length,1);
 const again=(await as(pilot,'select public.rpc_ielts_auto_targeted_refresh() j')).rows[0].j;assert.deepEqual([again.allocated,again.reason,again.automatic.length],[0,'recently_checked',1]);
 await db.exec("update private.ielts_auto_targeted_settings set released_to_all=true");
 assert.equal((await as(fresh,'select public.rpc_ielts_auto_targeted_refresh() j')).rows[0].j.allocated,1);
});
test('a teacher sees the tasks Brains Heist chose and can remove an unstarted one; that construct then rests for 30 days',async()=>{
 const list=(await as(teacher,'select public.rpc_ielts_auto_targeted_list($1) j',[school])).rows[0].j;
 assert.ok(list.length>=3);assert.ok(list.every(x=>x.construct&&x.source_kind));
 await assert.rejects(as(amy,'select public.rpc_ielts_auto_targeted_list($1) j',[school]),/not_authorized/);
 await assert.rejects(as(teacher,'select public.rpc_ielts_auto_targeted_list($1) j',[other]),/not_authorized/);
 const fresh=id(13),[row]=(await db.query("select id,auto_node_id from private.ielts_learning_allocations where student_id=$1 and origin='automatic'",[fresh])).rows;
 await assert.rejects(as(fresh,'select public.rpc_ielts_auto_targeted_remove($1)',[row.id]),/not_authorized/);
 assert.deepEqual((await as(teacher,'select public.rpc_ielts_auto_targeted_remove($1) j',[row.id])).rows[0].j,{removed:true});
 assert.deepEqual((await as(teacher,'select public.rpc_ielts_auto_targeted_remove($1) j',[row.id])).rows[0].j,{removed:true},'removing twice is harmless');
 assert.equal((await allocs(fresh))[0].status,'closed');assert.equal((await events(fresh,'removed')).length,1);
 assert.equal((await run(fresh)).allocated,0,'headings rests after the removal, even though another headings task exists');
 const started=(await db.query("select id from private.ielts_learning_allocations where student_id=$1 and origin='automatic' and status='submitted' limit 1",[amy])).rows[0];
 await assert.rejects(as(teacher,'select public.rpc_ielts_auto_targeted_remove($1)',[started.id]),/already_started/);
 const teacherTask=(await db.query("select id from private.ielts_learning_allocations where student_id=$1 and origin='teacher' limit 1",[ben])).rows[0];
 await assert.rejects(as(teacher,'select public.rpc_ielts_auto_targeted_remove($1)',[teacherTask.id]),/not_automatic/);
});
test('the record is append-only and closed to ordinary roles',async()=>{
 await assert.rejects(db.exec("update private.ielts_auto_targeted_events set kind='gap'"),/append-only/);
 await assert.rejects(db.exec("delete from private.ielts_auto_targeted_events"),/append-only/);
 const grants=(await db.query("select count(*)::int n from information_schema.role_table_grants where table_schema='private' and table_name like 'ielts_auto_targeted%' and grantee in ('anon','authenticated','PUBLIC')")).rows[0].n;assert.equal(grants,0);
 const fns=(await db.query("select has_function_privilege('anon','public.rpc_ielts_auto_targeted_refresh()','execute') a,has_function_privilege('authenticated','private.ielts_auto_targeted_run(uuid)','execute') b,has_function_privilege('authenticated','public.rpc_ielts_auto_targeted_refresh()','execute') c")).rows[0];
 assert.deepEqual(fns,{a:false,b:false,c:true});
});

// Teaching order (Diagnostic Bible 2.9.1, 15H rule 4), found on the first live run: "Lesson 2 step 2 of 6" was chosen without step 1.
test('a lesson is given in teaching order: step 1 before step 2, the next step after one already given, and a lone later step rather than nothing',async()=>{
 const place=async t=>(await db.query("select family,step from private.ielts_targeted_task_place($1,'reading')",[t])).rows[0];
 assert.deepEqual(await place('Reading Lesson 2 step 2 of 6: Find the right place'),{family:'reading:lesson:2',step:2});
 assert.deepEqual(await place('Lesson 10 step 1 of 6: Warm up'),{family:'reading:lesson:10',step:1});
 assert.deepEqual(await place('Vocabulary V2 step 3 of 6: Word families'),{family:'reading:vocab:V2',step:3});
 assert.deepEqual(await place('Green roofs, step 4: Trap answers'),{family:'reading:series:green roofs',step:4});
 assert.deepEqual(await place('Noisy classrooms: what does each paragraph do?'),{family:null,step:null});
 const order=id(201),lone=id(202),s=id(20);
 await db.query("insert into public.academic_skill_registry_nodes values($1,'Follow a sequence','x.o'),($2,'Track reference','x.t')",[order,lone]);
 // The step-2 task has the earlier code and more mapped questions, so only the lesson order can put step 1 first.
 await db.query(`insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values
  ('A-STEP2','reading','guided_practice',$1,'Lesson 2 step 2 of 6: Find the right place'),
  ('B-STEP1','reading','guided_practice',$2,'Lesson 2 step 1 of 6: Read the question first'),
  ('C-STEP3','reading','guided_practice',$2,'Lesson 2 step 3 of 6: Check the sentence'),
  ('D-LONE5','reading','guided_practice',$3,'Lesson 7 step 5 of 6: Follow the pronoun')`,
  [JSON.stringify([1,2,3].map(i=>({id:'q'+i,taxonomy_node_id:order}))),JSON.stringify([{id:'q1',taxonomy_node_id:order}]),JSON.stringify([{id:'q1',taxonomy_node_id:lone}])]);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'Order')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await src(s,order,'reading',4,0,{at:'2026-12-09'});await src(s,lone,'reading',2,0,{at:'2026-12-01'});
 const next=async()=>{await run(s);const rows=await allocs(s);const last=rows.at(-1);await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1",[s]);return last.task_code;};
 assert.equal(await next(),'B-STEP1');assert.equal(await next(),'A-STEP2');assert.equal(await next(),'C-STEP3');
 assert.equal(await next(),'D-LONE5','the only task for that skill focus is a later step: it is still given, never a gap');
});
test('a teacher task withdrawn before it was started can be chosen; one the learner worked on cannot',async()=>{
 const s=id(21),n=id(203);
 await db.query("insert into public.academic_skill_registry_nodes values($1,'Compare options','x.c')",[n]);
 await db.query("insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values('W-SEEN','listening','guided_practice',$1,'Seen task'),('W-WITHDRAWN','listening','guided_practice',$1,'Withdrawn task')",[q(n)]);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'Wd')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await db.exec("alter table private.ielts_learning_allocations disable trigger ielts_targeted_automatic_only");
 await db.query(`insert into private.ielts_learning_allocations(school_id,student_id,task_code,source_attempt_id,reason,teacher_id,request_id,status,withdrawn_at) values
  ($1,$2,'W-SEEN',$3,'Teacher gave this task after the check.',$4,gen_random_uuid(),'submitted',null),
  ($1,$2,'W-WITHDRAWN',$3,'Teacher gave this task after the check.',$4,gen_random_uuid(),'closed',now())`,[school,s,id(960),teacher]);
 await db.exec("alter table private.ielts_learning_allocations enable trigger ielts_targeted_automatic_only");
 await src(s,n,'listening',2,0);assert.equal((await run(s)).allocated,1);
 assert.deepEqual((await allocs(s)).filter(a=>a.origin==='automatic').map(a=>a.task_code),['W-WITHDRAWN']);
});

// Automatic fresh checks (Diagnostic Bible 2.9.2, 15H rule 9).
test('after guided practice is submitted, one unseen fresh check on that skill focus is given, before new practice in that skill',async()=>{
 const s=id(30),a=id(301),b=id(302);
 await db.query("insert into public.academic_skill_registry_nodes values($1,'Spot the paraphrase','x.p'),($2,'Read a chart label','x.l')",[a,b]);
 await db.query(`insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values
  ('F-PRACTICE-1','reading','guided_practice',$1,'Practice one'),('F-PRACTICE-2','reading','guided_practice',$1,'Practice two'),
  ('F-CHECK-1','reading','independent_check',$1,'Check one'),('F-OTHER','reading','guided_practice',$2,'Other focus')`,[q(a),q(b)]);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'Fresh')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await src(s,a,'reading',2,0,{at:'2026-12-10'});await src(s,b,'reading',2,0,{at:'2026-12-02'});
 const submit=async code=>{const {rows:[r]}=await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 and task_code=$2 returning id",[s,code]);await db.query("insert into private.ielts_learning_submissions values($1,now(),'[]')",[r.id]);};
 assert.equal((await run(s)).allocated,1);assert.deepEqual((await allocs(s)).map(x=>x.task_code),['F-PRACTICE-1']);
 assert.equal((await run(s)).allocated,0,'no check while the practice is still open');
 await submit('F-PRACTICE-1');
 assert.equal((await run(s)).allocated,1);const rows=await allocs(s),check=rows.find(x=>x.task_code==='F-CHECK-1');
 assert.deepEqual(rows.map(x=>x.task_code).sort(),['F-CHECK-1','F-PRACTICE-1'],'the check takes the Reading place; no new Reading practice yet');
 assert.equal(check.reason,'A fresh check after your Reading practice: spot the paraphrase.');assert.equal(check.origin,'automatic');
 assert.deepEqual([check.auto_basis.kind,check.auto_basis.source_kind,check.auto_basis.construct],['fresh_check','practice','Spot the paraphrase']);
 assert.doesNotMatch(check.reason,/\d|%|band|level|improv|weak/i);
 assert.equal((await run(s)).allocated,0,'one check per practice');
 await submit('F-CHECK-1');
 // The check is in; that practice needs no second check, so the chooser returns to practice.
 assert.equal((await run(s)).allocated,1);const after=(await allocs(s)).map(x=>x.task_code);
 assert.ok(after.includes('F-PRACTICE-2')||after.includes('F-OTHER'));assert.equal(after.filter(c=>c==='F-CHECK-1').length,1);
});
test('no unseen check, or a check refused by the exposure gate, is recorded once and nothing is substituted',async()=>{
 const s=id(31),a=id(303),b=id(304);
 await db.query("insert into public.academic_skill_registry_nodes values($1,'Hear a correction','x.h'),($2,'Catch a spelling','x.s')",[a,b]);
 await db.query(`insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values
  ('G-PRACTICE','listening','guided_practice',$1,'Practice'),('H-PRACTICE','reading','guided_practice',$2,'Practice'),('F-CHECK-VARIANT','reading','independent_check',$2,'Variant check')`,[q(a),q(b)]);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'Gap')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await src(s,a,'listening',2,0);await src(s,b,'reading',2,0);
 assert.equal((await run(s)).allocated,2);
 for(const r of (await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 returning id",[s])).rows)await db.query("insert into private.ielts_learning_submissions values($1,now(),'[]')",[r.id]);
 const r=await run(s);assert.equal(r.allocated,0);await run(s);
 const gaps=(await events(s,'gap')).filter(e=>e.detail.for==='fresh_check');assert.equal(gaps.length,1);assert.equal(gaps[0].node_id,a,'Listening has no check for that focus');
 const refused=await events(s,'not_allocated');assert.equal(refused.length,1);assert.equal(refused[0].task_code,'F-CHECK-VARIANT');assert.match(refused[0].detail.error,/variant family/);
 assert.equal((await allocs(s)).filter(x=>x.status!=='submitted').length,0);
});
test('withdrawn or unsubmitted practice starts no fresh check',async()=>{
 const s=id(32),a=id(305);
 await db.query("insert into public.academic_skill_registry_nodes values($1,'Order the events','x.e')",[a]);
 await db.query("insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values('J-PRACTICE','reading','guided_practice',$1,'Practice'),('J-CHECK','reading','independent_check',$1,'Check')",[q(a)]);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'None')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await db.exec("alter table private.ielts_learning_allocations disable trigger ielts_targeted_automatic_only");
 const {rows:[w]}=await db.query("insert into private.ielts_learning_allocations(school_id,student_id,task_code,source_attempt_id,reason,teacher_id,request_id,status,withdrawn_at) values($1,$2,'J-PRACTICE',$3,'Teacher gave this task after the check.',$4,gen_random_uuid(),'closed',now()) returning id",[school,s,id(970),teacher]);
 await db.exec("alter table private.ielts_learning_allocations enable trigger ielts_targeted_automatic_only");
 await db.query("insert into private.ielts_learning_submissions values($1,now(),'[]')",[w.id]);
 assert.equal((await run(s)).allocated,0);assert.deepEqual((await allocs(s)).filter(x=>x.origin==='automatic'),[]);
});

test('practice finished before the start date set for fresh checks starts none; practice after it does',async()=>{
 const s=id(33),a=id(306);
 await db.query("insert into public.academic_skill_registry_nodes values($1,'Match a speaker','x.m')",[a]);
 await db.query("insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values('K-PRACTICE','listening','guided_practice',$1,'Practice'),('K-CHECK','listening','independent_check',$1,'Check')",[q(a)]);
 await db.query("insert into public.users(id,school_id,username) values($1,$2,'From')",[s,school]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);
 await src(s,a,'listening',2,0);assert.equal((await run(s)).allocated,1);
 const {rows:[r]}=await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 returning id",[s]);
 await db.query("insert into private.ielts_learning_submissions values($1,'2026-11-20T00:00:00Z','[]')",[r.id]);
 await db.exec("update private.ielts_auto_targeted_settings set fresh_checks_from='2026-12-16T00:00:00Z'");
 assert.equal((await run(s)).allocated,0,'older practice starts no check');
 await db.exec("update private.ielts_auto_targeted_settings set fresh_checks_from='2026-11-01T00:00:00Z'");
 assert.equal((await run(s)).allocated,1);assert.ok((await allocs(s)).some(x=>x.task_code==='K-CHECK'));
 await db.exec("update private.ielts_auto_targeted_settings set fresh_checks_from=null");
});

// Stage 4 (sets): first attempts at mapped sets (Diagnostic Bible 2.9.3, 15H rule 3).
const setNode=id(401),setNode2=id(402);
await db.query("insert into public.academic_skill_registry_nodes values($1,'Follow a writer''s argument','x.a'),($2,'Recognise a paraphrase','x.rp')",[setNode,setNode2]);
await db.query(`insert into private.ielts_learning_tasks(code,skill,purpose,questions,title) values('S-ARG-1','reading','guided_practice',$1,'Argument one'),('S-ARG-2','reading','guided_practice',$1,'Argument two'),('S-PARA-1','reading','guided_practice',$2,'Paraphrase one')`,[q(setNode),q(setNode2)]);
await db.exec(`insert into public.ielts_reading_questions values(1,50,1,'"a"'),(2,50,2,'"b"'),(3,50,3,'"c"'),(4,50,4,'"d"'),(5,50,5,'"e"');
insert into private.ielts_material_construct_maps values('ielts_reading_set','50','1','${setNode}','approved','primary'),('ielts_reading_set','50','2','${setNode}','approved','primary'),('ielts_reading_set','50','3','${setNode}','approved','primary'),
 ('ielts_reading_set','50','4','${setNode2}','approved','primary'),('ielts_reading_set','50','5','${setNode2}','approved','supporting');`);
const learner=async(n,name)=>{const s=id(n);await db.query("insert into public.users(id,school_id,username) values($1,$2,$3)",[s,school,name]);await db.query("insert into public.school_members values($1,$2,'active')",[school,s]);return s;};
const attempt=(s,answers,{at='2026-12-10',done=true}={})=>db.query("insert into public.ielts_reading_attempts(user_id,set_id,started_at,completed_at,answers) values($1,50,$2,$3,$4)",[s,at,done?at:null,JSON.stringify(answers)]);
test('set sources stay off until released, except for pilot accounts',async()=>{
 const s=await learner(40,'SetOff');await attempt(s,{1:'x',2:'x',3:'a'});
 assert.equal((await run(s)).allocated,0);
 await db.query("insert into private.ielts_auto_targeted_pilot(student_id) values($1)",[s]);
 assert.equal((await run(s)).allocated,1);
 await db.exec("update private.ielts_auto_targeted_settings set set_sources_released_to_all=true");
});
test('a low first attempt at a mapped set starts one task, with a plain reason, and only once',async()=>{
 const s=await learner(41,'SetLow');await attempt(s,{1:'x',2:'x',3:'c',4:'x',5:'x'});
 assert.equal((await run(s)).allocated,1);const [a]=await allocs(s);
 assert.equal(a.task_code,'S-ARG-1');assert.equal(a.reason,"Chosen from your Reading practice set: follow a writer's argument.");
 assert.deepEqual([a.auto_basis.source_kind,a.auto_basis.state.basis,a.auto_basis.sources[0].independent],['set','practice_set_first_attempt',false]);
 // one answered item on the second focus is one miss: it starts nothing
 assert.ok(!(await allocs(s)).some(x=>x.task_code==='S-PARA-1'));
 const {rows:[r]}=await db.query("update private.ielts_learning_allocations set status='submitted' where student_id=$1 returning id",[s]);await db.query("insert into private.ielts_learning_submissions values($1,now(),'[]')",[r.id]);
 assert.equal((await run(s)).allocated,0,'the same set attempt does not start a second task');
 assert.equal((await db.query("select count(*)::int n from private.fixture_sources where student=$1",[s])).rows[0].n,0,'nothing is written to the learning record sources');
});
test('a good first attempt, a later attempt, an unfinished attempt and blank answers start nothing',async()=>{
 const good=await learner(42,'SetGood');await attempt(good,{1:'a',2:'b',3:'x'},{at:'2026-12-01'});await attempt(good,{1:'x',2:'x',3:'x'},{at:'2026-12-05'});
 assert.equal((await run(good)).allocated,0,'only the first attempt is read; the low retake is not');
 const open=await learner(43,'SetOpen');await attempt(open,{1:'x',2:'x',3:'x'},{done:false});assert.equal((await run(open)).allocated,0);
 const blank=await learner(44,'SetBlank');await attempt(blank,{1:'x',2:' ',3:''});assert.equal((await run(blank)).allocated,0,'one answered item is one miss');
});
test('newer governed evidence on the same focus decides alone',async()=>{
 const s=await learner(45,'SetNewer');await attempt(s,{1:'x',2:'x',3:'x'},{at:'2026-12-01'});
 await src(s,setNode,'reading',4,4,{at:'2026-12-08'});
 assert.equal((await run(s)).allocated,0);
});
