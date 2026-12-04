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

/*
 * The written 判断 (each article's own reasoning, shown in 推演依据) also carries the author's and
 * reviewers' working notes, sentence by sentence: which rule was applied「依现行……专条定为」, what is
 * left for review「留待审议」「另列开放审议」, what the text must not claim「不把……写成……」
 * (走查 2026-12-04). The reasoning itself — 体用, 旺衰, the classical lines — stays; the rule names are
 * cut out of the sentence that gives the verdict, and a sentence that is only a working note goes.
 */
const RULE_PHRASE = /(?:并)?依(?:据)?(?:现行|冻结|本库|已更新的)?[^，。；]{0,30}?(?:专条|判据|规则|应用|拆分|口径|条|结果)(?=定为|定|取|判为|判)/g;
const NOW = /(?:维持)?现行(?=定|以|因|取|判|将|按|仍|据|保留)/g;
const WORKING_NOTE =
  /审议|审核|复核|润色|签名|用户|擅|翻判|异读|取法|裁决|裁定|项目|算法|留待|另列|另留|开放|口径|现行|规则|判据|分组|闸门|待核|本库|定稿|冻结|专条|回改|作者|稿|正文|原结果|优先关系|优先次序|权重|阈值|定量|量定|不许|不得|写成|写为|缩成|改写|改标|拼成|故事|虚构|捏造|预设|不把|不将|不能把|不可把|不当作|不取真实|仅论|现代只|现代应用|审计|张力|量级|不指定|不虚定|不量化|不作实际|无可再翻|本篇|另见|取期方法|当月匹配|不是未知|非远程|GPS|不量作|不推现实|均不推|只核景|是类推|不混囚|[A-Za-z]{4,}/;

/** A line of reasoning without the working notes in it (empty if nothing else is left). */
export function withoutWorkingNotes(line: string): string {
  return line
    .split(/(?<=[。；！？])/)
    .map((x) => x.replace(RULE_PHRASE, '').replace(NOW, ''))
    .filter((x) => x.trim() && !WORKING_NOTE.test(x))
    .join('')
    .replace(/；$/, '。');
}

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
    // Whole commentaries pasted for the author's own checking (unpunctuated, with 〈〉 glosses), and
    // file references: not reading matter.
    if (/〈|\.txt/.test(x) || (/^对照注疏/.test(x) && (x.includes('\n') || x.length > 160))) continue;
    // A book's line numbers after its title (《梅花》494–495、《说卦》09.11:35–36): the title is enough.
    x = x.replace(/（现代应用）/g, '').replace(/(《[^》]+》)\s*[\d.:：–—\-、]+(?=[、，。；）]|$)/g, '$1');
    // …and the line numbers of the archive itself: 「（804 行）」「》796 行」「第531行」 (走查 2026-12-04).
    x = x
      .replace(/(》)\s*\d+(?:\s*[–—\-、~]\s*\d+)*\s*行/g, '$1')
      .replace(/[（(]\s*第?\d+(?:\s*[–—\-、~]\s*\d+)*\s*行\s*[）)]/g, '')
      .replace(/第?\d+(?:\s*[–—\-、~]\s*\d+)*\s*行(?=[）)，。；、]|$)/g, '')
      .replace(/（\s*）|\(\s*\)/g, '');
    // 「判断：」 and the like keep their label when the reasoning after it is kept.
    const label = /^[^：]{1,8}：/.exec(x)?.[0] ?? '';
    const kept = withoutWorkingNotes(x.slice(label.length));
    if (!kept || out.includes(label + kept)) continue;
    out.push(label + kept);
  }
  return out;
}

/** 「可留意本月21、22号前后，」: the dates a window's text opens with (shown on their own line instead). */
const DATE_LEAD = /^可?留意(?:本月|下月|次月)?[\d、]+号(前后)?，/;

/**
 * A window's text without the dates it opens with, since they are shown on their own line;
 * `around` keeps the 「前后」 for that line. Text that opens otherwise is left whole.
 */
export function windowBody(text: string): { around: boolean; text: string } {
  const m = DATE_LEAD.exec(text);
  return m ? { around: !!m[1], text: text.slice(m[0].length).replace(/^([^。！？]+)，属[吉凶耗]应。/u, '$1。') }
    : { around: false, text };
}
