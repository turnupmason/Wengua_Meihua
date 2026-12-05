/**
 * The 断语 of a cast: asked once, right after casting, from the repository's product interface
 * (createProductRepository().getContent) and frozen into the record exactly as given.
 *
 * The lookup is exact: product question + 本卦 + 动爻 + the actual month branch (月令) + the
 * casting day (date conversion). A question, chart or month with no written 断语 comes back as
 * pending, and nothing stands in for it: no other question's, line's or month's text, and no
 * generic text. The app never writes, completes or rewrites a 断语.
 */
import { getCivilDay, resolveMonthSlot, seasonalStrength, type ProductRepository } from '@knowledge';
import type { CatalogQuestion } from './questionCatalog';
import { productContext } from './questionCatalog';
import { publicCalculation, windowBody } from './publicText';
export { windowBody } from './publicText';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter' | 'earth';

/** 时令 of a month branch, as the engine's 卦气旺衰 reads it. */
export function seasonOf(monthBranch: string | null | undefined): Season | null {
  if (!monthBranch) return null;
  try {
    return (seasonalStrength('木', { monthBranch: monthBranch as never }).season as Season | undefined) ?? null;
  } catch {
    return null;
  }
}

/** One date window of the 应期参考, as shown (its event, 吉/凶 and the dates already worked out). */
export interface TimingWindow {
  event: string;
  valence: string;
  text: string;
  dates: string[];
  /** Machine English of the event and its advice (the text without its opening dates). */
  en?: { event: string; text: string };
  /** Where in the chart it is read from: use, body_mutual, use_mutual, changed_use, body. */
  role?: string;
  /** What it is: name-body / name-support / name-overcome (成事之日), support, equal, control (事败), drain (耗). */
  kind?: string;
}

/**
 * Machine English of a 断语 (server/translate.ts), kept beside the Chinese it was made from. The
 * Chinese stays the 断语 itself; the English is only for reading it.
 */
export interface JudgmentEnglish {
  title: string;
  short: string;
  paragraphs: string[];
  timing?: { referenceNote: string; phaseNotes?: string[] };
}

/** A written 断语, as given at casting time. */
export interface ProductJudgment {
  state: 'ready';
  source: 'product';
  questionId: string;
  /** The catalog question whose 断语 this is, when the cast was for an entry (求职录用 → interview-pass). */
  contentQuestionId?: string;
  /** The chart it was written for (checked against the cast when frozen). */
  primaryId: number;
  movingLine: number;
  manuscriptVersion: string | null;
  decisionId: string | null;
  title: string;
  /** Source-backed punctuation selected for this 断语, when it differs from the archive. */
  movingLineText?: string;
  /** 简断 */
  short: string;
  /** 详断, as written (e.g. 「开局：…」「过程：…」「结局：…」「总断：…」). */
  paragraphs: string[];
  /** 应期参考 (shown on its own, never mixed into 详断); null when the record has none. */
  timing: { referenceNote: string; windows: TimingWindow[]; phaseNotes?: string[] } | null;
  /** 计算说明, as given (shown collapsed, through readableCalculation). */
  calculation: string[];
  /** Titles of the 《梅花易数》 sections the 断语 draws on. */
  sources: string[];
  castingDate: string;
  dayGanzhi: string;
  monthBranch: string | null;
  /**
   * Only the 简断 was given (the server keeps the 详断 until this account may read it: a member,
   * a credit spent on this reading, or the first-reading gift). Asked again once it may.
   */
  partial?: true;
  /** Why the server gave the 详断 (shown, e.g., as 「首次赠阅」 for the gift). */
  grantedBy?: 'member' | 'unlock' | 'gift';
  /** Machine English, when it was asked in English (the windows carry their own). */
  en?: JudgmentEnglish;
}

export type MissingReason =
  /** No written 断语 for this exact question, chart, month and casting context. */
  | 'pending-authoring'
  /** A draft exists but has not passed its review; it is not shown. */
  | 'pending-review'
  /** The 断语 needs something this cast cannot give (e.g. a dating method for this casting method). */
  | 'requires-context'
  /** The library could not be read on this device. */
  | 'unavailable'
  /** Today's readings are used up (the server's count). The cast is not kept. */
  | 'daily-limit'
  /** Older records (before the formal catalog). */
  | 'unknown-question'
  | 'no-script';

export type CastJudgment = ProductJudgment | { state: 'missing'; season: Season | null; reason: MissingReason };

