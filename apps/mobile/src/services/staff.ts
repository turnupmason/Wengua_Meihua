/**
 * 内部会员（2026-12-04，用户：「我们可以内部弄几个内测号，而且我作为 CEO 可以自己生成，就是永久享受
 * 会员，给我自己亲人之类的」）。
 *
 * The server keeps who may give it (public.staff, set once in the SQL Editor) and who has it
 * (public.comp_members); every change goes through its functions, which check the caller is staff
 * (supabase/migrations/20261204100000_comp_and_tutorial.sql). Nothing here is trusted by the server:
 * reading_access() and the almanac look the membership up themselves.
 */
import { useEffect, useState } from 'react';
import { accountsReady, supabase } from './cloud';
import type { ServerState } from '../domain/membership';

/** What a permanent membership is kept as on the device: yearly, running until the end of time. */
export const PERMANENT_UNTIL = '9999-12-31T00:00:00.000Z';

export interface CompMember {
  userId: string;
  /** The account's email, phone or id, as the server knows it. */
  account: string;
  note: string | null;
  grantedAt: string;
}

export type GrantResult = { ok: true; account: string } | { ok: false; error: 'not-found' | 'guest' | 'failed' };

/** Whether the signed-in account may give 内部会员. False wherever accounts are not set up. */
export async function isStaff(): Promise<boolean> {
  if (!accountsReady()) return false;
  try {
    const { data, error } = await (await supabase()).rpc('is_staff');
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Whether the signed-in account has 内部会员 (its own row is the only one it can read). */
export async function hasComp(): Promise<boolean> {
  if (!accountsReady()) return false;
  try {
    const { data, error } = await (await supabase()).from('comp_members').select('user_id').limit(1);
    return !error && !!data?.length;
  } catch {
    return false;
  }
}

/** The store's state, with 内部会员 laid over it when the account has it. */
export async function withComp(state: ServerState): Promise<ServerState> {
  return (await hasComp()) ? { ...state, plan: 'yearly', expiresAt: PERMANENT_UNTIL, permanent: true } : { ...state, permanent: false };
}

/** The signed-in account's full id (the 设置 page shows only its short form). */
export async function ownId(): Promise<string | null> {
  try {
    const { data } = await (await supabase()).auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function listComp(): Promise<CompMember[]> {
  const { data, error } = await (await supabase()).rpc('comp_list');
  if (error) throw error;
  return ((data ?? []) as { user_id: string; account: string; note: string | null; granted_at: string }[]).map((r) => ({
    userId: r.user_id,
    account: r.account,
    note: r.note,
    grantedAt: r.granted_at,
  }));
}

/** Gives 内部会员 to an account named by its email, phone number or id. */
export async function grantComp(account: string, note: string): Promise<GrantResult> {
  try {
    const { data, error } = await (await supabase()).rpc('comp_grant', { p_account: account.trim(), p_note: note.trim() || null });
    if (error || !data) return { ok: false, error: 'failed' };
    const r = data as { ok: boolean; account?: string; error?: string };
    if (r.ok) return { ok: true, account: r.account ?? account };
    return { ok: false, error: r.error === 'guest' ? 'guest' : r.error === 'not-found' ? 'not-found' : 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
}

export async function revokeComp(userId: string): Promise<boolean> {
  try {
    const { error } = await (await supabase()).rpc('comp_revoke', { p_user: userId });
    return !error;
  } catch {
    return false;
  }
}

/** isStaff() for a page, asked again when the account changes. */
export function useStaff(accountId: string | null | undefined): boolean {
  const [staff, setStaff] = useState(false);
  useEffect(() => {
    let live = true;
    setStaff(false);
    if (accountId) void isStaff().then((s) => live && setStaff(s));
    return () => {
      live = false;
    };
  }, [accountId]);
  return staff;
}
