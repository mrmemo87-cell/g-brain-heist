-- Free Grade 7 teacher pack (brainsheist.com/teacher-pack).
--
-- A teacher gives a name, an email and a school to download the pack. Those requests are
-- stored here so the owner can follow up. Nothing is readable by anon or signed-in users:
-- the write goes through one RPC called by /api/teacher-pack, the read is superadmin-only.

create table if not exists site_analytics.teacher_pack_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  full_name text not null,
  email text not null,
  school text,
  role text,
  geo_country text,
  geo_city text,
  utm jsonb not null default '{}'::jsonb,
  referrer_host text
);

create index if not exists teacher_pack_requests_created_idx on site_analytics.teacher_pack_requests (created_at desc);
create index if not exists teacher_pack_requests_email_idx on site_analytics.teacher_pack_requests (lower(email), created_at desc);

alter table site_analytics.teacher_pack_requests enable row level security;
revoke all on site_analytics.teacher_pack_requests from public, anon, authenticated;

create or replace function public.rpc_teacher_pack_request(
  p_full_name text,
  p_email text,
  p_school text,
  p_role text,
  p_country text,
  p_city text,
  p_utm jsonb,
  p_referrer_host text
) returns boolean
language plpgsql
security definer
set search_path = public, site_analytics
as $$
declare
  v_name text := left(btrim(coalesce(p_full_name, '')), 120);
  v_email text := lower(left(btrim(coalesce(p_email, '')), 200));
  v_utm jsonb := '{}'::jsonb;
  v_recent int;
begin
  if length(v_name) < 2 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return false;
  end if;

  -- Abuse guards: 3 requests per email per day, 300 requests in total per hour.
  select count(*) into v_recent from site_analytics.teacher_pack_requests
  where lower(email) = v_email and created_at > now() - interval '1 day';
  if v_recent >= 3 then
    return true; -- already have this teacher; the page still lets them download
  end if;
  select count(*) into v_recent from site_analytics.teacher_pack_requests
  where created_at > now() - interval '1 hour';
  if v_recent >= 300 then
    return false;
  end if;

  if jsonb_typeof(p_utm) = 'object' then
    select coalesce(jsonb_object_agg(key, left(value, 120)), '{}'::jsonb) into v_utm
    from jsonb_each_text(p_utm)
    where key in ('utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term');
  end if;

  insert into site_analytics.teacher_pack_requests (full_name, email, school, role, geo_country, geo_city, utm, referrer_host)
  values (
    v_name,
    v_email,
    left(nullif(btrim(p_school), ''), 160),
    left(nullif(btrim(p_role), ''), 60),
    upper(left(nullif(p_country, ''), 2)),
    left(nullif(p_city, ''), 80),
    v_utm,
    left(nullif(lower(p_referrer_host), ''), 120)
  );
  return true;
end;
$$;

revoke all on function public.rpc_teacher_pack_request(text, text, text, text, text, text, jsonb, text) from public;
grant execute on function public.rpc_teacher_pack_request(text, text, text, text, text, text, jsonb, text) to anon, authenticated;

-- Read path: superadmin-only list, newest first.
create or replace function public.rpc_teacher_pack_requests(p_limit int default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, site_analytics
as $$
begin
  if not public.is_superadmin() then
    raise exception 'Platform administrator required.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by r.created_at desc)
    from (
      select id, created_at, full_name, email, school, role, geo_country, geo_city, utm, referrer_host
      from site_analytics.teacher_pack_requests
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 200), 1000))
    ) r
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.rpc_teacher_pack_requests(int) from public, anon;
grant execute on function public.rpc_teacher_pack_requests(int) to authenticated;
