// 官网 /meihua 的公开对照与示例（2026-12-29）：对错只由各版断语与原帖结果算出，标签、说明、总数不许打架；
// 示例的日期时辰必须真能起出页面上那一卦。
import { describe, expect, it } from 'vitest';
import { readFromDisk, testKnowledge } from './helpers';
import { createCalendarProvider } from '../src/domain/calendar';
import { LIVE_QUESTIONS } from '../src/domain/live';
import all from '../src/data/webCases.json';
import top from '../src/data/webCasesTop.json';
import sample from '../src/data/webSample.json';

type Case = { id: string; match: string; outcome: string; outcomeType: string; why?: string; rewrittenFrom?: string; first?: string; ourVerdict: string };
const cases = all.cases as Case[];
const count = (k: string) => cases.filter((c) => c.match === k).length;

describe('公开对照', () => {
  it('总数从数据现算，默认三例一对、一难分、一错', () => {
    expect([top.total, top.same, top.partial, top.opposite]).toEqual([cases.length, count('same'), count('partial'), count('opposite')]);
    expect(top.sameNo).toBe(cases.filter((c) => c.match === 'same' && c.outcomeType === 'negative').length);
    expect(top.drafts).toBe(cases.filter((c) => 'draft' in c).length);
    expect(top.rewritten).toBe(cases.filter((c) => c.rewrittenFrom).length);
    expect(top.vague).toBe(cases.filter((c) => c.match === 'partial' && /初版没有说死/.test(c.why ?? '')).length);
    // 知道结果后改过的，卡片都带初版（第十七轮盲审 y21：有 6 例没写）
    expect(top.vague + top.redone).toBe(cases.filter((c) => c.first).length);
    for (const c of cases.filter((x) => x.first)) expect([c.match, c.first === c.ourVerdict], c.id).toEqual(['partial', false]);
    expect(top.cases.map((c) => c.match)).toEqual(['same', 'partial', 'opposite']);
    for (const c of top.cases) expect(cases.find((x) => x.id === c.id)).toEqual(c);
  });

  it('断对了的：每一版都与结果同向，说明里没有断错的话；没有结果的不计入', async () => {
    const { versions } = (await readFromDisk('docs/marketing/cases/verdict-history.json')) as { versions: Record<string, [string, string][]> };
    const notes = (await readFromDisk('docs/marketing/cases/wrong-reasons.json')) as Record<string, { noResult?: string }>;
    const want: Record<string, string> = { positive: 'F', negative: 'D' };
    for (const c of cases) {
      const tiers = versions[c.id].map((v) => v[1]);
      expect(versions[c.id][0][0] < '2026-11-18', c.id).toBe(true); // 第一版写在收到结果之前
      expect(notes[c.id]?.noResult, c.id).toBeUndefined();
      expect(c.outcome, c.id).not.toMatch(/……$/); // 结果写全，不截断（第十六轮盲审 x21）
      expect('cast' in c || 'posted' in c, c.id).toBe(true);
      expect(c.outcome, c.id).not.toMatch(/本帖无(结果|反馈)|结果未完全出来/);
      if (c.match === 'same') {
        expect(tiers.every((t) => t === want[c.outcomeType]), c.id).toBe(true);
        expect(c.why ?? '', c.id).not.toMatch(/断错|对不上|还在写|没写到/);
        expect(c.rewrittenFrom, c.id).toBeUndefined();
      }
      if (want[c.outcomeType] && tiers.some((t) => t !== 'C' && t !== want[c.outcomeType])) expect(c.match, c.id).toBe('opposite');
      if (c.match === 'partial') expect(c.why, c.id).toBeTruthy(); // 断错的，结果和断语已经写明，再说一遍就是重复（2026-12-31）
      expect(JSON.stringify(c), c.id).not.toMatch(/新稿|现行断语|还在写|没写到|待复核/);
    }
  });
});

describe('问卦示例', () => {
  it('这一天这个时辰，用软件自己的历法与起卦函数，起出来就是这一卦', async () => {
    const { library } = await testKnowledge();
    const t = createCalendarProvider().resolve({ instant: `${sample.castingDate}T04:00:00Z`, timeZone: 'Asia/Shanghai' }); // 正午
    const time = { yearBranchNumber: t.yearBranchNumber, lunarMonth: t.castingMonthNumber, lunarDay: t.lunar.day, hourBranchNumber: t.hourBranchNumber };
    expect(time).toEqual(sample.time);
    expect([t.yearBranch, t.hourBranch, t.monthBranch]).toEqual(['午', '午', sample.monthBranch]);
    const cast = library.castByTimeParts(time);
    expect([cast.primaryId, cast.movingLine]).toEqual([sample.primaryId, sample.movingLine]);
    expect(library.getHexagram(cast.primaryId).name).toBe(sample.names[0]);
    // 应期落在所写的地支日
    const [m, days] = /(\d+)\s月\s([\d、]+)\s日/.exec(sample.timing[0].dates)!.slice(1);
    const branches = days.split('、').map((d) => createCalendarProvider().resolve({ instant: `2026-${m}-${d.padStart(2, '0')}T04:00:00Z`, timeZone: 'Asia/Shanghai' }).dayGanzhi[1]);
    expect(branches).toEqual(sample.timing[0].branches);
  });

  it('示例文字没有写稿的交代', () => {
    expect(JSON.stringify(sample)).not.toMatch(/虚构|扩大为|现行|不能由此|docs\/|sources\//);
  });
});

it('首批十问每一问 4,608 篇都写完', async () => {
  expect(LIVE_QUESTIONS.size).toBe(10);
  for (const dir of ['interview-pass', 'job-change', 'promotion-pay', 'workplace-stability', 'relationship-establishment', 'relationship-reconciliation', 'new-relationship-opportunity', 'confession-decision', 'married-life', 'lost-pet-recovery']) {
    const keys = new Set<string>();
    for (let h = 1; h <= 64; h++)
      for (const a of (await readFromDisk(`sources/editorial/${dir}/monthly/hex-${String(h).padStart(3, '0')}.json`)).articles) keys.add(`${h}-${a.movingLine}-${a.monthBranch}`);
    expect(keys.size, dir).toBe(4608);
  }
}, 60_000);
