/** 简断第四版：结论、建议两行写在稿里，第三行「留意」由 App 从应期里挑。 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { BriefLines } from '../src/ui/BriefLines';
import { STRINGS } from '../src/domain/i18n';
import { briefLines, watchWindow, type ProductJudgment, type TimingWindow } from '../src/domain/judgment';

afterEach(cleanup);
const t = STRINGS.zh;
const win = (valence: string, role: string, date: string, event = `${valence}事`): TimingWindow => ({
  event, valence, role, dates: [date], text: `${date}前后，先把材料备齐。`,
});
const judgment = (decisionId: string, windows: TimingWindow[]) =>
  ({ decisionId, timing: { windows }, castingDate: '2026-12-01' }) as unknown as ProductJudgment;

describe('简断三行', () => {
  it('two written lines are 结论 and 建议; one paragraph is an older 简断', () => {
    expect(briefLines('能过这一轮\n把作品集按岗位要求重排一遍')).toEqual({ labelled: true, lines: ['能过这一轮', '把作品集按岗位要求重排一遍'] });
    expect(briefLines('一段旧简断，整段讲完。').labelled).toBe(false);
  });

  it('a good verdict names only a 吉 day, the first of 本用、两互、变用', () => {
    const j = judgment('career.interview/favourable', [win('凶', 'use', '2026-12-02'), win('吉', 'changed_use', '2026-12-03'), win('吉', 'body_mutual', '2026-12-09')]);
    expect(watchWindow(j)?.dates[0]).toBe('2026-12-09');
  });

  it('a failing verdict never names a 吉 day: 凶 first, then 耗, else nothing', () => {
    expect(watchWindow(judgment('career.interview/difficult', [win('吉', 'use', '2026-12-02'), win('耗', 'use', '2026-12-05'), win('凶', 'changed_use', '2026-12-07')]))?.valence).toBe('凶');
    expect(watchWindow(judgment('career.interview/difficult', [win('吉', 'use', '2026-12-02')]))).toBeNull();
  });

  it('renders 结论、建议、留意; with only the 简断 given, 留意 waits for the whole reading', () => {
    const j = judgment('career.interview/favourable', [win('吉', 'use', '2026-12-08', '收到下一轮通知')]);
    const { container, rerender } = render(<BriefLines j={j} short={'能过这一轮\n先把作品集重排'} english={false} t={t} lang="zh" />);
    const rows = [...container.querySelectorAll('.brief-lines > div')];
    expect(rows.map((r) => r.querySelector('dt')?.textContent)).toEqual([t.briefConclusion, t.briefAdvice, t.briefWatch]);
    expect(rows[2].textContent).toContain('收到下一轮通知');
    expect(rows[2].className).toContain('is-good');
    rerender(<BriefLines j={j} short={'能过这一轮\n先把作品集重排'} english={false} t={t} lang="zh" partial />);
    expect(container.querySelector('.is-locked dd')?.textContent).toBe(t.briefWatchLocked);
    rerender(<BriefLines j={j} short="旧的一段简断。" english={false} t={t} lang="zh" className="jian-brief-text" />);
    expect(container.querySelector('p.jian-brief-text')?.textContent).toBe('旧的一段简断。');
  });
});
