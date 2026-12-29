// A learner deletes their own IELTS account (Visual & UX Bible 1.31.0).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {PGlite} from '@electric-sql/pglite';
const sql=readFileSync('supabase/migrations/20261229140000_ielts_delete_account.sql','utf8').split('\n').filter(l=>!/^(revoke|grant) /.test(l)).join('\n');
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const db=new PGlite();
await db.exec(`create schema auth;create schema private;
create table auth.users(id uuid primary key,email text);
create table auth.me(id uuid);insert into auth.me values(null);
create function auth.uid() returns uuid language sql as $$select id from auth.me$$;
create table users(id uuid primary key,school_id uuid,role text);
create table school_members(user_id uuid);create table class_students(student_id uuid);create table teachers(user_id uuid);
create table admin_roles(user_id uuid);create table superadmins(user_id uuid);create table guardian_accounts(user_id uuid);
create table ielts_users(id uuid primary key references auth.users(id));
create table ielts_reading_attempts(id serial,user_id uuid references ielts_users(id) on delete cascade);
create table ielts_prime_subscriptions(user_id uuid,status text,cancel_at_period_end boolean,is_gift boolean);
create table transactional_email_outbox(recipient_user_id uuid references auth.users(id) on delete set null,recipient_email text,check(recipient_user_id is not null or recipient_email is not null));
create table private.ielts_practice_ai_feedback(student_id uuid references auth.users(id),requested_by uuid);
create table private.ielts_practice_speaking_feedback(student_id uuid,requested_by uuid);
create table private.ielts_mock_cbt_attempts(student_id uuid references users(id));
create table private.ielts_diagnostic_attempt_evidence(student_id uuid references users(id) on delete restrict);
create table private.ielts_plan_ai_drafts(student_id uuid);create table private.ielts_learning_recordings(owner_id uuid);create table private.ielts_reviewed_practice(owner_id uuid);
create table private.blocker(user_id uuid references auth.users(id));`);
await db.exec(sql);
const learner=async(n,{school=false,sub=null,blocked=false}={})=>{
 await db.query('insert into auth.users values($1,$2)',[id(n),`l${n}@example.com`]);
 await db.query("insert into users values($1,$2,'student')",[id(n),school?id(900):null]);
 await db.query('insert into ielts_users values($1)',[id(n)]);await db.query('insert into ielts_reading_attempts(user_id) values($1)',[id(n)]);
 await db.query('insert into transactional_email_outbox values($1,null)',[id(n)]);
 await db.query('insert into private.ielts_practice_ai_feedback values($1,$1)',[id(n)]);
 await db.query('insert into private.ielts_diagnostic_attempt_evidence values($1)',[id(n)]);
 if(sub)await db.query('insert into ielts_prime_subscriptions values($1,$2,$3,false)',[id(n),sub.status,sub.ending??false]);
 if(blocked)await db.query('insert into private.blocker values($1)',[id(n)]);
};
const run=async n=>{await db.query('update auth.me set id=$1',[id(n)]);return (await db.query('select ielts_delete_account() r')).rows[0].r;};
const left=async n=>(await db.query('select (select count(*) from auth.users where id=$1)::int a,(select count(*) from ielts_users where id=$1)::int i,(select count(*) from ielts_reading_attempts where user_id=$1)::int w',[id(n)])).rows[0];
test('a learner on their own is deleted with their work, emails and feedback',async()=>{
 await learner(1);assert.deepEqual(await run(1),{deleted:true});assert.deepEqual(await left(1),{a:0,i:0,w:0});
 assert.equal((await db.query('select count(*)::int c from transactional_email_outbox')).rows[0].c,0);
});
test('a school account is refused and nothing is removed',async()=>{
 await learner(2,{school:true});assert.deepEqual(await run(2),{deleted:false,reason:'school_account'});assert.deepEqual(await left(2),{a:1,i:1,w:1});
});
test('a running subscription must be cancelled first; one that is already ending does not block',async()=>{
 await learner(3,{sub:{status:'active'}});assert.deepEqual(await run(3),{deleted:false,reason:'active_subscription'});assert.deepEqual(await left(3),{a:1,i:1,w:1});
 await learner(4,{sub:{status:'active',ending:true}});assert.deepEqual(await run(4),{deleted:true});
 await learner(5,{sub:{status:'cancelled'}});assert.deepEqual(await run(5),{deleted:true});
});
test('when something still points at the sign-in nothing is half-deleted and a request is recorded',async()=>{
 await learner(6,{blocked:true});assert.deepEqual(await run(6),{deleted:false,reason:'requested'});assert.deepEqual(await left(6),{a:1,i:1,w:1});
 const r=(await db.query('select email,reason from private.ielts_account_deletion_requests where user_id=$1',[id(6)])).rows;
 assert.equal(r.length,1);assert.equal(r[0].email,'l6@example.com');assert.match(r[0].reason,/blocker/);
});
test('signed out: refused',async()=>{await db.query('update auth.me set id=null');await assert.rejects(db.query('select ielts_delete_account()'),/IELTS_SIGN_IN_REQUIRED/);});