/** What a cast tells the product interface. */
export interface JudgmentInput {
  questionId: string;
  primaryId: number;
  movingLine: number;
  method: string;
  monthBranch: string | null;
  dayGanzhi: string | null;
  /** Local wall clock of the cast, e.g. 2026-11-11T09:30. */
  localWallClock: string | null;
  conditions?: Record<string, string>;
  /** 面试日期 (YYYY-MM-DD), when the interview is after the cast: the 应期 count from the day after it. */
  eventDate?: string;
}

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * The civil date whose day 干支 is the cast's. Usually the local date; after 23:00, when 子时
 * starts the next day, it is the next one. The interface uses it to convert reference dates.
 */
export function castingDateOf(localWallClock: string | null, dayGanzhi: string | null): string | null {
  if (!localWallClock || !dayGanzhi) return null;
  const date = localWallClock.slice(0, 10);
  return [date, addDays(date, 1), addDays(date, -1)].find((d) => getCivilDay(d).dayGanzhi === dayGanzhi) ?? null;
}

/** 物象方位 (object + direction) is a 后天 method; the others count numbers, 先天. */
const castingMethodOf = (method: string) => (method === 'object-direction' ? 'post-heaven' : method === 'manual' ? 'manual' : 'pre-heaven');

/**
 * The 计算说明 as a reader sees it: the interface's own lines, without its bookkeeping (the
 * 判断口径 / 稿件版本 line and rule-set version ids) and with source ids (mh-117) given as the
 * section's title (《体用总诀》). Nothing else in the text changes.
 */
export function readableCalculation(lines: readonly string[], sectionTitle: (id: string) => string | null): string[] {
  return publicCalculation(lines)
    .filter((l) => !/^判断口径：/.test(l))
    .map((l) =>
      l
        .replace(/，?版本[A-Za-z0-9][A-Za-z0-9.\-]*/g, '')
        .replace(/mh-\d{3}/g, (id) => {
          const title = sectionTitle(id);
          return title ? `《${title}》` : '古籍';
        }),
    );
}

/** The four parts of a 计算说明, in reading order. */
export type CalcGroup = 'calendar' | 'chart' | 'bodyUse' | 'timing';
const CALC_ORDER: CalcGroup[] = ['calendar', 'chart', 'bodyUse', 'timing'];

/**
 * The 计算说明 in four labelled parts: 历法 (月令, 起卦日), 卦象 (本互变), 体用 (旺衰, 生克 and how
 * they weigh) and 取期 (the lines after the interface's 判断口径 line: 吉应 / 凶应 and why a step has
 * no date). Lines read as readableCalculation gives them; empty parts are left out.
 */
export function calculationGroups(lines: readonly string[], sectionTitle: (id: string) => string | null): { group: CalcGroup; lines: string[] }[] {
  const parts = new Map<CalcGroup, string[]>();
  let timing = false;
  // Internal lines never show, even in a cast saved before the server dropped them.
  for (const line of publicCalculation(lines)) {
    if (/^判断口径：/.test(line)) {
      timing = true;
      continue;
    }
    const group: CalcGroup = /^(月令|起卦日)：/.test(line) ? 'calendar' : /^本互变：/.test(line) ? 'chart' : timing || /^(吉应|凶应) · /.test(line) ? 'timing' : 'bodyUse';
    parts.set(group, [...(parts.get(group) ?? []), ...readableCalculation([line], sectionTitle)]);
  }
  return CALC_ORDER.filter((g) => parts.get(g)?.length).map((group) => ({ group, lines: parts.get(group)! }));
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A window's dates as a reader scans them: consecutive days joined (11月21–22日), a month named once
 * (11月14日、17日), the year only when it is not the casting year.
 */
/**
 * Only calendar dates (YYYY-MM-DD) are dates: a window that carries display words instead (财运 did,
 * 「本月6号」, until 2026-12-04) shows no date rather than breaking the page.
 */
export const isoDates = (dates: readonly unknown[] | null | undefined): string[] =>
  (dates ?? []).filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)));

/**
 * 应期 in the order the days come (2026-12-04 用户：这里面的应期怎么乱七八糟的): by each window's first
 * date, earliest first; a window without a date after the dated ones; ties keep the written order.
 */
export function chronological<W extends { dates: readonly string[] }>(windows: readonly W[]): W[] {
  const first = (w: W) => [...isoDates(w.dates)].sort()[0] ?? '9999-99-99';
  return windows
    .map((w, i) => [w, i] as const)
    .sort(([a, i], [b, k]) => (first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : i - k))
    .map(([w]) => w);
}

