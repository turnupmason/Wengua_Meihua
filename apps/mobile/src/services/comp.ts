/**
 * 内部号（2026-12-04，用户：「我提前注册好几个内部号，他们可以直接用邮箱、密码登录就行。这个邮箱
 * 不用是真实存在的邮箱。服务器知道就行」）。
 *
 * The five internal accounts (wengua_insider_1…5@wengualabs.com) are made on the server by
 * supabase/migrations/20261204110000_insider_accounts.sql and sign in with 邮箱 › 用密码登录; they are
 * listed in public.comp_members. Such an account is a member for good, by the yearly plan's rules;
 * reading_access() and the almanac look it up themselves, so nothing here is
 * trusted by the server. This file only reads it back, to show 「永久会员」.
 */
import { accountsReady, supabase } from './cloud';
import type { ServerState } from '../domain/membership';

/** What a permanent membership is kept as on the device: yearly, running until the end of time. */
export const PERMANENT_UNTIL = '9999-12-31T00:00:00.000Z';

/** Whether the signed-in account is an internal one (its own row is the only one it can read). */
export async function hasComp(): Promise<boolean> {
  if (!accountsReady()) return false;
  try {
    const { data, error } = await (await supabase()).from('comp_members').select('user_id').limit(1);
    return !error && !!data?.length;
  } catch {
    return false;
  }
}

/** The store's state, with the internal membership laid over it when the account has it. */
export async function withComp(state: ServerState): Promise<ServerState> {
  return (await hasComp()) ? { ...state, plan: 'yearly', expiresAt: PERMANENT_UNTIL, permanent: true } : { ...state, permanent: false };
}
