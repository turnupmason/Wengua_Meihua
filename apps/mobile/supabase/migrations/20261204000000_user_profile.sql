-- 头像与名字随账号（2026-12-03，用户：要能上传自己的头像、改名字）。
-- 存在 user_kv 里，key = 'profile'，值是 { name, avatar（240×240 的 JPEG，data URL）, at }。
-- 只有本人读写（沿用 user_kv 的行级安全）；删除账号时一并删除。
alter table public.user_kv drop constraint if exists user_kv_key_check;
alter table public.user_kv add constraint user_kv_key_check check (key in ('journal', 'followups', 'profile'));