export function windowDates(dates: readonly string[], castingDate: string | null, lang: 'zh' | 'en'): string {
  const runs: [string, string][] = [];
  for (const d of [...new Set(isoDates(dates))].sort()) {
    const last = runs[runs.length - 1];
    if (last && addDays(last[1], 1) === d) last[1] = d;
    else runs.push([d, d]);
  }
  const year = castingDate?.slice(0, 4);
  let shownMonth = '';
  const parts = runs
    .map(([a, b]) => {
      const [ay, am, ad] = [a.slice(0, 4), Number(a.slice(5, 7)), Number(a.slice(8, 10))];
      const [by, bm, bd] = [b.slice(0, 4), Number(b.slice(5, 7)), Number(b.slice(8, 10))];
      const key = a.slice(0, 7);
      const fresh = key !== shownMonth;
      shownMonth = b.slice(0, 7);
      if (lang === 'en') {
        const head = `${fresh ? `${MONTHS_EN[am - 1]} ` : ''}${ad}`;
        const tail = a === b ? '' : am === bm && ay === by ? `–${bd}` : `–${MONTHS_EN[bm - 1]} ${bd}`;
        return `${head}${tail}${ay !== year ? ` ${ay}` : ''}`;
      }
      const head = `${ay !== year && fresh ? `${ay}年` : ''}${fresh ? `${am}月` : ''}${ad}`;
      if (a === b) return `${head}日`;
      return am === bm && ay === by ? `${head}–${bd}日` : `${head}日–${by !== ay ? `${by}年` : ''}${bm}月${bd}日`;
    });
  if (lang !== 'en') return parts.join('、');
  // 「Dec 4, 15」 reads as a year: English says 「Dec 4 and 15」, 「Dec 4, 9 and 15」.
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/**
 * The server's English (content.en), checked piece by piece against the Chinese it stands beside:
 * anything missing or of the wrong shape, and there is no English at all (the Chinese is shown).
 */
export function englishOf(raw: unknown, paragraphs: number, windows: number): { judgment: JudgmentEnglish; windows: { event: string; text: string }[] } | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const paras = Array.isArray(e.paragraphs) ? e.paragraphs.map(str) : [];
  if (!str(e.title) && !str(e.short)) return null;
  if (paras.length !== paragraphs) return null;
  const t = e.timing as Record<string, unknown> | undefined;
  const ws = t && Array.isArray(t.windows) ? t.windows.map((w) => ({ event: str((w as Record<string, unknown>)?.event), text: str((w as Record<string, unknown>)?.text) })) : [];
  const timingOk = windows === 0 || ws.length === windows;
  return {
    judgment: {
      title: str(e.title),
      short: str(e.short),
      paragraphs: paras,
      ...(t && timingOk ? { timing: { referenceNote: str(t.referenceNote), ...(Array.isArray(t.phaseNotes) ? { phaseNotes: t.phaseNotes.map(str) } : {}) } } : {}),
    },
    windows: timingOk ? ws : [],
  };
}

const missing = (monthBranch: string | null, reason: MissingReason): CastJudgment => ({ state: 'missing', season: seasonOf(monthBranch), reason });

