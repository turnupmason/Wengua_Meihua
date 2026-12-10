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
for (const p of ['/', '/index.html', '/about', '/about/', '/meihua', '/meihua/', '/app', '/app/x', '/api/reading', '/assets/a.js', '/legal/privacy.html', '/?code=1']) assert.equal(await go(p), 200, p);
for (const p of ['/nope', '/about/x', '/meihuax', '/huangli/nope', '/welcome']) assert.equal(await go(p), 404, p);
assert.equal(await go('/nope', 'POST'), 200);
assert.equal(await go('/huangli/app/'), 200);
assert.equal(await go('/huangli/api/almanac'), 200);
assert.ok(seen.includes('ASSETS /404.html'));
assert.ok(seen.includes('HL /api/almanac'));
console.log('worker 404 check ok', isUnknownPage(new Request('https://x/a'), '/a'));
