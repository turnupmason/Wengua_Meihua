// 宠物找回逐盘资料（2026-12-01）：每行列盘面（一层间接作用已调整）、定案结论与依据、底稿第 9 栏（复合同盘）、旧稿依据（寻宠旧稿第 9 栏，只供参考现实寻找的写法，结论以定案为准）。
// 用法：node scripts/review/pet-packet.cjs <卦序>
const fs = require('fs');
const {execSync} = require('child_process');
const {petVerdicts} = require('./lost-pet-verdicts.cjs');
const h = Number(process.argv[2]); if (!h) throw new Error('卦序?');
const id = String(h).padStart(3, '0');
const V = petVerdicts().filter(v => v.hex === h);
const cur = JSON.parse(fs.readFileSync(`sources/editorial/lost-pet-recovery/hex-${id}.json`, 'utf8'));
const old = JSON.parse(fs.readFileSync(`sources/editorial/lost-pet-recovery/legacy-v1/hex-${id}.json`, 'utf8'));
const table = execSync(`node scripts/review/indirect-audit.mjs lost-pet-recovery --table --hex ${h}`).toString().split('\n').filter(l => /^\d+#/.test(l));
cur.forEach((d, i) => {
 const v = V.find(x => x.line === d[0] && x.month === d[1]);
 const t = table.find(l => l.startsWith(`${h}#${i}\t`)) || '';
 console.log(`== ${h}#${i}  ${d[0]}爻 ${d[1]}  定案：${v.v === 'favourable' ? '能找回' : '找不回'}`);
 console.log(`盘面：${t.split('\t').slice(2).join('  ')}`);
 console.log(`依据：${v.why}`);
 console.log(`底稿第9栏（复合同盘，须整行改写）：${d[9]}`);
 console.log(`寻宠旧稿依据（旧口径，只供参考）：${old[i][9]}`);
 console.log('');
});