/** Asks the product interface for this cast's 断语. Never throws: a failure is reported as unavailable. */
export async function judgmentFor(product: Pick<ProductRepository, 'getContent'>, question: CatalogQuestion, c: JudgmentInput): Promise<CastJudgment> {
  if (question.mode !== 'narrative') return missing(c.monthBranch, 'unknown-question');
  // An entry reads the 断语 of the catalog question it carries; none written yet, none given.
  const contentId = question.content_id === undefined ? question.question_id : question.content_id;
  if (!contentId) return missing(c.monthBranch, 'pending-authoring');
  const castingDate = castingDateOf(c.localWallClock, c.dayGanzhi);
  if (!castingDate || !c.monthBranch) return missing(c.monthBranch, 'requires-context');
  try {
    // No 旬空: the base 断语 are read as the classical method has it (no includeHistoricalInterviewVoid).
    const content = await product.getContent({
      questionId: contentId,
      context: productContext(question, c.conditions),
      primaryId: c.primaryId,
      movingLine: c.movingLine,
      monthBranch: c.monthBranch as never,
      monthOrder: resolveMonthSlot({ monthBranch: c.monthBranch as never })?.qi,
      castingDate,
      // 面试日期 (用户 2026-12-04): only a day after the cast moves the start; the 原书 day kind is unchanged.
      ...(c.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(c.eventDate) && c.eventDate > castingDate ? { eventDate: c.eventDate } : {}),
      timingScale: 'day',
      timingContext: { castingMethod: castingMethodOf(c.method) as never, periodMethod: 'element-qi' },
    });
    const access = (content as { access?: string }).access;
    const grantedBy = (content as { accessReason?: ProductJudgment['grantedBy'] }).accessReason;
    if (!content.predictionAllowed) {
      const s = content.status;
      return missing(c.monthBranch, s === 'pending-review' || s === 'review-preview' ? 'pending-review' : s === 'requires-context' ? 'requires-context' : 'pending-authoring');
    }
    const timing = content.timingSection;
    const decision = content.decision as { id?: string } | undefined;
    const en = englishOf((content as { en?: unknown }).en, content.paragraphs?.length ?? 0, timing?.windows?.length ?? 0);
    return {
      state: 'ready',
      source: 'product',
      questionId: question.question_id,
      ...(contentId !== question.question_id ? { contentQuestionId: contentId } : {}),
      primaryId: c.primaryId,
      movingLine: c.movingLine,
      manuscriptVersion: content.manuscriptVersion ?? null,
      decisionId: decision?.id ?? null,
      title: content.title ?? '',
      ...(content.movingLineText === undefined ? {} : { movingLineText: content.movingLineText }),
      short: content.short ?? (access === 'brief' ? '' : content.paragraphs[0]) ?? '',
      paragraphs: [...(content.narrativeParagraphs ?? content.paragraphs)],
      timing: timing && timing.windows
        ? {
            referenceNote: timing.referenceNote,
            ...(timing.phaseNotes ? { phaseNotes: [...timing.phaseNotes] } : {}),
            windows: byEndPoint(decision?.id ?? null, chronological(
              timing.windows.map((w, i) => ({
                event: w.event,
                valence: w.valence,
                text: w.text,
                dates: isoDates(w.displayedDates),
                ...(typeof (w as { role?: unknown }).role === 'string' ? { role: (w as unknown as { role: string }).role } : {}),
                ...(typeof (w as { kind?: unknown }).kind === 'string' ? { kind: (w as unknown as { kind: string }).kind } : {}),
                ...(en?.windows[i] ? { en: en.windows[i] } : {}),
              })),
            )),
          }
        : null,
      calculation: publicCalculation(content.calculationExplanation?.paragraphs ?? []),
      sources: (content.sourceSections as { title?: string }[]).map((s) => s.title ?? '').filter(Boolean),
      castingDate,
      dayGanzhi: c.dayGanzhi!,
      monthBranch: c.monthBranch,
      ...(access === 'brief' ? { partial: true as const } : {}),
      ...(access === 'full' && grantedBy ? { grantedBy } : {}),
      ...(en ? { en: en.judgment } : {}),
    };
  } catch (e) {
    if ((e as Error).message === 'daily-limit') return missing(c.monthBranch, 'daily-limit');
    console.error('断语 lookup failed', e);
    return missing(c.monthBranch, 'unavailable');
  }
}

/**
 * The words of a 断语 as shown: its machine English when `english` and the reading has it, else the
 * Chinese as written. `lang` is for the page's lang attribute (font and line breaking).
 */
export function shownWords(j: ProductJudgment, english: boolean) {
  const en = english ? j.en : undefined;
  // A 详断 that opens with the 简断's own words (some 职场、晋升 readings): not said twice on one page
  // (走查 2026-12-04). Decided on the Chinese, so the English drops the same paragraph.
  const first = j.paragraphs[0]?.trim();
  const skip = first && j.paragraphs.length > 1 && j.short.includes(first) ? 1 : 0;
  return {
    lang: (en ? 'en' : 'zh') as 'en' | 'zh',
    translated: !!en,
    title: en ? en.title : j.title,
    short: en ? en.short : j.short,
    paragraphs: (en ? en.paragraphs : j.paragraphs).slice(skip),
    /** A window's words, without the dates it opens with (they are shown on their own line). */
    window: (w: TimingWindow) => (en && w.en ? w.en.text : windowBody(w.text).text),
    /** A window's event alone (for a reminder). */
    event: (w: Pick<TimingWindow, 'event' | 'en'>) => (en && w.en ? w.en.event : w.event),
  };
}

/** 「就是今天」/「就是明天」 when one of a window's days is today, or it opens tomorrow (the device's day). */
export function soonOf(dates: readonly string[], today: string): 'today' | 'tomorrow' | null {
  const ds = isoDates(dates);
  if (ds.includes(today)) return 'today';
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
  return ds.includes(tomorrow) && ds.every((d) => d > today) ? 'tomorrow' : null;
}

