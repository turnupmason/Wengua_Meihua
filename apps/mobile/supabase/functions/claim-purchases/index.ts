// Counts the caller's reading credits from RevenueCat's record of their App Store purchases, and
// copies their membership (the `member` entitlement's end) for reading_access(). Each store
// transaction is granted once (its id is the key); a transaction RevenueCat now reports for this
// account is moved here. Returns { plan, expiresAt, credits, unlocked }.
// Secrets: REVENUECAT_SECRET_KEY (RevenueCat → API keys → secret key, v1); STRIPE_PRODUCTS (web one-time
// products, see stripeUnits); STRIPE_YEARLY (optional, see yearlyIds).
import { admin, balance, cors, json, userOf } from '../_shared/common.ts';

// Units per product. Purchases on the web (Stripe, through RevenueCat) carry Stripe's price id as their
// product id (RevenueCat → Products → Wengua (Stripe)); new ones can also come from STRIPE_PRODUCTS.
const UNITS: Record<string, number> = {
  'wengua.reading.single': 1,
  'wengua.reading.pack5': 5,
  price_1UifTKCSRpJPE1R1HExfhfOk: 1, // 单次解卦 US$1.99 (Stripe)
  price_1UifTmCSRpJPE1R1Fxg9MWGG: 5, // 解卦五次 US$7.99 (Stripe)
  ...stripeUnits(),
};

/** STRIPE_PRODUCTS secret, e.g. "price_AAA=1,price_BBB=5" (Supabase → Edge Functions → Secrets). */
function stripeUnits(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const pair of (Deno.env.get('STRIPE_PRODUCTS') ?? '').split(',')) {
    const [id, n] = pair.split('=').map((x) => x.trim());
    if (/^(price|prod)_\w+$/.test(id ?? '') && Number(n) > 0) out[id] = Number(n);
  }
  return out;
}

const YEARLY = 'wengua.member.yearly';
const MONTHLY = 'wengua.member.monthly';
let offeringYearly: Set<string> | null = null;

/**
 * Every product id that is the yearly plan (2026-12-04, the user: 网页上买的年度会员，服务器目前会认成月度，
 * 要弄成 5 卦). A web purchase carries Stripe's id, not ours, and reading_access() counts only ours; so the
 * id RevenueCat puts in the offering's 年度 package ($rc_annual) is looked up for the web stores, plus any
 * set by hand in STRIPE_YEARLY ("price_AAA,prod_BBB").
 */
async function yearlyIds(userId: string): Promise<Set<string>> {
  if (offeringYearly) return offeringYearly;
  let found = false;
  const out = new Set<string>([YEARLY, 'price_1UifSHCSRpJPE1R1pwW6zBYD' /* 年度会员 US$69.99 (Stripe) */]);
  for (const id of (Deno.env.get('STRIPE_YEARLY') ?? '').split(',')) if (/^(price|prod)_\w+$/.test(id.trim())) out.add(id.trim());
  for (const platform of ['stripe', 'rc_billing']) {
    try {
      const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}/offerings`, {
        headers: { Authorization: `Bearer ${Deno.env.get('REVENUECAT_SECRET_KEY')}`, 'X-Platform': platform },
      });
      if (!r.ok) continue;
      const o = await r.json();
      for (const off of o?.offerings ?? []) for (const p of off?.packages ?? []) if (p?.identifier === '$rc_annual' && p?.platform_product_identifier) {
        out.add(String(p.platform_product_identifier));
        found = true;
      }
    } catch {
      // Not this platform; the other signs still apply.
    }
  }
  // Kept for the life of this instance once the offering answered; else asked again next time.
  if (found) offeringYearly = out;
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const user = await userOf(req.headers.get('Authorization'));
  if (!user) return json({ error: 'not signed in' }, 401);

  const rc = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(user.id)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('REVENUECAT_SECRET_KEY')}`, 'Content-Type': 'application/json' },
  });
  if (!rc.ok) return json({ error: 'store record unavailable' }, 502);
  const body = await rc.json();
  const bought = (body?.subscriber?.non_subscriptions ?? {}) as Record<string, { id: string; store_transaction_id?: string; purchase_date?: string; is_sandbox?: boolean }[]>;

  const rows = Object.entries(bought).flatMap(([productId, list]) =>
    UNITS[productId]
      ? list.map((p) => ({ transaction_id: p.store_transaction_id || p.id, user_id: user.id, product_id: productId, units: UNITS[productId], purchased_at: p.purchase_date ?? null }))
      : [],
  );
  const db = admin();
  // Membership: when the `member` entitlement runs until (null: never had it).
  const ent = body?.subscriber?.entitlements?.member as { expires_date?: string | null; purchase_date?: string | null; product_identifier?: string } | undefined;
  const expiresAt = ent?.expires_date ?? null;
  const active = !!expiresAt && new Date(expiresAt).getTime() > Date.now();
  const raw = ent?.product_identifier ?? null;
  const sub = raw ? (body?.subscriber?.subscriptions?.[raw] as { price?: { amount?: number; currency?: string } } | undefined) : undefined;
  // Yearly: our id or the web's yearly id; else a paid period past two months, or a yearly-sized price
  // (a 3-day free trial on the web is short, so the span alone would call it monthly).
  const span = ent?.purchase_date && expiresAt ? new Date(expiresAt).getTime() - new Date(ent.purchase_date).getTime() : 0;
  const yearly =
    !!raw &&
    (raw === YEARLY ||
      span > 62 * 86400_000 ||
      (sub?.price?.currency === 'USD' && Number(sub.price.amount) >= 30) ||
      (!raw.startsWith('wengua.') && (await yearlyIds(user.id)).has(raw)));
  // Stored under our own ids, so reading_access() gives the web's yearly plan its 5 a day as well.
  const productId = !raw ? null : yearly ? YEARLY : raw.startsWith('wengua.') ? raw : MONTHLY;
  const { error: memberError } = await db.from('memberships').upsert({ user_id: user.id, expires_at: expiresAt, product_id: productId, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (memberError) return json({ error: memberError.message }, 500);
  const plan = !active ? 'free' : yearly ? 'yearly' : 'monthly';
  if (rows.length) {
    const { error } = await db.from('credit_grants').upsert(rows, { onConflict: 'transaction_id' });
    if (error) return json({ error: error.message }, 500);
  }
  return json({ plan, expiresAt: active ? expiresAt : null, ...(await balance(db, user.id)) });
});
