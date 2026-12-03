// 篇间相似第二轮：写手为躲 8 字重合，会集体换到同几个风格化的词上（2026-12-02 通读查出全库「此番」3→171、「当家」0→39、「收梢」2→39）。
// 中性的结构词（末段、过程、来克、盘里）和盘面位置的换说法（作本用、居用互、逢相）不算；只管下列风格化用词。
// 限度：每个词在一卦里见于的篇数 ≤ max(开工篇数, 8)；全问项总次数 ≤ 开工 3 倍＋10。
// 用法：node scripts/review/r2-wordrise.cjs <问项> [--hex 1,2] [--hexonly] [--list]（--hexonly 不查全库总量，供每卦关口用）   超限即退出码 1（--hex 只查这几卦的每卦限度，全库限度照查）。
'use strict';
const fs = require('fs'), {execFileSync} = require('child_process');
const BASE = '1323dee790674b43170fde393816b5fff92c722d';
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? new Set(rest[hi + 1].split(',').map(Number)) : null;
const WORDS = ['此番', '此回', '这回', '当家', '当权', '司令', '收梢', '收场', '起手', '起首', '半途', '半程', '次段', '整盘', '满盘', '所问之事', '寻不', '带相', '近身', '贴身', '活计', '靠拢', '归你去', '去管', '管它', '那块', '这块', '两块', '三块', '此局', '然而', '因而', '四下', '有劲', '又挨', '打理', '商谈', '投合', '转来', '供养', '滋养', '名分此', '对此', '正值', '后文'];
const strip = a => [a.short, ...a.paragraphs].join('。').replace(/「[^」]*」|《[^》]*》/gu, '');
const p = h => `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`;
const occ = (t, w) => t.split(w).length - 1;
const out = [], totB = new Map(), totC = new Map();
for (let h = 1; h <= 64; h++) {
 const b = JSON.parse(execFileSync('git', ['show', `${BASE}:${p(h)}`], {encoding: 'utf8', maxBuffer: 1 << 26})).articles.map(strip);
 const c = JSON.parse(fs.readFileSync(p(h), 'utf8')).articles.map(strip);
 for (const w of WORDS) {
  totB.set(w, (totB.get(w) || 0) + b.reduce((n, t) => n + occ(t, w), 0)); totC.set(w, (totC.get(w) || 0) + c.reduce((n, t) => n + occ(t, w), 0));
  if (only && !only.has(h)) continue;
  const nb = b.filter(t => t.includes(w)).length, nc = c.filter(t => t.includes(w)).length;
  if (nc > Math.max(nb, 8)) out.push(`hex ${h}\t${w}\t开工 ${nb} 篇 → 现 ${nc} 篇（限 ${Math.max(nb, 8)}）`);
 }
}
if (!rest.includes('--hexonly')) for (const w of WORDS) { const x = totB.get(w), y = totC.get(w); if (y > 3 * x + 10) out.push(`全库\t${w}\t开工 ${x} 次 → 现 ${y} 次（限 ${3 * x + 10}）`); }
if (rest.includes('--list')) for (const x of out) console.log(x);
console.log(JSON.stringify({item, over: out.length}));
if (out.length) process.exitCode = 1;
