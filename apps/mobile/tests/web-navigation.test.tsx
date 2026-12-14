import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { WebWelcome } from '../src/ui/WebWelcome';

afterEach(() => { cleanup(); localStorage.clear(); });
const props = { onStart() {}, onLogin() {}, onNavigate() {} };

it('官网三页可跳过导航，跨页后焦点落在新正文，首次打开不抢焦点', () => {
  const view = render(<WebWelcome {...props} page="home" />);
  expect(document.activeElement).toBe(document.body);
  for (const page of ['home', 'welcome', 'about'] as const) {
    view.rerender(<WebWelcome {...props} page={page} />);
    const main = view.getByRole('main');
    expect(main.querySelector('h1')).toBeTruthy();
    expect(main.contains(view.container.querySelector('header.sn'))).toBe(false);
    expect(view.container.querySelector('a')?.getAttribute('href')).toBe('#' + main.id);
    if (page !== 'home') expect(document.activeElement).toBe(main);
    view.container.querySelector<HTMLButtonElement>('.sn-menu')!.focus();
  }
});

it('古籍卦例对照表可从键盘进入横向滚动区', () => {
  const view = render(<WebWelcome {...props} page="welcome" />);
  const region = view.getByRole('region', { name: '古籍卦例对照表' });
  expect(region.tabIndex).toBe(0);
  region.focus();
  expect(document.activeElement).toBe(region);
  expect(region.querySelector('table')).toBeTruthy();
});

it('App 内的介绍层不会出现网页跳转链接或重复的正文地标', () => {
  const view = render(<WebWelcome {...props} page="welcome" onClose={() => {}} />);
  expect(view.container.querySelector('[href="#site-content"],main')).toBeNull();
});

it('从页脚跨页打开方法时，焦点直接落在指定章节', () => {
  const view = render(<WebWelcome {...props} page="home" />);
  const previous = location.href;
  try {
    history.replaceState(null, '', '/meihua#method');
    view.rerender(<WebWelcome {...props} page="welcome" />);
    expect(document.activeElement?.id).toBe('method');
  } finally {
    history.replaceState(null, '', previous);
  }
});


it('官网纸历和七书依据共用同一天、同一事项，切换后入口和反例一起变', () => {
  const view = render(<WebWelcome {...props} page="home" />);
  const paper = view.container.querySelector('.hm-paper')!;
  const sheet = view.container.querySelector('.hm-sheet')!;
  // 与浏览器可见文字比较，忽略 keepTail 连接段尾两字的排版符。
  const seen = (node: Element | null) => node?.textContent?.replace(/\u2060/g, '');
  const verify = (event: string, tier: string, votes: string[]) => {
    const url = '/huangli/app/#/pick?e=' + event + '&m=2027-09&d=2027-09-11';
    expect(paper.querySelector('.hm-answer')?.getAttribute('href')).toBe(url);
    expect(sheet.querySelector('a')?.getAttribute('href')).toBe(url);
    expect(seen(paper.querySelector('[data-tier]'))).toBe(tier);
    expect(seen(sheet.querySelector('[data-tier]'))).toBe(tier);
    expect([...sheet.querySelectorAll('[data-vote]')].map(seen)).toEqual(votes);
    expect([...view.container.querySelectorAll('.hm-tally [data-mark]')].map(seen)).toEqual(votes);
    const answer = paper.querySelector('.hm-answer')!;
    const label = event === 'banjia' ? '搬家入宅' : '开业开张';
    expect(view.getByRole('link', { name: (name) =>
      name.replace(/[\s\u2060]/g, '') === seen(answer.firstElementChild) + '查这天，2027年9月11日的' + label + '结果',
    })).toBe(answer);
    expect(view.container.querySelector('.hm-own .btn')?.getAttribute('href')).toBe('/huangli/app/#/pick?e=' + event);
    expect(view.container.querySelector('.hm-own .hm-more')?.getAttribute('href')).toBe('/huangli/#price');
    expect(seen(sheet)).toContain('合计一票');
    expect(seen(sheet)).toContain('朱雀黑道');
    expect(view.container.querySelectorAll('.hm-switch button[aria-pressed=true]')).toHaveLength(2);
  };
  verify('banjia', '上吉', Array(6).fill('宜'));
  fireEvent.click(paper.querySelectorAll('button')[1]);
  verify('kaiye', '平', ['计忌', '宜', '未提', '宜', '宜', '未提']);
  expect(seen(view.container.querySelector('.hm-case-copy'))).toContain('原书没有明说忌开业');
  expect(seen(view.container.querySelector('.hm-verdict'))).toContain('三票宜、一票忌，两组未提，所以综合为平');
  expect(seen(view.container.querySelector('.hm-lead'))).toBe('七部书分六组计票，第八部复核。');
  for (const button of view.container.querySelectorAll<HTMLButtonElement>('.hm-case .hm-switch button')) {
    fireEvent.click(button);
    expect(seen(view.container.querySelector('.hm-basis'))).toContain('看择日依据');
    expect(seen(view.container.querySelector('.hm-case-copy'))).toContain('七书计票');
    expect(seen(view.container.querySelector('.hm-case-copy'))).toContain('《协纪》《诹吉》同源，合算一票。七书计票后，再按《剋择讲义》复核。点书名查出处');
  }
  fireEvent.click(view.container.querySelector('.hm-case button')!);
  verify('banjia', '上吉', Array(6).fill('宜'));
  expect(view.container.querySelector('.hm-hero .btn.gold')?.getAttribute('href')).toBe('/huangli/app/');
  expect(view.container.querySelector('.hm-hero .hm-pick')?.getAttribute('href')).toBe('/huangli/app/#/pick');
});

