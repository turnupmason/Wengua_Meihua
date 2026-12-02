// 同一爻十二篇不反复引同一段注疏（王注、孔疏、程传、本义）：同一段引文（≥6 字）在同爻两篇以上出现即报。
// 2026-12-02 宠物找回换人通读反复查出（需、讼、师、比、泰、否），做成检查，接进 monthly-gate（宠物找回）。
// 用法：node scripts/review/line-quote-repeat.mjs <问项> [--hex N] [--list]
import {readFileSync, existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? Number(rest[hi + 1]) : null, list = rest.includes('--list');
const MARK = /(?:王注|王弼注?|王弼说|孔疏|孔颖达疏?|正义|程传|程颐|伊川|本义|朱熹|朱子)[^「。]{0,12}「([^」]{6,})」/gu;
// 寻宠翻档爻的依据句（PET_UP／PET_DOWN 释义）每篇都要讲，不算重复。
const {PET_UP, PET_DOWN} = item === 'lost-pet-recovery' ? require('./lost-pet-verdicts.cjs') : {PET_UP:{}, PET_DOWN:{}};
const norm = s => s.replace(/[，。、；：！？“”‘’\s]/gu, '');
const EXEMPT = [...Object.values(PET_UP), ...Object.values(PET_DOWN)].map(v => norm(v.split('：').pop()));
const out = [];
for (let h = 1; h <= 64; h++) {
 if (only && h !== only) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`;
 if (!existsSync(p)) continue;
 const j = JSON.parse(readFileSync(p, 'utf8')), arts = Array.isArray(j) ? j : j.articles;
 for (let line = 1; line <= 6; line++) {
  const seen = new Map();
  for (const a of arts.filter(x => x.movingLine === line)) {
   const txt = [a.title, a.short, ...(a.paragraphs || [])].join('\n');
   for (const m of txt.matchAll(MARK)) { const k = norm(m[1]); if (k.length < 6) continue; if (EXEMPT.some(e => e.includes(k) || k.includes(e))) continue; const arr = seen.get(k) || new Set(); arr.add(a.monthBranch); seen.set(k, arr); }
  }
  for (const [k, set] of seen) if (set.size > 1) out.push(`${h}/${line}\t${[...set].join('、')}\t「${k}」`);
 }
}
if (list) for (const o of out) console.log(o);
console.log(JSON.stringify({item, repeats: out.length}));
process.exit(out.length ? 1 : 0);
