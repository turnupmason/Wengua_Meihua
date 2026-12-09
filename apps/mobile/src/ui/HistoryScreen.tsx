import { otherTimeZone, recordWhen } from './timeText';
import { useEffect, useRef, useState } from 'react';
import { shownQuestion } from '../domain/questionCatalog';
import { STRINGS } from '../domain/i18n';
import type { CastRecord } from '../domain/cast';
import type { History } from '../domain/history';
import type { Journal } from '../domain/journal';
import { RecordDetail } from './RecordDetail';
import '../records.css';
import { isAsking, localDay, timingOf, type Followups } from '../domain/followup';
import { CoachTip, coach } from './coach';
import { placeStore } from './placeStore';
import { MEIHUA_OPEN } from '../domain/launch';
import { recordsHtml, recordsText } from '../domain/exportRecords';
import { downloadText, exportFonts, nativeExport, printHtml, sharePdf, shareText } from './exportRecords';
import type { Strings } from '../domain/i18n';
import { hexBits, shortName } from '../domain/hexBits';
import { MiniGua } from './MiniGua';
import { BrandMark } from './BrandMark';
import { usePageScroll } from './scrollTop';

interface Props {
  history: History;
  journal: Journal;
  /** 应期回访 answers. */
  followups: Followups;
  /** Whether the visitor can read a cast's 详断 (its 应期 are part of it). */
  canRead: (castId: string) => boolean;
  /** 应期提醒 is on (the record says it will remind, not only ask in the hall). */
  remindOn?: boolean;
  onFollowup: () => void;
  /** Opens one record's page (from the hall's 回访 card or a reminder). */
  openDetail?: { castId: string; at: number } | null;
  t: Strings;
  onOpen: (r: CastRecord, read?: boolean) => void;
  onBack: () => void;
  active?: boolean;
}

/** A record's 应期 at a glance: answered (应 / 未应 / 难说), due, or nothing to show. */
function followBadge(r: CastRecord, followups: Followups, today: string): 'happened' | 'not' | 'unsure' | 'due' | null {
  const ws = timingOf(r);
  if (!ws.length) return null;
  const answers = followups.answers(r.castId);
  if (ws.some((w) => isAsking(w, today) && !answers[String(w.index)])) return 'due';
  const got = ws.map((w) => answers[String(w.index)]?.outcome).filter(Boolean);
  if (!got.length) return null;
  return got.includes('happened') ? 'happened' : got.every((o) => o === 'not') ? 'not' : 'unsure';
}

const wallOf = (r: CastRecord) => r.localWallClock ?? r.createdAt.slice(0, 16);

/** The records by month, newest first (the list is already newest first). */
function months(items: readonly CastRecord[], lang: 'zh' | 'en') {
  const out: { key: string; label: string; items: CastRecord[] }[] = [];
  const thisYear = new Date().getFullYear();
  for (const r of items) {
    const key = wallOf(r).slice(0, 7);
    let g = out.find((x) => x.key === key);
    if (!g) {
      const [y, m] = key.split('-').map(Number);
      const label =
        lang === 'en'
          ? new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', ...(y === thisYear ? {} : { year: 'numeric' }) })
          : `${y === thisYear ? '' : `${y}年`}${m}月`;
      g = { key, label, items: [] };
      out.push(g);
    }
    g.items.push(r);
  }
  return out;
}

/** The day of the first cast kept (2026年11月23日). */
function sinceText(all: readonly CastRecord[], lang: 'zh' | 'en') {
  const first = all.map(wallOf).sort()[0] ?? '';
  const [y, m, d] = first.slice(0, 10).split('-').map(Number);
  if (!y) return '';
  return lang === 'en' ? new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : `${y}年${m}月${d}日`;
}

