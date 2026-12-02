import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

// 宠物找回结论规则（docs/review/LOST_PET_POLICY_20261201.md，用户 2026-12-01 定）。
const require = createRequire(import.meta.url);
process.chdir(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const {petVerdicts, PET_UP, PET_DOWN} = require('../scripts/review/lost-pet-verdicts.cjs');
const V = petVerdicts();
const at = (hex, line, month) => V.find(v => v.hex === hex && v.line === line && v.month === month);

test('只判找回与找不回，全量分布为定案数字', () => {
 assert.equal(V.length, 1920);
 assert.deepEqual([...new Set(V.map(v => v.v))].sort(), ['difficult', 'favourable']);
 assert.equal(V.filter(v => v.v === 'favourable').length, 711);
 assert.equal(V.filter(v => /物不失/.test(v.why)).length, 73);
});

test('《失物占》比和专条（B4）：比和、克体之卦不在旺相、不皆衰、结局不克不泄，判找回', () => {
 // 蛊九二戌月：变用艮与体比和，体旺，克体之巽、震皆囚（回测 pet-01，实际找回）。
 const v = at(18, 2, 'seasonal-earth');
 assert.equal(v.v, 'favourable');
 assert.match(v.why, /物不失/);
 // 睽六五亥月：体兑与比和之乾皆休，盘中无生体之卦——「皆是衰卦」，专条不用（pet-05）。
 const u = at(38, 5, 'winter-water');
 assert.equal(u.v, 'difficult');
 assert.doesNotMatch(u.why, /物不失/);
 // 谦六五午月：本用坤与体艮比和，但克体之震木得坎水生而无制，作有力，专条不翻（回测 pet-10）。
 const w = at(15, 5, 'summer-fire');
 assert.equal(w.v, 'difficult');
 assert.doesNotMatch(w.why, /物不失/);
});

test('寻宠专属爻辞：讼上九、渐九三、丰上六翻为找不回；不收的三条与旧井无禽不在表中', () => {
 for (const [h, l] of [[6, 6], [53, 3], [55, 6]]) for (const m of ['spring-wood', 'summer-fire', 'autumn-metal', 'winter-water', 'seasonal-earth']) {
  const v = at(h, l, m);
  assert.equal(v.v, 'difficult', `${h}/${l}/${m}`);
 }
 for (const k of ['61-4', '8-5', '34-5', '48-1']) assert.ok(!PET_UP[k] && !PET_DOWN[k], k);
 assert.equal(Object.keys(PET_UP).length, 10);
 assert.equal(Object.keys(PET_DOWN).length, 11);
});
