/**
 * Membership sheet: current status and today's count, the reason it opened (daily limit, a
 * locked 断语, or browsing), yearly and monthly plans (each with 3 days free, when the store gives it), reading
 * credits (one, or ten in a pack) for the current reading, restore purchases, manage the
 * subscription, and the renewal terms with the privacy policy and terms the App Store requires.
 * Prices are the App Store's own when it can say them.
 */
import { native } from '../services/cloud';
import { useEffect, useRef, useState } from 'react';
import type { Strings } from '../domain/i18n';
import type { Lang } from '../domain/settings';
import { PRODUCTS, type Membership, type ProductId, type PurchaseProvider } from '../domain/membership';
import { LEGAL } from '../services/cloud';
import { BackLayer } from './edgeSwipe';

export type MembershipReason = 'browse' | 'limit' | 'judgment' | 'almanac';

interface Props {
  t: Strings;
  lang: Lang;
  membership: Membership;
  store: PurchaseProvider;
  reason: MembershipReason;
  /** The reading a credit would open. */
  castId?: string | null;
  onClose: () => void;
  onChanged: () => void;
}

export function MembershipSheet({ t, lang, membership, store, reason, castId = null, onClose, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const processing = useRef(false);
  const [note, setNote] = useState<string | null>(null);
  const [storePrices, setStorePrices] = useState<Partial<Record<ProductId, string>>>({});
  // Free trials the store will give this account, in days (none until it says so).
  const [trials, setTrials] = useState<Partial<Record<ProductId, number>>>({});
  const yearlyTrial = trials['wengua.member.yearly'] ?? 0;
  const monthlyTrial = trials['wengua.member.monthly'] ?? 0;
  // Re-read after test-store actions change membership or today's count.
  const [, setRev] = useState(0);
  useEffect(() => {
    let live = true;
    void store.prices?.().then((p) => live && setStorePrices(p));
    void store.freeTrials?.().then((d) => live && setTrials(d));
    return () => {
      live = false;
    };
  }, [store]);
  const member = membership.isMember();
  const full = !membership.canCast();
  const ent = membership.entitlement();
  const credits = membership.credits();
  // Opened because the server says today's casts are used (another device, or a count this device has
  // not seen): the line agrees with it, not「0/1」under「今日之卦已问」(走查 2026-12-04).
  const usedToday = reason === 'limit' ? Math.max(membership.castsToday(), membership.dailyLimit()) : membership.castsToday();
  const until = ent.expiresAt ? new Date(ent.expiresAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US') : '';
  // 内部会员 never runs out: no date is said.
  const status = ent.permanent ? t.memberPermanent : t.memberUntil.replace('{date}', until);
  // The store's own price (local currency), with the period said for a subscription (走查 2026-12-04: the
  // store gives only「$69.99」, and the sheet lost「/ 年」).
  const price = (id: ProductId) => {
    const own = storePrices[id];
    const p = PRODUCTS[id];
    if (!own) return p.price[lang];
    if (p.kind !== 'subscription' || own.includes('/')) return own;
    const per = p.months === 12 ? (lang === 'zh' ? '年' : 'year') : lang === 'zh' ? '月' : 'month';
    return `${own} / ${per}`;
  };
  const opening = !member && !!castId && reason === 'judgment';

  const perform = async (action: () => Promise<string | null>, failed = t.memberFailed) => {
    if (!store.available || processing.current) return;
    processing.current = true;
    setBusy(true);
    setNote(null);
    try {
      setNote(await action());
    } catch {
      setNote(failed);
    } finally {
      processing.current = false;
      setBusy(false);
    }
  };
  /** Opens the current reading with a credit (on the server in the app). */
  const spend = async () => {
    if (!castId) return true;
    if (store.unlock) {
      const state = await store.unlock(castId);
      if (!state) return false;
      membership.applyServer(state);
      return true;
    }
    return membership.useCredit(castId);
  };
  const buy = (id: ProductId) =>
    perform(async () => {
      const result = await store.buy(id);
      if (result.cancelled) return null;
      if (!result.ok) return t.memberFailed;
      if (result.state) {
        membership.applyServer(result.state);
        if (PRODUCTS[id].kind === 'consumable' && opening && !(await spend())) return t.memberFailed;
      } else {
        membership.grant(id, opening ? castId : null);
      }
      onChanged();
      return t.memberThanks;
    });
  const useCredit = () =>
    perform(async () => {
      if (!(await spend())) return t.memberFailed;
      onChanged();
      onClose();
      return null;
    });
  const restore = () =>
    perform(async () => {
      const restored = await store.restore();
      const state = await store.sync?.();
      if (state) membership.applyServer(state);
      else if (restored) membership.restore(restored);
      if (!restored && !(state && state.credits > 0)) return t.memberNothingToRestore;
      onChanged();
      return t.memberThanks;
    }, t.memberRestoreFailed);

  return (
    <div className="sheet-backdrop member-backdrop" onClick={onClose}>
      <BackLayer level={6} onBack={onClose} />
      <section className="sheet member-sheet" role="dialog" aria-label={t.memberTitle} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <div>
            <h2>{t.memberTitle}</h2>
            <p className="sheet-kicker">
              {member ? status : t.memberFree}{lang === 'zh' ? '，' : ' · '}{t.memberToday.replace('{n}', String(usedToday)).replace('{max}', String(membership.dailyLimit()))}
              {credits > 0 && ` · ${t.memberCredits(credits)}`}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label={t.close}>
            ✕
          </button>
        </header>
        <div className="sheet-body member-body">
          {member && (
            <div className="member-reason member-current">
              <h3>
                {ent.permanent ? t.memberPermanent : `${ent.plan === 'yearly' ? t.memberPlanYearly : t.memberPlanMonthly} · ${status}`}
              </h3>
              {full && <p>{t.memberFullToday.replace('{max}', String(membership.dailyLimit()))}</p>}
            </div>
          )}
          {!member && (reason === 'limit' || full) && (
            <div className="member-reason">
              <h3>{t.memberLimitTitle}</h3>
              <p>{t.memberLimitText}</p>
            </div>
          )}
          {!member && reason === 'almanac' && (
            <div className="member-reason">
              <h3>{t.memberAlmanacTitle}</h3>
              <p>{t.memberAlmanacText}</p>
            </div>
          )}
          {opening && credits > 0 && (
            <button type="button" className="single-unlock is-credit" disabled={busy || !store.available} onClick={useCredit}>
              {t.memberUseCredit(credits)}
            </button>
          )}
          {!store.available && <p className="member-note" role="status">{native() ? t.memberStorePending : t.memberWebPending}</p>}
          {store.isTest && <p className="member-test">{t.memberTestStore}</p>}
          {store.isTest && (
            <div className="btn-row member-dev">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  membership.resetToday();
                  setNote(null);
                  onChanged();
                  setRev((n) => n + 1);
                }}
              >
                {t.devResetToday}
              </button>
              {member && (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => {
                    membership.endSubscription();
                    onChanged();
                    setRev((n) => n + 1);
                  }}
                >
                  {t.devEndMember}
                </button>
              )}
            </div>
          )}
          {!member && (
            <>
              {/* 权益一条一行打勾，先看到能得到什么，再选方案（2026-12-03）。 */}
              {/* What the free plan gives, said beside what membership adds (新手试用 2026-12-04). */}
              <p className="member-free-note">{t.memberFreeNote}</p>
              <ul className="member-perks" aria-label={t.memberTitle}>
                {t.memberBenefits.split(' · ').map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className="plans">
                <button type="button" className="plan is-best" disabled={busy || !store.available} onClick={() => buy('wengua.member.yearly')}>
                  <span className="plan-name">{t.memberYearly}</span>
                  <span className="plan-price">{price('wengua.member.yearly')}</span>
                  {yearlyTrial > 0 && <span className="plan-sub plan-trial">{t.memberTrialTag(yearlyTrial)}</span>}
                  <span className="plan-tag">{t.memberSave}</span>
                </button>
                <button type="button" className="plan" disabled={busy || !store.available} onClick={() => buy('wengua.member.monthly')}>
                  <span className="plan-name">{t.memberMonthly}</span>
                  <span className="plan-price">{price('wengua.member.monthly')}</span>
                  {monthlyTrial > 0 && <span className="plan-sub plan-trial">{t.memberTrialTag(monthlyTrial)}</span>}
                </button>
              </div>
              {(yearlyTrial > 0 || monthlyTrial > 0) && (
                <p className="member-trial">
                  {t.memberTrial(yearlyTrial, monthlyTrial, price('wengua.member.yearly'), price('wengua.member.monthly'), store.payer === 'stripe')}
                </p>
              )}
            </>
          )}
          {!member && (
            <div className="plans plans-credits">
              {/* 单次（2026-12-04 用户：单次购买要加进去）：看着一卦时直接开这一卦；别处买下记为一次，随用随开。 */}
              <button type="button" className="plan" disabled={busy || !store.available} onClick={() => buy('wengua.reading.single')}>
                <span className="plan-name">{opening ? t.memberSingle : t.memberSingleAny}</span>
                <span className="plan-price">{price('wengua.reading.single')}</span>
                <span className="plan-sub">{opening ? t.memberSingleNow : t.memberSingleNote}</span>
              </button>
              <button type="button" className="plan" disabled={busy || !store.available} onClick={() => buy('wengua.reading.pack5')}>
                <span className="plan-name">{t.memberPack5}</span>
                <span className="plan-price">{price('wengua.reading.pack5')}</span>
                <span className="plan-sub">{t.memberPack5Note}</span>
                <span className="plan-tag">{t.memberPack5Tag}</span>
              </button>
            </div>
          )}
          {note && <p className="member-note" role="status">{note}</p>}
          {/* 断语何以可信：收成一行，想看再展开，不把价格挤到下面。 */}
          <details className="member-story">
            <summary>
              {t.modelStoryTitle}
              <small className="ms-more">{t.expand} ›</small>
              <small className="ms-less">{t.collapse}</small>
            </summary>
            {t.modelStory.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </details>
          <div className="member-links">
            <button type="button" className="text-btn member-restore" disabled={busy || !store.available} onClick={restore}>
              {t.memberRestore}
            </button>
            {member && store.manage && (
              <button type="button" className="text-btn member-restore" onClick={() => void store.manage?.()}>
                {t.memberManage}
              </button>
            )}
          </div>
          {store.available && <p className="member-fine">{store.isTest ? t.memberRenew : store.payer === 'stripe' ? t.memberRenewWeb : t.memberRenewApple}</p>}
          <p className="member-legal">
            <a href={LEGAL.terms} target="_blank" rel="noreferrer">
              {t.memberTerms}
            </a>
            <span aria-hidden="true"> · </span>
            <a href={LEGAL.privacy} target="_blank" rel="noreferrer">
              {t.memberPrivacy}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
