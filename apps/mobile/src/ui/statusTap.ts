/**
 * 轻触屏幕顶端回到顶头（2026-12-03 用户真机反馈）：iPhone 上点状态栏，常见 App 都会把正在看的那一页
 * 滚回最上面。WKWebView 只滚整个网页，而问卦的每一页都在自己的滚动框里，所以要自己做：iOS 上
 * @capacitor/status-bar 把点状态栏转成 window 的 statusTap 事件，这里找出屏幕上正在滚的那一页，平滑滚回顶部。
 */

/** The scroll box under a point that has been scrolled (the page being read there), if any. */
function scrolledAt(x: number, y: number): HTMLElement | null {
  for (const top of document.elementsFromPoint(x, y)) {
    for (let e: HTMLElement | null = top as HTMLElement; e && e !== document.body; e = e.parentElement) {
      const oy = getComputedStyle(e).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight + 1 && e.scrollTop > 0) return e;
    }
  }
  return null;
}

export function scrollToTop(): boolean {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // The middle of the screen first (the page being read), then a little higher and lower.
  for (const y of [0.5, 0.3, 0.7]) {
    const box = scrolledAt(w / 2, h * y);
    if (box) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      box.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      return true;
    }
  }
  if (window.scrollY > 0) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  }
  return false;
}

let installed = false;
export function installStatusTap() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('statusTap', () => void scrollToTop());
}
