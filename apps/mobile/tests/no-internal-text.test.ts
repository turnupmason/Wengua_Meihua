// 2026-12-04 用户：卦象依据里露出「2026-11-18 定稿」「稿件版本」等内部信息，坚决不能漏出来。
// Every written question, every hexagram and moving line (one month each), as the server hands it out:
// no internal line in anything a reader can see.
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerReading } from '../server/reading';
import { calculationGroups } from '../src/domain/judgment';
import { isInternalText, publicCalculation } from '../src/domain/publicText';
import { readFromDisk, repoRoot } from './helpers';

const ROOT = `${repoRoot}/data/authored-readings/`;

const shown = (c: Record<string, any>): string[] => [ // eslint-disable-line @typescript-eslint/no-explicit-any
  c.title,
  c.short,
  c.movingLineText,
  ...(c.paragraphs ?? []),
  ...(c.calculationExplanation?.paragraphs ?? []),
  c.timingSection?.referenceNote,
  ...(c.timingSection?.phaseNotes ?? []),
  ...(c.timingSection?.windows ?? []).flatMap((w: { event?: string; text?: string }) => [w.event, w.text]),
  ...(c.sourceSections ?? []).map((s: { title?: string }) => s.title),
].filter((x): x is string => typeof x === 'string');

describe('对外文字不带内部信息', () => {
  it('drops the rule line, draft versions and source files; names commentaries by book', () => {
    const out = publicCalculation([
      '月令：亥月。',
      '断法依据：《梅花易数》体用生克、衰旺与互变之诀，2026-11-18 定稿。稿件版本：3.0.0。',
      '宠物事项与类象作者源：sources/editorial/lost-pet-recovery/hex-003.md，第 1 爻。',
      '对照注疏：sources/reference/yichuan-yizhuan/伊川易傳__四庫全書本__卷1.txt。“故取建侯之义谓求辅助也” 程颐取辅助之义。',
      '吉应 · 有回音：取用互兑金所生。',
    ]);
    expect(out).toEqual(['月令：亥月。', '判断口径：', '对照注疏：《伊川易传》“故取建侯之义谓求辅助也” 程颐取辅助之义。', '吉应 · 有回音：取用互兑金所生。']);
    expect(calculationGroups(out, () => null).flatMap((g) => g.lines).some((l) => /判断口径/.test(l))).toBe(false);
  });

  it('nothing internal leaves the server, for any written question', async () => {
    const qids = readdirSync(ROOT)
      .filter((d) => existsSync(`${ROOT}${d}/hex-001.json`))
      .map((d) => JSON.parse(readFileSync(`${ROOT}${d}/hex-001.json`, 'utf8')).questionId as string);
    expect(qids.length).toBeGreaterThan(10);
    const leaks: string[] = [];
    let checked = 0;
    for (const q of qids)
      for (let hex = 1; hex <= 64; hex++)
        for (let line = 1; line <= 6; line++) {
          const month = ['子', '卯', '午', '酉', '辰', '未'][(hex + line) % 6];
          const a = await answerReading(
            { castId: `c-${q}-${hex}-${line}`, localDay: '2026-11-11', options: { questionId: q, context: {}, primaryId: hex, movingLine: line, monthBranch: month, castingDate: '2026-11-11', timingScale: 'day', timingContext: { castingMethod: 'pre-heaven', periodMethod: 'element-qi' } } },
            { readJSON: readFromDisk, access: async () => ({ access: 'full', reason: 'member' }) } as never,
          );
          const c = a.body.content as Record<string, unknown> | undefined;
          if (!c) continue;
          checked++;
          for (const s of shown(c)) if (isInternalText(s) || /定稿。稿件|稿件版本|作者源/.test(s)) leaks.push(`${q} ${hex}-${line}: ${s.slice(0, 80)}`);
        }
    expect(checked).toBeGreaterThan(3000);
    expect(leaks.slice(0, 10)).toEqual([]);
  }, 300_000);
});
