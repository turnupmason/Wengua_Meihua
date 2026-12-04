/**
 * 进页面从顶头开始（2026-12-04 用户：问事录往下滑后点一卦，新界面不是顶头；界面退出再进去要恢复顶头）。
 * The pages inside 黄历 / 藏经阁 / 问事录 scroll in their panel, not the window, so a page opened from
 * half way down a list would open half way down too. These helpers find what scrolls and move it.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';

/** The nearest ancestor that scrolls (else the document). */
export function scrollParent(el: Element | null): HTMLElement | null {
  for (let e = el?.parentElement ?? null; e; e = e.parentElement) {
    const y = getComputedStyle(e).overflowY;
    if ((y === 'auto' || y === 'scroll') && e.scrollHeight > e.clientHeight) return e;
  }
  return (document.scrollingElement as HTMLElement | null) ?? null;
}

/**
 * For a list that opens a page in its place: the page opens at the top, and back on the list it is
 * where it was. Put the returned ref on an element rendered in both (a hidden marker), call
 * `remember()` just before opening a page, and pass whether a page is open.
 */
export function usePageScroll(open: unknown): { mark: RefObject<HTMLSpanElement | null>; remember: () => void } {
  const mark = useRef<HTMLSpanElement | null>(null);
  const listTop = useRef(0);
  const was = useRef(!!open);
  useLayoutEffect(() => {
    const now = !!open;
    // Mounted with no page open, or still none: nothing to move, so no layout to read (走查 2026-12-04).
    if (!now && !was.current) return;
    const sc = scrollParent(mark.current);
    if (sc) {
      if (now) sc.scrollTop = 0;
      else if (was.current) sc.scrollTop = listTop.current;
    }
    was.current = now;
  }, [open]);
  return {
    mark,
    remember: () => {
      listTop.current = scrollParent(mark.current)?.scrollTop ?? 0;
    },
  };
}
