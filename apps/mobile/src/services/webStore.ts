/**
 * 网页版付款（2026-12-03）：Stripe，经 RevenueCat Web Billing。银行卡、Apple Pay、Google Pay、Link 等
 * Stripe 里开着的付款方式都能用（微信支付、支付宝待 Stripe 批准后自动出现）。买到的会员和次数记在同一个
 * 账号上，与 App 内购买共用：RevenueCat 用户就是 Supabase 账号，服务器照旧从 RevenueCat 的记录里数次数
 * （edge function claim-purchases），所以网页上买的会员在 App 里也有，反过来也一样。
 *
 * 只在浏览器里启用。公开 key 是 RevenueCat 里 Stripe 应用的 strp_…（内置在 services/cloud.ts，可用
 * VITE_REVENUECAT_WEB_KEY 换成别的，Web Billing 的 rcb_… 也能用）。
 * Stripe 导入的商品 ID 是 Stripe 的价格 ID price_…，与 App Store 的不同，所以按 Offering 里的套餐认商品：
 * default 的 $rc_monthly、$rc_annual 与自定义的 single、pack5 各放一个 App Store 商品和一个 Stripe 商品
 * （PACKAGE_PRODUCT）。商品 ID 与 App Store 相同时（Web Billing 的 rcb_）也认。
 * iOS App 里不出现，App 内仍按 Apple 规定走 App 内购买。
 */
import { ErrorCode, Purchases, type CustomerInfo, type Package } from '@revenuecat/purchases-js';
import { CLOUD, supabase } from './cloud';
import { withComp } from './comp';
import { isYearly, MEMBER_ENTITLEMENT, PRODUCTS, type PlanId, type ProductId, type PurchaseProvider, type ServerState } from '../domain/membership';

let rc: Purchases | null = null;

/** RevenueCat for the signed-in account (the web asks for a real sign-in before buying). */
async function ready(): Promise<{ purchases: Purchases; email: string | null }> {
  const sb = await supabase();
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  if (!u) throw new Error('no-account');
  if (!rc) rc = Purchases.configure({ apiKey: CLOUD.revenueCatWebKey, appUserId: u.id });
  else if (rc.getAppUserId() !== u.id) await rc.changeUser(u.id);
  return { purchases: rc, email: u.email ?? null };
}

/** Offering package → our product (the packages hold the App Store and the Stripe product side by side). */
export const PACKAGE_PRODUCT: Record<string, ProductId> = {
  $rc_monthly: 'wengua.member.monthly',
  $rc_annual: 'wengua.member.yearly',
  single: 'wengua.reading.single',
  pack5: 'wengua.reading.pack5',
};

/**
 * The plan of the active membership. A web purchase carries Stripe's id, so it is matched against the
 * product in the offering's 年度 package (2026-12-04, the user: 网页上买的年度会员…认成月度); the span is
 * only the fallback, since a 3-day free trial is short.
 */
export function subscriptionOf(info: CustomerInfo, all?: Map<string, Package>): { plan: PlanId; expiresAt: string | null } {
  const e = info.entitlements.active[MEMBER_ENTITLEMENT];
  if (!e) return { plan: 'free', expiresAt: null };
  const yearlyPkg = all?.get('wengua.member.yearly');
  const yearly = (!!yearlyPkg && productOf(yearlyPkg)?.identifier === e.productIdentifier) || isYearly(e.productIdentifier, e.latestPurchaseDate, e.expirationDate);
  return { plan: yearly ? 'yearly' : 'monthly', expiresAt: e.expirationDate ? e.expirationDate.toISOString() : null };
}

async function state(): Promise<ServerState> {
  const sb = await supabase();
  const { data, error } = await sb.functions.invoke('claim-purchases', { body: {} });
  if (error) throw error;
  return withComp({ plan: data?.plan ?? 'free', expiresAt: data?.expiresAt ?? null, credits: Number(data?.credits ?? 0), unlocked: Array.isArray(data?.unlocked) ? data.unlocked : [] });
}

