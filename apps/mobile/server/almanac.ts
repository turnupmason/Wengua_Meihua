/**
 * 黄历（2026-12-03，用户定：黄历推算全部挪到服务器；会员一直可用，免费只看大概）。
 *
 * 规则与原文（server/yuxiaji.ts）只在这里运行，网页和 App 只收到排好的结果：
 * - 免费，不用登录（GET）：
 *     /api/almanac/day?d=YYYY-MM-DD    一天的撕页：干支、农历、宜忌、冲煞、彭祖
 *     /api/almanac/month?m=YYYY-MM     月历：每天的农历或节日，黄道日与百事忌日两种小点
 * - 会员（POST /api/almanac，带登录令牌）：
 *     { kind: 'event', month, event, couple? }   选一件事，本月每天的吉凶与理由，没有就找往后最近一天
 *     { kind: 'basis', date, event?, couple? }   这一天每一条宜忌的《玉匣记》原文依据
 *   会员资格在服务器上查（Supabase 的 memberships 与新账号三天体验，和断语同一口径），不信客户端说的。
 */
import { EVENT_LIST, ZODIAC, type AlmanacBasisAnswer, type AlmanacBasisRow, type AlmanacCellData, type AlmanacEventAnswer, type AlmanacJudgedData, type AlmanacLeafData, type Couple, type EventId } from '../src/domain/almanacShared';
import { dayFacts, goodDays, judge, marriageYear, today, type Judged } from './yuxiaji';
import { verifiedUser } from './reading';

export interface Answer {
  status: number;
  body: unknown;
  /** 免费的结果按日期固定，可以缓存。 */
  cache?: boolean;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;
const EVENTS = new Set<string>(EVENT_LIST.map((e) => e.id));
const ZHI = new Set(ZODIAC.map((z) => z.zhi));
const pad = (n: number) => String(n).padStart(2, '0');

/** 只收 1900–2100 年之间真实存在的日子。 */
function validDay(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = DAY.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1901 || y > 2099 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}
function validMonth(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = MONTH.exec(s);
  return !!m && Number(m[1]) >= 1901 && Number(m[1]) <= 2099 && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}
const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};
const daysIn = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
const shortFestival = (x: string) => (x.length > 2 && x.endsWith('节') ? x.slice(0, -1) : x);

// ---------------------------------------------------------------- 免费

export function leafOf(date: string): AlmanacLeafData {
  const t = today(date);
  const f = t.facts;
  const yi = t.yi.map((r) => r.label);
  if (t.qifu.verdict === '大吉' || t.qifu.verdict === '吉') yi.push('祈福还愿');
  const ji = [...t.warnings.map((w) => w.name), ...t.ji.map((r) => r.label)];
  if (f.zhi === '亥') ji.push('嫁娶');
  if (t.qifu.verdict === '凶') ji.push('祈福还愿');
  return {
    date,
    ganzhi: f.ganzhi,
    jianchu: f.jianchu,
    lunarLabel: f.lunarLabel,
    festival: f.festival ? shortFestival(f.festival) : '',
    jieqi: f.jieqi,
    yearGanzhi: f.yearGanzhi,
    monthGanzhi: f.monthGanzhi,
    yearAnimal: f.yearAnimal,
    chong: f.chong,
    chongGanzhi: f.chongGanzhi,
    sha: f.sha,
    huangHei: t.huangHei.label,
    xiu: t.xiu?.name ?? '',
    star: t.jiuxing.star,
    pengzu: t.pengzu.gan,
    yi,
    ji,
  };
}

/** 月历的格子：周一开头，前后补齐整周。 */
export function monthCells(month: string): AlmanacCellData[] {
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const rows = Math.ceil((lead + daysIn(month)) / 7);
  const start = addDays(first, -lead);
  return Array.from({ length: rows * 7 }, (_, i) => {
    const date = addDays(start, i);
    const t = today(date);
    const f = t.facts;
    return {
      date,
      sub: f.festival ? shortFestival(f.festival) : f.jieqi || f.lunarDayLabel,
      subKind: f.festival ? 'fest' : f.jieqi ? 'jq' : f.lunarDay === 1 ? 'month' : '',
      huangdao: t.huangHei.label === '黄道' || t.huangHei.label === '可用',
      baishi: t.warnings.length > 0,
    };
  });
}

