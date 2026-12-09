/** 开头介绍（2026-12-03）：登录前左右滑的几页，最后一页去登录或看完整介绍。 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FirstRun, firstRun } from '../src/ui/FirstRun';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('开头介绍', () => {
  it('pages through what 问卦 is, how to use it and why the readings can be trusted, then signs in', () => {
    let done = 0;
    let more = 0;
    render(<FirstRun onDone={() => (done += 1)} onMore={() => (more += 1)} />);
    const titles = [...document.querySelectorAll('.fr-page h2')].map((h) => h.textContent);
    expect(titles).toEqual(['一事一占，断有所本', '先选方面，再选事', '此刻起卦，一盘三卦', '先看简断，再看详断', '要办事，先看日子', '提前写定，逐篇审过']);
    expect(screen.getByRole('button', { name: '上一页' })).toHaveProperty('disabled', true);
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: '下一页' }));
    expect(screen.queryByRole('button', { name: '下一页' })).toBeNull();
    expect(screen.queryByRole('button', { name: '跳过' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '看完整介绍 ›' }));
    expect(more).toBe(1);
    // 梅花易数未开放（MEIHUA_OPEN=false，2026-12-09）：最后一页只说「登录」，不说「开始问卦」。
    fireEvent.click(screen.getByRole('button', { name: '登录' }));
    expect(done).toBe(1);
  });

  it('can be skipped, and once seen is remembered', () => {
    let done = 0;
    render(<FirstRun onDone={() => (done += 1)} onMore={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: '跳过' }));
    expect(done).toBe(1);
    expect(firstRun.seen()).toBe(false);
    firstRun.done();
    expect(firstRun.seen()).toBe(true);
  });

  it('opened again from 我的 when signed in, it closes instead of asking to sign in', () => {
    let done = 0;
    render(<FirstRun signedIn start={5} onDone={() => (done += 1)} onMore={() => {}} />);
    expect(screen.queryByRole('button', { name: /登录/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    fireEvent.click(screen.getByRole('button', { name: '知道了' }));
    expect(done).toBe(2);
  });
});
