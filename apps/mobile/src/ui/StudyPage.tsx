/**
 * 研习与校订 (2026-11-14, second pass after the review): why a reading here deserves a careful read —
 * shown, not claimed; about seven parts our own study and three parts plain 易学 for the curious.
 *
 *  第一章 · 古籍为本   the method (《梅花易数》 体用) and the sections drawn on; the classic, its plain
 *                      rendering and our own 断语 marked apart on every 卦笺.
 *  第二章 · 推演有据   a cast worked through — the visitor's own (from its 卦笺), or else the fixed case:
 *                      丙午年十月初五午时, 水风井 九五 in 亥月, the same chart chapter three then varies.
 *  第三章 · 断语精校   one 本卦, three charts — and what changed between them (the moving line turns 体
 *                      and 用 about; another month changes 旺衰). Opened from a 卦笺 it is the visitor's own
 *                      本卦 (2026-12-04 用户：第三章应该是根据刚起来的卦说的): their chart and 断语 first, then
 *                      the same 本卦 with the moving line in the other half, and in a month that turns the
 *                      体's 旺衰 the other way — those two told by 体用 and 旺衰 only, said plainly not to be
 *                      a 断语 (one is never fetched: a lookup would be a cast). Otherwise the fixed case.
 *  易学小识            the terms of a 卦笺, each with how it is worked out, and, from a 卦笺, where it is
 *                      in the visitor's own cast.
 * Ends plainly: a careful method is not a guarantee of what will happen.
 */
import { useEffect, useMemo, useState } from 'react';
import type { Knowledge, Reading } from '../knowledge/knowledge';
import type { Strings } from '../domain/i18n';
import { createCalendarProvider, type CalendarResult } from '../domain/calendar';
import { questionById } from '../domain/questionCatalog';
import { judgmentFor, type ProductJudgment } from '../domain/judgment';
import { GuaFigure, bodyUseMarks, qiOf, tiyongLine } from './GuaFigure';

/**
 * The worked case of 第二章 when the page is not opened from a 卦笺: 2026-11-13 12:00 in 北京时间 is
 * 丙午年十月初五午时; by 年月日时起例 午7 + 十月10 + 初五5 = 22 → 坎 (上), + 午时7 = 29 → 巽 (下), 29 ÷ 6 余 5
 * → 第五爻: 水风井 九五, in 亥月 — the first of the three charts in 第三章.
 */
const CASE_MOMENT = { instant: '2026-11-13T04:00:00Z', timeZone: 'Asia/Shanghai' } as const;

/** The one case compared: 求职录用, 水风井 (48). */
const CASE = { entry: 'career.interview', primaryId: 48 } as const;
const CASES = [
  { line: 5, month: '亥' },
  { line: 2, month: '亥' },
  { line: 5, month: '巳' },
] as const;
/**
 * The three 断语 as written (求职录用, interview-pass), kept here so 第三章 reads the same in the iPhone app,
 * where 断语 come from the server one cast at a time and none are bundled (2026-12-03: the user saw
 * only 「…」). The bundled product, when there is one, is read first.
 */
const CASE_TEXT = [
  { title: '一路清水', short: '准备过的方向，几乎问到了一大半，背景对方给得宽裕，中段一处细节想一下就对上。能过，踏踏实实，结束前你还留出工夫，反问了两个岗位上的问题。' },
  { title: '一路走一路滴', short: '整场没被哪一问难住，丢的都是细处：讲成果没说时间跨度，讲团队没说自己管哪一块，讲数字没说跟什么比。每个例子漏一点，攒在一起，就没够上对方要的样子，这次没成。' },
  { title: '讲做法最费时间', short: '几道要你把做法讲给外行听的问题，说起来特别费时，一不留神就讲长，整场就数这一段最累人，但这一轮过得去。照对方问的几点逐条说，说完就停，给最后几问留够时间。' },
] as const;
const BOOKS = ['年月日时起例', '卦以八除', '爻以六除', '体用总诀', '体用互变之诀', '体用衰旺之诀'];

export interface StudyExample {
  /** The visitor's own cast: its reading, and its calendar when it was cast by the hour. */
  reading: Reading;
  calendar: CalendarResult | null;
  monthBranch: string | null;
  /** Its 断语 as given (title and 简断), when it has one. */
  verdict?: { title: string; short: string } | null;
  /** What was asked, in the catalog's words. */
  asked?: string | null;
}

const BRANCHES = '寅卯辰巳午未申酉戌亥子丑';
const QI_RANK: Record<string, number> = { 旺: 4, 相: 3, 休: 2, 囚: 1, 死: 0 };

/**
 * The month that turns the 体's 旺衰 furthest from the cast's own (from 旺 to 死, say); without a
 * month, the first in which the 体 is 旺.
 */
