-- Scan from anywhere: a printed sheet's QR holds only its sheet id. This
-- lookup tells the assignment's own teacher which assignment and student a
-- sheet belongs to, so photos from several assignments can be sorted before
-- review. It reads only; grading still goes through the reviewed scan flow.
-- Authority is exactly that of the existing scan RPCs: private.scan_session
-- requires the caller to be the assignment teacher and the printed form to
-- match the current questions.
create or replace function public.rpc_teacher_locate_scan_sheet(p_sheet_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sheet public.assignment_scan_sheets;
  v_s public.assignment_scan_sessions;
  v_a jsonb;
  v_name text;
begin
  select * into v_sheet from public.assignment_scan_sheets where id = p_sheet_id;
  if not found then raise exception 'SHEET_NOT_FOUND'; end if;
  select * into v_s from private.scan_session(v_sheet.session_id);
  select to_jsonb(a) into v_a from public.assignments a where a.id = v_s.assignment_id;
  select coalesce(nullif(u.full_name, ''), u.username) into v_name
    from public.users u where u.id = v_sheet.student_id;
  return jsonb_build_object(
    'sheetId', v_sheet.id,
    'assignmentId', v_s.assignment_id,
    'assignmentCode', v_a->>'assignment_code',
    'title', v_a->>'title',
    'groupName', coalesce(v_a->>'subject_group_name_snapshot', v_a->>'class_code_snapshot'),
    'studentName', v_name,
    'pageNumber', v_sheet.page_number,
    'pageCount', v_sheet.page_count
  );
end;
$$;
revoke all on function public.rpc_teacher_locate_scan_sheet(uuid) from public, anon;
grant execute on function public.rpc_teacher_locate_scan_sheet(uuid) to authenticated;
