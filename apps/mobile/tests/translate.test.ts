// 断语的英文机器翻译 (server/translate.ts, server/reading.ts inEnglish): only for a 断语 the caller may
// read, kept beside the Chinese, never in place of it; any failure leaves the Chinese alone.
import { beforeEach, describe, expect, it } from 'vitest';
import { answerReading, handleReadingRequest, parseBody, type Access, type CastRequest } from '../server/reading';
import { forgetTranslations, googleTranslate, type Translate } from '../server/translate';
import { englishOf, judgmentFor, shownWords, type ProductJudgment } from '../src/domain/judgment';
import { questionById } from '../src/domain/questionCatalog';
import { withEnglish, type CastRecord } from '../src/domain/cast';
import { readFromDisk } from './helpers';

const INTERVIEW = 'career.interview.interview-pass';
const OPTIONS = {
  questionId: INTERVIEW,
  primaryId: 47,
  movingLine: 6,
  monthBranch: '亥',
  castingDate: '2026-12-04',
  timingContext: { castingMethod: 'pre-heaven' },
};
const BODY = { castId: 'cast-en', localDay: '2026-12-04', options: OPTIONS };

/** Marks each piece, so a test can see which Chinese it came from. */
const marking = () => {
  const asked: string[][] = [];
  const translate: Translate = async (texts) => (asked.push([...texts]), texts.map((x) => (x ? `EN<${x}>` : '')));
  return { asked, translate };
};
const deps = (a: Access, translate?: Translate) => ({
  readJSON: readFromDisk,
  access: async (_c: string, _r: CastRequest, _d: string, _ready: boolean) => a,
  ...(translate ? { translate } : {}),
});

type Content = { title: string; short: string; paragraphs: string[]; timingSection: { windows: { event: string; text: string }[] } | null; en?: Record<string, unknown> };

