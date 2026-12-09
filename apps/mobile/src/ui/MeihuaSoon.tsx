import { goHomepage, onWeb } from './WebWelcome';
import { placeStore } from './placeStore';

/**
 * 梅花易数未开放时（domain/launch.ts 的 MEIHUA_OPEN 为 false），App 首页「开始问卦」的位置换成这一块：
 * 说明即将上线，附回首页（网页）与去黄历。网页去问卦•黄历 /huangli/app/；iPhone App 里去 App 自带的黄历。
 */
export function MeihuaSoon({ lang }: { lang: 'zh' | 'en' }) {
  const en = lang === 'en';
  const web = onWeb();
  return (
    <div className="meihua-soon" role="note" aria-label={en ? 'Coming soon' : '梅花易数即将上线'}>
      <p className="meihua-soon-tag">{en ? 'COMING SOON' : '即将上线'}</p>
      <h2>{en ? 'Meihua readings are coming soon' : '梅花易数即将上线'}</h2>
      <p>
        {en
          ? 'The readings are still being revised, so new questions are closed for now. Casts you made before stay in your records.'
          : '断语还在逐篇修订，问卦暂未开放，写好即开放。以前问过的卦，在问事录里照常可看。'}
      </p>
      <div className="meihua-soon-links">
        {web && (
          <a href="/" onClick={goHomepage}>
            {en ? 'Home' : '回首页'}
          </a>
        )}
        {web ? (
          <a className="is-main" href="/huangli/app/">
            {en ? 'Open the Almanac →' : '去黄历 →'}
          </a>
        ) : (
          <button type="button" className="is-main" onClick={() => placeStore.set('almanac')}>
            {en ? 'Open the Almanac →' : '去黄历 →'}
          </button>
        )}
      </div>
    </div>
  );
}
