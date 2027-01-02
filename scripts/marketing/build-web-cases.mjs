// 官网 /meihua 的网上卦例对照（2026-12-01；2026-12-29 重核口径）。读 docs/marketing/cases/*.json 收集的公开卦例（原帖自述结果），
// 按同一盘（本卦、动爻、月令）取本馆现在的断语（sources/editorial/<问项>/monthly 的逐月稿；没有的用构建数据里的初稿，标 draft），
// 写到 apps/mobile/src/data/webCases.json；默认只显示的几例与总数写到 webCasesTop.json（页面直接带上，不等加载）。
// 对错（2026-12-29）：结果早已知道，断语后来又改过，所以每一版都算数（docs/marketing/cases/verdict-history.json）：
//   有一版与结果方向相反 → 断错；没有相反、但断语说「有条件」或结果只应验一部分 → 不算对也不算错；每一版都同向 → 断对。
//   原帖没写到结果的（wrong-reasons.json 的 noResult）不计入。不按人情改判。
// 只收梅花起卦的例子（六爻摇卦不收），本馆没有对应问项的不收。网上原断只留短摘，附出处链接。
//   node scripts/marketing/build-web-cases.mjs
import {readFile, readdir, writeFile, mkdir} from 'node:fs/promises';
import {loadLibrary} from '../../src/index.js';

const ITEM = {exam:'exam', admission:'exam', interview:'interview-pass', 'job-search':'interview-pass', promotion:'promotion-pay',
 probation:'workplace-probation', 'probation-intern':'workplace-probation', stability:'workplace-stability', 'job-change':'job-change',
 reconciliation:'relationship-reconciliation', establishment:'relationship-establishment', 'new-partner':'new-relationship-opportunity', confession:'confession-decision'};
const QUESTION = {exam:'这次考试能通过吗', 'interview-pass':'这次面试能通过吗', 'promotion-pay':'这次能晋升并随岗加薪吗', 'workplace-probation':'这次能顺利转正吗',
 'workplace-stability':'眼下这份工作稳不稳', 'job-change':'该不该换这份新工作', 'relationship-reconciliation':'这段感情能复合吗',
 'relationship-establishment':'我们能确定恋爱关系吗', 'new-relationship-opportunity':'近期有开始新感情的机会吗', 'confession-decision':'这次表白能成吗'};
const DOMAIN = {exam:'考试', 'interview-pass':'求职', 'promotion-pay':'晋升', 'workplace-probation':'转正', 'workplace-stability':'职场', 'job-change':'跳槽',
 'relationship-reconciliation':'复合', 'relationship-establishment':'感情', 'new-relationship-opportunity':'感情', 'confession-decision':'表白'};
// 结论三档：F 有利、C 有条件 / 先准备 / 有隐患、D 不利。
const TIER = {favourable:'F', conditional:'C', difficult:'D', stable:'F', watch:'C', strained:'D', switch:'F', prepare:'C', stay:'D'};
const LABEL = {
 exam:{F:'能过', D:'过不了'}, 'interview-pass':{F:'能过', D:'过不了'}, 'promotion-pay':{F:'能升', D:'升不了'}, 'workplace-probation':{F:'能转正', D:'转不了'},
 'workplace-stability':{F:'稳', C:'有隐患', D:'风险大'}, 'job-change':{F:'可以换', C:'可取，先准备再办', D:'宜留现职'},
 'confession-decision':{F:'可适度表达好感', C:'可接近，表达看分寸', D:'宜暂缓表白'},
 'new-relationship-opportunity':{F:'近期有机会', C:'有机会，要看条件', D:'近期难有'},
 'relationship-reconciliation':{F:'能复合', C:'有条件复合', D:'难复合'},
 'relationship-establishment':{F:'能确定', C:'有条件', D:'定不下来'},
};
const label = (item, t) => LABEL[item]?.[t] ?? {F:'能成', C:'有条件', D:'难成'}[t];
const WANT = {positive: 'F', partial: 'C', negative: 'D'};
/** 一例的对错：tiers 是各版结论，want 是原帖结果。 */
export const grade = (tiers, want) => want !== 'C' && tiers.some(t => t !== 'C' && t !== want) ? 'opposite' : want === 'C' || tiers.includes('C') ? 'partial' : 'same';
const clip = (s, n) => { s = String(s ?? '').replace(/[^\S\u00a0]+/g, ' ').replace(/“/g, '「').replace(/”/g, '」').trim(); return [...s].length > n ? [...s].slice(0, n).join('') + '……' : s; };

