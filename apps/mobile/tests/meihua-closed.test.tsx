/** 梅花易数未开放（src/domain/launch.ts 的 MEIHUA_OPEN 默认 false，2026-12-09 创始人）：官网与 App 里都不能发起问卦。 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MEIHUA_OPEN } from '../src/domain/launch';
import { STRINGS } from '../src/domain/i18n';
import { PRODUCTS } from '../src/domain/membership';
import { defaultSettings } from '../src/domain/settings';
import { EMPTY_FORM, HomeOverlay, askOnArrival } from '../src/ui/HomeOverlay';
import { WebWelcome } from '../src/ui/WebWelcome';

/** 看得见的文字：网页版段尾用 U+2060（不可见）把最后两字连住，比较时去掉。 */
const seen = (e: Element) => (e.textContent ?? '').replace(/\u2060/g, '').replace(/\u00a0/g, ' ');

afterEach(() => {
  cleanup();
  localStorage.clear();
});
const t = STRINGS.zh;
const CAST = /开始问卦|立即问卦|进入问卦|问一卦|诚心起卦|进入起卦/;

function Home() {
  return (
    <HomeOverlay t={t} settings={{ ...defaultSettings(), lang: 'zh' }} form={{ ...EMPTY_FORM, questionId: 'career.interview.interview-pass' }} error={null} onForm={() => {}} onSettings={() => {}} onEnter={() => {}} onLibrary={() => {}} onHistory={() => {}} onTitle={() => {}} onDebug={() => {}} pace="full" />
  );
}

