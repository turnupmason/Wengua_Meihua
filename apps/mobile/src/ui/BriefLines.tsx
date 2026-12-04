/**
 * 简断 (2026-12-04 用户定第四版)：三行——结论、建议（稿里手写，两行），留意（App 按应期生成：哪天前后、
 * 那天看得见的事）。An older 简断, one paragraph, is shown as it was. Shared by the 卦笺, the 读卦 page
 * and 问事录, so the three lines look the same everywhere.
 */
import type { Strings } from '../domain/i18n';
import { briefLines, soonOf, watchWindow, windowBody, windowDates, type ProductJudgment } from '../domain/judgment';
import { localDay } from '../domain/followup';

interface Props {
  j: ProductJudgment;
  /** The 简断 as shown (its machine English, or the Chinese). */
  short: string;
  /** Shown in English (the window's event too, when the reading has it). */
  english: boolean;
  t: Strings;
  lang: 'zh' | 'en';
  /** Only the 简断 was given: the 留意 line says it comes with the whole reading. */
  partial?: boolean;
  /** The class an older, one-paragraph 简断 keeps. */
  className?: string;
}

export function BriefLines({ j, short, english, t, lang, partial = false, className }: Props) {
  const { labelled, lines } = briefLines(short);
  const textLang = english ? 'en' : 'zh';
  if (!labelled) return <p className={className} lang={textLang}>{short}</p>;
  const w = partial ? null : watchWindow(j);
  const soon = w ? soonOf(w.dates, localDay(new Date())) : null;
  const when = w ? windowDates(w.dates, j.castingDate, lang) : '';
  const around = w ? windowBody(w.text).around : false;
  return (
    <dl className="brief-lines">
      <div>
        <dt>{t.briefConclusion}</dt>
        <dd lang={textLang}>{lines[0]}</dd>
      </div>
      <div>
        <dt>{t.briefAdvice}</dt>
        <dd lang={textLang}>{lines[1]}</dd>
      </div>
      {w ? (
        <div className={`is-watch is-${w.valence === '吉' ? 'good' : w.valence === '凶' ? 'bad' : 'other'}`}>
          <dt>{t.briefWatch}</dt>
          <dd lang={english && w.en ? 'en' : 'zh'}>
            <b>
              {around ? (lang === 'en' ? `Around ${when}` : `${when}前后`) : when}
              {soon && <em className="jian-soon">{soon === 'today' ? t.soonToday : t.soonTomorrow}</em>}
            </b>
            {lang === 'en' ? ': ' : '：'}
            {english && w.en ? w.en.event : w.event}
          </dd>
        </div>
      ) : (
        partial && (
          <div className="is-locked">
            <dt>{t.briefWatch}</dt>
            <dd>{t.briefWatchLocked}</dd>
          </div>
        )
      )}
    </dl>
  );
}
