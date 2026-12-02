// 宠物找回改用定稿口径作者源（2026-12-01，口径见 docs/review/LOST_PET_POLICY_20261201.md，用户已定）。旧稿移到 legacy-v1/ 留档。
// 结论取 lost-pet-verdicts.cjs。专业说明（第 9 栏）、计算说明、爻辞读法以复合同盘为底稿：复合已过体衰、篇名、间接作用、跨月「最」、
// 口径审计等订正，是现有最干净的一份。由作者按本问项（主章《失物占》、旁证《行人占》、比和专条、寻宠爻辞表）整行改写后，再写月稿。
// 应期沿用本问项旧稿（种类、位置、方法不改，至多一个事件）；正文（第 3–8 栏）暂放旧稿，月稿写定后回写。只建一次。
// 用法：node scripts/review/lost-pet-v3-init.cjs
const fs = require('fs'), crypto = require('crypto');
const {petVerdicts} = require('./lost-pet-verdicts.cjs');
const item = 'lost-pet-recovery', QID = 'search.pets.recovery', base = 'relationship-reconciliation';
const dir = `sources/editorial/${item}/`, legacy = dir + 'legacy-v1/', bd = `sources/editorial/${base}/`;
if (fs.existsSync(legacy)) throw new Error('已建过');
fs.mkdirSync(legacy); fs.mkdirSync(dir + 'polish-v5', {recursive:true}); fs.mkdirSync(dir + 'review-v2', {recursive:true});
for (const f of fs.readdirSync(dir).filter(f => /^hex-\d{3}\.json$/.test(f))) fs.renameSync(dir + f, legacy + f);
const V = petVerdicts();
const F = ['title', 'short', 'opening', 'process', 'ending', 'summary'];
const LABEL = {favourable:'找回', difficult:'找不回'};
const sha = o => crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
const stat = {rows:0, changedFromOld:0, oldConditional:0, differsFromBase:0};
for (let h = 1; h <= 64; h++) {
 const id = String(h).padStart(3, '0');
 const bs = JSON.parse(fs.readFileSync(bd + `hex-${id}.json`, 'utf8'));
 const bsRev = JSON.parse(fs.readFileSync(bd + `review-v2/hex-${id}.json`, 'utf8'));
 const bsPol = JSON.parse(fs.readFileSync(bd + `polish-v5/hex-${id}.json`, 'utf8'));
 const old = JSON.parse(fs.readFileSync(legacy + `hex-${id}.json`, 'utf8'));
 const rows = [], pol = [], rev = [];
 bs.forEach((e, i) => {
  const o = old[i], v = V.find(x => x.hex === h && x.line === e[0] && x.month === e[1]);
  if (o[0] !== e[0] || o[1] !== e[1]) throw new Error('order ' + id + '#' + i);
  if (Array.isArray(o[10]) && o[10].length > 1) throw new Error('two events ' + id + '#' + i);
  stat.rows++; if (v.v !== o[2]) stat.changedFromOld++; if (o[2] === 'conditional') stat.oldConditional++; if (v.v !== e[2]) stat.differsFromBase++;
  const oldCopy = Object.fromEntries(F.map((f, k) => [f, o[3 + k]]));
  rows.push([e[0], e[1], v.v, ...F.map(f => oldCopy[f]), e[9], JSON.parse(JSON.stringify(o[10]))]);
  const key = `${QID}/${h}/${e[0]}/${e[1]}`;
  pol.push({key, outcome:v.v, original:oldCopy, polished:{...oldCopy}, hashBefore:sha(oldCopy), hashAfter:sha(oldCopy), changedFields:[],
   reasons:`按定稿口径补判（2026-12-01，用户定）：${v.why}。旧结论 ${o[2]}。专业说明以复合同盘第 9 栏为底稿，待按本问项整行改写；正文待逐月长稿写定后回写。`, checks:{},
   calculationNotes:[...(bsPol[i].calculationNotes ?? [])], status:'POLISH_COMPLETED', editor:'claude-opus-5-5', date:'2026-12-01', textFinal:false,
   oldOutcome:o[2], itemRule:LABEL[v.v] + '：' + v.why, oldBasis:o[9], judgmentBase:'relationship-reconciliation col9 (same board)'});
  const br = JSON.parse(JSON.stringify(bsRev[i]));
  rev.push({...br, key, oldOutcome:o[2], newOutcome:v.v, changed:o[2] !== v.v, final:{...(br.final ?? {}), to:v.v, itemRule:LABEL[v.v] + '：' + v.why},
   derivedFrom:'relationship-reconciliation review-v2（同盘同爻）+ 寻宠比和专条与专属爻辞，见 docs/review/LOST_PET_POLICY_20261201.md；lineReading 仍是复合读法，待按本问项改', reviewer:'claude-opus-5-5', date:'2026-12-01'});
 });
 fs.writeFileSync(dir + `hex-${id}.json`, JSON.stringify(rows, null, 2) + '\n');
 fs.writeFileSync(dir + `polish-v5/hex-${id}.json`, JSON.stringify(pol, null, 1) + '\n');
 fs.writeFileSync(dir + `review-v2/hex-${id}.json`, JSON.stringify(rev, null, 1) + '\n');
}
console.log(item, JSON.stringify(stat));
