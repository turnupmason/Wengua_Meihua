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
import { chronological, windowBody, windowDates } from './judgment';
import { hexBits } from './hexBits';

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
    parts.push({ head: s.brief, lines: [j.title, ...(j.short ?? '').split('\n')].filter(Boolean) });
    if (j.paragraphs?.length) parts.push({ head: s.detail, lines: j.paragraphs });
    else if (j.partial) parts.push({ head: s.detail, lines: [s.partial] });
    if (j.timing?.windows?.length) {
      parts.push({
        head: s.timing,
        lines: [
          ...chronological(j.timing.windows).map((w) => {
            const dates = windowDates(w.dates, j.castingDate, lang);
            return `${dates ? `${dates}：` : ''}${windowBody(w.text).text}`;
          }),
          ...(j.timing.referenceNote ? [j.timing.referenceNote] : []),
        ],
      });
    }
  }
  if (item.notes.length) parts.push({ head: s.notes, lines: item.notes.map((n) => `${noteWhen(n.at, lang)}　${n.text}`) });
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

/** A note's own moment in local time (notes are kept as UTC ISO). */
function noteWhen(at: string, lang: Lang): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return wallText(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`, lang);
}

const MARK = (fill: string, w: number) =>
  `<svg viewBox="0 0 60 66" width="${w}" height="${Math.round((w * 66) / 60)}" fill="${fill}" aria-hidden="true"><rect width="7" height="66"/><rect width="13" height="7"/><rect x="19" width="41" height="7"/><rect x="53" width="7" height="66"/><rect x="15" y="20" width="12" height="6"/><rect x="33" y="20" width="12" height="6"/><rect x="15" y="33" width="30" height="6"/><rect x="15" y="46" width="30" height="6"/></svg>`;

/** A hexagram drawn as on the 卦笺: six lines, top first, the moving line in 朱. */
function guaSvg(id: number, moving: number | null): string {
  const bits = hexBits(id);
  const W = 46;
  const H = 5;
  const G = 3.4;
  const rows = [5, 4, 3, 2, 1, 0]
    .map((i, k) => {
      const y = (k * (H + G)).toFixed(1);
      const c = moving === i + 1 ? '#b4473a' : '#2b3431';
      return bits[i]
        ? `<rect x="0" y="${y}" width="${W}" height="${H}" rx="0.8" fill="${c}"/>`
        : `<rect x="0" y="${y}" width="19.5" height="${H}" rx="0.8" fill="${c}"/><rect x="26.5" y="${y}" width="19.5" height="${H}" rx="0.8" fill="${c}"/>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${W} ${6 * H + 5 * G}" width="${W}" height="${6 * H + 5 * G}" aria-hidden="true">${rows}</svg>`;
}

const HTML_L = {
  zh: {
    doc: '问事录',
    made: (d: string, n: number) => `导出于 ${d}　共 ${n} 卦`,
    index: '目录',
    stage: ['本卦 · 目前', '互卦 · 经过', '变卦 · 结果'],
    no: (n: number) => `第 ${n} 卦`,
    end: '以上解读依传统梅花易数，按所问之事、所得之卦与起卦月令写定，供参考。',
    seal: (v: string) => v,
  },
  en: {
    doc: 'Casts',
    made: (d: string, n: number) => `Exported ${d} · ${n} casts`,
    index: 'Contents',
    stage: ['Primary · now', 'Mutual · along the way', 'Changed · outcome'],
    no: (n: number) => `Cast ${n}`,
    end: 'Readings follow traditional Plum Blossom numerology, written for the question, the hexagrams and the month of the cast. For reference.',
    seal: (v: string) => (v === '吉' ? 'favourable' : v === '凶' ? 'unfavourable' : v),
  },
};

/** 「开局：先难。」 → the lead word set apart, as the reading screen does. */
function para(text: string): string {
  const m = /^(开局|过程|结局|总断|应期)[：:](.+)$/su.exec(text);
  // 逐月稿是一段段的正文：段首空两格（2026-12-04 用户：另起一行要空格）。
  return m ? `<p><b>${esc(m[1])}</b>${esc(m[2])}</p>` : `<p class="plain">${esc(text)}</p>`;
}

