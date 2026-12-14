-- A scheduled assignment is open to students once its start time passes, but
-- nothing promotes publish_status from 'scheduled' to 'published'. Confirming
-- scanned or entered paper results (and issuing unnamed sheets) required
-- 'published', so every result for a scheduled paper exam was refused with
-- ASSIGNMENT_NOT_PUBLISHED (reported 14 Dec 2026, BH-134). Treat a scheduled
-- assignment whose start time has passed as open, as the student list does.
-- Only the publish-status test changes; each function is otherwise unchanged.
do $$
declare
  v_name text;
  v_def text;
  v_old constant text := 'v_a.publish_status<>''published'' or v_a.assigned_at>now()';
  v_new constant text := 'v_a.publish_status not in (''published'',''scheduled'') or v_a.assigned_at>now()';
begin
  foreach v_name in array array['public.rpc_teacher_confirm_paper', 'public.rpc_teacher_issue_unnamed_sheets'] loop
    if to_regproc(v_name) is null then
      continue;
    end if;
    v_def := pg_get_functiondef(v_name::regproc);
    if position(v_new in v_def) > 0 then
      continue;
    end if;
    if position(v_old in v_def) = 0 then
      raise exception 'Expected publish-status test not found in %', v_name;
    end if;
    execute replace(v_def, v_old, v_new);
  end loop;
end $$;
