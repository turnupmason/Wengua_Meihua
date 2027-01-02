/**
 * The web app (Cloudflare Worker `wengua-app`, apps/mobile/wrangler.jsonc). Since 2026-12-02 its home is
 * wengualabs.com: the site's Worker (site/worker.js) hands every request it has no page for to this one.
 * app.wengualabs.com still answers /api/reading for the iOS app; its pages move to wengualabs.com.
 *
 * - /api/reading: one cast's 断语, after the sign-in and entitlement checks (server/reading.ts).
 * - /api/almanac: 黄历 (server/almanac.ts). The day leaf and the month view are free (GET, no sign-in);
 *   choosing days for an event and the per-day sources are for members (POST, membership checked here).
 * - /_data/*: the 断语 library and the data the lookup reads. Packed beside the page
 *   (scripts/pack-web.mjs) but never served: only this Worker reads it, through the ASSETS binding.
 * - /assets/*: the page's scripts and styles; one that does not exist is a 404, never the page.
 * - /: the homepage, written out at build time (home.html, scripts/prerender-site.mjs; /about and /meihua have
 *   their own files too). index.html stays the app's empty shell, for /app and what is under it.
 * - Everything else is the web app itself (static files, straight from the assets).
 */
import { handleReadingRequest } from '../server/reading';
import { handleAlmanacRequest } from '../server/almanac';

interface Env {
  ASSETS: { fetch(input: Request | string): Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  /** Google Cloud Translation key (a Worker secret: `npx wrangler secret put GOOGLE_TRANSLATE_KEY`). Without it, 断语 stay in Chinese. */
  GOOGLE_TRANSLATE_KEY?: string;
}

/** The web app itself and the iOS app (Capacitor serves it from capacitor://localhost). */
const ORIGINS = new Set(['https://wengualabs.com', 'https://app.wengualabs.com', 'capacitor://localhost', 'http://localhost', 'http://localhost:5173']);

const HOME = 'https://wengualabs.com';

const corsOf = (origin: string | null): Record<string, string> =>
  origin && ORIGINS.has(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'authorization, content-type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : {};

const readers = new Map<string, (path: string) => Promise<unknown>>();
/** Reads a file of the packed library (one reader per origin, so the parsed library is kept). */
function readerFor(env: Env, origin: string) {
  let r = readers.get(origin);
  if (!r) {
    r = async (path: string) => {
      if (!/^(data|sources)\/[A-Za-z0-9/_.-]+\.json$/.test(path) || path.includes('..')) throw new Error('bad path');
      const res = await env.ASSETS.fetch(new Request(`${origin}/_data/${path}`));
      if (!res.ok) throw new Error(`missing ${path}`);
      return res.json();
    };
    readers.set(origin, r);
  }
  return r;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsOf(request.headers.get('Origin'));
    if (url.pathname.startsWith('/_data/')) return new Response('Not found', { status: 404 });
    // While a new version rolls out, a page may ask for a script this location does not have. The one-page
    // fallback would answer with index.html, and the /assets/* header would keep that in the browser for a year.
    if (url.pathname.startsWith('/assets/')) {
      const file = await env.ASSETS.fetch(request);
      return file.ok && /^text\/html\b/i.test(file.headers.get('Content-Type') ?? '')
        ? new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
        : file;
    }
    if (url.pathname === '/api/reading') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const answer = await handleReadingRequest(
        { method: request.method, authorization: request.headers.get('Authorization'), json: () => request.json() },
        { supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY, readJSON: readerFor(env, url.origin), translateKey: env.GOOGLE_TRANSLATE_KEY },
      );
      return new Response(JSON.stringify(answer.body), {
        status: answer.status,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (url.pathname === '/api/almanac' || url.pathname.startsWith('/api/almanac/')) {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const answer = await handleAlmanacRequest(
        { method: request.method, path: url.pathname, params: url.searchParams, authorization: request.headers.get('Authorization'), json: () => request.json() },
        { supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY },
      );
      return new Response(JSON.stringify(answer.body), {
        status: answer.status,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': answer.cache ? 'public, max-age=86400' : 'no-store' },
      });
    }
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    // The web app lives at wengualabs.com now: an old address (a bookmark, a sign-in link) is sent on,
    // path and query kept (the browser keeps any #fragment).
    if (url.hostname === 'app.wengualabs.com') return Response.redirect(`${HOME}${url.pathname}${url.search}`, 301);
    if (url.pathname === '/') return env.ASSETS.fetch(new Request(`${url.origin}/home`, request));
    return env.ASSETS.fetch(request);
  },
};
