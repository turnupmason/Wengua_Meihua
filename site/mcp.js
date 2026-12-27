// 黄历的 AI 入口：https://wengualabs.com/mcp（MCP，2026-07-28 与更早各版都收）。
// ChatGPT、Claude 等助手接上后可以直接问「四月哪天搬家好」。只转黄历本来就免费的两样：
// 每月最好的一天、某天的宜忌；全部候选日、理由、时辰仍在黄历里看（会员）。不登录，不存任何内容。
const SITE = 'https://wengualabs.com';
const VERSIONS = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
// 事项 id 与黄历仓库 src/domain/almanacShared.ts 一致
const EVENTS = {
  jiaqu: '婚嫁', dinghun: '订婚定亲', banjia: '搬家入宅', kaiye: '开业开张', qiyue: '签约交易', maifang: '买房置产',
  zhuangxiu: '室内装修', dongtu: '破土动工', shangren: '上任入职', kaoshi: '考试面试', ruxue: '入学拜师', chuxing: '出行远行',
  anchuang: '安床', titou: '理发剃头', qifu: '祈福还愿', jisi: '祭祀拜神', saomu: '扫墓祭墓', yanke: '宴客开席', anzang: '安葬',
};
const ZODIAC = { rat: '子', ox: '丑', tiger: '寅', rabbit: '卯', dragon: '辰', snake: '巳', horse: '午', goat: '未', monkey: '申', rooster: '酉', dog: '戌', pig: '亥' };
const list = Object.entries(EVENTS).map(([id, name]) => `${id}=${name}`).join(', ');
const timezone = { type: 'string', description: 'IANA time zone of where the event takes place, e.g. America/New_York. Ask or infer from the user; hours of the day are judged by it.' };
const annotations = { readOnlyHint: true, openWorldHint: false };
const TOOLS = [
  {
    name: 'find_good_days', title: '按事选吉日', annotations,
    description: 'Find the best day of each month for an occasion in the traditional Chinese almanac (黄历择日): moving house, opening a business, weddings, signing, travel and more. Compares seven classical date-selection books. Use when someone asks which day is good or auspicious for something. Results are traditional culture for reference, not a prediction.',
    inputSchema: {
      type: 'object', required: ['occasion'], additionalProperties: false,
      properties: {
        occasion: { type: 'string', enum: Object.keys(EVENTS), description: list },
        start_month: { type: 'string', pattern: '^\\d{4}-\\d{2}$', description: 'First month to look at, YYYY-MM. Default: this month. Past months are not available.' },
        months: { type: 'integer', minimum: 1, maximum: 6, description: 'How many months to look at. Default 3.' },
        timezone,
        bride_zodiac: { type: 'string', enum: Object.keys(ZODIAC), description: 'Weddings only: Chinese zodiac of the bride. At least one of the two is required for weddings.' },
        groom_zodiac: { type: 'string', enum: Object.keys(ZODIAC), description: 'Weddings only: Chinese zodiac of the groom.' },
      },
    },
  },
  {
    name: 'check_day', title: '查某一天', annotations,
    description: 'Look up one date in the traditional Chinese almanac: lunar date, zodiac clash, and whether it suits common occasions (宜／忌). Use when someone already has a date in mind. Results are traditional culture for reference, not a prediction.',
    inputSchema: { type: 'object', required: ['date'], additionalProperties: false, properties: { date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'YYYY-MM-DD' }, occasion: { type: 'string', enum: Object.keys(EVENTS), description: list }, timezone } },
  },
];

class BadInput extends Error {}
const need = (ok, say) => { if (!ok) throw new BadInput(say); };
const week = (d) => `周${'日一二三四五六'[new Date(`${d}T00:00:00Z`).getUTCDay()]}`;
const validMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const addMonth = (m, n) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
/** 事情所在地的今天；没给时区按 UTC。 */
function todayIn(tz, now) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz ?? 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
  catch { throw new BadInput('timezone must be an IANA name such as America/New_York'); }
}
async function almanac(env, path, params) {
  const r = await env.HUANGLI.fetch(new Request(`${SITE}/api/almanac/${path}?${new URLSearchParams(params)}`));
  if (r.status === 400) throw new BadInput('The almanac has no data for that date or month.');
  if (!r.ok) throw new Error(`almanac ${r.status}`);
  return r.json();
}

