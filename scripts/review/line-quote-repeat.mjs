// 同一爻十二篇不反复引同一段注疏（王注、孔疏、程传、本义）：同一段引文（≥6 字）在同爻两篇以上出现即报。
// 2026-12-02 宠物找回换人通读反复查出（需、讼、师、比、泰、否），做成检查，接进 monthly-gate（宠物找回）。
// 用法：node scripts/review/line-quote-repeat.mjs <问项> [--hex N] [--list]
import {readFileSync, existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? Number(rest[hi + 1]) : null, list = rest.includes('--list');
// 注疏标记后、同一句里的每一段引文都算（2026-12-02 修：原先只取第一段、且少于 6 字不算，漏了「以谦为本」一类）。
// 句末以引号外的句号为准（引文内带句号的不截断）。
const MARK = /(?:王注|王弼注?|王弼说|孔疏|孔颖达疏?|正义|程传|程颐|伊川|本义|朱熹|朱子)(?:[^。「]|「[^」]*」)*/gu;
const Q = /「([^」]{4,})」/gu;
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
  // 本爻爻辞、小象原句可在各篇引用，不算重引注疏。
  const ex = (() => { try { const r = JSON.parse(readFileSync(`data/authored-readings/exam/hex-${String(h).padStart(3, '0')}.json`, 'utf8')).rows.find(x => x.movingLine === line); return norm(String(r.movingLineText || '') + String(r.facts?.movingLine?.image || '')); } catch { return ''; } })();
  const seen = new Map();
  for (const a of arts.filter(x => x.movingLine === line)) {
   const txt = [a.title, a.short, ...(a.paragraphs || [])].join('\n');
   // 2026-12-02 再修：引文按逗号、分号拆成子句逐条比（≥5 字），整句不同而半句相同的重引也算。
   for (const seg of txt.matchAll(MARK)) for (const m of seg[0].matchAll(Q)) for (const cl of (m[1].split(/[，；。、：！？]/u).length > 1 ? [m[1], ...m[1].split(/[，；。、：！？]/u)] : [m[1]])) { const k = norm(cl); if (k.length < (cl === m[1] ? 4 : 5)) continue; if (EXEMPT.some(e => e.includes(k) || k.includes(e))) continue; if (ex.includes(k)) continue; const arr = seen.get(k) || new Set(); arr.add(a.monthBranch); seen.set(k, arr); }
  }
  for (const [k, set] of seen) if (set.size > 1) out.push(`${h}/${line}\t${[...set].join('、')}\t「${k}」`);
 }
}
if (list) for (const o of out) console.log(o);
console.log(JSON.stringify({item, repeats: out.length}));
process.exit(out.length ? 1 : 0);
