// Packs the web site for Cloudflare (app.wengualabs.com): dist-web/ = the built app (dist/) plus,
// under dist-web/_data/, the files the server's 断语 lookup reads (server/reading.ts). The Worker
// (worker/index.ts) never serves _data/ to a browser; it only reads it. The iOS app is built from
// dist/ and carries none of these files.
//
// Run after `vite build`: `npm run build:web`.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, '..');
const repo = resolve(app, '../..');
const dist = join(app, 'dist');
const out = join(app, 'dist-web');

if (!existsSync(join(dist, 'index.html'))) throw new Error('Build the app first (vite build): dist/index.html is missing.');
rmSync(out, { recursive: true, force: true });
cpSync(dist, out, { recursive: true });

// The same files the app used to bundle for the product lookup (src/knowledge/dataSources.ts).
const single = [
  'data/catalog.json',
  'data/meihua-sections.json',
  'data/domains.json',
  'data/product-categories.json',
  'data/question-items.json',
  'data/interpretation-reviews.json',
  'data/question-stories/index.json',
];
const perFolder = [
  ['data/authored-readings', (f) => f === 'index.json' || /^hex-\d{3}\.json$/.test(f)],
  ['data/question-stories', (f) => f === 'index.json' || /^\d{2}\.json$/.test(f)],
];

let files = 0;
let bytes = 0;
const copy = (rel) => {
  const from = join(repo, rel);
  const to = join(out, '_data', rel);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
  files += 1;
  bytes += statSync(from).size;
};
for (const rel of single) copy(rel);
for (const [folder, keep] of perFolder) {
  for (const sub of readdirSync(join(repo, folder), { withFileTypes: true })) {
    if (!sub.isDirectory()) continue;
    for (const f of readdirSync(join(repo, folder, sub.name))) if (keep(f)) copy(`${folder}/${sub.name}/${f}`);
  }
}
// 直读逐月稿的领域（夫妻婚姻、近期财运，见 src/monthly-direct.js）：服务器直接读这些作者源与动态应期。
const direct = ['married-life/monthly', 'wealth-fortune/monthly', 'wealth-fortune/timing-monthly'];
for (const d of direct) {
  const folder = join(repo, 'sources/editorial', d);
  if (!existsSync(folder)) continue;
  for (const f of readdirSync(folder)) if (/^hex-\d{3}\.json$/.test(f)) copy(`sources/editorial/${d}/${f}`);
}
// 简断修订（2026-12-03）：直读领域在服务器上读它；逐月覆盖脚本在打包时读它。
if (existsSync(join(repo, 'sources/editorial/monthly-short-fixes.json'))) copy('sources/editorial/monthly-short-fixes.json');
// 逐月长稿（各领域 docs/<问项>/monthly-preview）是新稿：在打包产物里把它们覆盖到对应的断语分片上（2026-12-02）。
// 仓库里的旧稿不动；每次部署都读最新的逐月稿作者源。逐月稿写满 4,608 篇的问项才接入；摘要不合规则的篇保留旧稿，见 _data/data/authored-readings/monthly-overlay.json。
execFileSync(process.execPath, [join(repo, 'scripts/apply-monthly-readings.mjs'), '--out', join(out, '_data/data/authored-readings')], { cwd: repo, stdio: 'inherit' });

const total = readdirSync(out, { recursive: true }).length;
console.log(`dist-web: ${files} data files (${(bytes / 1048576).toFixed(0)} MB) under _data/, ${total} entries in all.`);
