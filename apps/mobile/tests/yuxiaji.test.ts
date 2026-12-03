import { describe, expect, it } from 'vitest';
import { dayFacts, goodDays, jiuxing, judge, marriageYear, today, EVENTS } from '../src/domain/yuxiaji';

describe('玉匣记择日', () => {
  it('reads a day the way the almanac does', () => {
    const f = dayFacts('2026-12-03');
    expect(f.ganzhi).toBe('辛亥');
    expect(f.monthZhi).toBe('亥');
    expect(f.monthNo).toBe(10);
    expect(f.jianchu).toBe('建');
    expect(f.xiu).toBe('井');
  });

  it('九星 follows 金符经: 孟月甲子起妖星, 仲月惑星, 季月禾刀', () => {
    // 寅月（孟）甲子日 → 妖星；卯月（仲）甲子 → 惑星；辰月（季）甲子 → 禾刀
    const find = (from: string, zhi: string) => {
      let d = new Date(from);
      for (let i = 0; i < 3000; i++) {
        const s = d.toISOString().slice(0, 10);
        const f = dayFacts(s);
        if (f.ganzhi === '甲子' && f.monthZhi === zhi) return f;
        d = new Date(d.getTime() + 86400000);
      }
      throw new Error('none');
    };
    expect(jiuxing(find('2026-01-01', '寅')).star).toBe('妖星');
    expect(jiuxing(find('2026-01-01', '卯')).star).toBe('惑星');
    expect(jiuxing(find('2026-01-01', '辰')).star).toBe('禾刀');
  });

  it('every listed event has ganzhi lists that parse', () => {
    for (const e of EVENTS) {
      const sizes = e.byMonth ? Object.values(e.byMonth).map((s) => s.size) : [e.list!.size];
      for (const n of sizes) expect(n).toBeGreaterThan(1);
    }
  });

  it('good days never fall on a day the text forbids for everything', () => {
    const days = goodDays('banjia', '2026-12-01', 120);
    expect(days.length).toBeGreaterThan(0);
    for (const d of days) {
      expect([5, 14, 23]).not.toContain(d.facts.lunarDay);
      expect(d.facts.jianchu).not.toBe('破');
    }
  });

  it('婚嫁 checks the couple: 亥日, 冲命, 当梁勾绞, months that harm the bride or groom', () => {
    const couple = { bride: '子', groom: '寅' };
    for (const d of goodDays('jiaqu', '2026-12-01', 365, couple)) {
      expect(d.facts.zhi).not.toBe('亥');
      expect(d.facts.zhi).not.toBe('午'); // 冲女命
      expect(d.facts.zhi).not.toBe('申'); // 冲男命
      expect(['卯', '酉']).not.toContain(d.facts.zhi); // 子命当梁、勾绞
      expect([4, 10, 5, 11]).not.toContain(d.facts.monthNo); // 子午女命妨夫主、妨本身
    }
    expect(marriageYear('子', { bride: '卯', groom: '巳' })).toHaveLength(2);
    expect(judge('jiaqu', '2026-12-03', couple).level).toBe('忌');
  });

  it('today lists what suits and what is forbidden, with sources', () => {
    const t = today('2026-12-03');
    expect(t.pengzu.gan).toContain('辛不合酱');
    expect(t.pengzu.zhi).toContain('亥不嫁娶');
    expect(t.yi.length + t.ji.length).toBeGreaterThan(0);
  });

  it('marks festivals and 冲煞 on the calendar', () => {
    const cny = dayFacts('2027-02-06');
    expect(cny.festival).toBe('春节');
    expect(cny.chong).toBe('狗');
    expect(cny.chongGanzhi).toBe('庚戌');
    expect(cny.sha).toBe('南');
    expect(cny.yearGanzhi).toBe('丁未');
    expect(cny.yearAnimal).toBe('羊');
    expect(dayFacts('2027-02-05').festival).toBe('除夕');
    expect(dayFacts('2027-01-01').festival).toBe('元旦');
    expect(dayFacts('2026-12-03').festival).toBe('');
  });
});