export function contrastMonth(bodyElement: string, month: string | null): string {
  const rank = (b: string) => QI_RANK[qiOf(bodyElement, b)] ?? 2;
  const start = month ? BRANCHES.indexOf(month) + 1 : 0;
  const order = [...(BRANCHES.slice(start) + BRANCHES.slice(0, start))].filter((b) => b !== month);
  if (!month) return order.find((b) => rank(b) === 4) ?? order[0];
  const base = rank(month);
  return order.reduce((best, b) => (Math.abs(rank(b) - base) > Math.abs(rank(best) - base) ? b : best), order[0]);
}

/** The same place in the other half: the moving line in the other trigram turns 体 and 用 about. */
export const otherHalfLine = (line: number) => (line <= 3 ? line + 3 : line - 3);

/** 本卦 · 互 · 变 as 体用 relations, for a chart told without a 断语. */
function relations(r: Reading) {
  const of = (role: string) => r.edges.find((e) => e.targetRole === role) as { type: string; label: string } | undefined;
  return { use: of('use'), bodyMutual: of('body_mutual'), changed: of('changed_use') };
}

export function StudyPage({ knowledge, t, onClose, example = null }: { knowledge: Knowledge; t: Strings; onClose: () => void; example?: StudyExample | null }) {
  const lib = knowledge.library;
  // 第二章: the visitor's own cast, or the fixed case (CASE_MOMENT).
  const work = useMemo(() => {
    if (example) {
      const c = example.calendar;
      const parts = c ? { yearBranchNumber: c.yearBranchNumber, lunarMonth: c.castingMonthNumber, lunarDay: c.lunar.day, hourBranchNumber: c.hourBranchNumber } : null;
      const byHour = parts ? lib.castByTimeParts(parts) : null;
      // Only when the hour gives this very chart is the counting shown (other methods count otherwise).
      const counted = byHour && byHour.primaryId === example.reading.primaryId && byHour.movingLine === example.reading.movingLine ? byHour : null;
      return { own: true, c, parts: counted ? parts : null, cast: counted, reading: example.reading, month: example.monthBranch };
    }
    // Not this very hour (it changes every 时辰 and looks like the visitor's own last cast): one fixed
    // case, checked, that chapter three goes on to vary (the user, 2026-11-15).
    const c = createCalendarProvider().resolve({ instant: CASE_MOMENT.instant, timeZone: CASE_MOMENT.timeZone });
    const parts = { yearBranchNumber: c.yearBranchNumber, lunarMonth: c.castingMonthNumber, lunarDay: c.lunar.day, hourBranchNumber: c.hourBranchNumber };
    const cast = lib.castByTimeParts(parts);
    return { own: false, c, parts, cast, reading: lib.createReading({ primaryId: cast.primaryId, movingLine: cast.movingLine }), month: c.monthBranch };
  }, [lib, example]);
  const upper = work.parts ? work.parts.yearBranchNumber + work.parts.lunarMonth + work.parts.lunarDay : 0;
  const total = work.parts ? upper + work.parts.hourBranchNumber : 0;

  // 第三章: the same 本卦, three charts, three written 断语.
  const [cases, setCases] = useState<(ProductJudgment | null)[]>([]);
  useEffect(() => {
    let alive = true;
    const q = questionById(CASE.entry);
    if (!q) return;
    void Promise.all(
      CASES.map((k) =>
        judgmentFor(knowledge.product, q, { questionId: CASE.entry, primaryId: CASE.primaryId, movingLine: k.line, method: 'classical-time', monthBranch: k.month, dayGanzhi: '己丑', localWallClock: '2026-11-11T09:00' })
          .then((j) => (j.state === 'ready' ? (j as ProductJudgment) : null))
          .catch(() => null),
      ),
    ).then((r) => alive && setCases(r));
    return () => {
      alive = false;
    };
  }, [knowledge.product]);
  // 第三章 from the visitor's own cast: theirs, the moving line in the other half, another month.
  const mine = useMemo(() => {
    if (!example) return null;
    const r0 = example.reading;
    const month = example.monthBranch;
    const altLine = otherHalfLine(r0.movingLine);
    const altMonth = contrastMonth(r0.body.element, month);
    return {
      hex: lib.getHexagram(r0.primaryId),
      cases: [
        { reading: r0, line: r0.movingLine, month },
        { reading: lib.createReading({ primaryId: r0.primaryId, movingLine: altLine }), line: altLine, month },
        { reading: r0, line: r0.movingLine, month: altMonth },
      ],
    };
  }, [lib, example]);
  const caseHex = lib.getHexagram(CASE.primaryId);
  const caseReadings = useMemo(() => CASES.map((k) => lib.createReading({ primaryId: CASE.primaryId, movingLine: k.line })), [lib]);
  const lineLabel = (n: number) => caseHex.lines[n - 1].label;
  const r = work.reading;
  const s = r.stages;
  const stages = [
    ['primary', t.jianPrimary],
    ['mutual', t.jianMutual],
    ['changed', t.jianChanged],
  ] as const;
  return (
    <div className="jian-page study-page" role="dialog" aria-modal="true" aria-label={t.studyTitle} onKeyDown={(e) => e.key === 'Escape' && (e.preventDefault(), onClose())}>
      <header className="jian-bar study-bar">
        <button type="button" className="jian-back" onClick={onClose} aria-label={t.back}>
          ←
        </button>
        <span className="study-bar-title">{t.studyTitle}</span>
        <span />
      </header>
      <article className="jian study">
        <section className="study-hero">
          <h1>{t.studyHeading}</h1>
          <p className="study-brand">{t.studyBrand}</p>
          <p className="study-lead">{t.studyLead}</p>
        </section>

        {/* 第一章 · 古籍为本 */}
        <section className="study-chapter">
          <p className="study-no">{t.studyCh1}</p>
          <h2>{t.studyCh1Title}</h2>
          <p className="study-text">{t.studyBooksText}</p>
          <div className="study-books">
            <b>《梅花易数》</b>
            <ul>
              {BOOKS.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
          <dl className="study-layers">
            <div>
              <dt>{t.jianClassic}</dt>
              <dd>{t.studyLayerClassic}</dd>
            </div>
            <div>
              <dt>{t.jianVernacular}</dt>
              <dd>{t.studyLayerPlain}</dd>
            </div>
            <div>
              <dt>{t.studyLayerOursTitle}</dt>
              <dd>{t.studyLayerOurs}</dd>
            </div>
          </dl>
        </section>

        {/* 第二章 · 推演有据 */}
        <section className="study-chapter">
          <p className="study-no">{t.studyCh2}</p>
          <h2>{work.own ? t.studyCh2Own : t.studyCh2Title}</h2>
          {work.parts && work.cast ? (
            <ol className="study-steps">
              <li>
                <b>{t.studyStepTime}</b>
                <span>
                  {work.c?.lunar.label} {work.c?.hourBranch}时 → {t.studyNumbers(work.parts.yearBranchNumber, work.parts.lunarMonth, work.parts.lunarDay, work.parts.hourBranchNumber)}
                </span>
              </li>
              <li>
                <b>{t.studyStepTrigrams}</b>
                <span>{t.studyTrigramsLine(upper, work.cast.upperNumber, s.primary.detail.upperTrigram, total, work.cast.lowerNumber, s.primary.detail.lowerTrigram, work.cast.movingLine)}</span>
              </li>
            </ol>
          ) : (
            <p className="study-text">{t.studyOtherMethod}</p>
          )}
          <div className="study-guas">
            {stages.map(([k, label]) => (
              <figure key={k}>
                <GuaFigure bits={s[k].bitsBottomUp} moving={k === 'primary' ? r.movingLine : null} {...(k === 'primary' ? { ...bodyUseMarks(t, r), movingLabel: t.jianMovingLabel } : {})} />
                <figcaption>
                  <b>{s[k].name}</b>
                  <small>{label}</small>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="study-tiyong">{tiyongLine(t, r, work.month)}</p>
          <p className="study-text study-small">{t.studyTiyongPlain}</p>
        </section>

        {/* 第三章 · 断语精校 */}
        {mine ? (
          <section className="study-chapter">
            <p className="study-no">{t.studyCh3}</p>
            <h2>{t.studyCh3OwnTitle}</h2>
            <p className="study-text">{t.studyCh3OwnLead(mine.hex.name, example?.asked ?? null)}</p>
            <ol className="study-cases">
              {mine.cases.map((k, i) => {
                const rel = relations(k.reading);
                const bodyQi = qiOf(k.reading.body.element, k.month);
                const lineName = mine.hex.lines[k.line - 1].label;
                const own = i === 0;
                const verdict = example?.verdict;
                return (
                  <li key={i} className={`study-case${own ? ' is-own' : ''}`}>
                    <GuaFigure bits={k.reading.stages.primary.bitsBottomUp} moving={k.line} {...bodyUseMarks(t, k.reading)} compact />
                    <div className="study-case-body">
                      <p className="study-case-label">
                        {own && <em className="study-case-mine">{t.studyCaseMine}</em>}
                        {mine.hex.name} · {lineName}动 · {k.month ? `${k.month}月` : t.studyNoMonth}
                      </p>
                      {own && verdict ? (
                        <>
                          <p className="study-case-word">{verdict.title || verdict.short}</p>
                          {verdict.title && verdict.short && <p className="study-case-short">{verdict.short}</p>}
                        </>
                      ) : (
                        <>
                          <p className="study-case-word">
                            {rel.use?.label ?? ''}
                            {bodyQi ? ` · ${t.jianBody}${bodyQi}` : ''}
                          </p>
                          <p className="study-case-short">{t.studyTrend(rel.use?.type ?? 'equal', bodyQi)}</p>
                        </>
                      )}
                      <p className="study-case-why">
                        {own ? (verdict ? t.studyWhyOwn : t.studyWhyOwnBare) : i === 1 ? t.studyWhyLine(mine.hex.lines[mine.cases[0].line - 1].label, lineName) : t.studyWhyMonthOwn(mine.cases[0].month, k.month ?? '', qiOf(k.reading.body.element, mine.cases[0].month), bodyQi)}
                        <span>{tiyongLine(t, k.reading, k.month)}</span>
                        {rel.bodyMutual && rel.changed && <span>{t.studyCourse(rel.bodyMutual.label, rel.changed.label)}</span>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="study-text study-small study-own-note">{t.studyCh3OwnNote}</p>
            <p className="study-motto">{t.studyMotto}</p>
            <p className="study-text study-small">{t.studyMottoText}</p>
          </section>
        ) : (
        <section className="study-chapter">
          <p className="study-no">{t.studyCh3}</p>
          <h2>{t.studyCh3Title}</h2>
          <p className="study-text">{t.studyCh3Lead}</p>
          <ol className="study-cases">
            {CASES.map((k, i) => (
              <li key={i} className="study-case">
                <GuaFigure bits={caseReadings[i].stages.primary.bitsBottomUp} moving={k.line} {...bodyUseMarks(t, caseReadings[i])} compact />
                <div className="study-case-body">
                <p className="study-case-label">
                  {caseHex.name} · {lineLabel(k.line)}动 · {k.month}月
                </p>
                <p className="study-case-word">{cases[i]?.title ?? CASE_TEXT[i].title}</p>
                <p className="study-case-short">{cases[i]?.short ?? CASE_TEXT[i].short}</p>
                <p className="study-case-why">
                  {i === 1 ? t.studyWhyLine(lineLabel(CASES[0].line), lineLabel(k.line)) : i === 2 ? t.studyWhyMonth(CASES[0].month, k.month) : t.studyWhyBase}
                  <span>{tiyongLine(t, caseReadings[i], k.month)}</span>
                </p>
                </div>
              </li>
            ))}
          </ol>
          <p className="study-motto">{t.studyMotto}</p>
          <p className="study-text study-small">{t.studyMottoText}</p>
        </section>
        )}

        {/* 易学小识 */}
        <section className="study-chapter">
          <p className="study-no">{t.studyCh4}</p>
          <h2>{t.studyCh4Title}</h2>
          <p className="study-text">{t.studyCh4Lead}</p>
          <dl className="study-glossary">
            {t.studyGlossary.map(([term, text], i) => {
              const yours = example ? glossaryYours(t, i, example, lib.getHexagram(example.reading.primaryId).lines[example.reading.movingLine - 1].label) : null;
              return (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>
                    {text}
                    {yours && <span className="study-yours">{yours}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>

        <footer className="jian-foot study-foot">
          <p className="study-honest">{t.studyHonest}</p>
          <span className="jian-stamp" aria-hidden="true">问卦</span>
        </footer>
      </article>
    </div>
  );
}

/** 易学小识, item by item: where the term is in the visitor's own cast (null where it says nothing new). */
function glossaryYours(t: Strings, i: number, ex: StudyExample, lineLabel: string): string | null {
  const r = ex.reading;
  const s = r.stages;
  const rel = relations(r);
  switch (t.studyGlossaryKeys[i]) {
    case 'stages':
      return t.studyYoursStages(s.primary.name, s.mutual.name, s.changed.name);
    case 'tiyong':
      return t.studyYoursTiyong(r.movingLine, r.use.side === 'upper', `${r.use.trigram}${r.use.element}`, `${r.body.trigram}${r.body.element}`);
    case 'relations':
      return rel.use ? t.studyYoursRelation(rel.use.label) : null;
    case 'qi':
      return ex.monthBranch ? t.studyYoursQi(ex.monthBranch, `${r.body.trigram}${r.body.element}`, qiOf(r.body.element, ex.monthBranch), `${r.use.trigram}${r.use.element}`, qiOf(r.use.element, ex.monthBranch)) : null;
    case 'moving':
      return t.studyYoursMoving(lineLabel, s.changed.name);
    case 'course':
      return rel.bodyMutual && rel.changed && rel.use ? t.studyYoursCourse(rel.use.label, rel.bodyMutual.label, rel.changed.label) : null;
    default:
      return null;
  }
}
