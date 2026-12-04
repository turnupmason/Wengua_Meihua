#!/usr/bin/env node
/**
 * AI 试读抽篇（docs/review/AI审查.md）：给每位试读者随机抽一批整篇，保证
 *  - 每人六个动爻都抽到，判好、判不好的篇都有；
 *  - 全卦每篇至少有 minCover 人读过；
 *  - 同一人不重复抽同一篇。
 * 用法：node scripts/review/reader-sample.mjs <问项> <卦序> [--readers 8] [--per 20] [--seed 轮次号] [--names 甲,乙,…]
 * 例：  node scripts/review/reader-sample.mjs interview-pass 11 --seed 9
 * 输出：每人一行篇名（如「初九寅月」），末尾给覆盖统计；--json 只输出 JSON。
 */
import { readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const flag = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const [item, hexArg] = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
if (!item || !hexArg) { console.error('用法：node scripts/review/reader-sample.mjs <问项> <卦序> [--readers 8] [--per 20] [--seed N]'); process.exit(1); }
const hex = String(Number(hexArg)).padStart(3, '0');
const readers = Number(flag('readers', 8));
const per = Number(flag('per', 20));
const seed = Number(flag('seed', 1));
const names = (flag('names', '') || '').split(/[,，]/).filter(Boolean);

// 篇名取阅读页标题（「## 初九动 · 寅月」），判词取作者源。
const md = readFileSync(`docs/${item}/monthly-preview/hex-${hex}.md`, 'utf8');
const heads = [...md.matchAll(/^## (\S+)动 · (\S)月$/gm)].map((m) => ({ label: m[1], month: m[2] }));
const src = JSON.parse(readFileSync(`sources/editorial/${item}/monthly/hex-${hex}.json`, 'utf8'));
if (heads.length !== src.articles.length) throw new Error(`阅读页 ${heads.length} 篇，作者源 ${src.articles.length} 篇，对不上`);
const arts = src.articles.map((a, i) => {
  if (a.monthBranch !== heads[i].month) throw new Error(`第 ${i + 1} 篇月份对不上`);
  return { name: `${heads[i].label}${a.monthBranch}月`, line: a.movingLine, good: !/difficult|stay|strained/.test(a.outcome) };
});

// 可复现的随机数（mulberry32）。
let s = seed >>> 0;
const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (xs) => { for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };

const total = readers * per;
const minCover = Math.floor(total / arts.length);
for (let attempt = 0; attempt < 5000; attempt++) {
  // 每篇先放 minCover 份，余数随机补，再发牌。
  const pool = [];
  for (let k = 0; k < minCover; k++) pool.push(...arts.keys());
  pool.push(...shuffle([...arts.keys()]).slice(0, total - pool.length));
  shuffle(pool);
  const groups = Array.from({ length: readers }, () => new Set());
  let ok = true;
  for (const a of pool) {
    const g = groups.filter((x) => x.size < per && !x.has(a)).sort((x, y) => x.size - y.size)[0];
    if (!g) { ok = false; break; }
    g.add(a);
  }
  if (!ok) continue;
  const fine = groups.every((g) => {
    const xs = [...g].map((i) => arts[i]);
    return new Set(xs.map((x) => x.line)).size === 6 && xs.some((x) => x.good) && xs.some((x) => !x.good);
  });
  if (!fine) continue;
  const out = groups.map((g, k) => ({
    reader: names[k] ?? `试读者${k + 1}`,
    articles: [...g].sort((a, b) => a - b).map((i) => arts[i].name),
    good: [...g].filter((i) => arts[i].good).length,
  }));
  if (argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
  else {
    for (const o of out) console.log(`${o.reader}（${o.articles.length} 篇，判好 ${o.good}）：${o.articles.join('、')}`);
    console.log(`共 ${total} 篇次，每篇至少 ${minCover} 人读；种子 ${seed}`);
  }
  process.exit(0);
}
console.error('抽不出满足条件的分组，换个 --seed 再试');
process.exit(1);
