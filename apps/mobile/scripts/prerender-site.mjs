// 官网三页（/、/about、/meihua）打包时就把正文写进各自的 HTML：dist-web/home.html、about.html、meihua.html。
// 慢网先看到字，脚本到了再接手（src/site/main.tsx）。只动 dist-web；iOS 用的 dist/ 与 App 的 index.html 不变。
// 接在 scripts/pack-web.mjs 之后：`npm run build:web`。
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(app, 'dist-web');
const tmp = mkdtempSync(join(tmpdir(), 'wengua-site-'));
const ORIGIN = 'https://wengualabs.com';
const common = { root: app, base: '/', configFile: false, publicDir: false, logLevel: 'warn', plugins: [react()] };

try {
  await build({ ...common, build: { target: 'es2020', assetsInlineLimit: 0, manifest: 'manifest.json', outDir: join(tmp, 'web'), emptyOutDir: true, rollupOptions: { input: join(app, 'src/site/main.tsx'), output: { entryFileNames: 'assets/site-[hash].js' } } } });
  await build({ ...common, ssr: { noExternal: true }, build: { ssr: join(app, 'src/site/server.tsx'), outDir: join(tmp, 'ssr'), emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'server.mjs' } } } });

  const manifest = JSON.parse(readFileSync(join(tmp, 'web/manifest.json'), 'utf8'));
  const entry = Object.values(manifest).find((c) => c.isEntry);
  const css = entry.css.map((f) => readFileSync(join(tmp, 'web', f), 'utf8')).join('');
  if (/<\/style/i.test(css)) throw new Error('样式里有 </style，不能写进 HTML');
  cpSync(join(tmp, 'web/assets'), join(out, 'assets'), { recursive: true });

  const { render, SITE_META } = await import(pathToFileURL(join(tmp, 'ssr/server.mjs')).href);
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  // 登录回来的地址（/#access_token=…、/?code=…）归 App：正文出来之前就转过去。
  const signIn = "if(/access_token|refresh_token|error_description/.test(location.hash)||/[?&](code|error)=/.test(location.search))location.replace('/app'+location.search+location.hash)";
  // 夜间：正文画出来之前就换好底色，不先白一下。
  const night = "try{var t=localStorage.getItem('wengua.web.theme')}catch(e){}if(t?t=='dark':matchMedia('(prefers-color-scheme: dark)').matches){var s=document.currentScript,h=document.documentElement;s.parentNode.classList.add('dark');h.style.colorScheme='dark';h.style.backgroundColor=document.body.style.backgroundColor='#171f1d'}if(!/zh/i.test((navigator.languages||[navigator.language]).join()))document.documentElement.classList.add('no-zh');document.currentScript.remove()";
  // 慢网：主脚本还没到（或没取到），菜单和深浅色也要能点。主脚本接手后（html.is-live）就不管了；属性改成和 WebWelcome 打开时一样，接手不闪。
  const early = "document.addEventListener('click',function(e){var h=document.documentElement;if(h.classList.contains('is-live'))return;var t=e.target,m=document.querySelector('.sn-menu'),n=document.getElementById('site-menu'),w=document.querySelector('.ww');if(!m||!n)return;function open(o){m.setAttribute('aria-expanded',o);m.setAttribute('aria-label',o?'收起菜单':'菜单');n.hidden=!o;n.parentNode.classList.toggle('is-open',o)}if(m.contains(t))return open(n.hidden);if(t.closest('.sn-tone,.sn-icon')){var d=w.classList.toggle('dark'),c=d?'dark':'light',b=document.querySelector('.sn-icon:not(.sn-menu)');h.style.colorScheme=c;h.style.backgroundColor=document.body.style.backgroundColor=d?'#171f1d':'#f8f5ec';b.title=d?'换成浅色':'换成深色';b.setAttribute('aria-label',b.title);n.querySelector('.sn-tone').textContent=b.title;try{localStorage.setItem('wengua.web.theme',c)}catch(x){}return}if(!n.contains(t)||t.closest('a'))open(false)})";
  for (const [page, m] of Object.entries(SITE_META)) {
    const body = render(page).replace(/^(<div class="ww[^>]*>)/, `$1<script>${night}</script>`);
    if (!body.includes('</script>') || !body.includes('<h1')) throw new Error(`${page} 的正文没有出来`);
    const url = ORIGIN + m.path;
    writeFileSync(join(out, `${page === 'home' ? 'home' : m.path.slice(1)}.html`), `<!doctype html>
<html lang="zh-Hans" class="is-site">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<script>${signIn};${early}</script>
<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.description)}" />
<link rel="canonical" href="${url}" />
<meta name="theme-color" content="#1d2c28" />
<link rel="icon" href="/icon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Wengua Labs" />
<meta property="og:title" content="${esc(m.share)}" />
<meta property="og:description" content="${esc(m.description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${ORIGIN}/${page === 'home' || m.path === '/about' ? 'og' : 'og-meihua'}.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${m.path === '/meihua' ? '问一件事，起一卦，明白为什么这么断。旁边是一例：问这次面试能通过吗，得水风井，互火泽睽，变地风升。' : '挑个好日子，也告诉你为什么好。旁边是一例：三月丙寅日搬家，八部择日书各怎么说。'}" />
<meta property="og:locale" content="zh_CN" />
<meta name="twitter:card" content="summary_large_image" />
${page === 'home' ? `<script type="application/ld+json">${JSON.stringify({'@context': 'https://schema.org', '@type': 'Organization', name: 'Wengua Labs', legalName: 'Wengua Labs LLC', url: `${ORIGIN}/`, logo: `${ORIGIN}/apple-touch-icon.png`, email: 'support@wengualabs.com'})}</script>\n` : ''}<style>${css}</style>
<noscript><style>.sn-icon,.sn-login,.sh-more,.more-cases,.faq2-tabs,.sh-cmp [role=tablist]{display:none!important}.faq2{display:block!important}.faq2 .faq[hidden],.sh-part[hidden]{display:block!important}</style></noscript>
<script type="module" src="/${entry.file}"></script>
</head>
<body><div id="root">${body}</div></body>
</html>
`);
  }
  // 页面、样式里引用的 /fonts/ 都要真的在（本包，或官网 Worker 的 site/public）：少一个，浏览器会改抓几百 KB 的整套字
  const refs = new Set([...readdirSync(out).filter((f) => f.endsWith('.html')).map((f) => join(out, f)), ...readdirSync(join(out, 'assets')).filter((f) => f.endsWith('.css')).map((f) => join(out, 'assets', f))]
    .flatMap((f) => readFileSync(f, 'utf8').match(/\/fonts\/[\w.-]+\.woff2/g) ?? []));
  const lost = [...refs].filter((r) => ![out, resolve(app, '../../site/public')].some((d) => existsSync(join(d, r))));
  if (lost.length) throw new Error(`引用了不存在的字体：${lost.join('、')}`);
  console.log(`dist-web: home.html, about.html, meihua.html（${entry.file}）`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
