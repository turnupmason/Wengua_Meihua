/**
 * 从屏幕左边缘向右滑返回（2026-12-03，用户要求藏经阁能像 iPhone 一样右滑回去）。
 * Spread the returned handlers on a page's root: a touch that starts within 28px of the left edge and
 * moves right far enough (more across than down) calls `onBack` once.
 */
import { useRef, type TouchEvent } from 'react';

export function useEdgeSwipeBack(onBack: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const back = useRef(onBack);
  back.current = onBack;
  return {
    onTouchStart: (e: TouchEvent) => {
      const p = e.touches[0];
      start.current = p && e.touches.length === 1 && p.clientX <= 28 ? { x: p.clientX, y: p.clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const s = start.current;
      start.current = null;
      const p = e.changedTouches[0];
      if (!s || !p) return;
      const dx = p.clientX - s.x;
      const dy = Math.abs(p.clientY - s.y);
      if (dx > 64 && dy < dx * 0.6) back.current();
    },
    onTouchCancel: () => {
      start.current = null;
    },
  };
}
