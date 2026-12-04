-- 2026-12-04，用户：
--   「我们可以内部弄几个内测号，而且我作为 CEO 可以自己生成，就是永久享受会员，给我自己亲人之类的。」
--   「新手教学起的卦不占免费第一次。」
--
-- 一、内部会员（永久）：public.staff 里的人（CEO）可在 App「设置 › 内部会员」里按邮箱或手机号给
--     账号开永久会员、随时收回。永久会员按年度会员的规矩：每天 5 卦，全文可读。
--     第一次用之前，在 Supabase → SQL Editor 里把自己加进 staff（把邮箱换成自己登录用的那个）：
--       insert into public.staff (user_id) select id from auth.users where email = '你的登录邮箱';
--     用手机号登录的，把 email = '…' 换成 phone = '1xxxxxxxxxx'（不带 +，Supabase 里存的样子）。
-- 二、新手引导里起的那一卦：每个账号一次，不计入当天的次数，也不占「第一卦送详断」。
--
-- 在 20261204000000_user_profile.sql 之后运行（npx supabase db push）。重复运行无妨。

-- ---------------------------------------------------------------- 一、内部会员

create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.comp_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text check (note is null or char_length(note) <= 40),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now()
);

alter table public.staff enable row level security;
alter table public.comp_members enable row level security;
-- 本人只能看到自己那一行（App 据此显示「永久会员」）；增删只经下面的函数。
drop policy if exists "read own comp" on public.comp_members;
create policy "read own comp" on public.comp_members for select to authenticated using (auth.uid() = user_id);
drop policy if exists "read own staff" on public.staff;
create policy "read own staff" on public.staff for select to authenticated using (auth.uid() = user_id);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