/** An ISO 8601 period (P3D, P1W, P1M) in days; 0 when it cannot be read. */
export function isoDays(period: string | null | undefined): number {
  const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/.exec(period ?? '');
  if (!m) return 0;
  const [y, mo, w, d] = m.slice(1).map((x) => Number(x ?? 0));
  return y * 365 + mo * 30 + w * 7 + d;
}

/** A package's product (Stripe apps and Web Billing name the field differently across SDK versions). */
/**
 * The checkout page's language. RevenueCat names Simplified Chinese `zh_Hans`; the page's own lang
 * (`zh-Hans`) matched none of its keys and the checkout fell back to English (走查 2026-12-04).
 */
export const checkoutLocale = (lang = typeof document === 'undefined' ? '' : document.documentElement.lang) => (/^zh/i.test(lang) ? 'zh_Hans' : 'en');

const productOf = (p: Package) => p.webBillingProduct ?? p.rcBillingProduct;

/** Every package on sale, by our product id: the package's place in the offering, else its product's id. */
export function byProduct(all: Package[]): Map<string, Package> {
  const out = new Map<string, Package>();
  for (const p of all) {
    if (!productOf(p)) continue;
    const id = PACKAGE_PRODUCT[p.identifier] ?? productOf(p).identifier;
    if (!out.has(id)) out.set(id, p);
  }
  return out;
}

async function packages(purchases: Purchases): Promise<Map<string, Package>> {
  const offerings = await purchases.getOfferings();
  const current = offerings.current ? [offerings.current] : [];
  return byProduct([...current, ...Object.values(offerings.all)].flatMap((o) => o.availablePackages));
}

export const webStore: PurchaseProvider = {
  available: true,
  isTest: false,
  payer: 'stripe',
  async buy(product: ProductId) {
    try {
      const { purchases, email } = await ready();
      const pkg = (await packages(purchases)).get(product);
      if (!pkg) return { ok: false, error: 'product-not-found' };
      await purchases.purchase({ rcPackage: pkg, ...(email ? { customerEmail: email } : {}), selectedLocale: checkoutLocale() });
      return { ok: true, product, state: await state() };
    } catch (e) {
      const code = (e as { errorCode?: number })?.errorCode;
      return code === ErrorCode.UserCancelledError ? { ok: false, cancelled: true } : { ok: false, error: (e as Error)?.message ?? 'purchase-failed' };
    }
  },
  async restore() {
    const { purchases } = await ready();
    const sub = subscriptionOf(await purchases.getCustomerInfo(), await packages(purchases).catch(() => undefined));
    return sub.plan === 'free' ? null : sub;
  },
  async prices() {
    try {
      const { purchases } = await ready();
      const all = await packages(purchases);
      return Object.fromEntries((Object.keys(PRODUCTS) as ProductId[]).flatMap((id) => (all.get(id) ? [[id, productOf(all.get(id)!).price.formattedPrice]] : []))) as Partial<Record<ProductId, string>>;
    } catch {
      return {};
    }
  },
  /** The free trial a Web Billing / Stripe subscription carries (RevenueCat → Products), in days. */
  async freeTrials() {
    try {
      const { purchases } = await ready();
      const all = await packages(purchases);
      const out: Partial<Record<ProductId, number>> = {};
      for (const id of ['wengua.member.yearly', 'wengua.member.monthly'] as ProductId[]) {
        const phase = all.get(id) ? productOf(all.get(id)!).freeTrialPhase : null;
        const days = phase ? isoDays(phase.periodDuration) : 0;
        if (days) out[id] = days;
      }
      return out;
    } catch {
      return {};
    }
  },
  async sync() {
    try {
      await ready();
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
    // Stripe's own page for the subscription (change card, cancel).
    const { purchases } = await ready();
    const url = (await purchases.getCustomerInfo()).managementURL;
    if (url) window.open(url, '_blank', 'noopener');
  },
};