describe('English beside the Chinese', () => {
  it('is added only when English is asked for', async () => {
    const { translate, asked } = marking();
    const zh = (await answerReading(BODY, deps({ access: 'full', reason: 'member' }, translate))).body.content as Content;
    expect(zh.en).toBeUndefined();
    expect(asked).toHaveLength(0);
    expect(parseBody({ ...BODY, lang: 'en' })?.lang).toBe('en');
    expect(parseBody({ ...BODY, lang: 'fr' })?.lang).toBe('zh');
  });

  it('translates the 断语 itself: 简断, 详断 and each window without its dates; the Chinese stays as written', async () => {
    const { translate } = marking();
    const plain = (await answerReading(BODY, deps({ access: 'full', reason: 'member' }))).body.content as Content;
    const c = (await answerReading({ ...BODY, lang: 'en' }, deps({ access: 'full', reason: 'member' }, translate))).body.content as Content;
    // The Chinese is unchanged.
    expect({ ...c, en: undefined }).toEqual({ ...plain, en: undefined });
    const en = c.en as { title: string; short: string; paragraphs: string[]; timing: { windows: { event: string; text: string }[] } };
    expect(en.title).toBe(`EN<${c.title}>`);
    expect(en.short).toBe(`EN<${c.short}>`);
    expect(en.paragraphs).toEqual(c.paragraphs.map((p) => `EN<${p}>`));
    const w = c.timingSection!.windows[0];
    expect(en.timing.windows[0].event).toBe(`EN<${w.event}>`);
    // 「可留意本月12、13号前后，」 is not sent: the app writes the dates in English itself.
    expect(w.text).toMatch(/^可留意本月/);
    expect(en.timing.windows[0].text).not.toMatch(/本月|号/);
    // The basis (推演依据) stays in Chinese.
    expect(JSON.stringify(c.en)).not.toContain('起卦日');
  });

  it('gives the 简断 only in English too when only the 简断 is given', async () => {
    const { translate, asked } = marking();
    const c = (await answerReading({ ...BODY, lang: 'en' }, deps({ access: 'brief' }, translate))).body.content as Content;
    expect(c.en).toMatchObject({ title: `EN<${c.title}>`, short: `EN<${c.short}>`, paragraphs: [] });
    // Nothing of the 详断 is sent to be translated.
    expect(asked.flat().filter(Boolean)).toEqual([c.title, c.short]);
  });

  it('sends nothing to translate for a reading that is not given', async () => {
    const { translate, asked } = marking();
    await answerReading({ ...BODY, lang: 'en' }, deps({ access: 'none' }, translate));
    await answerReading({ ...BODY, lang: 'en', options: { ...OPTIONS, questionId: 'wealth.outlook.outlook' } }, deps({ access: 'full', reason: 'member' }, translate));
    expect(asked).toHaveLength(0);
  });

  it('leaves the Chinese alone when the translation fails', async () => {
    const failing: Translate = async () => {
      throw new Error('down');
    };
    const a = await answerReading({ ...BODY, lang: 'en' }, deps({ access: 'full', reason: 'member' }, failing));
    expect(a.status).toBe(200);
    expect((a.body.content as Content).en).toBeUndefined();
    expect((a.body.content as Content).paragraphs.length).toBeGreaterThan(2);
  });

  it('reaches the app as the 断语 with its English, windows matched to their own English', async () => {
    const { translate } = marking();
    const product = { getContent: async () => ({ ...((await answerReading({ ...BODY, lang: 'en' }, deps({ access: 'full', reason: 'member' }, translate))).body.content as object), access: 'full' }) } as never;
    const j = await judgmentFor(product, questionById(INTERVIEW)!, { questionId: INTERVIEW, primaryId: 47, movingLine: 6, method: 'classical-time', monthBranch: '亥', dayGanzhi: '壬子', localWallClock: '2026-12-04T10:00' });
    expect(j).toMatchObject({ state: 'ready' });
    const pj = j as ProductJudgment;
    expect(pj.en?.title).toBe(`EN<${pj.title}>`);
    for (const w of pj.timing!.windows) expect(w.en?.event).toBe(`EN<${w.event}>`);
    const shown = shownWords(pj, true);
    expect(shown).toMatchObject({ lang: 'en', translated: true, title: pj.en!.title, paragraphs: pj.en!.paragraphs });
    expect(shown.window(pj.timing!.windows[0])).toBe(pj.timing!.windows[0].en!.text);
    // In Chinese, or with the original asked for: the Chinese.
    expect(shownWords(pj, false)).toMatchObject({ lang: 'zh', translated: false, title: pj.title, paragraphs: pj.paragraphs });
  });

  it('keeps no English of the wrong shape', () => {
    expect(englishOf(null, 2, 0)).toBeNull();
    expect(englishOf({ title: 'a', short: 'b', paragraphs: ['x'] }, 2, 0)).toBeNull();
    expect(englishOf({ title: 'a', short: 'b', paragraphs: ['x', 'y'] }, 2, 0)?.judgment.paragraphs).toEqual(['x', 'y']);
    // Windows that do not line up: no English for any window (the Chinese is shown for them).
    expect(englishOf({ title: 'a', short: 'b', paragraphs: [], timing: { referenceNote: '', windows: [{ event: 'e', text: 't' }] } }, 0, 2)?.windows).toEqual([]);
  });
});

