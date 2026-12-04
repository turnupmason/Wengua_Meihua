-- 2026-12-04，用户：
--   「不要弄一个内部会员在设置里，直接在邮箱登录里点注册，我提前注册好几个内部号，他们可以直接用邮箱、
--    密码登录就行。这个邮箱不用是真实存在的邮箱。服务器知道就行。」
--   「新手教学起的卦不占免费第一次。」
--
-- 一、内部号（永久会员）：登录卡「邮箱 › 密码登录 › 内部注册」，填邮箱（可以是不存在的）、密码和内部码，
--     由 edge function register-internal 建好账号（已确认，不发邮件）并记进 public.comp_members。
--     内部码是 Supabase 的密钥 INTERNAL_SIGNUP_CODE，只在后台设置，不写进代码。
--     内部号按年度会员的规矩：每天 5 卦，全文可读，黄历择日可用；永不到期。
--     收回：Supabase → Table Editor → comp_members 删掉那一行（或 Authentication → Users 删掉账号）。
--     已有的真实账号也想给永久会员：SQL Editor 里
--       insert into public.comp_members (user_id, note) select id, '家人' from auth.users where email = '对方邮箱';
-- 二、新手引导里起的那一卦：每个账号一次，不计入当天的次数，也不占「第一卦送详断」。
--
-- 在 20261204000000_user_profile.sql 之后运行（npx supabase db push）。重复运行无妨。

-- ---------------------------------------------------------------- 一、内部号

create table if not exists public.comp_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text check (note is null or char_length(note) <= 40),
  granted_at timestamptz not null default now()
);

alter table public.comp_members enable row level security;
-- 本人只能看到自己那一行（App 据此显示「永久会员」）；增删只在服务端（register-internal、SQL Editor）。
drop policy if exists "read own comp" on public.comp_members;
create policy "read own comp" on public.comp_members for select to authenticated using (auth.uid() = user_id);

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
