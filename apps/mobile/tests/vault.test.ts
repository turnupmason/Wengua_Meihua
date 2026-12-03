import { describe, expect, it } from 'vitest';
import { createVault, mergeFollowups, mergeJournal, type RecordRow, type VaultClient, type VaultUser } from '../src/services/vault';
import { createHistory } from '../src/domain/history';
import { createJournal } from '../src/domain/journal';
import { createFollowups } from '../src/domain/followup';
import { freezeCast } from '../src/domain/cast';
import { memoryStore, testKnowledge } from './helpers';

/** One server shared by several devices; rows kept per account, as row-level security does. */
function server() {
  const records = new Map<string, Map<string, RecordRow>>();
  const kv = new Map<string, Record<string, unknown>>();
  let online = true;
  const client = (who: () => VaultUser | null): VaultClient => {
    const uid = () => {
      if (!online) throw new Error('offline');
      const u = who();
      if (!u) throw new Error('signed out');
      return u.id;
    };
    return {
      async user() {
        return who();
      },
      async records() {
        return [...(records.get(uid())?.values() ?? [])].map((r) => structuredClone(r));
      },
      async kv() {
        return structuredClone(kv.get(uid()) ?? {});
      },
      async putRecords(rows) {
        const m = records.get(uid()) ?? new Map();
        for (const r of rows) m.set(r.castId, structuredClone(r));
        records.set(uid(), m);
      },
      async putKv(key, value) {
        kv.set(uid(), { ...(kv.get(uid()) ?? {}), [key]: structuredClone(value) });
      },
    };
  };
  return { records, kv, client, setOnline: (v: boolean) => (online = v) };
}

async function device(srv: ReturnType<typeof server>, who: () => VaultUser | null) {
  const base = memoryStore();
  const vault = createVault(base, srv.client(who), 0);
  return {
    base,
    vault,
    history: createHistory(vault.store, memoryStore()),
    journal: createJournal(vault.store),
    followups: createFollowups(vault.store),
  };
}

const ann = { id: 'u-ann', anonymous: false };
const bob = { id: 'u-bob', anonymous: false };

