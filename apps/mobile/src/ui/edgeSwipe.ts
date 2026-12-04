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
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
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
