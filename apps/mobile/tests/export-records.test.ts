import { describe, expect, it } from 'vitest';
import { freezeCast } from '../src/domain/cast';
import { recordsHtml, recordsText } from '../src/domain/exportRecords';
import { testKnowledge } from './helpers';

describe('导出问事录：能读的文字与 PDF，不是 JSON', () => {
  it('writes each cast as question, time, hexagrams, readings and notes', async () => {
    const { library } = await testKnowledge();
    const r = freezeCast(library, { method: 'manual', manual: { primaryId: 49, movingLine: 3 }, instant: new Date('2026-12-03T20:20:00Z'), timeZone: 'Asia/Shanghai', question: '这次面试能过吗' });
    const judged = {
      ...r,
      judgment: {
        state: 'ready', source: 'product', questionId: 'q', primaryId: 49, movingLine: 3, manuscriptVersion: null, decisionId: null,
        title: '能过，但要等一阵', short: '开局慢，结局成。', paragraphs: ['开局：先难。', '结局：能成。'],
        timing: { referenceNote: '', windows: [{ event: '回音', valence: '吉', text: '有回音。', dates: ['2026-12-10', '2026-12-11'] }] },
        calculation: [], sources: [], castingDate: '2026-12-04', dayGanzhi: '甲子', monthBranch: '子',
      },
    } as never;
    const items = [{ record: judged, question: '这次面试能过吗', notes: [{ at: '2026-12-05T09:00:00.000Z', text: '收到二面通知' }] }];
    const text = recordsText(items, 'zh', new Date(2026, 11, 6));
    expect(text).toContain('问卦 · 问事录');
    expect(text).toContain('1. 这次面试能过吗');
    expect(text).toContain('能过，但要等一阵');
    expect(text).toContain('开局：先难。');
    expect(text).toContain('12月10–11日');
    expect(text).toContain('收到二面通知');
    expect(text).not.toMatch(/castId|"schema"|\{/);
    const html = recordsHtml(items, 'zh', new Date(2026, 11, 6));
    expect(html).toContain('<h1>问事录</h1>');
    expect(html).toContain('收到二面通知');
    expect(html).toContain('class="seal good"');
    expect(html).toContain('能过，但要等一阵');
  });
});
