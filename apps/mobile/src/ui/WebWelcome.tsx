/**
 * 网页版欢迎页与「关于我们」(2026-12-01, from docs/design/web-welcome-v1.html). Only in the browser,
 * never in the iOS app: a visitor who has not signed in lands on the welcome page at
 * wengualabs.com (the site is the web app since 2026-12-02); /about is the about page. 「开始问卦」/「登录」 hand over to the app's sign-in.
 *
 * Kept out until the user provides them: the founder card and the modern cases (the design left both
 * as slots). Readings are described as written in advance and reviewed by hand (the user, 2026-12-01);
 * the about page also names the model and the AI check, as on wengualabs.com.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { BrandMark } from './BrandMark';
import { DOMAINS, enabledQuestions, questionById, readinessOf } from '../domain/questionCatalog';
import type { Profile } from '../domain/profile';
import '../web-welcome.css';
import { AlmanacSheet } from './AlmanacSheet';
import { today as almanacToday, ymd } from '../domain/yuxiaji';
import sample from '../data/webSample.json';

export type WelcomePage = 'welcome' | 'about';

/** In a browser (not the iOS app): the name in the app's top bar leads back to the homepage. */
export const onWeb = () => {
  try {
    return typeof window !== 'undefined' && !Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};
/** Asks App to show the homepage (the brand in the app's top bar, on the web). */
export const goHomepage = (e?: { preventDefault(): void }, anchor?: string) => {
  e?.preventDefault();
  window.dispatchEvent(new CustomEvent('wengua:home', { detail: anchor ?? null }));
};

/**
 * Which page the browser opens on: /about always shows the about page; / shows the welcome page to a
 * visitor who has not signed in. Never in the native app, and never on the way back from a sign-in
 * (the token or code is in the address).
 */
export function initialWelcome(profile: Profile | null): WelcomePage | null {
  try {
    if (Capacitor.isNativePlatform() || typeof window === 'undefined') return null;
  } catch {
    return null;
  }
  const { pathname, hash, search } = window.location;
  if (/access_token|refresh_token|error_description/.test(hash) || /[?&](code|error)=/.test(search)) return null;
  if (pathname === '/about' || pathname === '/about/') return 'about';
  if ((pathname === '/' || pathname === '/index.html') && !profile) return 'welcome';
  return null;
}

const PRIVACY = 'https://wengualabs.com/privacy';
const MAIL = 'mailto:support@wengualabs.com';
const SUPPORT = 'https://wengualabs.com/support';
const COMPANY = 'https://wengualabs.com/company';

/** Six lines, bottom first ('1' whole, '0' broken); `mv` is the moving line (1–6). */
function Gua({ l, mv = 0 }: { l: string; mv?: number }) {
  return (
    <span className="gua" aria-hidden="true">
      {[...l].map((b, i) => (
        <i key={i} className={`${b === '1' ? 'y' : 'n'}${i + 1 === mv ? ' mv' : ''}`} />
      ))}
    </span>
  );
}


interface WebCase {
  id: string; domain: string; question: string; date: string; chart: string; line: string; month: string;
  source: string; author: string; theirs: string; outcome: string; outcomeType: 'positive' | 'partial' | 'negative';
  ourQuestion: string; ourVerdict: string; ourTier: 'F' | 'C' | 'D'; ourTitle: string; ourShort: string;
  match: 'same' | 'opposite'; exactQuestion: boolean; latest?: boolean;
  wrongKind?: 'miss' | 'mismatch' | 'external'; wrongReason?: string; rightReason?: string;
}
interface WebCases { builtAt: string; total: number; same: number; opposite: number; miss: number; mismatch: number; external: number; cases: WebCase[] }
const MATCH = { same: '断对了', opposite: '断错了' } as const;
const WRONG = { miss: '本馆断错', mismatch: '问事或结果对不上', external: '盘外因素' } as const;
const OUTCOME = { positive: '成了', partial: '部分应验', negative: '没成' } as const;


/** 先天八卦 around a circle (乾 at the top, as the 先天 chart is drawn), bottom line nearest the centre. */
const BAGUA: [string, string][] = [['乾', '111'], ['巽', '011'], ['坎', '010'], ['艮', '001'], ['坤', '000'], ['震', '100'], ['离', '101'], ['兑', '110']];
function BaguaRing({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 400 400" aria-hidden="true">
      <circle cx="200" cy="200" r="188" />
      <circle cx="200" cy="200" r="176" />
      <circle cx="200" cy="200" r="104" />
      <circle cx="200" cy="200" r="60" />
      {BAGUA.map(([name, bits], i) => (
        <g key={name} transform={`rotate(${i * 45} 200 200)`}>
          {[...bits].map((b, k) => {
            const y = 200 - 120 - k * 14;
            return b === '1' ? <rect key={k} x="178" y={y} width="44" height="6" rx="1" /> : (
              <g key={k}>
                <rect x="178" y={y} width="19" height="6" rx="1" />
                <rect x="203" y={y} width="19" height="6" rx="1" />
              </g>
            );
          })}
          <text x="200" y="40" textAnchor="middle">{name}</text>
        </g>
      ))}
    </svg>
  );
}

/** Faint ink mountains along the bottom of a dark band. */
function InkHills() {
  return (
    <svg className="ink-hills" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 160 C120 120 200 70 300 96 C390 118 430 60 520 52 C610 44 660 110 760 120 C860 130 920 78 1010 70 C1110 62 1180 120 1280 112 C1360 106 1400 88 1440 92 L1440 220 L0 220 Z" />
      <path d="M0 190 C140 160 240 130 360 150 C470 168 540 120 660 126 C780 132 860 176 980 170 C1100 164 1200 130 1320 138 C1380 142 1420 154 1440 158 L1440 220 L0 220 Z" />
    </svg>
  );
}

/** A few points of gold light drifting up (decoration; still when motion is reduced). */
const DUST = Array.from({ length: 22 }, (_, i) => ({ left: (i * 37) % 100, delay: (i * 1.7) % 14, size: 2 + (i % 3), dur: 14 + (i % 5) * 3 }));
function GoldDust() {
  return (
    <div className="gold-dust" aria-hidden="true">
      {DUST.map((d, i) => (
        <i key={i} style={{ left: `${d.left}%`, width: d.size, height: d.size, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }} />
      ))}
    </div>
  );
}

/** A number that counts up once it scrolls into view. */
function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLElement>(null);
  const [n, setN] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setN(0);
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / 1200);
        setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return <b ref={ref}>{n}</b>;
}


