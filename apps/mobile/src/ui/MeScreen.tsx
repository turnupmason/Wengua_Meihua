/**
 * 我的（2026-12-03 第二版，用户真机试用后定）：照常见好用 App 的「我的」来排——头部是头像、名字和 ID，
 * 下面一张会员卡，问卦数字一排，最近问卦，然后分组的菜单：问卦（记录、应验、收藏、卦册）、了解问卦
 * （研习与校订、怎么用、关于我们），最后是设置。退出登录、删除账号收进「设置」（ui/SettingsPage），
 * 不再孤零零摆在页底。日间宣纸、夜间玄墨绿，样式在 me.css。
 */
import { useLayoutEffect, useRef } from 'react';
import type { Strings } from '../domain/i18n';
import type { CastRecord } from '../domain/cast';
import { BrandMark } from './BrandMark';
import { useEdgeSwipeBack } from './edgeSwipe';
import { Avatar, type ProfileDraft } from './ProfileSheet';
import '../me.css';

export interface MeData {
  name: string;
  /** 头像 (a data URL), or none: the name's first character. */
  avatar?: string | null;
  /** 个人资料: change the 头像 and the name (an account or a 道号; not a guest). */
  onSaveProfile?: (p: ProfileDraft) => Promise<'synced' | 'local'>;
  /** Short account id shown under the name (a guest has none). */
  id: string;
  guest: boolean;
  /** How the account signs in (apple, google, email…), shown in 设置. */
  method?: string;
  records: CastRecord[];
  saved: number;
  met: number;
  /** 应期回访 answers: 应了 / 没应 / 说不准. */
  tally: { happened: number; not: number; unsure: number };
  /** The 本卦 symbol of a record (䷃). */
  symbolOf: (r: CastRecord) => string;
  questionOf: (r: CastRecord) => string;
  onOpenRecord: (r: CastRecord) => void;
  onRecords: () => void;
  onSaved: () => void;
  onLibrary: () => void;
  /** 研习与校订 */
  onStudy?: () => void;
  /** 了解问卦：登录前那几页介绍（ui/FirstRun）。 */
  onIntro?: () => void;
  /** 官网首页或关于我们，在 App 里打开（ui/WebWelcome）。 */
  onSite?: (page: 'welcome' | 'about') => void;
  onSignIn: () => void;
  onSignOut: () => void;
  /** Purchases open (not 内测): the plan line, credits left, and the membership sheet. */
  /** `kind`: free (开通), paid (查看), permanent (内部永久会员：只标「已开通」，没有可买的). */
  member?: { line: string; credits: number; onOpen: () => void; kind?: 'free' | 'paid' | 'permanent' };
  /** An online account: delete it and what the server keeps for it. */
  onDeleteAccount?: () => Promise<void>;
}

