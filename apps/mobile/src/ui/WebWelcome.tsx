/**
 * 网页版欢迎页与「关于我们」(2026-12-01, from docs/design/web-welcome-v1.html). Only in the browser,
 * never in the iOS app: a visitor who has not signed in lands on the welcome page at
 * wengualabs.com (the site is the web app since 2026-12-02); /about is the about page. 「开始问卦」/「登录」 hand over to the app's sign-in.
 *
 * Kept out until the user provides them: the founder card and the modern cases (the design left both
 * as slots). Readings are described as written in advance and reviewed by hand (the user, 2026-12-01);
 * the about page also names the model and the AI check, as on wengualabs.com.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepTail } from '../keepTail';
import { Capacitor } from '@capacitor/core';
import { CLOUD, native } from '../services/cloud';
import { BrandMark } from './BrandMark';
import { useBackLayer } from './edgeSwipe';
import '../web-welcome.css';
import '../site.css';
import { AlmanacLeaf, AlmanacSheet } from './AlmanacSheet';
import { ymd } from '../domain/almanacShared';
import sample from '../data/webSample.json';
import { MEIHUA_OPEN } from '../domain/launch';

const TRIAL_NOTE = '符合条件的账号可先免费试用 7 天，每个账号限一次。试用资格与首次扣款日以付款确认页为准。';

// 2026-12-07（创始人：wengualabs.com 是公司主页，不是梅花易数首页）：/ 是公司主页（home，两款产品并列），
// 梅花易数的介绍挪到 /meihua（welcome，App 里「了解问卦」仍打开它），/about 不变。
export type WelcomePage = 'home' | 'welcome' | 'about';
export const welcomePath = (page: WelcomePage) => (page === 'home' ? '/' : page === 'about' ? '/about' : '/meihua');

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
 * Which page the browser shows (2026-12-03 第二版): / is the company's homepage (signed in or not),
 * /about the about page, /app the app itself (sign-in, casting). Never in the native app, and never on
 * the way back from a sign-in (the token or code is in the address): that lands in the app.
 */
export function initialWelcome(): WelcomePage | null {
  try {
    if (Capacitor.isNativePlatform() || typeof window === 'undefined') return null;
  } catch {
    return null;
  }
  const { pathname, hash, search } = window.location;
  if (/access_token|refresh_token|error_description/.test(hash) || /[?&](code|error)=/.test(search)) return null;
  if (pathname === '/about' || pathname === '/about/') return 'about';
  if (pathname === '/meihua' || pathname === '/meihua/') return 'welcome';
  if (pathname === '/' || pathname === '/index.html') return 'home';
  return null;
}

const MAIL = 'mailto:support@wengualabs.com';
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


const CALENDAR_CHECK = '1901 至 2099 年的农历和节气按香港天文台《公历与农历对照表》逐日核对，日干支另用儒略日算法核对';

/** 首页与关于页的「黄历择日」：左边说清楚做什么，右边是今天这一页黄历。 */
function TodayAlmanac({ about = false, web = false, onStart }: { about?: boolean; web?: boolean; onStart: () => void }) {
  const [open, setOpen] = useState(false);
  const date = ymd(new Date());
  // 网页 /meihua（2026-12-09）：介绍独立的问卦•黄历，图用黄历 App 截图；App 里仍是自带的黄历。
  if (web) return (
    <div className="hl-promo is-web">
      <div className="hl-copy">
        <p className="kicker">问卦•黄历</p>
        <h2 className="sec">好日子，一眼看到</h2>
        <p className="sec-lead">选一件要办的事，好日子直接标在日历上；点开哪一天，都用白话写明为什么好、要留意什么、出自哪部古书。</p>
      </div>
      <div className="hl-more">
        <ul className="hl-points">
          <li><b>112 件事</b><span>结婚、搬家、开业、动土、出行、入学……分 12 类，一件一件分开挑</span></li>
          <li><b>八部古书合看</b><span>七部书计票，再按《剋择讲义》复核。点开可看原文</span></li>
          <li><b>看家里人</b><span>填了「我家」，当天冲到家里谁会点名；婚嫁看两位新人</span></li>
          <li><b>历法逐日比对</b><span>{CALENDAR_CHECK}</span></li>
        </ul>
        <div className="hl-cta">
          <a className="btn gold" href="/huangli/app/">打开黄历</a>
          <span>每日宜忌和选日预告免费。梅花易数会员可直接用黄历会员功能。图为 2026 年 12 月 24 日的示例。</span>
        </div>
      </div>
      <a className="hl-leaf hl-shot" href="/huangli">
        <img src="/huangli/img/today.webp" width={390} height={705} alt="问卦•黄历示例，2026 年 12 月 24 日的宜与忌" loading="lazy" />
      </a>
    </div>
  );
  return (
    <div className={`hl-promo ${about ? 'is-about' : ''}`}>
      <div className="hl-copy">
        <p className="kicker">{about ? '黄历择日' : '今日黄历与吉日查询'}</p>
        <h2 className="sec">好日子，一眼看到</h2>
        <p className="sec-lead">依许真君《玉匣记》原文推算。选一件要办的事，整月日历上的吉日标成绿色；点任何一天，都说得出为什么宜、为什么忌。</p>
      </div>
      <div className="hl-more">
        <ul className="hl-points">
          <li><b>14 件事</b><span>婚嫁、出行、开业、签约、搬家、买房、动土、上任、入学、应试等，一件一件分开算</span></li>
          <li><b>婚嫁合双方</b><span>按双方生肖算行嫁大利月、当梁勾绞与本命冲穿</span></li>
          <li><b>每天有依据</b><span>建除、二十八宿、九星、彭祖百忌，原文照录</span></li>
          <li><b>避开凶日</b><span>十恶大败、杨公忌、月忌、四离四绝，直接标出</span></li>
        </ul>
        <div className="hl-cta">
          <button type="button" className="btn gold" onClick={() => setOpen(true)}>打开吉日日历 →</button>
          <span>每天的宜忌免费看；择日与依据，会员可一直使用</span>
        </div>
      </div>
      <button type="button" className="hl-leaf" onClick={() => setOpen(true)} aria-label="打开黄历">
        <AlmanacLeaf date={date} />
      </button>
      {open && (
        <AlmanacSheet
          onClose={() => setOpen(false)}
          cta="登录后开通会员"
          onUpgrade={() => {
            setOpen(false);
            onStart();
          }}
        />
      )}
    </div>
  );
}

/** 「为什么选问卦」对比表：问卦与三类常见产品的做法。 */
const VS_ROWS: [string, string, string, string, string][] = [
  ['断语从哪里来', '一卦一段固定解释', '你问时临场生成', '测算师凭经验口断', '自研易学模型按古籍断法写定，再逐篇人工审定'],
  ['同一卦，不同的事', '大多同一段话', '看提问怎么写', '看测算师', '按所问之事分开写，面试、复合、寻物各不相同'],
  ['月份不同', '多不区分', '多不区分', '因人而异', '十二月令旺衰分开写，轻重、结论随之不同'],
  ['同一盘问两次', '同一段通用话', '答案可能前后不一', '因人而异', '同一盘永远是同一篇，结论不变'],
  ['什么时候应验', '很少给', '常常含糊', '有的给，少写依据', '换算成具体日期，写明何事、吉凶'],
  ['引文可不可靠', '不一定注出处', '可能编造出处', '多凭口授', '卦辞、爻辞、古注逐字对照原典，附出处'],
  ['能不能自己核对', '难以核对', '难以核对', '难以核对', '详断列出体用、旺衰与条文出处，可逐条核对'],
  ['准不准，敢不敢公开', '少见公开', '少见公开', '多只展示好评', '网上公开卦例逐一对照，断错的写明原因'],
  ['会不会越来越准', '多为固定文本', '不专为易学训练', '靠个人经验', '持续收集真实卦例，追踪准确率，继续训练模型'],
  ['黄历择日', '一串宜忌词，少有出处', '常凭印象作答', '多另行收费', '依《玉匣记》原文，十四件事整月标出吉日'],
  ['价格', '免费或低价', '通用服务订阅', '按次收费，价格不一', '梅花易数上线后每天一卦免费，会员年付折合每月约 $5.83'],
];

/** 网页上「黄历择日」一行讲问卦•黄历；App 里讲自带的黄历。 */
const vsRows = (web: boolean) => (web ? VS_ROWS.map((r) => (r[0] === '黄历择日' ? ([...r.slice(0, 4), '问卦•黄历：综合八部择日古书，112 件事整月标出吉日'] as typeof r) : r)) : VS_ROWS);

/** 网页上的「黄历」问答：讲问卦•黄历（与 /huangli 页、使用条款一致）。 */
const FAQ_HL_WEB: (typeof FAQ_ALL)[number] = {
  group: '黄历',
  items: [
    { q: '问卦•黄历是什么？', a: <>Wengua Labs 的另一款产品：按要办的事选日子。选一件事（结婚、搬家、开业等 112 件），本月的好日子直接标在日历上，每一天都写明为什么好、要留意什么、出自哪部古书。网页版手机、电脑都能用，详见 <a href="/huangli">问卦•黄历介绍</a>。</> },
    { q: '黄历的宜忌依据什么？', a: `七部书分六组计票，再按第八部《剋择讲义》复核，分上吉、次吉、平、凶、大凶五等。点开可看各书原文。${CALENDAR_CHECK}。` },
    { q: '黄历要付费吗？', a: <>每天的宜忌、冲煞、吉时和选日预告免费。有吉日会标明本月首选，只有「平」时会列出可考虑的日期。另有合适的周末时，也会给出最近的一天。日课单可先填资料，已定稿的单子仍能免费打印。会员可看逐日依据与办事时辰，也能筛日、比较和定稿。<a href="/huangli/#price">黄历会员</a>月付 US$5.99，年付 US$29.99。{TRIAL_NOTE}</> },
    { q: '梅花易数会员能用黄历吗？', a: <>能。黄历与<span className="nw">问卦•梅花易数</span>用同一个问卦账号；梅花易数的会员（含永久会员）可直接使用黄历会员功能。黄历会员只含黄历，不含梅花易数的断语。</> },
  ],
};

