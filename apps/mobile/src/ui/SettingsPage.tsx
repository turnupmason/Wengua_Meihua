/**
 * 设置（2026-12-03，用户真机试用后定）：一整页分组列表，照常见好用 App 的设置来排——账号与安全（名字、
 * 登录方式、会员、删除账号）、通用（语言、外观、声音、震动、动效）、起卦与历法（子时、入历时间、应期提醒）、
 * 帮助与关于；最底下单独一行「退出登录」。删除账号要再确认一次。从「我的」打开，← 或右滑回到「我的」。
 */
import { useState } from 'react';
import type { Strings } from '../domain/i18n';
import type { Settings } from '../domain/settings';
import { askReminderPermission, canRemind } from '../domain/reminders';
import { ICONS, Row } from './MeScreen';
import { useEdgeSwipeBack } from './edgeSwipe';
import { Avatar } from './ProfileSheet';
import { useStaff } from '../services/staff';
import '../me.css';

interface Props {
  t: Strings;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onClose: () => void;
  account?: { name: string; id: string; method: string; avatar?: string | null } | null;
  /** 个人资料 (头像与名字). */
  onProfile?: () => void;
  member?: { line: string; onOpen: () => void } | null;
  onReplayTour: () => void;
  onIntro?: () => void;
  onSite?: (page: 'welcome' | 'about') => void;
  onSignOut?: () => void;
  onDeleteAccount?: () => Promise<void>;
  onDebug?: () => void;
  /** 内部会员 (CompPage): shown only to staff accounts, which the server decides. */
  onComp?: () => void;
}

function Seg<T extends string>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="mx-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'is-on' : ''} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="mx-row mx-toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}