describe('梅花易数即将上线', () => {
  it('is closed by default', () => {
    expect(MEIHUA_OPEN).toBe(false);
  });

  it('App 首页（/app 与 iPhone）: no way to ask; the coming-soon note links home and to the almanac', () => {
    const { container } = render(<Home />);
    expect(screen.queryByRole('button', { name: CAST })).toBeNull();
    expect(container.querySelector('.dark-cta')).toBeNull();
    expect(container.querySelector('button[type="submit"]')).toBeNull();
    const note = screen.getByRole('note', { name: '梅花易数即将上线' });
    expect(note.textContent).toContain('问事录里照常可看');
    expect(screen.getByRole('link', { name: '去黄历 →' }).getAttribute('href')).toBe('/huangli/app/');
    expect(screen.getByRole('link', { name: '回首页' }).getAttribute('href')).toBe('/');
  });

  it('a question handed over on arrival (深链接) does not open 确认 either', () => {
    askOnArrival();
    const { container } = render(<Home />);
    expect(screen.queryByRole('region', { name: t.confirmTitle })).toBeNull();
    expect(container.querySelector('.flow-page')).toBeNull();
    expect(screen.getByRole('note', { name: '梅花易数即将上线' })).toBeTruthy();
  });

  it('两张产品卡的每一行只有「大字＋一段话」两格，多一格就掉到左栏（2026-12-31 自己改散过一次）', () => {
    const { container } = render(<WebWelcome page="home" onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} />);
    const rows = [...container.querySelectorAll('.co-facts li')];
    expect(rows.length).toBeGreaterThan(4);
    for (const li of rows) expect(li.children.length > 1 ? li.childNodes.length : li.children.length, li.textContent!).toBeLessThanOrEqual(2);
  });

  it('公司主页: 梅花易数 marked 即将上线 with nothing to click; 黄历 as before', () => {
    let started = 0;
    const { container } = render(<WebWelcome page="home" onStart={() => (started += 1)} onLogin={() => {}} onNavigate={() => {}} />);
    expect(screen.queryByRole('button', { name: CAST })).toBeNull();
    expect(screen.queryByRole('button', { name: '问卦' })).toBeNull();
    // 2026-12-16 公司首页：两张产品卡并排；梅花易数标「即将上线」，只有「了解梅花易数」去 /meihua，没有起卦按钮
    const cards = [...container.querySelectorAll('.co-card')];
    expect(cards.map((c) => seen(c.querySelector('h2')!))).toEqual(['问卦•黄历', '问卦•梅花易数']);
    expect(seen(cards[1].querySelector('.co-state')!)).toBe('即将上线');
    expect([...cards[1].querySelectorAll('a, button')].map((e) => [seen(e), e.getAttribute('href')])).toEqual([['了解梅花易数', '/meihua']]);
    expect(screen.getAllByRole('link', { name: /打开黄历/ })[0].getAttribute('href')).toBe('/huangli/app/');
    expect(started).toBe(0);
  });

  it('/meihua: show launch status and reading links; signed out, 梅花登录 stays', () => {
    const { container } = render(<WebWelcome page="welcome" onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} />);
    expect(screen.queryByRole('button', { name: CAST })).toBeNull();
    expect(seen(container.querySelector('.sh-eyebrow')!)).toBe('起卦即将上线');
    expect(seen(container.querySelector('.sn-brand')!)).toContain('问卦•梅花易数');
    expect(container.querySelector('.btn.is-soon')).toBeNull();
    // 2026-12-30 盲审：来看梅花的人先读一篇断语；想挑日子的，下面一条去问卦•黄历
    expect(container.querySelector('.sh-ctas a.gold')?.getAttribute('href')).toBe('/meihua#reading');
    expect(container.querySelector('.mh-now a.line')?.getAttribute('href')).toBe('/huangli/');
    expect(seen(container)).not.toContain('85%');
    expect(seen(container.querySelector('.sh-hero .sh-free')!)).toBe('以前起过卦的，登录后在问事录里照常可看。');
    expect(seen(container)).not.toMatch(/越断越准|越来越准|还在写|暂用现行/);
    expect(screen.getAllByRole('link', { name: '梅花登录' }).length).toBeGreaterThan(0);
  });

  it('梅花官网和中英文香火包单价都按总价除以次数后四舍五入到美分', () => {
    const { container } = render(<WebWelcome page="welcome" onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} onClose={() => {}} />);
    const pack = PRODUCTS['wengua.reading.pack5'];
    const unit = '$' + (Number(pack.price.zh.slice(1)) / pack.credits!).toFixed(2);
    const price = seen(container.querySelector('#price')!);
    expect(price).toContain(`一次买 ${pack.credits} 篇 ${pack.price.zh}`);
    expect(price).toContain(`折合每篇约 ${unit}，不过期`);
    // 官网上还没开始卖：只写几行，价钱与 App 一致，带退款说明
    cleanup();
    const web = render(<WebWelcome page="welcome" onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} />).container.querySelector('#price')!;
    const usd = (p: string) => /[\d.]+/.exec(p)![0] + ' 美元';
    expect(seen(web)).toContain(`一次买 ${pack.credits} 篇 ${usd(pack.price.zh)}，折合每篇约 ${usd(unit)}，不过期`);
    for (const id of ['wengua.member.monthly', 'wengua.member.yearly', 'wengua.reading.single'] as const) expect(seen(web)).toContain(usd(PRODUCTS[id].price.zh));
    expect(web.querySelector('a[href="/terms#refund"]')).toBeTruthy();
    expect(STRINGS.zh.memberPack5Tag).toContain(unit);
    expect(STRINGS.en.memberPack5Tag).toContain(unit);
  });

  it('官网菜单可用 Escape 返回入口，介绍和工具分开', () => {
    const { container } = render(<WebWelcome page="home" onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} />);
    const button = screen.getByRole('button', { name: '菜单' });
    fireEvent.click(button);
    const link = container.querySelector<HTMLAnchorElement>('#site-menu a')!;
    expect(seen(link)).toContain('问卦•黄历');
    expect(link.getAttribute('href')).toBe('/huangli/');
    link.focus();
    fireEvent.keyDown(link, { key: 'Escape' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('公开对照默认三例（含一例断错），点「看全部」后可按领域与错例筛选', async () => {
    Element.prototype.scrollIntoView = () => {}; // jsdom 没有
    const { container } = render(<WebWelcome page="welcome" onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} />);
    expect([...container.querySelectorAll('.pcase .badge')].map(seen)).toEqual(['断对了', '应验一部分', '断错了']);
    fireEvent.click(screen.getByRole('button', { name: /看全部/ }));
    const wrong = await screen.findByRole('button', { name: '只看断错的' });
    fireEvent.click(wrong);
    const data = (await import('../src/data/webCases.json')).default;
    const status = container.querySelector('#proof [role="status"]')!;
    expect(seen(status)).toContain('共 ' + data.cases.filter(c => c.match === 'opposite').length + ' 例');
    fireEvent.click(screen.getByRole('button', { name: '转正' }));
    expect(seen(status)).toContain('共 ' + data.cases.filter(c => c.domain === '转正' && c.match === 'opposite').length + ' 例');
    expect(container.querySelector('.pcases .same')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /账号与隐私/ }));
    expect(seen(container.querySelector('.faq:not([hidden])')!)).toContain('联网后随账号同步');
  });

  it('/meihua signed in: one way into the app for 问事录 and the account, not to ask', () => {
    render(<WebWelcome page="welcome" signedIn onStart={() => {}} onLogin={() => {}} onNavigate={() => {}} />);
    expect(screen.queryByRole('button', { name: CAST })).toBeNull();
    expect(screen.getByRole('button', { name: '问事录与账号' })).toBeTruthy();
  });
});
