-- rpc_ielts_mock_cbt_home: read the latest score when an attempt holds two for one section.
-- Found 2026-12-07 (Asia/Bishkek): two students could not see the mock card on the course map or open the mock list.
-- Their Mock Test 2 attempts each hold two Listening rows in private.ielts_mock_cbt_scores, the on-screen score
-- (policy bh-mock-cbt-key-v1) and a later paper-entry score (bh-mock-cbt-key-v1/paper-entry). The table allows this
-- (unique on attempt, section and scoring policy), but the list read each section's mark with a one-row subquery, so
-- the whole call failed with "more than one row returned by a subquery used as an expression".
-- The list now reads the newest row per section, exactly as rpc_ielts_course_progress already does.
-- Diagnostic Bible 2.8.2: display only. No score, band, evidence, release or access rule changes; no row is written.
-- Applied to production the same day as "ielts_mock_cbt_home_latest_score". Safe to run again.
do $mig$
declare
  v_def text;
  v_new text;
  v_old text;
  s text;
begin
  select pg_get_functiondef(p.oid) into strict v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'rpc_ielts_mock_cbt_home';
  v_new := v_def;
  foreach s in array array['listening', 'reading'] loop
    v_old := format('where s.attempt_id = a.id and s.section = %L)', s);
    if position(v_old in v_new) > 0 then
      v_new := replace(v_new, v_old,
        format('where s.attempt_id = a.id and s.section = %L order by s.scored_at desc, s.id desc limit 1)', s));
    elsif position(format('s.section = %L order by s.scored_at desc, s.id desc limit 1)', s) in v_new) = 0 then
      raise exception 'rpc_ielts_mock_cbt_home: expected % score read not found', s;
    end if;
  end loop;
  if v_new is distinct from v_def then execute v_new; end if;
end
$mig$;
