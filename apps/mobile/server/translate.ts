/**
 * 断语的英文机器翻译（2026-12-04 用户：断语可以弄个翻译，这样英文用户就看得懂了，直接那种在线翻译，
 * google 翻译这种）.
 *
 * Google Cloud Translation (v2, Basic), asked from the server only: the key is the Worker secret
 * GOOGLE_TRANSLATE_KEY and never reaches a page or the app. Only the text of a 断语 the caller may
 * already read is sent (server/reading.ts decides that first), so this is no open translation proxy.
 *
 * The written 断语 are fixed, so a piece of text is translated once: answers are kept by the hash of
 * the Chinese, in this isolate's memory and in the Worker's edge cache (caches.default) for 30 days.
 * Without a key, or when Google fails or is slow, nothing is translated and the app shows the Chinese.
 */

/** Chinese pieces in, English pieces out (same order and length). Throws when it cannot. */
export type Translate = (texts: readonly string[]) => Promise<string[]>;

const ENDPOINT = 'https://translation.googleapis.com/language/translate/v2';
/** Google's advice: at most 128 pieces and about 5,000 characters a request. */
const MAX_PIECES = 100;
const MAX_CHARS = 4500;
const TIMEOUT_MS = 6000;
const MEMORY_MAX = 4000;
const EDGE_TTL = 60 * 60 * 24 * 30;
/** Bump when the way text is prepared changes, so old answers are not reused. */
const VERSION = 'v1';

const memory = new Map<string, string>();

async function hashOf(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${VERSION}\u0000${text}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The Worker's edge cache; absent in Node (the dev server) and in tests. */
type EdgeCache = { match(req: Request): Promise<Response | undefined>; put(req: Request, res: Response): Promise<void> };
const edge = (): EdgeCache | null => (globalThis as { caches?: { default?: EdgeCache } }).caches?.default ?? null;
const edgeKey = (hash: string) => new Request(`https://translate-cache.wengualabs.com/${hash}`);

function remember(hash: string, en: string) {
  if (memory.size >= MEMORY_MAX) memory.delete(memory.keys().next().value as string);
  memory.set(hash, en);
}

/** HTML entities Google may leave even in plain-text mode. */
const unescape = (s: string) =>
  s.replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** English as a reader expects it: straight spacing, no space before punctuation. */
const tidy = (s: string) =>
  unescape(s)
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

export function googleTranslate(key: string, fetcher: typeof fetch = fetch): Translate {
  async function ask(pieces: string[]): Promise<string[]> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      // The key goes in a header, not the address, so it never sits in a log line.
      const res = await fetcher(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Goog-Api-Key': key },
        body: JSON.stringify({ q: pieces, source: 'zh-CN', target: 'en', format: 'text', model: 'nmt' }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`translate ${res.status}`);
      const body = (await res.json()) as { data?: { translations?: { translatedText?: string }[] } };
      const out = body.data?.translations?.map((x) => (typeof x.translatedText === 'string' ? tidy(x.translatedText) : ''));
      if (!out || out.length !== pieces.length || out.some((x) => !x)) throw new Error('translate-shape');
      return out;
    } finally {
      clearTimeout(timer);
    }
  }

  return async (texts) => {
    const hashes = await Promise.all(texts.map(hashOf));
    const found = new Map<string, string>();
    const cache = edge();
    await Promise.all(
      hashes.map(async (h) => {
        const kept = memory.get(h);
        if (kept) return void found.set(h, kept);
        const hit = cache ? await cache.match(edgeKey(h)).catch(() => undefined) : undefined;
        if (hit) {
          const en = await hit.text();
          if (en) {
            remember(h, en);
            found.set(h, en);
          }
        }
      }),
    );
    // What is left, each piece once, in requests of a size Google takes.
    const todo: { hash: string; text: string }[] = [];
    texts.forEach((text, i) => {
      if (!text.trim()) found.set(hashes[i], '');
      else if (!found.has(hashes[i]) && !todo.some((x) => x.hash === hashes[i])) todo.push({ hash: hashes[i], text });
    });
    const batches: (typeof todo)[] = [];
    let batch: typeof todo = [];
    let size = 0;
    for (const item of todo) {
      if (batch.length && (batch.length >= MAX_PIECES || size + item.text.length > MAX_CHARS)) {
        batches.push(batch);
        batch = [];
        size = 0;
      }
      batch.push(item);
      size += item.text.length;
    }
    if (batch.length) batches.push(batch);
    const done = await Promise.all(batches.map((b) => ask(b.map((x) => x.text))));
    const puts: Promise<unknown>[] = [];
    batches.forEach((b, bi) =>
      b.forEach((item, i) => {
        const en = done[bi][i];
        found.set(item.hash, en);
        remember(item.hash, en);
        if (cache)
          puts.push(
            cache
              .put(edgeKey(item.hash), new Response(en, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': `public, max-age=${EDGE_TTL}` } }))
              .catch(() => undefined),
          );
      }),
    );
    await Promise.all(puts);
    return hashes.map((h) => found.get(h) ?? '');
  };
}

const WORDS = 'the reading turns on what you bring to it and how steadily you carry it through to the end of this round with care'.split(' ');

/**
 * Development only (WENGUA_DEV_TRANSLATE=mock): English-length stand-in text, to check the layout
 * without a key. Never used by the Worker.
 */
export const mockTranslate: Translate = async (texts) =>
  texts.map((zh) => {
    if (!zh.trim()) return '';
    const want = Math.round([...zh].length * 2.9);
    const out: string[] = [];
    for (let i = 0, n = 0; n < want; i++) {
      const w = WORDS[(i * 7 + zh.length) % WORDS.length];
      out.push(w);
      n += w.length + 1;
    }
    const s = out.join(' ');
    return `${s[0].toUpperCase()}${s.slice(1)}.`;
  });

/** For tests: forget what this isolate has kept. */
export const forgetTranslations = () => memory.clear();
