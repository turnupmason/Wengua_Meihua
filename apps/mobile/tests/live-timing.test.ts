/**
 * 2026-12-04 用户：
 *  - 「现在写好的，要接入的是这些，都在 monthly-preview」「没上线的不能点，点不了」——只开放这些项；
 *    同日又定：上架只用十一项，财运（wealth-fortune）问题多，先不上；
 *    服务器也不给其余问项断语（旧稿也不给）。
 *  - 「这里面的应期怎么乱七八糟的」——应期按日子先后排；不是公历日期的（财运原先的「本月6号」）不显示、不出错。
 */
import { describe, expect, it } from 'vitest';
import { answerReading, type Access } from '../server/reading';
import { LIVE_QUESTIONS } from '../src/domain/live';
import { allQuestions, readinessOf } from '../src/domain/questionCatalog';
import { chronological, isoDates, windowDates } from '../src/domain/judgment';
import { readFromDisk } from './helpers';
import { createLibrary, createProductRepository } from '@knowledge';
import { CORE } from '../server/reading';

const deps = (a: Access) => ({ readJSON: readFromDisk, access: async () => a });
const body = (questionId: string) => ({
  castId: 'c1',
  localDay: '2026-12-04',
  options: { questionId, primaryId: 29, movingLine: 1, monthBranch: '亥', castingDate: '2026-12-04', timingContext: { castingMethod: 'pre-heaven' } },
});

describe('上线的问项', () => {
  it('is exactly the ten monthly-preview items (财运 and 失联寻人 held back)', () => {
    expect([...LIVE_QUESTIONS].sort()).toEqual(
      [
        'career.interview.interview-pass', 'career.job-change.decision', 'career.promotion-pay.promotion', 'career.job-stability.layoff',
        'relationships.developing.relationship', 'relationships.reconciliation.reconcile', 'relationships.new-partner.opportunity',
        'relationships.confession.decision', 'relationships.married-life.continuation',
        'search.pets.recovery',
      ].sort(),
    );
    const written = allQuestions().filter((q) => readinessOf(q) === 'written').map((q) => q.content_id ?? q.question_id);
    for (const id of written) expect(LIVE_QUESTIONS.has(id!)).toBe(true);
  });

  it('the server gives no 断语 for one not live, even to a member', async () => {
    for (const q of ['career.exams.exam', 'career.job-stability.probation', 'search.lost-object.recovery', 'wealth.near-term.outlook', 'wealth.near-term.inflow', 'search.missing-contact.contact']) {
      const a = await answerReading(body(q), deps({ access: 'full', reason: 'member' }));
      expect(a.body).toMatchObject({ access: 'full', content: { status: 'pending-authoring', predictionAllowed: false } });
      expect((a.body.content as { paragraphs?: unknown }).paragraphs).toBeUndefined();
    }
  });

  it('财运 (held back, kept for when it returns) gives its 应期 as calendar dates, in order', async () => {
    const [catalog, sections, domains] = await Promise.all(CORE.map((p) => readFromDisk(p)));
    const product = createProductRepository({ library: createLibrary({ catalog, sections, domains } as never), readJSON: readFromDisk } as never);
    const content = await product.getContent(body('wealth.near-term.outlook').options as never);
    const a = { body: { content: content as unknown } };
    const windows = (a.body.content as { timingSection: { windows: { displayedDates: string[]; text: string }[] } }).timingSection.windows;
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) {
      expect(w.displayedDates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
      expect(w.text).not.toMatch(/本月|下月/);
    }
    const firsts = windows.map((w) => w.displayedDates[0]);
    expect([...firsts].sort()).toEqual(firsts);
  });
});

describe('应期的次序与日期', () => {
  it('orders windows by their first day, undated last, ties as written', () => {
    const w = (id: string, dates: string[]) => ({ id, dates });
    expect(chronological([w('a', ['2026-12-12']), w('b', ['2026-12-06', '2026-12-07']), w('c', []), w('d', ['2026-12-03']), w('e', ['2026-12-06'])]).map((x) => x.id)).toEqual(['d', 'b', 'e', 'a', 'c']);
  });
  it('a window with display words instead of dates shows no date and does not break', () => {
    expect(isoDates(['本月6号', '2026-12-07', '2026-13-40', 7 as never])).toEqual(['2026-12-07']);
    expect(windowDates(['本月6号', '本月7号'], '2026-12-04', 'zh')).toBe('');
    expect(windowDates(['2026-12-06', '2026-12-07'], '2026-12-04', 'zh')).toBe('12月6–7日');
  });
});