// 日期统一写成「1 月 23 日」（不断行空格）。
const dates = s => String(s ?? '').replace(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/g, (_, y, m, d) => `${y}年${+m}月${+d}日`)
 .replace(/(20\d\d)\/(\d{1,2})(?!\d)/g, (_, y, m) => `${y}年${+m}月`).replace(/(?<![\d.])(\d{1,2})[-/](\d{1,2})(?![\d%天])/g, (_, m, d) => `${+m}月${+d}日`)
 .replace(/(\d) ?([年月日])/g, '$1\u00a0$2').replace(/([年月]) ?(?=\d)/g, '$1\u00a0').replace(/(\d\u00a0[年月日]) (?=[\u4e00-\u9fff])/g, '$1')
 .replace(/([\u4e00-\u9fff])(?=\d)/g, '$1 ').replace(/(\d) ?(?=[分家])/g, '$1\u00a0').replace(/(\d)个offer/g, '$1\u00a0个 offer').replace(/（(?:tid \d+|[A-Z]{2}\d+)）/g, ''); // 收例时的编号不给读者看

const library = await loadLibrary();
const names = new Map();
for (let id = 1; id <= 64; id++) { const h = library.getHexagram(id); for (const n of [h.name, h.shortName].filter(Boolean)) if (!names.has(n)) names.set(n, id); }
const toId = n => { const s = String(n).replace(/卦$/u, '').trim(); return names.get(s) ?? names.get(s.slice(-2)) ?? names.get(s.slice(-1)); };
const shards = new Map();
const shard = async (item, id) => { const k = `${item}/${id}`; if (!shards.has(k)) shards.set(k, JSON.parse(await readFile(`data/authored-readings/${item}/hex-${String(id).padStart(3, '0')}.json`, 'utf8'))); return shards.get(k); };

const monthlies = new Map();
async function monthly(item, id, line, month) {
 const k = `${item}/${id}`;
 if (!monthlies.has(k)) monthlies.set(k, await readFile(`sources/editorial/${item}/monthly/hex-${String(id).padStart(3, '0')}.json`, 'utf8').then(JSON.parse, () => null));
 const a = monthlies.get(k)?.articles.find(x => x.movingLine === line && x.monthBranch === month);
 return a && {title: a.title, short: a.paragraphs[0], tier: TIER[a.outcome]};
}

