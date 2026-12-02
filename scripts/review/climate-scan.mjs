// 宠物找回月稿：不按月令推气候、节日（读者在美国各地，月令只是五行旺衰）。2026-12-02 首爻通读查出，接进 monthly-gate。
// 用法：node scripts/review/climate-scan.mjs <问项> [--hex N] [--list]
import {readFileSync, existsSync} from 'node:fs';
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? Number(rest[hi + 1]) : null, list = rest.includes('--list');
const RE = /天冷|天寒|天热|天凉|寒冬|严冬|酷暑|盛夏|炎热|酷热|寒冷|冷天|热天|夜长|昼长|添衣|保暖|中暑|冻着|年关|岁末年初|过年|春节|圣诞|感恩节|下雪|积雪|结冰|雨季|梅雨/u;
const out = [];
for (let h = 1; h <= 64; h++) {
 if (only && h !== only) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`;
 if (!existsSync(p)) continue;
 const j = JSON.parse(readFileSync(p, 'utf8')), arts = Array.isArray(j) ? j : j.articles;
 for (const a of arts) for (const t of [a.title, a.short, ...(a.paragraphs || []), typeof a.timing === 'string' ? a.timing : JSON.stringify(a.timing)]) { const m = String(t ?? '').match(RE); if (m) out.push(`${h}/${a.movingLine}/${a.monthBranch}\t${m[0]}\t${String(t).slice(Math.max(0, m.index - 12), m.index + 12)}`); }
}
if (list) for (const o of out) console.log(o);
console.log(JSON.stringify({item, hits: out.length}));
process.exit(out.length ? 1 : 0);
