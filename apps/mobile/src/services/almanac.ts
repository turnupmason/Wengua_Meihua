/**
 * 黄历从服务器取（2026-12-03，用户定：黄历推算全部挪到服务器）。择日规则与《玉匣记》原文不随网页或 App 下发：
 * 撕页与月历免费、不用登录；选事择日与依据原文要会员，由服务器查会员资格（server/almanac.ts）。
 * 同一请求只问一次（按日期结果固定）；失败的不记，下次再问。
 */
import { accountsReady, supabase } from './cloud';
import { apiBase } from './readings';
import type { AlmanacBasisAnswer, AlmanacCellData, AlmanacEventAnswer, AlmanacLeafData, Couple, EventId } from '../domain/almanacShared';

/** 会员内容取不到的原因：不是会员，或还没登录。 */
export class AlmanacLocked extends Error {
  constructor(readonly reason: 'member' | 'sign-in') {
    super(reason);
  }
}

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
    // 只留最近的几百个。
    if (cache.size > 400) cache.delete(cache.keys().next().value!);
  }
  return p;
}

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`);
  if (!res.ok) throw new Error(`almanac ${res.status}`);
  return (await res.json()) as T;
}

const LEAF_KEY = 'wengua.almanac.days.v1';
function keptLeaves(): Record<string, AlmanacLeafData> {
  try {
    return JSON.parse(localStorage.getItem(LEAF_KEY) || '{}') as Record<string, AlmanacLeafData>;
  } catch {
    return {};
  }
}

/**
 * 某一天的撕页，这台设备上存过的就立即给（按日期结果固定）。首页的「今日黄历」因此一打开就在，不等
 * 服务器（2026-12-03，用户：有些地方第一时间没加载出来）。只留最近十来天。
 */
export function peekLeaf(date: string): AlmanacLeafData | null {
  return keptLeaves()[date] ?? null;
}

export const fetchLeaf = (date: string) =>
  once(`day:${date}`, async () => {
    const kept = peekLeaf(date);
    if (kept) return kept;
    const leaf = await getJSON<AlmanacLeafData>(`/api/almanac/day?d=${date}`);
    try {
      const all = { ...keptLeaves(), [date]: leaf };
      const days = Object.keys(all).sort().slice(-12);
      localStorage.setItem(LEAF_KEY, JSON.stringify(Object.fromEntries(days.map((d) => [d, all[d]]))));
    } catch {
      /* only a convenience */
    }
    return leaf;
  });
export const fetchMonth = (month: string) => once(`month:${month}`, () => getJSON<{ cells: AlmanacCellData[] }>(`/api/almanac/month?m=${month}`).then((x) => x.cells));

/** 当前登录账号的令牌（游客也算登录，只是不是会员）；没登录则无。 */
async function token(): Promise<string | null> {
  if (!accountsReady()) return null;
  const { data } = await (await supabase()).auth.getSession();
  return data.session?.access_token ?? null;
}

/** 会员资格变了（开通、登出）时清掉会员内容。 */
export function forgetMemberAlmanac() {
  for (const k of [...cache.keys()]) if (k.startsWith('m:')) cache.delete(k);
}

async function post<T>(body: object): Promise<T> {
  const send = async () => {
    const auth = await token();
    return fetch(`${apiBase()}/api/almanac`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
      body: JSON.stringify(body),
    });
  };
  let res = await send();
  if (res.status === 401 && accountsReady()) {
    await (await supabase()).auth.refreshSession().catch(() => undefined);
    res = await send();
  }
  if (res.status === 401) throw new AlmanacLocked('sign-in');
  if (res.status === 403) throw new AlmanacLocked('member');
  if (!res.ok) throw new Error(`almanac ${res.status}`);
  return (await res.json()) as T;
}

const coupleKey = (c?: Couple) => (c ? `${c.bride}${c.groom}` : '');

export const fetchEvent = (month: string, event: EventId, couple?: Couple) =>
  once(`m:event:${month}:${event}:${coupleKey(couple)}`, () => post<AlmanacEventAnswer>({ kind: 'event', month, event, ...(couple ? { couple } : {}) }));

export const fetchBasis = (date: string, event?: EventId, couple?: Couple) =>
  once(`m:basis:${date}:${event ?? ''}:${coupleKey(couple)}`, () => post<AlmanacBasisAnswer>({ kind: 'basis', date, ...(event ? { event } : {}), ...(couple ? { couple } : {}) }));
