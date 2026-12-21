import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
// Owner-only page for learners without a school: free Prime until a chosen day, never counted as a sale.
const db = new PGlite(), id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const owner = id(1), outside = id(2), pupil = id(3), payer = id(4);
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema private;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,created_at timestamptz default now(),last_sign_in_at timestamptz);
create table users(id uuid primary key,username text,full_name text,role text,school_id uuid,is_banned boolean default false,is_admin boolean default false);
create table superadmins(user_id uuid);create table school_members(user_id uuid,school_id uuid,status text);
create function public.is_superadmin(p uuid) returns boolean language sql as $$select exists(select 1 from public.superadmins where user_id=p)$$;
create table ielts_prime_subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid not null,plan text not null check(plan in('monthly','quarterly','yearly')),status text not null default 'pending',
 current_period_start timestamptz,current_period_end timestamptz,last_event_at timestamptz,created_at timestamptz default now(),provider text not null default 'paddle');
create function private.ielts_user_has_active_prime(p uuid) returns boolean language sql stable as $$select exists(select 1 from public.ielts_prime_subscriptions s where s.user_id=p and s.status='active' and s.current_period_end>now())$$;
create table private.ielts_diagnostic_attempt_evidence(attempt_id uuid,student_id uuid);create table ielts_exam_attempts(id uuid,submitted_at timestamptz);
create table ielts_course_units(id bigint,track text);create table ielts_course_progress(user_id uuid,unit_id bigint,completed_at timestamptz);
create table private.ielts_speaking_packages(code text,content jsonb);create table private.ielts_speaking_mock_assignments(id uuid,student_id uuid,package_code text,cancelled_at timestamptz,created_at timestamptz default now());
create table private.ielts_speaking_mock_sittings(assignment_id uuid,session_id uuid,student_finished_at timestamptz);create table private.ielts_speaking_sessions(id uuid,status text);
create table private.ielts_speaking_reviews(session_id uuid,teacher_confirmed boolean);
create function private.ielts_growth_report_internal(p_days integer) returns jsonb language plpgsql as $f$declare v_since timestamptz := now() - interval '30 days'; begin
 return (select jsonb_build_object('paid',count(*) filter (where paid)) from (select exists (select 1 from public.ielts_prime_subscriptions s where s.user_id = h.user_id and s.created_at >= v_since) as paid from (select id as user_id from public.users) h) x); end$f$;
