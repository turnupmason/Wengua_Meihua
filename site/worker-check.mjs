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
for (const p of ['/nope', '/about/x', '/meihuax', '/huangli/nope', '/welcome', '/manifest.json', '/site.webmanifest']) assert.equal(await go(p), 404, p);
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
// 换版后没了的脚本、字体（k19）：网页版 Worker 回的是首页 HTML，改成 404 且不许存；真文件照给
const html = { ...env, APP: { fetch: async (r) => new Response('x', { headers: { 'Content-Type': new URL(r.url).pathname === '/assets/ok.js' ? 'text/javascript' : 'text/html; charset=utf-8' } }) } };
for (const [p, s] of [['/assets/old.js', 404], ['/fonts/old.woff2', 404], ['/meihua/assets/old.js', 404], ['/assets/ok.js', 200], ['/', 200]]) {
  const r = await worker.fetch(new Request('https://wengualabs.com' + p), html);
  assert.equal(r.status, s, p); if (s === 404) assert.equal(r.headers.get('Cache-Control'), 'no-store', p);
}
console.log('worker 404 check ok', isUnknownPage(new Request('https://x/a'), '/a'));
