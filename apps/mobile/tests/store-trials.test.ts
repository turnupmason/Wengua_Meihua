/**
 * 年度、月度都有 3 天免费试用（2026-12-04）。用户：手机会员还没有前 3 天免费 —— App Store 说不准资格时
 * （UNKNOWN = 0，或查询出错）照样标出试用；只有明确用过（1）或没有试用（3）才不标。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const status: Record<string, { status: number }> = {};
let eligibilityFails = false;
vi.mock('@revenuecat/purchases-capacitor', () => ({
  Purchases: {
    configure: vi.fn(async () => undefined),
    logIn: vi.fn(async () => undefined),
    getProducts: vi.fn(async () => ({
      products: [
        { identifier: 'wengua.member.yearly', introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3, cycles: 1 } },
        { identifier: 'wengua.member.monthly', introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3, cycles: 1 } },
      ],
    })),
    checkTrialOrIntroductoryPriceEligibility: vi.fn(async () => {
      if (eligibilityFails) throw new Error('storekit');
      return status;
    }),
  },
}));
vi.mock('../src/services/accounts', async (orig) => ({ ...(await orig<object>()), ensureGuestAccount: async () => ({ id: 'u1' }) }));
vi.mock('../src/services/cloud', async (orig) => ({ ...(await orig<object>()), CLOUD: { revenueCatIosKey: 'appl_test' }, supabase: async () => ({}) }));
vi.mock('../src/services/comp', async (orig) => ({ ...(await orig<object>()), withComp: async (s: unknown) => s }));

const { appStore, trialDays } = await import('../src/services/store');

describe('App Store 免费试用', () => {
  beforeEach(() => {
    for (const k of Object.keys(status)) delete status[k];
    eligibilityFails = false;
  });

  it('三天就是三天', () => {
    expect(trialDays('DAY', 3)).toBe(3);
    expect(trialDays('WEEK', 1)).toBe(7);
  });

  it('有资格时两档都标 3 天', async () => {
    status['wengua.member.yearly'] = { status: 2 };
    status['wengua.member.monthly'] = { status: 2 };
    expect(await appStore.freeTrials!()).toEqual({ 'wengua.member.yearly': 3, 'wengua.member.monthly': 3 });
  });

  it('App Store 说不准（UNKNOWN）或查询出错，照样标出', async () => {
    status['wengua.member.yearly'] = { status: 0 };
    expect(await appStore.freeTrials!()).toEqual({ 'wengua.member.yearly': 3, 'wengua.member.monthly': 3 });
    eligibilityFails = true;
    expect(await appStore.freeTrials!()).toEqual({ 'wengua.member.yearly': 3, 'wengua.member.monthly': 3 });
  });

  it('用过试用的 Apple 账号不标', async () => {
    status['wengua.member.yearly'] = { status: 1 };
    status['wengua.member.monthly'] = { status: 3 };
    expect(await appStore.freeTrials!()).toEqual({});
  });
});
