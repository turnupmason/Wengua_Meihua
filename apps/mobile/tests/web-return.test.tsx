import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { WebWelcome } from '../src/ui/WebWelcome';
import { swipeBack } from '../src/ui/edgeSwipe';

const props = { onStart() {}, onLogin() {}, onNavigate() {} };
const url = location.href;
const state = history.state;

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(state, '', url);
  vi.restoreAllMocks();
});

it('官网不拦截原生返回，应用内介绍仍支持手势关闭', () => {
  const view = render(<WebWelcome {...props} page="home" />);
  expect(swipeBack()).toBe(false);
  const close = vi.fn();
  view.rerender(<WebWelcome {...props} page="welcome" onClose={close} />);
  expect(swipeBack()).toBe(true);
  expect(close).toHaveBeenCalledOnce();
});

it('跨页返回时在新正文挂载后恢复原阅读位置', () => {
  history.replaceState({ ww: 'home' }, '', '/');
  const view = render(<WebWelcome {...props} page="home" />);
  const box = view.container.querySelector<HTMLElement>('.ww')!;
  const selector = '.sf-links a[href="/about"]';
  const page = document.documentElement; // 官网整页滚动
  page.scrollTop = 1880;
  fireEvent.click(box.querySelector(selector)!);
  const back = history.state;
  history.replaceState({ ww: 'about' }, '', '/about');
  view.rerender(<WebWelcome {...props} page="about" />);
  expect(page.scrollTop).toBe(0);
  history.replaceState(back, '', '/');
  view.rerender(<WebWelcome {...props} page="home" />);
  expect(page.scrollTop).toBe(1880);
});

