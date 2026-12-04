import { describe, expect, it } from 'vitest';
import { dayFacts, goodDays, jiuxing, judge, marriageYear, today, EVENTS } from '../server/yuxiaji';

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

describe('黄历接口（server/almanac.ts）', () => {
  it('names the same events on both sides', async () => {
    const { EVENT_LIST } = await import('../src/domain/almanacShared');
    expect(EVENT_LIST.filter((e) => e.id !== 'jiaqu' && e.id !== 'qifu').map((e) => [e.id, e.label])).toEqual(EVENTS.map((e) => [e.id, e.label]));
  });

  it('gives the day leaf and the month to anyone, and nothing past them', async () => {
    const { answerFree } = await import('../server/almanac');
    const day = answerFree('/api/almanac/day', new URLSearchParams('d=2027-02-06'));
    expect(day.status).toBe(200);
    expect(day.body).toMatchObject({ ganzhi: '丙辰', yearGanzhi: '丁未', festival: '春节', chong: '狗' });
    expect(JSON.stringify(day.body)).not.toContain('《');
    const month = answerFree('/api/almanac/month', new URLSearchParams('m=2026-12'));
    const cells = (month.body as { cells: { date: string }[] }).cells;
    expect(cells.length % 7).toBe(0);
    expect(cells[0].date).toBe('2026-11-30');
    expect(Object.keys(cells[0]).sort()).toEqual(['baishi', 'date', 'huangdao', 'sub', 'subKind']);
    expect(answerFree('/api/almanac/day', new URLSearchParams('d=2026-02-30')).status).toBe(400);
    expect(answerFree('/api/almanac/month', new URLSearchParams('m=1800-01')).status).toBe(400);
  });

  it('keeps choosing days and the sources for members, checked on the server', async () => {
    const { handleAlmanacRequest } = await import('../server/almanac');
    const ask = (member: boolean, body: unknown) =>
      handleAlmanacRequest({ method: 'POST', path: '/api/almanac', params: new URLSearchParams(), authorization: 'Bearer x', json: async () => body }, { supabaseUrl: '', supabaseAnonKey: '', member: async () => member });
    expect((await ask(false, { kind: 'event', month: '2026-12', event: 'banjia' })).status).toBe(403);
    const ev = await ask(true, { kind: 'event', month: '2026-12', event: 'banjia' });
    expect(ev.status).toBe(200);
    expect((ev.body as { days: unknown[] }).days).toHaveLength(31);
    expect((await ask(true, { kind: 'event', month: '2026-12', event: 'jiaqu' })).status).toBe(400);
    const wed = await ask(true, { kind: 'event', month: '2026-12', event: 'jiaqu', couple: { bride: '子', groom: '午' } });
    expect(wed.status).toBe(200);
    const basis = await ask(true, { kind: 'basis', date: '2026-12-03', event: 'banjia' });
    expect((basis.body as { rows: { k: string }[] }).rows[0].k).toBe('建除');
    expect((await ask(true, { kind: 'event', month: '2026-12', event: 'nope' })).status).toBe(400);
    // 没配好账号服务时不放行。
    const noAccounts = await handleAlmanacRequest({ method: 'POST', path: '/api/almanac', params: new URLSearchParams(), authorization: null, json: async () => ({}) }, { supabaseUrl: '', supabaseAnonKey: '' });
    expect(noAccounts.status).toBe(503);
  });

  it('counts a live membership or a new signed-in account as a member', async () => {
    const { isMember } = await import('../server/almanac');
    const reply = (rows: unknown, user: unknown, comp: unknown = []) =>
      (async (url: string) => new Response(JSON.stringify(url.includes('/comp_members') ? comp : url.includes('/rest/') ? rows : user))) as unknown as typeof fetch;
    const later = new Date(Date.now() + 86400_000).toISOString();
    const long = new Date(Date.now() - 30 * 86400_000).toISOString();
    expect(await isMember('u', 'k', 'Bearer t', reply([{ expires_at: later }], { created_at: long }))).toBe(true);
    expect(await isMember('u', 'k', 'Bearer t', reply([], { created_at: long }))).toBe(false);
    expect(await isMember('u', 'k', 'Bearer t', reply([], { created_at: new Date().toISOString() }))).toBe(true);
    expect(await isMember('u', 'k', 'Bearer t', reply([], { created_at: new Date().toISOString(), is_anonymous: true }))).toBe(false);
    // 内部会员 (permanent): a row of one's own in comp_members.
    expect(await isMember('u', 'k', 'Bearer t', reply([], { created_at: long }, [{ user_id: 'u' }]))).toBe(true);
    // Before the table exists the lookup fails, and nothing changes.
    const noTable = (async (url: string) => (url.includes('/comp_members') ? new Response('{}', { status: 404 }) : new Response(JSON.stringify(url.includes('/rest/') ? [] : { created_at: long })))) as unknown as typeof fetch;
    expect(await isMember('u', 'k', 'Bearer t', noTable)).toBe(false);
  });
});
