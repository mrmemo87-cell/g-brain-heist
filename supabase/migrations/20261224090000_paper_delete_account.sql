-- Brains Heist Paper: a teacher can delete their own account from inside Paper.
--
-- Everything Paper holds for the teacher goes at once: profile, classes, student names, quizzes,
-- printed sheets and marks. The sign-in itself is deleted too when Paper is all it was used for.
-- A sign-in that also carries a school, IELTS or game account is kept (only its Paper data goes),
-- and the reply says so, so the screen can point to the full account deletion page.

-- Lets a teacher list their own logo files, so the app can remove them before the account goes.
create policy paper_logos_select_own on storage.objects for select to authenticated
  using (bucket_id = 'paper-logos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.paper_delete_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_only_paper boolean;
  v_account_deleted boolean := false;
begin
  if v_uid is null then
    raise exception 'PAPER_SIGN_IN_REQUIRED' using errcode = '28000';
  end if;

  -- Classes carry their students, quizzes, sheets and marks with them.
  delete from public.paper_classes where owner_id = v_uid;
  delete from public.paper_profiles where user_id = v_uid;

  -- "Only Paper" means the sign-in was never set up or used anywhere else in Brains Heist.
  select not exists (select 1 from public.users u
                     where u.id = v_uid and (u.needs_setup is not true or u.school_id is not null or u.role <> 'student'))
     and not exists (select 1 from public.ielts_users where id = v_uid)
     and not exists (select 1 from public.ielts_memberships where user_id = v_uid)
     and not exists (select 1 from public.ielts_prime_subscriptions where user_id = v_uid)
     and not exists (select 1 from public.ielts_manual_payments where user_id = v_uid)
     and not exists (select 1 from public.ielts_course_progress where user_id = v_uid)
     and not exists (select 1 from public.brains_heist_memberships where user_id = v_uid)
     and not exists (select 1 from public.guardian_accounts where user_id = v_uid)
     and not exists (select 1 from public.admin_roles where user_id = v_uid)
     and not exists (select 1 from public.arabic_book_access where user_id = v_uid)
     and not exists (select 1 from public.school_members where user_id = v_uid)
     and not exists (select 1 from public.superadmins where user_id = v_uid)
     and not exists (select 1 from public.teachers where user_id = v_uid)
     and not exists (select 1 from public.class_students where student_id = v_uid)
     and not exists (select 1 from public.attempts where user_id = v_uid)
     and not exists (select 1 from public.question_attempts where student_id = v_uid)
     and not exists (select 1 from public.shop_purchases where user_id = v_uid)
     and not exists (select 1 from public.brains_master_purchases where user_id = v_uid)
    into v_only_paper;

  if v_only_paper then
    begin
      delete from public.users where id = v_uid;
      delete from auth.users where id = v_uid;
      v_account_deleted := true;
    exception when others then
      -- Something else still points at this sign-in: keep it rather than break that record.
      v_account_deleted := false;
    end;
  end if;

  return jsonb_build_object('paper_deleted', true, 'account_deleted', v_account_deleted);
end
$$;

revoke all on function public.paper_delete_account() from public, anon;
grant execute on function public.paper_delete_account() to authenticated;

comment on function public.paper_delete_account() is
  'Brains Heist Paper: deletes the caller''s Paper data, and the sign-in itself when it was used for nothing else.';
