import { useEffect, useLayoutEffect, useState } from 'react';
import { initialWelcome, welcomePath, WebWelcome, type WelcomePage } from '../ui/WebWelcome';

/** App.tsx 的 signedIn 同一口径，直接读本机那份资料：为这一处引 domain/profile 会带进整套起卦代码。 */
function hasAccount(): boolean {
  try {
    const p = JSON.parse(localStorage.getItem('wengua.profile.v1') || 'null');
    return !!p?.id && !!p.method && p.method !== 'guest' && p.method !== 'local';
  } catch {
    return false;
  }
}

/** 官网三页（/、/about、/meihua）。HTML 在打包时出好，这里接手；进 App 是换到 /app 那一页，三维、登录等代码到那时才下载。 */
export function Site({ initial }: { initial: WelcomePage }) {
  const [page, setPage] = useState(initial);
  const [signedIn, setSignedIn] = useState(false);
  useLayoutEffect(() => { document.documentElement.classList.add('is-live'); }, []); // 菜单、深浅色从这里起归这份脚本（prerender-site.mjs 的 early 停手）
  useEffect(() => {
    setSignedIn(hasAccount());
    const pop = () => setPage((now) => initialWelcome() ?? now);
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);
  const enter = () => window.location.assign('/app');
  return (
    <WebWelcome
      page={page}
      signedIn={signedIn}
      onStart={enter}
      onLogin={enter}
      onNavigate={(to, anchor) => {
        window.history.pushState({ ww: to }, '', welcomePath(to) + (anchor ? '#' + anchor : ''));
        setPage(to);
      }}
    />
  );
}
