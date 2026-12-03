-- 问事录、收藏与笔记、应期回访都随账号存在服务器上（2026-12-03，用户：要保证数据安全，东西都在服务器上）。
-- 手机丢了、换了、删了 App，登录同一账号就全部回来。每一行只有本人读写（行级安全），删除账号时一并删除。
-- Supabase 存储本身加密，传输走 HTTPS。

-- 每一次起卦的完整记录（所问之事、卦象、当时的断语与应期），一卦一行。
create table if not exists public.user_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  cast_id text not null check (char_length(cast_id) between 1 and 80),
  record jsonb not null check (octet_length(record::text) < 200000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, cast_id)
);
create index if not exists user_records_user_updated on public.user_records (user_id, updated_at desc);

-- 卦册（收藏与笔记）、应期回访：各是一份，按名字存。
create table if not exists public.user_kv (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (key in ('journal', 'followups')),
  value jsonb not null check (octet_length(value::text) < 2000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_records enable row level security;
alter table public.user_kv enable row level security;

drop policy if exists "own records" on public.user_records;
create policy "own records" on public.user_records for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own kv" on public.user_kv;
create policy "own kv" on public.user_kv for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.user_records to authenticated;
grant select, insert, update, delete on public.user_kv to authenticated;
