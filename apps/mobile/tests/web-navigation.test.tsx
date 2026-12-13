import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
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