/** 首页「今日宜忌」：按玉匣记推算今天，点开看全部依据或选吉日。 */
function TodayAlmanac() {
  const t = useMemo(() => almanacToday(ymd(new Date())), []);
  const [open, setOpen] = useState<null | 'today' | 'pick'>(null);
  const f = t.facts;
  const d = new Date();
  return (
    <div className="today-alm">
      <div className="ta-date">
        <p className="kicker">今日宜忌 · 玉匣记</p>
        <b>{d.getMonth() + 1}月{d.getDate()}日</b>
        <span>农历{f.lunarLabel} · {f.ganzhi}日 · {f.jianchu}日 · {t.xiu?.name}</span>
      </div>
      <div className="ta-yiji">
        <div><i className="yi">宜</i>{t.yi.length ? t.yi.map((r) => <em key={r.id} className="yi">{r.label}</em>) : <em className="none">诸事平平</em>}</div>
        <div><i className="ji">忌</i>{[...t.warnings.map((w) => w.name), ...t.ji.map((r) => r.label)].slice(0, 6).map((x) => <em key={x} className="ji">{x}</em>)}{!t.warnings.length && !t.ji.length && <em className="none">无特别所忌</em>}</div>
      </div>
      <div className="ta-cta">
        <button type="button" className="btn line-dark" onClick={() => setOpen('today')}>看今日详解</button>
        <button type="button" className="btn gold" onClick={() => setOpen('pick')}>打开吉日日历 →</button>
      </div>
      {open && <AlmanacSheet start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** What each paragraph of the sample 详断 does (the monthly readings keep this order). */
const READING_PARTS = ['结论与走向', '卦理：月令与体用', '爻辞怎么说', '该怎么做', '收束'];

/** The written questions of each field, for the homepage: one click casts that question. */
const ASKABLE = DOMAINS.map((d) => ({
  id: d.domain_id,
  label: d.label.zh,
  questions: d.subtypes.flatMap((st) =>
    enabledQuestions(st)
      .filter((q) => readinessOf(q) === 'written')
      .map((q) => ({ id: q.question_id, text: (q.content_id ? questionById(q.content_id)?.question_text.zh : null) ?? q.question_text.zh })),
  ),
})).filter((d) => d.questions.length);

/** 「你想问什么」: the fields as tabs, their questions as buttons. */
function AskPicker({ onAsk }: { onAsk: (questionId: string) => void }) {
  const [field, setField] = useState(ASKABLE[0]?.id);
  const current = ASKABLE.find((d) => d.id === field) ?? ASKABLE[0];
  if (!current) return null;
  return (
    <div className="ask">
      <p className="ask-title">你想问什么</p>
      <div className="ask-tabs" role="tablist" aria-label="领域">
        {ASKABLE.map((d) => (
          <button key={d.id} type="button" role="tab" aria-selected={d.id === current.id} className={d.id === current.id ? 'on' : ''} onClick={() => setField(d.id)}>
            {d.label}
          </button>
        ))}
      </div>
      <div className="ask-qs">
        {current.questions.map((q) => (
          <button key={q.id} type="button" onClick={() => onAsk(q.id)}>
            <span>{q.text}</span>
            <i aria-hidden="true">起卦 →</i>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 「79 例……断对 67 例，约 85%」 from the same data as the cases (kept current with every build). */
function TallyText() {
  const [d, setD] = useState<{ total: number; same: number; opposite: number } | null>(null);
  useEffect(() => {
    let live = true;
    void import('../data/webCases.json').then((m) => live && setD(m.default as WebCases));
    return () => {
      live = false;
    };
  }, []);
  if (!d) return <>我们收集了一批网上公开、有当事人自述结果的梅花易数卦例，逐一与本馆断语对照。</>;
  return (
    <>
      我们收集了 {d.total} 例网上公开、有当事人自述结果的梅花易数卦例，把同一盘交给本馆断语对照：断对 {d.same} 例，约 {Math.round((d.same / d.total) * 100)}%。断错的 {d.opposite} 例也全部公开，逐一写明原因。
    </>
  );
}

const clip = (s: string, n: number) => ([...s].length > n ? [...s].slice(0, n).join('') + '……' : s);

/** 真实反馈 on the homepage: the tally and three cases (two right, one wrong), the rest on 关于我们. */
function ProofCases({ onMore }: { onMore: (e: React.MouseEvent) => void }) {
  const [data, setData] = useState<WebCases | null>(null);
  useEffect(() => {
    let live = true;
    void import('../data/webCases.json').then((m) => live && setData(m.default as WebCases));
    return () => {
      live = false;
    };
  }, []);
  if (!data) return <p className="sec-lead">载入中……</p>;
  const clear = data.cases.filter((c) => c.latest !== false && c.exactQuestion && c.outcomeType !== 'partial');
  const right: WebCase[] = [];
  for (const c of clear) if (c.match === 'same' && !right.some((r) => r.domain === c.domain) && right.length < 2) right.push(c);
  const wrong = clear.find((c) => c.match === 'opposite' && c.wrongKind === 'miss' && c.wrongReason);
  const picks = [...right, ...(wrong ? [wrong] : [])];
  return (
    <>
      <div className="proof-nums">
        <div><CountUp value={data.total} /><span>例公开卦例</span></div>
        <div className="same"><CountUp value={data.same} /><span>例断对，约{Math.round((data.same / data.total) * 100)}%</span></div>
        <div className="opp"><CountUp value={data.opposite} /><span>例断错，原因逐一写明</span></div>
      </div>
      <div className="pcases">
        {picks.map((c) => (
          <article key={c.id} className={`pcase ${c.match}`}>
            <header>
              <span className="dom">{c.domain}</span>
              <span className={`badge ${c.match}`}>{MATCH[c.match]}</span>
            </header>
            <h3>{c.question}</h3>
            <p className="chart">{c.chart} · {c.line}动 · {c.month}月</p>
            <h4>本馆断语 · <em>{c.ourVerdict}</em></h4>
            <p>{clip(c.ourShort, 70)}</p>
            <h4>后来 · {OUTCOME[c.outcomeType]}</h4>
            <p>{clip(c.outcome, 70)}</p>
            {c.wrongReason && <p className="why-wrong"><b>为什么错：</b>{clip(c.wrongReason, 80)}</p>}
          </article>
        ))}
      </div>
      <a className="text-link" href="/about#online" onClick={onMore}>看全部 {data.total} 例对照 →</a>
    </>
  );
}

/** 网上卦例对照 (scripts/marketing/build-web-cases.mjs → data/webCases.json, loaded on demand). */
function OnlineCases() {
  const [data, setData] = useState<WebCases | null>(null);
  const [domain, setDomain] = useState('全部');
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    void import('../data/webCases.json').then((m) => live && setData(m.default as WebCases));
    return () => {
      live = false;
    };
  }, []);
  if (!data) return <p className="sec-lead">载入中……</p>;
  const domains = ['全部', '只看断错的', ...Array.from(new Set(data.cases.map((c) => c.domain)))];
  const list = data.cases.filter((c) => domain === '全部' || (domain === '只看断错的' ? c.match === 'opposite' : c.domain === domain));
  const shown = all ? list : list.slice(0, 6);
  return (
    <>
      <div className="tally">
        <div><b>{data.total}</b><span>例公开卦例，都有当事人自述的结果</span></div>
        <div className="same"><b>{data.same}</b><span>例断对了</span></div>
        <div className="opp"><b>{data.opposite}</b><span>例断错了，照样列出：本馆断错 {data.miss} 例，问事或结果对不上 {data.mismatch} 例，盘外因素 {data.external} 例</span></div>
      </div>
      <div className="filters" role="tablist" aria-label="按领域筛选">
        {domains.map((d) => (
          <button key={d} type="button" role="tab" aria-selected={d === domain} className={d === domain ? 'on' : ''} onClick={() => { setDomain(d); setAll(false); }}>
            {d}
          </button>
        ))}
      </div>
      <div className="ocases">
        {shown.map((c) => (
          <article key={c.id} className={`ocase ${c.match}`}>
            <header>
              <span className="dom">{c.domain}</span>
              <span className={`badge ${c.match}`}>{c.wrongKind ? `断错了 · ${WRONG[c.wrongKind]}` : MATCH[c.match]}</span>
            </header>
            <h3>{c.question}</h3>
            <p className="chart">{c.chart} · {c.line}动 · {c.month}月</p>
            <div className="three">
              <div>
                <h4>网上原断</h4>
                <p>{c.theirs || '—'}</p>
                <a className="src" href={c.source} target="_blank" rel="noopener noreferrer">{c.author || '出处'} ↗</a>
              </div>
              <div className="ours">
                <h4>本馆断语 · <em>{c.ourVerdict}</em></h4>
                <p className="ttl">{c.ourTitle}</p>
                <p>{c.ourShort}</p>
                {!c.exactQuestion && <p className="note">按本馆最接近的一问：{c.ourQuestion}</p>}
                {c.latest === false && <p className="note">这一问的逐月新稿还在写，暂用现行断语。</p>}
              </div>
              <div>
                <h4>后来 · {OUTCOME[c.outcomeType]}</h4>
                <p>{c.outcome}</p>
              </div>
            </div>
            {c.rightReason && (
              <p className="why-right">
                <b>为什么算对：</b>
                {c.rightReason}
              </p>
            )}
            {c.wrongReason && (
              <p className="why-wrong">
                <b>为什么错：</b>
                {c.wrongReason}
              </p>
            )}
          </article>
        ))}
      </div>
      {list.length > 6 && (
        <button type="button" className="btn ink more-cases" onClick={() => setAll(!all)}>
          {all ? '收起' : `展开全部 ${list.length} 例`}
        </button>
      )}
    </>
  );
}

interface Props {
  page: WelcomePage;
  onStart: () => void;
  onLogin: () => void;
  /** A question picked on the homepage: cast it at once. */
  onAsk: (questionId: string) => void;
  onNavigate: (page: WelcomePage, anchor?: string) => void;
}

const THEME_KEY = 'wengua.web.theme';
/** 日间或夜间：记住访客上次的选择，没选过就跟随系统。 */
function useWebTheme(): [boolean, () => void] {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved) return saved === 'dark';
    } catch {
      /* private mode */
    }
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });
  const toggle = () =>
    setDark((d) => {
      try {
        localStorage.setItem(THEME_KEY, d ? 'light' : 'dark');
      } catch {
        /* private mode */
      }
      return !d;
    });
  return [dark, toggle];
}

export function WebWelcome({ page, onStart, onLogin, onAsk, onNavigate }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [dark, toggleTheme] = useWebTheme();
  useEffect(() => {
    document.title = page === 'about' ? '关于问卦 · Wengua' : '问卦 · 梅花易数';
  }, [page]);
  // Things rise into place as they scroll into view (none when motion is reduced).
  useEffect(() => {
    const box = root.current;
    if (!box || typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const sel = '.ww-band .kicker, .ww-band h2.sec, .ww-band .sec-lead, .proof-nums > div, .pcase, .rd-main, .rd-box, .origin > div, .ww-plan, .faq, .model, .pipe > div, .ltable-wrap, .cmp, .ocase, .tally > div, .strip > div';
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const scan = () => {
      box.querySelectorAll(sel).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        const sibs = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
        (el as HTMLElement).style.setProperty('--rv-delay', `${Math.min(sibs, 5) * 90}ms`);
        el.classList.add('rv');
        io.observe(el);
      });
    };
    scan();
    // Cases load later: watch for them.
    const mo = new MutationObserver(scan);
    mo.observe(box, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [page]);

  const go = (target: WelcomePage, anchor?: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (target === page && anchor) {
      root.current?.querySelector(`#${anchor}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    onNavigate(target, anchor);
  };

  const nav = (
    <header className="gnav">
      <a className="brand" href="/" onClick={go('welcome')}>
        <BrandMark />
        <b>WENGUA</b>
      </a>
      <nav className="links" aria-label="网页导航">
        <a href="/#today" onClick={go('welcome', 'today')}>今日宜忌</a>
        <a href="/#why" onClick={go('welcome', 'why')}>为什么选问卦</a>
        <a href="/#proof" onClick={go('welcome', 'proof')}>真实反馈</a>
        <a href="/#price" onClick={go('welcome', 'price')}>价格</a>
        <a href="/about" className={page === 'about' ? 'on' : ''} onClick={go('about')}>关于我们</a>
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={dark ? '切换到日间模式' : '切换到夜间模式'} title={dark ? '日间模式' : '夜间模式'}>
          {dark ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
          )}
        </button>
        <button type="button" className="login" onClick={onLogin}>登录</button>
        <button type="button" className="btn gold" onClick={onStart}>开始问卦</button>
      </nav>
    </header>
  );

  const foot = (
    <footer className="gfoot">
      <span>© 2026 Wengua Labs LLC</span>
      <span>
        <a href="/about" onClick={go('about')}>关于我们</a>　·　<a href={COMPANY}>公司介绍</a>　·　<a href={PRIVACY}>隐私政策</a>　·　<a href={SUPPORT}>帮助</a>　·　<a href={MAIL}>support@wengualabs.com</a>
      </span>
    </footer>
  );

  return (
    <div className={`ww ${dark ? 'dark' : ''}`} ref={root}>
      {page === 'welcome' ? (
        <>
          <section className="hero">
            <GoldDust />
            <InkHills />
            {nav}
            <div className="main wrap">
              <div>
                <p className="kicker">梅花易数 · 体用断法</p>
                <h1>
                  一事一占，
                  <br />
                  断有所本。
                </h1>
                <p className="lead">选一件具体的事起卦，读为这一盘写定的断语：成与不成、过程如何、应在哪几天。</p>
                <AskPicker onAsk={onAsk} />
                <p className="free">用 Apple、Google 或邮箱登录后即可起卦；新注册送 3 天会员。</p>
              </div>
              <div className="card-stage">
              <BaguaRing className="bagua-ring" />
              <div className="card-jian" aria-label="卦笺实例">
                <div className="xiang">
                  <small>求职录用 · {sample.castingLabel}起卦 · {sample.monthBranch}月</small>
                  <h3>这次面试能通过吗？</h3>
                  <div className="trio">
                    <div><Gua l="011010" mv={5} />{sample.names[0]}<small>本卦 · 目前</small></div>
                    <div><Gua l="110101" />{sample.names[1]}<small>互卦 · 经过</small></div>
                    <div><Gua l="011000" />{sample.names[2]}<small>变卦 · 结果</small></div>
                  </div>
                </div>
                <div className="jie">
                  <p className="tiny">简断（实例，取自本馆断语）</p>
                  <p className="brief">{sample.brief}</p>
                  <div className="rows">
                    <div><b>过程</b>{sample.process}</div>
                    {sample.timing.map((t) => (
                      <div key={t.event}><b>应期</b><span>{t.dates}前后，{t.event}　<span className={`tag ${t.valence === '吉' ? 'ji' : 'xiong'}`}>{t.valence}</span></span></div>
                    ))}
                  </div>
                </div>
              </div>
              </div>
            </div>
          </section>

          <section className="ww-band today-band" id="today">
            <div className="wrap">
              <TodayAlmanac />
            </div>
          </section>

          <section className="ww-band why-band" id="why">
            <div className="wrap">
              <p className="kicker">为什么选问卦</p>
              <h2 className="sec">同样是起一卦，断语差在哪里</h2>
              <p className="sec-lead">市面上多数算卦工具，一卦给一段通用解释；通用 AI 则是你问一句、它临场编一段。问卦把古籍的断法落到每一种情形上，提前写好、逐篇审过，对错还敢公开。</p>
              <div className="why-stats">
                <div><b>20+</b><span>部易学古籍，人工校理为训练数据</span></div>
                <div><b>4,608</b><span>篇断语，每一问都按卦、动爻、月令分写</span></div>
                <div><b>到日</b><span>应期从起卦日推算，写明哪天、何事、吉凶</span></div>
                <div><b>{'≈'}85%</b><span>网上公开卦例中断对的比例，错的也公开</span></div>
              </div>
              <div className="vs-wrap">
                <table className="vs">
                  <thead>
                    <tr><th scope="col"></th><th scope="col">常见算卦工具</th><th scope="col">通用 AI 聊天</th><th scope="col" className="us">问卦</th></tr>
                  </thead>
                  <tbody>
                    <tr><th scope="row">断语从哪里来</th><td>一卦一段固定解释</td><td>你问时临场生成</td><td className="us">自研易学模型按古籍断法写定，再逐篇审定</td></tr>
                    <tr><th scope="row">同一卦，不同的事</th><td>大多同一段话</td><td>看提问怎么写</td><td className="us">按所问之事分开写：面试、复合、寻物各不相同</td></tr>
                    <tr><th scope="row">月份不同</th><td>多不区分</td><td>多不区分</td><td className="us">十二月令旺衰分开写，轻重、结论随之不同</td></tr>
                    <tr><th scope="row">什么时候应验</th><td>很少给</td><td>常常含糊</td><td className="us">换算成具体日期，标明吉凶</td></tr>
                    <tr><th scope="row">引文可不可靠</th><td>不一定注出处</td><td>可能编造出处</td><td className="us">卦辞、爻辞、古注逐字对照原典，附出处</td></tr>
                    <tr><th scope="row">准不准，敢不敢公开</th><td>—</td><td>—</td><td className="us">网上公开卦例逐一对照，断错的写明原因</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="ww-band alt" id="proof">
            <div className="wrap">
              <p className="kicker">真实反馈</p>
              <h2 className="sec">网上公开卦例，逐一对照</h2>
              <p className="sec-lead">我们从论坛和博客收集了一批梅花易数卦例，每一例都能验算出本卦、动爻与月令，也都有当事人自述的结果。把同一盘交给本馆断语，对与错一并公开。</p>
              <ProofCases onMore={go('about', 'online')} />
            </div>
          </section>

          <section className="ww-band" id="reading">
            <div className="wrap">
              <p className="kicker">你会读到什么</p>
              <h2 className="sec">一次完整的问卦，长这样</h2>
              <div className="story">
                <div className="story-step"><i>1</i><div><b>你的处境</b><p>假设你 {sample.castingLabel} 下午刚面完一家公司，正在等通知，心里放不下。</p></div></div>
                <div className="story-step"><i>2</i><div><b>选事、起卦</b><p>在问卦里选「这次面试能通过吗？」，按起卦时刻得 <em>{sample.names[0]}</em>，九五动；互卦 {sample.names[1]}，变卦 {sample.names[2]}；当时是{sample.monthBranch}月。</p></div></div>
                <div className="story-step"><i>3</i><div><b>读断语</b><p>先看一句话的简断，再看详断：为什么这么断、过程会怎样、该怎么准备、哪天有消息。</p></div></div>
              </div>
              <div className="read-demo">
                <div className="rd-main">
                  <p className="rd-label">简断 · 一句话结论</p>
                  <p className="rd-short">{sample.short}</p>
                  <p className="rd-label">详断 · 全文</p>
                  {sample.paragraphs.map((x, i) => (
                    <div key={i} className="rd-part">
                      <span className="rd-note">{READING_PARTS[i] ?? '收束'}</span>
                      <p className="rd-para">{x}</p>
                    </div>
                  ))}
                </div>
                <div className="rd-side">
                  <div className="rd-box">
                    <p className="rd-label">应期 · 哪天有消息</p>
                    {sample.timing.map((t) => (
                      <div key={t.event} className="rd-date">
                        <div className="rd-date-head">
                          <b>{t.dates}前后</b>
                          <span className={`tag ${t.valence === '吉' ? 'ji' : 'xiong'}`}>{t.valence}</span>
                        </div>
                        <span>{t.event}</span>
                      </div>
                    ))}
                    <p className="rd-note-line">从起卦那天往后推，取与本卦相应的日子。日期跟着起卦日走，日后翻看不会变。</p>
                  </div>
                  <div className="rd-box">
                    <p className="rd-label">判断依据 · 给想深究的人</p>
                    <p className="rd-basis">{sample.judgment}</p>
                  </div>
                  <div className="rd-box rd-cta">
                    <p>同一卦换到别的月份、别的事，断语就不一样。</p>
                    <button type="button" className="btn gold" onClick={() => onAsk('career.interview.interview-pass')}>我也问一卦 →</button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="ww-band alt" id="how">
            <div className="wrap">
              <p className="kicker">断语的来历</p>
              <h2 className="sec">自研易学模型撰写，逐篇审定后收录</h2>
              <div className="origin">
                <div><h3>校理古籍</h3><p>二十余部易学典籍逐部人工校对、整理，制成训练数据。原文不改，订正注明出处。</p></div>
                <div><h3>训练模型</h3><p>在开源大模型基础上训练、微调，专用于梅花易数的体用断法，不是通用聊天 AI。</p></div>
                <div><h3>两道审定</h3><p>每篇先经 AI 校验取象、体用、旺衰、应期与引文，再经人工逐篇审读，有一处不合即退回重写。</p></div>
              </div>
              <a className="text-link" href="/about" onClick={go('about')}>成稿过程与古籍卦例回测 →</a>
            </div>
          </section>

          <section className="ww-band price" id="price">
            <div className="wrap">
              <p className="kicker">价格</p>
              <h2 className="sec">免费起卦，按需解锁</h2>
              <div className="ww-plans">
                <div className="ww-plan"><h3>免费</h3><p className="p">$0</p><ul><li>每天一卦，看简断</li><li>想看某一卦全文可单买</li><li>问事录、卦册、藏经阁</li></ul></div>
                <div className="ww-plan"><h3>月度会员</h3><p className="p">$14.99<small> / 月</small></p><ul><li>每天三卦，断语全文与应期</li><li>首次订阅首月 $4.99</li><li>新注册送 3 天，同月度，不用绑卡</li></ul></div>
                <div className="ww-plan hl"><h3>年度会员</h3><p className="p">$69.99<small> / 年</small></p><ul><li>每天五卦，断语全文与应期</li><li>折合每月约 $5.83，比月付省六成</li><li>复盘以前的卦不计次数</li></ul></div>
                <div className="ww-plan"><h3>单次</h3><p className="p">$1.99<small> / 篇</small></p><ul><li>解锁一篇断语全文</li><li>5 次香火包 $7.99（折合 $1.59/次），不过期</li><li>不用订阅</li></ul></div>
              </div>
              <p className="price-note">目前在 iPhone 的问卦 App 里购买；同一账号登录网页，也能读全文。网页付款即将开通。</p>
              <div className="faq">
                <details><summary>断语是起卦时由 AI 临时生成的吗？</summary><p>不是。问卦的断语出自我们自己训练的易学大模型：二十余部易学古籍由我们逐部人工校理成训练数据，专为梅花易数的体用断法训练、微调，不是通用聊天 AI。每一种卦象情形的断语都在上线前写定，先经 AI 逐项校验，再由人工逐篇审定，有一处不合古法即退回重写；你起卦时，调取的就是为这一盘写定的那一篇，不临场生成。</p></details>
                <details><summary>准不准？</summary><p><TallyText />断法严格依《梅花易数》古籍：体用生克、互变、月令旺衰，引文逐字对照原典，并用书中邵康节的古例回测。卦理之外仍有世事变数，断语供你参考。</p></details>
                <details><summary>断语专业吗？</summary><p>每一问都按六十四卦、六爻、十二月令分为 4,608 种情形，各写一篇，同一卦在不同月份轻重各别。取象、体用、旺衰、应期逐篇核过，经传引文与古注逐字对照古籍原文；断语的依据与条文出处在详断里一并列出，可以自行核对。</p></details>
                <details><summary>要注册吗？</summary><p>需要登录才能起卦，用 Apple、Google 或邮箱验证码都可以，不用另设密码。新注册的账号送 3 天会员（每天三卦、看全文，不用绑卡、不会自动扣费），之后免费版每天一卦、看简断；以前起过的卦随时打开复盘，不计次数；起过的卦随账号保存，换手机或在网页上用同一账号登录，问事录会自动取回。</p></details>
                <details><summary>应期是什么？</summary><p>卦中所示事情应验的时间。断语自起卦之日推算到具体日期，并注明所应何事、或吉或凶。</p></details>
              </div>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="about-hero">
            {nav}
            <div className="main wrap">
              <div>
                <p className="kicker">关于问卦</p>
                <h1>
                  整理古籍断法，
                  <br />
                  写成可查的断语。
                </h1>
                <p className="lead">易学断卦向来倚重师承与经验，好的断语难得，也难以核对。我们校理二十余部易学典籍，把断法落到每一种卦象情形，写成有出处、可复核的断语。</p>
              </div>
              <div className="company">
                <BrandMark />
                <h3>Wengua Labs LLC</h3>
                <p>易学 · 术数。第一款是梅花易数「问卦」，大六壬、奇门、紫微等门类陆续推出。</p>
                <p><a href={COMPANY}>公司介绍 · About Wengua Labs ›</a></p>
                <p><a href={MAIL}>support@wengualabs.com</a></p>
              </div>
            </div>
            <div className="strip">
              <div><b>6</b><span>大领域，三十类具体的事</span></div>
              <div><b>4,608</b><span>种卦象情形，每一问都逐一写到</span></div>
              <div><b>20+</b><span>部易学古籍，人工校勘</span></div>
            </div>
          </section>

          <section className="model-sec">
            <div className="wrap">
              <p className="kicker">易学模型</p>
              <h2 className="sec">自研易学大模型</h2>
              <div className="model">
                <p className="model-lead">问卦的断语由我们自己训练的易学模型撰写。训练数据来自二十余部易学古籍，由我们逐部人工校理而成；模型在开源大模型的基础上训练、微调，专用于梅花易数的体用断法。每篇断语先经 AI 校验，再经人工逐篇审定，方才收录。</p>
                <div className="model-points">
                  <div><b>二十余部</b><span>易学古籍，人工校理为训练数据</span></div>
                  <div><b>自研</b><span>专为易学训练、微调的模型</span></div>
                  <div><b>两道审定</b><span>AI 校验，人工逐篇审读</span></div>
                </div>
              </div>
            </div>
          </section>

          <section className="pipe-sec">
            <div className="wrap">
              <p className="kicker">断语从哪里来</p>
              <h2 className="sec">一篇断语的成稿过程</h2>
              <div className="pipe">
                <div><small>一</small><h3>校理古籍</h3><p>二十余部易学典籍逐部人工校对、整理，制成训练数据。原文不改，订正注明出处。</p></div>
                <div><small>二</small><h3>训练模型</h3><p>以此训练、微调自研易学模型。断法依《梅花易数》：体用生克、互变、月令旺衰。</p></div>
                <div><small>三</small><h3>逐情形撰写</h3><p>每一问按卦、动爻、月令分为 4,608 种情形，逐篇撰写。</p></div>
                <div><small>四</small><h3>AI 校验</h3><p>逐项核对取象、体用、旺衰与应期，引文与古籍原文逐字比对。</p></div>
                <div><small>五</small><h3>人工审定</h3><p>逐篇审读，确认无误方才收录；有一处不合即退回重写。</p></div>
              </div>
            </div>
          </section>

          <section className="ledger" id="ledger">
            <div className="wrap">
              <p className="kicker">古籍对照 · 全表</p>
              <h2 className="sec">四个书里的真实卦例</h2>
              <p className="sec-lead">原断和结果照录《梅花易数》。「本馆推演」是同一卦象按本馆的体用之法排出来的结论。最后一例单看体用会推错，我们照实列出来。</p>
              <div className="cmp">
                <div className="cmp-head">
                  <div className="figs">
                    <div><Gua l="101110" mv={1} />泽火革<small>本卦</small></div>
                    <div><Gua l="011111" />天风姤<small>互卦</small></div>
                    <div><Gua l="001110" />泽山咸<small>变卦</small></div>
                  </div>
                  <div>
                    <p className="kicker">观梅占 · 辰年十二月十七日申时</p>
                    <h3>二雀争枝，坠地</h3>
                    <p>邵康节在园中看梅，见两只麻雀争枝，掉到地上。不动不占，这一动反常，于是起卦。</p>
                  </div>
                </div>
                <div className="cmp-cols">
                  <div><h4><i />邵康节原断</h4><p className="quote">明晚当有女子折花，园丁不知而逐之，女子失惊坠地，逐伤其股。……幸变为艮土，兑金得生，知女子但被伤，而不至凶危也。</p><p className="src">《梅花易数》卷一 · 观梅占</p></div>
                  <div className="ours"><h4><i />本馆推演</h4>
                    <ul className="tiyong">
                      <li><span>体</span><span>兑金（丑月 · 相）</span></li>
                      <li><span>用</span><span>离火克体</span></li>
                      <li><span>互</span><span>巽木生火，乾金比和</span></li>
                      <li><span>变</span><span>艮土生体</span></li>
                    </ul>
                    <p className="ww-verdict">先受克，有伤；结局得生，不至凶。兑为少女，巽为股。</p>
                  </div>
                  <div className="out"><h4><i />书中所记结果</h4><p className="quote">次日晚，果有女子折花，园丁逐之，女子惊坠，伤股，未至危。</p><p className="src">据原书该例所记</p></div>
                </div>
                <div className="match"><b>● 推演与原断一致</b>　体受克而终得生：有伤，不重。</div>
              </div>
              <div className="ltable-wrap">
                <table className="ltable">
                  <thead>
                    <tr><th>卦例</th><th>邵康节原断</th><th>本馆推演</th><th>书中所记结果</th><th>对照</th></tr>
                  </thead>
                  <tbody>
                    <tr><td><b>观梅占</b><small>泽火革 · 初爻动</small></td><td className="q">明晚有女子折花，被逐坠地伤股，不至凶危。</td><td>体兑金受离火克，互巽生火；变艮土生体。先伤后解。</td><td>次晚果有女子折花，坠地伤股。</td><td className="ok">一致</td></tr>
                    <tr><td><b>牡丹占</b><small>天风姤 · 五爻动</small></td><td className="q">此花明日午时，当为马所践毁。</td><td>体巽木（辰月 · 囚）受乾金克，互又重乾，变离火泄体，全无生意。凶。</td><td>次日午时，贵官之马相啮，驰入花间，花尽践毁。</td><td className="ok">一致</td></tr>
                    <tr><td><b>少年有喜</b><small>山火贲 · 五爻动</small></td><td className="q">子于十七日内必有聘币之喜。</td><td>体离火生用艮土，本卦泄体；但互震木、变巽木皆生体，转吉。</td><td>至期，果然定亲。</td><td className="ok">一致</td></tr>
                    <tr className="hl"><td><b>今日动静</b><small>地风升 · 初爻动</small></td><td className="q">今日有人相请，客不多，酒不醉，味至黍鸡而已。</td><td>体坤土受巽木克，互震又克，变乾金泄体。单看体用：无饮食之兆。</td><td>至晚果然有人相请。</td><td className="miss">体用推不出<small>书中自注：须兼外应与卦理</small></td></tr>
                  </tbody>
                </table>
              </div>
              <div className="rules"><b>这一例为什么也放上来：</b>书里自己说，这一卦用克体，本该没有饮食，结果却有人相请，因为占的人当时身边有应，卦名「升」又有升阶入席之义。公式有算不到的地方，所以每一篇断语还要人工读过。我们写断语时只依体用下结论，把「卦理另有一层」的情形交给审读的人把关。</div>
            </div>
          </section>

          <section className="modern" id="online">
            <div className="wrap">
              <p className="kicker">网上卦例对照</p>
              <h2 className="sec">同一盘：别人怎么断，本馆怎么断，后来怎样</h2>
              <p className="sec-lead">我们从公开的论坛和博客收了一批梅花易数卦例，每一例都有起卦时间可以验算出本卦、动爻和月令，也有求测者自己说的结果。把同一盘交给本馆，取最新断语的结论和开头一段放在一起。断对与断错一并列出。</p>
              <OnlineCases />
              <div className="rules"><b>怎么算对错：</b>结果是原帖作者或求测者自述，常常只说了一半，所以我们看大方向：本馆断成、结果也成，断不成、结果也没成，或者结果只应验了一部分，都算断对；方向相反的算断错。每一例我们都读过本馆断语全文再定对错；断错的每一例都写了原因：是本馆断错，还是所问的事、原帖结果和本馆这一问对不上，或是结果由盘外的事决定。这些反馈我们没法逐一核实，样本也偏小，不是准确率。网上原断只摘一句，全文请点出处。有的例子问的是录取、找工作，本馆没有一模一样的问项，就按最接近的一问取断语，卡片上会注明。</div>
            </div>
          </section>

          <section className="honest">
            <div className="wrap cols">
              <div><p className="kicker">分寸</p><h2 className="sec">卦理可以推得严谨，世事仍有变数</h2></div>
              <div>
                <p>问卦给的是依循传统易学的解读，供你参考，不是对未来的保证。涉及健康、法律、钱财的事，请以实际情况和专业意见为准。遇到紧急情况，请拨打 911。</p>
                <p className="gap">如有疑问，或愿意告诉我们事后的结果，请来信 <a href={MAIL}>support@wengualabs.com</a>。</p>
                <div className="ctas"><button type="button" className="btn gold" onClick={onStart}>开始问卦 →</button></div>
              </div>
            </div>
          </section>
        </>
      )}
      {foot}
    </div>
  );
}
