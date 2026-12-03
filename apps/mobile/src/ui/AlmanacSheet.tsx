/**
 * 黄历（2026-12-03，用户定：吉日很重要，单独一处，用日历直观地看，要做到最好看）。
 * 规则与原文在 domain/yuxiaji.ts，这里只排版。
 * - AlmanacPage：App 里的「黄历」一处：撕页（所选那天）+ 月历 + 本月吉日 + 依据。
 * - AlmanacLeaf：撕页本身，网站首页也用。
 * - AlmanacSheet：同一页放在弹层里（网站首页用）。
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
const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay();
const shortFestival = (x: string) => (x.length > 2 && x.endsWith('节') ? x.slice(0, -1) : x);
const eventLabel = (id: EventId | 'all') => EVENT_LIST.find((e) => e.id === id)?.label ?? '';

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

/** 撕页：大日子、农历干支、宜忌、冲煞。 */
export function AlmanacLeaf({ date, judged, event = 'all' }: { date: string; judged?: Judged | null; event?: EventId | 'all' }) {
  const t = useMemo(() => today(date), [date]);
  const f = t.facts;
  const [y, m, d] = date.split('-').map(Number);
  const wd = weekday(date);
  const yi = t.yi.map((r) => r.label);
  if (t.qifu.verdict === '大吉' || t.qifu.verdict === '吉') yi.push('祈福还愿');
  const ji = [...t.warnings.map((w) => w.name), ...t.ji.map((r) => r.label)];
  if (f.zhi === '亥') ji.push('嫁娶');
  if (t.qifu.verdict === '凶') ji.push('祈福还愿');
  const good = t.huangHei.label === '黄道' || t.huangHei.label === '可用';
  return (
    <article className="leaf">
      <div className="leaf-ring" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => <i key={i} />)}
      </div>
      <header className="leaf-top">
        <span>{y}年{m}月</span>
        <span>{f.yearGanzhi}{f.yearAnimal}年</span>
      </header>
      <div className="leaf-body">
        <p className={`leaf-fest ${f.festival ? '' : f.jieqi ? 'is-jq' : 'is-blank'}`}>{f.festival ? shortFestival(f.festival) : f.jieqi}</p>
        <p className={`leaf-day ${wd === 0 || wd === 6 ? 'is-weekend' : ''}`}>{d}</p>
        <p className="leaf-week">星期{WEEK[wd]} · 农历{f.lunarLabel}</p>
        <p className="leaf-gz">
          {f.yearGanzhi}年　{f.monthGanzhi}月　<b>{f.ganzhi}日</b>
        </p>
        <p className="leaf-tags">
          <span className={good ? 'is-yi' : 'is-ji'}>{t.huangHei.label}</span>
          <span>{f.jianchu}日</span>
          {t.xiu && <span>{t.xiu.name}</span>}
          <span>九星{t.jiuxing.star}</span>
        </p>
        {judged && event !== 'all' && (
          <p className={`leaf-verdict ${judged.level === '忌' ? 'is-ji' : 'is-yi'}`}>
            {eventLabel(event)}
            <b>{judged.level === '忌' ? '不宜' : judged.level}</b>
          </p>
        )}
      </div>
      <div className="leaf-yiji">
        <div className="is-yi">
          <i>宜</i>
          <p>{yi.length ? yi.map((x) => <span key={x}>{x}</span>) : <span className="none">诸事平平</span>}</p>
        </div>
        <div className="is-ji">
          <i>忌</i>
          <p>{ji.length ? ji.map((x) => <span key={x}>{x}</span>) : <span className="none">无特别所忌</span>}</p>
        </div>
      </div>
      <footer className="leaf-foot">
        <span>冲{f.chong}（{f.chongGanzhi}）</span>
        <span>煞{f.sha}</span>
        <span>彭祖：{t.pengzu.gan}</span>
      </footer>
    </article>
  );
}

/** 免费用户看到的锁：说明会员能看什么，一键开通。 */
function AlmanacLock({ title, text, onUpgrade, cta }: { title: string; text: string; onUpgrade?: () => void; cta: string }) {
  return (
    <div className="alm-lock">
      <p className="alm-lock-title"><span>会员</span>{title}</p>
      <p className="alm-lock-text">{text}</p>
      {onUpgrade && <button type="button" onClick={onUpgrade}>{cta}</button>}
    </div>
  );
}

