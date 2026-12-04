/**
 * App Store purchases through RevenueCat (iOS app only; see membership.ts for the products).
 *
 * - The RevenueCat user is the Supabase account (a guest has an anonymous one), so a purchase
 *   always has an owner and follows the visitor to a real account (accounts.ts, adopt-guest).
 * - 月度 / 年度会员 give the entitlement `member`; RevenueCat reads it from the App Store.
 * - 单次 / 5 次香火包 give reading credits. The server counts them from RevenueCat's record of the
 *   purchases (edge function claim-purchases) and spends them (spend_credit), so they cannot be
 *   made up on the device.
 */
import { Purchases, type CustomerInfo } from '@revenuecat/purchases-capacitor';
import { CLOUD, supabase } from './cloud';
import { ensureGuestAccount } from './accounts';
import { withComp } from './comp';
import { isYearly, MEMBER_ENTITLEMENT, PRODUCTS, type PlanId, type ProductId, type PurchaseProvider, type ServerState } from '../domain/membership';

let configured: Promise<string> | null = null;

/** Configures RevenueCat for the current account (made as a guest if there is none). */
async function ready(): Promise<string> {
  const user = await ensureGuestAccount();
  if (!user) throw new Error('no-account');
  if (!configured) {
    configured = Purchases.configure({ apiKey: CLOUD.revenueCatIosKey, appUserID: user.id }).then(() => user.id);
    return configured;
  }
  const current = await configured;
  if (current !== user.id) {
    await Purchases.logIn({ appUserID: user.id });
    configured = Promise.resolve(user.id);
  }
  return user.id;
}

function subscriptionOf(info: CustomerInfo): { plan: PlanId; expiresAt: string | null } {
  const e = info.entitlements.active[MEMBER_ENTITLEMENT];
  if (!e) return { plan: 'free', expiresAt: null };
  return { plan: isYearly(e.productIdentifier, e.latestPurchaseDate, e.expirationDate) ? 'yearly' : 'monthly', expiresAt: e.expirationDate ?? null };
}

/** Credits and unlocks from the server, after it has counted any new purchase. */
async function credits(): Promise<{ credits: number; unlocked: string[] }> {
  const sb = await supabase();
  const { data, error } = await sb.functions.invoke('claim-purchases', { body: {} });
  if (error) throw error;
  return { credits: Number(data?.credits ?? 0), unlocked: Array.isArray(data?.unlocked) ? data.unlocked : [] };
}

async function state(info?: CustomerInfo): Promise<ServerState> {
  await ready();
  const ci = info ?? (await Purchases.getCustomerInfo()).customerInfo;
  return withComp({ ...subscriptionOf(ci), ...(await credits()) });
}

/** An introductory period in days (App Store units: DAY, WEEK, MONTH, YEAR). */
export function trialDays(unit: string, n: number): number {
  const per: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
  return (per[String(unit).toUpperCase()] ?? 0) * n;
}

const cancelled = (e: unknown) => {
  const x = e as { userCancelled?: boolean; code?: string | number };
  return !!x?.userCancelled || String(x?.code) === '1';
};

export const appStore: PurchaseProvider = {
  available: true,
  isTest: false,
  async buy(product: ProductId) {
    try {
      await ready();
      const { products } = await Purchases.getProducts({ productIdentifiers: [product] });
      const p = products.find((x) => x.identifier === product);
      if (!p) return { ok: false, error: 'product-not-found' };
      const res = await Purchases.purchaseStoreProduct({ product: p });
      return { ok: true, product, state: await state(res.customerInfo) };
    } catch (e) {
      return cancelled(e) ? { ok: false, cancelled: true } : { ok: false, error: (e as Error)?.message ?? 'purchase-failed' };
    }
  },
  async restore() {
    await ready();
    const { customerInfo } = await Purchases.restorePurchases();
    const sub = subscriptionOf(customerInfo);
    return sub.plan === 'free' ? null : sub;
  },
  async prices() {
    try {
      await ready();
      const ids = Object.keys(PRODUCTS) as ProductId[];
      const { products } = await Purchases.getProducts({ productIdentifiers: ids });
      return Object.fromEntries(products.map((p) => [p.identifier, p.priceString])) as Partial<Record<ProductId, string>>;
    } catch {
      return {};
    }
  },
  async freeTrials() {
    try {
      await ready();
      const ids: ProductId[] = ['wengua.member.yearly', 'wengua.member.monthly'];
      const { products } = await Purchases.getProducts({ productIdentifiers: ids });
      // Eligibility asked on its own: if StoreKit cannot say (an error, or UNKNOWN = 0), the trial the
      // product carries is still shown — Apple's own sheet states the terms at purchase. Only a clear
      // INELIGIBLE (1, the account has had one) or NO_INTRO_OFFER_EXISTS (3) hides it.
      const status = await Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: ids }).catch(() => ({}) as Record<string, { status?: number }>);
      const out: Partial<Record<ProductId, number>> = {};
      for (const id of ids) {
        const intro = products.find((p) => p.identifier === id)?.introPrice;
        const st = (status as Record<string, { status?: number } | undefined>)[id]?.status;
        // Only a free introductory period is a trial (a paid first period is not spoken of as one).
        if (!intro || intro.price !== 0 || st === 1 || st === 3) continue;
        const days = trialDays(intro.periodUnit, intro.periodNumberOfUnits * Math.max(1, intro.cycles));
        if (days) out[id] = days;
      }
      return out;
    } catch {
      return {};
    }
  },
  async sync() {
    try {
      return await state();
    } catch {
      return null;
    }
  },
  async unlock(castId: string) {
    const sb = await supabase();
    const { data, error } = await sb.rpc('spend_credit', { p_cast_id: castId });
    if (error || !data?.ok) return null;
    return state();
  },
  async manage() {
    // The App Store's own page for the visitor's subscriptions.
    window.open('https://apps.apple.com/account/subscriptions', '_system');
  },
};
