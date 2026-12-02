// 逐月长稿口径审计（2026-12-01）：把复合、新桃花写作中逐条裁定、靠派单文字约束而屡被违反的口径，按盘面做成会拦的检查。
// 盘面取考试同盘运行数据（与 indirect-audit 同源）。用法：node scripts/review/rule-audit.mjs <问项> [--hex 1,2] [--list] [--col9]
// 各条依据见 docs/review/LOVE_WRITER_PROMPT.md「前批写手查出、协调者已裁定的事项」。
import {readFileSync, existsSync} from 'node:fs';
import {QI} from './monthly-lib.mjs';
const args = process.argv.slice(2), item = args[0], list = args.includes('--list'), col9 = args.includes('--col9');
const hi = args.indexOf('--hex'), only = hi >= 0 ? new Set(args[hi + 1].split(',').map(Number)) : null;
const GEN = {木:'火', 火:'土', 土:'金', 金:'水', 水:'木'}, KE = {木:'土', 土:'水', 水:'火', 火:'金', 金:'木'};
const ROLES = ['use', 'use_mutual', 'body_mutual', 'changed_use'];
// 受制之卦的力说成仍厚，或按制它一方的旺衰定减多少、把一层作用说过头。
const R_RESTRAINED = /[截]去大半|仍实|仍重|仍厚|仍是实|仍有分量|仍压得住|仍不轻|分量仍不|减得有限|削去的有限|减得不多|削得不重|拦去的有限|折得轻|打得轻|轻轻一折|几乎原样|原样送|托底的力实在|[拦削灭克截挡]去大半|几乎克不动|仍是实在的(?:扶持|帮扶|帮衬|帮助)/u;
// 用党多的盘说体有力（否定说法不算）。
const R_USEPARTY = /你[^，。；]{0,8}(?<![没无不要])(?:有余力|有力气|精神足|底气足|有底气|有精神)|不作(?:体势)?衰论/u;
// 反衬、否定、条件句不算违规：说的是「与此相反」「要有……才」「不是你有余力」。
const CONTRAST = /相反|此时正旺|反过来|反着|并不衰|不衰|不作数|不是你|才能|才走得|要体有|要你有|若|如果|看似|以为|最该|不必为了/u;
// 体不旺而借乘旺句或其转述。
const R_NODAHAI = /免于大害|亦无大害|无大害|不成大害|没有大害/u;
// 安慰口气。
const R_CONSOLE = /差在一线|离成不远|只差一步就成|差一点就成|差得不多/u;
// 引成之迟同处写顺成或不迟。
const R_CHI = /成而不迟|几乎不迟|迟不显|迟得不明显|几不见迟|迟[^。，；]{0,10}几乎不显|不见迟/u;
// 克体之卦得生而盛，却说成轻、无分量。
const R_STRONG_LIGHT = /几乎觉不出|几乎没有分量|无足轻重|几乎克不动|克不动你|分量很轻/u;
const out = [];
for (let h = 1; h <= 64; h++) {
 if (only && !only.has(h)) continue;
 const id = String(h).padStart(3, '0'), dp = `data/authored-readings/exam/hex-${id}.json`, mp = `sources/editorial/${item}/monthly/hex-${id}.json`, sp = `sources/editorial/${item}/hex-${id}.json`;
 if (!existsSync(dp) || !existsSync(col9 ? sp : mp)) continue;
 const rows = JSON.parse(readFileSync(dp, 'utf8')).rows.filter(r => r.baseProse !== false);
 // --col9：审五气源第 9 栏（专业说明），每行当一篇，篇键写作「卦#行」。
 const arts = col9 ? JSON.parse(readFileSync(sp, 'utf8')).map((d, i) => ({movingLine: d[0], season: d[1], idx: i, title: '', short: '', paragraphs: [String(d[9] || '')]}))
  : (j => Array.isArray(j) ? j : j.articles)(JSON.parse(readFileSync(mp, 'utf8')));
 for (const a of arts) {
  const r = rows.find(x => x.movingLine === a.movingLine && x.monthOrder === (a.season || QI[a.monthBranch])); if (!r) continue;
  const node = role => r.facts.nodes.find(n => n.role === role);
  const body = node('body'), use = node('use');
  const effs = r.decision?.indirectEffectsApplied || [];
  const restrained = effs.some(e => /weakened/.test(e.effect));
  const useParty = use.element !== body.element && ['use_mutual', 'body_mutual', 'changed_use'].filter(q => node(q)?.element === use.element).length >= 2;
  const same = ROLES.filter(q => node(q)?.element === body.element).length;
  const sheng = ROLES.some(q => GEN[node(q)?.element] === body.element);
  const tiKeYong = ROLES.some(q => KE[body.element] === node(q)?.element);
  const key = col9 ? `${h}#${a.idx}(${a.movingLine}/${a.season})` : `${h}/${a.movingLine}/${a.monthBranch}`;
  const txt = [a.title, a.short, ...a.paragraphs].join('\n');
  const sents = txt.split(/[。；\n]/u);
  const hit = (rule, re, cond = true, skip = null) => { if (!cond) return; for (const s of sents) { const t = s.replace(/体卦虽衰，亦无大害也|小有言语之伤而无大害|虽未至于大害/gu, ''); if (re.test(t) && !(skip && skip.test(t))) out.push(`${key}\t${rule}\t${s.trim()}`); } };
  // 受制之卦本身处死、处囚时「几乎克不动」可留；泄耗、日常之「实」不属受制之卦。
  hit('受制之卦说成仍厚或减得有限', R_RESTRAINED, restrained, /泄|日子|日常|为你所克|(?:死|囚)[^。]{0,16}几乎克不动/u);
  // 2026-12-02 宠物找回起：受制之卦不写「仍压着」（复合、新桃花已写完的稿另列清单，不在此拦）。
  hit('受制之卦说成仍压', /仍压在|都压着|仍压着/u, restrained && item === 'lost-pet-recovery', /为你所克|受你所克/u);
  // 2026-12-02 宠物找回起：休、囚不写「受月令所制」（只死才是受当令所克）；写手反复犯，做成检查。
  hit('休囚说成受月令所制', /(?:休|囚)[^。；，]{0,12}(?:受月令所制|受时令所制|被时令压|被月令压)|(?:受月令所制|受时令所制|被时令压|被月令压)[^。；，]{0,6}(?:休|囚)/u, item === 'lost-pet-recovery');
  // 2026-12-02 宠物找回：开脱套话（通读整批删过）。
  hit('开脱套话', /不是你(?:哪一步)?(?:做错|没做好)|与你出了多少力无关|与查找是否用心无关|不是怪谁|不是在怪你|不是说你已经|怪不到你|不是哪一步(?:做错|没做到)|不在你做了什么|不是做法出了错/u, item === 'lost-pet-recovery');
  // 2026-12-02 宠物找回：旺衰不讲成主人的体力、心绪（通读反复查出）。
  hit('旺衰说成体力心绪', /体力|心力|身体(?:撑|吃不消|扛)|跑累|跑不了远路|跑不动|跑不远|精力|硬撑|精神好|跑得动|腿脚|熬夜|累倒|心里越急|体力好|越找越乏|找得乏|疲累|疲惫|心里急|容易心急|容易急躁|心气先垮|精力足|精力不济|累垮/u, item === 'lost-pet-recovery');
  // 2026-12-02 宠物找回：克体之卦得生作有力时不写「伤不到」「压不倒你」，写「承得住」。
  hit('得生有力之克说成伤不到', /伤不到|伤不了你|压不倒你|动不了你/u, item === 'lost-pet-recovery' && body.qi !== '旺' && effs.some(e => e.effect === 'control-strengthened'), /不是|并非|不等于/u);
  hit('用党多说体有力', R_USEPARTY, useParty, CONTRAST);
  // 只拦提到该卦卦名、又无转折（「可它」「偏偏」「按有力」）的句子。
  for (const e of effs.filter(e => e.effect === 'control-strengthened')) { const tg = node(e.role)?.trigram; if (tg) hit('得生而盛之克说成轻', new RegExp(tg + '[^。；]{0,16}(?:' + R_STRONG_LIGHT.source + ')', 'u'), true, /为你所克|受你所克|你克|可它|偏偏|按有力|却|本来|照理|按理/u); }
  hit('体不旺称无大害', R_NODAHAI, body.qi !== '旺');
  hit('安慰口气', R_CONSOLE, true, /以为|不是一点|不是差/u);
  hit('成之迟写成不迟', R_CHI, tiKeYong);
  hit('皆是衰卦用于有生体之盘', /皆是衰卦/u, sheng);
  hit('同气只一处称体党多', /体党多而体势盛|体党虽盛|体党(?:盛|成势|成群)|体用总诀[^。；]{0,12}体党/u, same < 2, /用党多则体势衰|反过来|相反/u);
  // 宠物找回：变用比和同样算「体用比和」（本用克体而克体之卦无气者照样判找回），不许拿「比和只在变卦」作专条不用的理由（2026-12-02）。
  hit('变卦比和说成不算', /变卦而不在用卦|说的不是这种盘|指用卦(?:本身)?与体比和|只管用卦本身|比和须在本用|变卦比和不算|(?:比和|和)[^。；]{0,10}(?:只在变卦|出在变卦|只见于变卦|在变)[^。；]{0,24}(?:翻不|不算|用不上)|排在(?:末后|本用之后)|变卦一处[^。；]{0,20}翻不/u, item === 'lost-pet-recovery');
  hit('宜乘衰用于克体之卦不处死', /如克体卦气，则宜乘衰/u, !ROLES.some(q => KE[node(q)?.element] === body.element && node(q)?.qi === '死'), CONTRAST);
 }
}
if (list) for (const o of out) console.log(o);
const by = {}; for (const o of out) { const k = o.split('\t')[1]; by[k] = (by[k] || 0) + 1; }
console.log(JSON.stringify({item, col9, hits: out.length, byRule: by}));
process.exit(out.length ? 1 : 0);
