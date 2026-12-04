/**
 * 新手引导（2026-12-03 第四版，用户真机试用后定）：以「求职录用」为例，一步一步带着做一次——
 * 首页「开始问卦」→ 事业工作 → 求职录用 → 核对 → 起卦 → 卦笺上的三卦、体用、简断。一次只亮一处，
 * 要点的那一步点了才往下走；只解释的那几步有「下一步」。说明卡贴在屏幕另一头，不挡住要点的地方。
 * 可跳过；「设置 · 重看新手引导」从头再来。只记在本机。只在 iPhone App 里出现（网页有首页讲解）。
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { Strings } from '../domain/i18n';

export type TourStepId = 'start' | 'domain' | 'entry' | 'confirm' | 'cast' | 'guas' | 'tiyong' | 'brief';

interface Step {
  id: TourStepId;
  /** What to light: every match of these selectors, as one box. */
  anchor: string[];
  /** When the first anchor is not there (another field opened, say), light this instead. */
  fallback?: string;
  /** A step done by tapping: it moves on when this selector appears (or the test holds). */
  until?: string | (() => boolean);
  /** Shown only once this is on screen. */
  when?: string;
  /** The first step of a part: 上一步 does not go back across it. */
  starts?: boolean;
}

export const TOUR: readonly Step[] = [
  { id: 'start', anchor: ['.dark-cta'], until: () => document.body.classList.contains('in-flow'), starts: true },
  { id: 'domain', anchor: ['.flow-page [data-tour="career"]'], until: '.flow-page .fold-body' },
  { id: 'entry', anchor: ['.flow-page [data-tour="career.interview"]'], fallback: '.flow-page .fold-body', until: '.flow-confirm' },
  { id: 'confirm', anchor: ['.flow-confirm .chosen-question', '.flow-confirm .cast-row'], when: '.flow-confirm' },
  // Moves on when a cast is made (tour.cast(), from the app).
  { id: 'cast', anchor: ['.flow-confirm .enter-row'], until: () => false },
  { id: 'guas', anchor: ['.jian-guas'], when: '.jian-page', starts: true },
  { id: 'tiyong', anchor: ['.jian-tiyong'], when: '.jian-page' },
  { id: 'brief', anchor: ['.jian-brief'], when: '.jian-page' },
];

const KEY = 'wengua.tour.v2';
type State = { step: number; done: boolean };
const listeners = new Set<() => void>();
function load(): State {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null;
    if (v && Number.isInteger(v.step)) return { step: Math.max(0, Math.min(TOUR.length - 1, v.step)), done: !!v.done };
  } catch {
    /* fresh */
  }
  return { step: 0, done: false };
}
let state = load();
function save(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* this session only */
  }
  listeners.forEach((l) => l());
}

export const tour = {
  go: (step: number) => save(step >= TOUR.length ? { step: TOUR.length - 1, done: true } : { step: Math.max(0, step), done: false }),
  next: () => tour.go(state.step + 1),
  prev: () => tour.go(state.step - 1),
  end: () => save({ ...state, done: true }),
  /** A cast was made: the 起卦 step is done. */
  cast: () => {
    if (!state.done && TOUR[state.step]?.id === 'cast') tour.next();
  },
  /**
   * The 起卦 step could not cast (today's free readings are used up, the membership sheet opens instead):
   * the rest of the walk-through needs a cast, so it ends here rather than asking to cast again and again.
   */
  blocked: () => {
    if (!state.done && TOUR[state.step]?.id === 'cast') tour.end();
  },
  /** Whether the next cast is the walk-through's own (2026-12-04: it does not use the day's free cast). */
  atCast: () => !state.done && TOUR[state.step]?.id === 'cast',
  /** 重看新手引导 */
  reset: () => save({ step: 0, done: false }),
  active: () => !state.done,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  snapshot: () => state,
};

type Rect = { left: number; top: number; width: number; height: number };

