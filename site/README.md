# wengualabs.com

Since 2026-12-02 wengualabs.com is the web app itself (the user's direction): the homepage, 关于我们,
the online-case comparison and casting all live on this one address. `/company` was folded into `/about` (301 in `worker.js`). Only `/privacy`, `/support` and `/terms`
are plain pages kept here.

- `worker.js` (the Cloudflare Worker `wengualabs`): `www.wengualabs.com` is sent on to `wengualabs.com`;
  every other request goes to the web app's Worker `wengua-app` (`apps/mobile`, `worker/index.ts`)
  through the `APP` service binding.
- **问卦•黄历** (2026-12-07, the founder: wengualabs.com is the company's homepage, with both products):
  `/huangli/` (the introduction page) and `/huangli/img/*` are forwarded to the same Worker as `/intro/…` (since 2026-12-16 the
  page is built from Wengua_Huangli `site/huangli/`; this repository no longer keeps a copy, and `/huangli` redirects to `/huangli/`);
  `/huangli/app/` (the 黄历 web app) and `/huangli/api/*` go, with the prefix taken off, to the Worker
  `wengua-huangli` through the `HUANGLI` service binding. That Worker is deployed from the Wengua_Huangli
  repository (`apps/huangli`) and must exist before this site can deploy. Steps: Wengua_Huangli `docs/site/INTEGRATION.md`.
- `/` is the company homepage (both products); the 梅花易数 introduction moved to `/meihua` (`apps/mobile/src/ui/WebWelcome.tsx`).
- `public/`: `privacy.html`, `support.html`, `terms.html` (each carries its own styles, in the homepage's look) and `icon.png`. These are served first, as they are.
- `app.wengualabs.com` stays attached to `wengua-app` only for builds made before 2026-12-02: they read
  their 断语 from `app.wengualabs.com/api/reading`. New builds read `wengualabs.com/api/reading`; any page on
  the old address is sent on to `wengualabs.com`. Once no such build is in use, the address can be removed.
- **Publishing**: Cloudflare builds from this repository. Every push to `main` deploys the site with
  `npx wrangler@4.156.2 deploy`, run from this folder. Builds and their logs are under the Worker's **Deployments** tab.
- **Site polish (2026-12-09, branch `claude/site-redesign`)**: `robots.txt`, `sitemap.xml`, `favicon.ico`,
  `apple-touch-icon.png` and the share card `og.png` (1200×630, every page; redraw with `node site/og-shot.cjs`) live in `public/`.
  The four plain pages (`support`, `privacy`, `terms`, `404`) carry the same styles, footer and script, copied into
  each page, in the homepage's measures (`apps/mobile/src/site-shell.css`).
  Change one, change all four (`apps/mobile/tests/site-pages.test.ts` checks) (and copy `privacy.html` to the app, below). They follow the homepage's
  day/night choice (`localStorage` `wengua.web.theme`), else the system. The header is opaque on purpose: iPhone Safari
  takes the status-bar colour from it (a see-through header left a cream strip above it).
- **Pre-rendered pages** (2026-12-29): `npm run build:web` ends with `apps/mobile/scripts/prerender-site.mjs`, which writes
  `/`, `/about` and `/meihua` as full HTML (styles inline, one ~95 KB script that takes over), so text shows before any
  script arrives. Titles and descriptions: `apps/mobile/src/site/meta.ts`. `index.html` stays the app's shell, for `/app`.
- **Heading fonts**: `public/fonts/` holds small subsets of the heading face. After changing a heading, run `build:web`, then
  `python site/make-heading-font.py` (needs fonttools and brotli), then `build:web` again. A missing character only costs the full font's download.
- **404**: `worker.js` answers an address that is no page with `public/404.html` and status 404 (through the `ASSETS`
  binding in `wrangler.jsonc`). The web app's own pages are `/`, `/about`, `/meihua` and `/app`; files with an extension
  and `/api/*` still go to the web app. Add a new web-app page to `APP_PAGES` in `worker.js`, or it will 404.
  Check: `node site/worker-check.mjs`.
- **Trailing slash** (2026-12-14): the web app's `index.html` uses relative paths (`./assets/…`, shared with the iOS
  bundle), so `/meihua/` or `/app/x` used to fetch `/meihua/assets/…` and get HTML back — a blank page. `worker.js`
  now sends `/meihua/` and `/about/` to the slash-less address (301) and serves `assets/…` and `icon.svg` asked for
  under `/about/`, `/meihua/` or `/app/…` from the root.
- **/huangli/** (2026-12-16, the founder: the 黄历 introduction does not belong in this repository) is served by the Worker
  `wengua-huangli` from Wengua_Huangli `site/huangli/`; edit it there. The copy that used to live in `public/huangli/` is gone.
- **Terms of Use** (2026-12-09, draft for the founder): `public/terms.html`, one page for every product (梅花易数 and 黄历); it has no copy in the app. The app's membership sheet still links Apple's standard EULA unless `VITE_TERMS_URL` is set.
- **Privacy policy**: `public/privacy.html` is a copy of `apps/mobile/public/legal/privacy.html`. Edit the
  app's copy, then copy it here; `apps/mobile/tests/paywall.test.tsx` checks that the two match.
- **DNS**: lives in Cloudflare. Keep the MX, SPF and `google._domainkey` records, or mail to support@wengualabs.com stops.
- **Sign-in**: in Supabase (Authentication → URL Configuration) the Site URL is `https://wengualabs.com`,
  and `https://wengualabs.com/**` is among the redirect URLs.

Setup history and the App Store side: [docs/IOS_APP_STORE_RELEASE.md](../docs/IOS_APP_STORE_RELEASE.md), step 七.
