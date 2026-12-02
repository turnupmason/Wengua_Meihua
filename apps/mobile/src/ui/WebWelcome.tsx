/**
 * 网页版欢迎页与「关于我们」(2026-12-01, from docs/design/web-welcome-v1.html). Only in the browser,
 * never in the iOS app: a visitor who has not signed in lands on the welcome page at
 * wengualabs.com (the site is the web app since 2026-12-02); /about is the about page. 「开始问卦」/「登录」 hand over to the app's sign-in.
 *
 * Kept out until the user provides them: the founder card and the modern cases (the design left both
 * as slots). Readings are described as written in advance and reviewed by hand (the user, 2026-12-01);
 * the about page also names the model and the AI check, as on wengualabs.com.
 */
import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { BrandMark } from './BrandMark';
import type { Profile } from '../domain/profile';
import '../web-welcome.css';
import sample from '../data/webSample.json';

export type WelcomePage = 'welcome' | 'about';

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

/** 「79 例网上卦例，断对 62 例、断错 17 例。」 for the welcome page. */
function CaseTally() {
  const [t, setT] = useState<{ total: number; same: number; opposite: number } | null>(null);
  useEffect(() => {
    let live = true;
    void import('../data/webCases.json').then((m) => live && setT(m.default as WebCases));
    return () => {
      live = false;
    };
  }, []);
  return t ? <>我们收集的 {t.total} 例网上卦例：本馆断对 {t.same} 例，断错 {t.opposite} 例，</> : <>我们收集的几十例网上卦例与本馆断语的对照，</>;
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
  onNavigate: (page: WelcomePage, anchor?: string) => void;
}