/** Outcomes read as good (the 留意 line looks for a 成事 day); the rest look for a 败、耗 day first. */
const GOOD_OUTCOMES = /\/(favourable|switch|stable)$/;
const FAILS = /\/difficult$/;
/** 吉期卦位：本用、两互、变用（即成、渐成、稍迟），体卦最后；凶、耗：变用、本用、两互. */
const GOOD_ROLES = ['use', 'use_mutual', 'body_mutual', 'changed_use', 'body'];
const BAD_ROLES = ['changed_use', 'use', 'use_mutual', 'body_mutual'];
const NAMED = /^name-(support|body|overcome)$/;

function firstBy(ws: readonly TimingWindow[], ok: (w: TimingWindow) => boolean, roles: readonly string[]): TimingWindow | null {
  const rank = (w: TimingWindow) => {
    const r = w.role ? roles.indexOf(w.role) : -1;
    return r < 0 ? 99 : r;
  };
  return [...ws].filter(ok).sort((a, b) => rank(a) - rank(b) || (a.dates[0] < b.dates[0] ? -1 : 1))[0] ?? null;
}

/**
 * The window the 简断's third line names (2026-12-04 用户定：第三行「留意某日前后：事件」由 App 按应期生成;
 * the same rule as the reading pages' shortLine3, scripts/review/interview-monthly-lib.mjs):
 *  - 判好: a 名成 day first (原书所说成事之日), else a 得助、比和 day, in the order 本用、两互、变用、体卦;
 *  - 判不好: the 事败 day of a 克体之卦 (793), in the order 变用、本用、两互. A 耗力 day is not put on this
 *    line (用户 2026-12-04, 真人测试者: 「对方还在要材料」 under 不能通过 reads as hope); it stays in the 应期.
 *    Readings without kinds (older items) still fall back to a 耗 day.
 * Never the opposite of the verdict above it (no 吉 day under 过不了). Null when the 原书 gives no day.
 * Readings without kinds (other items) go by 吉/凶/耗 alone.
 */
export function watchWindow(j: Pick<ProductJudgment, 'decisionId' | 'timing'>): TimingWindow | null {
  const ws = (j.timing?.windows ?? []).filter((w) => w.dates.length > 0);
  if (!ws.length) return null;
  const id = j.decisionId ?? '';
  const kinds = ws.some((w) => w.kind);
  if (GOOD_OUTCOMES.test(id)) {
    if (!kinds) return firstBy(ws, (w) => w.valence === '吉', GOOD_ROLES);
    return firstBy(ws, (w) => NAMED.test(w.kind ?? ''), GOOD_ROLES) ?? firstBy(ws, (w) => /^(support|equal)$/.test(w.kind ?? ''), GOOD_ROLES);
  }
  const bad = kinds ? (w: TimingWindow) => w.kind === 'control' : (w: TimingWindow) => w.valence === '凶';
  const drain = kinds ? (w: TimingWindow) => w.kind === 'drain' : (w: TimingWindow) => w.valence === '耗';
  const found = firstBy(ws, bad, BAD_ROLES) ?? (kinds ? null : firstBy(ws, drain, BAD_ROLES));
  if (found || FAILS.test(id)) return found;
  return firstBy(ws, (w) => w.valence === '吉', GOOD_ROLES);
}

/**
 * 时间先后（测试者第三轮，2026-12-04）：判好以名成之日、判不好以事败之日为终点，第一个日子晚于终点的其他
 * 窗口不列，免得「先等来没通过的消息，后又来补材料」。Dates follow the casting day, so this is done here,
 * the same as the reading pages' orderedTiming.
 */
export function byEndPoint(decisionId: string | null, ws: TimingWindow[]): TimingWindow[] {
  const good = GOOD_OUTCOMES.test(decisionId ?? '');
  const isEnd = (w: TimingWindow) => (good ? NAMED.test(w.kind ?? '') : w.kind === 'control');
  const ends = ws.filter((w) => isEnd(w) && w.dates.length).map((w) => w.dates[0]).sort();
  if (!ends.length) return ws;
  return ws.filter((w) => isEnd(w) || !w.dates.length || w.dates[0] <= ends[0]);
}

/**
 * The 简断 as lines: since 2026-12-04 it is 结论 and 建议 (written, one per line), and 留意 (made here
 * from the 应期). An older 简断 is one paragraph: `lines` has it alone and `labelled` is false.
 */
export function briefLines(short: string): { labelled: boolean; lines: string[] } {
  const lines = short.split('\n').map((l) => l.trim()).filter(Boolean);
  return { labelled: lines.length === 2, lines };
}
