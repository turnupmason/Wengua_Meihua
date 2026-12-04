-- 内部号（2026-12-04，用户给定）：wengua_insider_1@wengualabs.com … wengua_insider_5@wengualabs.com，
-- 密码由 CEO 定（不写在仓库里）。登录卡「邮箱 › 用密码登录」直接登录；邮箱不必真实存在，不发任何邮件。
-- 这里只存密码的 bcrypt 散列（与 Supabase 自己存的格式相同），不存明文。
-- 五个号都是永久会员（public.comp_members，按年度会员的权益）。
--
-- 改密码：Supabase → Authentication → Users → 点该账号 → Reset password / 或删掉重建。
-- 收回会员：Table Editor → comp_members 删掉那一行。
-- 在 20261204100000_comp_and_tutorial.sql 之后运行（npx supabase db push）。已存在的账号不动，重复运行无妨。

do $$
declare
  r record;
  uid uuid;
  addr text;
begin
  for r in select * from (values
    (1, '$2a$10$4X6PWHWQ0TFc8lt4DnCxN.46qpwUK6BdJMhGArASV1RrNET7DLwvq'),
    (2, '$2a$10$JgcAEB40yMgG2Tvzngjk0.n2gD56kYJoEUlD0VzORAYldtRm1IHB6'),
    (3, '$2a$10$VdoJ1ZMEiJwssAD2yFYS.u5/J3bZEBGdMqWRLavo4giMNxTFqY7k.'),
    (4, '$2a$10$0b7ZZXP/FPuBdWj67Dhlie3IVBHgrdVTFEl3JR.qqAfhT4CDz/JrG'),
    (5, '$2a$10$9ALvFKwy5DN7VzO3MG1SH.MtF6HPzHzph75pgK27VGLm5OxZ/y1AC')
  ) as v(n, hash)
  loop
    addr := 'wengua_insider_' || r.n || '@wengualabs.com';
    select id into uid from auth.users where lower(email) = addr;
    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      ) values (
        '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', addr, r.hash, now(),
        jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
        jsonb_build_object('full_name', '内测' || r.n),
        now(), now(), '', '', '', ''
      );
      insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', addr, 'email_verified', true), 'email', now(), now(), now());
    end if;
    insert into public.comp_members (user_id, note) values (uid, '内测' || r.n)
      on conflict (user_id) do nothing;
  end loop;
end
$$;