-- 列出所有内部会员（只有 staff 能用）。
create or replace function public.comp_list()
returns table (user_id uuid, account text, note text, granted_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not exists (select 1 from public.staff s where s.user_id = auth.uid()) then
    raise exception 'not staff' using errcode = '42501';
  end if;
  return query
    select c.user_id, coalesce(u.email, nullif(u.phone, ''), c.user_id::text)::text, c.note, c.granted_at
    from public.comp_members c join auth.users u on u.id = c.user_id
    order by c.granted_at desc;
end
$$;

-- 按邮箱、手机号或账号 ID 开永久会员。返回 { ok, account } 或 { ok: false, error: 'not-found' | 'guest' }。
create or replace function public.comp_grant(p_account text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  a text := btrim(coalesce(p_account, ''));
  digits text := regexp_replace(a, '[^0-9]', '', 'g');
  target auth.users%rowtype;
begin
  if not exists (select 1 from public.staff s where s.user_id = auth.uid()) then
    raise exception 'not staff' using errcode = '42501';
  end if;
  if a = '' or char_length(a) > 120 then
    return jsonb_build_object('ok', false, 'error', 'not-found');
  end if;
  if a ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into target from auth.users where id = a::uuid;
  elsif position('@' in a) > 0 then
    select * into target from auth.users where lower(email) = lower(a) limit 1;
  elsif char_length(digits) >= 6 then
    -- 手机号：Supabase 存不带 + 的国际号码；只填了国内 11 位的，补 86。
    select * into target from auth.users
      where phone = digits or (char_length(digits) = 11 and phone = '86' || digits)
      limit 1;
  end if;
  if target.id is null then
    return jsonb_build_object('ok', false, 'error', 'not-found');
  end if;
  if coalesce(target.is_anonymous, false) then
    return jsonb_build_object('ok', false, 'error', 'guest');
  end if;
  insert into public.comp_members (user_id, note, granted_by)
    values (target.id, nullif(left(btrim(coalesce(p_note, '')), 40), ''), auth.uid())
    on conflict (user_id) do update set note = excluded.note, granted_by = excluded.granted_by;
  return jsonb_build_object('ok', true, 'account', coalesce(target.email, nullif(target.phone, ''), target.id::text));
end
$$;

create or replace function public.comp_revoke(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.staff s where s.user_id = auth.uid()) then
    raise exception 'not staff' using errcode = '42501';
  end if;
  delete from public.comp_members where user_id = p_user;
  return found;
end
$$;

revoke all on function public.is_staff() from public, anon;
revoke all on function public.comp_list() from public, anon;
revoke all on function public.comp_grant(text, text) from public, anon;
revoke all on function public.comp_revoke(uuid) from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.comp_list() to authenticated;
grant execute on function public.comp_grant(text, text) to authenticated;
grant execute on function public.comp_revoke(uuid) to authenticated;

-- ---------------------------------------------------------------- 二、新手引导那一卦

alter table public.casts add column if not exists tutorial boolean not null default false;
create unique index if not exists casts_one_tutorial on public.casts (user_id) where tutorial;

-- 多了 p_tutorial：旧的四个参数的版本删掉，免得同名两个版本让调用分不清（不带 p_tutorial 的调用照旧可用）。
drop function if exists public.reading_access(text, jsonb, date, boolean);

create or replace function public.reading_access(p_cast_id text, p_request jsonb, p_local_day date, p_ready boolean, p_tutorial boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  guest boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  member boolean;
  yearly boolean;
  practice boolean;
  day date;
  limit_today integer;
  existing public.casts%rowtype;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if p_cast_id is null or char_length(p_cast_id) not between 1 and 80 or p_request is null then
    return jsonb_build_object('access', 'mismatch');
  end if;
  perform pg_advisory_xact_lock(hashtext('reading:' || uid::text));

  -- At most 60 lookups an hour and 200 a day per account.
  delete from public.reading_requests where user_id = uid and at < now() - interval '1 day';
  if (select count(*) from public.reading_requests where user_id = uid and at > now() - interval '1 hour') >= 60
     or (select count(*) from public.reading_requests where user_id = uid) >= 200 then
    return jsonb_build_object('access', 'busy');
  end if;
  insert into public.reading_requests (user_id) values (uid);

  -- Members: the yearly plan and 内部会员 (permanent) 5 a day; the monthly plan, and every signed-in,
  -- non-guest account for its first 3 days, 3 a day.
  yearly := exists (select 1 from public.memberships where user_id = uid and expires_at > now() and product_id = 'wengua.member.yearly')
    or exists (select 1 from public.comp_members where user_id = uid);
  member := yearly
    or exists (select 1 from public.memberships where user_id = uid and expires_at > now())
    or (not guest and exists (select 1 from auth.users u where u.id = uid and u.created_at > now() - interval '3 days'));

  select * into existing from public.casts where user_id = uid and cast_id = p_cast_id;
  if found then
    if existing.request <> p_request then
      return jsonb_build_object('access', 'mismatch');
    end if;
  else
    if not p_ready then
      return jsonb_build_object('access', 'none');
    end if;
    if p_local_day is null or p_local_day > current_date + 1 then
      return jsonb_build_object('access', 'mismatch');
    end if;
    day := greatest(p_local_day, current_date - 1);
    -- 新手引导那一卦，每个账号一次，不计次数。
    practice := coalesce(p_tutorial, false) and not exists (select 1 from public.casts c where c.user_id = uid and c.tutorial);
    if not practice then
      limit_today := case when yearly then 5 when member then 3 else 1 end;
      if (select count(*) from public.casts c where c.user_id = uid and c.local_day = day and not c.tutorial) >= limit_today then
        return jsonb_build_object('access', 'limit', 'limit', limit_today);
      end if;
    end if;
    insert into public.casts (user_id, cast_id, request, local_day, tutorial) values (uid, p_cast_id, p_request, day, practice)
      returning * into existing;
  end if;

  if member then
    return jsonb_build_object('access', 'full', 'reason', 'member');
  end if;
  if exists (select 1 from public.unlocks where user_id = uid and cast_id = p_cast_id) then
    return jsonb_build_object('access', 'full', 'reason', 'unlock');
  end if;
  if existing.gift then
    return jsonb_build_object('access', 'full', 'reason', 'gift');
  end if;
  -- A newcomer who signed in (not a guest) reads one written reading in full, once; the 新手引导's cast
  -- does not use it.
  if not guest and not existing.tutorial and not exists (select 1 from public.casts where user_id = uid and gift) then
    update public.casts set gift = true where user_id = uid and cast_id = p_cast_id;
    return jsonb_build_object('access', 'full', 'reason', 'gift');
  end if;
  return jsonb_build_object('access', 'brief');
end
$$;
revoke all on function public.reading_access(text, jsonb, date, boolean, boolean) from public, anon;
grant execute on function public.reading_access(text, jsonb, date, boolean, boolean) to authenticated;
