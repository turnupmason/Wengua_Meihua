// 宠物找回：口径改定后把新结论写回作者源（第 2 栏、polish-v5 outcome/itemRule、review-v2 newOutcome/final），列出结论变动的行（2026-12-01 用户定 B4 后用）。
// 第 9 栏、计算说明、爻辞读法不在此改；结论变动的行由写手按新结论整行重写。用法：node scripts/review/lost-pet-reverdict.cjs [--write]
const fs = require('fs');
const {petVerdicts} = require('./lost-pet-verdicts.cjs');
const write = process.argv.includes('--write'), dir = 'sources/editorial/lost-pet-recovery/';
const V = petVerdicts(), LABEL = {favourable:'找回', difficult:'找不回'}, changed = [];
for (let h = 1; h <= 64; h++) {
 const id = String(h).padStart(3, '0');
 const s = JSON.parse(fs.readFileSync(dir + `hex-${id}.json`, 'utf8'));
 const p = JSON.parse(fs.readFileSync(dir + `polish-v5/hex-${id}.json`, 'utf8'));
 const r = JSON.parse(fs.readFileSync(dir + `review-v2/hex-${id}.json`, 'utf8'));
 s.forEach((d, i) => {
  const v = V.find(x => x.hex === h && x.line === d[0] && x.month === d[1]);
  p[i].itemRule = LABEL[v.v] + '：' + v.why; r[i].final = {...(r[i].final ?? {}), to:v.v, itemRule:LABEL[v.v] + '：' + v.why};
  if (d[2] !== v.v) { changed.push(`${h}#${i}\t${d[0]}/${d[1]}\t${d[2]} → ${v.v}\t${v.why}`); d[2] = v.v; p[i].outcome = v.v; r[i].newOutcome = v.v; r[i].changed = r[i].oldOutcome !== v.v; }
 });
 if (write) { fs.writeFileSync(dir + `hex-${id}.json`, JSON.stringify(s, null, 2) + '\n'); fs.writeFileSync(dir + `polish-v5/hex-${id}.json`, JSON.stringify(p, null, 1) + '\n'); fs.writeFileSync(dir + `review-v2/hex-${id}.json`, JSON.stringify(r, null, 1) + '\n'); }
}
for (const c of changed) console.log(c);
console.log(JSON.stringify({changed:changed.length, write}));
