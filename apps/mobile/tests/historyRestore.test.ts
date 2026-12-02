import { describe, expect, it } from 'vitest';
import { freezeCast, judgmentInput, restoredCast, type CastRecord } from '../src/domain/cast';
import { judgmentFor } from '../src/domain/judgment';
import { questionById } from '../src/domain/questionCatalog';
import { testKnowledge } from './helpers';

/** What a cast asks the 断语 server (the options judgmentFor passes on). */
async function asked(rec: CastRecord) {
  let options: Record<string, unknown> | null = null;
  const product = { getContent: async (o: Record<string, unknown>) => ((options = o), { predictionAllowed: false, status: 'pending-authoring' }) };
  await judgmentFor(product as never, questionById(rec.questionId)!, judgmentInput(rec)!);
  return options as Record<string, unknown> | null;
}

describe('问事录 from the account', () => {
  it('brings a cast back so it asks the server for exactly the same 断语 (same cast, nothing charged again)', async () => {
    const { library } = await testKnowledge();
    for (const [method, extra] of [['classical-time', {}], ['object-count', { objectCount: 17 }]] as const) {
      const original = freezeCast(library, { method, ...extra, questionId: 'career.interview.interview-pass', instant: '2026-11-10T15:00:00Z', timeZone: 'America/New_York' }) as CastRecord;
      const sent = await asked(original);
      expect(sent).not.toBeNull();
      const o = sent as { questionId: string; context: Record<string, string>; primaryId: number; movingLine: number; monthBranch: string; castingDate: string; timingContext: { castingMethod: string } };
      // The request the server keeps for it (server/reading.ts parseBody).
      const remote = {
        castId: original.castId,
        createdAt: original.createdAt,
        request: { q: o.questionId, ctx: o.context, hex: o.primaryId, line: o.movingLine, month: o.monthBranch, date: o.castingDate, method: o.timingContext.castingMethod },
      };
      const back = restoredCast(library, remote, 'America/New_York') as CastRecord;
      expect(back).not.toBeNull();
      expect(back.castId).toBe(original.castId);
      expect(back.restored).toBe(true);
      expect(back.stages.primary.id).toBe(original.stages.primary.id);
      expect(back.stages.changed.id).toBe(original.stages.changed.id);
      expect(back.judgment).toMatchObject({ state: 'missing', reason: 'pending-authoring' });
      expect(await asked(back)).toEqual(sent);
    }
  });

  it('skips what this app could not have asked', async () => {
    const { library } = await testKnowledge();
    const bad = { castId: 'x', createdAt: '2026-11-10T15:00:00Z', request: { q: 'no.such.question', hex: 1, line: 1, month: '子', date: '2026-11-10', method: 'pre-heaven' } };
    expect(restoredCast(library, bad, 'UTC')).toBeNull();
    expect(restoredCast(library, { ...bad, request: { ...bad.request, q: 'career.interview.interview-pass', month: 'X' } }, 'UTC')).toBeNull();
  });
});