it('同日对照支持方向键和首尾键，焦点留在操作的那组，两个区域同步结果', () => {
  const { container } = render(<WebWelcome {...props} page="home" />);
  for (const group of container.querySelectorAll('.hm-switch')) {
    const [left, right] = group.querySelectorAll('button');
    left.focus();
    for (const [key, target] of [['ArrowLeft', right], ['ArrowRight', left], ['End', right], ['Home', left]] as const) {
      fireEvent.keyDown(document.activeElement!, { key });
      expect(document.activeElement).toBe(target);
      expect(target.getAttribute('aria-pressed')).toBe('true');
      expect([...container.querySelectorAll('.hm-switch [aria-pressed=true]')].every(el => el.textContent === target.textContent)).toBe(true);
      expect(container.querySelector('.hm-sheet-tier')?.getAttribute('data-tier')).toBe(target === left ? '上吉' : '平');
    }
  }
});

it('逐票展开书名和依据，关闭、切换事项后不沿用上一条说明', () => {
  const view = render(<WebWelcome {...props} page="home" />);
  const votes = () => view.container.querySelectorAll<HTMLButtonElement>('.hm-tally button');
  const evidence = () => view.container.querySelector<HTMLElement>('#hm-evidence')!;
  for (let i = 0; i < 6; i++) {
    expect(votes()[i].getAttribute('aria-label')?.replace(/\s/g, '')).toContain(votes()[i].textContent!.replace(/[\s\u2060]/g, ''));
    const name = view.container.querySelectorAll<HTMLButtonElement>('.hm-sheet-books button')[i];
    votes()[i].scrollIntoView = () => {};
    fireEvent.click(name);
    expect(document.activeElement).toBe(votes()[i]);
    fireEvent.click(name);
    expect(votes()[i].getAttribute('aria-expanded')).toBe('true');
    expect(evidence().hidden).toBe(false);
    // keepTail 仅在排版时加入不可见的连接符。
    const why = view.container.querySelectorAll('.hm-why')[i].textContent!.replace(/\u2060/g, '');
    expect(evidence().textContent?.replace(/\u2060/g, '')).toContain(why);
    expect(view.container.querySelectorAll('.hm-tally [aria-expanded=true]')).toHaveLength(1);
    if (i === 1) expect(evidence().textContent).toContain('合计一票');
    if (i === 0) expect(evidence().querySelector('a')?.getAttribute('href')).toContain('&l=434&h=入宅移居%20癸巳');
  }
  fireEvent.keyDown(votes()[5], { key: 'Escape' });
  expect(evidence().hidden).toBe(true);
  fireEvent.click(votes()[0]);
  fireEvent.click(view.container.querySelectorAll('.hm-case .hm-switch button')[1]);
  expect(evidence().hidden).toBe(true);
  fireEvent.click(votes()[0]);
  expect(evidence().textContent).toContain('开张店肆吉日」，问卦按此计忌');
  expect(view.container.querySelector('.hm-verdict')?.textContent).toBe('三票宜、一票忌，两组未提，所以综合为平。');
  expect(evidence().querySelector('a')?.getAttribute('href')).toContain('&l=385&h=开张店肆');
  fireEvent.click(votes()[0]);
  expect(evidence().hidden).toBe(true);
});

it('账号区直达取消步骤和黄历数据说明', () => {
  const { container } = render(<WebWelcome {...props} page="home" />);
  for (const href of ['/support#cancel', '/privacy#almanac']) {
    expect(container.querySelector(`.hm-acct a[href="${href}"]`)).not.toBeNull();
  }
});

it('黄历介绍和问答区分天文台对照表与日干支算法', () => {
  const view = render(<WebWelcome {...props} page="welcome" />);
  fireEvent.click(view.getByRole('tab', { name: /^黄历/ }));
  fireEvent.click(view.getByText('黄历的宜忌依据什么？'));
  const answer = view.container.querySelector('.faq details[open] p')!;
  expect(answer.textContent).toContain('日干支另用儒略日算法核对');
  expect(view.container.textContent).not.toMatch(/农历、节气、干支，都与香港天文台/);
});