export interface HtmlOptions {
  /** Where the 宋体 faces come from (URLs or data: URLs); the system serif when absent. */
  fonts?: { body?: string; heading?: string };
  /** false when the page is laid out by iOS, which sets the A4 margins itself. */
  pageMargins?: boolean;
}

/**
 * All casts as a printable document (2026-12-03 用户：导出的 PDF 太丑了，重新弄): the brand at the head,
 * a contents list, then each cast as a page section with its three hexagrams drawn, the 简断 set off,
 * the 详断 with its lead words, 应期 as dated rows with their 吉凶, and the notes. A4, ink on paper.
 */
export function recordsHtml(items: readonly ExportItem[], lang: Lang, now = new Date(), opts: HtmlOptions = {}): string {
  const s = L[lang];
  const h = HTML_L[lang];
  const face = (name: string, src: string | undefined, weight: number) =>
    src ? `@font-face { font-family: '${name}'; src: url('${src}') format('woff2'); font-weight: ${weight}; }` : '';
  const fonts = face('WenguaSerif', opts.fonts?.body, 400) + face('WenguaSerifHeading', opts.fonts?.heading, 600);

  const casts = items.map((item, i) => {
    const r = item.record;
    const st = r.stages;
    const j = r.judgment?.state === 'ready' ? (r.judgment as ProductJudgment) : null;
    const gua = [st.primary, st.mutual, st.changed]
      .map((g, k) => `<figure>${guaSvg(g.id, k === 0 ? r.movingLine : null)}<figcaption><b>${esc(g.name)}</b><span>${esc(h.stage[k])}</span></figcaption></figure>`)
      .join('<i class="arrow">→</i>');
    const blocks: string[] = [];
    if (!j) blocks.push(`<div class="jian is-none"><p>${esc(s.none)}</p></div>`);
    else {
      blocks.push(
        `<div class="jian"><div class="k">${esc(s.brief)}</div>${j.title ? `<p class="head">${esc(j.title)}</p>` : ''}${(j.short ?? '').split('\n').filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('')}</div>`,
      );
      if (j.paragraphs?.length) blocks.push(`<div class="blk xiang"><div class="k">${esc(s.detail)}</div>${j.paragraphs.map(para).join('')}</div>`);
      else if (j.partial) blocks.push(`<div class="blk xiang"><div class="k">${esc(s.detail)}</div><p class="quiet">${esc(s.partial)}</p></div>`);
      if (j.timing?.windows?.length) {
        const rows = chronological(j.timing.windows)
          .map((w) => {
            const dates = windowDates(w.dates, j.castingDate, lang);
            const tone = w.valence === '吉' ? 'good' : w.valence === '凶' ? 'bad' : 'other';
            return `<li><span class="date">${esc(dates || '—')}</span><span class="txt">${esc(windowBody(w.text).text)}</span>${w.valence ? `<span class="seal ${tone}">${esc(h.seal(w.valence))}</span>` : '<span></span>'}</li>`;
          })
          .join('');
        blocks.push(
          `<div class="blk ying"><div class="k">${esc(s.timing)}</div><ul>${rows}</ul>${j.timing.referenceNote ? `<p class="quiet">${esc(j.timing.referenceNote)}</p>` : ''}</div>`,
        );
      }
    }
    if (item.notes.length)
      blocks.push(
        `<div class="blk notes"><div class="k">${esc(s.notes)}</div><ul>${item.notes.map((n) => `<li><time>${esc(noteWhen(n.at, lang))}</time><span>${esc(n.text)}</span></li>`).join('')}</ul></div>`,
      );
    const when = wallText(r.localWallClock, lang);
    return `<section class="cast"><div class="cast-top"><div class="meta"><span class="no">${String(i + 1).padStart(2, '0')}</span><span>${esc(when)}</span><span class="sep">·</span><span>${esc(s.moving(r.movingLine))}</span></div><h2>${esc(item.question)}</h2><div class="gua">${gua}</div></div>${blocks.join('')}</section>`;
  });

  const index =
    items.length > 1
      ? `<nav class="index"><div class="k">${esc(h.index)}</div><ol>${items
          .map((item, i) => {
            const j = item.record.judgment?.state === 'ready' ? (item.record.judgment as ProductJudgment) : null;
            return `<li><span class="no">${String(i + 1).padStart(2, '0')}</span><span class="q">${esc(item.question)}</span><span class="v">${esc(j?.title ?? '')}</span><span class="d">${esc(wallText(item.record.localWallClock?.slice(0, 10), lang))}</span></li>`;
          })
          .join('')}</ol></nav>`
      : '';

  return `<!doctype html><html lang="${lang === 'en' ? 'en' : 'zh-CN'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(s.title)} ${esc(today(now, lang))}</title>
<style>
${fonts}
${opts.pageMargins === false ? '' : '@page { size: A4; margin: 16mm 15mm 16mm; }'}
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; -webkit-text-size-adjust: 100%; }
body { margin: 0; color: #1f2826; background: #fff; font: 10.5pt/1.85 'WenguaSerif', 'Noto Serif SC', 'Songti SC', 'STSong', 'Source Han Serif SC', serif; text-align: justify; }
.sans { font-family: -apple-system, 'PingFang SC', 'Helvetica Neue', 'Noto Sans SC', sans-serif; }
.k { font: 600 7.5pt/1 -apple-system, 'PingFang SC', 'Helvetica Neue', 'Noto Sans SC', sans-serif; letter-spacing: 0.22em; color: #9a7a3e; text-transform: uppercase; margin-bottom: 7pt; }
p { margin: 0; }

.top { display: flex; align-items: flex-end; justify-content: space-between; padding: 0 0 14pt; border-bottom: 1.2pt solid #202724; }
.brand { display: flex; align-items: center; gap: 10pt; }
.brand b { display: block; font: 600 19pt/1.1 'WenguaSerifHeading', 'WenguaSerif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: 0.12em; color: #202724; }
.brand small { display: block; margin-top: 3pt; font: 600 6.5pt/1 -apple-system, 'Helvetica Neue', sans-serif; letter-spacing: 0.32em; color: #9a7a3e; }
.doc { text-align: right; }
.doc h1 { margin: 0; font: 600 15pt/1.2 'WenguaSerifHeading', 'WenguaSerif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: 0.18em; color: #202724; }
.doc p { margin-top: 4pt; font: 8pt/1.4 -apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif; color: #7d7462; }
.rule { height: 2.5pt; border-bottom: 0.5pt solid #c9b48a; margin-bottom: 18pt; }

.index { margin: 0 0 22pt; padding: 12pt 14pt 8pt; background: #f7f3ea; border-radius: 6pt; break-inside: avoid; }
.index ol { list-style: none; margin: 0; padding: 0; }
.index li { display: grid; grid-template-columns: 22pt 1fr auto 74pt; gap: 10pt; align-items: baseline; padding: 4pt 0; border-top: 0.5pt solid #e5dcc9; font-size: 9.5pt; line-height: 1.5; }
.index li:first-child { border-top: 0; }
.index .no { font: 600 8pt/1 -apple-system, 'Helvetica Neue', sans-serif; color: #9a7a3e; }
.index .v { color: #5d5647; }
.index .d { font: 8pt/1.5 -apple-system, 'PingFang SC', sans-serif; color: #8f8672; text-align: right; }

.cast { padding: 0 0 18pt; margin: 0 0 18pt; border-bottom: 0.5pt solid #d9ccb2; }
.cast:last-of-type { border-bottom: 0; }
.cast-top { break-inside: avoid; break-after: avoid; }
.meta { display: flex; align-items: center; gap: 6pt; font: 8pt/1 -apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif; color: #7d7462; letter-spacing: 0.04em; }
.meta .no { display: inline-block; padding: 2.5pt 5pt; border: 0.7pt solid #9a7a3e; border-radius: 3pt; color: #8a6a2e; font-weight: 600; letter-spacing: 0.1em; }
.meta .sep { color: #c9b48a; }
h2 { margin: 9pt 0 14pt; font: 600 17pt/1.4 'WenguaSerifHeading', 'WenguaSerif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: 0.04em; color: #1a2321; text-align: left; }

.gua { display: flex; align-items: center; justify-content: space-between; padding: 14pt 26pt 12pt; margin-bottom: 14pt; border: 0.6pt solid #e2d6bd; border-radius: 6pt; background: #fbf8f1; }
.gua figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 7pt; min-width: 80pt; }
.gua figcaption { text-align: center; line-height: 1.3; }
.gua figcaption b { display: block; font: 600 10.5pt/1.4 'WenguaSerifHeading', 'WenguaSerif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: 0.08em; }
.gua figcaption span { display: block; font: 7pt/1.4 -apple-system, 'PingFang SC', sans-serif; color: #8f8672; letter-spacing: 0.08em; }
.gua .arrow { font-style: normal; color: #c9b48a; font-size: 12pt; }

.jian { padding: 11pt 14pt 12pt 15pt; margin-bottom: 16pt; background: #f4eedf; border-left: 2.6pt solid #202724; border-radius: 0 6pt 6pt 0; color: #2b3431; break-inside: avoid; }
.jian .head { font: 600 14pt/1.5 'WenguaSerifHeading', 'WenguaSerif', 'Noto Serif SC', 'Songti SC', serif; color: #1a2321; letter-spacing: 0.04em; margin-bottom: 3pt; text-align: left; }
.jian p { line-height: 1.8; }
.jian.is-none { border-left-color: #c9b48a; color: #5d5647; }

.blk { margin: 0 0 14pt; }
.blk .k { padding-bottom: 6pt; border-bottom: 0.5pt solid #e5dcc9; break-after: avoid; page-break-after: avoid; }
.ying, .notes { break-inside: avoid; page-break-inside: avoid; }
.xiang p:first-of-type { break-before: avoid; }
.xiang p { margin: 0 0 6pt; text-indent: 0; }
.xiang p.plain { margin: 0 0 8pt; text-indent: 2em; }
.xiang p b { display: inline-block; margin-right: 6pt; padding: 0 5pt; border-radius: 2.5pt; background: #f1ead9; color: #6d5427; font: 600 8.5pt/1.7 -apple-system, 'PingFang SC', sans-serif; letter-spacing: 0.06em; vertical-align: 1pt; }
.quiet { color: #8f8672; font-size: 9pt; }

.ying ul, .notes ul { list-style: none; margin: 0; padding: 0; }
.ying li { display: grid; grid-template-columns: 92pt 1fr auto; gap: 10pt; align-items: baseline; padding: 6pt 0; border-bottom: 0.5pt dashed #e5dcc9; break-inside: avoid; }
.ying .date { font: 600 9pt/1.6 -apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif; color: #202724; }
.ying .txt { line-height: 1.7; }
.ying .seal { display: inline-block; min-width: 18pt; padding: 0.5pt 5pt; border: 0.8pt solid currentColor; border-radius: 3pt; text-align: center; font: 600 8pt/1.5 -apple-system, 'PingFang SC', sans-serif; }
.seal.good { color: #2f6b4f; background: #eaf2ec; }
.seal.bad { color: #a3483b; background: #f7e9e5; }
.seal.other { color: #6d6555; }
.ying .quiet { margin-top: 6pt; }

.notes li { display: grid; grid-template-columns: 92pt 1fr; gap: 10pt; padding: 5pt 0; border-bottom: 0.5pt dashed #e5dcc9; break-inside: avoid; }
.notes time { font: 8.5pt/1.8 -apple-system, 'PingFang SC', sans-serif; color: #8f8672; }

.end { margin-top: 26pt; padding-top: 14pt; border-top: 0.5pt solid #d9ccb2; display: flex; gap: 10pt; align-items: center; break-inside: avoid; }
.end p { font: 8pt/1.6 -apple-system, 'PingFang SC', sans-serif; color: #8f8672; text-align: left; }
.end b { color: #202724; font-weight: 600; letter-spacing: 0.06em; }
</style></head><body>
<header class="top"><div class="brand">${MARK('#202724', 30)}<div><b>问卦</b><small>WENGUA LABS</small></div></div><div class="doc"><h1>${esc(h.doc)}</h1><p>${esc(h.made(today(now, lang), items.length))}</p></div></header>
<div class="rule"></div>
${index}
${casts.join('\n')}
<footer class="end">${MARK('#c9b48a', 18)}<p><b>问卦 · Wengua Labs</b>　wengualabs.com<br>${esc(h.end)}</p></footer>
</body></html>`;
}
