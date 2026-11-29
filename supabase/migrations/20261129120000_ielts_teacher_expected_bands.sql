-- Diagnostic Bible 2.8.0 section 9.4A (owner decision 2026-11-29): the Teacher's expected band.
-- A named IELTS teacher records one exact expected band per skill for a student, as their own professional estimate of
-- the student's current level, for the school's administration. The platform never sets or changes it. The overall is
-- the IELTS average of the teacher's four skill bands (section 2.6 rounding) and exists only when all four are set.
-- Append-only: every save adds a row; the newest row per student is the current estimate; earlier rows are history.
-- Staff only: students never read these rows.

create table if not exists private.ielts_teacher_expected_bands (
  id bigint generated always as identity primary key,
  school_id uuid not null references public.schools(id),
  student_id uuid not null references public.users(id),
  listening numeric(2,1) check (listening is null or (listening between 1 and 9 and listening * 2 = trunc(listening * 2))),
  reading numeric(2,1) check (reading is null or (reading between 1 and 9 and reading * 2 = trunc(reading * 2))),
  writing numeric(2,1) check (writing is null or (writing between 1 and 9 and writing * 2 = trunc(writing * 2))),
  speaking numeric(2,1) check (speaking is null or (speaking between 1 and 9 and speaking * 2 = trunc(speaking * 2))),
  overall numeric(2,1),
  note text check (note is null or length(note) <= 300),
  policy text not null default 'bh-teacher-expected-v1',
  set_by uuid not null references public.users(id),
  set_at timestamptz not null default now()
);
create index if not exists ielts_teacher_expected_bands_student on private.ielts_teacher_expected_bands(school_id, student_id, id desc);
alter table private.ielts_teacher_expected_bands enable row level security;
revoke all on private.ielts_teacher_expected_bands from public, anon, authenticated;

-- IELTS overall rounding (section 2.6): the mean of four bands to the nearest half band, .25 and .75 rounding up.
create or replace function private.ielts_overall_band(l numeric, r numeric, w numeric, s numeric) returns numeric
language sql immutable set search_path to '' as $$
  select case when l is null or r is null or w is null or s is null then null
    else floor((l + r + w + s) / 4 * 2 + 0.5) / 2 end;
$$;
revoke all on function private.ielts_overall_band(numeric, numeric, numeric, numeric) from public, anon, authenticated;

-- Current estimates for the students this teacher may review in this school.
create or replace function public.rpc_ielts_expected_bands(p_school_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_school_id is null or not public.can_manage_ielts_practice_school(p_school_id)
     or coalesce((select is_banned from public.users where id = auth.uid()), true) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'student_id', e.student_id, 'listening', e.listening, 'reading', e.reading, 'writing', e.writing,
      'speaking', e.speaking, 'overall', e.overall, 'note', e.note, 'set_at', e.set_at,
      'set_by', coalesce(nullif(trim(t.full_name), ''), t.username)))
    from (select distinct on (x.student_id) x.* from private.ielts_teacher_expected_bands x
           where x.school_id = p_school_id order by x.student_id, x.id desc) e
    join public.users u on u.id = e.student_id and u.school_id = p_school_id and u.role = 'student'
    left join public.users t on t.id = e.set_by
    where private.can_review_ielts_speaking_student(e.student_id)), '[]'::jsonb);
end;
$$;
revoke all on function public.rpc_ielts_expected_bands(uuid) from public, anon;
grant execute on function public.rpc_ielts_expected_bands(uuid) to authenticated;

-- Save the teacher's estimates. p_entries: [{student_id, listening, reading, writing, speaking, note}] (bands may be null).
-- A row is added only when something changed for that student. Returns how many students were updated.
create or replace function public.rpc_ielts_save_expected_bands(p_school_id uuid, p_entries jsonb)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  e jsonb; v_student uuid; l numeric; r numeric; w numeric; s numeric; v_note text; v_saved integer := 0; cur record;
begin
  if auth.uid() is null or p_school_id is null or not public.can_manage_ielts_practice_school(p_school_id)
     or coalesce((select is_banned from public.users where id = auth.uid()), true) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) > 400 then
    raise exception using errcode = '22023', message = 'invalid_entries';
  end if;
  for e in select * from jsonb_array_elements(p_entries) loop
    begin
      v_student := (e ->> 'student_id')::uuid;
      l := nullif(e ->> 'listening', '')::numeric; r := nullif(e ->> 'reading', '')::numeric;
      w := nullif(e ->> 'writing', '')::numeric; s := nullif(e ->> 'speaking', '')::numeric;
    exception when others then raise exception using errcode = '22023', message = 'invalid_entries';
    end;
    v_note := nullif(trim(coalesce(e ->> 'note', '')), '');
    if exists (select 1 from unnest(array[l, r, w, s]) b where b is not null and (b < 1 or b > 9 or b * 2 <> trunc(b * 2)))
       or length(coalesce(v_note, '')) > 300 then
      raise exception using errcode = '22023', message = 'invalid_band';
    end if;
    if not exists (select 1 from public.users u where u.id = v_student and u.school_id = p_school_id and u.role = 'student'
                     and coalesce(u.is_banned, false) = false)
       or not private.can_review_ielts_speaking_student(v_student) then
      raise exception using errcode = '42501', message = 'not_authorized';
    end if;
    select x.listening, x.reading, x.writing, x.speaking, x.note into cur
      from private.ielts_teacher_expected_bands x
     where x.school_id = p_school_id and x.student_id = v_student order by x.id desc limit 1;
    if not found then
      if l is null and r is null and w is null and s is null and v_note is null then continue; end if;
    elsif cur.listening is not distinct from l and cur.reading is not distinct from r and cur.writing is not distinct from w
          and cur.speaking is not distinct from s and cur.note is not distinct from v_note then
      continue;
    end if;
    insert into private.ielts_teacher_expected_bands (school_id, student_id, listening, reading, writing, speaking, overall, note, set_by)
    values (p_school_id, v_student, l, r, w, s, private.ielts_overall_band(l, r, w, s), v_note, auth.uid());
    v_saved := v_saved + 1;
  end loop;
  return v_saved;
end;
$$;
revoke all on function public.rpc_ielts_save_expected_bands(uuid, jsonb) from public, anon;
grant execute on function public.rpc_ielts_save_expected_bands(uuid, jsonb) to authenticated;
