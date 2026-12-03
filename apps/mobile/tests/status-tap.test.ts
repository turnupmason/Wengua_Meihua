import { describe, expect, it } from 'vitest';
import { scrollToTop } from '../src/ui/statusTap';

describe('轻触顶端回到顶头', () => {
  it('scrolls the scrolled page under the middle of the screen back to the top', () => {
    document.body.innerHTML = '<div id="page" style="overflow-y:auto"><p id="text">字</p></div>';
    const page = document.getElementById('page')!;
    Object.defineProperty(page, 'scrollHeight', { value: 3000 });
    Object.defineProperty(page, 'clientHeight', { value: 800 });
    page.scrollTop = 1200;
    let to: number | undefined;
    page.scrollTo = ((o: ScrollToOptions) => (to = o.top)) as typeof page.scrollTo;
    document.elementsFromPoint = () => [document.getElementById('text')!];
    expect(scrollToTop()).toBe(true);
    expect(to).toBe(0);
  });
  it('does nothing when nothing has been scrolled', () => {
    document.body.innerHTML = '<div id="page" style="overflow-y:auto"></div>';
    document.elementsFromPoint = () => [document.getElementById('page')!];
    expect(scrollToTop()).toBe(false);
  });
});
