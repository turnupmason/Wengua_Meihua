// 逐月稿直读（2026-12-02，用户定：各领域 docs/<问项>/monthly-preview 是新稿）。
// 用于还没有旧版断语分片、逐月稿已写满的领域（夫妻婚姻、近期财运）：产品接口直接读
// sources/editorial/<领域>/monthly/hex-NNN.json，整理成与其他领域相同的结果格式。
// 应期：财运用作者绑定的动态应期（sources/editorial/wealth-fortune/timing-monthly 与 wealth-fortune-timing.js），
// 按起卦日换算具体日期；婚姻按其写作规则只写时段参考，不取日。
import {createContextualReading} from './interview-manuscripts.js';
import {checkInterviewShort} from './interview-decision-checks.js';
import {resolveWealthFortuneTiming} from './wealth-fortune-timing.js';

const freeze = value => Object.freeze(value);
const MONTHS = [...'寅卯辰巳午未申酉戌亥子丑'];
const VALENCE = {gain: '吉', 'conditional-gain': '吉', prepare: '吉', drain: '耗', obstruction: '凶', 'risk-review': '凶', 'weak-environment': '凶'};

/** 已接入的领域：题目编号 → 逐月稿目录、结论字段、版本标签。 */
export const MONTHLY_DIRECT = freeze({
  'relationships.married-life.continuation': freeze({directory: 'married-life', outcomeField: 'outcome', timing: 'text', timingTitle: '时段参考'}),
  'wealth.near-term.outlook': freeze({directory: 'wealth-fortune', outcomeField: 'outcome', timing: 'wealth'}),
  'wealth.near-term.inflow': freeze({directory: 'wealth-fortune', outcomeField: 'inflow', timing: 'wealth'}),
});

/** 简断修订文件（逐月稿与旧稿分片接入时都读它）。 */
export const MONTHLY_SHORT_FIXES = 'sources/editorial/monthly-short-fixes.json';
/** 该篇要显示的简断：修订文件里有、且原句仍与作者源一致时用改写句，否则用作者源原句。 */
export function fixedShort(fixes, directory, key, original) {
  const fix = fixes?.items?.[directory]?.[key];
  return fix && fix.original === original ? fix.short : original;
}

