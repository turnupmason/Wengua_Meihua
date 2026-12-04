/**
 * 从屏幕左边缘向右滑返回（2026-12-03 藏经阁；2026-12-04 用户：任何界面从左向右滑都可以返回）。
 *
 * One listener for the whole app. Every page or sheet that can go back registers its back action
 * while it is open (useBackLayer); a touch that starts at the left edge and moves right far enough
 * (more across than down) runs the action of the topmost one, once. "Topmost" is the highest level,
 * then the latest opened:
 *   1 — a place (黄历 / 藏经阁 / 问事录) or a step of asking, or the reading itself
 *   2 — a page over it (一条记录, 一卦, 我的, 研习, 介绍)
 *   3 — 设置 over 我的;  4 — 个人资料 over 设置
 *   5 — a sheet or popup (会员, 笔记, 出处 …)
 * A page that is closing (inside Exit's is-closing) no longer counts.
 */
import { createContext, useContext, useEffect, useRef } from 'react';

interface Layer {
  id: number;
  level: number;
  back: () => void;
}

const layers: Layer[] = [];
let seq = 0;
let installed = false;

/*
 * 网页版的浏览器后退（2026-12-04 走查：读完一卦按后退，整个 App 退回官网首页）。
 * While any way back is open, the browser history holds one extra entry for the same address; the
 * browser's back button (or a phone browser's back gesture) pops it, and that runs the topmost way
 * back here, exactly as the edge swipe does, then sets a new entry if more remain. Closing the last
 * one in the app itself takes the extra entry away again, so one press of back never does nothing.
 * Only on the web (enableBrowserBack); the iOS app has no browser history.
 */
let browserBack = false;
let armed = false;
let skipPop = 0;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
const MARK = 'wenguaBack';

function syncHistory() {
  if (!browserBack || syncTimer) return;
  // After the commit: a page that replaces another removes one layer and adds the next in one go.
  syncTimer = setTimeout(() => {
    syncTimer = null;
    const want = layers.length > 0;
    if (want && !armed) {
      window.history.pushState({ ...(window.history.state ?? {}), [MARK]: true }, '', window.location.href);
      armed = true;
    } else if (!want && armed) {
      armed = false;
      if (window.history.state?.[MARK]) {
        skipPop++;
        window.history.back();
      }
    }
  }, 0);
}

/** 网页版: let the browser's back button close pages and sheets (see above). */
export function enableBrowserBack() {
  if (browserBack || typeof window === 'undefined') return;
  browserBack = true;
  window.addEventListener('popstate', () => {
    if (skipPop > 0) {
      skipPop--;
      return;
    }
    if (!armed) return;
    armed = false;
    topLayer()?.back();
    syncHistory();
  });
  syncHistory();
}

/** Set by Exit around a page that is on its way out. */
export const ClosingContext = createContext(false);

const EDGE = 30;

function topLayer(): Layer | null {
  let top: Layer | null = null;
  for (const l of layers) if (!top || l.level > top.level || (l.level === top.level && l.id > top.id)) top = l;
  return top;
}

function install() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  let start: { x: number; y: number; t: number } | null = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      const p = e.touches[0];
      start = p && e.touches.length === 1 && p.clientX <= EDGE && layers.length ? { x: p.clientX, y: p.clientY, t: Date.now() } : null;
    },
    { passive: true, capture: true },
  );
  document.addEventListener(
    'touchend',
    (e) => {
      const s = start;
      start = null;
      const p = e.changedTouches[0];
      if (!s || !p) return;
      const dx = p.clientX - s.x;
      const dy = Math.abs(p.clientY - s.y);
      // Far enough, or a quick flick.
      const far = dx > 70 || (dx > 40 && Date.now() - s.t < 260);
      if (far && dy < dx * 0.7) topLayer()?.back();
    },
    { passive: true, capture: true },
  );
  document.addEventListener('touchcancel', () => (start = null), { passive: true, capture: true });
  // 大屏 (走查 2026-12-04): Esc closes the topmost sheet or popup (会员, 黄历择日, 重复问事 …). Pages
  // that close on Esc themselves (卦笺, 研习) mark the key as handled first.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const top = topLayer();
    if (top && top.level >= 5) {
      e.preventDefault();
      top.back();
    }
  });
}

/** Registers `onBack` as a way back while `active` (and not closing). */
export function useBackLayer(onBack: () => void, level = 2, active = true) {
  const back = useRef(onBack);
  back.current = onBack;
  const closing = useContext(ClosingContext);
  const on = active && !closing;
  useEffect(() => {
    if (!on) return;
    install();
    const layer: Layer = { id: ++seq, level, back: () => back.current() };
    layers.push(layer);
    syncHistory();
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
      syncHistory();
    };
  }, [on, level]);
}

/**
 * The older form, kept for pages that spread its result on their root: registers a level-2 layer
 * (or the level given) and returns nothing to spread.
 */
export function useEdgeSwipeBack(onBack: () => void, level = 2): Record<string, never> {
  useBackLayer(onBack, level);
  return {};
}

/** Tests: forget every layer. */
export function resetBackLayers() {
  layers.length = 0;
  armed = false;
  skipPop = 0;
}

/** Tests: the topmost layer's action, as a swipe would run it. */
export function swipeBack(): boolean {
  const top = topLayer();
  top?.back();
  return !!top;
}

/** The same as a component, for a sheet written inline: <BackLayer onBack={close} />. */
export function BackLayer({ onBack, level = 5 }: { onBack: () => void; level?: number }): null {
  useBackLayer(onBack, level);
  return null;
}
