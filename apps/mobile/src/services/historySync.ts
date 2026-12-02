/**
 * 问事录 from the account (2026-12-02). Every cast given a written 断语 is kept on the server under
 * the account (public.casts, readable only by its owner). After signing in, on this or another
 * device, the casts missing here are made into records (domain/cast restoredCast) and saved to
 * this device's 问事录. Nothing here charges a reading: a restored record asks for its 断语 when it
 * is opened, with its own cast id, which the server already knows.
 */
import { accountsReady, supabase } from './cloud';
import type { RemoteCast } from '../domain/cast';

interface Row {
  cast_id: string;
  request: RemoteCast['request'];
  created_at: string;
}

/** The account's casts, newest first (none when not signed in or accounts are not configured). */
export async function accountCasts(limit = 500): Promise<RemoteCast[]> {
  if (!accountsReady()) return [];
  const sb = await supabase();
  const { data: session } = await sb.auth.getSession();
  if (!session.session) return [];
  const { data, error } = await sb.from('casts').select('cast_id, request, created_at').order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return ((data ?? []) as Row[]).map((r) => ({ castId: r.cast_id, createdAt: r.created_at, request: r.request }));
}
