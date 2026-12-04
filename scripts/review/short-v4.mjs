// 简断第四版检查（用户 2026-12-04 定，测试者反馈「简断太难懂」）：
//   简断三行：第一行结论（≤25 汉字）、第二行建议（≤45 汉字）手写，存为 short 字段两行（以换行分隔）；
//   第三行「留意某日前后：事件」由 App 按应期栏自动生成，不写进稿子。
//   简断与标题一个术语都不出现：八卦名、五行与旺相休囚死（含「死地」）、体用互变、生克比和、月令与地支、爻名、引文。
//   结论行须含本问项判词（monthly-lib ITEMS 的 verdict），不许含糊词；两行都不写应期、计算提示（checkInterviewShort 原规则）。
// 用法：node scripts/review/short-v4.mjs <问项> [--hex 1,2] [--list] [--titles-only]
import {readFileSync, existsSync} from 'node:fs';
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? new Set(rest[hi + 1].split(',').map(Number)) : null;
const list = rest.includes('--list');
// 术语：尽量只拦确属盘面术语的写法，避开「离开、兑现、过坎、震动、相处、死心」一类日常用词。
export const TERMS = [
 ['八卦名', /[乾兑]金|[震巽]木|坎水|离火|[坤艮]土|[乾坤巽艮](?![坤乾]?[^\p{Script=Han}])|[乾坤震巽坎离艮兑](?:卦|宫|为)|(?<![乾])坤(?!乾)/u],
 ['五行旺衰', /[金木水火土](?:气|旺|相|休|囚|死|令)|[旺相休囚死](?:地|气|位)|处[旺相休囚死]|得令|当令|月令|旺衰|囚/u],
 ['体用互变', /本用|用互|体互|变用|变卦|互卦|本卦|体卦|用卦|生体|克体|体生|体克|生用|克用|用生|用克|比和|同气|体用|用党|体党/u],
 ['月令地支', /[子丑寅卯辰巳午未申酉戌亥](?:月|日|时)|[寅卯辰巳午未申酉戌亥]木|四季月|土月/u],
 ['爻名', /[初上][六九]|[六九][二三四五](?![十百千万])|爻辞|小象|彖|孔疏|王注|程传|本义/u],
 ['引文', /[「」《》]/u],
];
// 结论行不用「接」类比喻（测试者 2026-12-04：新手不知道「接」是谁接谁）。
export const METAPHOR = /接应|接成|承接|接住|接不住|接不上|接得上|接得住|接起来|接回|接下|接手|接稳|接续|接实|接完整|接紧/u;
// 两行都不用盘面比喻（测试者第三轮：务实派问「帮我的一方是面试官还是内推人」）。说清是什么事。
export const VAGUE = /帮你的一方|帮衬|往外耗|往外流|往外走|往外付出|一路出力|出力|收成|没接成|力气.{0,4}往外/u;
const HEDGE = /有望|偏难|多半|大概率|成败两可|或许|未必|恐怕|把握不大|把握较大|胜算|可能性|说不准|难说|看运气|有条件/u;
const TIMING = /应期|吉应|凶应|窗口|候选日期|起卦|换算|计算说明|计算依据|卦气|旬空|半空|干支/u;
const han = s => (String(s).match(/\p{Script=Han}/gu) || []).length;
import {pathToFileURL} from 'node:url';
const isMain = import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
let verdict = null;
try { const lib = await import('./monthly-lib.mjs'); verdict = lib.ITEMS?.[item]?.verdict ?? null; } catch {}
const out = []; let n = 0;
for (let h = 1; h <= 64; h++) {
 if (only && !only.has(h)) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`; if (!existsSync(p)) continue;
 for (const a of JSON.parse(readFileSync(p, 'utf8')).articles) {
  n++; const k = `${h}/${a.movingLine}/${a.monthBranch}`, add = w => out.push(`${k}\t${w}`);
  for (const [name, re] of TERMS) { const m = String(a.title).match(re); if (m) add(`标题有术语（${name}）：${m[0]}｜${a.title}`); }
  { const m = String(a.title).match(METAPHOR) || String(a.title).match(VAGUE); if (m) add(`标题用了比喻「${m[0]}」，直接说事｜${a.title}`); }
  if (rest.includes('--titles-only')) continue;
  const lines = String(a.short).split('\n');
  if (lines.length !== 2) { add(`简断须两行（结论、建议），现 ${lines.length} 行`); continue; }
  const [c, adv] = lines;
  if (han(c) > 25) add(`结论行 ${han(c)} 字（≤25）`); if (han(adv) > 45) add(`建议行 ${han(adv)} 字（≤45）`);
  if (!han(c) || !han(adv)) add('结论或建议为空');
  for (const [name, re] of TERMS) for (const [w, s] of [['结论', c], ['建议', adv]]) { const m = s.match(re); if (m) add(`${w}行有术语（${name}）：${m[0]}`); }
  for (const [w, s] of [['结论', c], ['建议', adv]]) { if (HEDGE.test(s)) add(`${w}行含糊词：${s.match(HEDGE)[0]}`); if (TIMING.test(s)) add(`${w}行写了应期或计算：${s.match(TIMING)[0]}`); }
  { const m = c.match(METAPHOR); if (m) add(`结论行用了比喻「${m[0]}」，直接说差在哪`); }
  for (const [w, s] of [['结论', c], ['建议', adv]]) { const m = s.match(VAGUE); if (m) add(`${w}行用了盘面比喻「${m[0]}」，说清是什么事`); }
  if (verdict) { const v = verdict[a.outcome]; if (v && !v.test(c)) add(`结论行没有判词（${a.outcome}）`); }
 }
}
if (list) for (const x of out) console.log(x);
console.log(JSON.stringify({item, articles: n, problems: out.length}));
if (out.length) process.exitCode = 1;
}
