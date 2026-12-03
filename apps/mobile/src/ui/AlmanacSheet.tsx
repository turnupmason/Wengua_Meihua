/**
 * 今日宜忌与选吉日（2026-12-03，用户定：加入玉匣记，让人每天都用；婚嫁择日要放）。
 * 规则与原文在 domain/yuxiaji.ts；这里只排版。吉为绿色，忌为红色。
 */
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { EVENT_LIST, YUXIAJI_SOURCE, ZODIAC, goodDays, marriageYear, today, ymd, type EventId, type Judged } from '../domain/yuxiaji';
import '../almanac.css';

const WEEK = '日一二三四五六';
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const solarLabel = (date: string) => {
  const d = new Date(`${date}T12:00:00`);
  return `${d.getMonth() + 1}月${d.getDate()}日 · 周${WEEK[d.getDay()]}`;
};

/** 首页上的一行：今日宜什么、忌什么。 */
export function AlmanacStrip({ onOpen }: { onOpen: () => void }) {
  const t = useMemo(() => today(ymd(new Date())), []);
  const yi = t.yi.slice(0, 3).map((r) => r.label.slice(0, 2));
  const ji = t.ji.slice(0, 2).map((r) => r.label.slice(0, 2));
  return (
    <button type="button" className="followup-strip alm-strip" onClick={onOpen} aria-haspopup="dialog">
      <b>今日宜忌</b>
      <span>
        {t.facts.ganzhi}日 · {t.facts.jianchu}日
        {yi.length ? <em className="is-yi"> 宜{yi.join('、')}</em> : <em> 诸事平平</em>}
        {ji.length > 0 && <em className="is-ji"> 忌{ji.join('、')}</em>}
      </span>
      <i aria-hidden="true">›</i>
    </button>
  );
}

function DayCard({ j, open, onToggle }: { j: Judged; open: boolean; onToggle: () => void }) {
  return (
    <li className={`alm-day ${open ? 'is-open' : ''}`}>
      <button type="button" onClick={onToggle}>
        <span className="alm-day-date">
          <b>{solarLabel(j.date)}</b>
          <small>
            农历{j.facts.lunarLabel} · {j.facts.ganzhi}日 · {j.facts.jianchu}日
          </small>
        </span>
        <span className={`alm-tag ${j.level === '上吉' ? 'is-top' : 'is-yi'}`}>{j.level}</span>
      </button>
      {open && (
        <div className="alm-day-why">
          {j.reasons.map((r) => (
            <p key={r} className="alm-why-yi">✓ {r}</p>
          ))}
          {j.cautions.map((r) => (
            <p key={r} className="alm-why-note">· {r}</p>
          ))}
        </div>
      )}
    </li>
  );
}

export function AlmanacSheet({ onClose, start = 'today' }: { onClose: () => void; start?: 'today' | 'pick' }) {
  const [tab, setTab] = useState<'today' | 'pick'>(start);
  const [date, setDate] = useState(() => ymd(new Date()));
  const t = useMemo(() => today(date), [date]);
  const [event, setEvent] = useState<EventId>('jiaqu');
  const [bride, setBride] = useState('');
  const [groom, setGroom] = useState('');
  const [openDay, setOpenDay] = useState<string | null>(null);
  const from = ymd(new Date());
  const span = event === 'jiaqu' ? 365 : 90;
  const couple = bride && groom ? { bride, groom } : undefined;
  const days = useMemo(() => (event === 'jiaqu' && !couple ? [] : goodDays(event, from, span, couple)), [event, bride, groom, from]); // eslint-disable-line react-hooks/exhaustive-deps
  const yearWarn = useMemo(() => {
    if (!couple) return [];
    const years = [...new Set([from, addDays(from, 180), addDays(from, 364)].map((d) => today(d).facts.yearZhi))];
    return years.flatMap((y) => marriageYear(y, couple));
  }, [bride, groom]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = t.facts;

  return createPortal(
    <div className="alm-backdrop" onClick={onClose}>
      <section className="alm" role="dialog" aria-modal="true" aria-label="今日宜忌" onClick={(e) => e.stopPropagation()}>
        <header className="alm-head">
          <div className="alm-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'today'} className={tab === 'today' ? 'on' : ''} onClick={() => setTab('today')}>今日宜忌</button>
            <button type="button" role="tab" aria-selected={tab === 'pick'} className={tab === 'pick' ? 'on' : ''} onClick={() => setTab('pick')}>选个好日子</button>
          </div>
          <button type="button" className="alm-close" onClick={onClose} aria-label="关闭">✕</button>
        </header>

        {tab === 'today' ? (
          <div className="alm-body">
            <div className="alm-date">
              <button type="button" onClick={() => setDate(addDays(date, -1))} aria-label="前一天">‹</button>
              <div>
                <b>{solarLabel(date)}</b>
                <small>
                  农历{f.lunarLabel} · {f.yearGan}{f.yearZhi}年 {f.monthZhi}月 · <em>{f.ganzhi}日</em>
                </small>
              </div>
              <button type="button" onClick={() => setDate(addDays(date, 1))} aria-label="后一天">›</button>
            </div>
            {date !== from && (
              <button type="button" className="alm-back" onClick={() => setDate(from)}>回到今天</button>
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
                  {t.facts.zhi === '亥' && <span className="alm-chip is-ji">嫁娶</span>}
                  {t.qifu.verdict === '凶' && <span className="alm-chip is-ji">祈福还愿</span>}
                  {!t.warnings.length && !t.ji.length && t.facts.zhi !== '亥' && t.qifu.verdict !== '凶' && <span className="alm-none">无特别所忌</span>}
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
            <button type="button" className="alm-cta" onClick={() => setTab('pick')}>有事要办？选个好日子 →</button>
          </div>
        ) : (
          <div className="alm-body">
            <p className="alm-label">要办什么事</p>
            <div className="alm-events">
              {EVENT_LIST.map((e) => (
                <button key={e.id} type="button" className={e.id === event ? 'on' : ''} onClick={() => { setEvent(e.id); setOpenDay(null); }}>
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
                <p className="alm-src">婚嫁按女命行嫁大利月、当梁勾绞、亥不嫁娶、男女本命冲穿与九星等推算。</p>
              </div>
            )}
            {yearWarn.map((w) => <p key={w} className="alm-warnline">⚠ {w}</p>)}
            {event === 'jiaqu' && !couple ? (
              <p className="alm-none big">选好双方生肖，就能看到未来一年里合适的日子。</p>
            ) : (
              <>
                <p className="alm-label">未来 {span} 天里的好日子 · 共 {days.length} 天</p>
                {days.length ? (
                  <ul className="alm-days">
                    {days.map((j) => (
                      <DayCard key={j.date} j={j} open={openDay === j.date} onToggle={() => setOpenDay(openDay === j.date ? null : j.date)} />
                    ))}
                  </ul>
                ) : (
                  <p className="alm-none big">这段时间按玉匣记没有合适的日子，可以往后再看。</p>
                )}
              </>
            )}
          </div>
        )}
        <footer className="alm-foot">
          出处：<a href={YUXIAJI_SOURCE.url} target="_blank" rel="noopener noreferrer">{YUXIAJI_SOURCE.title}</a>（维基文库）。月份按节气月建，择日为传统民俗参考。
        </footer>
      </section>
    </div>,
    document.body,
  );
}