describe('a saved reading given its English later', () => {
  const ready = (extra: Partial<ProductJudgment> = {}): ProductJudgment =>
    ({
      state: 'ready', source: 'product', questionId: INTERVIEW, primaryId: 47, movingLine: 6, manuscriptVersion: 'v', decisionId: 'd', title: '标题', short: '简断', paragraphs: ['一', '二'],
      timing: { referenceNote: '', windows: [{ event: '事', valence: '吉', text: '可留意本月12号前后，事。', dates: ['2026-12-12'] }] },
      calculation: [], sources: [], castingDate: '2026-12-04', dayGanzhi: '壬子', monthBranch: '亥', ...extra,
    }) as ProductJudgment;
  const record = (j: ProductJudgment) => ({ castId: 'c', questionId: INTERVIEW, primaryId: 47, movingLine: 6, judgment: j }) as unknown as CastRecord;
  const en = { title: 'Title', short: 'Short', paragraphs: ['One', 'Two'] };

  it('adds the English and changes nothing else', () => {
    const fresh = ready({ en, timing: { referenceNote: '', windows: [{ event: '事', valence: '吉', text: '可留意本月12号前后，事。', dates: ['2026-12-12'], en: { event: 'Matter', text: 'Matter.' } }] } });
    const out = withEnglish(record(ready()), fresh);
    const j = out.judgment as ProductJudgment;
    expect(j.en).toEqual(en);
    expect(j.timing!.windows[0].en).toEqual({ event: 'Matter', text: 'Matter.' });
    expect({ ...j, en: undefined, timing: null }).toEqual({ ...ready(), en: undefined, timing: null });
  });

  it('does not repeat in 详断 the paragraph the 简断 already says (Chinese and English alike)', () => {
    const j = ready({ short: '前句。一。', paragraphs: ['一。', '二。'], en: { title: 'T', short: 'S', paragraphs: ['One.', 'Two.'] } });
    expect(shownWords(j, false).paragraphs).toEqual(['二。']);
    expect(shownWords(j, true).paragraphs).toEqual(['Two.']);
    expect(shownWords(ready({ short: '别的。', paragraphs: ['一。', '二。'] }), false).paragraphs).toEqual(['一。', '二。']);
  });

  it('never for another 断语, or one that has English already', () => {
    expect(() => withEnglish(record(ready()), ready({ en, decisionId: 'other' }))).toThrow();
    expect(() => withEnglish(record(ready({ en })), ready({ en }))).toThrow();
    expect(() => withEnglish(record(ready()), ready())).toThrow();
  });
});

describe('Google Translation', () => {
  beforeEach(() => forgetTranslations());

  const google = () => {
    const calls: { url: string; headers: Record<string, string>; q: string[] }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { q: string[]; source: string; target: string; format: string };
      expect(body).toMatchObject({ source: 'zh-CN', target: 'en', format: 'text' });
      calls.push({ url, headers: init.headers as Record<string, string>, q: body.q });
      return new Response(JSON.stringify({ data: { translations: body.q.map((x) => ({ translatedText: `[${x}] it&#39;s , ok` })) } }), { status: 200 });
    }) as unknown as typeof fetch;
    return { calls, fetcher };
  };

  it('sends the key in a header, never in the address, and tidies what comes back', async () => {
    const { calls, fetcher } = google();
    const out = await googleTranslate('k-123', fetcher)(['甲', '乙']);
    expect(out).toEqual(['[甲] it’s, ok', '[乙] it’s, ok']);
    expect(calls[0].url).not.toContain('k-123');
    expect(calls[0].headers['X-Goog-Api-Key']).toBe('k-123');
  });

  it('asks once for each piece, keeps answers, and splits long requests', async () => {
    const { calls, fetcher } = google();
    const t = googleTranslate('k', fetcher);
    await t(['甲', '甲', '', '乙']);
    expect(calls.map((c) => c.q)).toEqual([['甲', '乙']]);
    expect(await t(['乙', '甲'])).toEqual(['[乙] it’s, ok', '[甲] it’s, ok']);
    expect(calls).toHaveLength(1);
    const long = Array.from({ length: 6 }, (_, i) => `${i}${'字'.repeat(1000)}`);
    await t(long);
    expect(calls.length).toBeGreaterThan(2);
    expect(calls.slice(1).every((c) => c.q.join('').length <= 4500)).toBe(true);
  });

  it('fails as a whole when Google does (the Chinese is shown)', async () => {
    const down = (async () => new Response('no', { status: 403 })) as unknown as typeof fetch;
    await expect(googleTranslate('k', down)(['丙'])).rejects.toThrow();
  });

  it('is used by the request handler only with a key', async () => {
    const res = await handleReadingRequest({ method: 'POST', authorization: null, json: async () => ({ ...BODY, lang: 'en' }) }, { supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'a', readJSON: readFromDisk, translateKey: 'k', fetcher: (async () => new Response('{}', { status: 404 })) as never });
    expect(res.status).toBe(401);
  });
});
