// worker.js 自检：node site/worker-check.mjs（不认识的网页地址回 404，网页版与黄历的地址照旧转发）。
import assert from 'node:assert';
import worker, { isUnknownPage } from './worker.js';
const seen = [];
const env = {
  APP: { fetch: async (r) => (seen.push('APP ' + new URL(r.url).pathname), new Response('app', { status: 200 })) },
  HUANGLI: { fetch: async (r) => (seen.push('HL ' + new URL(r.url).pathname), new Response('hl')) },
  ASSETS: { fetch: async (r) => (seen.push('ASSETS ' + new URL(r.url).pathname), new Response('<h1>404</h1>', { status: 200 })) },
};
const go = async (p, m = 'GET') => (await worker.fetch(new Request('https://wengualabs.com' + p, { method: m }), env)).status;
for (const p of ['/', '/index.html', '/about', '/meihua', '/app', '/app/', '/app/x', '/api/reading', '/assets/a.js', '/legal/privacy.html', '/?code=1']) assert.equal(await go(p), 200, p);
for (const p of ['/nope', '/about/x', '/meihuax', '/huangli/nope', '/welcome']) assert.equal(await go(p), 404, p);
assert.equal(await go('/nope', 'POST'), 200);
assert.equal(await go('/huangli/app/'), 200);
assert.equal(await go('/huangli/api/almanac'), 200);
assert.ok(seen.includes('ASSETS /404.html'));
// 带斜杠的 /meihua/、/about/ 跳到正式地址（查询串照带）；/app/ 下相对路径取的文件从根目录给（2026-12-14）
for (const [from, to] of [['/meihua/', '/meihua'], ['/about/?x=1', '/about?x=1'], ['/company', '/about'], ['/company.html', '/about']]) {
  const r = await worker.fetch(new Request('https://wengualabs.com' + from), env);
  assert.equal(r.status, 301, from); assert.equal(r.headers.get('Location'), 'https://wengualabs.com' + to, from);
}
for (const [from, to] of [['/meihua/assets/index-a.js', '/assets/index-a.js'], ['/app/assets/b.css', '/assets/b.css'], ['/app/x/y/assets/c.js', '/assets/c.js'], ['/app/icon.svg', '/icon.svg']]) {
  assert.equal(await go(from), 200, from); assert.equal(seen.at(-1), 'APP ' + to, from);
}
assert.equal(await go('/huangli/app/assets/d.js'), 200); // 黄历网页版自己的 assets 照旧转黄历 Worker
assert.ok(seen.includes('HL /api/almanac'));
// 黄历「按事看吉日」专题页与它的站点地图转黄历 Worker（2026-12-14）
for (const [from, to] of [['/huangli/zeri/', '/zeri/'], ['/huangli/zeri/banjia', '/zeri/banjia'], ['/huangli/zeri', '/zeri'], ['/huangli/zeri/sitemap.xml', '/zeri/sitemap.xml']]) {
  assert.equal(await go(from), 200, from); assert.equal(seen.at(-1), 'HL ' + to, from);
}
// 苹果 Universal Links 验证文件（黄历微信登录，2026-12-15）：JSON、不跳转、认 /huangli/wx/*
{
  const r = await worker.fetch(new Request('https://wengualabs.com/.well-known/apple-app-site-association'), env);
  assert.equal(r.status, 200); assert.equal(r.headers.get('Content-Type'), 'application/json');
  assert.deepEqual((await r.json()).applinks.details[0], { appIDs: ['MQCLK7GGD2.com.wengualabs.huangli'], components: [{ '/': '/huangli/wx/*', comment: '微信登录回到问卦•黄历' }] });
}
// 黄历介绍页由黄历 Worker 出（2026-12-16）：/huangli/ 与 /huangli/img/* 转成 /intro/…；/huangli、/huangli/index.html 跳到 /huangli/
for (const [from, to] of [['/huangli/', '/intro/'], ['/huangli/img/today.webp', '/intro/img/today.webp'], ['/huangli/?lang=hant', '/intro/']]) {
  assert.equal(await go(from), 200, from); assert.equal(seen.at(-1), 'HL ' + to, from);
}
for (const [from, to] of [['/huangli', '/huangli/'], ['/huangli?x=1', '/huangli/?x=1'], ['/huangli/index.html', '/huangli/']]) {
  const r = await worker.fetch(new Request('https://wengualabs.com' + from), env);
  assert.equal(r.status, 301, from); assert.equal(r.headers.get('Location'), 'https://wengualabs.com' + to, from);
}
// 给 AI 助手的黄历接口 /mcp（2026-12-27）：新旧两代协议都答；只转免费预告；参数不对时说明白，不当成故障
{
  const asked = [];
  const hl = { ...env, HUANGLI: { fetch: async (r) => { const u = new URL(r.url); asked.push(u); return u.searchParams.get('m') === '2099-01' ? new Response('{}', { status: 500 }) : Response.json({ top: 1, flat: 0, best: { date: `${u.searchParams.get('m')}-05`, tier: '上吉' }, tiers: { banjia: '平' }, lunarLabel: '正月初一' }); } } };
  const rpc = async (method, params, headers = {}) => { const r = await worker.fetch(new Request('https://wengualabs.com/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), hl); return { status: r.status, ...(await r.json()) }; };
  const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
  assert.equal((await rpc('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion, '2025-06-18');
  const V = 'io.modelcontextprotocol/protocolVersion', meta = (v) => ({ _meta: { [V]: v } });
  assert.ok((await rpc('server/discover', meta('2026-07-28'), { 'MCP-Protocol-Version': '2026-07-28' })).result.supportedVersions.includes('2026-07-28'));
  assert.equal((await rpc('tools/list', meta('2026-07-28'))).error.code, -32020);
  assert.equal((await rpc('tools/list', meta('1999-01-01'), { 'MCP-Protocol-Version': '1999-01-01' })).error.code, -32022);
  assert.equal((await rpc('tools/list')).result.tools.length, 2);
  const wed = await call('find_good_days', { occasion: 'jiaqu', start_month: '2098-11', months: 2, bride_zodiac: 'rat' });
  assert.deepEqual(JSON.parse(wed.content[0].text).months.map((x) => x.best.date), ['2098-11-05', '2098-12-05']); // 跨年之前的月份不串
  assert.equal(asked[0].searchParams.get('b'), '子');
  for (const [n, a] of [['find_good_days', { occasion: 'jiaqu' }], ['find_good_days', { occasion: 'toString' }], ['find_good_days', { occasion: 'banjia', start_month: '2020-01' }], ['find_good_days', { occasion: 'banjia', months: 99 }], ['find_good_days', { occasion: 'banjia', timezone: 'Mars/X' }], ['check_day', { date: '2027-02-30' }], ['find_good_days', { occasion: 'banjia', start_month: '2099-01', months: 1 }]]) assert.equal((await call(n, a)).isError, true, JSON.stringify(a));
  assert.equal(JSON.parse((await call('check_day', { date: '2027-02-06', occasion: 'banjia' })).content[0].text).occasions['搬家入宅'], '平');
  assert.equal((await worker.fetch(new Request('https://wengualabs.com/mcp'), hl)).status, 405);
  assert.equal((await worker.fetch(new Request('https://wengualabs.com/mcp', { method: 'POST', body: '{' }), hl)).status, 400);
}
console.log('worker 404 check ok', isUnknownPage(new Request('https://x/a'), '/a'));