/** 常见问题，分五组。每一条都与 App、隐私政策和价格一致。 */
const FAQ_ALL: { group: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    group: '断语',
    items: [
      { q: '断语是起卦时由 AI 临时生成的吗？', a: '不是。每一种卦象情形的断语都在上线前写定，经 AI 校验、人工逐篇审定；你起卦时，读到的是为这一盘写定的那一篇。' },
      { q: '准不准？', a: <><TallyText />结果来自原帖自述，样本有限，仅供核对。</> },
      { q: '断语专业吗？', a: '每一问都按六十四卦、六爻、十二月令分为 4,608 种情形，各写一篇，同一卦在不同月份轻重各别。断语的依据与引文出处都列在详断里。' },
      { q: '同一卦，为什么不同月份断语不一样？', a: '梅花易数既看体用生克，也看月令旺衰。同一个体卦，当令时有力，休囚时无力，受生受克的轻重就不同，结论也可能不同。所以每一问都按十二个月令分写，起卦时按当时所在的节气月，取对应的那一篇。' },
      { q: '断语说「不成」，就没希望了吗？', a: '断语会把这一卦的来龙去脉讲清楚，并说明该怎么做；有条件的盘会写明在什么条件下能转好、什么情况下会落空。卦理是一种参考，不是定数，请结合实际情况判断。' },
      { q: '应期是什么？', a: '卦中所示事情应验的时间。断语依卦理推出应期，从起卦那天往后换算成具体日期，并写明那天应的是什么事、是吉是凶；过程中的波折与最终结果分开写。以后打开旧卦，日期仍按当初起卦的日子算，不随查看日期改变。' },
    ],
  },
  {
    group: '起卦',
    items: [
      { q: '梅花易数是什么？', a: '相传为北宋邵雍（康节）所传的占法，收在《梅花易数》一书中。以数起卦，看本卦、互卦、变卦，以动爻分体用，凭五行生克与月令旺衰断吉凶。' },
      { q: '怎么起卦？', a: '默认用「年月日时」：按你点下起卦那一刻的年、月、日、时辰起卦，什么都不用填。也可以点「更多起卦方式」，用报数、字数、声音、物象方位、尺寸等梅花古法，心里先浮现一个数或一个字时可以用。第一反应选哪种就用哪种。' },
      { q: '现在可以问哪些事？', a: MEIHUA_OPEN ? '目前开放十问：事业工作（面试能否通过、跳槽去留、能否晋升、职场情况）；感情姻缘（新桃花、表白、能否确定关系、复合、婚后生活）；寻人失物（走失的宠物）。其余问项标着「即将上线」，写好一项开放一项。' : '梅花易数即将上线。上线后先开放十问：事业工作（面试能否通过、跳槽去留、能否晋升、职场情况）；感情姻缘（新桃花、表白、能否确定关系、复合、婚后生活）；寻人失物（走失的宠物）。以前问过的卦，登录后在问事录里照常可看。' },
      { q: '同一件事能反复问吗？', a: '古人讲「一事不二占，无事不乱占」：为一件具体的事、心有所动时起一卦，第一卦为准；对结果不满意再起，卦就不足为凭了。想再看，可以在问事录里打开原来那一卦，复盘不计次数。事情有了新的变化，可以另起一卦。' },
    ],
  },
  {
    group: '黄历',
    items: [
      { q: '黄历的宜忌依据什么？', a: '依许真君《玉匣记》原文：建除十二神分黄道黑道、二十八宿值日吉凶歌、九星值日、彭祖百忌、天德月德，以及十恶大败、杨公忌、月忌、四离四绝等百事忌日。月份按节气月建计。每一天的宜忌都能点开，看到所依的那一句原文。' },
      { q: '和一般万年历上的黄历有什么不同？', a: '常见的万年历只列一串宜忌词，很少说出处。问卦的黄历每一天、每一件事都写明为什么宜、为什么忌，引的是哪一句原文；选一件事，整月的吉日直接标在日历上，并列出本月可选的日子；本月没有，就告诉你最近的是哪一天。' },
      { q: '婚嫁择日怎么算？', a: '要先选女方和男方的生肖。依《玉匣记》：看女命行嫁的大利月、小利月和相妨之月，避开女命当梁、勾绞日，亥日不嫁娶，日支冲、穿双方本命的不用，九星值凶星的不用，逢天德、月德为佳。当年若犯女命禁行嫁年或男命禁婚年，会另外提醒。' },
      { q: '黄历要付费吗？', a: '每天的宜忌和月历免费看，网站首页不登录就能打开。选事择日（整月吉日标在日历上、列出可选的日子）、婚嫁合双方生肖、每一天的依据原文，是会员功能，会员期间一直可用。App 里在「黄历」一处。择日是传统民俗参考。' },
    ],
  },
  {
    group: '会员与付费',
    items: [
      { q: '免费能用什么？', a: (MEIHUA_OPEN ? '' : '梅花易数尚未开放起卦。上线后，') + '每天起一卦，看简断；每天的黄历宜忌、藏经阁、问事录都免费。想看某一卦的全文与应期，可以单篇解锁，$1.99 一篇。以前起过的卦随时打开复盘，不计次数。' },
      { q: '会员怎么收费？', a: '月度会员 $14.99 / 月，每天三卦；年度会员 $69.99 / 年，每天五卦，折合每月约 $5.83。' + TRIAL_NOTE + '会员看断语全文与应期，黄历择日与依据也一直可用。不想订阅，可以单买一篇 $1.99，或买「5 次香火包」$7.99，不过期。' },
      { q: '怎么取消订阅？', a: '在 iPhone 上买的：在 iPhone 的「设置」里点你的名字，进「订阅」，选问卦取消。在网页上用银行卡买的：在问卦网页版打开「会员」，点「管理订阅」取消，或用付款后收到的邮件里的链接。取消后本期结束前仍可使用。' },
      { q: '网页上能付款吗？', a: '能。网页上用银行卡付款（由 Stripe 处理），iPhone 上在问卦 App 里购买；会员和单次解锁跟着账号走，用同一账号登录，网页和 App 两边通用。' },
    ],
  },
  {
    group: '账号与隐私',
    items: [
      { q: '要注册吗？', a: '需要登录才能起卦，用 Apple、Google 或邮箱验证码都可以，不用另设密码。网页和 App 用同一个账号，起过的卦随账号保存，换手机或换到网页登录，问事录会自动取回。' },
      { q: '我问的事别人看得到吗？', a: '服务器上的起卦记录只有你本人的账号能读取。登录后，问题框里的文字、笔记、收藏和应期回访答复先保存在本机，联网后随账号同步。离线或同步失败时，新改动可能只在本机。我们不投放广告，不追踪你在别处的行为，也不出售任何个人信息。详见隐私政策。' },
      { q: '怎么删除账号？', a: '在「我的」页面点「删除账号」，账号以及服务器上的起卦、购买与解锁记录会一并删除，无法恢复。删除账号前，请先在购买渠道取消订阅。' },
      { q: '健康、法律、钱财的大事能只看卦吗？', a: '不能。请以实际情况和专业意见为准；遇到紧急情况，请拨打 911。' },
    ],
  },
];

/** 只把选中项留在 Tab 顺序里。切换标签时同步按钮焦点和面板内容。 */
function moveTab(e: React.KeyboardEvent<HTMLDivElement>) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const tabs = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const index = tabs.indexOf(e.target as HTMLButtonElement);
  if (index < 0) return;
  const vertical = getComputedStyle(e.currentTarget).display === 'grid';
  let next: number;
  if (e.key === 'ArrowRight' || (vertical && e.key === 'ArrowDown')) next = (index + 1) % tabs.length;
  else if (e.key === 'ArrowLeft' || (vertical && e.key === 'ArrowUp')) next = (index + tabs.length - 1) % tabs.length;
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = tabs.length - 1;
  else return;
  e.preventDefault();
  tabs[next].focus();
  tabs[next].click();
}