// ---------------------------------------------------------------- 会员

const judgedOf = (j: Judged): AlmanacJudgedData => ({
  date: j.date,
  level: j.level,
  reasons: j.reasons,
  cautions: j.cautions,
  ji: j.ji,
  lunarLabel: j.facts.lunarLabel,
  ganzhi: j.facts.ganzhi,
  jianchu: j.facts.jianchu,
});

export function eventMonth(month: string, event: EventId, couple?: Couple): AlmanacEventAnswer {
  const days = Array.from({ length: daysIn(month) }, (_, i) => judgedOf(judge(event, `${month}-${pad(i + 1)}`, couple)));
  let nextGood: string | null = null;
  if (!days.some((d) => d.level !== '忌')) {
    const [y, m] = month.split('-').map(Number);
    for (let k = 1; k <= 12 && !nextGood; k++) {
      const d = new Date(Date.UTC(y, m - 1 + k, 1));
      const mm = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
      nextGood = goodDays(event, `${mm}-01`, daysIn(mm), couple)[0]?.date ?? null;
    }
  }
  const yearWarn = couple ? marriageYear(dayFacts(`${month}-15`).yearZhi, couple) : [];
  return { days, nextGood, yearWarn };
}

export function basisOf(date: string, event?: EventId, couple?: Couple): AlmanacBasisAnswer {
  const t = today(date);
  const f = t.facts;
  const rows: AlmanacBasisRow[] = [
    { k: '建除', v: `${f.jianchu}日`, tag: [t.huangHei.label, t.huangHei.label === '黄道' || t.huangHei.label === '可用'], q: `${t.pengzu.jianchu}。`, src: t.huangHei.quote },
    ...(t.xiu ? [{ k: '二十八宿', v: t.xiu.name, tag: [t.xiu.luck, t.xiu.luck === '吉'] as [string, boolean], q: t.xiu.song }] : []),
    { k: '九星值日', v: t.jiuxing.star, tag: [t.jiuxing.good ? '吉' : '凶', t.jiuxing.good], q: t.jiuxing.text, src: t.jiuxing.note },
    { k: '彭祖百忌', v: `${f.gan}${f.zhi}`, q: `${t.pengzu.gan}；${t.pengzu.zhi}。` },
    { k: '祈福还愿', v: '', tag: [t.qifu.verdict, t.qifu.verdict !== '凶' && t.qifu.verdict !== '未载'], q: t.qifu.quote },
    ...(t.de.length ? [{ k: '吉神', v: t.de.join('、'), q: '凡嫁娶、动土、交易，宜用天德、月德日。' }] : []),
    ...t.warnings.map((w) => ({ k: '百事忌', v: w.name, tag: ['忌', false] as [string, boolean], q: w.quote })),
  ];
  const judged = event && (event !== 'jiaqu' || couple) ? judgedOf(judge(event, date, couple)) : null;
  return { rows, judged };
}

// ---------------------------------------------------------------- 请求

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function coupleOf(v: unknown): Couple | undefined | null {
  if (v === undefined || v === null) return undefined;
  if (!isObject(v) || typeof v.bride !== 'string' || typeof v.groom !== 'string' || !ZHI.has(v.bride) || !ZHI.has(v.groom)) return null;
  return { bride: v.bride, groom: v.groom };
}

/** 免费部分：GET /api/almanac/day 与 /api/almanac/month。 */
export function answerFree(path: string, params: URLSearchParams): Answer {
  if (path === '/api/almanac/day') {
    const d = params.get('d');
    return validDay(d) ? { status: 200, body: leafOf(d), cache: true } : { status: 400, body: { error: 'bad-request' } };
  }
  if (path === '/api/almanac/month') {
    const m = params.get('m');
    return validMonth(m) ? { status: 200, body: { cells: monthCells(m) }, cache: true } : { status: 400, body: { error: 'bad-request' } };
  }
  return { status: 404, body: { error: 'not-found' } };
}

