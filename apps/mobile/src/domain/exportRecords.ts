/**
 * 导出问事录（2026-12-03 用户：不用 JSON，普通人看不懂；要能放进备忘录，或存成 PDF）。
 * 每一卦写成能读的一段：所问、时间、三卦、简断、详断、应期、笔记。两种样子：
 * - 文字（recordsText）：iPhone 上交给系统分享（备忘录、微信、邮件、打印），网页上下载成 .txt；
 * - 可打印的网页（recordsHtml）：网页上打开打印，选「存储为 PDF」。
 * 只写看得懂的内容，不写内部编号。
 */
import type { CastRecord } from './cast';
import type { JournalEntry } from './journal';
import type { ProductJudgment } from './judgment';
import { windowBody, windowDates } from './judgment';

export interface ExportItem {
  record: CastRecord;
  /** The question as shown in 问事录. */
  question: string;
  notes: JournalEntry['notes'];
}

type Lang = 'zh' | 'en';

const L = {
  zh: {
    title: '问卦 · 问事录',
    made: (d: string, n: number) => `导出于 ${d} · 共 ${n} 卦`,
    asked: '所问',
    when: '起卦时间',
    hexes: '卦象',
    moving: (n: number) => `第${'一二三四五六'[n - 1] ?? n}爻动`,
    brief: '简断',
    detail: '详断',
    timing: '应期参考',
    notes: '笔记',
    none: '这一卦没有写成的断语。',
    partial: '（详断需开通会员或解卦后可读）',
    foot: '问卦 · Wengua Labs · wengualabs.com — 依传统梅花易数所作的解读，供参考。',
  },
  en: {
    title: 'Wengua · Casts',
    made: (d: string, n: number) => `Exported ${d} · ${n} casts`,
    asked: 'Question',
    when: 'Cast at',
    hexes: 'Hexagrams',
    moving: (n: number) => `line ${n} moving`,
    brief: 'In brief',
    detail: 'In full',
    timing: 'Timing',
    notes: 'Notes',
    none: 'No written reading for this cast.',
    partial: '(the full reading opens with membership or a reading credit)',
    foot: 'Wengua Labs · wengualabs.com — a traditional Plum Blossom reading, for reference.',
  },
};

const pad = (n: number) => String(n).padStart(2, '0');

/** 2026年12月3日 15:20 (the cast's own wall clock). */
export function wallText(wall: string | null | undefined, lang: Lang): string {
  if (!wall) return '';
  const [date, time = ''] = wall.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const hm = time.slice(0, 5);
  return lang === 'en' ? `${y}-${pad(m)}-${pad(d)} ${hm}`.trim() : `${y}年${m}月${d}日 ${hm}`.trim();
}

const today = (now: Date, lang: Lang) => wallText(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, lang);

interface Part {
  head: string;
  lines: string[];
}

/** One cast as labelled parts. */
function partsOf(item: ExportItem, lang: Lang): { title: string; parts: Part[] } {
  const s = L[lang];
  const r = item.record;
  const st = r.stages;
  const parts: Part[] = [
    { head: s.when, lines: [wallText(r.localWallClock, lang)] },
    { head: s.hexes, lines: [`${st.primary.name} → ${st.mutual.name} → ${st.changed.name}（${s.moving(r.movingLine)}）`] },
  ];
  const j = r.judgment?.state === 'ready' ? (r.judgment as ProductJudgment) : null;
  if (!j) parts.push({ head: s.brief, lines: [s.none] });
  else {
    parts.push({ head: s.brief, lines: [j.title, j.short].filter(Boolean) });
    if (j.paragraphs?.length) parts.push({ head: s.detail, lines: j.paragraphs });
    else if (j.partial) parts.push({ head: s.detail, lines: [s.partial] });
    if (j.timing?.windows?.length) {
      parts.push({
        head: s.timing,
        lines: [
          ...j.timing.windows.map((w) => {
            const dates = windowDates(w.dates, j.castingDate, lang);
            return `${dates ? `${dates}：` : ''}${windowBody(w.text).text}`;
          }),
          ...(j.timing.referenceNote ? [j.timing.referenceNote] : []),
        ],
      });
    }
  }
  if (item.notes.length) parts.push({ head: s.notes, lines: item.notes.map((n) => `${wallText(n.at.slice(0, 16), lang)}　${n.text}`) });
  return { title: item.question, parts };
}

