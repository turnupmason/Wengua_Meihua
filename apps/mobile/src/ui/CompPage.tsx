/**
 * 内部会员（2026-12-04，用户：「我作为 CEO 可以自己生成，就是永久享受会员，给我自己亲人之类的」）。
 * 只有 staff 账号在「设置」里看得到这一行。按邮箱、手机号或账号 ID 开永久会员（按年度会员的权益），
 * 一行一个，随时收回。真正的判定在服务器（services/staff.ts）。
 */
import { useCallback, useEffect, useState } from 'react';
import type { Strings } from '../domain/i18n';
import { grantComp, listComp, ownId, revokeComp, type CompMember } from '../services/staff';
import { useEdgeSwipeBack } from './edgeSwipe';
import '../me.css';

interface Props {
  t: Strings;
  lang: 'zh' | 'en';
  onClose: () => void;
  /** After a change that may touch the signed-in account's own membership. */
  onChanged?: () => void;
}

export function CompPage({ t, lang, onClose, onChanged }: Props) {
  const swipe = useEdgeSwipeBack(onClose, 4);
  const [list, setList] = useState<CompMember[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [account, setAccount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [asking, setAsking] = useState<CompMember | null>(null);
  // The signed-in account's own id, for 「给自己开」.
  const [selfId, setSelfId] = useState<string | null>(null);
  useEffect(() => {
    void ownId().then(setSelfId);
  }, []);

  const load = useCallback(async () => {
    try {
      setList(await listComp());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const grant = async (who: string, label: string) => {
    if (!who.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    const r = await grantComp(who, label);
    setBusy(false);
    if (r.ok) {
      setMsg(t.compGranted(shown(r.account)));
      setAccount('');
      setNote('');
      await load();
      onChanged?.();
    } else setMsg(r.error === 'not-found' ? t.compNotFound : r.error === 'guest' ? t.compGuest : t.compFailed);
  };
  // Supabase keeps a phone number without its +.
  const shown = (account: string) => (/^\d{6,15}$/.test(account) ? `+${account}` : account);
  const date = (iso: string) => new Date(iso).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US');
  const selfListed = !!selfId && !!list?.some((m) => m.userId === selfId);

  return (
    <div className="mx mx-comp" role="dialog" aria-modal="true" aria-label={t.compTitle} {...swipe}>
      <header className="mx-bar">
        <button type="button" className="mx-icon" onClick={onClose} aria-label={t.back}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2>{t.compTitle}</h2>
        <span className="mx-icon" aria-hidden="true" />
      </header>

      <main className="mx-body">
        <p className="mx-note mx-comp-lead">{t.compLead}</p>

        <h3 className="mx-group-title">{t.compAdd}</h3>
        <form
          className="mx-group"
          onSubmit={(e) => {
            e.preventDefault();
            void grant(account, note);
          }}
        >
          <label className="mx-row mx-field">
            <span>{t.compAccount}</span>
            <input
              value={account}
              maxLength={120}
              placeholder={t.compAccountHint}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              onChange={(e) => {
                setMsg(null);
                setAccount(e.target.value);
              }}
            />
          </label>
          <label className="mx-row mx-field">
            <span>{t.compNote}</span>
            <input value={note} maxLength={40} placeholder={t.compNoteHint} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button type="submit" className="mx-row is-center mx-comp-go" disabled={busy || !account.trim()}>
            <span>{busy ? t.compBusy : t.compGrant}</span>
          </button>
        </form>
        {selfId && list && !selfListed && (
          <section className="mx-group">
            <button type="button" className="mx-row is-center" disabled={busy} onClick={() => void grant(selfId, t.compSelfNote)}>
              <span>{t.compSelf}</span>
            </button>
          </section>
        )}
        {msg && (
          <p className="mx-note mx-note-strong" role="status">
            {msg}
          </p>
        )}

        <h3 className="mx-group-title">{list ? t.compListTitle(list.length) : t.compListTitle(0)}</h3>
        <section className="mx-group">
          {!list && !loadFailed && <div className="mx-row is-static"><span>{t.compLoading}</span></div>}
          {loadFailed && (
            <button type="button" className="mx-row is-center" onClick={() => void load()}>
              <span>{t.compLoadFailed}</span>
            </button>
          )}
          {list && !list.length && <div className="mx-row is-static"><span className="mx-comp-empty">{t.compEmpty}</span></div>}
          {list?.map((m) => (
            <div key={m.userId} className="mx-row is-static mx-comp-item">
              <span>
                {m.note || shown(m.account)}
                <small>
                  {m.note ? `${shown(m.account)} · ` : ''}
                  {t.compSince(date(m.grantedAt))}
                  {m.userId === selfId ? ` · ${t.compIsSelf}` : ''}
                </small>
              </span>
              <button type="button" className="mx-comp-revoke" onClick={() => setAsking(m)}>
                {t.compRevoke}
              </button>
            </div>
          ))}
        </section>
      </main>

      {asking && (
        <div className="mx-alert-back" onClick={() => !busy && setAsking(null)}>
          <div className="mx-alert" role="alertdialog" aria-label={t.compRevoke} onClick={(e) => e.stopPropagation()}>
            <h3>{t.compRevoke}</h3>
            <p>{t.compRevokeConfirm(asking.note || shown(asking.account))}</p>
            <div className="mx-alert-btns">
              <button type="button" disabled={busy} onClick={() => setAsking(null)}>
                {t.setCancel}
              </button>
              <button
                type="button"
                className="is-danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const ok = await revokeComp(asking.userId);
                  setBusy(false);
                  setAsking(null);
                  setMsg(ok ? t.compRevoked : t.compFailed);
                  await load();
                  onChanged?.();
                }}
              >
                {t.compRevoke}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
