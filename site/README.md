# wengualabs.com

Since 2026-12-02 wengualabs.com is the web app itself (the user's direction): the homepage, 关于我们,
the online-case comparison and casting all live on this one address. Only `/company` (the company introduction, in Chinese and English), `/privacy` and `/support`
are plain pages kept here.

- `worker.js` (the Cloudflare Worker `wengualabs`): `www.wengualabs.com` is sent on to `wengualabs.com`;
  every other request goes to the web app's Worker `wengua-app` (`apps/mobile`, `worker/index.ts`)
  through the `APP` service binding.
- `public/`: `company.html`, `privacy.html`, `support.html`, their stylesheet and images. These are served first, as they are.
- `app.wengualabs.com` stays attached to `wengua-app`: the iOS app reads its 断语 from
  `app.wengualabs.com/api/reading`, and any page there is sent on to `wengualabs.com`.
- **Publishing**: Cloudflare builds from this repository. Every push to `main` deploys the site with
  `npx wrangler@4.156.2 deploy`, run from this folder. Builds and their logs are under the Worker's **Deployments** tab.
- **Privacy policy**: `public/privacy.html` is a copy of `apps/mobile/public/legal/privacy.html`. Edit the
  app's copy, then copy it here; `apps/mobile/tests/paywall.test.tsx` checks that the two match.
- **DNS**: lives in Cloudflare. Keep the MX, SPF and `google._domainkey` records, or mail to support@wengualabs.com stops.
- **Sign-in**: in Supabase (Authentication → URL Configuration) the Site URL is `https://wengualabs.com`,
  and `https://wengualabs.com/**` is among the redirect URLs.

Setup history and the App Store side: [docs/IOS_APP_STORE_RELEASE.md](../docs/IOS_APP_STORE_RELEASE.md), step 七.
