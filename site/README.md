# wengualabs.com

Since 2026-12-02 wengualabs.com is the web app itself (the user's direction): the homepage, 关于我们,
the online-case comparison and casting all live on this one address. Only `/company` (the company introduction, in Chinese and English), `/privacy`, `/support` and `/terms`
are plain pages kept here.

- `worker.js` (the Cloudflare Worker `wengualabs`): `www.wengualabs.com` is sent on to `wengualabs.com`;
  every other request goes to the web app's Worker `wengua-app` (`apps/mobile`, `worker/index.ts`)
  through the `APP` service binding.
- **问卦•黄历** (2026-12-07, the founder: wengualabs.com is the company's homepage, with both products):
  `/huangli` is the static page `public/huangli/` (copied from `turnupmason/Wengua_Huangli` `site/huangli/`);
  `/huangli/app/` (the 黄历 web app) and `/huangli/api/*` go, with the prefix taken off, to the Worker
  `wengua-huangli` through the `HUANGLI` service binding. That Worker is deployed from the Wengua_Huangli
  repository (`apps/huangli`) and must exist before this site can deploy. Steps: Wengua_Huangli `docs/site/INTEGRATION.md`.
- `/` is the company homepage (both products); the 梅花易数 introduction moved to `/meihua` (`apps/mobile/src/ui/WebWelcome.tsx`).
- `public/`: `company.html`, `privacy.html`, `support.html`, `terms.html` (each carries its own styles, in the homepage's look) and `icon.png`. These are served first, as they are.
- `app.wengualabs.com` stays attached to `wengua-app` only for builds made before 2026-12-02: they read
  their 断语 from `app.wengualabs.com/api/reading`. New builds read `wengualabs.com/api/reading`; any page on
  the old address is sent on to `wengualabs.com`. Once no such build is in use, the address can be removed.
- **Publishing**: Cloudflare builds from this repository. Every push to `main` deploys the site with
  `npx wrangler@4.156.2 deploy`, run from this folder. Builds and their logs are under the Worker's **Deployments** tab.
- **Site polish (2026-12-09, branch `claude/site-redesign`)**: `robots.txt`, `sitemap.xml`, `favicon.ico`,
  `apple-touch-icon.png` and the share card `og.png` (1200×630; `/`, `/about` and `/meihua` use it through
  `apps/mobile/index.html`) live in `public/`. The four plain pages (`company`, `support`, `privacy`, `terms`) share one
  header and footer, copied into each page: the same as the homepage's (`.sn`, `.sf` in `apps/mobile/src/site.css`).
  Change one, change all five with `404.html` (and copy `privacy.html` to the app, below). They follow the homepage's
  day/night choice (`localStorage` `wengua.web.theme`), else the system. The header is opaque on purpose: iPhone Safari
  takes the status-bar colour from it (a see-through header left a cream strip above it).
- **404**: `worker.js` answers an address that is no page with `public/404.html` and status 404 (through the `ASSETS`
  binding in `wrangler.jsonc`). The web app's own pages are `/`, `/about`, `/meihua` and `/app`; files with an extension
  and `/api/*` still go to the web app. Add a new web-app page to `APP_PAGES` in `worker.js`, or it will 404.
  Check: `node site/worker-check.mjs`.
- **Trailing slash** (2026-12-14): the web app's `index.html` uses relative paths (`./assets/…`, shared with the iOS
  bundle), so `/meihua/` or `/app/x` used to fetch `/meihua/assets/…` and get HTML back — a blank page. `worker.js`
  now sends `/meihua/` and `/about/` to the slash-less address (301) and serves `assets/…` and `icon.svg` asked for
  under `/about/`, `/meihua/` or `/app/…` from the root.
- **/huangli** is a copy of `turnupmason/Wengua_Huangli` `site/huangli/`. On 2026-12-09 it was recoloured here to the
  黄历 app's redesign (ink buttons; green only for 宜/吉, red only for 忌/凶), its screenshots retaken from that redesign,
  and given its own share card `huangli/img/og.png`. The same files are on Wengua_Huangli branch
  `claude/site-huangli-sync` (commit `112fccc`, local only): merge both together, or the next copy from there undoes this.
- **Terms of Use** (2026-12-09, draft for the founder): `public/terms.html`, one page for every product (梅花易数 and 黄历); it has no copy in the app. The app's membership sheet still links Apple's standard EULA unless `VITE_TERMS_URL` is set.
- **Privacy policy**: `public/privacy.html` is a copy of `apps/mobile/public/legal/privacy.html`. Edit the
  app's copy, then copy it here; `apps/mobile/tests/paywall.test.tsx` checks that the two match.
- **DNS**: lives in Cloudflare. Keep the MX, SPF and `google._domainkey` records, or mail to support@wengualabs.com stops.
- **Sign-in**: in Supabase (Authentication → URL Configuration) the Site URL is `https://wengualabs.com`,
  and `https://wengualabs.com/**` is among the redirect URLs.

Setup history and the App Store side: [docs/IOS_APP_STORE_RELEASE.md](../docs/IOS_APP_STORE_RELEASE.md), step 七.