export function WebWelcome({ page, onStart, onLogin, onNavigate }: Props) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.title = page === 'about' ? '关于问卦 · Wengua' : '问卦 · 梅花易数';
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
        <a href="/#how" onClick={go('welcome', 'how')}>怎么断</a>
        <a href="/#cases" onClick={go('welcome', 'cases')}>古籍对照</a>
        <a href="/about" className={page === 'about' ? 'on' : ''} onClick={go('about')}>关于我们</a>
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
    <div className="ww" ref={root}>
      {page === 'welcome' ? (
        <>
          <section className="hero">
            {nav}
            <div className="main wrap">
              <div>
                <p className="kicker">梅花易数 · 体用断法</p>
                <h1>
                  一事一占，
                  <br />
                  断有所本。
                </h1>
                <p className="lead">问卦依《梅花易数》体用之法起卦断事。断语由我们以二十余部易学古籍训练的易学模型撰写，经 AI 校验与人工逐篇审定后收录；凡涉应期，自起卦之日推算到具体日期。</p>
                <div className="ctas">
                  <button type="button" className="btn gold" onClick={onStart}>开始问卦 →</button>
                  <a className="btn line" href="/#cases" onClick={go('welcome', 'cases')}>古籍卦例对照</a>
                </div>
                <p className="free">无需注册即可起卦，每日一卦免费。</p>
              </div>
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
          </section>

          <section className="steps-sec" id="how">
            <div className="wrap">
              <p className="kicker">用法</p>
              <h2 className="sec">选事、起卦、读断</h2>
              <p className="sec-lead">先选定一件具体的事。所问越具体，取象与断语越能落到实处。</p>
              <div className="steps">
                <div className="step">
                  <p className="no">一 · 选事</p>
                  <h3>选定所问之事</h3>
                  <p>事业、财运、感情、健康、家宅、寻物六大类，下分三十项具体问事。</p>
                  <div className="demo demo-fields">
                    <div><span>事业工作</span><span>›</span></div>
                    <div className="on"><span>求职录用</span><span>✓</span></div>
                    <div><span>跳槽去留</span><span>›</span></div>
                    <div><span>晋升加薪</span><span>›</span></div>
                  </div>
                </div>
                <div className="step">
                  <p className="no">二 · 起卦</p>
                  <h3>起卦</h3>
                  <p>默认以起卦时刻的年月日时起卦，也可用报数、声音、字数、方位等《梅花易数》古法。排出本卦、互卦、变卦，分定体用。</p>
                  <div className="demo demo-gua"><Gua l="011010" mv={5} /><Gua l="110101" /><Gua l="011000" /></div>
                </div>
                <div className="step">
                  <p className="no">三 · 读断</p>
                  <h3>读断语</h3>
                  <p>断语分开局、过程、结局。应期换算为具体日期并注明吉凶，事后可回来记录应验与否。</p>
                  <div className="demo demo-dates">
                    <div><b>11月21日–23日</b><span className="tag ji">吉</span></div>
                    <div><b>11月28日</b><span className="tag xiong">凶</span></div>
                    <div><b>12月5日</b><span className="tag ji">吉</span></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="why">
            <div className="wrap why-grid">
              <div>
                <p className="kicker">断语的来历</p>
                <h2 className="sec">先写定，后审定</h2>
                <p className="sec-lead">每一种卦象情形的断语都在上线前写成并经审定。起卦时按盘调取，不临场生成。</p>
              </div>
              <div className="why-list">
                <div className="why-item"><b>自研模型<small>以古籍为本训练</small></b><div><h3>专用于易学的模型</h3><p>我们将二十余部易学典籍逐部人工校理，制成训练数据，在开源大模型的基础上训练、微调出专用于易学的模型。断法只依《梅花易数》。</p></div></div>
                <div className="why-item"><b>两道审定<small>AI 校验 · 人工审读</small></b><div><h3>逐篇审定后收录</h3><p>每篇先由 AI 核对取象、体用、旺衰、应期与引文，再经人工逐篇审读，有一处不合即退回重写。</p></div></div>
                <div className="why-item"><b>十二月令<small>逐月分写</small></b><div><h3>同卦异月，断语各别</h3><p>六十四卦、六爻、十二月令，每一种情形各有一篇。卦气随月令旺衰，轻重因之不同。</p></div></div>
                <div className="why-item"><b>应期<small>推算到日</small></b><div><h3>应期落到具体日期</h3><p>自起卦之日推算，注明所应何事、或吉或凶。日期以起卦日为准，日后翻看不变。</p></div></div>
                <div className="why-item"><b>原文<small>引文对照古籍</small></b><div><h3>依据可查</h3><p>卦辞、爻辞与《梅花易数》原文、白话释义分列，结论与依据可以对照。</p></div></div>
              </div>
            </div>
          </section>

          <section className="cases-teaser" id="cases">
            <div className="wrap">
              <p className="kicker">古籍对照</p>
              <h2 className="sec">以书中古例回测断法</h2>
              <p className="sec-lead">《梅花易数》载有邵康节断过的卦例及其应验。我们以同一卦象、同一断法重新推演，与原断对照。</p>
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
              <div className="more">
                <span>牡丹占、少年有喜、今日动静等古例，以及 <CaseTally /> 的对照，见「关于我们」。</span>
                <a className="btn ink" href="/about#ledger" onClick={go('about', 'ledger')}>看全部对照 →</a>
              </div>
            </div>
          </section>

          <section className="price">
            <div className="wrap">
              <p className="kicker">价格</p>
              <h2 className="sec">免费起卦，按需解锁</h2>
              <div className="ww-plans">
                <div className="ww-plan"><h3>免费</h3><p className="p">$0</p><ul><li>每天一卦</li><li>看简断</li><li>问事录、卦册、藏经阁</li></ul></div>
                <div className="ww-plan hl"><h3>会员</h3><p className="p">$9.99<small> / 月</small></p><ul><li>每天三卦</li><li>断语全文与应期日子</li><li>年付 $69.99</li></ul></div>
                <div className="ww-plan"><h3>单次</h3><p className="p">$0.99<small> / 篇</small></p><ul><li>解锁一篇断语全文</li><li>十篇 $4.99</li><li>不用订阅</li></ul></div>
              </div>
              <p className="price-note">会员和次数目前在 iPhone 的问卦 App 里购买，用同一个账号登录网页，也能看全文。网页付款即将开通。</p>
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
