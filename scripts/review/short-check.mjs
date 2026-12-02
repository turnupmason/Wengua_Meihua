// 逐月长稿简断（short）须过 App 的摘要规则 checkInterviewShort：不出现应期、吉应、凶应、窗口、候选日期、起卦、换算、计算说明、计算依据、卦气、月令、旬空、半空、干支（2026-12-02，宠物找回开写前接进 monthly-gate）。
// 用法：node scripts/review/short-check.mjs <问项> [--hex N] [--list]
import {readFileSync, existsSync} from 'node:fs';
import {checkInterviewShort} from '../../src/interview-decision-checks.js';
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? Number(rest[hi + 1]) : null, list = rest.includes('--list');
const out = [];
for (let h = 1; h <= 64; h++) {
 if (only && h !== only) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`;
 if (!existsSync(p)) continue;
 const j = JSON.parse(readFileSync(p, 'utf8')), arts = Array.isArray(j) ? j : j.articles;
 for (const a of arts) { try { checkInterviewShort(a.short); } catch { const m = String(a.short ?? '').match(/应期|吉应|凶应|窗口|候选日期|起卦|换算|计算说明|计算依据|卦气|月令|旬空|半空|干支/); out.push(`${h}/${a.movingLine}/${a.monthBranch}\t${m ? m[0] : '空'}`); } }
}
if (list) for (const o of out) console.log(o);
console.log(JSON.stringify({item, bad: out.length}));
process.exit(out.length ? 1 : 0);