const cases = [], skipped = [];
let noResult = 0;
const NOTES = JSON.parse(await readFile('docs/marketing/cases/wrong-reasons.json', 'utf8'));
/** 起卦日（排盘截图上的公历）：月令按这一天，不按所问的事哪天。只有发帖日的写发帖日（posted）。 */
const castOn = (t, basis) => { const m = /^发帖 (\d{4})-0?(\d+)-0?(\d+)/.exec(t ?? '') ?? /(?:公历\s*|^)(\d{4})年0?(\d+)月0?(\d+)日/.exec(t ?? ''); return m ? {[/发帖/.test(m[0]) || /日发帖/.test(t) || /按发帖日期推/.test(basis) ? 'posted' : 'cast']: `${m[1]}\u00a0年 ${m[2]}\u00a0月\u00a0${m[3]}\u00a0日`} : {}; };
const HISTORY = JSON.parse(await readFile('docs/marketing/cases/verdict-history.json', 'utf8')).versions;
for (const f of (await readdir('docs/marketing/cases')).filter(n => n.endsWith('.json') && !['wrong-reasons.json', 'verdict-history.json'].includes(n)).sort())
 for (const c of JSON.parse(await readFile(`docs/marketing/cases/${f}`, 'utf8'))) {
  if (!c.source || !c.question) { skipped.push([c.id, 'no-source']); continue; }
  if (c.castingMethod === 'liuyao') { skipped.push([c.id, 'liuyao']); continue; }
  const item = ITEM[c.questionType], id = toId(c.hexagram), line = Number(c.movingLine), note = NOTES[c.id] ?? {};
  if (!item || !id || !(line >= 1 && line <= 6) || !c.monthBranch) { skipped.push([c.id, 'no-item-or-chart']); continue; }
  if (note.noResult) { noResult++; continue; }
  const s = await shard(item, id), row = s.rows[s.monthSlots[`${line}:${c.monthBranch}`]];
  if (!row) { skipped.push([c.id, 'no-reading']); continue; }
  const m = await monthly(item, id, line, c.monthBranch);
  const ours = m?.tier ?? TIER[row.decision.outcomeCode], outcomeType = note.outcomeType ?? c.outcomeType, want = WANT[outcomeType];
  if (!HISTORY[c.id] || !ours) throw new Error(`${c.id} 没有各版结论，请补进 docs/marketing/cases/verdict-history.json`);
  const tiers = [...HISTORY[c.id].map(v => v[1]), ours], match = grade(tiers, want), say = t => `「${label(item, t)}」`;
  // 现在这一版没错、先前有一版断错：后来重写的，照实写明。
  const bad = match === 'opposite' && grade([ours], want) !== 'opposite' ? tiers.findIndex(t => t !== 'C' && t !== want) : -1;
  const why = bad >= 0
   ? `${bad === 0 ? '初版' : '中间有一版'}断${say(tiers[bad])}，和结果相反，断错。断语后来重写，重写后是${say(ours)}；那时已经知道结果，不能算断对。`
   : match === 'partial' && outcomeType !== 'partial'
   ? (tiers[0] === ours ? `断语说的是${say(ours)}，没有说死，不算断对，也不算断错。` : `初版说的是${say(tiers[0])}，没有说死；后来重写成${say(ours)}，那时已经知道结果。不算断对，也不算断错。`)
   : note.reason;
  if (match !== 'same' && !why) throw new Error(`断错、对错难分的例子缺说明，请在 docs/marketing/cases/wrong-reasons.json 补上：${c.id}`);
  cases.push({
   id: c.id, domain: DOMAIN[item], question: clip(dates(c.question), 60),
   chart: row.facts.stages.map(x => x.name).join(' → '), line: row.facts.movingLine.label, month: c.monthBranch, ...castOn(c.date, c.monthBasis),
   source: c.source, author: clip(String(c.author).replace(/；另见 [^）]*/, ''), 40), theirs: clip(c.originalVerdict, 40), outcome: clip(dates(c.outcome), 110), outcomeType,
   ourQuestion: QUESTION[item], ourVerdict: label(item, ours), ourTitle: m?.title ?? row.copy.title, ourShort: clip(m?.short ?? row.copy.short.text, 200),
   match, ...(bad >= 0 ? {rewrittenFrom: label(item, tiers[bad])} : {}), ...(match === 'partial' && tiers[0] !== ours ? {first: label(item, tiers[0])} : {}), ...(why ? {why} : {}), ...(m ? {} : {draft: true}),
   exactQuestion: !['admission', 'job-search', 'probation-intern'].includes(c.questionType),
  });
 }
const count = k => cases.filter(c => c.match === k).length;
const tally = {total: cases.length, same: count('same'), sameNo: cases.filter(c => c.match === 'same' && c.outcomeType === 'negative').length, partial: count('partial'), opposite: count('opposite'), wrongYes: cases.filter(c => c.match === 'opposite' && c.outcomeType === 'negative').length, unmet: cases.filter(c => c.outcomeType === 'negative').length, rewritten: cases.filter(c => c.rewrittenFrom).length, redone: cases.filter(c => c.first && c.outcomeType === 'partial').length, vague: cases.filter(c => c.match === 'partial' && /后来重写/.test(c.why ?? '')).length, noResult, drafts: cases.filter(c => c.draft).length};
// 页面默认显示的三例：一对、一难分、一错，和总数差不多的比例，不像挑过的。
const top = ['EJ13', 'RL03', 'EB4'].map(id => cases.find(c => c.id === id));
if (top.some(c => !c || c.draft || !c.exactQuestion || c.rewrittenFrom) || top.map(c => c.match).join() !== 'same,partial,opposite') throw new Error('默认显示的三例要重挑：断对、难分、断错各一例，断语未改过方向');
const save = (name, data) => writeFile(`apps/mobile/src/data/${name}.json`, JSON.stringify(data, null, 1) + '\n');
await mkdir('apps/mobile/src/data', {recursive: true});
await save('webCases', {cases});
await save('webCasesTop', {...tally, cases: top});
console.log(JSON.stringify({...tally, skipped}));

