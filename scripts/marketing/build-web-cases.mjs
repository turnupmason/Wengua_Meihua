// 网页「关于我们」的网上卦例对照（2026-12-01）。读 docs/marketing/cases/*.json 收集的公开卦例（原帖自述结果），
// 按同一盘（本卦、动爻、月令）取本馆最新断语的结论、标题与首段，写到 apps/mobile/src/data/webCases.json。
// 最新断语在 docs/<问项>/monthly-preview/hex-NNN.md（逐月长稿）。该问项没有逐月稿、或该盘尚未写到的，
// 暂用构建数据里的现行断语（用户 2026-12-01：大差不差，逐月稿写好后重跑本脚本即可更新）。
// 大方向（用户 2026-12-01）：网上反馈难免不全，结论与结果部分一致也算大方向判对。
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
// 逐例裁定（读全文后核定），覆盖按档位自动算的对错。
const verdictOf = (id, auto) => REASONS[id]?.match ?? auto;
const WANT = {positive:'F', partial:'C', negative:'D'};
const match = (ours, want) => ours === want || ours === 'C' || want === 'C' ? 'same' : 'opposite';
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return [...s].length > n ? [...s].slice(0, n).join('') + '……' : s; };

const library = await loadLibrary();
const names = new Map();
for (let id = 1; id <= 64; id++) { const h = library.getHexagram(id); for (const n of [h.name, h.shortName].filter(Boolean)) if (!names.has(n)) names.set(n, id); }
const toId = n => { const s = String(n).replace(/卦$/u, '').trim(); return names.get(s) ?? names.get(s.slice(-2)) ?? names.get(s.slice(-1)); };
const shards = new Map();
const shard = async (item, id) => { const k = `${item}/${id}`; if (!shards.has(k)) shards.set(k, JSON.parse(await readFile(`data/authored-readings/${item}/hex-${String(id).padStart(3, '0')}.json`, 'utf8'))); return shards.get(k); };

// 逐月长稿：判断句 → 三档。
// 先认否定句：「不能通过」里也有「能通过」。
const VERDICT = [[/过不了|不能通过|升不了|风险大|宜留在现职|宜暂缓|定不下来/u, 'D'], [/有隐患|新工作可取|有可接近的条件/u, 'C'],
 [/能通过|能升|稳得住|可以换到新工作|已有实际双向|能确定下来/u, 'F']];
const previews = new Map();
async function preview(item, id, label, month) {
 const k = `${item}/${id}`;
 if (!previews.has(k)) previews.set(k, await readFile(`docs/${item}/monthly-preview/hex-${String(id).padStart(3, '0')}.md`, 'utf8').catch(() => null));
 const text = previews.get(k);
 if (!text) return null;
 const start = text.indexOf(`## ${label}动 · ${month}月\n`);
 if (start < 0) return null;
 const end = text.indexOf('\n## ', start + 4);
 const sec = text.slice(start, end < 0 ? undefined : end).split('\n').slice(1);
 const lines = sec.map(l => l.trim());
 const blocks = []; let cur = [];
 for (const l of lines) { if (l.startsWith('### ') || l.startsWith('<details')) break; if (!l) { if (cur.length) blocks.push(cur.join('')), cur = []; } else cur.push(l); }
 if (cur.length) blocks.push(cur.join(''));
 const [title, , first] = blocks;
 const v = (sec.join('\n').match(/^判断：([^。]*)/m) || [])[1] || '';
 const tier = VERDICT.find(([re]) => re.test(v))?.[1];
 return tier && title && first ? {title, short: first, tier, verdict: v.split(/[；，]/)[0]} : null;
}