describe('vault: 问事录、卦册、回访随账号存在服务器', () => {
  it('a record cast on one phone comes back on another after signing in', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    const a = await device(srv, () => ann);
    await a.vault.sync();
    const rec = freezeCast(library, { method: 'manual', manual: { primaryId: 11, movingLine: 3 }, instant: new Date(), timeZone: 'UTC', question: '这次面试能过吗' });
    a.history.save(rec);
    a.journal.save(rec.castId, '下周一面试');
    a.followups.answer(rec.castId, 0, 'happened');
    expect(await a.vault.flush()).toBe(true);

    const b = await device(srv, () => ann);
    expect(await b.vault.sync()).toBe(true);
    expect(b.history.list().map((r) => r.castId)).toEqual([rec.castId]);
    expect(b.history.get(rec.castId)?.question).toBe('这次面试能过吗');
    expect(b.journal.get(rec.castId)?.notes.map((n) => n.text)).toEqual(['下周一面试']);
    expect(b.followups.answerOf(rec.castId, 0)?.outcome).toBe('happened');
  });

  it('a record deleted on one phone is deleted on the other; a 卦册 entry taken out stays out', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    const a = await device(srv, () => ann);
    const b = await device(srv, () => ann);
    await a.vault.sync();
    const r1 = freezeCast(library, { method: 'manual', manual: { primaryId: 1, movingLine: 1 }, instant: new Date(), timeZone: 'UTC' });
    const r2 = freezeCast(library, { method: 'manual', manual: { primaryId: 2, movingLine: 2 }, instant: new Date(), timeZone: 'UTC' });
    a.history.save(r1);
    a.history.save(r2);
    a.journal.save(r1.castId);
    await a.vault.flush();
    await b.vault.sync();
    expect(b.history.list()).toHaveLength(2);

    a.history.remove(r1.castId);
    a.journal.remove(r1.castId);
    await a.vault.flush();
    expect(srv.records.get(ann.id)?.get(r1.castId)?.deleted).toBe(true);
    await b.vault.sync();
    expect(b.history.list().map((r) => r.castId)).toEqual([r2.castId]);
    expect(b.journal.has(r1.castId)).toBe(false);
  });

  it('merges both phones without losing anything', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    const a = await device(srv, () => ann);
    const b = await device(srv, () => ann);
    const r1 = freezeCast(library, { method: 'manual', manual: { primaryId: 5, movingLine: 4 }, instant: new Date(), timeZone: 'UTC' });
    const r2 = freezeCast(library, { method: 'manual', manual: { primaryId: 6, movingLine: 5 }, instant: new Date(), timeZone: 'UTC' });
    // Cast offline on each phone, before either signed in.
    a.history.save(r1);
    b.history.save(r2);
    await a.vault.sync();
    await b.vault.sync();
    await a.vault.sync();
    expect(new Set(a.history.list().map((r) => r.castId))).toEqual(new Set([r1.castId, r2.castId]));
    expect(new Set(b.history.list().map((r) => r.castId))).toEqual(new Set([r1.castId, r2.castId]));
  });

  it('signing out of a real account sends everything up and then clears this phone', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    let who: VaultUser | null = ann;
    const a = await device(srv, () => who);
    await a.vault.sync();
    const rec = freezeCast(library, { method: 'manual', manual: { primaryId: 9, movingLine: 6 }, instant: new Date(), timeZone: 'UTC', question: '私事' });
    a.history.save(rec);
    await a.vault.leave();
    expect(a.history.list()).toEqual([]);
    expect(srv.records.get(ann.id)?.get(rec.castId)?.deleted).toBe(false);

    // The next person on this phone sees none of it; signing back in brings it back.
    who = bob;
    await a.vault.sync();
    expect(a.history.list()).toEqual([]);
    await a.vault.leave();
    who = ann;
    await a.vault.sync();
    expect(a.history.list().map((r) => r.question)).toEqual(['私事']);
  });

  it('offline at sign-out: kept here, but never shown to a different account', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    let who: VaultUser | null = ann;
    const a = await device(srv, () => who);
    await a.vault.sync();
    srv.setOnline(false);
    a.history.save(freezeCast(library, { method: 'manual', manual: { primaryId: 7, movingLine: 1 }, instant: new Date(), timeZone: 'UTC' }));
    await a.vault.leave();
    expect(a.history.list()).toHaveLength(1);
    srv.setOnline(true);
    who = bob;
    await a.vault.sync();
    expect(a.history.list()).toEqual([]);
    expect(srv.records.get(bob.id)).toBeUndefined();
  });

  it('a guest who signs in for real keeps their records in the new account', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    let who: VaultUser | null = { id: 'anon-1', anonymous: true };
    const a = await device(srv, () => who);
    await a.vault.sync();
    const rec = freezeCast(library, { method: 'manual', manual: { primaryId: 20, movingLine: 2 }, instant: new Date(), timeZone: 'UTC' });
    a.history.save(rec);
    await a.vault.flush();
    await a.vault.leave();
    expect(a.history.list()).toHaveLength(1);
    who = ann;
    await a.vault.sync();
    expect(a.history.list()).toHaveLength(1);
    expect(srv.records.get(ann.id)?.has(rec.castId)).toBe(true);
  });

  it('after deleting the account nothing stays on the phone', async () => {
    const { library } = await testKnowledge();
    const srv = server();
    const a = await device(srv, () => ann);
    a.history.save(freezeCast(library, { method: 'manual', manual: { primaryId: 30, movingLine: 3 }, instant: new Date(), timeZone: 'UTC' }));
    a.journal.save('x');
    a.vault.forget();
    expect(a.history.list()).toEqual([]);
    expect(a.journal.all()).toEqual({});
  });

  it('without an account service everything stays on this device as before', async () => {
    const base = memoryStore();
    const vault = createVault(base, null, 0);
    vault.store.setItem('wengua.history.v1', '[]');
    expect(await vault.sync()).toBe(false);
    expect(await vault.flush()).toBe(false);
    await vault.leave();
    expect(base.getItem('wengua.history.v1')).toBe('[]');
  });

  it('merge rules: notes together, newer answer wins, a later re-save outlives an older removal', () => {
    const j = mergeJournal(
      { a: { castId: 'a', savedAt: '2026-01-01', notes: [{ at: '2026-01-02', text: '一' }] } },
      { a: { castId: 'a', savedAt: '2026-01-01', notes: [{ at: '2026-01-03', text: '二' }] }, b: { castId: 'b', savedAt: '2026-01-01', notes: [] } },
      { b: '2026-02-01' },
    );
    expect(j.a.notes.map((n) => n.text)).toEqual(['一', '二']);
    expect(j.b).toBeUndefined();
    expect(mergeJournal({}, { b: { castId: 'b', savedAt: '2026-03-01', notes: [] } }, { b: '2026-02-01' }).b).toBeDefined();
    const f = mergeFollowups({ c: { answers: { '0': { outcome: 'not', at: '2026-01-05' } } } }, { c: { answers: { '0': { outcome: 'happened', at: '2026-01-04' }, '1': { outcome: 'unsure', at: '2026-01-01' } } } });
    expect(f.c.answers['0'].outcome).toBe('not');
    expect(f.c.answers['1'].outcome).toBe('unsure');
  });
});