export function HistoryScreen({ history, journal, followups, canRead, remindOn = false, onFollowup, openDetail = null, t, onOpen, onBack, active = true }: Props) {
  const [writeError, setWriteError] = useState(false);
  const [all, setAll] = useState(() => history.list());
  const [book, setBook] = useState(() => journal.all());
  const [onlySaved, setOnlySaved] = useState(() => Object.keys(journal.all()).length > 0);
  const refresh = () => {
    setAll(history.list());
    setBook(journal.all());
  };
  const changeRecords = (change: () => void) => {
    try {
      change();
      setWriteError(false);
    } catch {
      setWriteError(true);
    }
    refresh();
  };
  // Kept mounted in the hall: re-read when the visitor comes back to 问事录.
  useEffect(() => {
    if (!active) return;
    // 我的 → 问卦记录 opens 全部, 我的 → 我的收藏 opens 收藏.
    const want = placeStore.takeTab();
    if (want) setOnlySaved(want === 'saved');
    // After the panel has slid in, so the slide itself never waits on reading storage.
    const id = window.setTimeout(refresh, 650);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  const items = onlySaved ? all.filter((r) => book[r.castId]) : all;
  const savedCount = all.filter((r) => book[r.castId]).length;
  const lang = t === STRINGS.en ? 'en' : 'zh';
  /** Every cast, newest first, with its question as shown here and its notes. */
  const exportItems = () => {
    const notes = journal.all();
    return history.list().map((r) => ({ record: r, question: r.question ? shownQuestion(r.questionId, r.question, lang) : r.stages.primary.name, notes: notes[r.castId]?.notes ?? [] }));
  };
  const [pdfBusy, setPdfBusy] = useState(false);
  /** 存为 PDF: the laid-out document (iPhone: shared as a PDF file; browser: printed to PDF). */
  const savePdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const html = recordsHtml(exportItems(), lang, new Date(), { fonts: await exportFonts(), pageMargins: !nativeExport() });
      if (!nativeExport()) return printHtml(html);
      const day = new Date();
      const stamp = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      const how = await sharePdf(html, `${lang === 'en' ? 'Wengua' : '问卦·问事录'}-${stamp}.pdf`, t.exportTitle, 'Wengua Labs · wengualabs.com');
      // An app build without the PDF maker still hands over the text.
      if (how === 'unavailable') await shareText(t.exportTitle, recordsText(exportItems(), lang));
    } finally {
      setPdfBusy(false);
    }
  };
  // The record whose ⋯ menu is open.
  const [menu, setMenu] = useState<string | null>(null);
  const [detail, setDetail] = useState<CastRecord | null>(null);
  useEffect(() => {
    if (!active) setDetail(null);
  }, [active]);
  const direct = useRef(false);
  // A record's page opens at the top; back on the list, where it was (2026-12-04).
  const { mark, remember } = usePageScroll(detail?.castId);
  // Back from a record's page, the list slides back in from the left (motion.css).
  const [returning, setReturning] = useState(false);
  // Asked to open one record (回访 card, reminder): straight to its page.
  useEffect(() => {
    if (!openDetail) return;
    const r = history.get(openDetail.castId);
    if (r) {
      setDetail(r);
      direct.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openDetail]);
  const today = localDay(new Date());
  const tally = followups.tally(all.filter((r) => canRead(r.castId)));
  if (detail)
    return (
      <>
      <span ref={mark} hidden />
      <RecordDetail
        key={detail.castId}
        record={detail}
        journal={journal}
        followups={canRead(detail.castId) ? followups : null}
        remindOn={remindOn}
        t={t}
        onOpen={(read) => onOpen(detail, read)}
        onBack={() => {
          setReturning(true);
          setDetail(null);
          // Opened straight from elsewhere (我的 · 最近问卦, a reminder): ← goes back there.
          if (direct.current) {
            direct.current = false;
            onBack();
          }
        }}
        onChanged={() => {
          refresh();
          onFollowup();
        }}
      />
      </>
    );
  return (
    <>
    <span ref={mark} hidden />
    <main className={`screen history-screen${returning ? ' is-returning' : ''}`}>
      {/* ← and the two lists on one row (the place tab above already says 问事录), so the first record
          comes up sooner under the desk. */}
      <header className="screen-head history-head">
        <button className="icon-btn top-back" onClick={onBack} aria-label={t.back}>
          ←
        </button>
        <h2 className="history-title">{t.history}</h2>
        <div className="mode-switch history-tabs" role="tablist">
          <button role="tab" aria-selected={!onlySaved} onClick={() => setOnlySaved(false)}>
            {t.bookAll} {all.length}
          </button>
          <button role="tab" aria-selected={onlySaved} onClick={() => setOnlySaved(true)}>
            {t.bookSaved} {savedCount}
          </button>
        </div>
        <span className="history-head-pad" />
      </header>
      {/* One line on top, so the first record shows early; storage and export are with 记录管理 below. */}
      {/* 一张概览：记了几卦、从哪天起、收藏与回访；底下一句说明。 */}
      {all.length > 0 && (
        <section className="hs-summary">
          <span className="hs-summary-mark" aria-hidden="true">
            <BrandMark />
          </span>
          <div className="hs-summary-main">
            <p className="hs-summary-big">
              <b>{onlySaved ? savedCount : all.length}</b>
              <span>{onlySaved ? t.historySumSaved : t.historySumAll}</span>
            </p>
            <p className="hs-summary-since">{t.historySince(sinceText(all, lang))}</p>
          </div>
          <dl className="hs-summary-stats">
            <div>
              <dt>{t.bookSaved}</dt>
              <dd>{savedCount}</dd>
            </div>
            <div>
              <dt>{t.historySumNotes}</dt>
              <dd>{all.filter((r) => (book[r.castId]?.notes.length ?? 0) > 0).length}</dd>
            </div>
            <div>
              <dt>{t.historySumAnswered}</dt>
              <dd>{tally.happened + tally.not + tally.unsure}</dd>
            </div>
          </dl>
        </section>
      )}
      <p className="history-explain">{onlySaved ? t.historyExplainSaved : t.historyLead}</p>
      {tally.happened + tally.not + tally.unsure > 0 && <p className="history-tally">{t.fuTally(tally.happened, tally.not, tally.unsure)}</p>}
      {active && all.length > 0 && <CoachTip id="records" t={t} text={t.coachRecords} anchor=".place-panel.is-on .history-main" below />}
      {writeError && <p className="error" role="alert">{t.storageWriteFailed}</p>}
      {items.length === 0 ? (
        // 空的时候：一个卦符、一句话、一个去问事的按钮（2026-12-03，不再只有一行灰字）。
        <div className="history-empty">
          <span className="history-empty-mark" aria-hidden="true">
            {onlySaved ? '䷀' : '䷁'}
          </span>
          <p className="muted center">{onlySaved ? t.bookEmpty : t.emptyHistory}</p>
          <p className="history-empty-hint">{onlySaved ? t.historyEmptySavedHint : t.historyEmptyHint}</p>
          {!onlySaved && MEIHUA_OPEN && (
            <button type="button" className="history-empty-go" onClick={onBack}>
              {t.historyEmptyGo}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 2026-12-03 第三版（用户：太素了）：按月分组；每卦左边是画出来的本卦（动爻朱红）和卦名，右边是所问、断语、
              三卦与收藏、回访、笔记。 */}
          {months(items, lang).map((g) => (
            <section key={g.key} className="hs-month">
              <h3 className="hs-month-head">
                <span>{g.label}</span>
                <small>{t.historyMonthCount(g.items.length)}</small>
              </h3>
              <ul className="history-list">
                {g.items.map((r) => {
                  const b = canRead(r.castId) ? followBadge(r, followups, today) : null;
                  const notes = book[r.castId]?.notes ?? [];
                  const note = notes[notes.length - 1]?.text;
                  return (
                    <li key={r.castId}>
                      <button
                        className="history-main"
                        onClick={() => {
                          coach.done('records');
                          setMenu(null);
                          direct.current = false;
                          setReturning(false);
                          remember();
                          setDetail(r);
                        }}
                      >
                        <span className="hs-gua" aria-hidden="true">
                          <MiniGua bits={hexBits(r.stages.primary.id)} moving={r.movingLine} />
                          <small>{shortName(r.stages.primary.name)}</small>
                        </span>
                        <span className="history-body">
                          <span className="history-top">
                            <span className="history-q">{r.question ? shownQuestion(r.questionId, r.question, lang) : r.stages.primary.name}</span>
                            <time className="history-when" dateTime={r.localWallClock ?? r.createdAt}>
                              {recordWhen(r.localWallClock ?? r.createdAt.slice(0, 16), lang)}
                            </time>
                          </span>
                          {r.judgment?.state === 'ready' && r.judgment.title && <span className="history-verdict">{r.judgment.title}</span>}
                          <span className="history-meta">
                            {r.stages.primary.name} → {r.stages.mutual.name} → {r.stages.changed.name}
                            {otherTimeZone(r.timeZone) && ` · ${r.timeZone}`}
                          </span>
                          {(book[r.castId] || b) && (
                            <span className="hs-tags">
                              {book[r.castId] && <span className="hs-tag is-saved">{t.savedToBook}</span>}
                              {b && <span className={`history-follow is-${b}`}>{t.fuBadge[b]}</span>}
                            </span>
                          )}
                          {note && <span className="hs-note">{note}</span>}
                        </span>
                      </button>
                      {/* 删除 is in the card's menu (it still asks first). */}
                      <button
                        type="button"
                        className="history-more"
                        aria-label={t.moreActions}
                        aria-expanded={menu === r.castId}
                        onClick={() => setMenu((m) => (m === r.castId ? null : r.castId))}
                      >
                        ⋯
                      </button>
                      {menu === r.castId && (
                        <div className="history-menu" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            className="history-delete"
                            onClick={() => {
                              setMenu(null);
                              if (confirm(t.confirmDelete)) {
                                changeRecords(() => {
                                  history.remove(r.castId);
                                  journal.remove(r.castId);
                                  followups.remove(r.castId);
                                });
                                onFollowup();
                              }
                            }}
                          >
                            {t.delete}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <section className="history-manage-box">
          <h3 className="history-manage">{t.historyManage}</h3>
          <p className="privacy">{t.privacy} {t.localHistoryRisk}</p>
          <div className="btn-row">
            {/* 导出（2026-12-03 用户：不用 JSON）：iPhone 上交给系统分享，网页上存 PDF 或下载文字。 */}
            <button className="ghost-btn" disabled={!all.length || pdfBusy} onClick={() => void savePdf()}>
              {t.exportPdf}
            </button>
            {nativeExport() ? (
              <button className="ghost-btn" disabled={!all.length} onClick={() => void shareText(t.exportTitle, recordsText(exportItems(), lang))}>
                {t.exportShareText}
              </button>
            ) : (
              <button className="ghost-btn" disabled={!all.length} onClick={() => downloadText(`wengua-${new Date().toISOString().slice(0, 10)}.txt`, recordsText(exportItems(), lang))}>
                {t.exportText}
              </button>
            )}
            <button
              className="ghost-btn danger"
              onClick={() => {
                if (confirm(t.confirmDeleteAll)) {
                  changeRecords(() => {
                    history.clear();
                    journal.clear();
                    followups.clear();
                  });
                  onFollowup();
                }
              }}
            >
              {t.deleteAll}
            </button>
          </div>
          </section>
        </>
      )}
    </main>
    </>
  );
}