/** 所选那天的判语与依据。 */
function AlmanacBasis({ date, event, judged, member, onUpgrade, cta }: { date: string; event: EventId | 'all'; judged: Judged | null; member: boolean; onUpgrade?: () => void; cta: string }) {
  const t = useMemo(() => today(date), [date]);
  if (!member)
    return (
      <section className="alm-basis">
        <h3 className="alm-basis-title">这一天的依据</h3>
        <AlmanacLock title="为什么宜、为什么忌" text="建除、二十八宿、九星值日、彭祖百忌、吉神与百事忌日，这一天每一条宜忌所依的《玉匣记》原文，逐条列出。" onUpgrade={onUpgrade} cta={cta} />
      </section>
    );
  const f = t.facts;
  const rows: { k: string; v: string; tag?: [string, boolean]; q?: string; src?: string }[] = [
    { k: '建除', v: `${f.jianchu}日`, tag: [t.huangHei.label, t.huangHei.label === '黄道' || t.huangHei.label === '可用'], q: `${t.pengzu.jianchu}。`, src: t.huangHei.quote },
    ...(t.xiu ? [{ k: '二十八宿', v: t.xiu.name, tag: [t.xiu.luck, t.xiu.luck === '吉'] as [string, boolean], q: t.xiu.song }] : []),
    { k: '九星值日', v: t.jiuxing.star, tag: [t.jiuxing.good ? '吉' : '凶', t.jiuxing.good], q: t.jiuxing.text, src: t.jiuxing.note },
    { k: '彭祖百忌', v: `${f.gan}${f.zhi}`, q: `${t.pengzu.gan}；${t.pengzu.zhi}。` },
    { k: '祈福还愿', v: '', tag: [t.qifu.verdict, t.qifu.verdict !== '凶' && t.qifu.verdict !== '未载'], q: t.qifu.quote },
    ...(t.de.length ? [{ k: '吉神', v: t.de.join('、'), q: '凡嫁娶、动土、交易，宜用天德、月德日。' }] : []),
    ...t.warnings.map((w) => ({ k: '百事忌', v: w.name, tag: ['忌', false] as [string, boolean], q: w.quote })),
  ];
  return (
    <section className="alm-basis">
      {judged && event !== 'all' && (
        <div className={`alm-verdict ${judged.level === '忌' ? 'is-ji' : 'is-yi'}`}>
          <p className="alm-verdict-head">
            为什么{eventLabel(event)}{judged.level === '忌' ? '不宜' : `是${judged.level}`}
          </p>
          {(judged.level === '忌' ? judged.ji : judged.reasons).map((r) => (
            <p key={r}>{judged.level === '忌' ? '✕' : '✓'} {r}</p>
          ))}
          {judged.cautions.map((r) => (
            <p key={r} className="alm-why-note">· {r}</p>
          ))}
        </div>
      )}
      <h3 className="alm-basis-title">这一天的依据</h3>
      <dl className="alm-rows">
        {rows.map((r) => (
          <div key={r.k + r.v} className={r.k === '百事忌' ? 'is-warn' : ''}>
            <dt>{r.k}</dt>
            <dd>
              <p className="alm-row-head">
                {r.v && <b>{r.v}</b>}
                {r.tag && <span className={`alm-tag ${r.tag[1] ? 'is-yi' : 'is-ji'}`}>{r.tag[0]}</span>}
              </p>
              {r.q && <p className="alm-quote">{r.q}</p>}
              {r.src && <p className="alm-src">{r.src}</p>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface Cell {
  date: string;
  inMonth: boolean;
  day: number;
  sub: string;
  subKind: '' | 'fest' | 'jq' | 'month';
  weekend: boolean;
  huangdao: boolean;
  baishi: boolean;
  judged: Judged | null;
}

/**
 * 「黄历」：所选那天一页撕页，月历一眼看出好日子，下面列出本月吉日。
 * 免费：每天的宜忌（撕页）与月历；会员：选事择日、婚嫁合双方、每天的依据原文（2026-12-03 用户定）。
 */
export function AlmanacPage({ onClose, member = false, onUpgrade, cta = '开通会员' }: { onClose?: () => void; member?: boolean; onUpgrade?: () => void; cta?: string }) {
  const todayStr = ymd(new Date());
  const [month, setMonth] = useState(() => todayStr.slice(0, 7));
  const [selected, setSelected] = useState(todayStr);
  const [event, setEvent] = useState<EventId | 'all'>('all');
  const [bride, setBride] = useState('');
  const [groom, setGroom] = useState('');
  const couple: Couple | undefined = bride && groom ? { bride, groom } : undefined;
  const needCouple = event === 'jiaqu' && !couple;
  const pick = (id: EventId | 'all') => {
    if (!member && id !== 'all') {
      onUpgrade?.();
      return;
    }
    setEvent(id);
  };
  const marking = event !== 'all' && !needCouple;
  const [y, m] = month.split('-').map(Number);

  const cells = useMemo<Cell[]>(() => {
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7; // 周一开头
    const rows = Math.ceil((lead + new Date(y, m, 0).getDate()) / 7);
    const start = addDays(`${month}-01`, -lead);
    return Array.from({ length: rows * 7 }, (_, i) => {
      const date = addDays(start, i);
      const f = dayFacts(date);
      const t = today(date);
      const wd = weekday(date);
      return {
        date,
        inMonth: date.slice(0, 7) === month,
        day: Number(date.slice(8)),
        sub: f.festival ? shortFestival(f.festival) : f.jieqi || f.lunarDayLabel,
        subKind: f.festival ? 'fest' : f.jieqi ? 'jq' : f.lunarDay === 1 ? 'month' : '',
        weekend: wd === 0 || wd === 6,
        huangdao: t.huangHei.label === '黄道' || t.huangHei.label === '可用',
        baishi: t.warnings.length > 0,
        judged: marking ? judge(event as EventId, date, couple) : null,
      };
    });
  }, [month, event, bride, groom]); // eslint-disable-line react-hooks/exhaustive-deps

  const good = cells.filter((c) => c.inMonth && c.judged && c.judged.level !== '忌');
  // 本月一天都没有时，往后找有好日子的月份（最多一年）。
  const nextGood = useMemo(() => {
    if (!marking || good.length > 0) return null;
    for (let k = 1; k <= 12; k++) {
      const d = new Date(y, m - 1 + k, 1);
      const hit = goodDays(event as EventId, ymd(d), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), couple)[0];
      if (hit) return hit.date;
    }
    return null;
  }, [month, event, bride, groom, good.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const selJudged = marking ? (cells.find((c) => c.date === selected)?.judged ?? judge(event as EventId, selected, couple)) : null;
  const yearWarn = useMemo(() => (couple ? marriageYear(dayFacts(`${month}-15`).yearZhi, couple) : []), [month, bride, groom]); // eslint-disable-line react-hooks/exhaustive-deps
  const goMonth = (yy: number, mm: number) => {
    const d = new Date(yy, mm - 1, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const goDate = (date: string) => {
    setSelected(date);
    setMonth(date.slice(0, 7));
  };
  const years = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 3 + i);
  if (!years.includes(y)) years.push(y);

  return (
    <div className="alm-page">
      <header className="alm-pagehead">
        <div>
          <p className="alm-kicker">许真君《玉匣记》 · 择吉</p>
          <h2>黄历</h2>
        </div>
        {onClose && <button type="button" className="alm-close" onClick={onClose} aria-label="关闭">✕</button>}
      </header>

      <div className="alm-pick">
        <p className="alm-label">要办什么事？选一件，日历上就标出好日子{!member && <span className="alm-member-tag">会员</span>}</p>
        <div className="alm-events" role="radiogroup" aria-label="要办的事">
          <button type="button" role="radio" aria-checked={event === 'all'} className={event === 'all' ? 'on' : ''} onClick={() => pick('all')}>只看黄历</button>
          {EVENT_LIST.map((e) => (
            <button key={e.id} type="button" role="radio" aria-checked={e.id === event} className={`${e.id === event ? 'on' : ''} ${member ? '' : 'is-locked'}`} onClick={() => pick(e.id)}>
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
                {ZODIAC.map((z) => <option key={z.zhi} value={z.zhi}>属{z.animal}</option>)}
              </select>
            </label>
            <label>
              <span>男方生肖</span>
              <select value={groom} onChange={(e) => setGroom(e.target.value)}>
                <option value="">请选择</option>
                {ZODIAC.map((z) => <option key={z.zhi} value={z.zhi}>属{z.animal}</option>)}
              </select>
            </label>
            <p className="alm-src">按女命行嫁大利月、当梁勾绞、亥不嫁娶、双方本命冲穿与九星推算。</p>
          </div>
        )}
        {yearWarn.map((w) => <p key={w} className="alm-warnline">⚠ {w}</p>)}
      </div>

      <div className="alm-calwrap">
        <div className="alm-cal">
          <div className="alm-calhead">
            <button type="button" className="alm-nav" onClick={() => goMonth(y, m - 1)} aria-label="上个月">‹</button>
            <div className="alm-ym">
              <select value={y} onChange={(e) => goMonth(Number(e.target.value), m)} aria-label="年">
                {years.map((yy) => <option key={yy} value={yy}>{yy}年</option>)}
              </select>
              <select value={m} onChange={(e) => goMonth(y, Number(e.target.value))} aria-label="月">
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}月</option>)}
              </select>
            </div>
            <button type="button" className="alm-nav" onClick={() => goMonth(y, m + 1)} aria-label="下个月">›</button>
            <button type="button" className="alm-today-btn" onClick={() => goDate(todayStr)} disabled={selected === todayStr && month === todayStr.slice(0, 7)}>今天</button>
          </div>
          <p className={`alm-calnote ${marking && !good.length ? 'is-empty' : ''}`}>
            {!marking ? (needCouple ? '选好双方生肖，日历上就标出婚嫁吉日' : '绿点为黄道日，红点为百事忌日') : good.length ? (
              <>本月宜{eventLabel(event)} <b>{good.length}</b> 天，绿色为吉</>
            ) : (
              <>
                本月没有宜{eventLabel(event)}的日子
                {nextGood ? <button type="button" onClick={() => goDate(nextGood)}>最近是{Number(nextGood.slice(5, 7))}月{Number(nextGood.slice(8))}日 ›</button> : '，往后一年也没有'}
              </>
            )}
          </p>
          <div className="alm-grid" role="grid">
            {'一二三四五六日'.split('').map((w, i) => <span key={w} className={`alm-wk ${i >= 5 ? 'is-weekend' : ''}`}>{w}</span>)}
            {cells.map((c) => {
              const lv = c.judged?.level;
              const cls = [
                'alm-cell',
                c.inMonth ? '' : 'is-out',
                c.weekend ? 'is-weekend' : '',
                c.date === todayStr ? 'is-today' : '',
                c.date === selected ? 'is-sel' : '',
                lv === '上吉' ? 'lv-top' : lv === '吉' ? 'lv-yi' : lv === '忌' ? 'lv-ji' : '',
              ].join(' ');
              return (
                <button key={c.date} type="button" className={cls} onClick={() => setSelected(c.date)} aria-label={`${c.date}${lv ? ` ${lv === '忌' ? '不宜' : lv}` : ''}`} aria-pressed={c.date === selected}>
                  <b>{c.day}</b>
                  <small className={c.subKind ? `is-${c.subKind}` : ''}>{c.sub}</small>
                  {marking ? lv && lv !== '忌' && <em className="seal">{lv}</em> : <i className={c.baishi ? 'dot is-ji' : c.huangdao ? 'dot is-yi' : 'dot'} />}
                </button>
              );
            })}
          </div>
          <div className="alm-legend">
            {marking ? (
              <>
                <span><em className="seal-key is-top">上吉</em>最好</span>
                <span><em className="seal-key">吉</em>可用</span>
                <span><i className="sq-ji" />不宜</span>
              </>
            ) : (
              <>
                <span><i className="dot is-yi" />黄道</span>
                <span><i className="dot is-ji" />百事忌</span>
                <span><i className="sq-today" />今天</span>
              </>
            )}
          </div>
        </div>

        {marking && good.length > 0 && (
          <div className="alm-list">
            <h3>{m}月宜{eventLabel(event)}的日子</h3>
            <ul>
              {good.map((c) => {
                const f = c.judged!.facts;
                return (
                  <li key={c.date}>
                    <button type="button" className={c.date === selected ? 'on' : ''} onClick={() => setSelected(c.date)}>
                      <span className="d"><b>{c.day}</b><small>周{WEEK[weekday(c.date)]}</small></span>
                      <span className="t">
                        <b>农历{f.lunarLabel} · {f.ganzhi}日</b>
                        <small>{c.judged!.reasons[0] ?? `${f.jianchu}日`}</small>
                      </span>
                      <em className={`seal ${c.judged!.level === '上吉' ? 'is-top' : ''}`}>{c.judged!.level}</em>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <div className="alm-side">
        <AlmanacLeaf date={selected} judged={selJudged} event={event} />
        <AlmanacBasis date={selected} event={event} judged={selJudged} member={member} onUpgrade={onUpgrade} cta={cta} />
      </div>

      <p className="alm-foot">
        出处：<a href={YUXIAJI_SOURCE.url} target="_blank" rel="noopener noreferrer">{YUXIAJI_SOURCE.title}</a>（维基文库）。月份按节气月建，冲煞按日支；择日为传统民俗参考。
      </p>
    </div>
  );
}

/** 同一页放在弹层里（网站首页用）。 */
export function AlmanacSheet({ onClose, member = false, onUpgrade, cta }: { onClose: () => void; member?: boolean; onUpgrade?: () => void; cta?: string }) {
  // 网站首页的夜间模式在 .ww.dark 上；弹层挂在 body 下，另行带上。
  const dark = typeof document !== 'undefined' && !!document.querySelector('.ww.dark');
  return createPortal(
    <div className="alm-backdrop" onClick={onClose}>
      <section className={`alm alm-modal ${dark ? 'is-dark' : ''}`} role="dialog" aria-modal="true" aria-label="黄历" onClick={(e) => e.stopPropagation()}>
        <AlmanacPage onClose={onClose} member={member} onUpgrade={onUpgrade} cta={cta} />
      </section>
    </div>,
    document.body,
  );
}
