/**
 * Opening screen. On paper (2026-11-15) it is the one dark page of the app: 玄墨绿 with 香槟金 —
 * WENGUA and 梅花易数 at the top, the brand mark (门 around 兑, ui/BrandMark), 「问卦」, the motto and one line under it,
 * then 「轻触 · 开卷」. Every page after it is 宣纸.
 * In the hall build: the painted moonlit courtyard (docs/art-reference/sanqing-entrance) and the name in gold;
 * the tap dissolves this screen and the camera walks from the forecourt into the hall.
 */
import { useEffect, useState } from 'react';
import { BrandMark, BrandName } from './BrandMark';
import { goHomepage, onWeb } from './WebWelcome';
import { isSceneReady, onSceneReady } from '../scene/readiness';
import type { Strings } from '../domain/i18n';
import { WALK_IN_FILES, walkInUrl } from './walkInArt';
import { PAPER } from './paper';
import { MEIHUA_OPEN } from '../domain/launch';
import type { AuthProvider, Profile, SignInMethod } from '../domain/profile';
import { COUNTRIES, codeOf, defaultCountry, e164 } from '../domain/phone';

interface Props {
  t: Strings;
  /** `title`: tap to enter; `login`: the sign-in card (first visit, or after changing name). */
  mode?: 'title' | 'login';
  profile?: Profile | null;
  auth?: AuthProvider;
  onSignIn?: (method: SignInMethod, name: string, email?: { email?: string; phone?: string; code: string; password?: string }) => void;
  /** 登录卡片「断语何以可信」：App 里重开登录前的介绍页（ui/FirstRun）。 */
  onAbout?: () => void;
  /** The 3D courtyard is rendering behind: drop the painted backdrop and show it. */
  live?: boolean;
  /** Loading progress 0..1, or null once ready. */
  progress: number | null;
  error?: string | null;
  leaving: boolean;
  onEnter: () => void;
  onRetry?: () => void;
  /** Returning visitor: sign out from the title screen and show the sign-in card. */
  onSwitch?: () => void;
  /** Just signed in: the 三清 dim, 「欢迎入殿」 shows, then the screen gives way to the hall. */
  welcoming?: boolean;
  signInError?: string | null;
}

/**
 * Over the live 3D gate: true once the scene is ready (or after a while regardless), so the
 * painted backdrop cross-fades to a scene that is already drawn instead of one still building.
 */
function useSceneShown(live: boolean) {
  const [shown, setShown] = useState(() => !live || isSceneReady());
  useEffect(() => {
    if (!live || shown) return;
    const off = onSceneReady(() => setShown(true));
    const fallback = window.setTimeout(() => setShown(true), 12000);
    return () => {
      off();
      window.clearTimeout(fallback);
    };
  }, [live, shown]);
  return shown;
}

