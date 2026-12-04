/**
 * 今日一卦 in the hall: one slim line under the top bar, all day (dimmer once opened); the card shows
 * the hexagram, its 卦辞 and 象 in plain words, and the moving line, to think on — no question, no
 * prediction, not counted.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Strings } from '../domain/i18n';
import { HexagramSVG } from './HexagramSVG';
import { Exit } from './Exit';
import { BackLayer } from './edgeSwipe';

export interface DailyView {
  id: number;
  name: string;
  theme: string;
  bits: readonly number[];
  text: string;
  vernacular: string;
  imageVernacular: string;
  movingLine: number;
  line: { label: string; text: string; vernacular: string };
  timeLabel: string;
  /** Already opened today (the line stays, a little dimmer). */
  seen: boolean;
  onSeen: () => void;
  /** Its page in 藏经阁. */
  onRead: () => void;
}

/** `tile`: the square on 首页 under 开始问卦 (2026-12-03), with the hexagram drawn small. */
export function DailyCard({ t, daily, tile = false }: { t: Strings; daily: DailyView | null; tile?: boolean }) {
  const [open, setOpen] = useState(false);
  // 首页的方块在今日一卦算好之前先占着位置，黄历不会先跑到左边（2026-12-03 用户的反馈）。
  if (!daily)
    return tile ? (
      <div className="today-tile today-daily is-waiting" aria-busy="true">
        <small>{t.dailyKicker}</small>
        <span className="today-bars" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <i key={i} />
          ))}
        </span>
        <span className="today-wait" aria-hidden="true" />
        <span className="today-wait is-short" aria-hidden="true" />
      </div>
    ) : null;
  const close = () => {
    setOpen(false);
    daily.onSeen();
  };
  return (
    <>
      {/* Stays all day (2026-12-02, the user's direction): opened, it can be read again. */}
      {tile ? (
        <button type="button" className="today-tile today-daily" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <small>{t.dailyKicker}</small>
          <span className="today-bars" aria-hidden="true">
            {[5, 4, 3, 2, 1, 0].map((i) => (
              <i key={i} className={`${daily.bits[i] === 1 ? '' : 'yin'}${daily.movingLine === i + 1 ? ' mv' : ''}`.trim() || undefined} />
            ))}
          </span>
          <b>{daily.name}</b>
          {daily.theme && <span className="today-sub">{daily.theme}</span>}
        </button>
      ) : (
        <button type="button" className={`followup-strip daily-strip${daily.seen ? ' is-seen' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <b>{t.dailyKicker}</b>
          <span>{daily.name}</span>
          <em aria-hidden="true">›</em>
        </button>
      )}
      {createPortal(
        <Exit show={open}>
          {open && (
          <div className="sheet-backdrop followup-backdrop" onClick={close}>
            <BackLayer onBack={close} />
            <section className="followup-pop daily-pop is-brand" role="dialog" aria-modal="true" aria-label={t.dailyKicker} onClick={(e) => e.stopPropagation()}>
              <p className="fu-kicker">
                <b>{t.dailyKicker}</b>
                <span>{daily.timeLabel}</span>
              </p>
              <div className="daily-head">
                <HexagramSVG bits={daily.bits} hexagramId={daily.id} title={daily.name} movingLine={daily.movingLine} width={64} />
                <div>
                  <h3>{daily.name}</h3>
                  {daily.theme && <p className="daily-theme">{daily.theme}</p>}
                </div>
              </div>
              <div className="daily-body">
                <p className="daily-classic" lang="zh">{daily.text}</p>
                <p lang="zh">{daily.vernacular}</p>
                <p className="daily-line" lang="zh">
                  <b>{daily.line.label}</b>
                  {daily.line.text}
                </p>
                <p lang="zh">{daily.line.vernacular}</p>
              </div>
              <p className="fu-foot">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    daily.onRead();
                  }}
                >
                  {t.dailyRead}
                </button>
                <button type="button" className="daily-ok" onClick={close}>
                  {t.coachOk}
                </button>
              </p>
            </section>
          </div>
          )}
        </Exit>,
        document.body,
      )}
    </>
  );
}
