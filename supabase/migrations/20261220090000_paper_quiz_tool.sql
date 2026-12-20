-- Brains Heist Paper (brainsheist.com/paper): a free, standalone paper quiz tool.
--
-- A teacher signs in, sets up their name, school and logo once, keeps class lists of
-- student NAMES (students have no accounts), builds quizzes, prints one QR answer sheet
-- per student, scans the sheets with a phone and keeps the marks.
--
-- Everything here is private to the teacher who owns it. It is fully separate from the
-- school product: no school, plan, assignment or student-account table is read or changed.
-- Scores are never stored: they are worked out from the saved answers and the current
-- answer key, so fixing a wrong key re-marks every sheet at once.

-- Profile: set up once.
create table public.paper_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  teacher_name text not null check (length(btrim(teacher_name)) between 1 and 80),
  school_name text not null default '' check (length(school_name) <= 120),
  logo_url text check (logo_url is null or (logo_url ~ '^https://' and length(logo_url) <= 500)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.paper_classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (owner_id, id)
);
create index paper_classes_owner_idx on public.paper_classes (owner_id, created_at);

-- Students are names only. Removing a student keeps their past marks (removed_at).
create table public.paper_students (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  full_name text not null check (length(btrim(full_name)) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (owner_id, id),
  foreign key (owner_id, class_id) references public.paper_classes (owner_id, id) on delete cascade
);
create index paper_students_class_idx on public.paper_students (class_id, sort_order);

-- questions: [{ "id": "q1", "text": "...", "options": ["..",".."], "correct": 0 }], 1 to 40 items,
-- 2 to 4 options each (one answer-sheet page holds 40 rows of A to D bubbles).
create table public.paper_quizzes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, class_id) references public.paper_classes (owner_id, id) on delete cascade
);
create index paper_quizzes_owner_idx on public.paper_quizzes (owner_id, updated_at desc);

-- One answer sheet per student per quiz. Its id is what the QR code carries.
-- layout = the number of options of each question when the sheet was printed.
create table public.paper_sheets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  quiz_id uuid not null,
  student_id uuid not null,
  layout jsonb not null,
  created_at timestamptz not null default now(),
  unique (quiz_id, student_id),
  foreign key (owner_id, quiz_id) references public.paper_quizzes (owner_id, id) on delete cascade,
  foreign key (owner_id, student_id) references public.paper_students (owner_id, id) on delete cascade
);
create index paper_sheets_owner_idx on public.paper_sheets (owner_id);

-- answers: one entry per question, the chosen option index or null for blank.
create table public.paper_results (
  quiz_id uuid not null,
  student_id uuid not null,
  owner_id uuid not null default auth.uid(),
  answers jsonb not null,
  source text not null default 'scan' check (source in ('scan', 'manual')),
  scanned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (quiz_id, student_id),
  foreign key (owner_id, quiz_id) references public.paper_quizzes (owner_id, id) on delete cascade,
  foreign key (owner_id, student_id) references public.paper_students (owner_id, id) on delete cascade
);
create index paper_results_owner_idx on public.paper_results (owner_id);

-- Validation -----------------------------------------------------------------------------

create or replace function private.paper_question_layout(p_questions jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_array_length(q->'options') order by ord), '[]'::jsonb)
  from jsonb_array_elements(p_questions) with ordinality as t(q, ord)
$$;
-- Called inside the teacher's own triggers, so signed-in users need to run it.
revoke all on function private.paper_question_layout(jsonb) from public, anon;
grant execute on function private.paper_question_layout(jsonb) to authenticated;

create or replace function private.paper_quiz_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_q jsonb;
  v_n int;