const day = (r: CastRecord, lang: 'zh' | 'en') => {
  const d = new Date(r.createdAt);
  return lang === 'en' ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getMonth() + 1}月${d.getDate()}日`;
};

export const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
export const ICONS = {
  records: 'M6 4.5h12v15H6zM9 8.5h6M9 12h6M9 15.5h4',
  hits: 'M12 3.5a8.5 8.5 0 1 0 8.5 8.5M12 7.5a4.5 4.5 0 1 0 4.5 4.5M12 11a1 1 0 1 0 1 1M13.5 10.5l6-6M17 4.5h2.5V7',
  saved: 'M12 19.5s-7-4.3-7-9.7A3.9 3.9 0 0 1 12 7.4a3.9 3.9 0 0 1 7 2.4c0 5.4-7 9.7-7 9.7z',
  book: 'M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h9.5',
  study: 'M4 5.5c2.5-1 5-1 8 1 3-2 5.5-2 8-1V19c-2.5-1-5-1-8 1-3-2-5.5-2-8-1zM12 6.5V20',
  intro: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 10.5V16M12 7.5v.5',
  about: 'M4.5 19.5V9l7.5-5 7.5 5v10.5zM9.5 19.5v-5h5v5',
  site: 'M3.5 12h17M12 3.5c2.6 2.4 3.6 5.2 3.6 8.5s-1 6.1-3.6 8.5c-2.6-2.4-3.6-5.2-3.6-8.5S9.4 5.9 12 3.5zM12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
};

/** One row of a grouped list: icon, label, a note on the right, and ›. */
export function Row({ icon, label, note, onClick, tone }: { icon?: string; label: string; note?: string; onClick?: () => void; tone?: 'danger' | 'center' }) {
  return (
    <button type="button" className={`mx-row${tone ? ` is-${tone}` : ''}`} onClick={onClick}>
      {icon && <Icon d={icon} />}
      <span>{label}</span>
      {note && <small>{note}</small>}
      {!tone && <i aria-hidden="true">›</i>}
    </button>
  );
}

/**
 * Where 我的 was scrolled to when one of its pages was opened (问卦记录, 收藏, 卦册, 设置…): coming back
 * shows the same place, not the top (2026-12-03, the user's report). Closing 我的 forgets it.
 */
let keptScroll: number | null = null;

export function MeScreen({ t, lang, data, onClose, onSettings, onProfile }: { t: Strings; lang: 'zh' | 'en'; data: MeData; onClose: () => void; onSettings: () => void; onProfile?: () => void }) {
  const { records, tally } = data;
  // How many 应期 the visitor has come back to answer. No 应验率: a rate from a handful of answers
  // reads like a verified accuracy, which it is not (2026-11-14 review).
  const answered = tally.happened + tally.not + tally.unsure;
  const recent = records.slice(0, 3);
  const name = data.name || t.meGuest;
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (keptScroll != null && box.current) box.current.scrollTop = keptScroll;
    keptScroll = null;
  }, []);
  /** Opens one of 我的's pages, remembering where 我的 was. */
  const go =
    <A extends unknown[]>(f?: (...a: A) => void) =>
    (...a: A) => {
      keptScroll = box.current?.scrollTop ?? null;
      f?.(...a);
    };
  const close = () => {
    keptScroll = null;
    onClose();
  };
  const swipe = useEdgeSwipeBack(close);
  data = {
    ...data,
    onOpenRecord: go(data.onOpenRecord),
    onRecords: go(data.onRecords),
    onSaved: go(data.onSaved),
    onLibrary: go(data.onLibrary),
    onStudy: data.onStudy && go(data.onStudy),
    onIntro: data.onIntro && go(data.onIntro),
    onSite: data.onSite && go(data.onSite),
    member: data.member && { ...data.member, onOpen: go(data.member.onOpen) },
  };
  onSettings = go(onSettings);
  onProfile = onProfile && go(onProfile);
  return (
    <div ref={box} className="mx mx-me" role="dialog" aria-modal="true" aria-label={t.meTitle} {...swipe}>
      <header className="mx-bar">
        <button type="button" className="mx-icon" onClick={close} aria-label={t.back}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2>{t.meTitle}</h2>
        <button type="button" className="mx-icon" onClick={onSettings} aria-label={t.settings} title={t.settings}>
          <Icon d={ICONS.gear} />
        </button>
      </header>

      <main className="mx-body">
        {/* 头像和名字：点一下改（ui/ProfileSheet）。 */}
        <section className="mx-profile">
          {onProfile ? (
            <button type="button" className="mx-profile-btn" onClick={onProfile} aria-label={t.profileEdit}>
              <Avatar name={name} avatar={data.avatar} />
              <div>
                <p className="mx-name">{name}</p>
                <p className="mx-sub">
                  {data.id ? `ID ${data.id} · ` : ''}
                  <span className="mx-sub-edit">{t.profileEdit} ›</span>
                </p>
              </div>
            </button>
          ) : (
            <>
              <Avatar name={name} avatar={data.avatar} />
              <div>
                <p className="mx-name">{name}</p>
                <p className="mx-sub">{!data.guest && data.id ? `ID ${data.id}` : t.meMotto}</p>
              </div>
            </>
          )}
          {data.guest && (
            <button type="button" className="mx-pill" onClick={data.onSignIn}>
              {t.meSignIn}
            </button>
          )}
        </section>

        {/* 会员卡：玄墨绿底、香槟金字，与开篇一套。内测时写全部开放。 */}
        <section className="mx-member">
          <span className="mx-member-mark" aria-hidden="true">
            <BrandMark />
          </span>
          <div>
            <p className="mx-member-title">{data.member ? t.meMemberTitle : t.meBetaTitle}</p>
            <p className="mx-member-text">
              {data.member ? (
                <>
                  {data.member.line}
                  {data.member.credits > 0 && ` · ${t.memberCredits(data.member.credits)}`}
                </>
              ) : (
                t.meBetaText
              )}
            </p>
          </div>
          {data.member?.kind === 'permanent' ? (
            <em className="mx-member-tag">{t.memberOpened}</em>
          ) : data.member ? (
            <button type="button" className="mx-member-btn" onClick={data.member.onOpen}>
              {data.member.kind === 'paid' ? t.memberView : t.memberBuy}
            </button>
          ) : (
            <em className="mx-member-tag">{t.meBetaOn}</em>
          )}
        </section>

        <section className="mx-card mx-stats">
          <button type="button" onClick={data.onRecords}>
            <b>{records.length}</b>
            <span>{t.meCasts}</span>
          </button>
          <button type="button" onClick={data.onSaved}>
            <b>{data.saved}</b>
            <span>{t.meSaved}</span>
          </button>
          <button type="button" onClick={data.onLibrary}>
            <b>
              {data.met}
              <small>/64</small>
            </b>
            <span>{t.meMet}</span>
          </button>
          <button type="button" onClick={data.onRecords}>
            <b>{answered}</b>
            <span>{t.meAnswered}</span>
          </button>
        </section>

        <section className="mx-card">
          <div className="mx-card-head">
            <h3>{t.meRecent}</h3>
            {records.length > 0 && (
              <button type="button" onClick={data.onRecords}>
                {t.meAll} ›
              </button>
            )}
          </div>
          {recent.length === 0 ? (
            <p className="mx-empty">{t.meNoCasts}</p>
          ) : (
            <ul className="mx-recent">
              {recent.map((r) => (
                <li key={r.castId}>
                  <button type="button" onClick={() => data.onOpenRecord(r)}>
                    <span className="mx-hex" aria-hidden="true">{data.symbolOf(r)}</span>
                    <span className="mx-recent-text">
                      <b>{data.questionOf(r)}</b>
                      <small>
                        {r.stages.primary.name} → {r.stages.changed.name}
                      </small>
                    </span>
                    <time>{day(r, lang)}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mx-group">
          <Row icon={ICONS.records} label={t.meRecords} note={t.meCount(records.length)} onClick={data.onRecords} />
          <Row icon={ICONS.hits} label={t.meHits} note={answered ? t.meHitsLine(answered) : t.meHitsNone} onClick={data.onRecords} />
          <Row icon={ICONS.saved} label={t.meSavedRow} note={t.meCount(data.saved)} onClick={data.onSaved} />
          <Row icon={ICONS.book} label={t.meBook} note={t.meMetLine(data.met)} onClick={data.onLibrary} />
        </section>

        <section className="mx-group">
          {data.onStudy && <Row icon={ICONS.study} label={t.meStudy} onClick={data.onStudy} />}
          {data.onIntro && <Row icon={ICONS.intro} label={t.meIntro} note={t.meIntroLine} onClick={data.onIntro} />}
          {data.onSite && <Row icon={ICONS.about} label={t.meAbout} note={t.meAboutLine} onClick={() => data.onSite?.('about')} />}
        </section>

        <section className="mx-group">
          <Row icon={ICONS.gear} label={t.settings} note={t.meSettingsLine} onClick={onSettings} />
        </section>

        <p className="mx-foot">问卦 · Wengua Labs</p>
      </main>
    </div>
  );
}