async function findGoodDays(a, env, now) {
  const today = todayIn(a.timezone, now), start = a.start_month ?? today.slice(0, 7), n = a.months ?? 3;
  need(validMonth(start) && start >= today.slice(0, 7), 'start_month must be YYYY-MM and not in the past');
  need(Number.isInteger(n) && n >= 1 && n <= 6, 'months must be 1 to 6');
  const params = { e: a.occasion, from: today, scope: 'month' };
  if (a.timezone) params.tzn = a.timezone;
  if (a.occasion === 'jiaqu') {
    for (const [k, v] of [['b', a.bride_zodiac], ['g', a.groom_zodiac]]) if (v !== undefined) { need(Object.hasOwn(ZODIAC, v), 'unknown zodiac'); params[k] = ZODIAC[v]; }
    need(params.b || params.g, 'For a wedding, ask for the Chinese zodiac of the bride or the groom first (both is better).');
  }
  const rows = await Promise.all(Array.from({ length: n }, (_, i) => addMonth(start, i)).map(async (month) => {
    const r = await almanac(env, 'teaser', { ...params, m: month });
    return { month, good_days: r.top, acceptable_days: r.flat, best: r.best ? { date: r.best.date, weekday: week(r.best.date), grade: r.best.tier, ...(r.best.late ? { usable_after: r.best.late } : {}), ...(r.best.sj ? { folk_caution: `逢${r.best.sj}，有人会避开` } : {}), ...(r.best.wg?.length ? { travel_caution: `逢${r.best.wg.join('、')}` } : {}), link: `${SITE}/huangli/app/#/pick?e=${a.occasion}&m=${month}&d=${r.best.date}` } : null };
  }));
  return { occasion: EVENTS[a.occasion], grades: '上吉 > 次吉 > 平（可以考虑） > 凶 > 大凶', months: rows, note: '每月只列最好的一天；全部候选日、每部书的理由和推荐时辰在链接里看。传统文化参考，不是预测。' };
}
async function checkDay(a, env, now) {
  const d = String(a.date);
  need(/^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toJSON()?.startsWith(d), 'date must be a real date, YYYY-MM-DD');
  todayIn(a.timezone, now);
  const r = await almanac(env, 'day', { d, ...(a.timezone ? { tzn: a.timezone } : {}) });
  // 婚嫁要看两人生肖，单看日子不给等级
  const ids = a.occasion ? [a.occasion] : Object.keys(EVENTS);
  return {
    date: d, weekday: week(d), lunar: r.lunarLabel, day_pillar: r.ganzhi, festival: r.festival || undefined, clashes_with_zodiac: r.chong,
    occasions: Object.fromEntries(ids.map((id) => [EVENTS[id], id === 'jiaqu' ? '要看两位新人的生肖，请用 find_good_days' : r.tiers[id] ?? '未载'])),
    link: `${SITE}/huangli/app/`, note: '传统文化参考，不是预测。',
  };
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': '*' };
const send = (body, status = 200) => new Response(body && JSON.stringify(body), { status, headers: { ...CORS, 'Cache-Control': 'no-store', ...(body ? { 'Content-Type': 'application/json; charset=utf-8' } : {}) } });

// Origin 一律放行：接口公开、只读、不认登录，没有可被别的网站借用的身份。
export async function handleMcp(request, env, now = new Date()) {
  if (request.method === 'OPTIONS') return send(null, 204);
  if (request.method !== 'POST') return new Response('MCP endpoint: POST only', { status: 405, headers: { ...CORS, Allow: 'POST, OPTIONS' } });
  const fail = (id, code, message, status = 200, data) => send({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } }, status);
  if (Number(request.headers.get('content-length')) > 65536) return fail(null, -32600, 'Request too large', 413);
  let m;
  try { m = await request.json(); } catch { return fail(null, -32700, 'Parse error', 400); }
  if (!m || Array.isArray(m) || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(null, -32600, 'Invalid request', 400);
  if (m.id === undefined) return send(null, 202); // 通知不用回
  const header = request.headers.get('mcp-protocol-version'), stated = m.params?._meta?.[VERSION_KEY], version = stated ?? header;
  if (stated && header !== stated) return fail(m.id, -32020, 'MCP-Protocol-Version header does not match the request', 400);
  if (version && m.method !== 'initialize' && !VERSIONS.includes(version)) return fail(m.id, -32022, 'Unsupported protocol version', 400, { supported: VERSIONS, requested: version });
  const ok = (result) => send({ jsonrpc: '2.0', id: m.id, result: { resultType: 'complete', ...result } });
  const about = { capabilities: { tools: {} }, instructions: '问卦•黄历：传统择日参考。回答时说明是传统文化参考，并附上结果里的链接。' };
  const serverInfo = { name: 'wengua-huangli', title: '问卦•黄历', version: '1.0.0' };
  const fresh = { ttlMs: 3600e3, cacheScope: 'public' };
  switch (m.method) {
    case 'server/discover': return ok({ ...about, ...fresh, supportedVersions: VERSIONS, _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo } });
    case 'initialize': return ok({ ...about, serverInfo, protocolVersion: VERSIONS.slice(1).includes(m.params?.protocolVersion) ? m.params.protocolVersion : VERSIONS[1] });
    case 'ping': return ok({});
    case 'tools/list': return ok({ ...fresh, tools: TOOLS });
    case 'tools/call': {
      const run = { find_good_days: findGoodDays, check_day: checkDay }[m.params?.name];
      if (!run) return fail(m.id, -32602, 'Unknown tool');
      const reply = (text, isError) => ok({ content: [{ type: 'text', text }], ...(isError ? { isError } : {}) });
      try {
        const a = m.params.arguments ?? {};
        need((a.occasion === undefined && run === checkDay) || Object.hasOwn(EVENTS, a.occasion), `occasion must be one of: ${list}`);
        return reply(JSON.stringify(await run(a, env, now)));
      } catch (e) {
        if (e instanceof BadInput) return reply(e.message, true);
        console.error('mcp', m.params.name, e);
        return reply('黄历暂时没有回应，请稍后再试。', true);
      }
    }
    default: return fail(m.id, -32601, 'Method not found', version === VERSIONS[0] ? 404 : 200);
  }
}