begin
  if jsonb_typeof(new.questions) <> 'array' or jsonb_array_length(new.questions) > 40 then
    raise exception 'PAPER_QUESTIONS_INVALID' using errcode = '22023';
  end if;
  for v_q in select value from jsonb_array_elements(new.questions) loop
    if jsonb_typeof(v_q) <> 'object'
       or jsonb_typeof(v_q->'options') <> 'array'
       or length(coalesce(v_q->>'text', '')) > 1000
       or length(coalesce(v_q->>'id', '')) not between 1 and 40 then
      raise exception 'PAPER_QUESTIONS_INVALID' using errcode = '22023';
    end if;
    v_n := jsonb_array_length(v_q->'options');
    if v_n not between 2 and 4
       or exists (select 1 from jsonb_array_elements(v_q->'options') o where jsonb_typeof(o) <> 'string' or length(o #>> '{}') > 300)
       or (v_q ? 'correct' and jsonb_typeof(v_q->'correct') <> 'null'
           and (jsonb_typeof(v_q->'correct') <> 'number' or (v_q->>'correct')::int not between 0 and v_n - 1)) then
      raise exception 'PAPER_QUESTIONS_INVALID' using errcode = '22023';
    end if;
  end loop;

  -- After sheets are printed the bubbles on paper are fixed: the number of questions and of
  -- options per question cannot change. Wording and the answer key can still be corrected.
  if tg_op = 'UPDATE' and private.paper_question_layout(new.questions) is distinct from private.paper_question_layout(old.questions)
     and exists (select 1 from public.paper_sheets s where s.quiz_id = old.id) then
    raise exception 'PAPER_QUIZ_PRINTED' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and new.class_id <> old.class_id and exists (select 1 from public.paper_sheets s where s.quiz_id = old.id) then
    raise exception 'PAPER_QUIZ_PRINTED' using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger paper_quiz_guard before insert or update on public.paper_quizzes
for each row execute function private.paper_quiz_guard();

create or replace function private.paper_sheet_guard() returns trigger
language plpgsql set search_path = '' as $$
declare v_quiz public.paper_quizzes;
begin
  select * into v_quiz from public.paper_quizzes where id = new.quiz_id;
  if jsonb_array_length(v_quiz.questions) = 0 then
    raise exception 'PAPER_QUIZ_EMPTY' using errcode = '22023';
  end if;
  if not exists (select 1 from public.paper_students st where st.id = new.student_id and st.class_id = v_quiz.class_id) then
    raise exception 'PAPER_STUDENT_NOT_IN_CLASS' using errcode = '22023';
  end if;
  new.layout := private.paper_question_layout(v_quiz.questions);
  return new;
end $$;
create trigger paper_sheet_guard before insert on public.paper_sheets
for each row execute function private.paper_sheet_guard();

create or replace function private.paper_result_guard() returns trigger
language plpgsql set search_path = '' as $$
declare v_layout jsonb;
begin
  select private.paper_question_layout(q.questions) into v_layout from public.paper_quizzes q where q.id = new.quiz_id;
  if jsonb_typeof(new.answers) <> 'array' or jsonb_array_length(new.answers) <> jsonb_array_length(v_layout)
     or exists (
       select 1 from jsonb_array_elements(new.answers) with ordinality a(v, ord)
       where not (jsonb_typeof(a.v) = 'null'
                  or (jsonb_typeof(a.v) = 'number' and (a.v #>> '{}')::int between 0 and (v_layout->>(a.ord::int - 1))::int - 1))
     ) then
    raise exception 'PAPER_ANSWERS_INVALID' using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger paper_result_guard before insert or update on public.paper_results
for each row execute function private.paper_result_guard();

create or replace function private.paper_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger paper_profiles_touch before update on public.paper_profiles
for each row execute function private.paper_touch_updated_at();

-- Size guards: a free tool still needs ceilings against abuse.
create or replace function private.paper_limits() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(new);
begin
  -- Read fields through jsonb: one function serves three tables with different columns.
  if tg_table_name = 'paper_classes' then
    if (select count(*) from public.paper_classes where owner_id = (v_row->>'owner_id')::uuid) >= 60 then
      raise exception 'PAPER_LIMIT_CLASSES' using errcode = '22023';
    end if;
  elsif tg_table_name = 'paper_students' then
    if (select count(*) from public.paper_students where class_id = (v_row->>'class_id')::uuid and removed_at is null) >= 200 then
      raise exception 'PAPER_LIMIT_STUDENTS' using errcode = '22023';
    end if;
  elsif tg_table_name = 'paper_quizzes' then
    if (select count(*) from public.paper_quizzes where owner_id = (v_row->>'owner_id')::uuid) >= 2000 then
      raise exception 'PAPER_LIMIT_QUIZZES' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
create trigger paper_classes_limit before insert on public.paper_classes for each row execute function private.paper_limits();
create trigger paper_students_limit before insert on public.paper_students for each row execute function private.paper_limits();
create trigger paper_quizzes_limit before insert on public.paper_quizzes for each row execute function private.paper_limits();

-- Access: each teacher sees and changes only their own rows. -------------------------------

alter table public.paper_profiles enable row level security;
alter table public.paper_classes enable row level security;
alter table public.paper_students enable row level security;
alter table public.paper_quizzes enable row level security;
alter table public.paper_sheets enable row level security;
alter table public.paper_results enable row level security;

revoke all on public.paper_profiles, public.paper_classes, public.paper_students,
  public.paper_quizzes, public.paper_sheets, public.paper_results from public, anon, authenticated;
grant select, insert, update, delete on public.paper_profiles, public.paper_classes, public.paper_students,
  public.paper_quizzes, public.paper_results to authenticated;
-- Sheets are never edited: printing creates them, the quiz or student deletion removes them.
grant select, insert, delete on public.paper_sheets to authenticated;

create policy paper_profiles_own on public.paper_profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy paper_classes_own on public.paper_classes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy paper_students_own on public.paper_students for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy paper_quizzes_own on public.paper_quizzes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy paper_sheets_own on public.paper_sheets for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy paper_results_own on public.paper_results for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- School logos: one small public image per teacher, in a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('paper-logos', 'paper-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy paper_logos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'paper-logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy paper_logos_update on storage.objects for update to authenticated
  using (bucket_id = 'paper-logos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'paper-logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy paper_logos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'paper-logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
