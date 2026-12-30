import { useSyncExternalStore } from 'react';

const KEY = 'wengua.web.theme';
const listeners = new Set<() => void>();
let chosen: boolean | null = null; // 这一页里点过的（隐私模式写不进 localStorage 时也算数）

function isDark(): boolean {
  if (chosen !== null) return chosen;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === 'dark';
  } catch {
    /* private mode */
  }
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

const toggle = () => {
  chosen = !isDark();
  try {
    localStorage.setItem(KEY, chosen ? 'dark' : 'light');
    chosen = null;
  } catch {
    /* private mode */
  }
  listeners.forEach((f) => f());
};

const subscribe = (f: () => void) => {
  listeners.add(f);
  window.addEventListener('pageshow', f); // 在别的页换了深浅色再点返回
  return () => {
    listeners.delete(f);
    window.removeEventListener('pageshow', f);
  };
};

/** 日间或夜间：记住访客上次的选择，没选过就跟随系统。预渲染的 HTML 一律按日间出，接手后立刻换成访客的。 */
export function useWebTheme(): [boolean, () => void] {
  return [useSyncExternalStore(subscribe, isDark, () => false), toggle];
}
