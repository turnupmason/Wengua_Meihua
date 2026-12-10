// wengualabs.com (2026-12-02, the user's direction): the company site is the web app itself —
// homepage, 关于我们, the online-case comparison and casting, all on this address.
// The files in public/ (/company, /privacy, /support, /terms and their stylesheet and images) are served as they are,
// before this script runs (ASSETS also lets this script answer unknown pages with 404.html). Everything else goes to the web app's Worker `wengua-app` through the
// APP service binding (apps/mobile/worker/index.ts). www.wengualabs.com is sent on to wengualabs.com.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.wengualabs.com') {
      url.hostname = 'wengualabs.com';
      return Response.redirect(url.toString(), 301);
    }
    // 问卦•黄历（独立仓库 turnupmason/Wengua_Huangli，Worker wengua-huangli）：网页版在 /huangli/app/，接口在 /huangli/api/*。
    // 去掉前缀后转给黄历 Worker；/huangli 介绍页本身是 public/huangli/ 里的静态文件，到不了这里。
    if (url.pathname === '/huangli/app') return Response.redirect(`${url.origin}/huangli/app/`, 301);
    if (url.pathname.startsWith('/huangli/app/') || url.pathname.startsWith('/huangli/api/')) {
      url.pathname = url.pathname.replace(/^\/huangli(\/app)?/, '');
      return env.HUANGLI.fetch(new Request(url, request));
    }
    // 不认识的网页地址（2026-12-09）：回 public/404.html，状态 404，不再落到网页版登录页。
    // 网页版的页面只有 / 、/about、/meihua、/app；带扩展名的文件与 /api/* 照旧交给网页版。
    if (isUnknownPage(request, url.pathname)) {
      const page = await env.ASSETS.fetch(new Request(`${url.origin}/404.html`));
      return new Response(page.body, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    return env.APP.fetch(request);
  },
};

const APP_PAGES = /^\/(index\.html|about\/?|meihua\/?|app(\/.*)?)?$/;

export function isUnknownPage(request, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (APP_PAGES.test(path) || path.startsWith('/api/') || path.startsWith('/_data/')) return false;
  if (/\.[A-Za-z0-9]+$/.test(path)) return false;
  return true;
}
