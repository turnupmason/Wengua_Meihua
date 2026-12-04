import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';
import { readFile } from 'node:fs/promises';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(here, '../..');

/**
 * /api/reading in development: the same handler the Cloudflare Worker runs (server/reading.ts),
 * reading the 断语 from this checkout and asking the real Supabase project what the signed-in
 * account may read (so the plans apply here too).
 */
function readingApi(mode: string): Plugin {
  const env = loadEnv(mode, here, 'VITE_');
  const readJSON = async (path: string) => {
    // Layout checks only: WENGUA_DEV_OVERLAY=<dir> reads the monthly overlay (scripts/apply-monthly-readings.mjs --out <dir>) first.
    const overlay = process.env.WENGUA_DEV_OVERLAY;
    if (overlay && path.startsWith('data/authored-readings/')) {
      const alt = resolve(overlay, path.slice('data/authored-readings/'.length));
      if (alt.startsWith(resolve(overlay) + sep)) {
        const text = await readFile(alt, 'utf8').catch(() => null);
        if (text) return JSON.parse(text);
      }
    }
    const full = resolve(repoRoot, path);
    if (!/^(data|sources)\/[A-Za-z0-9/_.-]+\.json$/.test(path) || !full.startsWith(repoRoot + sep)) throw new Error('bad path');
    return JSON.parse(await readFile(full, 'utf8'));
  };
  return {
    name: 'wengua-reading-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/reading', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const { handleReadingRequest, answerReading } = (await server.ssrLoadModule('/server/reading.ts')) as typeof import('./server/reading');
        // Layout checks only (never in a build): WENGUA_DEV_READINGS=full answers every lookup in full
        // from this checkout, with no account or membership check.
        if (process.env.WENGUA_DEV_READINGS === 'full') {
          const { googleTranslate, mockTranslate } = (await server.ssrLoadModule('/server/translate.ts')) as typeof import('./server/translate');
          // English: Google with GOOGLE_TRANSLATE_KEY in the shell; WENGUA_DEV_TRANSLATE=mock marks the Chinese instead (layout only).
          const key = process.env.GOOGLE_TRANSLATE_KEY;
          const translate = key ? googleTranslate(key) : process.env.WENGUA_DEV_TRANSLATE === 'mock' ? mockTranslate : undefined;
          const fake = await answerReading(JSON.parse(Buffer.concat(chunks).toString('utf8')), { readJSON, access: async () => ({ access: 'full', reason: 'member' }) as never, ...(translate ? { translate } : {}) });
          res.statusCode = fake.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(fake.body));
          return;
        }
        const answer = await handleReadingRequest(
          { method: req.method ?? 'GET', authorization: (req.headers.authorization as string | undefined) ?? null, json: async () => JSON.parse(Buffer.concat(chunks).toString('utf8')) },
          { supabaseUrl: env.VITE_SUPABASE_URL ?? '', supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY ?? '', readJSON, translateKey: process.env.GOOGLE_TRANSLATE_KEY },
        );
        res.statusCode = answer.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(answer.body));
      });
      // /api/almanac in development: the same handler as the Worker (server/almanac.ts).
      // Layout checks only: WENGUA_DEV_ALMANAC=member treats every caller as a member, =free as not.
      server.middlewares.use('/api/almanac', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const { handleAlmanacRequest } = (await server.ssrLoadModule('/server/almanac.ts')) as typeof import('./server/almanac');
        const url = new URL(req.originalUrl ?? req.url ?? '/', 'http://localhost');
        const dev = process.env.WENGUA_DEV_ALMANAC;
        const answer = await handleAlmanacRequest(
          { method: req.method ?? 'GET', path: url.pathname, params: url.searchParams, authorization: (req.headers.authorization as string | undefined) ?? null, json: async () => JSON.parse(Buffer.concat(chunks).toString('utf8')) },
          { supabaseUrl: env.VITE_SUPABASE_URL ?? '', supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY ?? '', ...(dev ? { member: async () => dev === 'member' } : {}) },
        );
        res.statusCode = answer.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', answer.cache ? 'public, max-age=86400' : 'no-store');
        res.end(JSON.stringify(answer.body));
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  // Relative base so the same build works from Capacitor's local server and any static host.
  base: './',
  plugins: [react(), readingApi(mode)],
  resolve: {
    alias: {
      // The UI imports the repository's knowledge module directly; no algorithm is copied into the app.
      '@knowledge': resolve(repoRoot, 'src/index.js'),
    },
  },
  // Pre-bundle everything the lazily loaded 3D scene needs, so the first visit never hits a stale cache.
  optimizeDeps: {
    include: [
      'three',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/utils/BufferGeometryUtils.js',
      'three/examples/jsm/objects/MarchingCubes.js',
      '@react-three/fiber',
      'lunar-javascript',
    ],
  },
  server: {
    port: 5173,
    fs: { allow: [repoRoot] },
    // Not reachable through a tunnel: the dev server can read the whole repository (the 断语
    // included). A phone check uses the built app (vite preview), which carries none of them.
  },
  preview: { allowedHosts: ['.trycloudflare.com'] },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30000,
    // Tests never reach the online services, whatever a local .env holds.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_REVENUECAT_IOS_KEY: '', VITE_GOOGLE_IOS_CLIENT_ID: '', VITE_GOOGLE_WEB_CLIENT_ID: '' },
  },
}));
