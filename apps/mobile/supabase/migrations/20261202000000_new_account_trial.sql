-- No daily limit on casting, for everyone (2026-12-02, the user's direction: 「每天可以起无数卦」);
-- the free plan reads the 简断 of every cast, members the whole 断语.
-- New accounts get 3 days of membership (2026-12-02, the user's direction: 「新账号送 3 天会员」).
-- Not an App Store trial: no card, nothing renews. reading_access() counts a signed-in (not guest)
-- account as a member for 3 days after it was created; the App Store subscriptions are unchanged
-- (yearly $69.99 with no trial; monthly $14.99 with a $4.99 first month for new subscribers).
-- Run in the Supabase SQL Editor after 20261118000000_readings.sql. Re-running is safe.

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

  -- Members, and (2026-12-02, the user's direction) every signed-in, non-guest account for its first
  -- 3 days: three readings a day in full, no card and no charge; then the free plan.
  member := exists (select 1 from public.memberships where user_id = uid and expires_at > now())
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
    -- No daily limit (2026-12-02, the user's direction: 「每天可以起无数卦，没有限制」). Only the hourly
    -- and daily lookup caps above remain, against scraping.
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
