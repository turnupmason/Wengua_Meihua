// wengualabs.com (2026-12-02, the user's direction): the company site is the web app itself —
// homepage, 关于我们, the online-case comparison and casting, all on this address.
// The files in public/ (/company, /privacy, /support and their stylesheet and images) are served as they are,
// before this script runs. Everything else goes to the web app's Worker `wengua-app` through the
// APP service binding (apps/mobile/worker/index.ts). www.wengualabs.com is sent on to wengualabs.com.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.wengualabs.com') {
      url.hostname = 'wengualabs.com';
      return Response.redirect(url.toString(), 301);
    }
    return env.APP.fetch(request);
  },
};
