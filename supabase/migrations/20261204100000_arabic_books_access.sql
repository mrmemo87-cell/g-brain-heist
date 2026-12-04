-- «العربية للأطفال» book library: any signed-in account may ask for access;
-- only a superadmin can approve. PDFs live in a private bucket and are read
-- through short-lived signed URLs, which storage only issues to approved users.

create table if not exists public.arabic_book_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text check (note is null or char_length(note) <= 500),
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

alter table public.arabic_book_access enable row level security;
revoke all on public.arabic_book_access from anon, authenticated;
grant select on public.arabic_book_access to authenticated;

drop policy if exists arabic_book_access_own_select on public.arabic_book_access;
create policy arabic_book_access_own_select on public.arabic_book_access
  for select to authenticated
  using (user_id = auth.uid() or public.is_superadmin());

create or replace function public.has_arabic_book_access(p_user_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_superadmin(coalesce(p_user_id, auth.uid()))
      or exists (
        select 1 from public.arabic_book_access a
        where a.user_id = coalesce(p_user_id, auth.uid()) and a.status = 'approved'
      );
$$;
revoke all on function public.has_arabic_book_access(uuid) from public, anon, authenticated, service_role;
grant execute on function public.has_arabic_book_access(uuid) to authenticated;

-- Caller asks for access (or asks again after a rejection). Approved rows are left alone.
create or replace function public.request_arabic_book_access(p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'Sign in first.' using errcode = '28000';
  end if;
  insert into public.arabic_book_access (user_id, status, note)
  values (v_uid, 'pending', nullif(left(btrim(coalesce(p_note, '')), 500), ''))
  on conflict (user_id) do update
    set status = case when public.arabic_book_access.status = 'approved' then 'approved' else 'pending' end,
        note = coalesce(excluded.note, public.arabic_book_access.note),
        requested_at = case when public.arabic_book_access.status = 'approved' then public.arabic_book_access.requested_at else now() end
  returning status into v_status;
  return v_status;
end;
$$;
revoke all on function public.request_arabic_book_access(text) from public, anon, authenticated, service_role;
grant execute on function public.request_arabic_book_access(text) to authenticated;

create or replace function public.superadmin_list_arabic_book_access(p_status text default 'pending')
returns table (
  user_id uuid, status text, note text, review_note text, requested_at timestamptz, reviewed_at timestamptz,
  full_name text, username text, email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_superadmin() then
    raise exception 'Superadmin only.' using errcode = '42501';
  end if;
  return query
    select a.user_id, a.status, a.note, a.review_note, a.requested_at, a.reviewed_at,
           u.full_name::text, u.username::text, coalesce(u.email, au.email)::text
    from public.arabic_book_access a
    left join public.users u on u.id = a.user_id
    left join auth.users au on au.id = a.user_id
    where p_status = 'all' or a.status = p_status
    order by a.requested_at desc
    limit 500;
end;
$$;
revoke all on function public.superadmin_list_arabic_book_access(text) from public, anon, authenticated, service_role;
grant execute on function public.superadmin_list_arabic_book_access(text) to authenticated;

create or replace function public.superadmin_decide_arabic_book_access(p_user_id uuid, p_decision text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_superadmin() then
    raise exception 'Superadmin only.' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected', 'pending') then
    raise exception 'Unknown decision.' using errcode = '22023';
  end if;
  update public.arabic_book_access
     set status = p_decision,
         review_note = nullif(left(btrim(coalesce(p_note, '')), 1000), ''),
         reviewed_at = now(),
         reviewed_by = auth.uid()
   where user_id = p_user_id;
  if not found then
    raise exception 'Request not found.' using errcode = 'P0002';
  end if;
  return p_decision;
end;
$$;
revoke all on function public.superadmin_decide_arabic_book_access(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.superadmin_decide_arabic_book_access(uuid, text, text) to authenticated;

-- Private bucket. Uploads happen with the service role only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arabic-books', 'arabic-books', false, 104857600, array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do update set public = false;

drop policy if exists arabic_books_approved_read on storage.objects;
create policy arabic_books_approved_read on storage.objects
  for select to authenticated
  using (bucket_id = 'arabic-books' and public.has_arabic_book_access());