insert into auth.users(id,email) values('${owner}','o@x'),('${outside}','out@x'),('${pupil}','p@x'),('${payer}','pay@x');
insert into users values('${owner}','owner',null,'admin',null,false,true),('${outside}','outside','','student',null,false,false),('${pupil}','pupil','Pupil','student','${id(9)}',false,false),('${payer}','payer','Payer','student',null,false,false);
insert into superadmins values('${owner}');insert into school_members values('${pupil}','${id(9)}','active');
insert into ielts_prime_subscriptions(user_id,plan,status,current_period_end) values('${payer}','monthly','active',now()+interval '20 days');
insert into ielts_course_units values(1,'main'),(2,'vocabulary');insert into ielts_course_progress values('${outside}',1,now()),('${outside}',2,now());`);
await db.exec(`create table transactional_email_outbox(id uuid primary key default gen_random_uuid(),event_type text,category text,audience text,recipient_user_id uuid,template_key text,payload jsonb,idempotency_key text unique,status text default 'pending');
create function rpc_claim_ielts_learner_outbox(p_limit integer) returns setof transactional_email_outbox language sql as $$select * from public.transactional_email_outbox q where q.template_key in ('ielts_learner_nudge', 'owner_ielts_manual_payment')$$;
create function rpc_claim_transactional_email_outbox(p_limit integer) returns setof transactional_email_outbox language sql as $$select * from public.transactional_email_outbox q where q.template_key not in ('ielts_learner_nudge', 'owner_ielts_manual_payment')$$;`);
const sql = ["20261221110000_outside_learners_give_prime_and_mock", "20261221110200_outside_learner_emails"].map((m) => readFileSync(`supabase/migrations/${m}.sql`, "utf8")).join("\n");
await db.exec(`create schema cron;create table cron.job(jobid bigint,jobname text,command text);
create function cron.alter_job(job_id bigint,command text) returns void language sql as $$update cron.job set command=$2 where jobid=$1$$;
insert into cron.job values(7,'ielts-learner-email-dispatcher','select 1 where q.template_key in (''ielts_learner_nudge'', ''owner_ielts_manual_payment'')')`);
await db.exec(sql);
await db.exec(sql); // safe to run twice
const one = async (q, a = []) => Object.values((await db.query(q, a)).rows[0])[0];
const as = (u) => db.query("select set_config('request.jwt.claim.sub',$1,false)", [u]);
const give = (u, days) => one(`select rpc_superadmin_give_free_prime($1, now() + make_interval(days => $2))`, [u, days]);
const list = () => one("select rpc_superadmin_outside_learners()");

test("only the owner may list learners or give and end Prime", async () => {
  for (const u of [outside, ""]) {
    await as(u);
    await assert.rejects(list(), /not_authorized/);
    await assert.rejects(give(outside, 30), /not_authorized/);
    await assert.rejects(one("select rpc_superadmin_end_free_prime($1)", [payer]), /not_authorized/);
  }
  const acl = (await db.query("select proacl::text a from pg_proc where proname like 'rpc_superadmin_%'")).rows;
  assert.equal(acl.length, 4);
  for (const { a } of acl) { assert.match(a, /authenticated=X/); assert.doesNotMatch(a, /(^|[{,])=X|anon=X/); }
});
test("the list holds learners without a school only, with their course progress", async () => {
  await as(owner);
  const rows = await list();
  assert.deepEqual(rows.map((r) => r.name).sort(), ["Payer", "outside"]);
  const me = rows.find((r) => r.id === outside);
  assert.equal(me.units_done, 1, "vocabulary stops are not course units");
  assert.equal(me.prime_active, false);
  assert.equal(me.mock, null);
});
test("a gift runs until the chosen day, can be changed without piling up, and is not a sale", async () => {
  const paid = await one("select private.ielts_growth_report_internal(30)");
  await give(outside, 90);
  await give(outside, 30);
  const subs = (await db.query("select * from ielts_prime_subscriptions where user_id=$1", [outside])).rows;
  assert.equal(subs.length, 1);
  assert.equal(subs[0].is_gift, true);
  assert.equal(subs[0].gifted_by, owner);
  assert.equal(subs[0].plan, "monthly");
  const me = (await list()).find((r) => r.id === outside);
  assert.equal(me.prime_active, true);
  assert.equal(Math.round((new Date(me.gift_ends_at) - Date.now()) / 864e5), 30);
  assert.deepEqual(await one("select private.ielts_growth_report_internal(30)"), paid);
  assert.equal(paid.paid, 1);
});
test("paying learners, school students and impossible dates are refused", async () => {
  await assert.rejects(give(payer, 30), /already_has_paid_prime/);
  await assert.rejects(give(pupil, 30), /not_an_outside_learner/);
  await assert.rejects(give(outside, 0), /invalid_end_date/);
  await assert.rejects(give(outside, 800), /invalid_end_date/);
});
test("ending a gift stops it now and never touches paid Prime", async () => {
  assert.deepEqual(await one("select rpc_superadmin_end_free_prime($1)", [outside]), { ended: true });
  assert.equal((await list()).find((r) => r.id === outside).prime_active, false);
  assert.deepEqual(await one("select rpc_superadmin_end_free_prime($1)", [payer]), { ended: false });
  assert.equal((await list()).find((r) => r.id === payer).prime_active, true);
});

test("an email goes only for something really given, once each, and only through the learner sender", async () => {
  const mail = (kind, lang = "ar") => one("select rpc_superadmin_email_outside_learner($1,$2,$3,$4)", [outside, kind, lang, " Hana "]);
  await assert.rejects(mail("prime"), /nothing_to_email/);
  await assert.rejects(mail("mock"), /nothing_to_email/);
  await assert.rejects(mail("prime", "xx"), /invalid_email_choice/);
  await give(outside, 30);
  assert.deepEqual(await mail("prime"), { email: "no_confirmed_address" });
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [outside]);
  assert.deepEqual(await mail("prime"), { email: "queued" });
  assert.deepEqual(await mail("prime"), { email: "already_sent" });
  await db.query("insert into private.ielts_speaking_mock_assignments(id,student_id,package_code) values($1,$2,'b')", [id(50), outside]);
  assert.deepEqual(await mail("mock"), { email: "queued" });
  const sent = (await db.query("select * from rpc_claim_ielts_learner_outbox(10) order by template_key")).rows;
  assert.deepEqual(sent.map((r) => r.template_key), ["ielts_owner_gift_mock", "ielts_owner_gift_prime"]);
  assert.equal(sent[1].payload.name, "Hana");
  assert.equal(sent[1].payload.lang, "ar");
  assert.equal((await db.query("select * from rpc_claim_transactional_email_outbox(10)")).rows.length, 0);
  assert.match(await one("select command from cron.job where jobid=7"), /'owner_ielts_manual_payment', 'ielts_owner_gift_prime', 'ielts_owner_gift_mock'\)$/);
  await as(outside);
  await assert.rejects(mail("prime"), /not_authorized/);
});