export function createMonthlyDirectRepository({library, readJSON, questionId}) {
  const spec = MONTHLY_DIRECT[questionId];
  if (!spec) throw new Error('No monthly source for ' + questionId);
  const cache = new Map();
  const read = path => {
    if (!cache.has(path)) cache.set(path, Promise.resolve(readJSON(path)).catch(e => { cache.delete(path); throw e; }));
    while (cache.size > 4) cache.delete(cache.keys().next().value);
    return cache.get(path);
  };
  async function getContent(question, options) {
    if (question.id !== questionId) throw new Error('Monthly source bound to another question');
    const missing = [];
    if (!options.castingDate) missing.push('castingDate');
    if (!options.monthBranch) missing.push('monthBranch');
    if (missing.length) return freeze({status: 'requires-context', missingContext: missing, story: null, paragraphs: [], predictionAllowed: false, productionAllowed: false});
    const reading = createContextualReading({library, question, primaryId: options.primaryId, movingLine: options.movingLine,
      monthBranch: options.monthBranch, castingDate: options.castingDate, applyVoid: false});
    const pending = () => freeze({status: 'pending-authoring', reading, story: null, paragraphs: [], predictionAllowed: false, productionAllowed: false});
    const stem = 'hex-' + String(reading.primaryId).padStart(3, '0') + '.json';
    let source;
    try { source = await read(`sources/editorial/${spec.directory}/monthly/${stem}`); } catch { return pending(); }
    const article = source.articles?.find(a => Number(a.movingLine) === reading.movingLine && a.monthBranch === options.monthBranch);
    if (!article || !Array.isArray(article.paragraphs) || !article.paragraphs.length) return pending();
    // 简断修订（2026-12-03）：原简断写进了应期、月令等计算用词的篇，用 sources/editorial/monthly-short-fixes.json 里改写的那句；
    // 只在作者源的简断仍是修订时那句时才用，作者以后自己改了就以作者为准。
    let fixes = null;
    try { fixes = await read(MONTHLY_SHORT_FIXES); } catch {}
    const short = fixedShort(fixes, spec.directory, `${reading.primaryId}/${reading.movingLine}/${options.monthBranch}`, article.short);
    try { checkInterviewShort(short); } catch { return pending(); }
    const outcome = article[spec.outcomeField];
    const key = `${reading.primaryId}/${reading.movingLine}/${options.monthBranch}`;
    const decision = freeze({id: `${questionId}/${key}/${outcome}`, outcomeCode: outcome, question_type: question.question_type});
    let timingSection = null, timingLines = [];
    if (spec.timing === 'wealth') {
      let stored = null;
      try { stored = (await read(`sources/editorial/${spec.directory}/timing-monthly/${stem}`)).articles?.find(x => x.key === key); } catch {}
      if (stored?.slots?.length) {
        const viewDate = options.viewDate && options.viewDate >= options.castingDate ? options.viewDate : options.castingDate;
        const t = resolveWealthFortuneTiming({reading, specs: stored.slots, referenceDate: viewDate, castingDate: options.castingDate, mode: 'history'});
        // 与其他问项一样：displayedDates 是公历日期（YYYY-MM-DD），text 只写这段时间要做的事，日期由 App 自己排
        // （2026-12-04：原先放的是「本月6号」这样的显示字，App 按日期换算时整页出错）。只留算得出日子的窗口。
        const windows = t.slots.filter(s => s.dates.length).map(s => ({event: s.event, valence: VALENCE[s.kind] ?? '吉', text: `${s.event}。`, label: s.label,
          displayedDates: s.dates.map(d => d.date), dates: s.dates.map(d => d.date), branches: s.branches, reason: s.reason}))
          .sort((a, b) => (a.dates[0] < b.dates[0] ? -1 : a.dates[0] > b.dates[0] ? 1 : 0)); // 按日子先后（2026-12-04 用户：应期乱七八糟）
        timingSection = {title: '应期参考', referenceNote: '传统推算的参考窗口，按起卦日换算；只作留意与安排的参考，不保证得财。', castingDate: reading.castingDate, windows};
        timingLines = t.slots.map(s => `${s.label}：取${s.branches.join('、')}日；${s.display}。${s.reason}`);
      } else if (typeof article.timing === 'string') {
        timingSection = {title: '应期参考', referenceNote: article.timing, castingDate: reading.castingDate, windows: []};
      }
    } else {
      timingSection = {title: spec.timingTitle ?? '应期参考', referenceNote: String(article.timing ?? ''), castingDate: reading.castingDate, windows: []};
    }
    const labels = {body: '原体', use: '本用', body_mutual: '体互', use_mutual: '用互', changed_use: '变用'};
    const evidence = Array.isArray(article.evidence) ? article.evidence.map(e => typeof e === 'string' ? e : JSON.stringify(e)) : [];
    const calculationExplanation = {
      month: {branch: options.monthBranch, input: 'explicit-branch'},
      paragraphs: [
        `月令：${options.monthBranch}月。`, `起卦日：${reading.castingDate}，${reading.dayGanzhi}日。`,
        `本互变：${Object.values(reading.stages).map(s => s.name).join(' → ')}，本卦${reading.selectedMovingLine.label}动。`,
        reading.nodes.filter(n => n.role !== 'body_inherited').map(n => `${labels[n.role]}${n.trigram}${n.element}${n.strength.state}`).join('，') + '。',
        '判断：' + article.judgment, ...timingLines, ...evidence,
        `稿件：逐月长稿 docs/${spec.directory}/monthly-preview/${stem.replace('.json', '.md')}，${key}。`,
      ],
    };
    const paragraphs = [...article.paragraphs];
    return freeze({status: 'ready', reading, title: article.title, short, decision,
      paragraphs, story: paragraphs.join('\n\n'), narrativeParagraphs: paragraphs, timingSection, calculationExplanation,
      monthBranch: options.monthBranch, monthOrder: reading.monthOrder, manuscriptVersion: article.editorialVersion ?? `${spec.directory}-monthly`,
      productionAllowed: true, predictionAllowed: true, reportedOutcome: null,
      interpretationScope: 'traditional-symbolic;author-and-independent-ai-read;not-verified-real-world-outcome'});
  }
  return Object.freeze({getContent, clearCache: () => cache.clear()});
}

export const MONTHLY_DIRECT_MONTHS = MONTHS;