export function Splash({ t, progress, error, leaving, onEnter, onRetry, onSwitch, mode = 'title', profile, auth, onSignIn, onAbout, live = false, welcoming = false, signInError }: Props) {
  const sceneShown = useSceneShown(live && progress === null);
  // Over the live gate, 「轻触 · 入殿」 waits until the gate is drawn.
  const titleReady = progress === null && !error && mode === 'title';
  const ready = titleReady && sceneShown;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  // 邮箱 › 密码登录 (2026-12-04): the company's internal accounts sign in with a password.
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  // 显示密码（2026-12-04 用户：要有一个显示密码的按钮，不然想看打没打错都不行）。
  const [showPassword, setShowPassword] = useState(false);
  // Which code form is open: 邮箱 or 手机号 (one at a time).
  const [open, setOpen] = useState<'email' | 'phone' | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [country, setCountry] = useState(() => defaultCountry());
  const [phone, setPhone] = useState('');
  // 手机号登录只在账号服务接好短信后出现（services/accounts phoneLoginReady）。
  const [phoneOn, setPhoneOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void auth?.phoneReady?.().then((on) => alive && setPhoneOn(on));
    return () => {
      alive = false;
    };
  }, [auth]);
  const can = (m: SignInMethod) => !!auth?.methods.includes(m) && (m !== 'phone' || phoneOn);
  // The ways in (2026-11-17, the US App Store first: Apple, Google, an email code; 2026-12-03 a phone
  // code once the SMS provider is on). One not connected yet says so when tapped.
  const providers = [
    { method: 'apple', label: t.loginApple },
    { method: 'google', label: t.loginGoogle },
    { method: 'email', label: t.loginEmail },
    ...(phoneOn ? [{ method: 'phone', label: t.loginPhone } as const] : []),
  ] as const;
  const provider = (method: (typeof providers)[number]['method']) => {
    if (!can(method)) return setNotice(t.loginPending);
    setNotice(null);
    if (method === 'email' || method === 'phone') {
      setOpen((was) => (was === method ? null : method));
      setCodeSent(false);
      setCode('');
    } else onSignIn?.(method, '');
  };
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const fullPhone = e164(codeOf(country), phone);
  const sendCode = async () => {
    if (open === 'phone' ? !fullPhone : !validEmail) return setNotice(open === 'phone' ? t.loginPhoneBad : t.loginEmailBad);
    const send = open === 'phone' ? auth?.sendPhoneCode && (() => auth.sendPhoneCode!(fullPhone!)) : auth?.sendCode && (() => auth.sendCode!(email));
    if (!send || sending) return;
    setSending(true);
    setNotice(null);
    try {
      await send();
      setCodeSent(true);
      setNotice(open === 'phone' ? t.loginPhoneCodeSent : t.loginCodeSent);
    } catch {
      setNotice(t.loginFailed);
    } finally {
      setSending(false);
    }
  };
  const verify = () => onSignIn?.(open === 'phone' ? 'phone' : 'email', '', open === 'phone' ? { phone: fullPhone ?? '', code } : { email, code });
  // Until an account service is connected, the ways in that work now (guest, a name kept on this
  // device) come first and plainest; the four account buttons stay, smaller, below them.
  const anyProvider = providers.some((p) => can(p.method));
  const nameLine = auth?.methods.includes('local') ? (
    <div className="name-line">
      <input value={name} maxLength={16} placeholder={t.loginNamePlaceholder} aria-label={t.loginNameLabel} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
      <button type="submit" disabled={!name.trim()} aria-label={t.loginEnter}>
        {t.loginEnterShort} →
      </button>
    </div>
  ) : null;
  const guest = auth?.methods.includes('guest') ? (
    <button type="button" className={`login-guest v2 ${anyProvider ? '' : 'is-primary'}`} onClick={() => onSignIn?.('guest', '')}>
      {t.loginGuest}
    </button>
  ) : null;
  const login = mode === 'login' && progress === null;
  return (
    // Tapping anywhere on the title enters (the 「轻触 · 入殿」 button is there for keyboards and readers).
    <div className={`splash ${leaving ? 'is-leaving' : ''} ${mode === 'login' && progress === null ? 'is-login' : ''} ${live && progress === null ? 'is-live' : ''} ${sceneShown ? 'scene-shown' : ''} ${welcoming ? 'is-welcome' : ''}`} onClick={ready && !leaving ? onEnter : undefined}>
      {/* The artist's moonlit courtyard, framed exactly as the walk-in holds it at the title, so the
          loading screen, the title and the start of the walk are one picture. */}
      {/* On paper (ui/paper.ts) no courtyard: the brand page in 玄墨绿 and 香槟金. */}
      {PAPER ? (
        <>
          <div className="splash-top" aria-hidden="true">
            <span className="splash-latin">{t.appLatin}</span>
            <span><BrandName name={t.productName} /></span>
          </div>
          <div className="splash-emblem" aria-hidden="true">
            <BrandMark />
          </div>
        </>
      ) : (
        <div className="splash-art walkin-plate" style={{ backgroundImage: `url(${walkInUrl(WALK_IN_FILES.courtyard)})`, transform: 'translate(-50%, -50%) scale(1.02)' }} aria-hidden="true" />
      )}

      {!PAPER && mode === 'login' && progress === null && (
        // The Three Pure Ones (the artist's key art) behind the sign-in card. The face is kept clear and
        // bright; the shade gathers from the shoulders down, where the buttons are.
        <div className="splash-key" aria-hidden="true" style={{ backgroundImage: `linear-gradient(180deg, rgba(6, 6, 10, 0.6) 0%, rgba(6, 6, 10, 0.18) 16%, rgba(6, 6, 10, 0) 26%, rgba(6, 6, 10, 0.04) 46%, rgba(6, 6, 10, 0.55) 57%, rgba(5, 5, 8, 0.9) 68%, rgba(4, 4, 6, 0.97) 100%), url(${import.meta.env.BASE_URL}art/sanqing.webp)` }} />
      )}
      <div className="splash-title">
        <h1>{t.appName}</h1>
        <p>{t.splashSub}</p>
        {PAPER ? !login && <p className="splash-line">{t.splashLine}</p> : !login && <p className="model-badge">{t.modelBadge}</p>}
      </div>
      {login && (
        // 电脑上（2026-12-02）：左边是问卦的名字与三句要点，右边一张登录卡。手机上不显示。
        <ul className="login-side" aria-hidden="true">
          <li><b>自研易学模型</b><span>二十余部古籍人工校理为训练数据，专为梅花易数体用断法训练</span></li>
          <li><b>一盘一篇</b><span>每一问按卦、动爻、月令分 4,608 种情形，各写一篇，逐篇审定</span></li>
          <li><b>应期到日</b><span>自起卦之日推算，写明哪几天、应何事、或吉或凶</span></li>
        </ul>
      )}

      <div className="splash-foot">
        {error ? (
          <>
            <p className="error" role="alert">
              {t.loadFailed}
            </p>
            <button className="ghost-btn" onClick={onRetry}>
              {t.retry}
            </button>
          </>
        ) : login ? (
          <form
            className="login-v2"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) onSignIn?.('local', name);
            }}
          >
            <div className="login-head">
              <h2>登录问卦</h2>
              <p>{phoneOn ? '用 Apple、Google、邮箱或手机号验证码登录，不用另设密码。' : '用 Apple、Google 或邮箱验证码登录，不用另设密码。'}</p>
            </div>
            {!anyProvider && guest}
            {!anyProvider && nameLine}
            {!anyProvider && <p className="login-or">{t.loginOr}</p>}
            <div className={`login-providers v2 ${anyProvider ? '' : 'is-compact'} ${phoneOn ? 'is-four' : ''}`}>
              {providers.map(({ method, label }) => (
                <button type="button" className={`provider-btn is-${method} ${open === method ? 'is-on' : ''}`} key={method} onClick={() => provider(method)}>
                  {label}
                </button>
              ))}
            </div>
            {open && can(open) && (
              <div className={`phone-row ${open === 'email' ? 'email-row' : 'is-phone'}`}>
                {open === 'email' ? (
                  <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" aria-label={t.loginEmailPlaceholder} placeholder={t.loginEmailPlaceholder} value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} />
                ) : (
                  <div className="tel-row">
                    <select aria-label={t.loginCountry} value={country} onChange={(e) => setCountry(e.target.value)}>
                      {COUNTRIES.map((c) => (
                        <option key={c.region} value={c.region}>
                          {t.loginCountryEn ? c.region : c.name} +{c.code}
                        </option>
                      ))}
                    </select>
                    <input type="tel" inputMode="tel" autoComplete="tel-national" aria-label={t.loginPhonePlaceholder} placeholder={t.loginPhonePlaceholder} value={phone} maxLength={20} onChange={(e) => setPhone(e.target.value.replace(/[^\d\s-]/g, ''))} />
                  </div>
                )}
                {open === 'email' && usePassword ? (
                  <div className="code-row">
                    <span className="pw-field">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-label={t.loginPasswordPlaceholder}
                      placeholder={t.loginPasswordPlaceholder}
                      value={password}
                      maxLength={72}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (validEmail && password) onSignIn?.('email', '', { email: email.trim().toLowerCase(), password, code: '' });
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="pw-eye"
                      aria-label={showPassword ? t.loginHidePassword : t.loginShowPassword}
                      aria-pressed={showPassword}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
                        <circle cx="12" cy="12" r="3" />
                        {!showPassword && <path d="M4 20 20 4" />}
                      </svg>
                    </button>
                    </span>
                    <button
                      type="button"
                      className="ghost-btn"
                      disabled={!email.trim() || !password}
                      onClick={() => (validEmail ? onSignIn?.('email', '', { email: email.trim().toLowerCase(), password, code: '' }) : setNotice(t.loginEmailBad))}
                    >
                      {t.loginVerify}
                    </button>
                  </div>
                ) : (
                <div className="code-row">
                  <input inputMode="numeric" autoComplete="one-time-code" aria-label={t.loginCodePlaceholder} placeholder={t.loginCodePlaceholder} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                  {codeSent && code.length === 6 ? (
                    <button type="button" className="ghost-btn" onClick={verify}>
                      {t.loginVerify}
                    </button>
                  ) : (
                    <button type="button" className="ghost-btn" disabled={(open === 'phone' ? !phone.trim() : !email.trim()) || sending} onClick={() => void sendCode()}>
                      {codeSent ? t.loginResend : t.loginSendCode}
                    </button>
                  )}
                </div>
                )}
                {open === 'email' && (
                  <button
                    type="button"
                    className="login-switch"
                    onClick={() => {
                      setUsePassword((v) => !v);
                      setNotice(null);
                      setPassword('');
                      setShowPassword(false);
                    }}
                  >
                    {usePassword ? t.loginUseCode : t.loginUsePassword}
                  </button>
                )}
              </div>
            )}
            {notice && (
              <p className="login-notice" role="status">
                {notice}
              </p>
            )}
            {signInError && <p className="login-notice" role="alert">{signInError}</p>}
            {anyProvider && (nameLine || guest) && <p className="login-or">{t.loginOr}</p>}
            {anyProvider && nameLine}
            {anyProvider && guest}
            {/* 梅花易数未开放时不说「登录后即可起卦」。 */}
            <p className="login-note">{anyProvider ? (MEIHUA_OPEN ? t.loginNoteOnline : t.loginNoteOnline.replace(/^(登录后即可起卦。|Sign in to cast\. )/, '')) : t.loginNote}</p>
            {/* On the web the explanation is the homepage's own section, not a popup over the sign-in. */}
            <button type="button" className="about-link" onClick={(e) => (onWeb() ? (e.stopPropagation(), goHomepage(undefined, 'why')) : onAbout?.())}>
              {t.aboutJudgments} ›
            </button>
            {onWeb() && (
              <a className="about-link login-home" href="/" onClick={(e) => { e.stopPropagation(); goHomepage(e); }}>
                ← 返回网站首页
              </a>
            )}
          </form>
        ) : titleReady ? (
          <>
          {!ready && <p className="splash-waiting" role="status">{t.lightingHall}</p>}
          <div className={`splash-enter-wrap ${ready ? '' : 'is-waiting'}`} aria-hidden={!ready}>
            {/* A name taken from the e-mail address (no name set) is not a greeting: 「t，欢迎回来」 (新手试用 2026-12-04). */}
            {profile && (
              <p className="splash-welcome">
                {profile.name && !(profile.email && profile.name === profile.email.split('@')[0].slice(0, 16)) ? t.welcomeBack.replace('{name}', profile.name) : t.welcomeGuest}
              </p>
            )}
            <button
              type="button"
              className="splash-enter"
              disabled={!ready || leaving}
              onClick={(e) => {
                e.stopPropagation();
                onEnter();
              }}
            >
              {t.splashEnter}
            </button>
            {profile && onSwitch && (
              <button
                type="button"
                className="splash-switch"
                onClick={(e) => {
                  e.stopPropagation();
                  onSwitch();
                }}
              >
                {t.switchAccount}
              </button>
            )}
          </div>
          </>
        ) : (
          <>
            <p className="splash-loading">{t.loading}</p>
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((progress ?? 0) * 100)}>
              <i style={{ width: `${(progress ?? 0) * 100}%` }} />
            </div>
          </>
        )}
      </div>
      {welcoming && (
        <div className="splash-welcome-gate" role="status">
          <p>{t.welcomeEnter}</p>
        </div>
      )}
    </div>
  );
}
