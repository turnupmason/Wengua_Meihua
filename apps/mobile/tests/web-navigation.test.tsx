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

it('四个古例各自写全原断、推演、结果，不用横着滑', () => {
  const { container } = render(<WebWelcome {...props} page="welcome" />);
  const cards = [...container.querySelectorAll('#ledger .lcards article')];
  expect(cards.map((c) => c.querySelectorAll('dd').length)).toEqual([3, 3, 3]);
  expect(container.querySelector('#ledger table')).toBeNull();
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


it('首页四条用处各带一个去处，账号的事一行指到帮助', () => {
  const { container } = render(<WebWelcome {...props} page="home" />);
  expect([...container.querySelectorAll('.hm-uses a')].map((a) => a.getAttribute('href'))).toEqual(['/huangli/#keep', '/huangli/#shumu', '/huangli/app/#/tuisuan/jiemeng', '/huangli/#pro', '/huangli/#baishi', '/support']);
});

it('黄历介绍和问答区分天文台对照表与日干支算法', () => {
  const view = render(<WebWelcome {...props} page="welcome" />);
  fireEvent.click(view.getByRole('tab', { name: /^黄历/ }));
  const q = [...view.container.querySelectorAll<HTMLElement>('details>summary')].find((x) => /^黄历的宜忌依据什/.test(x.textContent!.replace(/\u2060/g, '')))!;
  if (!q.closest('details')!.open) fireEvent.click(q);
  expect(view.container.querySelectorAll('.faq:not([hidden]) details[open]')).toHaveLength(2); // 网页上开这一条，上一条不收，题目不会往上跳
  const answer = q.closest('details')!.querySelector('p')!;
  expect(answer.textContent!.replace(/\u2060/g, '')).toContain('日干支另用儒略日算法核对');
  expect(view.container.textContent).not.toMatch(/农历、节气、干支，都与香港天文台/);
});