/** All casts as plain text (备忘录、微信、邮件). */
export function recordsText(items: readonly ExportItem[], lang: Lang, now = new Date()): string {
  const s = L[lang];
  const out = [s.title, s.made(today(now, lang), items.length), ''];
  items.forEach((item, i) => {
    const { title, parts } = partsOf(item, lang);
    out.push(`${i + 1}. ${title}`);
    for (const p of parts) {
      out.push(`【${p.head}】`);
      for (const l of p.lines) out.push(l);
    }
    out.push('');
  });
  out.push(s.foot);
  return out.join('\n');
}

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** All casts as a page to print or save as PDF, in the app's look (宣纸, 玄墨绿, the mark). */
export function recordsHtml(items: readonly ExportItem[], lang: Lang, now = new Date()): string {
  const s = L[lang];
  const mark =
    '<svg viewBox="0 0 60 66" width="26" height="29" fill="#202724" aria-hidden="true"><rect width="7" height="66"/><rect width="13" height="7"/><rect x="19" width="41" height="7"/><rect x="53" width="7" height="66"/><rect x="15" y="20" width="12" height="6"/><rect x="33" y="20" width="12" height="6"/><rect x="15" y="33" width="30" height="6"/><rect x="15" y="46" width="30" height="6"/></svg>';
  const body = items
    .map((item, i) => {
      const { title, parts } = partsOf(item, lang);
      // The 简断's headline in bold, as on the 卦笺.
      const rows = parts.map((p) => `<dt>${esc(p.head)}</dt><dd>${p.lines.map((l, k) => `<p>${p.head === s.brief && k === 0 && p.lines.length > 1 ? `<b>${esc(l)}</b>` : esc(l)}</p>`).join('')}</dd>`).join('');
      return `<section><h2><small>${i + 1}</small>${esc(title)}</h2><dl>${rows}</dl></section>`;
    })
    .join('');
  return `<!doctype html><html lang="${lang === 'en' ? 'en' : 'zh-CN'}"><head><meta charset="utf-8"><title>${esc(s.title)} ${esc(today(now, lang))}</title>
<style>
@page { size: A4; margin: 18mm 16mm; }
body { margin: 0; color: #1f2b2e; background: #fff; font: 11pt/1.75 'Noto Serif SC', 'Songti SC', 'STSong', serif; }
header { display: flex; align-items: center; gap: 12px; padding-bottom: 10px; border-bottom: 1.5px solid #202724; }
header h1 { margin: 0; font-size: 18pt; letter-spacing: 0.08em; }
header p { margin: 0 0 0 auto; font: 9pt -apple-system, 'PingFang SC', sans-serif; color: #6b6252; }
section { break-inside: avoid-page; padding: 14px 0 6px; border-bottom: 1px solid #ddd4c2; }
h2 { margin: 0 0 6px; font-size: 13pt; }
h2 small { display: inline-block; min-width: 1.6em; color: #8a6d3b; font-weight: 400; }
dl { display: grid; grid-template-columns: 5.5em 1fr; gap: 2px 10px; margin: 0; }
dt { color: #8a6d3b; font: 9.5pt/2 -apple-system, 'PingFang SC', sans-serif; }
dd { margin: 0; text-align: justify; }
dd p { margin: 0 0 2px; }
footer { margin-top: 16px; font: 8.5pt -apple-system, 'PingFang SC', sans-serif; color: #8f8672; text-align: center; }
</style></head><body><header>${mark}<h1>${esc(s.title)}</h1><p>${esc(s.made(today(now, lang), items.length))}</p></header>${body}<footer>${esc(s.foot)}</footer></body></html>`;
}