/** 会员部分：已核过会员资格之后。 */
export function answerMember(body: unknown): Answer {
  if (!isObject(body)) return { status: 400, body: { error: 'bad-request' } };
  const couple = coupleOf(body.couple);
  if (couple === null) return { status: 400, body: { error: 'bad-request' } };
  const event = body.event;
  if (event !== undefined && (typeof event !== 'string' || !EVENTS.has(event))) return { status: 400, body: { error: 'bad-request' } };
  if (body.kind === 'event') {
    if (!validMonth(body.month) || !event) return { status: 400, body: { error: 'bad-request' } };
    if (event === 'jiaqu' && !couple) return { status: 400, body: { error: 'couple' } };
    return { status: 200, body: eventMonth(body.month, event as EventId, couple) };
  }
  if (body.kind === 'basis') {
    if (!validDay(body.date)) return { status: 400, body: { error: 'bad-request' } };
    return { status: 200, body: basisOf(body.date, event as EventId | undefined, couple) };
  }
  return { status: 400, body: { error: 'bad-request' } };
}

// ---------------------------------------------------------------- 会员资格

/** 一个账号的会员资格在本实例里记一会儿，免得每翻一个月都去问一次。 */
const memberCache = new Map<string, { at: number; member: boolean }>();

/**
 * 与断语同一口径（supabase/migrations 的 reading_access）：memberships 里未过期、内部会员（comp_members），或注册不满三天的正式（非游客）账号。
 * 用调用者自己的令牌去查（memberships 只许读自己的那一行），不需要服务端密钥。
 */
export async function isMember(supabaseUrl: string, anonKey: string, authorization: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const headers = { apikey: anonKey, Authorization: authorization };
  const [m, u, c] = await Promise.all([
    fetcher(`${supabaseUrl}/rest/v1/memberships?select=expires_at`, { headers }),
    fetcher(`${supabaseUrl}/auth/v1/user`, { headers }),
    // 内部会员 (permanent, 2026-12-04). Before its table exists the answer is an error: not counted.
    fetcher(`${supabaseUrl}/rest/v1/comp_members?select=user_id`, { headers }).catch(() => null),
  ]);
  if (!m.ok || !u.ok) throw new Error('membership');
  if (c?.ok && ((await c.json().catch(() => [])) as unknown[]).length > 0) return true;
  const rows = (await m.json()) as { expires_at: string | null }[];
  if (rows.some((r) => r.expires_at && Date.parse(r.expires_at) > Date.now())) return true;
  const user = (await u.json()) as { created_at?: string; is_anonymous?: boolean };
  return !user.is_anonymous && !!user.created_at && Date.parse(user.created_at) > Date.now() - 3 * 86400_000;
}

/** 整个请求。Worker 与开发服务器共用。 */
export async function handleAlmanacRequest(
  req: { method: string; path: string; params: URLSearchParams; authorization: string | null; json(): Promise<unknown> },
  env: { supabaseUrl: string; supabaseAnonKey: string; fetcher?: typeof fetch; member?: (authorization: string | null) => Promise<boolean> },
): Promise<Answer> {
  try {
    if (req.method === 'GET') return answerFree(req.path, req.params);
    if (req.method !== 'POST' || req.path !== '/api/almanac') return { status: 405, body: { error: 'method' } };
    let member: boolean;
    if (env.member) member = await env.member(req.authorization);
    else {
      if (!env.supabaseUrl || !env.supabaseAnonKey) return { status: 503, body: { error: 'not-configured' } };
      const user = await verifiedUser(req.authorization, env.supabaseUrl, env.fetcher);
      if (!user) return { status: 401, body: { error: 'sign-in' } };
      const hit = memberCache.get(user.sub);
      // 刚开通的会员不必久等：不是会员的结果只记 20 秒。
      if (hit && Date.now() - hit.at < (hit.member ? 300_000 : 20_000)) member = hit.member;
      else {
        member = await isMember(env.supabaseUrl, env.supabaseAnonKey, req.authorization!, env.fetcher);
        memberCache.set(user.sub, { at: Date.now(), member });
        if (memberCache.size > 5000) memberCache.delete(memberCache.keys().next().value!);
      }
    }
    if (!member) return { status: 403, body: { error: 'member' } };
    return answerMember(await req.json().catch(() => null));
  } catch {
    return { status: 500, body: { error: 'unavailable' } };
  }
}