export function SettingsPage({ t, settings, onSettings, onClose, account, onProfile, member, onReplayTour, onIntro, onSite, onSignOut, onDeleteAccount, onDebug, onComp }: Props) {
  const swipe = useEdgeSwipeBack(onClose, 3);
  const staff = useStaff(onComp && account?.id ? account.id : null);
  const [remindDenied, setRemindDenied] = useState(false);
  const [asking, setAsking] = useState<'delete' | 'signout' | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onSettings({ ...settings, [k]: v });
  return (
    <div className="mx mx-settings" role="dialog" aria-modal="true" aria-label={t.settings} {...swipe}>
      <header className="mx-bar">
        <button type="button" className="mx-icon" onClick={onClose} aria-label={t.back}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2>{t.settings}</h2>
        <span className="mx-icon" aria-hidden="true" />
      </header>

      <main className="mx-body">
        {account && (
          <>
            <h3 className="mx-group-title">{t.setAccount}</h3>
            <section className="mx-group">
              {onProfile ? (
                <button type="button" className="mx-row mx-row-profile" onClick={onProfile}>
                  <Avatar name={account.name} avatar={account.avatar} className="mx-avatar is-small" />
                  <span>
                    {account.name}
                    {account.id && <small>ID {account.id}</small>}
                  </span>
                  <small>{t.profileRow}</small>
                  <i aria-hidden="true">›</i>
                </button>
              ) : (
                <div className="mx-row is-static">
                  <span>{account.name}</span>
                  {account.id && <small>ID {account.id}</small>}
                </div>
              )}
              <div className="mx-row is-static">
                <span>{t.setLoginBy}</span>
                <small>{t.setLoginNames[account.method] ?? account.method}</small>
              </div>
              {/* 问事录、收藏、笔记都随账号存在服务器上（services/vault）。 */}
              {account.id && (
                <div className="mx-row is-static">
                  <span>{t.setData}</span>
                  <small>{t.setDataLine}</small>
                </div>
              )}
              {member && <Row label={t.memberTitle} note={member.line.split(' · ')[0]} onClick={member.onOpen} />}
              {staff && onComp && <Row label={t.setComp} note={t.setCompLine} onClick={onComp} />}
              {onDeleteAccount && <Row label={t.accountDelete} onClick={() => setAsking('delete')} />}
            </section>
          </>
        )}

        <h3 className="mx-group-title">{t.setGeneral}</h3>
        <section className="mx-group">
          <div className="mx-row is-static mx-has-seg">
            <span>{t.setLanguage}</span>
            <Seg label={t.setLanguage} value={settings.lang} options={[['zh', '中文'], ['en', 'English']]} onPick={(v) => onSettings({ ...settings, lang: v, langChosen: true })} />
          </div>
          <div className="mx-row is-static mx-has-seg">
            <span>{t.setAppearance}</span>
            <Seg label={t.setAppearance} value={settings.theme} options={(['light', 'dark', 'system'] as const).map((m) => [m, t.themeNames[m]] as [typeof m, string])} onPick={(v) => set('theme', v)} />
          </div>
          <Toggle label={t.sound} on={settings.sound} onChange={(v) => set('sound', v)} />
          <Toggle label={t.haptics} on={settings.haptics} onChange={(v) => set('haptics', v)} />
          <Toggle label={t.reducedMotion} on={settings.reducedMotion} onChange={(v) => set('reducedMotion', v)} />
        </section>

        <h3 className="mx-group-title">{t.setCasting}</h3>
        <section className="mx-group">
          <label className="mx-row mx-select">
            <span>{t.setZi}</span>
            <select value={settings.ziHour} onChange={(e) => set('ziHour', e.target.value as Settings['ziHour'])}>
              <option value="zi-starts-next-day">{t.zi_next}</option>
              <option value="zi-late-same-day">{t.zi_same}</option>
            </select>
          </label>
          <label className="mx-row mx-select">
            <span>{t.setClock}</span>
            <select value={settings.calendarClock} onChange={(e) => set('calendarClock', e.target.value as Settings['calendarClock'])}>
              <option value="local-wallclock">{t.clock_local}</option>
              <option value="china-standard-time">{t.clock_cst}</option>
            </select>
          </label>
          {canRemind() && (
            <Toggle
              label={t.remindToggle}
              on={settings.timingReminders}
              onChange={async (on) => {
                if (on && !(await askReminderPermission())) {
                  setRemindDenied(true);
                  return;
                }
                setRemindDenied(false);
                set('timingReminders', on);
              }}
            />
          )}
        </section>
        {canRemind() && <p className="mx-note">{remindDenied ? t.remindDenied : t.remindNote}</p>}

        <h3 className="mx-group-title">{t.setHelp}</h3>
        <section className="mx-group">
          <Row icon={ICONS.intro} label={t.setTour} onClick={onReplayTour} />
          {onIntro && <Row icon={ICONS.study} label={t.meIntro} note={t.meIntroLine} onClick={onIntro} />}
          {onSite && <Row icon={ICONS.about} label={t.meAbout} onClick={() => onSite('about')} />}
          {onSite && <Row icon={ICONS.site} label={t.setSite} onClick={() => onSite('welcome')} />}
          {onDebug && <Row label={t.setDebug} onClick={onDebug} />}
        </section>

        {onSignOut && (
          <section className="mx-group">
            <Row label={t.signOut} tone="center" onClick={() => setAsking('signout')} />
          </section>
        )}
        <p className="mx-foot">问卦 · Wengua Labs</p>
      </main>

      {asking && (
        <div className="mx-alert-back" onClick={() => !busy && setAsking(null)}>
          <div className="mx-alert" role="alertdialog" aria-label={asking === 'delete' ? t.accountDelete : t.signOut} onClick={(e) => e.stopPropagation()}>
            <h3>{asking === 'delete' ? t.accountDelete : t.signOut}</h3>
            <p>{asking === 'delete' ? t.accountDeleteConfirm : t.setSignOutConfirm}</p>
            {note && <p role="status">{note}</p>}
            <div className="mx-alert-btns">
              <button type="button" disabled={busy} onClick={() => setAsking(null)}>
                {asking === 'delete' ? t.accountDeleteNo : t.setCancel}
              </button>
              <button
                type="button"
                className="is-danger"
                disabled={busy}
                onClick={async () => {
                  if (asking === 'signout') {
                    setAsking(null);
                    onSignOut?.();
                    return;
                  }
                  setBusy(true);
                  setNote(null);
                  try {
                    await onDeleteAccount?.();
                  } catch {
                    setNote(t.accountDeleteFailed);
                    setBusy(false);
                  }
                }}
              >
                {asking === 'delete' ? t.accountDeleteYes : t.signOut}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