// 示例卦笺（2026-12-02，用户定：读最新断语）：面试一问，水风井九五动、子月，按 2026-12-12 午时起卦（12-30 盲审：原亥月那篇太难懂，换同卦更白的一篇）。
// 起卦数用软件自己的 castByTimeParts 算（日期换成这几个数，由 apps/mobile/tests/web-cases.test.ts 用历法核）。
// 摘要、过程、应期都取逐月稿原文（docs/interview-pass/monthly-preview/hex-048.md），日期用断语自己的取日规则换算。
{
  const {findUpcomingCivilDayMatches} = await import('../../src/day-calendar.js');
  const {createContextualReading, promotionTimingSlots, INTERVIEW_V3_PROFILE} = await import('../../src/interview-manuscripts.js');
  const time = {yearBranchNumber: 7, lunarMonth: 11, lunarDay: 4, hourBranchNumber: 7};
  const {primaryId, movingLine} = library.castByTimeParts(time);
  const SAMPLE = {primaryId, movingLine, monthBranch: '子', castingDate: '2026-12-12'};
  const monthly = JSON.parse(await readFile('sources/editorial/interview-pass/monthly/hex-' + String(primaryId).padStart(3, '0') + '.json', 'utf8'));
  const a = monthly.articles.find(x => x.movingLine === SAMPLE.movingLine && x.monthBranch === SAMPLE.monthBranch);
  const catalog = JSON.parse(await readFile('data/product-categories.json', 'utf8'));
  const question = catalog.categories.flatMap(c => c.subcategories.flatMap(s => s.questions ?? [])).find(q => q.id === INTERVIEW_V3_PROFILE.questionId);
  const reading = createContextualReading({library, question, ...SAMPLE, applyVoid: false});
  const sentences = text => String(text).match(/[^。]+。/gu) ?? [String(text)];
  const slots = Array.isArray(a.timing) ? promotionTimingSlots(reading, a.timing, a.outcome, INTERVIEW_V3_PROFILE) : [];
  const timing = slots.map(s => {
    const days = findUpcomingCivilDayMatches({castingDate: SAMPLE.castingDate, branches: s.branches}).matches.slice(0, s.displayLimit || 2);
    const [y, m] = days[0]?.date.split('-').map(Number) ?? [];
    return {dates: days.length ? `${m}\u00a0月\u00a0${days.map(d => Number(d.date.slice(8))).join('、')}\u00a0日` : '', branches: s.branches, event: s.event, valence: s.valence};
  });
  // 稿里给写稿人的交代不给读者看：只留依据本身（断语库不改）。
  const judgment = a.judgment.replace('，须保留才德与实际功用的条件，不能由此虚构熟题、剩余时间或通知方式；不将本轮通过扩大为最终任用', '').replace('现行取能通过', '所以断能通过')
    .replace('，须保留才德与实际功用的条件，不能由此虚构熟题、剩余时间或通知方式；不将本轮通过扩大为最终任用', '');
  if (/虚构|扩大为|现行|须保留|不得|不能由此/.test(judgment)) throw new Error('示例依据里有写稿的话：' + judgment);
  const sample = {...SAMPLE, time, castingLabel: '2026\u00a0年 12\u00a0月\u00a012\u00a0日', title: a.title, outcome: a.outcome,
    brief: sentences(a.short)[0], timing, paragraphs: a.paragraphs, judgment,
    names: Object.values(reading.stages).map(s => s.name)};
  await writeFile('apps/mobile/src/data/webSample.json', JSON.stringify(sample, null, 1) + '\n');
  console.log('首页卦笺', sample.brief, sample.timing.map(t => t.dates + t.event).join('；'));
}
