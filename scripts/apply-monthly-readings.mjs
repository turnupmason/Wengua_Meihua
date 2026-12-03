// 把逐月长稿接进 App / 网页版的断语数据（2026-12-02，用户定：各领域 docs/<问项>/monthly-preview 是新稿，其余是旧稿）。
//
// 仓库里的 data/authored-readings/<问项>/（旧稿，五气一份）不动；本脚本读它和
// sources/editorial/<问项>/monthly/hex-NNN.json（monthly-preview 的作者源），把逐月替换后的分片写到 --out 目录：
// 标题、摘要、正文段落、结论、判断与应期都取逐月稿，盘面、出处等结构字段沿用原行，并重算内容指纹。
// 只接逐月稿写满 4,608 篇的问项；接入后，摘要过不了 App 的摘要检查（不许出现应期、月令等计算用词）的篇保留旧稿，并列入报告。
//
//   node scripts/apply-monthly-readings.mjs --out <目录> [问项 ...]   （不写问项则处理全部）
//   <目录> 是 data/authored-readings 的替身，例如网页版打包的 dist-web/_data/data/authored-readings
//   （apps/mobile/scripts/pack-web.mjs 每次打包都调用，所以网页版总是读最新的逐月稿）。报告写到 <目录>/monthly-overlay.json。
import {readFile, writeFile, readdir, mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {loadLibrary} from '../src/index.js';
import {createContextualReading, promotionTimingSlots, INTERVIEW_V3_PROFILE, PROMOTION_V3_PROFILE, EXAM_PROFILE,
  STABILITY_V3_PROFILE, JOB_CHANGE_V3_PROFILE, CONFESSION_DECISION_PROFILE, RELATIONSHIP_ESTABLISHMENT_PROFILE,
  MISSING_CONTACT_PROFILE, RELATIONSHIP_RECONCILIATION_PROFILE, NEW_RELATIONSHIP_OPPORTUNITY_PROFILE, LOST_PET_RECOVERY_PROFILE} from '../src/interview-manuscripts.js';
import {checkInterviewShort} from '../src/interview-decision-checks.js';
import {interpretationArtifactDigest} from '../src/interpretation-audit.js';
import {MONTHLY_SHORT_FIXES, fixedShort} from '../src/monthly-direct.js';

const PROFILES = Object.fromEntries([INTERVIEW_V3_PROFILE, PROMOTION_V3_PROFILE, EXAM_PROFILE, STABILITY_V3_PROFILE,
  JOB_CHANGE_V3_PROFILE, CONFESSION_DECISION_PROFILE, RELATIONSHIP_ESTABLISHMENT_PROFILE, MISSING_CONTACT_PROFILE,
  // 2026-12-03 用户定：复合、新桃花、宠物找回的逐月稿也已写满，一并接入。
  RELATIONSHIP_RECONCILIATION_PROFILE, NEW_RELATIONSHIP_OPPORTUNITY_PROFILE, LOST_PET_RECOVERY_PROFILE].map(p => [p.directory, p]));
const MONTHS = [...'寅卯辰巳午未申酉戌亥子丑'];
const QI = {寅:'spring-wood',卯:'spring-wood',辰:'seasonal-earth',巳:'summer-fire',午:'summer-fire',未:'seasonal-earth',
  申:'autumn-metal',酉:'autumn-metal',戌:'seasonal-earth',亥:'winter-water',子:'winter-water',丑:'seasonal-earth'};
const DEMO = '2026-11-11';
const sha = text => createHash('sha256').update(text).digest('hex');
const readJSON = async path => JSON.parse(await readFile(path, 'utf8'));

const library = await loadLibrary();
const catalog = await readJSON('data/product-categories.json');
const questions = catalog.categories.flatMap(c => c.subcategories.flatMap(s => s.questions ?? []));
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
if (outIndex < 0 || !args[outIndex + 1]) throw new Error('Specify the output directory: --out <dir>');
const OUT = args[outIndex + 1];
const wanted = args.filter((a, i) => !a.startsWith('--') && i !== outIndex + 1);
const items = (wanted.length ? wanted : Object.keys(PROFILES));
const shortFixes = await readJSON(MONTHLY_SHORT_FIXES).catch(() => null);
const report = {schemaVersion: '1.0.0', rule: '逐月稿（monthly-preview）为新稿；未写到或摘要不合 App 摘要规则的盘保留旧稿', items: {}};

for (const item of items) {
  const profile = PROFILES[item];
  if (!profile) throw new Error('No reading profile for ' + item);
  const question = questions.find(q => q.id === profile.questionId);
  if (!question) throw new Error('Question not in catalog: ' + profile.questionId);
  const monthlyDir = `sources/editorial/${item}/monthly/`;
  let monthlyFiles = [];
  try { monthlyFiles = (await readdir(monthlyDir)).filter(f => /^hex-\d{3}\.json$/.test(f)).sort(); } catch {}
  // 用户定（2026-12-02）：一个问项的逐月稿 64 卦、4,608 篇全部写完才接入；没写完的整项继续用旧稿。
  let written = 0;
  for (const f of monthlyFiles) written += (await readJSON(monthlyDir + f)).articles?.length ?? 0;
  if (monthlyFiles.length !== 64 || written !== 4608) {
    report.items[item] = {status: 'not-complete', monthlyFiles: monthlyFiles.length, monthlyArticles: written, note: '逐月稿未写完，整项用旧稿'};
    continue;
  }
  const r = report.items[item] = {status: 'applied', monthlyArticles: 0, applied: 0, keptOld: 0, shortFixed: 0, shortRejected: [], notWritten: 0, outcomeChanged: 0};
  for (let id = 1; id <= 64; id++) {
    const stem = `hex-${String(id).padStart(3, '0')}`;
    const shardPath = `data/authored-readings/${item}/${stem}.json`;
    const shard = await readJSON(shardPath);
    const monthly = monthlyFiles.includes(stem + '.json') ? await readJSON(monthlyDir + stem + '.json') : null;
    const monthlyRaw = monthly ? await readFile(monthlyDir + stem + '.json', 'utf8') : null;
    const articles = new Map((monthly?.articles ?? []).map(a => [a.movingLine + ':' + a.monthBranch, a]));
    const newRows = [];
    const slots = {};
    for (let line = 1; line <= 6; line++) for (const month of MONTHS) {
      const key = line + ':' + month;
      const oldIndex = shard.monthSlots[key];
      const a = articles.get(key);
      if (!a) { r.notWritten++; if (oldIndex !== undefined) slots[key] = {old: oldIndex}; continue; }
      r.monthlyArticles++;
      if (oldIndex === undefined) { r.keptOld++; continue; }
      const short = fixedShort(shortFixes, item, `${id}/${line}/${month}`, a.short);
      if (short !== a.short) r.shortFixed++;
      try { checkInterviewShort(short); } catch {
        r.shortRejected.push(`${id}/${line}/${month}`); r.keptOld++; slots[key] = {old: oldIndex}; continue;
      }
      const base = shard.rows[oldIndex];
      const reading = createContextualReading({library, question, primaryId: id, movingLine: line, monthBranch: month, castingDate: DEMO, applyVoid: false});
      const derived = Array.isArray(a.timing);
      const timingSpecs = derived ? a.timing : [];
      const timingSlots = derived ? promotionTimingSlots(reading, timingSpecs, a.outcome, profile) : [];
      const paragraphs = [...a.paragraphs];
      if (a.payExplanation) paragraphs.push('随岗薪资：' + a.payExplanation);
      const decisionId = base.decision.id.replace(/\/[^/]+$/u, '/' + a.outcome);
      if (a.outcome !== base.decision.outcomeCode) r.outcomeChanged++;
      const row = structuredClone(base);
      delete row.artifactDigest;
      Object.assign(row, {
        monthBranches: [month],
        decision: {...row.decision, id: decisionId, outcomeCode: a.outcome},
        copy: {title: a.title, short: {decisionId, text: short}, long: {decisionId, paragraphs}},
        counterevidence: [{fact: 'monthly-preview judgment', resolution: a.judgment}],
        calculationNotes: [a.judgment],
        timingSpecs, timingSlots,
        timingOmission: derived ? null : {status: 'not-derived', reason: a.timing, sourceIds: ['mh-058', 'mh-122']},
        monthlySource: {path: monthlyDir + stem + '.json', sourceSha256: sha(monthlyRaw), receipt: `sources/editorial/${item}/reviews-monthly/${stem}.json`,
          preview: `docs/${item}/monthly-preview/${stem}.md`, key: `${id}/${line}/${month}`},
        review: {...row.review, version: `${profile.manuscriptVersion}+monthly`},
      });
      if (row.timingOmission === null) delete row.timingOmission;
      row.artifactDigest = await interpretationArtifactDigest(structuredClone(row));
      slots[key] = {new: newRows.length};
      newRows.push(row);
      r.applied++;
    }
    if (!newRows.length) continue;
    // Old rows still pointed to stay; old rows no month uses any more are dropped.
    const keepOld = [...new Set(Object.values(slots).filter(s => 'old' in s).map(s => s.old))].sort((x, y) => x - y);
    const rows = [...keepOld.map(i => shard.rows[i]), ...newRows];
    const oldMap = new Map(keepOld.map((i, n) => [i, n]));
    shard.rows = rows;
    shard.monthSlots = Object.fromEntries(Object.entries(slots).map(([k, s]) => [k, 'old' in s ? oldMap.get(s.old) : keepOld.length + s.new]));
    shard.monthlyOverlay = {rule: 'monthly-preview', sourceSha256: sha(monthlyRaw), appliedMonths: newRows.length};
    await mkdir(join(OUT, item), {recursive: true});
    await writeFile(join(OUT, item, stem + '.json'), JSON.stringify(shard) + '\n');
  }
}
await mkdir(OUT, {recursive: true});
await writeFile(join(OUT, 'monthly-overlay.json'), JSON.stringify(report, null, 1) + '\n');
for (const [k, v] of Object.entries(report.items)) console.log(k, JSON.stringify(v.shortRejected ? {...v, shortRejected: v.shortRejected.length} : v));
