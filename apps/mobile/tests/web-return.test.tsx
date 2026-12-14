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

it('同页切换章节时保留示例，后退还原链接，前进定位到七书', () => {
  history.replaceState({ ww: 'home', hmExample: 'kaiye' }, '', '/');
  const view = render(<WebWelcome {...props} page="home" />);
  const box = view.container.querySelector<HTMLElement>('.ww')!;
  const link = box.querySelector<HTMLAnchorElement>('a[href="#books"]')!;
  const section = box.querySelector<HTMLElement>('#books')!;
  section.scrollIntoView = vi.fn();
  // jsdom 无布局，模拟原链接在视区内。
  vi.spyOn(link, 'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList);
  const save = vi.spyOn(history, 'replaceState');
  box.scrollTop = 180;
  fireEvent.click(link);
  expect(document.activeElement).toBe(section);
  expect(location.hash).toBe('#books');
  const forward = history.state;
  expect(forward.hmExample).toBe('kaiye');
  const back = save.mock.calls[0][0];
  box.scrollTop = 670;
  history.replaceState(back, '', '/');
  fireEvent(window, new PopStateEvent('popstate', { state: back }));
  expect(box.scrollTop).toBe(180);
  expect(document.activeElement).toBe(link);
  history.replaceState(forward, '', '/#books');
  fireEvent(window, new PopStateEvent('popstate', { state: forward }));
  expect(section.scrollIntoView).toHaveBeenCalledTimes(2);
  expect(document.activeElement).toBe(section);
});

it('跨页返回时在新正文挂载后恢复原阅读位置', () => {
  history.replaceState({ ww: 'home' }, '', '/');
  const view = render(<WebWelcome {...props} page="home" />);
  const box = view.container.querySelector<HTMLElement>('.ww')!;
  const selector = '.hm-acct a[href="/about"]';
  box.scrollTop = 1880;
  fireEvent.click(box.querySelector(selector)!);
  const back = history.state;
  history.replaceState({ ww: 'about' }, '', '/about');
  view.rerender(<WebWelcome {...props} page="about" />);
  expect(box.scrollTop).toBe(0);
  history.replaceState(back, '', '/');
  view.rerender(<WebWelcome {...props} page="home" />);
  expect(box.scrollTop).toBe(1880);
});

it('从官网示例查看黄历后，重建首页仍回到原链接，另开标签不改记录', () => {
  history.replaceState({ ww: 'home', hmExample: 'kaiye' }, '', '/#books');
  const view = render(<WebWelcome {...props} page="home" />);
  const box = view.container.querySelector<HTMLElement>('.ww')!;
  const selector = '.hm-sheet a.hm-more';
  const link = box.querySelector<HTMLAnchorElement>(selector)!;
  // 只取消 jsdom 在事件冒泡结束后的跨文档导航。
  const stay = (e: Event) => e.preventDefault();
  document.addEventListener('click', stay);
  try {
    box.scrollTop = 1680;
    fireEvent.click(link, { ctrlKey: true });
    expect(history.state.wwReturn).toBeUndefined();
    fireEvent.click(link.querySelector('span')!);
    expect(history.state).toMatchObject({ hmExample: 'kaiye', wwReturn: { top: 1680, href: link.getAttribute('href') } });
  } finally {
    document.removeEventListener('click', stay);
  }
  view.unmount();
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => frames.push(cb));
  const next = render(<WebWelcome {...props} page="home" />);
  const restored = next.container.querySelector<HTMLAnchorElement>(selector)!;
  vi.spyOn(restored, 'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList);
  frames.forEach(cb => cb(0));
  expect(next.container.querySelector('.ww')!.scrollTop).toBe(1680);
  expect(document.activeElement).toBe(restored);
});
