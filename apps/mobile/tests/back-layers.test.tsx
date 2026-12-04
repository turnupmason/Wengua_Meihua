import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { BackLayer, resetBackLayers, swipeBack } from '../src/ui/edgeSwipe';
import { Exit } from '../src/ui/Exit';

describe('从左边缘右滑返回：最上面的一层先返回', () => {
  it('runs the highest level, then the latest opened, and skips a page on its way out', () => {
    resetBackLayers();
    const place = vi.fn();
    const page = vi.fn();
    const settings = vi.fn();
    const sheet = vi.fn();
    const { rerender } = render(
      <>
        <BackLayer level={1} onBack={place} />
        <BackLayer level={2} onBack={page} />
        <BackLayer level={3} onBack={settings} />
      </>,
    );
    swipeBack();
    expect(settings).toHaveBeenCalledTimes(1);
    rerender(
      <>
        <BackLayer level={1} onBack={place} />
        <BackLayer level={2} onBack={page} />
        <BackLayer level={3} onBack={settings} />
        <Exit show={false}>{null}</Exit>
        <BackLayer onBack={sheet} />
      </>,
    );
    swipeBack();
    expect(sheet).toHaveBeenCalledTimes(1);
    rerender(
      <>
        <BackLayer level={1} onBack={place} />
        <Exit show={true}>
          <BackLayer level={2} onBack={page} />
        </Exit>
      </>,
    );
    swipeBack();
    expect(page).toHaveBeenCalledTimes(1);
    rerender(
      <>
        <BackLayer level={1} onBack={place} />
        <Exit show={false}>
          <BackLayer level={2} onBack={page} />
        </Exit>
      </>,
    );
    // The page is closing: the swipe goes to the place under it.
    swipeBack();
    expect(page).toHaveBeenCalledTimes(1);
    expect(place).toHaveBeenCalledTimes(1);
  });
});
