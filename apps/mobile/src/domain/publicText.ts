/**
 * 对外文字（2026-12-04 用户：卦象依据与古籍里，体用下面露出「2026-11-18 定稿」「稿件版本」等内部信息，
 * 坚决不能漏出来）。
 *
 * The knowledge layer's 计算说明 carries lines for our own records: the rule profile and draft
 * version (「判断口径：…。稿件版本：…」「断法依据：…，2026-11-18 定稿。稿件版本：…」), the author's
 * source files (「…作者源：sources/editorial/…」) and the paths of the commentaries quoted
 * (「对照注疏：sources/reference/…」). None of it is for readers. publicCalculation keeps what a
 * reader can use: the commentary named by its book, everything internal dropped. The server applies
 * it before a 断语 leaves (server/reading.ts) and the app again when it shows one, so a cast saved by
 * an older version is clean too.
 */

/** The line that separates 体用 from 取期 (calculationGroups); kept as a bare marker. */
export const RULE_MARKER = '判断口径：';

const BOOKS: [RegExp, string][] = [
  [/sources\/reference\/yichuan-yizhuan\/[^\s。，“”]*/g, '《伊川易传》'],
  [/sources\/reference\/zhouyi-benyi\/[^\s。，“”]*/g, '《周易本义》'],
  [/sources\/reference\/zhouyi-zhengyi(?:-hans)?\/[^\s。，“”]*/g, '《周易正义》'],
];

/** Anything that only makes sense inside the company. */
const INTERNAL =
  /作者源|稿件版本|\d{4}-\d{2}-\d{2}\s*定稿|定稿日期|代审|用户授权|用户定|sources\/|editorial\/|reviews?-v\d|polish-v\d|\.json\b|\.md\b|\.txt\b|pending|independent[- ]review|manuscript|ruleProfile|口径\s*V\d/i;

/** Whether a line would show something internal. */
export function isInternalText(s: string): boolean {
  return INTERNAL.test(s);
}

/** A 计算说明 as readers may see it. */
export function publicCalculation(lines: readonly string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (typeof line !== 'string') continue;
    if (/^(判断口径|断法依据)：/.test(line)) {
      if (!out.includes(RULE_MARKER)) out.push(RULE_MARKER);
      continue;
    }
    let x = line;
    for (const [re, book] of BOOKS) x = x.replace(re, book);
    x = x.replace(/》。“/g, '》“').replace(/，?版本[A-Za-z0-9][A-Za-z0-9.\-]*/g, '');
    if (isInternalText(x)) continue;
    out.push(x);
  }
  return out;
}
