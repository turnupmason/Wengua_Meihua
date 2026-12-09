// wengualabs.com (2026-12-02, the user's direction): the company site is the web app itself —
// homepage, 关于我们, the online-case comparison and casting, all on this address.
// The files in public/ (/company, /privacy, /support, /terms and their stylesheet and images) are served as they are,
// before this script runs. Everything else goes to the web app's Worker `wengua-app` through the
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
    return env.APP.fetch(request);
  },
};
