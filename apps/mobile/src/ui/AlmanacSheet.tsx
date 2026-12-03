/**
 * 黄历（2026-12-03，用户定：吉日很重要，单独一处，用日历直观地看）。规则与原文在 domain/yuxiaji.ts，这里只排版。
 * - AlmanacPage：App 里的「黄历」一处（与问事、藏经阁、问事录并列）：月历 + 选事 + 当日详解。
 * - AlmanacSheet：同一页放在弹层里（网页首页用）。
 * - AlmanacStrip：首页上的一行，点开去「黄历」。
 * 吉为绿色，忌为红色。
 */
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { EVENT_LIST, YUXIAJI_SOURCE, ZODIAC, dayFacts, goodDays, judge, marriageYear, today, ymd, type Couple, type EventId, type Judged } from '../domain/yuxiaji';
import '../almanac.css';

const WEEK = '日一二三四五六';
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const solarLabel = (date: string) => {
  const d = new Date(`${date}T12:00:00`);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · 周${WEEK[d.getDay()]}`;
};

/** 首页上的一行：今日宜什么、忌什么，点开去「黄历」。 */
export function AlmanacStrip({ onOpen }: { onOpen: () => void }) {
  const t = useMemo(() => today(ymd(new Date())), []);
  const yi = t.yi.slice(0, 3).map((r) => r.label.slice(0, 2));
  const ji = t.ji.slice(0, 2).map((r) => r.label.slice(0, 2));
  return (
    <button type="button" className="followup-strip alm-strip" onClick={onOpen}>
      <b>今日黄历</b>
      <span>
        {t.facts.ganzhi}日 · {t.facts.jianchu}日
        {yi.length ? <em className="is-yi"> 宜{yi.join('、')}</em> : <em> 诸事平平</em>}
        {ji.length > 0 && <em className="is-ji"> 忌{ji.join('、')}</em>}
      </span>
      <i aria-hidden="true">›</i>
    </button>
  );
}

/** 一天的宜忌与依据。 */
function AlmanacDay({ date, event, judged }: { date: string; event: EventId | 'all'; judged: Judged | null }) {
  const t = useMemo(() => today(date), [date]);
  const f = t.facts;
  return (
    <div className="alm-dayview">
      <div className="alm-dayhead">
        <b>{solarLabel(date)}</b>
        <small>
          农历{f.lunarLabel}{f.jieqi ? ` · ${f.jieqi}` : ''} · {f.yearGan}{f.yearZhi}年 {f.monthZhi}月 · <em>{f.ganzhi}日</em> · {f.jianchu}日
        </small>
      </div>

      {judged && event !== 'all' && (
        <div className={`alm-verdict ${judged.level === '忌' ? 'is-ji' : 'is-yi'}`}>
          <p className="alm-verdict-head">
            {EVENT_LIST.find((e) => e.id === event)?.label} · <b>{judged.level === '忌' ? '不宜' : judged.level}</b>
          </p>
          {judged.level === '忌' ? judged.ji.map((r) => <p key={r}>✕ {r}</p>) : judged.reasons.map((r) => <p key={r}>✓ {r}</p>)}
          {judged.cautions.map((r) => (
            <p key={r} className="alm-why-note">· {r}</p>
          ))}
        </div>
      )}

      <div className="alm-yiji">
        <div className="alm-yi">
          <span className="alm-big">宜</span>
          <div>
            {t.yi.length ? t.yi.map((r) => <span key={r.id} className="alm-chip is-yi">{r.label}</span>) : <span className="alm-none">诸事未见宜者，平平</span>}
            {(t.qifu.verdict === '大吉' || t.qifu.verdict === '吉') && <span className="alm-chip is-yi">祈福还愿</span>}
          </div>
        </div>
        <div className="alm-ji">
          <span className="alm-big">忌</span>
          <div>
            {t.warnings.map((w) => <span key={w.name} className="alm-chip is-ji">{w.name}·百事忌</span>)}
            {t.ji.map((r) => <span key={r.id} className="alm-chip is-ji">{r.label}</span>)}
            {f.zhi === '亥' && <span className="alm-chip is-ji">嫁娶</span>}
            {t.qifu.verdict === '凶' && <span className="alm-chip is-ji">祈福还愿</span>}
            {!t.warnings.length && !t.ji.length && f.zhi !== '亥' && t.qifu.verdict !== '凶' && <span className="alm-none">无特别所忌</span>}
          </div>
        </div>
      </div>

      <div className="alm-cards">
        <article>
          <h4>建除 · {f.jianchu}日 <span className={`alm-tag ${t.huangHei.label === '黄道' || t.huangHei.label === '可用' ? 'is-yi' : 'is-ji'}`}>{t.huangHei.label}</span></h4>
          <p className="alm-quote">{t.pengzu.jianchu}。</p>
          <p className="alm-src">{t.huangHei.quote}</p>
        </article>
        {t.xiu && (
          <article>
            <h4>二十八宿 · {t.xiu.name} <span className={`alm-tag ${t.xiu.luck === '吉' ? 'is-yi' : 'is-ji'}`}>{t.xiu.luck}</span></h4>
            <p className="alm-quote">{t.xiu.song}</p>
          </article>
        )}
        <article>
          <h4>九星值日 · {t.jiuxing.star} <span className={`alm-tag ${t.jiuxing.good ? 'is-yi' : 'is-ji'}`}>{t.jiuxing.good ? '吉' : '凶'}</span></h4>
          <p className="alm-quote">{t.jiuxing.text}</p>
          <p className="alm-src">{t.jiuxing.note}</p>
        </article>
        <article>
          <h4>彭祖百忌</h4>
          <p className="alm-quote">{t.pengzu.gan}；{t.pengzu.zhi}。</p>
        </article>
        <article>
          <h4>祈福还愿 · <span className={`alm-tag ${t.qifu.verdict === '凶' ? 'is-ji' : 'is-yi'}`}>{t.qifu.verdict}</span></h4>
          <p className="alm-quote">{t.qifu.quote}</p>
        </article>
        {t.de.length > 0 && (
          <article>
            <h4>吉神 · {t.de.join('、')}</h4>
            <p className="alm-quote">凡嫁娶、动土、交易，宜用天德、月德日。</p>
          </article>
        )}
        {t.warnings.map((w) => (
          <article key={w.name} className="is-warn">
            <h4>{w.name}</h4>
            <p className="alm-quote">{w.quote}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

interface Cell {
  date: string;
  inMonth: boolean;
  day: number;
  lunar: string;
  jieqi: string;
  huangdao: boolean;
  baishi: boolean;
  level: Judged['level'] | null;
  judged: Judged | null;
}

/** 「黄历」：月历一眼看出好日子，点哪天看哪天。 */
export function AlmanacPage({ onClose }: { onClose?: () => void }) {
  const todayStr = ymd(new Date());
  const [month, setMonth] = useState(() => todayStr.slice(0, 7));
  const [selected, setSelected] = useState(todayStr);
  const [event, setEvent] = useState<EventId | 'all'>('all');
  const [bride, setBride] = useState('');
  const [groom, setGroom] = useState('');
  const couple: Couple | undefined = bride && groom ? { bride, groom } : undefined;
  const needCouple = event === 'jiaqu' && !couple;

  const cells = useMemo<Cell[]>(() => {
    const first = new Date(`${month}-01T12:00:00`);
    const lead = (first.getDay() + 6) % 7; // 周一开头
    const start = addDays(`${month}-01`, -lead);
    return Array.from({ length: 42 }, (_, i) => {
      const date = addDays(start, i);
      const f = dayFacts(date);
      const t = today(date);
      const judged = event === 'all' || needCouple ? null : judge(event, date, couple);
      return {
        date,
        inMonth: date.slice(0, 7) === month,
        day: Number(date.slice(8)),
        lunar: f.lunarDayLabel,
        jieqi: f.jieqi,
        huangdao: t.huangHei.label === '黄道' || t.huangHei.label === '可用',
        baishi: t.warnings.length > 0,
        level: judged?.level ?? null,
        judged,
      };
    });
  }, [month, event, bride, groom]); // eslint-disable-line react-hooks/exhaustive-deps

  const goodCount = cells.filter((c) => c.inMonth && c.level && c.level !== '忌').length;
  // 本月一天都没有时，往后找有好日子的月份（最多一年）。
  const nextGood = useMemo(() => {
    if (event === 'all' || needCouple || goodCount > 0) return null;
    const [yy, mm] = month.split('-').map(Number);
    for (let k = 1; k <= 12; k++) {
      const d = new Date(yy, mm - 1 + k, 1);
      const first = ymd(d);
      const hit = goodDays(event, first, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), couple)[0];
      if (hit) return hit.date;
    }
    return null;
  }, [month, event, bride, groom, goodCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = cells.find((c) => c.date === selected);
  const selJudged = sel?.judged ?? (event !== 'all' && !needCouple ? judge(event, selected, couple) : null);
  const [y, m] = month.split('-').map(Number);
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const yearWarn = useMemo(() => (couple ? [...new Set([dayFacts(`${month}-15`).yearZhi])].flatMap((yz) => marriageYear(yz, couple)) : []), [month, bride, groom]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="alm-page">
      <header className="alm-pagehead">
        <div>
          <p className="alm-kicker">黄历 · 许真君《玉匣记》</p>
          <h2>选个好日子</h2>
        </div>
        {onClose && <button type="button" className="alm-close" onClick={onClose} aria-label="关闭">✕</button>}
      </header>

      <p className="alm-label">要办什么事（选一件，日历上就标出好日子）</p>
      <div className="alm-events">
        <button type="button" className={event === 'all' ? 'on' : ''} onClick={() => setEvent('all')}>只看黄历</button>
        {EVENT_LIST.map((e) => (
          <button key={e.id} type="button" className={e.id === event ? 'on' : ''} onClick={() => setEvent(e.id)}>
            {e.label}
          </button>
        ))}
      </div>
      {event === 'jiaqu' && (
        <div className="alm-couple">
          <label>
            <span>女方生肖</span>
            <select value={bride} onChange={(e) => setBride(e.target.value)}>
              <option value="">请选择</option>
              {ZODIAC.map((z) => <option key={z.zhi} value={z.zhi}>{z.animal}（{z.zhi}）</option>)}
            </select>
          </label>
          <label>
            <span>男方生肖</span>
            <select value={groom} onChange={(e) => setGroom(e.target.value)}>
              <option value="">请选择</option>
              {ZODIAC.map((z) => <option key={z.zhi} value={z.zhi}>{z.animal}（{z.zhi}）</option>)}
            </select>
          </label>
          <p className="alm-src">婚嫁按女命行嫁大利月、当梁勾绞、亥不嫁娶、男女本命冲穿与九星等推算。选好双方生肖，日历上就会标出来。</p>
        </div>
      )}
      {yearWarn.map((w) => <p key={w} className="alm-warnline">⚠ {w}</p>)}

      <div className="alm-cal">
        <div className="alm-calhead">
          <button type="button" onClick={() => shift(-1)} aria-label="上个月">‹</button>
          <div>
            <b>{y}年{m}月</b>
            <small>{event === 'all' ? '绿点为黄道日，红色为百事忌' : needCouple ? '先选双方生肖' : `本月好日子 ${goodCount} 天`}</small>
          </div>
          <button type="button" onClick={() => shift(1)} aria-label="下个月">›</button>
        </div>
        {event !== 'all' && !needCouple && goodCount === 0 && (
          <p className="alm-empty">
            这个月没有合适的日子。
            {nextGood ? (
              <button type="button" onClick={() => { setMonth(nextGood.slice(0, 7)); setSelected(nextGood); }}>
                最近的在{Number(nextGood.slice(5, 7))}月{Number(nextGood.slice(8))}日 ›
              </button>
            ) : '往后一年也没有，可换个事项看看。'}
          </p>
        )}
        <div className="alm-grid" role="grid">
          {'一二三四五六日'.split('').map((w) => <span key={w} className="alm-wk">{w}</span>)}
          {cells.map((c) => {
            const cls = [
              'alm-cell',
              c.inMonth ? '' : 'is-out',
              c.date === todayStr ? 'is-today' : '',
              c.date === selected ? 'is-sel' : '',
              c.level === '上吉' ? 'lv-top' : c.level === '吉' ? 'lv-yi' : c.level === '忌' ? 'lv-ji' : '',
              event === 'all' && c.baishi ? 'is-baishi' : '',
            ].join(' ');
            return (
              <button key={c.date} type="button" className={cls} onClick={() => setSelected(c.date)} aria-label={c.date}>
                <b>{c.day}</b>
                <small className={c.jieqi ? 'is-jq' : ''}>{c.jieqi || c.lunar}</small>
                {event === 'all' ? (
                  <i className={c.baishi ? 'dot-ji' : c.huangdao ? 'dot-yi' : ''} />
                ) : c.level && c.level !== '忌' ? (
                  <em>{c.level}</em>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="alm-legend">
          {event === 'all' ? (
            <>
              <span><i className="dot-yi" />黄道</span>
              <span><i className="dot-ji" />百事忌</span>
              <span><i className="sq-today" />今天</span>
            </>
          ) : (
            <>
              <span><i className="sq-top" />上吉</span>
              <span><i className="sq-yi" />吉</span>
              <span><i className="sq-ji" />不宜</span>
            </>
          )}
        </div>
        {selected !== todayStr && (
          <button type="button" className="alm-back" onClick={() => { setSelected(todayStr); setMonth(todayStr.slice(0, 7)); }}>回到今天</button>
        )}
      </div>

      <AlmanacDay date={selected} event={event} judged={selJudged} />

      <p className="alm-foot">
        出处：<a href={YUXIAJI_SOURCE.url} target="_blank" rel="noopener noreferrer">{YUXIAJI_SOURCE.title}</a>（维基文库）。月份按节气月建，择日为传统民俗参考。
      </p>
    </div>
  );
}

/** 同一页放在弹层里（网页首页用）。 */
export function AlmanacSheet({ onClose }: { onClose: () => void; start?: 'today' | 'pick' }) {
  return createPortal(
    <div className="alm-backdrop" onClick={onClose}>
      <section className="alm alm-modal" role="dialog" aria-modal="true" aria-label="黄历" onClick={(e) => e.stopPropagation()}>
        <AlmanacPage onClose={onClose} />
      </section>
    </div>,
    document.body,
  );
}
