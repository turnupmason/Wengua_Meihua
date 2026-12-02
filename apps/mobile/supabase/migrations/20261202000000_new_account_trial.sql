-- Plans and daily casts (2026-12-02, the user's direction; 「一事不二占，无事不乱占」):
--   free: 1 new cast a day, the 简断 (a single reading opens in full for $1.99, or a 5-reading 香火包 for $7.99);
--   monthly member ($14.99, first month $4.99 for new subscribers): 3 new casts a day, in full;
--   yearly member ($69.99, no trial): 5 new casts a day, in full;
--   a new signed-in (not guest) account: 3 days as a monthly member, no card, nothing renews.
-- Only a new cast counts: opening a cast already made (问事录, 复盘) never does.
-- Run in the Supabase SQL Editor after 20261118000000_readings.sql. Re-running is safe.

-- Which subscription a membership is (claim-purchases writes it), for the yearly plan's 5 a day.
alter table public.memberships add column if not exists product_id text;

create or replace function public.reading_access(p_cast_id text, p_request jsonb, p_local_day date, p_ready boolean)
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

  -- Members, and every signed-in, non-guest account for its first 3 days (as a monthly member).
  yearly := exists (select 1 from public.memberships where user_id = uid and expires_at > now() and product_id = 'wengua.member.yearly');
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
    -- The device's own day of the cast; a day long past (a cast whose 断语 was written later)
    -- counts as yesterday, a day ahead is refused.
    if p_local_day is null or p_local_day > current_date + 1 then
      return jsonb_build_object('access', 'mismatch');
    end if;
    day := greatest(p_local_day, current_date - 1);
    -- New casts a day: yearly 5, monthly (and a new account's 3 days) 3, free 1.
    limit_today := case when yearly then 5 when member then 3 else 1 end;
    if (select count(*) from public.casts where user_id = uid and local_day = day) >= limit_today then
      return jsonb_build_object('access', 'limit', 'limit', limit_today);
    end if;
    insert into public.casts (user_id, cast_id, request, local_day) values (uid, p_cast_id, p_request, day)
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
  -- A newcomer who signed in (not a guest) reads one written reading in full, once.
  if not guest and not exists (select 1 from public.casts where user_id = uid and gift) then
    update public.casts set gift = true where user_id = uid and cast_id = p_cast_id;
    return jsonb_build_object('access', 'full', 'reason', 'gift');
  end if;
  return jsonb_build_object('access', 'brief');
end
$$;
revoke all on function public.reading_access(text, jsonb, date, boolean) from public, anon;
grant execute on function public.reading_access(text, jsonb, date, boolean) to authenticated;
