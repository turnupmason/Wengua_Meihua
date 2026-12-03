/** 新手引导（2026-12-03）：以「求职录用」为例，从首页一步一步做到卦笺上的简断。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TOUR, Tour, tour } from '../src/ui/Tour';
import { STRINGS } from '../src/domain/i18n';

const t = STRINGS.zh;
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});
beforeEach(() => {
  localStorage.clear();
  tour.reset();
});

/** A thing on screen with a real box (jsdom gives none). */
function place(html: string) {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.appendChild(host);
  for (const el of host.querySelectorAll<HTMLElement>('*'))
    el.getBoundingClientRect = () => ({ left: 20, top: 500, right: 120, bottom: 560, width: 100, height: 60, x: 20, y: 500, toJSON() {} }) as DOMRect;
  return host;
}

describe('新手引导', () => {
  it('walks one example from 开始问卦 to the reading, every step with its words', () => {
    expect(TOUR.map((s) => s.id)).toEqual(['start', 'domain', 'entry', 'confirm', 'cast', 'guas', 'tiyong', 'brief']);
    for (const s of TOUR) {
      expect(t.tour[s.id].title.length).toBeGreaterThan(1);
      expect(t.tour[s.id].text.length).toBeGreaterThan(10);
      expect(STRINGS.en.tour[s.id].title.length).toBeGreaterThan(1);
    }
    // One example all the way through; 体 and 用 are explained.
    expect(t.tour.start.text).toMatch(/求职录用/);
    expect(t.tour.entry.text).toMatch(/求职录用/);
    expect(t.tour.tiyong.text).toMatch(/「体」代表你自己.*「用」代表所问的事/);
  });

  it('lights the field, waits for the tap, and moves on when it opens', () => {
    vi.useFakeTimers();
    tour.go(1);
    place('<div class="flow-page"><button data-tour="career">事业工作</button></div>');
    render(<Tour t={t} />);
    act(() => void vi.advanceTimersByTime(400));
    expect(screen.getByRole('dialog', { name: t.tourLabel }).textContent).toContain(t.tour.domain.title);
    expect(screen.getByText(t.tourTapLit)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.introNext })).toBeNull();
    // Opening the field is the tap: on to 「选具体的事」.
    place('<div class="flow-page"><div class="fold-body"><button data-tour="career.interview">求职录用</button></div></div>');
    act(() => void vi.advanceTimersByTime(400));
    expect(tour.snapshot().step).toBe(2);
    expect(screen.getByRole('dialog').textContent).toContain(t.tour.entry.title);
    // Picking the matter opens 确认.
    place('<div class="flow-body flow-confirm"><div class="chosen-question">求职录用</div><div class="cast-row">年月日时</div><div class="enter-row"><button>确认，进入起卦</button></div></div>');
    act(() => void vi.advanceTimersByTime(400));
    expect(tour.snapshot().step).toBe(3);
  });

  it('explanation steps have 下一步 and 上一步; skipping ends it', () => {
    vi.useFakeTimers();
    tour.go(5);
    place('<div class="jian-page"><div class="jian-guas">三卦</div><div class="jian-tiyong">体用</div><div class="jian-brief">简断</div></div>');
    render(<Tour t={t} />);
    act(() => void vi.advanceTimersByTime(400));
    // The first step on the 卦笺 has no 上一步 (it would go back across the cast).
    expect(screen.queryByRole('button', { name: t.introPrev })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.introNext }));
    expect(tour.snapshot().step).toBe(6);
    act(() => void vi.advanceTimersByTime(400));
    fireEvent.click(screen.getByRole('button', { name: t.introPrev }));
    expect(tour.snapshot().step).toBe(5);
    act(() => void vi.advanceTimersByTime(400));
    fireEvent.click(screen.getByRole('button', { name: t.tourSkip }));
    expect(tour.active()).toBe(false);
  });

  it('the 起卦 step moves on only when a cast is made; the 卦笺 steps wait for it', () => {
    tour.cast();
    expect(tour.snapshot().step).toBe(0);
    tour.go(4);
    tour.cast();
    expect(tour.snapshot().step).toBe(5);
    expect(TOUR[5].when).toBe('.jian-page');
    tour.reset();
    expect(tour.snapshot()).toEqual({ step: 0, done: false });
  });

  it('a cast refused (today\'s free readings used up) ends the walk-through instead of asking again', () => {
    tour.go(4);
    tour.blocked();
    expect(tour.snapshot().done).toBe(true);
    tour.go(2);
    tour.blocked();
    expect(tour.snapshot()).toEqual({ step: 2, done: false });
  });
});
