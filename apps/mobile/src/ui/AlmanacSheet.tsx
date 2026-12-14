/**
 * 黄历（2026-12-03，用户定：吉日很重要，单独一处，用日历直观地看，要做到最好看）。
 * 2026-12-03 起推算全部在服务器（server/almanac.ts，经 services/almanac.ts 取）：这里只排版，前端不带择日规则与原文。
 * - AlmanacPage：App 里的「黄历」一处：撕页（所选那天）+ 月历 + 本月吉日 + 依据。
 * - AlmanacLeaf：撕页本身，网站首页也用。
 * - AlmanacSheet：同一页放在弹层里（网站首页用）。
 * - AlmanacStrip：首页上的一行，点开去「黄历」。
 * 吉为绿色，忌为红色。
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { EVENT_LIST, YUXIAJI_SOURCE, ZODIAC, ymd, type AlmanacBasisAnswer, type AlmanacCellData, type AlmanacEventAnswer, type AlmanacJudgedData, type AlmanacLeafData, type Couple, type EventId } from '../domain/almanacShared';
import { AlmanacLocked, fetchBasis, fetchEvent, fetchLeaf, fetchMonth, peekLeaf } from '../services/almanac';
import { native } from '../services/cloud';
import '../almanac.css';

type Judged = AlmanacJudgedData;

/** 向服务器取一样东西：取到之前保留上一次的结果，免得页面闪。key 为 null 时不取。 */
function useRemote<T>(key: string | null, load: () => Promise<T>): { data: T | null; error: unknown; loading: boolean } {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: unknown }>({ key: null, data: null, error: null });
  useEffect(() => {
    if (key === null) {
      setState({ key: null, data: null, error: null });
      return;
    }
    let live = true;
    load().then(
      (data) => live && setState({ key, data, error: null }),
      (error) => live && setState((s) => ({ key, data: s.data, error })),
    );
    return () => {
      live = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data: key === null ? null : state.data, error: state.key === key ? state.error : null, loading: key !== null && state.key !== key };
}

const WEEK = '日一二三四五六';
const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay();
const eventLabel = (id: EventId | 'all') => EVENT_LIST.find((e) => e.id === id)?.label ?? '';

/** 首页上的一行：今日宜什么、忌什么，点开去「黄历」。 */
export function AlmanacStrip({ onOpen, tile = false }: { onOpen: () => void; tile?: boolean }) {
  const date = ymd(new Date());
  const [kept] = useState(() => peekLeaf(date));
  const { data: fetched } = useRemote(`day:${date}`, () => fetchLeaf(date));
  const t = fetched ?? kept;
  // 撕页的「忌」先列百事忌，这里只取各事的忌。
  const yi = (t?.yi ?? []).filter((x) => x !== '祈福还愿').slice(0, 3).map((x) => x.slice(0, 2));
  const ji = (t?.ji ?? []).filter((x) => EVENT_LIST.some((e) => e.label === x)).slice(0, 2).map((x) => x.slice(0, 2));
  // 首页「开始问卦」下的方块（2026-12-03）：农历日子大字，下面宜忌各一行。
  if (tile) {
    const d = new Date();
    return (
      <button type="button" className="today-tile today-alm" onClick={onOpen}>
        <small>玉匣记黄历</small>
        {/* 取到之前先占着位置（灰条），不先写公历日子再跳成农历。 */}
        {t ? <b>{t.lunarLabel}</b> : <b className="today-wait" aria-label={`${d.getMonth() + 1}月${d.getDate()}日`} />}
        {t ? <span className="today-sub">{`${t.ganzhi}日 · ${t.jianchu}日`}</span> : <span className="today-wait is-short" aria-hidden="true" />}
        {!t && <span className="today-wait is-line" aria-hidden="true" />}
        {t && (
          <span className="today-yiji">
            <em className="is-yi">宜</em>
            {yi.length ? yi.join(' ') : '诸事平平'}
          </span>
        )}
        {t && ji.length > 0 && (
          <span className="today-yiji">
            <em className="is-ji">忌</em>
            {ji.join(' ')}
          </span>
        )}
      </button>
    );
  }
  return (
    <button type="button" className="followup-strip alm-strip" onClick={onOpen}>
      <b>玉匣记黄历</b>
      <span>
        {t ? (
          <>
            {t.ganzhi}日 · {t.jianchu}日
            {yi.length ? <em className="is-yi"> 宜{yi.join('、')}</em> : <em> 诸事平平</em>}
            {ji.length > 0 && <em className="is-ji"> 忌{ji.join('、')}</em>}
          </>
        ) : (
          '看今天宜什么、忌什么'
        )}
      </span>
      <i aria-hidden="true">›</i>
    </button>
  );
}

/** 撕页：大日子、农历干支、宜忌、冲煞。数据从服务器取（免费）。 */
export function AlmanacLeaf({ date, judged, event = 'all' }: { date: string; judged?: Judged | null; event?: EventId | 'all' }) {
  const { data: f, error } = useRemote<AlmanacLeafData>(`day:${date}`, () => fetchLeaf(date));
  const [y, m, d] = date.split('-').map(Number);
  const wd = weekday(date);
  const good = f && (f.huangHei === '黄道' || f.huangHei === '可用');
  const same = f?.date === date;
  return (
    <article className={`leaf ${same ? '' : 'is-loading'}`} aria-busy={!same}>
      <div className="leaf-ring" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => <i key={i} />)}
      </div>
      <header className="leaf-top">
        <span>{y}年{m}月</span>
        <span>{f ? `${f.yearGanzhi}${f.yearAnimal}年` : ''}</span>
      </header>
      <div className="leaf-body">
        <p className={`leaf-fest ${f?.festival ? '' : f?.jieqi ? 'is-jq' : 'is-blank'}`}>{f?.festival || f?.jieqi}</p>
        <p className={`leaf-day ${wd === 0 || wd === 6 ? 'is-weekend' : ''}`}>{d}</p>
        <p className="leaf-week">星期{WEEK[wd]}{f ? ` · 农历${f.lunarLabel}` : ''}</p>
        {f && (
          <>
            <p className="leaf-gz">
              {f.yearGanzhi}年　{f.monthGanzhi}月　<b>{f.ganzhi}日</b>
            </p>
            <p className="leaf-tags">
              <span className={good ? 'is-yi' : 'is-ji'}>{f.huangHei}</span>
              <span>{f.jianchu}日</span>
              {f.xiu && <span>{f.xiu}</span>}
              <span>九星{f.star}</span>
            </p>
          </>
        )}
        {judged && event !== 'all' && judged.date === date && (
          <p className={`leaf-verdict ${judged.level === '忌' ? 'is-ji' : 'is-yi'}`}>
            {eventLabel(event)}
            <b>{judged.level === '忌' ? '不宜' : judged.level}</b>
          </p>
        )}
      </div>
      {f ? (
        <>
          <div className="leaf-yiji">
            <div className="is-yi">
              <i>宜</i>
              <p>{f.yi.length ? f.yi.map((x) => <span key={x}>{x}</span>) : <span className="none">诸事平平</span>}</p>
            </div>
            <div className="is-ji">
              <i>忌</i>
              <p>{f.ji.length ? f.ji.map((x) => <span key={x}>{x}</span>) : <span className="none">无特别所忌</span>}</p>
            </div>
          </div>
          <footer className="leaf-foot">
            <span>冲{f.chong}（{f.chongGanzhi}）</span>
            <span>煞{f.sha}</span>
            <span>彭祖：{f.pengzu}</span>
          </footer>
        </>
      ) : (
        <p className="leaf-wait">{error ? '黄历暂时连不上，稍后再试' : '正在排这一天的宜忌…'}</p>
      )}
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

/** 所选那天的判语与依据（会员；服务器查会员资格）。 */
function AlmanacBasis({ date, event, couple, member, onUpgrade, cta }: { date: string; event: EventId | 'all'; couple?: Couple; member: boolean; onUpgrade?: () => void; cta: string }) {
  const ev = event === 'all' || (event === 'jiaqu' && !couple) ? undefined : event;
  const key = member ? `${date}:${ev ?? ''}:${couple ? couple.bride + couple.groom : ''}` : null;
  const { data, error, loading } = useRemote<AlmanacBasisAnswer>(key, () => fetchBasis(date, ev, couple));
  const lock = (
    <section className="alm-basis">
      <h3 className="alm-basis-title">这一天的依据</h3>
      <AlmanacLock title="为什么宜、为什么忌" text="建除、二十八宿、九星值日、彭祖百忌、吉神与百事忌日，这一天每一条宜忌所依的《玉匣记》原文，逐条列出。" onUpgrade={onUpgrade} cta={cta} />
    </section>
  );
  if (!member || error instanceof AlmanacLocked) return lock;
  const judged = data?.judged ?? null;
  return (
    <section className={`alm-basis ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
      {judged && ev && (
        <div className={`alm-verdict ${judged.level === '忌' ? 'is-ji' : 'is-yi'}`}>
          <p className="alm-verdict-head">
            为什么{eventLabel(ev)}{judged.level === '忌' ? '不宜' : `是${judged.level}`}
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
      {data ? (
        <dl className="alm-rows">
          {data.rows.map((r) => (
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
      ) : (
        <p className="alm-wait">{error ? '依据暂时连不上，稍后再试' : '正在查这一天的依据…'}</p>
      )}
    </section>
  );
}

interface Cell extends AlmanacCellData {
  inMonth: boolean;
  day: number;
  weekend: boolean;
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

  // 月历（免费）与所选之事的吉凶（会员），都从服务器取。
  const monthData = useRemote<AlmanacCellData[]>(`month:${month}`, () => fetchMonth(month));
  const eventKey = marking && member ? `${month}:${event}:${couple ? couple.bride + couple.groom : ''}` : null;
  const eventData = useRemote<AlmanacEventAnswer>(eventKey, () => fetchEvent(month, event as EventId, couple));
  const locked = eventData.error instanceof AlmanacLocked;
  useEffect(() => {
    // 服务器说不是会员：退回只看黄历，并请开通。
    if (locked) {
      setEvent('all');
      onUpgrade?.();
    }
  }, [locked]); // eslint-disable-line react-hooks/exhaustive-deps
  const byDate = new Map((eventData.data?.days ?? []).map((d) => [d.date, d]));
  const cells: Cell[] = (monthData.data ?? []).map((c) => {
    const wd = weekday(c.date);
    return { ...c, inMonth: c.date.slice(0, 7) === month, day: Number(c.date.slice(8)), weekend: wd === 0 || wd === 6, judged: marking ? byDate.get(c.date) ?? null : null };
  });
  const sameMonth = (monthData.data?.[10]?.date ?? '').slice(0, 7) === month;
  const eventReady = marking && !eventData.loading && !!eventData.data;
  const good = cells.filter((c) => c.inMonth && c.judged && c.judged.level !== '忌');
  const nextGood = eventReady && !good.length ? eventData.data!.nextGood : null;
  const selJudged = marking ? byDate.get(selected) ?? null : null;
  const yearWarn = marking ? eventData.data?.yearWarn ?? [] : [];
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
          <p className="alm-kicker">许真君《玉匣记》 · 14 项</p>
          <h2>黄历 · 单书版</h2>
        </div>
        {onClose && <button type="button" className="alm-close" onClick={onClose} aria-label="关闭">✕</button>}
      </header>

      <div className="alm-pick">
        <p className="alm-label"><b>要看什么事？{!member && <span className="alm-member-tag">会员</span>}</b>选一件要办的事，日历上就标出宜办的好日子；只看黄历，就看每天的宜忌。</p>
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
        {!native() && (
          <p className="alm-compare">
            这里按《玉匣记》单书判断，和八书综合的结果可能不同。
            {event === 'jiaqu' && '链接不带生肖，请在问卦黄历重新核对双方生肖。'}
            {event === 'dongtu' && '问卦黄历将「破土动工」和「室内装修」分开。链接打开「破土动工」，装修请改选「室内装修」。'}
            <a className="alm-compare-link" href={event === 'all'
              ? `/huangli/app/#/today?d=${selected}`
              : `/huangli/app/#/pick?e=${event}&m=${selected.slice(0, 7)}&d=${selected}`}>
              去问卦黄历看 {selected} ›
            </a>
          </p>
        )}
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
          <p className={`alm-calnote ${eventReady && !good.length ? 'is-empty' : ''}`}>
            {!marking ? (needCouple ? '选好双方生肖，日历上就标出婚嫁吉日' : '绿点为黄道日，红点为百事忌日') : !eventReady ? (
              eventData.error ? '择日暂时连不上，稍后再试' : <>正在为{eventLabel(event)}择日…</>
            ) : good.length ? (
              <>本月宜{eventLabel(event)} <b>{good.length}</b> 天，绿色为吉</>
            ) : (
              <>
                本月没有宜{eventLabel(event)}的日子
                {nextGood ? <button type="button" onClick={() => goDate(nextGood)}>最近是{Number(nextGood.slice(5, 7))}月{Number(nextGood.slice(8))}日 ›</button> : '，往后一年也没有'}
              </>
            )}
          </p>
          <div className={`alm-grid ${marking ? 'is-marking' : ''} ${sameMonth && (!marking || eventReady) ? '' : 'is-loading'}`} role="grid" aria-busy={!sameMonth}>
            {!monthData.data && <p className="alm-wait alm-grid-wait">{monthData.error ? '日历暂时连不上，稍后再试' : '正在排这个月…'}</p>}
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
                const f = c.judged!;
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
        <AlmanacBasis date={selected} event={event} couple={couple} member={member} onUpgrade={onUpgrade} cta={cta} />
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
