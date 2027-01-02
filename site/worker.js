// wengualabs.com (2026-12-02, the user's direction): the company site is the web app itself —
// homepage, 关于我们, the online-case comparison and casting, all on this address.
// The files in public/ (/privacy, /support, /terms and their stylesheet and images) are served as they are,
// before this script runs (ASSETS also lets this script answer unknown pages with 404.html). Everything else goes to the web app's Worker `wengua-app` through the
// APP service binding (apps/mobile/worker/index.ts). www.wengualabs.com is sent on to wengualabs.com.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.wengualabs.com') {
      url.hostname = 'wengualabs.com';
      return Response.redirect(url.toString(), 301);
    }
    // 苹果 Universal Links 验证（2026-12-15，黄历 D-0032）：微信登录完跳回问卦•黄历 App 用 https://wengualabs.com/huangli/wx/…
    // 苹果要的是 JSON、不能跳转；以后梅花易数 App 要 Universal Link 也在 AASA 里加一项。
    if (url.pathname === '/.well-known/apple-app-site-association') {
      return new Response(JSON.stringify(AASA), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
    }
    // 问卦•黄历（独立仓库 turnupmason/Wengua_Huangli，Worker wengua-huangli）：网页版在 /huangli/app/，接口在 /huangli/api/*。
    // 去掉前缀后转给黄历 Worker。
    // 介绍页 /huangli/ 与它的图片 /huangli/img/*（2026-12-16 创始人：黄历的介绍不放在梅花易数仓库）：黄历 Worker 从它自己仓库的
    // site/huangli/ 构建成 /intro/，这里只转发；本仓库不再有 public/huangli/。
    if (url.pathname === '/huangli' || url.pathname === '/huangli/index.html') {
      url.pathname = '/huangli/';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/huangli/' || url.pathname.startsWith('/huangli/img/')) {
      url.pathname = '/intro' + url.pathname.slice('/huangli'.length);
      return env.HUANGLI.fetch(new Request(url, request));
    }
    if (url.pathname === '/huangli/app') return Response.redirect(`${url.origin}/huangli/app/`, 301);
    if (url.pathname.startsWith('/huangli/app/') || url.pathname.startsWith('/huangli/api/')) {
      url.pathname = url.pathname.replace(/^\/huangli(\/app)?/, '');
      return env.HUANGLI.fetch(new Request(url, request));
    }
    // 黄历「按事看吉日」专题页（2026-12-14）：/huangli/zeri/… 由黄历 Worker 按当天算好出页面（去掉 /huangli 转过去）；它的站点地图在 /huangli/zeri/sitemap.xml
    if (url.pathname === '/huangli/zeri' || url.pathname.startsWith('/huangli/zeri/')) {
      url.pathname = url.pathname.slice('/huangli'.length);
      return env.HUANGLI.fetch(new Request(url, request));
    }
    // 网页版 index.html 用相对路径（./assets/…、./icon.svg，iOS App 内用同一份）：从 /meihua/、/about/、/app/x 打开时，
    // 浏览器会到 /meihua/assets/… 取脚本，原来回的是网页 HTML，整页空白（2026-12-14 自查）。
    // /meihua/、/about/ 跳到不带斜杠的正式地址；/app/ 下面的路由照旧，相对路径取的文件改从根目录给。
    if (url.pathname === '/meihua/' || url.pathname === '/about/') {
      url.pathname = url.pathname.slice(0, -1);
      return Response.redirect(url.toString(), 301);
    }
    // 「公司介绍」并进「关于我们」（第十轮 p34-4）；旧地址跳过去，#en 等锚点浏览器会带着走。
    if (/^\/company(\.html|\/)?$/.test(url.pathname)) {
      url.pathname = '/about';
      return Response.redirect(url.toString(), 301);
    }
    const rel = /^\/(?:about|meihua|app)\/(?:.*\/)?(assets\/[^/]+|icon\.svg)$/.exec(url.pathname);
    if (rel) {
      url.pathname = `/${rel[1]}`;
      return packed(await env.APP.fetch(new Request(url, request)), url.pathname);
    }
    // 不认识的网页地址（2026-12-09）：回 public/404.html，状态 404，不再落到网页版登录页。
    // 网页版的页面只有 / 、/about、/meihua、/app；带扩展名的文件与 /api/* 照旧交给网页版。
    if (isUnknownPage(request, url.pathname)) {
      const page = await env.ASSETS.fetch(new Request(`${url.origin}/404.html`));
      return new Response(page.body, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    return packed(await env.APP.fetch(request), url.pathname);
  },
};

// Team ID MQCLK7GGD2（Wengua Labs 的 Apple 开发者账号，公开值）
const AASA = { applinks: { details: [{ appIDs: ['MQCLK7GGD2.com.wengualabs.huangli'], components: [{ '/': '/huangli/wx/*', comment: '微信登录回到问卦•黄历' }] }] } };

const APP_PAGES = /^\/(index\.html|about\/?|meihua\/?|app(\/.*)?)?$/;

// 换版时旧文件没了：别把首页 HTML 当成脚本、字体回出去，更别让边缘存一年（第二十九轮盲审 k19）。
export function packed(res, path) {
  const gone = /^\/(assets|fonts)\//.test(path) && (res.status === 404 || /^text\/html\b/i.test(res.headers.get('Content-Type') || ''));
  return gone ? new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } }) : res;
}

export function isUnknownPage(request, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (APP_PAGES.test(path) || path.startsWith('/api/') || path.startsWith('/_data/')) return false;
  if (/^\/(manifest\.json|site\.webmanifest)$/.test(path)) return true; // 没有这两个文件，原来回的是首页 HTML、状态 200
  if (/\.[A-Za-z0-9]+$/.test(path)) return false;
  return true;
}
