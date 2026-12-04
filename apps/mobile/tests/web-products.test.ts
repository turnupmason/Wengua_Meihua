import { describe, expect, it, vi } from 'vitest';
vi.mock('@revenuecat/purchases-js', () => ({ ErrorCode: {}, Purchases: {} }));
import { byProduct, subscriptionOf } from '../src/services/webStore';
import { isYearly } from '../src/domain/membership';

const pkg = (identifier: string, product: string) => ({ identifier, webBillingProduct: { identifier: product } }) as never;

describe('网页付款：Stripe 商品按 Offering 套餐认', () => {
  it('Stripe price_ ids are found by their package; our own ids still work', () => {
    const m = byProduct([pkg('$rc_monthly', 'price_M'), pkg('$rc_annual', 'price_Y'), pkg('single', 'price_S'), pkg('pack5', 'price_P'), pkg('other', 'wengua.reading.single')]);
    expect(m.get('wengua.member.monthly')?.identifier).toBe('$rc_monthly');
    expect(m.get('wengua.member.yearly')?.identifier).toBe('$rc_annual');
    expect(m.get('wengua.reading.single')?.identifier).toBe('single');
    expect(m.get('wengua.reading.pack5')?.identifier).toBe('pack5');
  });
  it('yearly by id, or by a run past two months', () => {
    expect(isYearly('wengua.member.yearly', null, null)).toBe(true);
    expect(isYearly('price_Y', '2026-12-03T00:00:00Z', '2027-12-03T00:00:00Z')).toBe(true);
    expect(isYearly('price_M', new Date('2026-12-03'), new Date('2027-01-03'))).toBe(false);
    expect(isYearly('price_M', null, '2027-01-03')).toBe(false);
  });
  it('网页年度会员（含 3 天试用期）认作年度，不是月度', () => {
    const all = byProduct([pkg('$rc_monthly', 'price_M'), pkg('$rc_annual', 'price_Y')]);
    const info = (id: string) =>
      ({ entitlements: { active: { member: { productIdentifier: id, latestPurchaseDate: new Date('2026-12-04'), expirationDate: new Date('2026-12-07') } } } }) as never;
    expect(subscriptionOf(info('price_Y'), all).plan).toBe('yearly');
    expect(subscriptionOf(info('price_M'), all).plan).toBe('monthly');
    expect(subscriptionOf({ entitlements: { active: {} } } as never, all).plan).toBe('free');
  });
});
