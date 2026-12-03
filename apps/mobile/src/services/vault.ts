/**
 * 随账号保存（2026-12-03，用户：要保证数据安全，东西都在服务器上）。问事录的每一卦、卦册里的收藏与笔记、
 * 应期回访的答复，都随账号存在服务器上（public.user_records、public.user_kv，只有本人读写）。手机丢了、
 * 换了、删了 App，登录同一账号就全部回来。
 *
 * 做法：这三样仍先写进本机（离线照常能用，写入失败照常提示），本模块包住本机存储，写过之后稍等片刻把改动
 * 推上去；登录后先把服务器上的取回来与本机合并，再把本机多出来的推上去。合并只增不丢：一卦以断语更完整
 * 的那份为准，笔记取并集，回访答复取较新的那次；在任一台设备上删掉的卦，服务器记一个删除标记，其他设备
 * 下次同步时一并删掉。
 *
 * 换账号：上一个账号的东西推上去之后，退出时从本机清掉，下一个人登录看不到。游客（匿名账号）退出不清，
 * 正式登录时并入正式账号。推不上去（没网）时不清，留在本机；之后若换了另一个正式账号登录，为了隐私先清掉
 * 本机上属于别人的那份。
 *
 * 出错只记日志，从不打断界面；没有配置账号服务时整块不工作，一切照旧只在本机。
 */
import type { KeyValueStore } from '../domain/storage';
import { accountsReady, supabase } from './cloud';

export const VAULT_KEYS = { history: 'wengua.history.v1', journal: 'wengua.journal.v1', followups: 'wengua.followup.v1' } as const;
const META = 'wengua.vault.v1';
/** The server refuses a record over 200 KB; such a record stays on this device only. */
const MAX_RECORD = 190_000;
const BATCH = 50;

export interface VaultUser {
  id: string;
  anonymous: boolean;
}
export interface RecordRow {
  castId: string;
  record: unknown;
  deleted: boolean;
}
/** What the vault needs from the server (Supabase in the app, a fake in tests). */
export interface VaultClient {
  user(): Promise<VaultUser | null>;
  records(): Promise<RecordRow[]>;
  kv(): Promise<Record<string, unknown>>;
  putRecords(rows: RecordRow[]): Promise<void>;
  putKv(key: 'journal' | 'followups', value: unknown): Promise<void>;
}

interface Meta {
  /** Whose data this device's records are (null: from before accounts, or never synced). */
  owner: string | null;
  anonymous: boolean;
  /** castId → signature of the copy last on the server. */
  pushed: Record<string, string>;
  /** Signatures of the 卦册 and 回访 last on the server. */
  kv: { journal?: string; followups?: string };
  /** castIds in the 卦册 last pushed (to see which were taken out on this device). */
  journalIds: string[];
  /** castId → when it was taken out of the 卦册 (so another device's copy does not bring it back). */
  journalGone: Record<string, string>;
}
const emptyMeta = (): Meta => ({ owner: null, anonymous: false, pushed: {}, kv: {}, journalIds: [], journalGone: {} });

