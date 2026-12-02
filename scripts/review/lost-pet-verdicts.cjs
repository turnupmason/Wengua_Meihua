// 宠物找回（search.pets.recovery）结论规则（2026-12-01，用户定，口径见 docs/review/LOST_PET_POLICY_20261201.md）。
// 能否类，只判找回 favourable／找不回 difficult。体为主人，用为找回这件事（宠物）。主章《失物占》（574 行），旁证《行人占》（567 行）。
// 判法：定稿三档 → 有条件按结局拆 → 《失物占》比和专条（B4，见 sameNoLoss）→ 寻宠专属爻辞只翻一次。
// 比和专条（用户 2026-12-01 定 B）：《失物占》「体用比和，物不失矣」。本用或变用与体比和，且克体之卦（按一层间接作用调整后）都不在旺相，判找回；四类盘不用（见 sameNoLoss）。
// 爻辞表只用寻宠表，不套确定关系底表的泛辞；中孚六四「马匹亡」、比九五「失前禽」、大壮六五「丧羊」不收，井初六「旧井无禽」删去（用户 2026-12-01 定）。
const fs = require('fs');
const {tierFinal} = require('./policy-final.cjs');
const {split} = require('./binary.cjs');
const {adjust} = require('./indirect-test.cjs');
const {lineFlip} = require('./establishment-verdicts.cjs');
const ORDERS = ['spring-wood', 'summer-fire', 'autumn-metal', 'winter-water', 'seasonal-earth'];
const P4 = ['use', 'body_mutual', 'use_mutual', 'changed_use'];
const strong = q => q === '旺' || q === '相';
const PET_UP = {
 '38-1':'睽初九「丧马，勿逐，自复」：所失之马不追自回',
 '51-2':'震六二「亿丧贝……勿逐，七日得」：失而复得',
 '63-2':'既济六二「妇丧其茀，勿逐，七日得」：失而复得',
 '40-2':'解九二「田获三狐」：隐伏之物得获',
 '57-4':'巽六四「田获三品」：田猎有获',
 '40-6':'解上六「公用射隼于高墉之上，获之」：所求得获',
 '24-1':'复初九「不远复」：失之不远而复',
 '9-1':'小畜初九「复自道」：从原路回来',
 '9-2':'小畜九二「牵复」：牵引而回',
 '24-2':'复六二「休复」：美善之复',
};
const PET_DOWN = {
 '3-3':'屯六三「即鹿无虞，惟入于林中」：追逐无凭，所逐入林',
 '25-3':'无妄六三「或系之牛，行人之得，邑人之灾」：牛为路人所得，失者受损',
 '32-4':'恒九四「田，无禽」：劳而无获',
 '44-4':'姤九四「包无鱼」：所有之物失去',
 '56-6':'旅上九「丧牛于易」：所畜之牛失去',
 '6-6':'讼上九「终朝三褫之」：所得终必失之',
 '24-6':'复上六「迷复」：迷而不复',
 '53-3':'渐九三「夫征不复」：去而不回',
 '47-1':'困初六「入于幽谷，三岁不觌」：隐入难见',
 '55-6':'丰上六「阒其无人，三岁不觌」：久不得见',
 '62-6':'小过上六「弗遇过之，飞鸟离之」：弗遇而远去',
};
// 比和专条：返回 {hit, note}。2026-12-01 用户定 B4，两类盘不用专条：
//   一、体与比和之卦（原态）都无气（休、囚、死），盘中无生体之卦能救——《体用衰旺之诀》「内外并无生体，虽体之卦党多，皆是衰卦，终不吉也」；
//   二、结局变用克体或泄体——「变卦克体，事于末后，必有不吉」（798 行）、《失物占》「体生用，物难见」，「变为事占之终应」。
// 2026-12-02 用户再定，另两类也不用专条：
//   三、本用泄体（本用泄、变用比和）——《失物占》「体生用，物难见」；定稿 R1c 判不成，网上家人九三、旅初六、噬嗑上九三例皆未成；
//   四、定稿以卦象主断之盘（第十一节，无生无克）——卦象已定，专条不翻。
const weak = q => q === '休' || q === '囚' || q === '死';
function sameNoLoss(fx, t) {
 const a = adjust(fx), q = k => a.n[k].slice(-1), raw = k => fx.n[k].slice(-1);
 const eq = ['use', 'changed_use'].filter(k => fx.rel[k] === 'equal');
 if (!eq.length) return {hit:false};
 const K = P4.filter(k => fx.rel[k] === 'use_controls_body');
 if (K.some(k => strong(q(k)))) return {hit:false};
 const party = P4.filter(k => fx.rel[k] === 'equal');
 const sheng = P4.some(k => fx.rel[k] === 'use_generates_body');
 if (!sheng && weak(raw('body')) && party.every(k => weak(raw(k)))) return {hit:false, blocked:'皆是衰卦'};
 if (['use_controls_body', 'body_generates_use'].includes(fx.rel.changed_use)) return {hit:false, blocked:'结局克体或泄体'};
 if (fx.rel.use === 'body_generates_use') return {hit:false, blocked:'本用泄体'};
 if (t && /卦象主断/.test(t.why)) return {hit:false, blocked:'卦象主断'};
 return {hit:true, note:`《失物占》「体用比和，物不失矣」：${eq.map(k => k === 'use' ? '本用' : '变用').join('、')}与体比和，克体之卦皆不在旺相，体与比和之卦有气或盘中有生体之卦、结局不克体不泄体，判找回`};
}
function petOf(fx, hexId, changedId, line) {
 const key = hexId + '-' + line;
 const t = tierFinal(fx, hexId, changedId, false);
 let d0 = split(t, fx, 'end');
 let why = t.why + (t.t === 'C' ? ' → 有条件按结局拆为' + (d0 === 'F' ? '找回' : '找不回') : '');
 if (d0 === 'D') { const s = sameNoLoss(fx, t); if (s.hit) { d0 = 'F'; why += ' → ' + s.note; } else if (s.blocked) why += ' → 比和专条不用：' + ({
  '皆是衰卦':'体与比和之卦皆无气、盘中无生体之卦，「内外并无生体，虽体之卦党多，皆是衰卦，终不吉也」',
  '本用泄体':'本用泄体，《失物占》「体生用，物难见」，卦用最紧，与定稿 R1c（本用泄、变用比和判不成）同理',
  '卦象主断':'此盘无生无克，定稿以卦象主断，专条不翻',
 }[s.blocked] ?? '结局变用' + (fx.rel.changed_use === 'use_controls_body' ? '克体，「变卦克体，事于末后，必有不吉」' : '泄体，「体生用，物难见」') + '，「变为事占之终应」'); }
 // 爻辞只翻一次，翻档条件同定稿第十三节第 3 步（establishment-verdicts.cjs lineFlip）。
 const s = lineFlip(t, d0, fx, key, PET_DOWN, PET_UP);
 if (s.note) why += ' → ' + s.note.replace(/不成/g, '找不回').replace(/为成/g, '为找回');
 return {v:s.done === 'F' ? 'favourable' : 'difficult', tier:t.t, split:d0, final:s.done, why};
}
function petVerdicts() {
 const out = [];
 for (let h = 1; h <= 64; h++) {
  const id = String(h).padStart(3, '0');
  const j = JSON.parse(fs.readFileSync(`data/authored-readings/exam/hex-${id}.json`, 'utf8'));
  for (let line = 1; line <= 6; line++) for (const month of ORDERS) {
   const r = j.rows.find(x => x.movingLine === line && x.monthOrder === month);
   const fx = {n:Object.fromEntries(r.facts.nodes.map(x => [x.role, x.trigram + x.element + x.qi])), rel:Object.fromEntries(r.facts.directRelations.map(x => [x.role, x.type])), text:''};
   out.push({hex:h, line, month, ...petOf(fx, h, r.stageIds.at(-1), line)});
  }
 }
 return out;
}
module.exports = {PET_UP, PET_DOWN, sameNoLoss, petOf, petVerdicts};
if (require.main === module) {
 const V = petVerdicts(), c = {};
 for (const v of V) c[v.v] = (c[v.v] || 0) + 1;
 const flips = V.filter(v => /爻辞翻/.test(v.why)).map(v => `${v.hex}/${v.line}/${v.month}`);
 const same = V.filter(v => /物不失/.test(v.why)).length;
 console.log(JSON.stringify({total:V.length, ...c, sameNoLoss:same, lineFlips:flips.length}));
 if (process.argv.includes('--flips')) console.log(flips.join('\n'));
}
