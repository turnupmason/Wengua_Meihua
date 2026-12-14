import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AlmanacPage } from '../src/ui/AlmanacSheet';

vi.mock('../src/services/almanac', async () => {
  const { leafOf, monthCells, basisOf, eventMonth } = await import('../server/almanac');
  return {
    AlmanacLocked: class extends Error {},
    peekLeaf: () => null,
    fetchLeaf: async (date: string) => leafOf(date),
    fetchMonth: async (month: string) => monthCells(month),
    fetchBasis: async (...args: Parameters<typeof basisOf>) => basisOf(...args),
    fetchEvent: async (...args: Parameters<typeof eventMonth>) => eventMonth(...args),
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('黄历链接显示所选日，提醒核对生肖和装修事项，不带走新人资料', async () => {
  vi.setSystemTime(new Date(2026, 11, 12, 12));
  render(<AlmanacPage member />);
  fireEvent.click(await screen.findByRole('button', { name: '2026-12-24' }));
  const link = screen.getByRole('link', { name: /问卦黄历看 2026-12-24/ });
  expect(link.getAttribute('href')).toBe('/huangli/app/#/today?d=2026-12-24');

  fireEvent.click(screen.getByRole('radio', { name: '婚嫁' }));
  fireEvent.change(screen.getByLabelText('女方生肖'), { target: { value: '子' } });
  fireEvent.change(screen.getByLabelText('男方生肖'), { target: { value: '寅' } });
  expect(screen.getByText(/重新核对双方生肖/)).toBeTruthy();
  expect(link.getAttribute('href')).toBe('/huangli/app/#/pick?e=jiaqu&m=2026-12&d=2026-12-24');

  fireEvent.click(screen.getByRole('radio', { name: '动土装修' }));
  expect(screen.getByText(/破土动工.*室内装修/)).toBeTruthy();
  expect(link.getAttribute('href')).toBe('/huangli/app/#/pick?e=dongtu&m=2026-12&d=2026-12-24');
  fireEvent.click(screen.getByRole('button', { name: '下个月' }));
  await screen.findByRole('button', { name: /^2027-01-24/ });
  expect(link.textContent).toContain('2026-12-24');
});