/** 常见问题：一次只展开一条，点开另一条时前一条自动收起，页面不会越拉越长（2026-12-03 用户要求）。 */
function Faq({ web = false }: { web?: boolean }) {
  const FAQ = web ? FAQ_ALL.map((g) => (g.group === '黄历' ? FAQ_HL_WEB : g)) : FAQ_ALL;
  const [group, setGroup] = useState(FAQ[0].group);
  const [open, setOpen] = useState<string | null>(FAQ[0].items[0].q);
  const panel = web ? 'site-questions' : 'app-questions';
  const current = FAQ.find((g) => g.group === group) ?? FAQ[0];
  return (
    <div className="faq2">
      <div className="faq2-tabs" role="tablist" aria-label="问题分类" onKeyDown={moveTab}>
        {FAQ.map((g, i) => (
          <button key={g.group} type="button" role="tab" id={`${panel}-${i}`} aria-controls={panel}
            tabIndex={g === current ? 0 : -1} aria-selected={g.group === current.group} className={g.group === current.group ? 'on' : ''} onClick={() => {
              setGroup(g.group);
              setOpen(g.items[0]?.q ?? null);
            }}>
            {g.group}
            <small>{g.items.length}</small>
          </button>
        ))}
      </div>
      <div className="faq" role="tabpanel" id={panel} aria-labelledby={`${panel}-${FAQ.indexOf(current)}`}>
        {current.items.map((it) => (
          <details key={it.q} open={open === it.q}>
            <summary
              onClick={(e) => {
                e.preventDefault();
                setOpen((o) => (o === it.q ? null : it.q));
              }}
            >
              {it.q}
            </summary>
            <p>{it.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

/** What each paragraph of the sample 详断 does (the monthly readings keep this order). */
const READING_PARTS = ['结论与走向', '卦理：月令与体用', '爻辞怎么说', '该怎么做', '收束'];

/** 详断全文，每段上面一个小标签；先显示两段，点「展开全文」看其余（手机上不必滑过一整屏）。 */
function ReadingParts({ paragraphs }: { paragraphs: readonly string[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? paragraphs : paragraphs.slice(0, 2);
  return (
    <>
      {shown.map((x, i) => (
        <div key={i} className="sh-part">
          <span>{READING_PARTS[i] ?? '收束'}</span>
          <p>{x}</p>
        </div>
      ))}
      {paragraphs.length > 2 && (
        <button type="button" className="sh-more" onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? '收起' : `展开全文（还有 ${paragraphs.length - 2} 段）`}
        </button>
      )}
    </>
  );
}

const RIVALS = ['常见起卦 App', '通用 AI 聊天', '网上真人测算'] as const;

/**
 * 对比（2026-12-03 用户：手机上那个对比列表是乱的）。电脑上一张表；手机上先选跟谁比，再一行一行看
 * 「他们」与「问卦」两句，不再把四列挤成一堆。
 */
function Compare({ web = false }: { web?: boolean }) {
  const [rival, setRival] = useState(0);
  const group = web ? 'site-rival' : 'app-rival';
  return (
    <div className="sh-cmp">
      <div className="sh-cmp-table">
        <table>
          <thead>
            <tr>
              <th scope="col" />
              {RIVALS.map((r) => (
                <th key={r} scope="col">{r}</th>
              ))}
              <th scope="col" className="us">问卦</th>
            </tr>
          </thead>
          <tbody>
            {vsRows(web).map(([k, a, b, c, us]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{a}</td>
                <td>{b}</td>
                <td>{c}</td>
                <td className="us">{us}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sh-cmp-list">
        <div className="sh-cmp-tabs" role="tablist" aria-label="跟谁比" onKeyDown={moveTab}>
          {RIVALS.map((r, i) => (
            <button key={r} type="button" role="tab" id={`${group}-${i}`} aria-controls={group}
              aria-selected={rival === i} tabIndex={rival === i ? 0 : -1}
              className={rival === i ? 'on' : ''} onClick={() => setRival(i)}>
              {r}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={group} aria-labelledby={`${group}-${rival}`} tabIndex={0}>
          <ul>
            {vsRows(web).map(([k, ...v]) => (
              <li key={k}>
                <h4>{k}</h4>
                <p className="them"><small>{RIVALS[rival]}</small>{v[rival]}</p>
                <p className="us"><small>问卦</small>{v[3]}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="sh-cmp-note">「常见起卦 App」「通用 AI 聊天」「网上真人测算」指的是这几类产品的常见做法，不针对某一家。</p>
    </div>
  );
}

/** 按公开卦例原有口径展示，不把部分应验折算成准确率。 */
function TallyText({ count = false }: { count?: boolean }) {
  const [d, setD] = useState<{ total: number; same: number; opposite: number } | null>(null);
  useEffect(() => {
    let live = true;
    void import('../data/webCases.json').then((m) => live && setD(m.default as WebCases));
    return () => {
      live = false;
    };
  }, []);
  if (count) return <>{d?.total ?? '…'}</>;
  if (!d) return <>我们收集了一批网上公开、有当事人自述结果的梅花易数卦例，逐一与本馆断语对照。</>;
  return (
    <>
      我们收集了 {d.total} 例网上公开、有当事人自述结果的梅花易数卦例，按本站口径，{d.same}/{d.total} 例算断对，含部分应验。断错的 {d.opposite} 例也全部公开，逐一写明原因。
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
        <div className="same"><CountUp value={data.same} /><span>例按本站口径算断对，含部分应验</span></div>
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
            <h4>本馆断语：<em>{c.ourVerdict}</em></h4>
            <p>{clip(c.ourShort, 70)}</p>
            <h4>后来：{OUTCOME[c.outcomeType]}</h4>
            <p>{clip(c.outcome, 70)}</p>
            {c.rightReason && <p className="why-right"><b>为什么算对：</b>{c.rightReason}</p>}
            {c.wrongReason && <p className="why-wrong"><b>为什么错：</b>{clip(c.wrongReason, 80)}</p>}
          </article>
        ))}
      </div>
      <a className="text-link" href="/meihua#online" onClick={onMore}>看全部 {data.total} 例对照 ›</a>
    </>
  );
}

/** 网上卦例对照 (scripts/marketing/build-web-cases.mjs → data/webCases.json, loaded on demand). */
function OnlineCases() {
  const [data, setData] = useState<WebCases | null>(null);
  const [domain, setDomain] = useState('全部');
  const [wrongOnly, setWrongOnly] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    void import('../data/webCases.json').then((m) => live && setData(m.default as WebCases));
    return () => {
      live = false;
    };
  }, []);
  if (!data) return <p className="sec-lead">载入中……</p>;
  const domains = ['全部', ...Array.from(new Set(data.cases.map((c) => c.domain)))];
  const list = data.cases.filter((c) => (domain === '全部' || c.domain === domain) && (!wrongOnly || c.match === 'opposite'));
  const shown = all ? list : list.slice(0, 6);
  return (
    <>
      <div className="tally">
        <div><b>{data.total}</b><span>例公开卦例，都有当事人自述的结果</span></div>
        <div className="same"><b>{data.same}/{data.total}</b><span>按本站口径算断对，含部分应验</span></div>
        <div className="opp"><b>{data.opposite}</b><span>例断错了：本馆断错 {data.miss} 例，问事或结果对不上 {data.mismatch} 例，盘外因素 {data.external} 例</span></div>
      </div>
      <div className="filters" role="group" aria-label="按领域筛选">
        {domains.map((d) => (
          <button key={d} type="button" aria-pressed={d === domain} className={d === domain ? 'on' : ''} onClick={() => { setDomain(d); setAll(false); }}>
            {d}
          </button>
        ))}
        <button type="button" aria-pressed={wrongOnly} className={wrongOnly ? 'on' : ''} onClick={() => { setWrongOnly(!wrongOnly); setAll(false); }}>只看断错的</button>
      </div>
      <p role="status">{domain}{wrongOnly ? ' · 只看断错的' : ''}，共 {list.length} 例{list.length === 0 ? '。可换个领域，或关闭「只看断错的」。' : ''}</p>
      <div className="ocases">
        {shown.map((c) => (
          <article key={c.id} className={`ocase ${c.match}`}>
            <header>
              <span className="dom">{c.domain}</span>
              <span className={`badge ${c.match}`}>{c.wrongKind ? `断错了：${WRONG[c.wrongKind]}` : c.outcomeType === 'partial' ? '部分应验（计入断对）' : MATCH[c.match]}</span>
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
                <h4>本馆断语：<em>{c.ourVerdict}</em></h4>
                <p className="ttl">{c.ourTitle}</p>
                <p>{c.ourShort}</p>
                {!c.exactQuestion && <p className="note">按本馆最接近的一问：{c.ourQuestion}</p>}
                {c.latest === false && <p className="note">这一问的逐月新稿还在写，暂用现行断语。</p>}
              </div>
              <div>
                <h4>后来：{OUTCOME[c.outcomeType]}</h4>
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
  /** Signed in already: the button says 进入问卦 and there is no 登录. */
  signedIn?: boolean;
  onNavigate: (page: WelcomePage, anchor?: string) => void;
  /** Shown inside the iPhone app (我的 · 了解问卦, the first-run pages): a ← back, no sign-in buttons. */
  onClose?: () => void;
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

/** iPhone / iPad 上的浏览器（不是 App 本身）。 */
function iosBrowser() {
  if (typeof navigator === 'undefined' || native()) return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * 手机用 App（2026-12-03 用户定：手机上主要用 App，网页是退一步的办法）：iPhone 上打开网站时顶部一条，
 * 上架后（填了 VITE_APP_STORE_URL）是「下载 App」，上架前说「即将上架」。关掉后本机记住。
 */
function AppBar() {
  const [show, setShow] = useState(() => {
    // 2026-12-10：App 还没上架时不显示（原来写「iPhone 版即将上架」，和黄历网页版主推不符）；有了 App Store 链接再出来
    if (!iosBrowser() || !CLOUD.appStoreUrl) return false;
    try {
      return localStorage.getItem('wengua.appbar.closed') !== (CLOUD.appStoreUrl || 'soon');
    } catch {
      return true;
    }
  });
  if (!show) return null;
  const close = () => {
    setShow(false);
    try {
      localStorage.setItem('wengua.appbar.closed', CLOUD.appStoreUrl || 'soon');
    } catch {
      /* 不记也行 */
    }
  };
  return (
    <div className="appbar" role="region" aria-label="问卦 App">
      <BrandMark />
      <p>
        <b>问卦 App</b>
        <small>手机上用 App，起卦更顺手</small>
      </p>
      {CLOUD.appStoreUrl && (
        <a className="appbar-go" href={CLOUD.appStoreUrl} target="_blank" rel="noopener noreferrer">
          下载
        </a>
      )}
      <button type="button" className="appbar-x" onClick={close} aria-label="关闭">✕</button>
    </div>
  );
}

/** 两款产品卡（公司主页、关于我们）。 */
/** 关于我们的黄历主卡：已上线的产品做主角。 */
function HuangliBlock() {
  return (
    <article className="hm-hl" aria-labelledby="hm-hl-name">
      <div className="hm-hl-head">
        <img src="/huangli/img/apple-touch-icon.png" width={56} height={56} alt="" />
        <div>
          <h2 id="hm-hl-name">问卦•黄历</h2>
          <p className="hm-state">每日宜忌免费查，无需登录</p>
        </div>
      </div>
      <div className="hm-ctas">
        <a className="btn gold" href="/huangli/app/" aria-label="打开黄历，查看今日宜忌">今日宜忌</a>
        <a className="btn hm-pick" href="/huangli/app/#/pick">按事选日子</a>
      </div>
      <HomeShortcuts />
      <p className="hm-hl-desc">免费查选日预告，有吉日会标出本月首选。另有合适的周末时，也会列出最近的一天。会员可比较每天的宜忌、查看古书依据和推荐时辰，还能排日课单。</p>
      <a className="hm-more" href="/huangli">了解黄历与价格<span className="hm-arrow" aria-hidden="true">›</span></a>
    </article>
  );
}

/** 梅花易数一行（首页与关于我们共用）：未开放时只是一行「即将上线」，不跟黄历抢位置。 */
function MeihuaStrip({ onStart, onMeihua }: { onStart: () => void; onMeihua: (e: React.MouseEvent) => void }) {
  return (
    <>
      <a className="hm-mh" href="/meihua" onClick={onMeihua}>
        <b className="nw">问卦•梅花易数</b>
        <span className="hm-mh-state">{MEIHUA_OPEN ? '已开放' : '即将上线'}</span>
        <span className="hm-mh-desc">立一个具体的问题，按《梅花易数》古法起卦，读为这一盘写定的断语。</span>
        <span className="hm-mh-go" aria-hidden="true">›</span>
      </a>
      {MEIHUA_OPEN && <button type="button" className="btn line hm-mh-start" onClick={onStart}>开始问卦</button>}
    </>
  );
}

/** 关于我们（2026-12-07，创始人：「关于我们是介绍我们的」）：介绍 Wengua Labs 本身；产品各自的介绍在 /huangli、/meihua。 */
function CompanyAbout({ onStart, onMeihua }: { onStart: () => void; onMeihua: (e: React.MouseEvent) => void }) {
  return (
    <>
      <section className="about-hero">
        <div className="main wrap">
          <div>
            <p className="kicker">关于我们</p>
            <h1>
              整理古籍，
              <br />
              做有出处的易学应用。
            </h1>
            <p className="lead">Wengua Labs 做易学与术数的应用：一部一部整理古籍，做成普通人用得上的工具，每个结论都追得到古籍原文。</p>
          </div>
          <div className="company">
            <BrandMark />
            <h3>Wengua Labs LLC</h3>
            <p><a href={MAIL}>support@wengualabs.com</a></p>
            <p><a href="/company">公司介绍<span className="k-en" lang="en">About Wengua Labs</span> ›</a></p>
          </div>
        </div>
        <div className="strip">
          <div><b>112</b><span>件事可挑日子，综合八部择日古书</span></div>
          <div><b>52</b><span>部典籍，收录在问卦•黄历</span></div>
          <div><b>20+</b><span>部易学古籍，校理为梅花易数断语的依据</span></div>
          <div><b>0</b><span>广告与追踪，不出售任何数据</span></div>
        </div>
      </section>

      <section className="sh-sec" id="how">
        <div className="wrap">
          <p className="kicker">我们怎么做</p>
          <h2 className="sec">古籍为本，有据可查</h2>
          <p className="sec-lead">古书说「移徙」，也就是今天说的搬家。<a href="/#books">看一例搬家择日</a>，对照七部书的说法和当天的提醒。</p>
          <div className="sh-pillars">
            <article><small>01</small><h3>古籍原文</h3><p>引用的原文不改字，订正的地方注明出处。</p></article>
            <article><small>02</small><h3>依古法推算</h3><p>梅花易数按体用生克、月令旺衰下断；择日综合八部古书，再按事项和已填资料考虑事主生年、住宅朝向。</p></article>
            <article><small>03</small><h3>人工审读</h3><p>梅花易数的断语经人工逐篇审读；择日规则每一条都有古籍依据。</p></article>
            <article><small>04</small><h3>对错公开</h3><p>卦例对照连断错的一并列出；古书说法不同的，各书原话都看得到。</p></article>
          </div>
        </div>
      </section>

      <section className="sh-hero hm-hero hm-prod" id="products">
        <div className="wrap">
          <h2 className="hm-prod-h">我们的产品</h2>
          <HuangliBlock />
        </div>
        <div className="wrap hm-next">
          <MeihuaStrip onStart={onStart} onMeihua={onMeihua} />
          <p className="hm-later">一个问卦账号，两款通用。<span className="nw">大六壬、奇门、紫微</span>等门类陆续推出。</p>
        </div>
      </section>

      <section className="honest">
        <div className="wrap cols">
          <div><p className="kicker">联系我们</p><h2 className="sec">有问题、有建议，都欢迎来信</h2></div>
          <div>
            <p>来信请寄 <a href={MAIL}>support@wengualabs.com</a>。一件事后来怎样了、哪里写得不对，都欢迎告诉我们。</p>
          </div>
        </div>
      </section>
    </>
  );
}

function HomeShortcuts() {
  return (
    <nav className="hm-shortcuts" aria-label="常用事项">
      <a href="/huangli/app/#/pick?e=jiaqu">结婚</a>
      <a href="/huangli/app/#/pick?e=banjia">搬家</a>
      <a href="/huangli/app/#/pick?e=kaiye">开业</a>
      <a href="/huangli/app/#/pick">全部 112 项<span aria-hidden="true"> ›</span></a>
    </nav>
  );
}

// 2027-09-11，北京时间，未填个人资料。与黄历 basisOf 的六组依据及 judged.zonghe 对照。
const MOVING = [
  ['《玉匣记》', '列为「入宅移居吉日」', '宜'],
  ['《协纪辨方书》《诹吉便览》', '宜「移徙」', '宜'],
  ['《鳌头通书》', '宜「移徙」', '宜'],
  ['《臞仙肘后神枢》', '列为「地和」上吉日', '宜'],
  ['《董公选择日要览》', '宜「入宅」', '宜'],
  ['《历学会通》', '宜「移徙」', '宜'],
];
const OPENING = [
  ['《玉匣记》', '癸巳日未列入「开张店肆吉日」，问卦按此计忌', '忌'],
  ['《协纪辨方书》《诹吉便览》', '宜「开市」', '宜'],
  ['《鳌头通书》', '未提及开市', '未提'],
  ['《臞仙肘后神枢》', '列为「地和」上吉日', '宜'],
  ['《董公选择日要览》', '宜「开张」', '宜'],
  ['《历学会通》', '未提及开市', '未提'],
];
const EXAMPLES = {
  banjia: { name: '搬家入宅', tier: '上吉', books: MOVING, why: '六票宜，没有忌票。', detail: '搬家入宅，六组依据都说宜，没有忌票，综合为上吉。' },
  kaiye: { name: '开业开张', tier: '平', books: OPENING, why: '三票宜，一票忌。', detail: '三票宜、一票忌，两组未提，所以综合为平。' },
};
type Example = keyof typeof EXAMPLES;
const exampleUrl = (id: Example) => `/huangli/app/#/pick?e=${id}&m=2027-09&d=2027-09-11`;

function SampleSwitch({ value, choose }: { value: Example; choose: (id: Example) => void }) {
  const options = ['banjia', 'kaiye'] as const;
  const step = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const buttons = [...e.currentTarget.querySelectorAll('button')];
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    let next: number;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    else if (e.key === 'ArrowRight') next = (at + 1) % buttons.length;
    else if (e.key === 'ArrowLeft') next = (at + buttons.length - 1) % buttons.length;
    else return;
    e.preventDefault();
    buttons[next].focus();
    choose(options[next]);
  };
  return (
    <div className="hm-switch" role="group" aria-label="切换示例事项" onKeyDown={step}>
      {options.map(id => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => choose(id)}>{EXAMPLES[id].name}</button>
      ))}
    </div>
  );
}

// 书名、表名与黄历的逐日对照一致。月表按八月、癸巳日查。
const BOOK_SOURCES = [
  ['玉匣', ''],
  ['协纪', '查《钦定协纪辨方书》卷二十至三十一月表与《诹吉便览》逐日条。两书同源，合计一票。'],
  ['鳌头', '查《鳌头通书大全》十二月逐日宜忌，八月癸巳日。'],
  ['臞仙', '查明朱权《臞仙肘后神枢》逐月吉凶日。这里用的是当天总评。'],
  ['董公', '查《董公选择日要览》十二月建除逐日，八月癸巳成日。'],
  ['历学', '查《历学会通·中法选择部》逐日宜忌，八月癸巳日。'],
];
const JADE_TABLE = '/huangli/app/#/dianji/book?b=B018&d=dianji%2FB018.md';
const JADE_ROWS = { banjia: '&l=434&h=入宅移居%20癸巳', kaiye: '&l=385&h=开张店肆' };

function voteLabel(vote: string) {
  return vote === '忌' ? '计忌' : vote;
}

function returnPoint(box: HTMLElement, link: HTMLAnchorElement) {
  return { top: box.scrollTop, index: [...box.querySelectorAll('a')].indexOf(link), href: link.getAttribute('href') };
}

function isAlmanacLink(path?: string) {
  return path === '/huangli' || path?.startsWith('/huangli/');
}

function rememberSource(e: React.MouseEvent<HTMLDivElement>) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
  if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin || !isAlmanacLink(link.pathname)) return;
  window.history.replaceState({ ...window.history.state, wwReturn: returnPoint(e.currentTarget, link) }, '');
}

function BookVotes({ value }: { value: Example }) {
  const [active, setActive] = useState<number | null>(() => window.history.state?.hmJade === value ? 0 : null);
  const { books, detail } = EXAMPLES[value];
  function show(index: number | null) {
    setActive(index);
    // 核对原书后返回这个历史条目时，仍能看到刚才的说明。
    window.history.replaceState({ ...window.history.state, hmJade: index === 0 ? value : null }, '');
  }
  const selected = active === null ? null : books[active];
  return (
    <div onKeyDown={e => {
      if (e.key !== 'Escape' || active === null) return;
      e.currentTarget.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      show(null);
    }}>
      <div className="hm-tally" role="group" aria-label="按书查看依据">
        {books.map(([book, , vote], index) => (
          <button type="button" key={book} aria-label={voteLabel(vote) + ' ' + BOOK_SOURCES[index][0] + '，' + book + (vote === '忌' ? '，问卦计忌，原书未明言忌开业' : '')}
            aria-expanded={active === index} aria-controls="hm-evidence"
            onClick={e => {
              e.currentTarget.focus({ preventScroll: true });
              show(active === index ? null : index);
            }}>
            <span data-mark={vote}>{voteLabel(vote)}</span>
            {BOOK_SOURCES[index][0]}
          </button>
        ))}
      </div>
      <div id="hm-evidence" hidden={!selected}>
        {selected && active !== null && <>
          <b>{selected[0]}</b> {selected[1]}。{BOOK_SOURCES[active][1]}
          {active === 0 && <>
            {value === 'kaiye' && '虽是成日，计票以开张吉日表为准。原书说「宜成、满、开日」，没有明说忌开业。'}
            <div><a className="hm-more" href={JADE_TABLE + JADE_ROWS[value]}>免费核对{value === 'banjia' ? '入宅' : '开张'}吉日表<span aria-hidden="true"> →</span></a></div>
          </>}
        </>}
      </div>
      <p className="hm-verdict" role="status">
        {value === 'kaiye' && active !== 0 && '《玉匣记》没把这天列为开张吉日，原书没有明说忌开业。问卦据此计忌。'}{detail}
      </p>
    </div>
  );
}

function HowJudged({ value, choose }: { value: Example; choose: (id: Example) => void }) {
  const item = EXAMPLES[value];
  const finding = useRef<HTMLDivElement>(null);
  function readBook(index: number) {
    const stamp = finding.current?.querySelectorAll<HTMLButtonElement>('.hm-tally button')[index];
    if (!stamp) return;
    if (stamp.getAttribute('aria-expanded') !== 'true') stamp.click();
    stamp.focus({ preventScroll: true });
    // 展开后再量高度。能同时看见书名和说明时，保留对照位置。
    requestAnimationFrame(() => {
      if (document.activeElement !== stamp) return;
      const evidence = finding.current?.querySelector('#hm-evidence');
      if (evidence && (stamp.getBoundingClientRect().top < 80 || evidence.getBoundingClientRect().bottom > window.innerHeight)) {
        stamp.scrollIntoView({ block: 'start' });
      }
    });
  }
  return (
    <section className="sh-sec hm-case" id="books" aria-labelledby="hm-case-h">
      <div className="wrap hm-case-in">
        <div className="hm-case-copy">
          <p className="kicker">七书计票 · <time dateTime="2027-09-11">2027 年 9 月 11 日</time></p>
          <h2 className="sec" id="hm-case-h">同一天，为什么<br />搬家上吉，开业却平？</h2>
          <p>《协纪》《诹吉》同源，合算一票。七书计票后，再按《剋择讲义》复核。点书名查出处。</p>
          <SampleSwitch value={value} choose={choose} />
          <div ref={finding} className="hm-finding">
            <BookVotes key={value} value={value} />
          </div>
        </div>
        <figure className="hm-sheet">
          <figcaption className="hm-sheet-head">
            <span className="hm-sheet-ev">选日示例 · {item.name}</span>
            <span className="hm-sheet-day">2027 年 9 月 11 日</span>
            <span className="hm-sheet-lunar">周六 · 农历八月十一 · 癸巳日 · 成日</span>
            <span className="hm-sheet-tier" data-tier={item.tier}>{item.tier}</span>
          </figcaption>
          <ul className="hm-sheet-books">
            {item.books.map(([book, why, vote], index) => (
              <li key={book}><button type="button" aria-controls="hm-evidence" onClick={() => readBook(index)}>{book}</button><span className="hm-yi" data-vote={vote}>{voteLabel(vote)}</span><span className="hm-why">{why}</span></li>
            ))}
          </ul>
          <p className="hm-votes">《协纪辨方书》和《诹吉便览》合计一票。{value === 'kaiye'
            ? '这天虽是成日，问卦按开张吉日表计忌。《玉匣记》未明言忌开业。另两书未提开市，不计票。'
            : '《玉匣记》列入宅吉日，另几部书用「移徙」一词。问卦查搬家时会对照这两种说法。'}</p>
          <p className="hm-sheet-note"><b>怎么看</b>先看{item.name}的等级。同等级再比较值日。这天是朱雀黑道，柳宿值日，古书说凶。</p>
          <a className="hm-more" href={exampleUrl(value)}>查示例当天的{item.name}日历<span className="hm-arrow" aria-hidden="true">→</span></a>
        </figure>
        <div className="hm-own">
          <a className="btn" href={`/huangli/app/#/pick?e=${value}`}>{value === 'banjia' ? '给我家选搬家日' : '为店铺选开业日'}<span className="hm-arrow" aria-hidden="true">→</span></a>
          <p className="hm-scope">选日预告免费，家人资料可选填。逐日古书详解需会员。</p>
          <a className="hm-more" href="/huangli/#price">查看黄历价格<span className="hm-arrow" aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>
  );
}

function readExample(): Example {
  return window.history.state?.hmExample === 'kaiye' ? 'kaiye' : 'banjia';
}

function CompanyHome({ onStart, onMeihua, onAbout, onBooks }: { onBooks: (e: React.MouseEvent) => void; onStart: () => void; onMeihua: (e: React.MouseEvent) => void; onAbout: (e: React.MouseEvent) => void }) {
  // 只把示例记在当前历史条目，分享链接和真正的选日资料不受影响。
  const [example, setExample] = useState(readExample);
  useEffect(() => {
    const restore = () => setExample(readExample());
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  function choose(next: Example) {
    if (next === example) return;
    setExample(next);
    window.history.replaceState({ ...window.history.state, hmExample: next, hmJade: null }, '');
  }
  const item = EXAMPLES[example];
  return (
    <>
      <section className="sh-hero hm-hero">
        <div className="wrap hm-in">
          <div className="hm-copy">
            <p className="hm-label">问卦 <span>·</span> 黄历</p>
            <h1>挑一个好日子，<br />看八部古书怎么说。</h1>
            <p className="hm-lead">查宜忌，为结婚、搬家、开业选日子。</p>
            <div className="hm-ctas">
              <a className="btn gold" href="/huangli/app/">查看今日黄历</a>
              <a className="btn hm-pick" href="/huangli/app/#/pick">按事选日子</a>
            </div>
            <p className="hm-free">每日宜忌和选日预告免费，无需登录</p>
            <HomeShortcuts />
          </div>
          <div className="hm-almanac">
            <div className="hm-orbit" aria-hidden="true">
              <svg viewBox="-260 -260 520 520">
                <circle r="252" /><circle r="232" />
                {Array.from({ length: 24 }, (_, i) => (
                  <path key={i} transform={`rotate(${15 * i})`} d={i % 6 ? 'M0 -252v11' : 'M0 -259l4 7-4 7-4-7zM0 -245v19'} />
                ))}
              </svg>
            </div>
            <div className="hm-paper">
              <div className="hm-month"><span><BrandMark />选日示例</span><time dateTime="2027-09-11">2027 年 9 月<span className="hm-inline-day"> 11 日</span></time></div>
              <div className="hm-date">
                <time dateTime="2027-09-11">11</time>
                <div><b>星期六</b><span>农历八月十一</span><span>癸巳日 · 成日</span></div>
              </div>
              <SampleSwitch value={example} choose={choose} />
              <a className="hm-answer" href={exampleUrl(example)}>
                <span><b key={example} data-tier={item.tier}>{item.tier}</b>{item.why}</span>
                <span>查这天<small className="sr-only">，2027 年 9 月 11 日的{item.name}结果</small> <bdi aria-hidden="true">›</bdi></span>
              </a>
              <div className="hm-basis"><span>北京时间 · 未填个人资料</span><a href="#books" onClick={onBooks}>看择日依据 ↓</a></div>
            </div>
          </div>
        </div>
      </section>
      <HowJudged value={example} choose={choose} />
      <section className="hm-other" aria-labelledby="hm-labs">
        <div className="wrap hm-next">
          <div className="hm-signature">
            <BrandMark />
            <div>
              <h2 id="hm-labs">问卦的「问」</h2>
              <p>《说卦》说「兑为口」。把兑卦放进门里，就成了问卦的标记。</p>
              <a className="hm-more" href="/about" onClick={onAbout}>关于问卦<span className="hm-arrow" aria-hidden="true">→</span></a>
            </div>
          </div>
          <div>
            <MeihuaStrip onStart={onStart} onMeihua={onMeihua} />
            <p className="hm-later"><span className="nw">大六壬、奇门、紫微</span>等门类陆续推出。</p>
          </div>
        </div>
      </section>
      <section className="sh-sec hm-acct" id="account">
        <div className="wrap hm-acct-in">
          <div>
            <h2 className="sec"><span className="nw">一个问卦账号，</span><span className="nw">两款通用</span></h2>
            <p className="hm-acct-lead">两款产品可以共用账号。黄历的「我家」和日课单的完整记录、起名收藏保存在当前浏览器里，换机前请先备份。选日会向服务器发送部分推算条件。梅花易数的问事录、笔记和收藏登录后随账号同步。</p>
          </div>
          <dl>
            <div><dt>登录</dt><dd>可用 Apple、Google 或邮箱验证码登录。<a className="hm-more" href="/support#login">登录帮助</a></dd></div>
            <div><dt>会员</dt><dd>梅花易数的会员（含永久会员）可直接使用黄历会员功能。黄历会员仅限黄历。月付 US$5.99，年付 US$29.99。{TRIAL_NOTE}未取消会自动续费。<a className="hm-more" href="/support#cancel">如何取消订阅</a></dd></div>
            <div><dt>隐私</dt><dd>不投放广告，不追踪，不出售任何数据。<a className="hm-more" href="/privacy#almanac">黄历隐私说明</a><a className="hm-more" href="/about" onClick={onAbout}>关于我们<span className="hm-arrow" aria-hidden="true">›</span></a></dd></div>
          </dl>
        </div>
      </section>
    </>
  );
}

function focusSection(section: HTMLElement) {
  section.tabIndex = -1;
  section.focus({ preventScroll: true });
}

export function WebWelcome({ page, onStart, onLogin, signedIn = false, onNavigate, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [dark, toggleTheme] = useWebTheme();
  const previousPage = useRef(page);
  useLayoutEffect(() => {
    if (onClose) return;
    const box = root.current;
    if (!box) return;
    // .ww 自己滚动，浏览器只会自动还原文档滚动。跨页要等 React 提交新的正文。
    const restore = () => {
      const main = box.querySelector('main');
      if (!main) return;
      const from = window.history.state?.wwReturn;
      if (from) {
        const link = box.querySelectorAll('a')[from.index];
        const origin = link?.getAttribute('href') === from.href && link.getClientRects().length
          ? link : box.querySelector<HTMLButtonElement>('.sn-menu');
        box.scrollTop = from.top;
        if (origin && origin.getClientRects().length) {
          const focusOrigin = () => {
            origin.focus({ preventScroll: true });
            const rect = origin.getBoundingClientRect();
            const inset = origin.closest('header') ? 0 : box.querySelector('header')?.offsetHeight ?? 0;
            if (rect.top < inset || rect.bottom > box.clientHeight) origin.scrollIntoView?.({ block: 'center' });
          };
          focusOrigin();
          // Chromium 可能在 popstate 之后执行原生锚点滚动，撤销刚才的焦点。
          if (window.location.hash) requestAnimationFrame(() => {
            if (origin.isConnected && document.activeElement === document.body && window.history.state?.wwReturn === from) {
              box.scrollTop = from.top;
              focusOrigin();
            }
          });
        } else focusSection(main);
        return;
      }
      const target = document.getElementById(window.location.hash.slice(1));
      if (target && main.contains(target)) {
        focusSection(target);
        target.scrollIntoView?.({ block: 'start' });
      } else {
        box.scrollTop = 0;
        focusSection(main);
      }
    };
    // 从黄历介绍、选日或典籍返回时页面可能重建，也可能由 WebKit 从页面缓存恢复。
    const fromSource = () => {
      const state = window.history.state;
      if (!isAlmanacLink(state?.wwReturn?.href)) return;
      requestAnimationFrame(() => {
        if (box.isConnected && window.history.state?.wwReturn?.href === state.wwReturn.href) restore();
      });
    };
    if (previousPage.current !== page) restore();
    else fromSource();
    previousPage.current = page;
    const pop = () => {
      if (initialWelcome() === page) restore();
    };
    window.addEventListener('popstate', pop);
    window.addEventListener('pageshow', fromSource);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('pageshow', fromSource);
    };
  }, [page, onClose]);
  useEffect(() => {
    if (onClose) return;
    document.title = page === 'about' ? '关于我们 · Wengua Labs' : page === 'home' ? '问卦 · 黄历与梅花易数 | Wengua Labs' : '问卦•梅花易数';
  }, [page, onClose]);
  // 网页版：.ww 是盖在 body 上的固定层，body 自己的底色会在橡皮筋回弹和 Safari 底栏露出来——跟着日／夜换；
  // 状态栏色取顶栏（日夜都是深色 #1b221f）。离开时还原（index.html 与 App 共用，不改文件）。
  useEffect(() => {
    if (onClose) return;
    const html = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prev = [html.style.backgroundColor, document.body.style.backgroundColor, meta?.content ?? ''] as const;
    html.style.backgroundColor = document.body.style.backgroundColor = dark ? '#151b19' : '#f3eedf';
    if (meta) meta.content = '#1b221f';
    return () => {
      html.style.backgroundColor = prev[0];
      document.body.style.backgroundColor = prev[1];
      if (meta) meta.content = prev[2];
    };
  }, [dark, onClose]);
  // 网页版：段尾不剩一个字（Safari 没有可用的 pretty）。内容会后到（卦例等），有变动再补一次。App 内不动。
  useEffect(() => {
    const box = root.current;
    if (onClose || !box) return;
    keepTail(box);
    let raf = 0;
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => keepTail(box)); });
    mo.observe(box, { childList: true, subtree: true, characterData: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, [onClose]);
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

  // 仅应用内的介绍层拦截返回。官网若注册空回调，会不断补入空历史项，吞掉前进。
  useBackLayer(() => onClose?.(), 2, !!onClose);
  const go = (target: WelcomePage, anchor?: string) => (e: React.MouseEvent) => {
    if (!onClose && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
    e.preventDefault();
    const box = root.current;
    const same = target === page;
    const hash = anchor ? '#' + anchor : '';
    if (!onClose && box && (!same || window.location.hash !== hash)) {
      const wwReturn = returnPoint(box, e.currentTarget as HTMLAnchorElement);
      const state = window.history.state;
      window.history.replaceState({ ...state, wwReturn }, '');
      if (same) window.history.pushState({ ...state, wwReturn: undefined }, '', welcomePath(page) + hash);
    }
    if (same && (!onClose || anchor)) {
      const section = box?.querySelector<HTMLElement>(anchor ? '#' + anchor : 'main');
      if (section) {
        focusSection(section);
        if (anchor) section.scrollIntoView({ block: 'start' });
        else if (box) box.scrollTop = 0;
      }
      return;
    }
    onNavigate(target, anchor);
  };

  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(false);
    const outside = (e: Event) => {
      if (!menuButton.current?.closest('header')?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        menuButton.current?.focus();
      }
    };
    // 放大字体也会改变导航布局，观察菜单按钮本身。
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([entry]) => {
      if (!entry.contentRect.width) close();
    });
    if (menuButton.current) observer?.observe(menuButton.current);
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      observer?.disconnect();
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [menu]);
  // 公司主页与关于我们（2026-12-07 创始人）：右上角「黄历」「问卦」并列，各进各的网页版，不单放进梅花易数的「登录」。
  const companyPage = !onClose && page !== 'welcome';
  const goClose = (target: WelcomePage, anchor?: string) => (e: React.MouseEvent) => {
    setMenu(false);
    go(target, anchor)(e);
  };
  const start = () => {
    setMenu(false);
    onStart();
  };
  // 官网的栏目（2026-12-03 第二版）：电脑上一排，手机上收进右上角的菜单。
  const SECTIONS: [string, string][] = [['method', '我们的方法'], ['reading', '一次问卦'], ['why', '为什么选问卦'], ['proof', '公开对照'], ['price', '价格'], ['faq', '常见问题']];
  // 顶栏：在梅花易数页列它的栏目；在公司主页、关于我们列两款产品。App 里（onClose）不出现黄历。
  const navLinks = (arrow: boolean) => {
    const i = arrow ? <i aria-hidden="true">›</i> : null;
    const items = page === 'welcome'
      ? SECTIONS.map(([id, label]) => (
          <a key={id} href={`/meihua#${id}`} onClick={goClose('welcome', id)}>
            {label}
            {i}
          </a>
        ))
      : [
          <a key="meihua" href="/meihua" onClick={goClose('welcome')}>
            <span className="nw">问卦•梅花易数</span>
            {i}
          </a>,
        ];
    return onClose ? items : [<a key="huangli" href="/huangli">黄历介绍{i}</a>, ...items];
  };
  const themeBtn = (
    <button type="button" className="sn-icon" onClick={toggleTheme} aria-label={dark ? '切换到日间模式' : '切换到夜间模式'} title={dark ? '日间模式' : '夜间模式'}>
      {dark ? (
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
      )}
    </button>
  );
  const nav = (
    <header className={`sn${menu ? ' is-open' : ''}`}>
      <div className="sn-in">
        {onClose && (
          <button type="button" className="sn-icon sn-back" onClick={onClose} aria-label="返回">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        )}
        <a className="sn-brand" aria-label="问卦 Wengua Labs" href="/" onClick={goClose(onClose ? 'welcome' : 'home')}>
          <BrandMark />
          <span>
            <b>问卦</b>
            <small>WENGUA LABS</small>
          </span>
        </a>
        <nav className="sn-links" aria-label="网页导航">
          {navLinks(false)}
          <a href="/about" className={page === 'about' ? 'on' : ''} onClick={goClose('about')}>
            关于我们
          </a>
        </nav>
        <div className="sn-act">
          {themeBtn}
          {!onClose && !signedIn && !companyPage && (
            <button type="button" className="sn-login" aria-label="梅花登录" onClick={onLogin}>
              <span>梅花</span>登录
            </button>
          )}
          {companyPage ? (
            <>
              <a className="sn-go" href="/huangli/app/">打开黄历</a>
              {MEIHUA_OPEN && <button type="button" className="sn-go" onClick={start}>问卦</button>}
            </>
          ) : MEIHUA_OPEN || signedIn ? (
            // 未开放时，已登录的人从这里进 App 看问事录与账号（首页是「即将上线」，不能起卦）。
            <button type="button" className="sn-go" onClick={start}>
              {!MEIHUA_OPEN ? '问事录与账号' : signedIn ? '进入问卦' : '开始问卦'}
            </button>
          ) : null}
          <button type="button" ref={menuButton} aria-controls={menu ? 'site-menu' : undefined} className="sn-icon sn-menu" aria-expanded={menu} aria-label={menu ? '收起菜单' : '菜单'} onClick={() => setMenu((m) => !m)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </div>
      {menu && (
        <nav id="site-menu" className="sn-drop" aria-label="网页导航">
          {navLinks(true)}
          <a href="/about" onClick={goClose('about')}>
            关于我们
            <i aria-hidden="true">›</i>
          </a>
          {!onClose && <a href="/support">帮助<i aria-hidden="true">›</i></a>}
        </nav>
      )}
    </header>
  );

  const foot = (
    <footer className="sf">
      <div className="wrap sf-in">
        <div className="sf-co">
          <p className="sf-brand">
            <BrandMark />
            <b>Wengua Labs</b>
          </p>
          <p>做易学与术数的应用。</p>
          <p>
            <a href={MAIL}>support@wengualabs.com</a>
          </p>
        </div>
        <nav className="sf-links" aria-label="页脚">
          {!onClose && (
            <div>
              <b>问卦•黄历</b>
              <a href="/huangli">产品介绍</a>
              <a href="/huangli/app/">打开黄历</a>
            </div>
          )}
          <div>
            <b className="nw">问卦•梅花易数</b>
            <a href="/meihua#method" onClick={go('welcome', 'method')}>我们的方法</a>
            <a href="/meihua#reading" onClick={go('welcome', 'reading')}>一次问卦</a>
            <a href="/meihua#price" onClick={go('welcome', 'price')}>价格</a>
            <a href="/meihua#faq" onClick={go('welcome', 'faq')}>常见问题</a>
          </div>
          <div>
            <b>公司</b>
            <a href="/about" onClick={go('about')}>关于我们</a>
            <a href="/company">公司介绍</a>
            <a href="/privacy">隐私政策</a>
            <a href="/terms">使用条款</a>
            <a href="/support">帮助</a>
          </div>
        </nav>
      </div>
      <p className="wrap sf-legal">依传统易学所作的解读，供参考，不是对未来的保证。<span className="nw">© 2026 Wengua Labs LLC</span></p>
    </footer>
  );

  // 2026-12-07（创始人：「关于我们是介绍我们的」）：原「关于」页里讲梅花易数的各节，网页上搬到 /meihua；
  // App 里（onClose）的「关于」照旧显示它们。网页 /about 改为公司介绍（CompanyAbout）。
  const aboutHero = (
    <>
          <section className="about-hero">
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
                <p>做易学与术数的应用。</p>
                <p><a href={COMPANY}>公司介绍<span className="k-en" lang="en">About Wengua Labs</span> ›</a></p>
                <p><a href={MAIL}>support@wengualabs.com</a></p>
              </div>
            </div>
            <div className="strip">
              <div><b>6</b><span>大领域，三十类具体的事</span></div>
              <div><b>4,608</b><span>种卦象情形，每一问都逐一写到</span></div>
              <div><b>20+</b><span>部易学古籍，人工校勘</span></div>
              <div><b>14</b><span>件事的黄历择日，依《玉匣记》原文</span></div>
            </div>
          </section>
    </>
  );
  const methodSecs = (
    <>
          <section className="model-sec" id="model">
            <div className="wrap">
              <p className="kicker">易学模型</p>
              <h2 className="sec">自研易学大模型</h2>
              <div className="model">
                <p className="model-lead">问卦的断语由我们自己训练的易学模型撰写。训练数据来自二十余部易学古籍，由我们逐部人工校理而成；模型在开源大模型的基础上训练、微调，专用于梅花易数的体用断法。每篇断语先经 AI 校验，再经人工逐篇审定，方才收录。上线之后，我们仍在网上和身边持续收集真实卦例，追踪准确率，并用新卦例继续训练模型。</p>
                <div className="model-points">
                  <div><b>二十余部</b><span>易学古籍，人工校理为训练数据</span></div>
                  <div><b>自研</b><span>专为易学训练、微调的模型</span></div>
                  <div><b>两道审定</b><span>AI 校验，人工逐篇审读</span></div>
                  <div><b>持续训练</b><span>新收的真实卦例回到训练数据</span></div>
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
    </>
  );
  const almanacAbout = (
    <>
          <section className="ww-band hl-about" id="almanac">
            <div className="wrap">
              <TodayAlmanac about onStart={onStart} />
            </div>
          </section>
    </>
  );
  const caseSecs = (
    <>
          <section className="ledger" id="ledger">
            <div className="wrap">
              <p className="kicker">古籍对照全表</p>
              <h2 className="sec">四个书里的真实卦例</h2>
              <p className="sec-lead">原断和结果照录《梅花易数》；「本馆推演」是按体用之法排出的结论。最后一例单看体用推不出。</p>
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
              <div className="ltable-wrap" role="region" aria-label="古籍卦例对照表" tabIndex={0}>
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
              <div className="rules">书里自己说：这一卦用克体，本该没有饮食，结果却有人相请，因为占的人当时身边有应，卦名「升」又有升阶入席之义。</div>
            </div>
          </section>
          <section className="modern" id="online">
            <div className="wrap">
              <p className="kicker">网上卦例对照</p>
              <h2 className="sec">同一盘：别人怎么断，本馆怎么断，后来怎样</h2>
              <p className="sec-lead">每一例都有起卦时间和求测者自述的结果；本馆一栏取最新断语的结论和开头一段。</p>
              <OnlineCases />
              <div className="rules"><b>怎么算对错：</b>结果是原帖作者或求测者自述，常常只说了一半，所以我们看大方向：本馆断成、结果也成，断不成、结果也没成，或者结果只应验了一部分，都算断对；方向相反的算断错。每一例我们都读过本馆断语全文再定对错；断错的每一例都写了原因：是本馆断错，还是所问的事、原帖结果和本馆这一问对不上，或是结果由盘外的事决定。这些反馈我们没法逐一核实，样本也偏小，不是准确率。网上原断只摘一句，全文请点出处。有的例子问的是录取、找工作，本馆没有一模一样的问项，就按最接近的一问取断语，卡片上会注明。</div>
            </div>
          </section>
    </>
  );
  const honestSec = (
    <>
          <section className="honest">
            <div className="wrap cols">
              <div><p className="kicker">分寸</p><h2 className="sec">卦理可以推得严谨，世事仍有变数</h2></div>
              <div>
                <p>涉及健康、法律、钱财的事，请以实际情况和专业意见为准；遇到紧急情况，请拨打 911。</p>
                <p className="gap">如有疑问，或愿意告诉我们事后的结果，请来信 <a href={MAIL}>support@wengualabs.com</a>。</p>
                {MEIHUA_OPEN && <div className="ctas"><button type="button" className="btn gold" onClick={onStart}>开始问卦 →</button></div>}
              </div>
            </div>
          </section>
    </>
  );

  const content = page === 'home' ? (
    <CompanyHome onBooks={go('home', 'books')} onStart={onStart} onMeihua={go('welcome')} onAbout={go('about')} />
  ) : page === 'welcome' ? (
        <>
          {/* 首屏（2026-12-03 用户：官网首页就是介绍我们公司，点「开始问卦」再去起卦）。 */}
          <section className="sh-hero">
            <GoldDust />
            <InkHills />
            <div className="wrap sh-hero-in">
              <div className="sh-hero-copy">
                <p className="sh-eyebrow">问卦•梅花易数{!MEIHUA_OPEN && <span className="is-soon"> · 起卦即将上线</span>}</p>
                <h1>
                  <span>一件事，一卦，</span>
                  <br />
                  <span>读懂断语的来由。</span>
                </h1>
                <p className="sh-lead">你问一件事，读到的是按卦、按月令写定的断语：有出处，有应期，对错公开。</p>
                <div className="sh-ctas">
                  {MEIHUA_OPEN ? (
                    <button type="button" className="btn gold" onClick={onStart}>
                      {signedIn ? '进入问卦 →' : '开始问卦 →'}
                    </button>
                  ) : (
                    <a className="btn gold" href="/meihua#reading" onClick={go('welcome', 'reading')}>读一篇完整断语</a>
                  )}
                  <a className="btn line" href="/meihua#online" onClick={go('welcome', 'online')}>
                    看公开对照
                  </a>
                </div>
                <p className="sh-free">{MEIHUA_OPEN ? '每天一卦免费；可用 Apple、Google 或邮箱登录。' : signedIn ? '现在可看示例和以前的问事录。' : '示例可直接读，登录可查以前的问事录。'}</p>
              </div>
              <div className="sh-hero-shot">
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
                      {sample.timing.map((t) => (
                        <div key={t.event}><b>应期</b><span>{t.dates}前后，<span className="timing-event">{t.event}　<span className={`tag ${t.valence === '吉' ? 'ji' : 'xiong'}`}>{t.valence}</span></span></span></div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="wrap">
              <div className="sh-stats">
                <div><b>20+</b><span>部易学古籍，人工校理</span></div>
                <div><b>4,608</b><span>篇断语，每一问逐情形写定</span></div>
                <div><b><TallyText count /></b><span>例公开复盘，含部分应验和错例</span></div>
                <div><b>到日</b><span>应期换算成具体日子</span></div>
              </div>
            </div>
          </section>

          <section className="sh-sec" id="method">
            <div className="wrap">
              <p className="kicker">我们的方法</p>
              <h2 className="sec">把古籍断法，做到每一种情形</h2>
              <div className="sh-pillars">
                <article><small>01</small><h3>校理古籍</h3><p>二十余部易学典籍逐部人工校对，原文不改，订正注明出处，整理成训练数据。</p></article>
                <article><small>02</small><h3>自研易学模型</h3><p>在开源大模型上专门训练、微调，只做梅花易数的体用断法，不是通用聊天 AI。</p></article>
                <article><small>03</small><h3>逐情形写定</h3><p>每一问按六十四卦、六爻、十二月令分成 4,608 种情形，一篇一篇写好，起卦时不临场生成。</p></article>
                <article><small>04</small><h3>两道审定</h3><p>AI 逐项校验取象、体用、旺衰、应期与引文；再由人工逐篇审读，有一处不合即退回重写。</p></article>
              </div>
              <div className="sh-loop">
                <p className="sh-loop-head"><b>越断越准</b></p>
                <ol>
                  <li><b>收集卦例</b><span>论坛、博客与身边的求测者，起卦时间与后来的结果都要齐全</span></li>
                  <li><b>对照追踪</b><span>每一例与本馆断语逐一对照，对错与原因定期公开</span></li>
                  <li><b>继续训练</b><span>新卦例回到训练数据，断错的地方逐条修正</span></li>
                </ol>
              </div>
              <a className="text-link" href={onClose ? '/meihua#model' : '/meihua#ledger'} onClick={go('welcome', onClose ? 'model' : 'ledger')}>{onClose ? '成稿过程与古籍卦例回测' : '邵康节古例回测'} ›</a>
            </div>
          </section>

          <section className="sh-sec alt" id="reading">
            <div className="wrap">
              <p className="kicker">你会读到什么</p>
              <h2 className="sec">问卦示例</h2>
              <p className="sec-lead">假设你 {sample.castingLabel} 下午刚面完一家公司，在等通知。在问卦里选「这次面试能通过吗？」，按起卦时刻得 {sample.names[0]}，九五动，当时是{sample.monthBranch}月。</p>
              <div className="sh-demo">
                <article className="sh-read">
                  <p className="sh-label">简断（一句话结论）</p>
                  <p className="sh-short">{sample.brief}</p>
                  <p className="sh-label">详断（全文）</p>
                  <ReadingParts paragraphs={sample.paragraphs} />
                </article>
                <aside className="sh-side">
                  <div className="sh-box">
                    <p className="sh-label">应期（哪天有消息）</p>
                    {sample.timing.map((t) => (
                      <div key={t.event} className="sh-date">
                        <b>{t.dates}前后</b>
                        <span>{t.event}</span>
                        <span className={`tag ${t.valence === '吉' ? 'ji' : 'xiong'}`}>{t.valence}</span>
                      </div>
                    ))}
                    <p className="sh-note">从起卦那天往后推算。日期跟着起卦日走，日后翻看不会变。</p>
                  </div>
                  <div className="sh-box">
                    <p className="sh-label">判断依据（可以逐条核对）</p>
                    <p className="sh-basis">{sample.judgment}</p>
                  </div>
                </aside>
              </div>
            </div>
          </section>

          <section className="sh-sec" id="why">
            <div className="wrap">
              <p className="kicker">为什么选问卦</p>
              <h2 className="sec">同样起一卦，差在哪里</h2>
              <Compare web={!onClose} />
            </div>
          </section>

          <section className="sh-sec alt" id="proof">
            <div className="wrap">
              <p className="kicker">公开对照</p>
              <h2 className="sec">网上公开卦例，逐一对照</h2>
              <p className="sec-lead">每一例都能验算出本卦、动爻与月令，也都有当事人自述的结果。把同一盘交给本馆断语，对与错一并公开。</p>
              <ProofCases onMore={go('welcome', 'online')} />
            </div>
          </section>

          {onClose && methodSecs}
          {caseSecs}

          <section className="sh-sec" id="today">
            <div className="wrap">
              <TodayAlmanac web={!onClose} onStart={onStart} />
            </div>
          </section>

          <section className="sh-sec alt sh-price" id="price">
            <div className="wrap">
              <p className="kicker">价格</p>
              <h2 className="sec">{MEIHUA_OPEN ? '免费起卦，按需解锁' : '梅花易数上线后的方案'}</h2>
              {!MEIHUA_OPEN && <p className="sec-lead">目前不能起新卦。已有账号的用户仍可登录查看问事录和管理会员。</p>}
              <div className="ww-plans">
                <div className="ww-plan"><h3>免费</h3><p className="p">$0</p><ul><li>每天一卦，看简断</li><li>每天的黄历宜忌</li><li>某一卦想看全文，可单买</li><li>问事录、卦册、藏经阁</li></ul></div>
                <div className="ww-plan"><h3>月度会员</h3><p className="p">$14.99<small> / 月</small></p><ul><li>每天三卦，断语全文与应期</li><li>黄历择日，依据原文全看</li><li>按月自动续费，可随时取消</li></ul></div>
                <div className="ww-plan hl"><h3>年度会员</h3><p className="p">$69.99<small> / 年</small></p><ul><li>每天五卦，断语全文与应期</li><li>黄历择日，依据原文全看</li><li>折合每月 $5.83，省六成</li><li>按年自动续费，可随时取消</li></ul></div>
                <div className="ww-plan"><h3>单次</h3><p className="p">$1.99<small> / 篇</small></p><ul><li>解锁一篇断语全文</li><li>5 次香火包 $7.99</li><li>折合每次约 $1.60，不过期</li><li>不用订阅</li></ul></div>
              </div>
              <p className="price-note">{TRIAL_NOTE}</p>
              {onClose ? <p className="price-note">在「我的 · 会员」里开通或购买；同一账号登录网页，也能读全文。</p> : <p className="price-note">同一账号的会员权益在网页和问卦 App 通用。</p>}
            </div>
          </section>

          <section className="sh-sec faq-band" id="faq">
            <div className="wrap">
              <p className="kicker">常见问题</p>
              <h2 className="sec">问之前，你可能想知道</h2>
              <Faq web={!onClose} />
            </div>
          </section>

          {honestSec}

          <section className="sh-end">
            <div className="wrap">
              <BrandMark />
              {MEIHUA_OPEN ? (
                <>
                  <h2>心有所问，就问一卦。</h2>
                  <p>每天一卦免费。</p>
                  <button type="button" className="btn gold" onClick={onStart}>
                    {signedIn ? '进入问卦 →' : '开始问卦 →'}
                  </button>
                </>
              ) : (
                <>
                  <h2>梅花易数即将上线。</h2>
                  <p>择日可以先用问卦•黄历。</p>
                  {!onClose && <a className="btn gold" href="/huangli/app/">打开黄历</a>}
                </>
              )}
            </div>
          </section>
        </>
  ) : onClose ? (
    <>
      {aboutHero}
      {methodSecs}
      {almanacAbout}
      {caseSecs}
      {honestSec}
    </>
  ) : (
    <CompanyAbout onStart={onStart} onMeihua={go('welcome')} />
  );

  return (
    <div className={`ww ${dark ? 'dark' : ''} ${onClose ? 'is-app' : ''}`} ref={root} onClick={onClose ? undefined : rememberSource}>
      {!onClose && <a className="sn-skip" href="#site-content" onClick={go(page, 'site-content')}>跳到主要内容</a>}
      {!onClose && <AppBar />}
      {nav}
      {onClose ? content : <main id="site-content" tabIndex={-1}>{content}</main>}
      {foot}
    </div>
  );
}
