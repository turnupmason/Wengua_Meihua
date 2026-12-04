// 应期第二版：逐月长稿补了取期的篇带 timingUpgrade，把 old 填成五气稿原第 10 栏（只填记录，不改正文与取期）。
// 用法：node scripts/review/fill-timing-upgrade-old.mjs interview-pass <卦序>
import {readFileSync, writeFileSync} from 'node:fs';
import {loadHex, oldFor, stem, SOURCE_DIR} from './interview-monthly-lib.mjs';
const [item, h] = process.argv.slice(2);
if (item !== 'interview-pass') throw new Error('目前只接面试（其余问项用各自的 lib）');
const id = Number(h), bundle = await loadHex(id), path = `${SOURCE_DIR}/${stem(id)}.json`;
const src = JSON.parse(readFileSync(path, 'utf8')); let n = 0;
for (const a of src.articles) {
 if (!a.timingUpgrade) continue;
 const old = oldFor(bundle, a); if (!old) throw new Error('No column-10 row for ' + a.movingLine + '/' + a.monthBranch);
 a.timingUpgrade.old = old[10]; n++;
}
writeFileSync(path, JSON.stringify(src, null, 2) + '\n');
console.log(JSON.stringify({hex: id, filled: n}));