/** A short signature of a JSON value (FNV-1a over its text). */
export function sig(value: unknown): string {
  const s = JSON.stringify(value) ?? '';
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}.${s.length.toString(36)}`;
}

type Rec = { castId: string; createdAt?: string; judgment?: { state?: string; partial?: boolean } };
const isRec = (x: unknown): x is Rec => !!x && typeof x === 'object' && typeof (x as Rec).castId === 'string';
/** How complete a record's 断语 is: still being written < 简断 only < full. */
const rank = (r: Rec) => (r.judgment?.state === 'ready' ? (r.judgment.partial ? 1 : 2) : 0);
const newest = (a: Rec, b: Rec) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''));

type Note = { at: string; text: string };
type Entry = { castId: string; savedAt: string; notes: Note[] };
type Answer = { outcome: string; at: string };
type Follow = { answers: Record<string, Answer>; laterOn?: string };
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const latest = (e: Entry) => [e.savedAt, ...e.notes.map((n) => n.at)].sort().pop() ?? '';

/** 卦册: both sides' entries, notes together, minus those taken out after their last change. */
export function mergeJournal(local: Record<string, Entry>, remote: Record<string, Entry>, gone: Record<string, string>): Record<string, Entry> {
  const out: Record<string, Entry> = {};
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const a = local[id];
    const b = remote[id];
    if (!a && !b) continue;
    const notes = new Map<string, Note>();
    for (const n of [...(a?.notes ?? []), ...(b?.notes ?? [])]) if (n && typeof n.text === 'string') notes.set(`${n.at}\u0000${n.text}`, n);
    const savedAt = [a?.savedAt, b?.savedAt].filter((s): s is string => typeof s === 'string').sort()[0];
    const e: Entry = { castId: id, savedAt, notes: [...notes.values()].sort((x, y) => x.at.localeCompare(y.at)) };
    if (gone[id] && gone[id] >= latest(e)) continue;
    out[id] = e;
  }
  return out;
}

/** 回访: each window's newer answer; 稍后再说 the later day. */
export function mergeFollowups(local: Record<string, Follow>, remote: Record<string, Follow>): Record<string, Follow> {
  const out: Record<string, Follow> = {};
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const a = obj(local[id]) as Partial<Follow>;
    const b = obj(remote[id]) as Partial<Follow>;
    const answers: Record<string, Answer> = { ...obj(b.answers) } as Record<string, Answer>;
    for (const [k, v] of Object.entries(obj(a.answers) as Record<string, Answer>)) if (!answers[k] || String(v?.at) >= String(answers[k]?.at)) answers[k] = v;
    const laterOn = [a.laterOn, b.laterOn].filter((s): s is string => typeof s === 'string').sort().pop();
    out[id] = { answers, ...(laterOn ? { laterOn } : {}) };
  }
  return out;
}

export interface Vault {
  /** This device's storage, with every change to 问事录、卦册、回访 sent on to the account. */
  store: KeyValueStore;
  /** After signing in: brings the account's data here, merges, and sends up what the server lacks. Resolves true when something here changed. */
  sync(): Promise<boolean>;
  /** Sends any change not yet on the server. Resolves false when it could not (offline, signed out). */
  flush(): Promise<boolean>;
  /** Before signing out. A real account's data is sent up and then taken off this device. */
  leave(): Promise<void>;
  /** After the account is deleted: nothing of it stays here. */
  forget(): void;
}

export function createVault(base: KeyValueStore, client: VaultClient | null = accountsReady() ? supabaseVaultClient() : null, delayMs = 1200, now: () => Date = () => new Date()): Vault {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  /** Writes made by the vault itself are not sent back up. */
  let applying = false;

  const readMeta = (): Meta => {
    try {
      return { ...emptyMeta(), ...obj(JSON.parse(base.getItem(META) || '{}')) } as Meta;
    } catch {
      return emptyMeta();
    }
  };
  const writeMeta = (m: Meta) => {
    try {
      base.setItem(META, JSON.stringify(m));
    } catch {
      /* the next sync works it out again */
    }
  };
  const readJSON = <T>(key: string, empty: T): T => {
    try {
      const v = JSON.parse(base.getItem(key) || 'null');
      return v ?? empty;
    } catch {
      return empty;
    }
  };
  const apply = (fn: () => void) => {
    applying = true;
    try {
      fn();
    } finally {
      applying = false;
    }
  };
  /** Runs one server step at a time. */
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => undefined);
    return run;
  };
  const clearLocal = () =>
    apply(() => {
      for (const k of Object.values(VAULT_KEYS)) base.removeItem(k);
      base.removeItem(META);
    });

  /** Sends what changed here since the last push (the caller knows the account is this device's owner). */
  async function push(c: VaultClient, m: Meta): Promise<void> {
    const items = (readJSON<unknown[]>(VAULT_KEYS.history, []) as unknown[]).filter(isRec);
    const here = new Set(items.map((r) => r.castId));
    const rows: RecordRow[] = [];
    const sent: Record<string, string> = {};
    for (const r of items) {
      const s = sig(r);
      if (m.pushed[r.castId] === s) continue;
      if (JSON.stringify(r).length > MAX_RECORD) continue;
      rows.push({ castId: r.castId, record: r, deleted: false });
      sent[r.castId] = s;
    }
    for (const id of Object.keys(m.pushed)) if (!here.has(id) && m.pushed[id] !== 'gone') {
      rows.push({ castId: id, record: {}, deleted: true });
      sent[id] = 'gone';
    }
    for (let i = 0; i < rows.length; i += BATCH) {
      await c.putRecords(rows.slice(i, i + BATCH));
      for (const r of rows.slice(i, i + BATCH)) m.pushed[r.castId] = sent[r.castId];
      writeMeta(m);
    }

    const journal = obj(readJSON(VAULT_KEYS.journal, {})) as Record<string, Entry>;
    const at = now().toISOString();
    for (const id of m.journalIds) if (!journal[id]) m.journalGone[id] = at;
    for (const id of Object.keys(journal)) if (m.journalGone[id] && m.journalGone[id] < latest(journal[id])) delete m.journalGone[id];
    const jv = { entries: journal, gone: m.journalGone };
    const js = sig(jv);
    if (m.kv.journal !== js) {
      await c.putKv('journal', jv);
      m.kv.journal = js;
    }
    m.journalIds = Object.keys(journal);
    writeMeta(m);

    const follow = obj(readJSON(VAULT_KEYS.followups, {}));
    const fs = sig(follow);
    if (m.kv.followups !== fs) {
      await c.putKv('followups', follow);
      m.kv.followups = fs;
      writeMeta(m);
    }
  }

  /** Brings the account's data here and merges it with this device's. */
  async function pull(c: VaultClient, m: Meta): Promise<boolean> {
    const [rows, kv] = await Promise.all([c.records(), c.kv()]);
    let changed = false;
    const items = (readJSON<unknown[]>(VAULT_KEYS.history, []) as unknown[]).filter(isRec);
    const byId = new Map(items.map((r) => [r.castId, r] as const));
    for (const row of rows) {
      const mine = byId.get(row.castId);
      if (row.deleted) {
        if (mine) {
          byId.delete(row.castId);
          changed = true;
        }
        m.pushed[row.castId] = 'gone';
        continue;
      }
      if (!isRec(row.record) || row.record.castId !== row.castId) continue;
      if (!mine || rank(row.record) > rank(mine)) {
        byId.set(row.castId, row.record);
        changed = true;
      }
      // What the server holds; a better copy here is sent up by the push that follows.
      m.pushed[row.castId] = sig(row.record);
    }
    const remoteJ = obj(kv.journal);
    const gone = { ...(obj(remoteJ.gone) as Record<string, string>) };
    for (const [id, t] of Object.entries(m.journalGone)) if (!gone[id] || t > gone[id]) gone[id] = t;
    m.journalGone = gone;
    const localJ = obj(readJSON(VAULT_KEYS.journal, {})) as Record<string, Entry>;
    const journal = mergeJournal(localJ, obj(remoteJ.entries) as Record<string, Entry>, gone);
    const localF = obj(readJSON(VAULT_KEYS.followups, {})) as Record<string, Follow>;
    const follow = mergeFollowups(localF, obj(kv.followups) as Record<string, Follow>);
    m.journalIds = Object.keys(journal);
    // Only what the server already holds counts as pushed; the push after this sends the rest.
    if (kv.journal !== undefined) m.kv.journal = sig({ entries: obj(remoteJ.entries), gone: obj(remoteJ.gone) });
    if (kv.followups !== undefined) m.kv.followups = sig(obj(kv.followups));
    if (sig(journal) !== sig(localJ) || sig(follow) !== sig(localF)) changed = true;
    if (changed)
      apply(() => {
        base.setItem(VAULT_KEYS.history, JSON.stringify([...byId.values()].sort(newest)));
        base.setItem(VAULT_KEYS.journal, JSON.stringify(journal));
        base.setItem(VAULT_KEYS.followups, JSON.stringify(follow));
      });
    writeMeta(m);
    return changed;
  }

  async function sync(): Promise<boolean> {
    if (!client) return false;
    return serial(async () => {
      try {
        const user = await client.user();
        if (!user) return false;
        let m = readMeta();
        let cleared = false;
        if (m.owner && m.owner !== user.id) {
          if (m.anonymous) {
            // A guest signing in for real: the guest's records come along into the account.
            m = { ...emptyMeta(), journalGone: m.journalGone };
          } else {
            // Someone else's records, left here because they could not be sent up: not shown to this account.
            clearLocal();
            m = emptyMeta();
            cleared = true;
          }
        } else if (m.owner === user.id) {
          await push(client, m);
        }
        m.owner = user.id;
        m.anonymous = user.anonymous;
        writeMeta(m);
        const changed = await pull(client, m);
        await push(client, m);
        return changed || cleared;
      } catch (e) {
        console.warn('vault sync', e);
        return false;
      }
    });
  }

  async function flush(): Promise<boolean> {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!client) return false;
    return serial(async () => {
      try {
        const user = await client.user();
        const m = readMeta();
        if (!user) return false;
        // Not yet merged with this account (signed in a moment ago, or a guest account just made).
        if (m.owner !== user.id) return false;
        await push(client, m);
        return true;
      } catch (e) {
        console.warn('vault push', e);
        return false;
      }
    });
  }

  const schedule = () => {
    if (!client || applying) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void flush().then((ok) => {
        // First write after a guest account was made in the background: merge it now.
        if (!ok && readMeta().owner === null) void sync();
      });
    }, delayMs);
  };
  const watched = new Set<string>(Object.values(VAULT_KEYS));
  const store: KeyValueStore = {
    getItem: (k) => base.getItem(k),
    setItem(k, v) {
      base.setItem(k, v);
      if (watched.has(k)) schedule();
    },
    removeItem(k) {
      base.removeItem(k);
      if (watched.has(k)) schedule();
    },
  };

  return {
    store,
    sync,
    flush,
    async leave() {
      if (!client) return;
      const m = readMeta();
      if (!m.owner || m.anonymous) return;
      if (await flush()) clearLocal();
    },
    forget() {
      if (timer) clearTimeout(timer);
      timer = null;
      clearLocal();
    },
  };
}

/** The account's rows in Supabase (row-level security: only the signed-in user's own). */
export function supabaseVaultClient(): VaultClient {
  return {
    async user() {
      const sb = await supabase();
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      return u ? { id: u.id, anonymous: !!u.is_anonymous } : null;
    },
    async records() {
      const sb = await supabase();
      const out: RecordRow[] = [];
      for (let from = 0; from < 20_000; from += 1000) {
        const { data, error } = await sb.from('user_records').select('cast_id, record, deleted').order('cast_id').range(from, from + 999);
        if (error) throw error;
        const rows = (data ?? []) as { cast_id: string; record: unknown; deleted: boolean }[];
        out.push(...rows.map((r) => ({ castId: r.cast_id, record: r.record, deleted: r.deleted })));
        if (rows.length < 1000) break;
      }
      return out;
    },
    async kv() {
      const sb = await supabase();
      const { data, error } = await sb.from('user_kv').select('key, value');
      if (error) throw error;
      return Object.fromEntries(((data ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value]));
    },
    async putRecords(rows) {
      const sb = await supabase();
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) throw new Error('signed out');
      const at = new Date().toISOString();
      const { error } = await sb.from('user_records').upsert(
        rows.map((r) => ({ user_id: uid, cast_id: r.castId, record: r.record, deleted: r.deleted, updated_at: at })),
        { onConflict: 'user_id,cast_id' },
      );
      if (error) throw error;
    },
    async putKv(key, value) {
      const sb = await supabase();
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) throw new Error('signed out');
      const { error } = await sb.from('user_kv').upsert({ user_id: uid, key, value, updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' });
      if (error) throw error;
    },
  };
}