const cases = [], skipped = [];
let fromPreview = 0;
const REASONS = JSON.parse(await readFile('docs/marketing/cases/wrong-reasons.json', 'utf8'));
for (const f of (await readdir('docs/marketing/cases')).filter(n => n.endsWith('.json') && n !== 'wrong-reasons.json').sort())
 for (const c of JSON.parse(await readFile(`docs/marketing/cases/${f}`, 'utf8'))) {
  if (!c.source || !c.question) { skipped.push([c.id, 'no-source']); continue; }
  if (c.castingMethod === 'liuyao') { skipped.push([c.id, 'liuyao']); continue; }
  const item = ITEM[c.questionType], id = toId(c.hexagram), line = Number(c.movingLine);
  if (!item || !id || !(line >= 1 && line <= 6) || !c.monthBranch) { skipped.push([c.id, 'no-item-or-chart']); continue; }
  const s = await shard(item, id), row = s.rows[s.monthSlots[`${line}:${c.monthBranch}`]];
  if (!row) { skipped.push([c.id, 'no-reading']); continue; }
  const pv = await preview(item, id, row.facts.movingLine.label, c.monthBranch);
  if (pv) fromPreview++;
  const ours = pv?.tier ?? TIER[row.decision.outcomeCode], want = WANT[c.outcomeType];
  cases.push({
   id: c.id, domain: DOMAIN[item], question: clip(c.question, 60), date: clip(c.date, 40),
   chart: `${row.facts.stages.map(x => x.name).join(' → ')}`, line: row.facts.movingLine.label, month: c.monthBranch,
   source: c.source, author: clip(c.author, 40), theirs: clip(c.originalVerdict, 40), outcome: clip(c.outcome, 70), outcomeType: c.outcomeType,
   ourQuestion: QUESTION[item], ourVerdict: label(item, ours), ourTier: ours, ourTitle: pv?.title ?? row.copy.title, ourShort: pv ? clip(pv.short, 200) : row.copy.short.text, latest: !!pv, verdictText: pv?.verdict,
   match: verdictOf(c.id, match(ours, want)), ...(verdictOf(c.id, match(ours, want)) === 'opposite' ? {wrongKind: REASONS[c.id]?.kind, wrongReason: REASONS[c.id]?.reason} : REASONS[c.id]?.reason ? {rightReason: REASONS[c.id].reason} : {}), exactQuestion: !['admission', 'job-search', 'probation-intern'].includes(c.questionType),
  });
 }
const missing = cases.filter(c => c.match === 'opposite' && !c.wrongReason).map(c => c.id);
if (missing.length) throw new Error(`断错例缺原因，请在 docs/marketing/cases/wrong-reasons.json 补上：${missing.join(', ')}`);
const count = k => cases.filter(c => c.match === k).length;
const kinds = k => cases.filter(c => c.wrongKind === k).length;
const out = {builtAt: new Date().toISOString().slice(0, 10), total: cases.length, same: count('same'), opposite: count('opposite'), miss: kinds('miss'), mismatch: kinds('mismatch'), external: kinds('external'), cases};
await mkdir('apps/mobile/src/data', {recursive: true});
await writeFile('apps/mobile/src/data/webCases.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({total: out.total, same: out.same, opposite: out.opposite, miss: out.miss, mismatch: out.mismatch, external: out.external, fromPreview, skipped}));

// 首页卦笺（2026-12-02，用户定：首页示例也读最新断语）：面试一问，水风井九五动、亥月，按 2026-11-11 起卦。
// 摘要、过程、应期都取逐月稿原文（docs/interview-pass/monthly-preview/hex-048.md），日期用断语自己的取日规则换算。
{
  const {findUpcomingCivilDayMatches} = await import('../../src/day-calendar.js');
  const {createContextualReading, promotionTimingSlots, INTERVIEW_V3_PROFILE} = await import('../../src/interview-manuscripts.js');
  const SAMPLE = {primaryId: 48, movingLine: 5, monthBranch: '亥', castingDate: '2026-11-11'};
  const monthly = JSON.parse(await readFile('sources/editorial/interview-pass/monthly/hex-048.json', 'utf8'));
  const a = monthly.articles.find(x => x.movingLine === SAMPLE.movingLine && x.monthBranch === SAMPLE.monthBranch);
  const catalog = JSON.parse(await readFile('data/product-categories.json', 'utf8'));
  const question = catalog.categories.flatMap(c => c.subcategories.flatMap(s => s.questions ?? [])).find(q => q.id === INTERVIEW_V3_PROFILE.questionId);
  const reading = createContextualReading({library, question, ...SAMPLE, applyVoid: false});
  const sentences = text => String(text).match(/[^。]+。/gu) ?? [String(text)];
  const slots = Array.isArray(a.timing) ? promotionTimingSlots(reading, a.timing, a.outcome, INTERVIEW_V3_PROFILE) : [];
  const timing = slots.map(s => {
    const days = findUpcomingCivilDayMatches({castingDate: SAMPLE.castingDate, branches: s.branches}).matches.slice(0, s.displayLimit || 2);
    const [y, m] = days[0]?.date.split('-').map(Number) ?? [];
    return {dates: days.length ? `${m}月${days.map(d => Number(d.date.slice(8))).join('日、')}日` : '', branches: s.branches, event: s.event, valence: s.valence};
  });
  const sample = {...SAMPLE, castingLabel: '2026年11月11日', title: a.title, outcome: a.outcome,
    brief: sentences(a.short)[0], process: sentences(a.paragraphs[0])[1] ?? '', timing, short: a.short, paragraphs: a.paragraphs, judgment: a.judgment,
    names: Object.values(reading.stages).map(s => s.name), source: 'docs/interview-pass/monthly-preview/hex-048.md'};
  await writeFile('apps/mobile/src/data/webSample.json', JSON.stringify(sample, null, 1) + '\n');
  console.log('首页卦笺', sample.brief, sample.timing.map(t => t.dates + t.event).join('；'));
}