/** One box around every match of the anchors, if any is on screen and on top. */
function lit(step: Step): Rect | null {
  const pick = (sels: string[]) => sels.flatMap((s) => [...document.querySelectorAll<HTMLElement>(s)]);
  let els = pick(step.anchor);
  if (!els.length && step.fallback) els = pick([step.fallback]);
  const rects = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2);
  if (!rects.length) return null;
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  // What it lights must be what is on top there (not under a sheet or another page).
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const under = document.elementsFromPoint?.(cx, cy).find((e) => !e.closest('.tour-layer'));
  if (under && !els.some((e) => e.contains(under) || under.contains(e))) return null;
  if (bottom < 0 || top > window.innerHeight) return null;
  return { left, top, width: right - left, height: bottom - top };
}

const PAD = 8;
const same = (a: Rect, b: Rect) => Math.abs(a.left - b.left) < 1.5 && Math.abs(a.top - b.top) < 1.5 && Math.abs(a.width - b.width) < 1.5 && Math.abs(a.height - b.height) < 1.5;

export function Tour({ t }: { t: Strings }) {
  const s = useSyncExternalStore(tour.subscribe, tour.snapshot, tour.snapshot);
  const step = TOUR[s.step];
  const [box, setBox] = useState<Rect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(200);
  const seen = useRef<Rect | null>(null);

  // Follow the lit thing (trays rise, sheets slide), and move on when a tap-step is done.
  useEffect(() => {
    if (s.done || !step) return;
    const at = s.step;
    const tick = () => {
      // A timer left over from a step already passed does nothing (it would skip the next one).
      if (tour.snapshot().step !== at || tour.snapshot().done) return;
      if (step.until) {
        const doneNow = typeof step.until === 'string' ? !!document.querySelector(step.until) : step.until();
        if (doneNow) return tour.next();
      }
      const ready = !step.when || !!document.querySelector(step.when);
      const r = ready ? lit(step) : null;
      // Shown only once the thing has stopped moving (trays rise, sheets slide in).
      const p = seen.current;
      seen.current = r;
      const still = !!r && !!p && same(p, r);
      setBox((b) => (!r ? null : !still ? (b && same(b, r) ? b : null) : b && same(b, r) ? b : r));
    };
    seen.current = null;
    tick();
    const id = window.setInterval(tick, 120);
    window.addEventListener('resize', tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', tick);
    };
  }, [s.done, s.step, step]);
  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight);
  });

  if (s.done || !step || !box || typeof document === 'undefined') return null;
  const copy = t.tour[step.id];
  const waits = !!step.until;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const hole = { left: box.left - PAD, top: box.top - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 };
  // The card sits at the far end of the screen from what is lit, so it never covers what to tap next.
  const atTop = hole.top + hole.height / 2 > vh / 2;
  const w = Math.min(380, vw - 24);
  const left = (vw - w) / 2;
  const top = atTop ? 'calc(var(--safe-t) + 12px)' : undefined;
  const bottom = atTop ? undefined : 'calc(var(--safe-b) + 14px)';
  void cardH;
  const first = !!step.starts;
  const last = s.step === TOUR.length - 1;
  const n = TOUR.length;
  return createPortal(
    <div className={`tour-layer ${waits ? 'is-tap' : ''}`} role="dialog" aria-modal={!waits} aria-label={t.tourLabel}>
      {/* Steps that only explain hold the screen still; steps that ask for a tap leave it open. */}
      {!waits && <div className="tour-block" />}
      <div className="tour-hole" style={hole} />
      <section ref={card} className="tour-card is-pinned" style={{ left, width: w, top, bottom }}>
        <p className="tour-count">
          {t.tourKicker} · {s.step + 1} / {n}
        </p>
        <h3>{copy.title}</h3>
        <p className="tour-text">{copy.text}</p>
        <div className="tour-foot">
          <button type="button" className="tour-skip" onClick={() => tour.end()}>
            {t.tourSkip}
          </button>
          <span className="tour-nav">
            {!first && !waits && !TOUR[s.step - 1]?.until && (
              <button type="button" className="tour-prev" onClick={() => tour.prev()}>
                {t.introPrev}
              </button>
            )}
            {waits ? (
              <span className="tour-wait">{t.tourTapLit}</span>
            ) : (
              <button type="button" className="tour-next" onClick={() => (last ? tour.end() : tour.next())}>
                {last ? t.tourDone : t.introNext}
              </button>
            )}
          </span>
        </div>
      </section>
    </div>,
    document.body,
  );
}
