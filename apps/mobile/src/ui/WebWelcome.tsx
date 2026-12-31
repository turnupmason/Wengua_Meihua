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
import { flushSync } from 'react-dom';
import { keepTail } from '../keepTail';
import { Capacitor } from '@capacitor/core';
import { CLOUD, native } from '../services/cloud';
import { BrandMark, HuangliMark, MeihuaMark } from './BrandMark';
import { useBackLayer } from './edgeSwipe';
import { useWebTheme } from './webTheme';
import { SITE_META } from '../site/meta';
import '../web-welcome.css';
import '../site.css';
import '../meihua.css';
import '../site-shell.css';
import { AlmanacLeaf, AlmanacSheet } from './AlmanacSheet';
import { ymd } from '../domain/almanacShared';
import sample from '../data/webSample.json';
import caseTop from '../data/webCasesTop.json';
import { MEIHUA_OPEN } from '../domain/launch';

const TRIAL_NOTE = '没试用过的账号可先免费试用 7 天，每个账号限一次。要先填付款方式，第 8 天起扣款，之后自动续费，直到你取消；第 8 天前取消不收钱（在 iPhone App 里开通的，请在试用结束前至少 24 小时取消）。试用资格与首次扣款日以付款确认页为准。';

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
/** 梅花易数上线时想收到消息的：写好标题的一封信，不用建名单。 */
const TELL = `${MAIL}?subject=${encodeURIComponent('梅花易数上线时，请告诉我')}`;
const COMPANY = 'https://wengualabs.com/about';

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
  id: string; domain: string; question: string; chart: string; line: string; month: string;
  source: string; author: string; theirs: string; outcome: string; outcomeType: string;
  ourQuestion: string; ourVerdict: string; ourTitle: string; ourShort: string;
  match: string; exactQuestion: boolean;
  /** 起卦日（公历）；原帖只有发帖日的写 posted。 */
  cast?: string; posted?: string;
  /** 先前断错的那一版；why 是对错的说明；draft：断语还没定稿的问项。 */
  rewrittenFrom?: string; first?: string; why?: string; draft?: boolean;
}
const OUTCOME: Record<string, string> = { positive: '如愿', partial: '部分如愿', negative: '没如愿' };
const badgeOf = (c: WebCase) => (c.match === 'same' ? '断对了' : c.match === 'partial' ? (c.outcomeType === 'partial' ? '应验一部分' : '没说死') : c.rewrittenFrom ? '断错了，后来重写' : '断错了');

/** 首批开放的十问（与 domain/live.ts 一致）。 */
const FIRST_TEN: [string, string[]][] = [
  ['事业工作', ['面试能否通过', '跳槽还是留下', '能否晋升', '职场稳不稳']],
  ['感情姻缘', ['新桃花', '表白', '能否确定关系', '复合', '婚后生活']],
  ['寻找宠物', ['走失的宠物']],
];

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

const CALENDAR_CHECK = '1901 至 2099 年的农历和节气按香港天文台《公历与农历对照表》逐日核对，日干支另用儒略日算法核对';

/** 首页与关于页的「黄历择日」：左边说清楚做什么，右边是今天这一页黄历。 */
function TodayAlmanac({ about = false, web = false, dark = false, onStart }: { about?: boolean; web?: boolean; dark?: boolean; onStart: () => void }) {
  const [open, setOpen] = useState(false);
  const date = ymd(new Date());
  // 网页 /meihua：想挑日子的人直接去问卦•黄历；App 里仍是自带的黄历。
  if (web) return (
    <div className="hl-promo is-web">
      <div className="hl-copy">
        <p className="kicker">现在就能用</p>
        <h2 className="sec"><span className="nw">想挑日子，</span><span className="nw">用问卦•黄历</span></h2>
        <p className="sec-lead">搬家、领证、开业……选一件要办的事，点哪天都看得到行不行；每月最好的一天写明为什么好、出自哪部古书。</p>
      </div>
      <div className="hl-more">
        <div className="hl-cta">
          <a className="btn ink" href="/huangli/">去看问卦•黄历</a>
          <span><span className="nw">每日宜忌、每月最好的一天，</span><span className="nw">免费看，</span><span className="nw">不用登录。</span><span className="nw">想问一件事的，</span><a className="nw" href="/huangli/app/#/tuisuan/xiaoliuren">用小六壬</a>，<span className="nw">每天免费算 1 次。</span></span>
        </div>
      </div>
      <a className="hl-leaf hl-shot" href="/huangli/" tabIndex={-1} aria-hidden="true">
        {/* 与公司首页同一张图；它还没更新时退回早就在线上的那张 */}
        <img src={dark ? '/huangli/img/hero-dark.webp' : '/huangli/img/hero.webp'} width={390} height={800} alt="" loading="lazy" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/huangli/img/today.webp'; }} />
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
  ['断语从哪里来', '一卦一段固定解释', '你问时临场生成', '测算师凭经验口断', '自己训练的易学模型按古籍断法写定，再逐篇人工审定'],
  ['同一卦，不同的事', '大多同一段话', '看提问怎么写', '看测算师', '按所问之事分开写，面试、复合、寻宠各不相同'],
  ['月份不同', '多不区分', '多不区分', '因人而异', '十二月令旺衰分开写，轻重、结论随之不同'],
  ['同一盘问两次', '同一段通用话', '答案可能前后不一', '因人而异', '谁来问都是同一篇，结论一致'],
  ['什么时候应验', '很少给', '常常含糊', '有的给，少写依据', '换算成具体日期，写明何事、吉凶；准不准还没对照过'],
  ['引文可不可靠', '不一定注出处', '可能编造出处', '多凭口授', '卦辞、爻辞、古注逐字对照原典，附出处'],
  ['能不能自己核对', '难以核对', '难以核对', '难以核对', '详断列出体用、旺衰与条文出处，可逐条核对'],
  ['准不准，敢不敢公开', '少见公开', '少见公开', '多只展示好评', '网上公开卦例逐一对照，断错的也列出来'],
  ['断错了怎么办', '少见说明', '少见说明', '少见说明', '照样列出；改过的，不因此算断对'],
  ['黄历择日', '一串宜忌词，少有出处', '常凭印象作答', '多另行收费', '依《玉匣记》原文，十四件事整月标出吉日'],
  ['价格', '免费或低价', '通用服务订阅', '按次收费，价格不一', '梅花易数上线后每天一卦免费，会员年付折合每月约 $5.83'],
];

/** 网页上只比六项：黄历是另一款产品，起卦还没开始卖，其余与本页别处重复。 */
const WEB_ROWS = ['断语从哪里来', '同一卦，不同的事', '月份不同', '什么时候应验', '引文可不可靠', '断错了怎么办'];
/** 这几个词、价钱和「1 月 23 日」不拆在两行。 */
const UNBROKEN = /(「[^」]{1,9}」|问卦•黄历|断错|断对|断语|卦例|月令|应期|说明|没有|自己|面试|结果|结论|通过|楼主|反馈|复合|对照|起卦|中间|有条件|\d+\u00a0月\u00a0\d+\u00a0日|\d[\d.]* 美元)/;
/** 「日」后接汉字不空、数字和「分」空开：原帖写法不一，页面上统一。 */
const tidy = (t: string) => t.replace(/日 (?=[\u4e00-\u9fff「])/g, '日').replace(/(\d)分(?!之)/g, '$1\u00a0分');
const Whole = ({ t }: { t: string }) => <>{tidy(t).split(UNBROKEN).map((x, i) => (i % 2 ? <span key={i} className="nw">{x}</span> : x))}</>;

/** 示例那一篇的白话，首屏和「问卦示例」同一句；换示例要一起改。 */
/** 「卦理」那段的白话：没碰过易经的人也看得懂（第二十八轮盲审 j13）。五行生克照断语原文，换示例要一起改。 */
const PLAIN_LI = '说白了：巽是你，属木；坎是这次面试，属水。水生木，又正逢水最旺的月份，所以这件事在帮你。中间的兑属金，金克木，是一点阻碍，可这个月金没力气；最后的坤属土，木克土，你管得住。';
const PLAIN = '说白了：这轮能过。开头很顺，中间有点小阻碍，后面稳得住。';

const vsRows = (web: boolean) => (web ? VS_ROWS.filter((r) => WEB_ROWS.includes(r[0])) : VS_ROWS);

/** 网页上的「黄历」问答：讲问卦•黄历（与 /huangli 页、使用条款一致）。 */
const FAQ_HL_WEB: (typeof FAQ_ALL)[number] = {
  group: '黄历',
  items: [
    { q: '问卦•黄历是什么？', a: <>Wengua Labs 的另一款产品：按要办的事选日子。选一件事（结婚、搬家、开业等 117 件），日历上标出好日子，写明为什么好、要留意什么、出自哪部古书；点哪天都能看等级，每月最好的一天连理由免费看，别的日子的理由开通会员看。网页版手机、电脑都能用，详见 <a href="/huangli/">问卦•黄历介绍</a>。</> },
    { q: '黄历的宜忌依据什么？', a: `八部择日书逐日合看，分上吉、次吉、平、凶、大凶五等，点开可看各书怎么说。${CALENDAR_CHECK}。` },
    { q: '黄历要付费吗？', a: <>每天的宜忌、冲煞、吉时免费。每件事每个月最好的那天，几点能用、每部书怎么说都免费看（考试、面试先问你能不能自己挑日子）；另给最近的一个周末好日子，写明是哪天、什么等级；只有「平」时，列出可以考虑的日子。日子已经定了的，点那天也给一个合用的钟点。其余日子为什么这样评、十二个时辰逐个看、按你家细算，要会员。日课单可以先填资料，定好稿的能免费打印；挑日子、比较和定稿要会员。<a href="/huangli/#price">黄历会员</a>月付 5.99 美元，年付 29.99 美元。{TRIAL_NOTE}</> },
    { q: '梅花易数会员能用黄历吗？', a: <>能。黄历与<span className="nw">问卦•梅花易数</span>用同一个问卦账号；梅花易数的会员可直接使用黄历会员功能。黄历会员只含黄历，不含梅花易数的断语。</> },
  ],
};

/** 常见问题，分五组。每一条都与 App、隐私政策和价格一致。 */
const FAQ_ALL: { group: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    group: '断语',
    items: [
      { q: '梅花易数是什么？', a: '拿数字起卦的占法：把起卦那一刻的年、月、日、时换成数，数换成卦，再看卦答一件事。相传为北宋邵雍（康节）所传的占法，收在《梅花易数》一书中。以数起卦，看本卦、互卦、变卦，以动爻分体用，凭五行生克与月令旺衰断吉凶。' },
      { q: '断语是起卦时由 AI 临时生成的吗？', a: '不是。断语由我们自己的模型按古籍断法事先写好，经 AI 校验、人工逐篇审读，上线前就定稿。你起卦时，读到的是为这一盘写好的那一篇。' },
      { q: '准不准？', a: <TallyText /> },
      { q: '断语专业吗？', a: '每一问都按六十四卦、六爻、十二月令分为 4,608 种情形，各写一篇，同一卦在不同月份轻重各别。断语的依据与引文出处都列在详断里。' },
      { q: '同一卦，为什么不同月份断语不一样？', a: '梅花易数既看体用生克，也看月令旺衰。同一个体卦，当令时有力，休囚时无力，受生受克的轻重就不同，结论也可能不同。所以每一问都按十二个月令分写，起卦时按当时所在的节气月，取对应的那一篇。' },
      { q: '断语说「不成」，就没希望了吗？', a: '断语会把这一卦的来龙去脉讲清楚，并说明该怎么做；有条件的盘会写明在什么条件下能转好、什么情况下会落空。卦理是一种参考，不是定数，请结合实际情况判断。' },
      { q: '应期是什么？', a: '卦中所示事情应验的时间。断语依卦理推出应期，从起卦那天往后换算成具体日期，并写明那天应的是什么事、是吉是凶；过程中的波折与最终结果分开写。以后打开旧卦，日期仍按当初起卦的日子算，不随查看日期改变。应期准不准，还没有对照过：公开对照只比成不成。' },
      { q: '健康、法律、钱财的大事能只看卦吗？', a: '不能。请以实际情况和专业意见为准；遇到紧急情况，请拨打当地急救电话（美国是 911）。' },
    ],
  },
  {
    group: '起卦',
    items: [
      { q: '怎么起卦？', a: '默认用「年月日时」：按你点下起卦那一刻的年、月、日、时辰起卦，什么都不用填。年月日时默认照你所在地的钟表算，不换成北京时间；夜里 23 点起算第二天，闰月按本月的数算（闰四月也取四）。也可以点「更多起卦方式」，按报数、字数、声音、物象方位、尺寸起卦。比如心里先冒出一个数，就用报数。' },
      { q: MEIHUA_OPEN ? '现在可以问哪些事？' : '上线后先能问哪些事？', a: (MEIHUA_OPEN ? '目前开放十问：' : '起卦即将上线，先开放十问：') + FIRST_TEN.map(([k, v]) => `${k}（${v.join('、')}）`).join('；') + (MEIHUA_OPEN ? '。其余问项标着「即将上线」，写好一项开放一项。' : '。以前问过的卦，登录后在问事录里照常可看。') },
      { q: '同一件事能反复问吗？', a: '《梅花易数》讲「不动不占，不因事不占」：为一件具体的事、心有所动时起一卦，第一卦为准；对结果不满意再起，卦就不足为凭了。想再看，可以在问事录里打开原来那一卦，复盘不计次数。事情有了新的变化，可以另起一卦。' },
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
      { q: '免费能用什么？', a: (MEIHUA_OPEN ? '' : '梅花易数尚未开放起卦。上线后，') + '每天起一卦，看简断；每天的黄历宜忌、问事录（以前起过的卦）、藏经阁（六十四卦和《梅花易数》原文）都免费。想看某一卦的全文与应期，可以单买一篇，1.99 美元一篇。起过的卦随时打开再看，不计次数。' },
      { q: '会员怎么收费？', a: '月度会员 14.99 美元 / 月，每天三卦；年度会员 69.99 美元 / 年，每天五卦，折合每月约 5.83 美元。' + TRIAL_NOTE + '会员看断语全文与应期，黄历择日与依据也一直可用。不想订阅，可以单买一篇 1.99 美元，或一次买 5 篇 7.99 美元，不过期。' },
      { q: '怎么取消订阅？', a: '在 iPhone 上买的：在 iPhone 的「设置」里点你的名字，进「订阅」，选问卦•梅花易数取消，至少要在本期结束前 24 小时。在网页上买的（银行卡、Apple Pay、Google Pay）：在梅花易数网页版打开「会员」，点「管理订阅」取消，或用付款后收到的邮件里的链接；试用期里不一定有这封邮件，请用「管理订阅」。取消后本期结束前仍可使用。' },
      { q: '网页上能付款吗？', a: (MEIHUA_OPEN ? '能。' : '起卦还没上线，现在不用付款。上线后，') + '网页上可用银行卡、Apple Pay 或 Google Pay 付款（由 Stripe 处理），iPhone 上在问卦•梅花易数 App 里购买' + (MEIHUA_OPEN ? '' : '（App 还没上架）') + '。会员和单买的篇数跟着账号走，用同一账号登录，两边都能用。' },
    ],
  },
  {
    group: '账号与隐私',
    items: [
      { q: '要注册吗？', a: '需要登录才能起卦，用 Apple、Google 或邮箱验证码都可以，不用另设密码。网页和 App 用同一个账号，起过的卦随账号保存，换手机或换到网页登录，问事录会自动取回。' },
      { q: '我问的事别人看得到吗？', a: <>别的用户看不到，服务器上的起卦记录只有你本人的账号能打开。我们的服务器为取断语、算次数和同步会读取，除此以外不查看、不作他用，法律要求的除外。登录后，问题框里的文字、笔记、收藏和应期回访答复先保存在本机，联网后随账号同步。离线或同步失败时，新改动可能只在本机。我们不投放广告，不追踪你在别处的行为，也不出售任何个人信息。详见<a href="/privacy">隐私政策</a>。</> },
      { q: '怎么删除账号？', a: <>在「我的」›「设置」的「账号与安全」一组点「删除账号」，账号以及服务器上的起卦、购买与解锁记录（连同没用完的单买次数）会一并删除，无法恢复。黄历用的是同一个账号，「存到账号」的黄历资料也会删。支付服务商（Apple、Stripe、RevenueCat）自己保留的付款记录不在其内，见<a href="/privacy#delete">隐私政策第五条</a>。删除账号前，请先在购买渠道取消订阅。</> },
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

/** 常见问题。App 里一次只展开一条（2026-12-03 用户要求）；网页上各开各的：收起上一条会把刚点的题目顶到顶栏后面（2026-12-30 盲审）。 */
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
          <button key={g.group} type="button" role="tab" id={`${panel}-${i}`} aria-controls={`${panel}-p${i}`}
            tabIndex={g === current ? 0 : -1} aria-selected={g.group === current.group} className={g.group === current.group ? 'on' : ''} onClick={() => {
              setGroup(g.group);
              setOpen(g.items[0]?.q ?? null);
            }}>
            {g.group}
            <small>{g.items.length}</small>
          </button>
        ))}
      </div>
      {FAQ.map((g, i) => (
      <div key={g.group} className="faq" role="tabpanel" id={`${panel}-p${i}`} aria-labelledby={`${panel}-${i}`} hidden={g !== current}>
        {g.items.map((it, n) => (
          <details key={it.q} open={web ? n === 0 : open === it.q}>
            <summary
              onClick={web ? undefined : (e) => {
                e.preventDefault();
                setOpen((o) => (o === it.q ? null : it.q));
              }}
            >
              {it.q}
            </summary>
            <p>{typeof it.a === 'string' ? <Whole t={it.a} /> : it.a}</p>
          </details>
        ))}
      </div>
      ))}
    </div>
  );
}

/** What each paragraph of the sample 详断 does (the monthly readings keep this order). */
const READING_PARTS = ['结论与走向', '卦理：月令与体用', '爻辞怎么说', '该怎么做', '收束'];

/** 详断全文，每段上面一个小标签；先显示两段，点「展开全文」看其余（手机上不必滑过一整屏）。 */
function ReadingParts({ paragraphs, after }: { paragraphs: readonly string[]; /** 接在「卦理」那段下面的白话和词解 */ after?: React.ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {paragraphs.map((x, i) => (
        <div key={i} className="sh-part" hidden={!all && i > 1}>
          <span>{READING_PARTS[i] ?? '收束'}</span>
          <p>{x}</p>
          {i === 1 && after}
        </div>
      ))}
      {paragraphs.length > 2 && (
        <button type="button" className="sh-more" onClick={(e) => {
          const button = e.currentTarget;
          setAll(!all);
          if (all) requestAnimationFrame(() => button.scrollIntoView({ block: 'center' })); // Safari 收起后停在原处，人会落到下面两节
        }} aria-expanded={all}>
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
  const [all, setAll] = useState(!web); // 网页的手机版先列三项，页面太长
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
            {vsRows(web).map(([k, ...v], i) => (
              <li key={k} hidden={!all && i > 2} tabIndex={i === 3 ? -1 : undefined}>
                <h3>{k}</h3>
                <p className="them"><small>{RIVALS[rival]}</small>{v[rival]}</p>
                <p className="us"><small>问卦</small>{v[3]}</p>
              </li>
            ))}
          </ul>
          <button type="button" className="sh-more" aria-expanded={all} onClick={(e) => { const btn = e.currentTarget, list = btn.previousElementSibling; flushSync(() => setAll(!all)); if (all) btn.scrollIntoView({ block: 'nearest' }); else (list?.children[3] as HTMLElement | undefined)?.focus({ preventScroll: true }); /* 展开：焦点接到新出来的头一条；收起：停在按钮上 */ }}>{all ? '收起' : `再看 ${vsRows(web).length - 3} 项`}</button>
        </div>
      </div>
      <p className="sh-cmp-note">「常见起卦 App」「通用 AI 聊天」「网上真人测算」指的是这几类产品的常见做法，不针对某一家。</p>
    </div>
  );
}

/** 公开对照的总数，从数据现算（webCasesTop.json）。 */
function TallyText() {
  return (
    <>
      <Whole t={`网上公开、有结果的 ${caseTop.total} 例梅花易数卦例，和我们的断语逐一对照：断对 ${caseTop.same} 例，断错 ${caseTop.opposite} 例，另有 ${caseTop.partial} 例对错难分（只应验一部分，或断语没有说死）。`} />
      <Whole t={`结果是发帖人自己说的，样本小，不是准确率：一律猜「不成」能中 ${caseTop.unmet} 例，比断对的还多。每一例都列在本页「公开对照」。`} />
    </>
  );
}
/** 断语里只写篇名的，说明是《梅花易数》哪一卷（第二十七轮盲审 i12）。 */
const PIAN: [string, string][] = [['占卦诀', '三'], ['体用互变之诀', '三'], ['求谋占', '二'], ['谒见占', '二']];
const pianOf = (t: string) => PIAN.filter(([p]) => t.includes(`《${p}》`)).map(([p, j]) => `《${p}》是《梅花易数》卷${j}里的一篇。`).join('');

/** 断语照录不改；写错的字另起一行更正。 */
const FIX: Record<string, string> = { EJ07: '「寅土」应作「坤土」。寅属木，寅月里是坤土受克，没有力气。' };

function CaseCard({ c }: { c: WebCase }) {
  return (
    <article className={`pcase ${c.match}`}>
      <header>
        <span className="dom">{c.domain}</span>
        <span className={`badge ${c.match}`}>{badgeOf(c)}</span>
      </header>
      <h3><Whole t={c.question} /></h3>
      <p className="chart">{c.chart}</p>
      <p className="chart when"><span className="nw">{c.line}动 · {c.month}月</span>{(c.cast ?? c.posted) && <span className="nw">（{c.cast ? `${c.cast}起卦` : `${c.posted}发帖`}）</span>}</p>
      <dl>
        <div><dt>我们断</dt><dd>{c.rewrittenFrom ? <><s>{c.rewrittenFrom}</s>　重写后：{c.ourVerdict}</> : c.first /* 知道结果后改过的：先写初版的话 */ ? <><b>{c.first}</b>　知道结果后改为：{c.ourVerdict}</> : <b>{c.ourVerdict}</b>}</dd></div>
        <div><dt>后来</dt><dd><b>{OUTCOME[c.outcomeType]}</b>　<Whole t={c.outcome} /></dd></div>
      </dl>
      {c.why && <p className={`why ${c.match}`}><Whole t={c.why} /></p>}
      <details>
        <summary aria-label={`断语开头与出处：${c.question}`}>断语开头与出处</summary>
        <p className="ttl">{c.ourTitle}</p>
        <p><Whole t={c.ourShort} /></p>
        {pianOf(c.ourShort + c.ourTitle) && <p className="note">{pianOf(c.ourShort + c.ourTitle)}</p>}
        {FIX[c.id] && <p>更正：<Whole t={FIX[c.id]} /></p>}
        {!c.exactQuestion && <p className="note">我们没有一模一样的问项，按最接近的「{c.ourQuestion}」来断。</p>}
        {c.draft && <p className="note">这一盘的断语<span className="nw">还没定稿，</span>这里用的是初稿。</p>}
        <p className="note">网上原断：<Whole t={c.theirs || '没有写'} /></p>
        <a className="src" href={c.source} target="_blank" rel="noopener noreferrer"><Whole t={c.author || '出处'} /> ↗</a>
      </details>
    </article>
  );
}

/** 网上卦例对照（scripts/marketing/build-web-cases.mjs）：默认三例随页面带来，点「看全部」才取其余。 */
function OnlineCases() {
  const [data, setData] = useState<WebCase[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [domain, setDomain] = useState('全部');
  const [wrongOnly, setWrongOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  /** 展开后回到筛选条、收起后回到「看全部」：Chrome 会跟着下方内容滚走，焦点也会丢（2026-12-30）。 */
  useEffect(() => {
    const to = data ? top.current : back.current ? more.current : null;
    if (!to) return;
    to.focus({ preventScroll: true });
    to.scrollIntoView({ block: data ? 'start' : 'center' });
    back.current = !!data;
  }, [data]);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const load = () => {
    setFailed(false);
    setBusy(true);
    void import('../data/webCases.json').then((m) => live.current && setData(m.default.cases as WebCase[]), () => live.current && setFailed(true)).finally(() => live.current && setBusy(false));
  };
  const fold = () => { setData(null); setDomain('全部'); setWrongOnly(false); };
  const list = data ? data.filter((c) => (domain === '全部' || c.domain === domain) && (!wrongOnly || c.match === 'opposite')) : (caseTop.cases as WebCase[]);
  return (
    <>
      <div className="tally">
        <div className="same"><b>{caseTop.same}</b><span>例断对</span></div>
        <div className="part"><b>{caseTop.partial}</b><span>例对错难分</span></div>
        <div className="opp"><b>{caseTop.opposite}</b><span>例断错</span></div>
      </div>
      <p className="proof-how"><b>怎么算：</b><Whole t="断语和结果同向才算断对，相反就算断错；只应验了一部分，或断语只说「有条件」的，算对错难分。" /></p>
      <p className="proof-how"><Whole t="这些卦例连同结果是 2026 年 11 月收来的，断语在那以后又改过，所以" /><b>每一版都算数</b><Whole t={`：断错以后重写过的（${caseTop.rewritten} 例），仍算断错；原先没说死、知道结果后改过的（${caseTop.vague} 例），仍算对错难分；只应验了一部分的，也有 ${caseTop.redone} 例后来改过，一样算对错难分。改过的，卡片上先写初版。`} /></p>
      <p className="proof-how"><Whole t={`断「成」的，对 ${caseTop.same - caseTop.sameNo} 例，错 ${caseTop.wrongYes} 例；断「不成」的，对 ${caseTop.sameNo} 例，错 ${caseTop.opposite - caseTop.wrongYes} 例。`} /><b>这批卦例本来就多半没成</b><Whole t={`（${caseTop.total} 例里 ${caseTop.unmet} 例没如愿），一律猜「不成」能中 ${caseTop.unmet} 例，比我们断对的还多，所以这张表是给你看错在哪里，不是比准头。`} /></p>
      <p className="proof-how"><Whole t="这里只比成不成，应期的日子没有对照。" />结果是发帖人自己说的，有几卦还是同一个人反复问同一件事；样本小，不是准确率。<Whole t={`考试、转正两类不在首批十问里，表里有 ${caseTop.drafts} 例用的是初稿；寻宠没有收到能对照的公开卦例。`} /></p>
      <p className="proof-how">卦例取自公开网页，附原帖链接。帖主想撤下，来信即删：<a href={MAIL}>support@wengualabs.com</a></p>
      {data && (
        <>
          <div className="filters" role="group" aria-label="按领域筛选" id="cases-filter" ref={top} tabIndex={-1}>
            {['全部', ...new Set(data.map((c) => c.domain))].map((d) => (
              <button key={d} type="button" aria-pressed={d === domain} className={d === domain ? 'on' : ''} onClick={() => setDomain(d)}>
                {d === '全部' ? '各类' : d}
              </button>
            ))}
            <button type="button" aria-pressed={wrongOnly} className={wrongOnly ? 'on' : ''} onClick={() => setWrongOnly(!wrongOnly)}>只看断错的</button>
            <button type="button" className="fold-all" onClick={fold}>收起</button>
          </div>
          <p role="status">{domain === '全部' ? '各类' : domain}{wrongOnly ? ' · 只看断错的' : ''}，共 {list.length} 例{list.length === 0 ? '。' : ''}{list.length === 0 && wrongOnly && <> <button type="button" className="btn line-dark" onClick={() => setWrongOnly(false)}>看{domain}的全部</button></>}</p>
        </>
      )}
      <div className="pcases">{list.map((c) => <CaseCard key={c.id} c={c} />)}</div>
      {data
        ? <button type="button" className="btn line-dark more-cases" onClick={fold}>收起，只看三例</button>
        : <button type="button" className="btn ink more-cases" ref={more} disabled={busy} onClick={load}>{busy ? '正在取…' : `看全部 ${caseTop.total} 例`}</button>}
      {failed && <p role="alert">没有取到，请检查网络后再点一次。</p>}
    </>
  );
}

/** 书里另外三例（第一例观梅占在上面细讲）。 */
const LEDGER: { name: string; chart: string; theirs: string; ours: string; after: string; ok: string; note?: string }[] = [
  { name: '牡丹占', chart: '天风姤 · 五爻动', theirs: '此花明日午时，当为马所践毁。', ours: '体巽木（辰月 · 囚）受乾金克，互又重乾，变离火泄体，全无生意。凶。', after: '次日午时，果有贵官观牡丹，二马相啮，群至花间驰骤，花尽为之践毁。', ok: '一致' },
  { name: '少年有喜色占', chart: '山火贲 · 五爻动', theirs: '子于十七日内必有聘币之喜。', ours: '体离火生用艮土，本卦泄体；互见震、坎，坎水虽克离，敌不过互震、变巽两木相生，转吉。动爻贲六五「束帛戋戋」，正合聘礼。', after: '至期，果然定亲。', ok: '一致' },
  { name: '今日动静如何', chart: '地风升 · 初爻动', theirs: '今日有人相请，客不多，酒不醉，味至黍鸡而已。', ours: '体坤土受巽木克，互震又克、互兑泄体，变乾金再泄。单看体用，没有饮食之兆。', after: '至晚果然。', ok: '体用推不出', note: '书里另有解释。卷一断的是卦象：升有升阶之义，互震、兑分东西席，兑为口、坤为腹，是口腹之事，所以有人相请。卷二又说，占的人当时另有应，问话里「如何」二字带口，是重兑之义。' },
];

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

/** 两款产品并排（2026-12-16 创始人：首页是公司首页，两款产品并列）：首页与关于我们共用。各用自己的标志，名字写全。 */
function Products({ onStart, onMeihua }: { onStart: () => void; onMeihua: (e: React.MouseEvent) => void }) {
  return (
    <div className="co-prods">
      <article className="co-card is-live" aria-labelledby="co-hl">
        <div className="co-card-head">
          <HuangliMark className="co-pmark" />
          <div>
            <h2 id="co-hl" aria-level={3}>问卦•黄历</h2>
            <p className="co-state">已上线</p>
          </div>
        </div>
        <p className="co-what">按要办的事挑日子。八部择日书合看，定出上吉到大凶五等，每个结论写明出自哪部书。另有<a className="co-more-link" href="/huangli/app/#/tuisuan/qiming">起名</a>、合婚、解梦、看方位等 <span className="nw">21 项推算。</span></p>
        <ul className="co-facts">
          <li><b>117</b>件事可挑日子</li>
          <li><b>8</b>部择日书合看</li>
          <li><b>免费</b><span>每日宜忌、点哪天都能看等级，每月最好的一天连理由一起看；解梦<span className="nw">每天 3 个，</span>六项推算天天能用。<span className="nw">不用登录</span></span></li>
          <li><b>会员</b><span>同一天，换个当家人，等级会变：按你家细算，看其余日子的理由、十二个时辰和日课单。<span style={{ display: 'block' }}><span className="nw">每月 5.99 美元，</span>或每年 <span className="nw">29.99 美元。</span></span>先免费试 7 天：要先填付款方式，第 8 天起扣款，之后自动续费；第 8 天前取消不收钱。<a className="co-more-link" href="/huangli/#price">会员价格 ›</a></span></li>
        </ul>
        <div className="co-ctas">
          <a className="btn gold" href="/huangli/app/">看今天宜忌</a>
          <a className="btn line" href="/huangli/">了解黄历</a>
        </div>
      </article>
      <article className="co-card" aria-labelledby="co-mh">
        <div className="co-card-head">
          <MeihuaMark className="co-pmark" />
          <div>
            <h2 id="co-mh" aria-level={3}>问卦•梅花易数</h2>
            <p className={`co-state${MEIHUA_OPEN ? '' : ' is-soon'}`}>{MEIHUA_OPEN ? '已开放' : '即将上线'}</p>
          </div>
        </div>
        <p className="co-what">问一件具体的事，按《梅花易数》古法起卦。你读到的，是专为这一盘写好的断语：自己训练的模型撰写，人工逐篇审读，引文有出处。</p>
        <ul className="co-facts">
          <li><b>4,608</b>种情形，每一问都分开写</li>
          <li><b>10 问</b><span>{MEIHUA_OPEN ? '现已开放' : '上线先开'}：{FIRST_TEN.map(([k], i) => <span key={k} className="nw">{k}{i < FIRST_TEN.length - 1 ? '、' : ''}</span>)}</span></li>
          <li><b>公开</b>网上卦例逐一对照，断错的也列出</li>
        </ul>
        <div className="co-ctas">
          {MEIHUA_OPEN && <button type="button" className="btn gold" onClick={onStart}>开始问卦</button>}
          <a className="btn line" href="/meihua" onClick={onMeihua}>了解梅花易数</a>
        </div>
      </article>
    </div>
  );
}

/** 关于我们（2026-12-07，创始人：「关于我们是介绍我们的」）：介绍 Wengua Labs 本身。第十轮 p34-4 起原来的静态页 /company 并进来，旧地址由 site/worker.js 跳到这里。 */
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
            <p className="lead">Wengua Labs 做易学与术数的应用：<span className="nw">一部一部</span>整理古籍，做成普通人用得上的工具，每个结论都写明出处。</p>
            <figure className="co-sign">
              <BrandMark className="co-mark" />
              <figcaption>我们的标志：门里一个兑卦。《说卦》说「兑为口」，门中有口，就是「问」。</figcaption>
            </figure>
          </div>
          <dl className="co-info">
            <div><dt>公司</dt><dd>Wengua Labs LLC</dd></div>
            <div><dt>注册地</dt><dd>美国弗吉尼亚州</dd></div>
            <div><dt>产品</dt><dd>问卦•黄历（已上线）<br /><span className="nw">问卦•梅花易数</span>（{MEIHUA_OPEN ? '已开放' : '即将上线'}）</dd></div>
            <div><dt>收入</dt><dd>会员订阅，梅花易数上线后<span className="nw">还有单篇购买；</span><span className="nw">不接广告，</span><span className="nw">不卖数据</span></dd></div>
            <div><dt>联系</dt><dd><a href={MAIL}>support@wengualabs.com</a><br />两个工作日内回复</dd></div>
          </dl>
        </div>
        <div className="strip">
          {/* 117 件事、八部书写在下面的产品卡里，这里不重复 */}
          <div><b>58</b><span><span className="nw">部典籍，其中古籍 48 部，</span><span className="nw">收在问卦•黄历里</span></span></div>
          <div><b>2</b><span>款产品，一个问卦账号通用</span></div>
          <div><b>20+</b><span>部易学古籍，逐部校理，<span className="nw">梅花易数的断语</span>以它们为据</span></div>
          <div><b>0</b><span>广告；不跨站追踪，也不出售任何数据</span></div>
        </div>
      </section>

      <section className="sh-sec" id="how">
        <div className="wrap">
          <h2 className="sec">古籍为本，有据可查</h2>
          <p className="sec-lead">比如搬家，古书叫「移徙」。<a href="/huangli/#example"><span className="nw">看一例搬家择日</span></a>，对照八部书的说法和当天的提醒。</p>
          <div className="sh-pillars">
            <article><h3>引文照录</h3><p>原文怎么写就怎么引；个别订正的字，都注明原作什么、为什么改。</p></article>
            <article><h3>依古法推算</h3><p>梅花易数按体用生克、月令旺衰下断；择日合看八部书；填了出生年、房子朝向的，再按你家的情况细算。</p></article>
            <article><h3>上线前审定</h3><p>梅花易数的断语，由我们在开源大模型上训练的易学模型按古籍断法写成，经 AI 校验、人工逐篇审读才上线；择日规则每一条都写明依据。</p></article>
            <article><h3>对错公开</h3><p>卦例对照连断错的也一并列出；古书说法不同的，各书怎么说，都列得出来。</p></article>
          </div>
        </div>
      </section>

      <section className="sh-hero co-band" id="products">
        <div className="wrap">
          <h2 className="co-band-h">我们的产品</h2>
          <Products onStart={onStart} onMeihua={onMeihua} />
          <p className="co-later">以后还会陆续推出<span className="nw">大六壬、奇门、紫微</span>等门类。</p>
        </div>
      </section>

      <section className="sh-sec" id="contact">
        <div className="wrap">
          <h2 className="sec"><span className="nw">有问题、有建议，</span><span className="nw">欢迎来信</span></h2>
          <p className="sec-lead">来信请寄 <a href={MAIL}>support@wengualabs.com</a>。用着哪里不顺、哪里写得不对，都可以说。</p>
        </div>
      </section>

      <section className="sh-sec alt co-en" id="en" lang="en">
        <div className="wrap">
          <h2 className="sec">In English</h2>
          <p className="sec-lead">Wengua Labs LLC, registered in Virginia, USA, builds apps for traditional Chinese date selection and the <i>I Ching</i>. Wengua (<span lang="zh-Hans">问卦</span>) means “to consult the hexagrams”. Every date result names the books it draws on. One Wengua account works in both apps.</p>
          <div className="co-en-cols">
            <div>
              <h3>Wengua Almanac <span className="nw">(<span lang="zh-Hans">问卦•黄历</span>)</span></h3>
              <p>Pick a good day for a move, a wedding, a shop opening, an interview or a haircut. Eight date-selection books are compared day by day, and the reasons for each day are written in plain Chinese with their sources. The app is in Chinese, Simplified or Traditional. </p>
              <p><b>Free.</b> Every day’s dos and don’ts; tap any day to see how it rates for your occasion, on five levels from <span lang="zh-Hans">上吉</span> (best) to <span lang="zh-Hans">大凶</span> (strongly avoid); for the best day of each month you also get what every book says and which hours work. No ads, no sign-in.</p>
              <p>There are also 21 other tools, from dream meanings to baby names, and a library of 58 books (48 classics and 10 modern works). Of the 21 tools, 6 are always free; you also get 3 dream lookups and 1 Xiao Liu Ren (<span lang="zh-Hans">小六壬</span>) reading a day, and one free try of each of the other 13. You only need to sign in to buy membership on the web or to save your records to an account.</p>
              <p><b>Membership</b> adds what every book says and all twelve two-hour periods for all the other days, checks based on your family’s birth years and your home’s facing direction, unlimited use of the other tools, the rest of the library, and date reports: a one-page sheet you can print for a wedding, a move or a funeral (filling it in is free; choosing its dates and finalizing it need membership).</p>
              <p><b>Price.</b> US$5.99 a month or US$29.99 a year (<a href="/huangli/#price">see it in your currency, page in Chinese ›</a>). One free 7-day trial per account: a payment method is needed first, and unless you cancel you are charged on day 8 and it renews automatically. <a href="/support#en-cancel">How to cancel ›</a></p>
              <p>Available now on the web, for phone and computer. The iPhone app will launch in the US first.</p>
              <p><a className="co-more-link" href="/huangli/app/">Open the almanac (in Chinese) ›</a></p>
            </div>
            <div>
              <h3 id="en-mh">Wengua · Plum Blossom I Ching <span className="nw">(<span lang="zh-Hans">问卦•梅花易数</span>)</span></h3>
              <p>Coming soon on iPhone and the web. Choose your question from the app’s list (ten to start with), cast the hexagram by the Plum Blossom method, and get a reading, in Chinese, written for exactly that chart. Each question has a reading for every hexagram, moving line and month — 4,608 charts. The readings are written from classical rules by a model we trained on top of an open-source one, checked by AI, then read and approved one by one by a person before release. We also checked it against {caseTop.total} charts found online: {caseTop.same} right, {caseTop.total - caseTop.same - caseTop.opposite} unclear, {caseTop.opposite} wrong. The outcomes are what the posters reported; it is a small sample, not an accuracy rate: always guessing “no” would score {caseTop.unmet}. <a href="/meihua#proof">See every one (in Chinese) ›</a></p>
              <p><b>Price.</b> Not on sale yet. At launch: one cast a day free; membership US$14.99 a month (three casts a day) or US$69.99 a year (five a day), with the Almanac’s member features included. Both renew automatically until you cancel; a single reading can also be unlocked on its own. The full terms will be shown before you pay.</p>
            </div>
          </div>
          <p>Contact: <a href={MAIL}>support@wengualabs.com</a>. We reply within two business days. Both apps are traditional folk culture, for reference only.</p>
          <p className="co-en-links">In English: <a href="/support#english">Help</a><a href="/terms#english">Terms of Use</a><a href="/privacy#english">Privacy Policy</a></p>
        </div>
      </section>
    </>
  );
}

/** 网页上整页滚动（空格、PageDown、End 才管用，手机地址栏才收得起来）；App 里的介绍层照旧在自己的框里滚。 */
const scrollerOf = (box: HTMLElement) => (box.classList.contains('is-app') ? box : document.documentElement);

function returnPoint(box: HTMLElement, link: HTMLAnchorElement) {
  return { top: scrollerOf(box).scrollTop, index: [...box.querySelectorAll('a')].indexOf(link), href: link.getAttribute('href') };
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

/** 首页的八部书：2027-04-17 搬家，和 /huangli/ 第三步同一天、同一组章（那边由黄历仓库 tests/round40-7.test.ts 逐格核）。 */
const TOMES: [string, string, 'yi' | 'mu'][] = [['玉匣记', '宜', 'yi'], ['协纪辨方书', '宜', 'yi'], ['诹吉便览', '同协纪', 'mu'], ['鳌头通书', '没提', 'mu'], ['臞仙肘后神枢', '中吉', 'mu'], ['董公选择日要览', '次吉', 'mu'], ['历学会通', '宜', 'yi'], ['剋择讲义', '有小忌', 'mu']];
function Tomes() {
  return (
    <section className="sh-sec alt hm-books" id="tomes">
      <div className="wrap">
        <h2 className="sec"><span className="nw">同一天，</span><span className="nw">八部书各怎么说</span></h2>
        <p className="hm-books-lead">拿 2027 年 4 月 17 日搬家做例子：<span className="nw">三票说宜，</span><span className="nw">没有一票说忌，</span><span className="nw">定为<b className="hm-tier">上吉</b>。</span><span className="nw">《剋择讲义》</span><span className="nw">只查忌日，不算票。</span></p>
        <ol className="tomes" aria-label="八部择日书，这一天怎么说搬家">
          {TOMES.map(([name, say, k]) => <li key={name}><b>{name}</b><i className={k}>{say}{/^[中次]吉$/.test(say) && <span className="vh">，总评，不算票</span>}</i></li>)}
        </ol>
        <p className="hm-books-note">没点名搬家的也照实写，不算票。换成你要办的事也这样列：点哪天都能看等级；每部书怎么说，每月最好的一天免费看，其余日子要会员。</p>
        <a className="hm-more" href="/huangli/#why">看一步步怎么推的，也看说法不一的例子 ›</a>
      </div>
    </section>
  );
}

function CompanyHome({ onStart, onMeihua }: { onStart: () => void; onMeihua: (e: React.MouseEvent) => void }) {
  return (
    <>
      <section className="sh-hero co-hero">
        <div className="wrap hm-in">
          <div>
            <p className="en-in" lang="en"><a href="/about#en">In English ›</a></p>
            <h1><span className="nw">挑个好日子，</span><br /><span className="nw">也告诉你为什么好。</span></h1>
            <p className="co-lead">结婚、搬家、开业、面试……选一件事，<span className="nw">八部择日书</span><span className="nw">一起看，</span><span className="nw">说法不一</span>也照实写。</p>
            <div className="hm-ctas">
              <a className="btn gold" href="/huangli/app/#/pick">选个日子</a>
              <a className="btn line" href="/huangli/app/">看今天宜忌</a>
            </div>
            <ul className="hm-oath">
              <li>不用登录，没有广告</li>
              <li><a href="/huangli/zeri/">117 件事，哪天好 ›</a></li>
              <li><a href="/huangli/app/#/pick">日子定了，查那天 ›</a></li>
              <li>人在海外，按当地钟点</li>
            </ul>
          </div>
          <a className="hm-phone" href="/huangli/app/" tabIndex={-1} aria-hidden="true">
            {/* 深浅各一张，CSS 只显示一张，藏着的那张不会下载（lazy） */}
            <img className="is-day" src="/huangli/img/app-month.webp" width={390} height={800} alt="" loading="lazy" />
            <img className="is-night" src="/huangli/img/app-month-dark.webp" width={390} height={800} alt="" loading="lazy" />
          </a>
        </div>
      </section>
      <Tomes />
      <section className="sh-hero co-band" id="products">
        <div className="wrap">
          <h2 className="co-band-h">两款产品，都从古籍来</h2>
          <Products onStart={onStart} onMeihua={onMeihua} />
          <p className="co-later">Wengua Labs 一部一部整理择日与易学古籍，以后还会陆续推出<span className="nw">大六壬、奇门、紫微</span>等门类。</p>
          <a className="hm-more" href="/huangli/app/gengxin">更新记录与上架消息 ›</a>
        </div>
      </section>
      <section className="sh-sec hm-uses" id="uses">
        <div className="wrap">
          <h2 className="sec"><span className="nw">不只挑日子，</span><span className="nw">还能帮你做这些</span></h2>
          <div className="hm-three">
            <article>
              <h3>定了日子，替你记着</h3>
              <p>还有几天、几点办、冲到家里谁，都写好，也能加到日历。家里人的农历生日、忌日记一次，每年换成公历。都免费，不用登录。</p>
              <a className="hm-more" href="/huangli/#keep">看怎么记 ›</a>
            </article>
            <article>
              <h3>58 部典籍，自己也能翻</h3>
              <p>有明成化八年（1472）刻的《臞仙肘后神枢》要点，也有明崇祯九年（1636）刻的<span className="nw">《梦林玄解》，</span>整理稿一共六百多万字：9 部能读原书字句，其余是要点和白话讲解。每部书的介绍和第一篇免费看，其余篇目要会员。</p>
              <a className="hm-more" href="/huangli/#shumu">看有哪些书 ›</a>
            </article>
            <article>
              <h3>昨晚做的梦，查一查</h3>
              <p>写下梦见什么，看老辈人的《周公解梦》说是好是坏，再看现代解梦书怎么解读。每天免费查 3 个，不用登录。</p>
              <a className="hm-more" href="/huangli/app/#/tuisuan/jiemeng">去解梦 ›</a>
            </article>
            <article>
              <h3>装修到入住，一次排好</h3>
              <p>开工、安门、安灶、入宅、安床，五件事排成一张日课单，能打印，能存图；开店的签约、装修、开张也能这样排；择日师也能替客户出单。填资料免费，挑日子、比较、定稿要会员。</p>
              <a className="hm-more" href="/huangli/#pro">看日课单 ›</a>
            </article>
          </div>
          <p className="hm-help">家里办白事，选日子、挑时辰、做七怎么算，<a href="/huangli/#baishi">看白事怎么办 ›</a></p>
          <p className="hm-help" id="account">一个问卦账号，两款产品通用。<span className="nw">登录、会员、退款怎么办，</span><a href="/support">看帮助 ›</a></p>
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
  // 打印照浅色：深色只管屏幕，印完换回来
  useEffect(() => {
    if (!dark) return;
    const flip = (e: Event) => root.current?.classList.toggle('dark', e.type === 'afterprint');
    window.addEventListener('beforeprint', flip); window.addEventListener('afterprint', flip);
    return () => { window.removeEventListener('beforeprint', flip); window.removeEventListener('afterprint', flip); };
  }, [dark]);
  // 离开官网（进 App）时把整页滚动关掉，App 的各页在自己的框里滚。
  useLayoutEffect(() => {
    if (onClose) return;
    document.documentElement.classList.add('is-site');
    return () => document.documentElement.classList.remove('is-site');
  }, [onClose]);
  useLayoutEffect(() => {
    if (onClose) return;
    const box = root.current;
    if (!box) return;
    // 浏览器会自己还原滚动，但那时 React 还没换上新的正文；跨页要等提交之后再放一次。
    const view = document.documentElement;
    const restore = () => {
      const main = box.querySelector('main');
      if (!main) return;
      const from = window.history.state?.wwReturn;
      if (from) {
        const link = box.querySelectorAll('a')[from.index];
        const origin = link?.getAttribute('href') === from.href && link.getClientRects().length
          ? link : box.querySelector<HTMLButtonElement>('.sn-menu');
        view.scrollTop = from.top;
        if (origin && origin.getClientRects().length) {
          const focusOrigin = () => {
            origin.focus({ preventScroll: true });
            const rect = origin.getBoundingClientRect();
            const inset = origin.closest('header') ? 0 : box.querySelector('header')?.offsetHeight ?? 0;
            if (rect.top < inset || rect.bottom > view.clientHeight) origin.scrollIntoView?.({ block: 'center' });
          };
          focusOrigin();
          // Chromium 可能在 popstate 之后执行原生锚点滚动，撤销刚才的焦点。
          if (window.location.hash) requestAnimationFrame(() => {
            if (origin.isConnected && document.activeElement === document.body && window.history.state?.wwReturn === from) {
              view.scrollTop = from.top;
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
        view.scrollTop = 0;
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
    document.title = SITE_META[page].title;
  }, [page, onClose]);
  // 网页版：整页滚动（site-shell.css 的 html.is-site）；body 自己的底色会在橡皮筋回弹和 Safari 底栏露出来——跟着日／夜换；
  // 状态栏色取顶栏（日夜都是墨绿 #1d2c28）。离开时还原（index.html 与 App 共用，不改文件）。
  useEffect(() => {
    if (onClose) return;
    const html = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prev = [html.style.backgroundColor, document.body.style.backgroundColor, meta?.content ?? ''] as const;
    html.style.colorScheme = dark ? 'dark' : 'light';
    html.style.backgroundColor = document.body.style.backgroundColor = dark ? '#171f1d' : '#f8f5ec';
    if (meta) meta.content = '#1d2c28';
    return () => {
      html.style.colorScheme = '';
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
    // 不折行用的 U+2060 不带进剪贴板
    const copy = (e: ClipboardEvent) => {
      const s = String(getSelection());
      if (!s.includes('\u2060')) return;
      e.clipboardData?.setData('text/plain', s.replace(/\u2060/g, ''));
      e.preventDefault();
    };
    document.addEventListener('copy', copy);
    const tap = () => {}; // iOS：有这一句，按下时 :active 才生效
    document.addEventListener('touchstart', tap, { passive: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); document.removeEventListener('copy', copy); document.removeEventListener('touchstart', tap); };
  }, [onClose]);
  // App 内的介绍层：滚到才浮现。网页不做：正文先由 HTML 给出，脚本到了再藏起来会闪一下。
  useEffect(() => {
    const box = root.current;
    if (!onClose || !box || typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const sel = '.ww-band .kicker, .ww-band h2.sec, .ww-band .sec-lead, .pcase, .rd-main, .rd-box, .origin > div, .ww-plan, .faq, .model, .pipe > div, .cmp, .tally > div, .strip > div';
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
  }, [page, onClose]);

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
        else if (box) scrollerOf(box).scrollTop = 0;
      }
      return;
    }
    onNavigate(target, anchor);
  };

  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  // 脚本到之前访客已点开菜单的，接手后照旧开着
  useLayoutEffect(() => {
    if (menuButton.current?.getAttribute('aria-expanded') === 'true') setMenu(true);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(false);
    const outside = (e: Event) => {
      if (!menuButton.current?.closest('header')?.contains(e.target as Node)) close();
    };
    // 点菜单外面，第一下只关菜单，不点到底下的链接
    const press = (e: Event) => {
      if (menuButton.current?.closest('header')?.contains(e.target as Node)) return;
      close();
      const eat = (x: Event) => { x.preventDefault(); x.stopPropagation(); };
      document.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', eat, true), 400);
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
    document.addEventListener('pointerdown', press);
    document.addEventListener('focusin', outside);
    return () => {
      observer?.disconnect();
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', press);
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
  const SECTIONS: [string, string][] = [['method', '我们的方法'], ['reading', onClose ? '一次问卦' : '问卦示例'], ['why', '为什么选问卦'], ['proof', '公开对照'], ['price', '价格'], ['faq', '常见问题']];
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
    return onClose ? items : [<a key="huangli" href="/huangli/"><span className="nw">问卦•黄历</span>{i}</a>, ...(companyPage ? [<a key="zeri" href="/huangli/zeri/">按事看吉日{i}</a>, ...(arrow ? [<a key="price" href="/huangli/#price">黄历价格{i}</a>] : [])] : []), ...items];
  };
  const themeBtn = (
    <button type="button" className="sn-icon" onClick={toggleTheme} aria-label={dark ? '换成浅色' : '换成深色'} title={dark ? '换成浅色' : '换成深色'}>
      {dark ? (
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
      )}
    </button>
  );
  const menuBtn = (
    <button type="button" ref={menuButton} aria-controls={menu || !onClose ? 'site-menu' : undefined} className="sn-icon sn-menu" aria-expanded={menu} aria-label={menu ? '收起菜单' : '菜单'} onClick={() => setMenu((m) => !m)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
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
        {/* 2026-12-16 创始人：梅花易数页用梅花易数自己的标志和全名；首页、关于我们用公司标志 */}
        {page === 'welcome' ? (
          <a className="sn-brand is-product" aria-label={onClose ? '问卦•梅花易数' : '问卦•梅花易数，返回 Wengua Labs 首页'} href={onClose ? '/meihua' : '/'} onClick={goClose(onClose ? 'welcome' : 'home')}>
            <MeihuaMark />
            <span>
              <b>问卦•梅花易数</b>
              <small>WENGUA LABS</small>
            </span>
          </a>
        ) : (
          <a className="sn-brand" aria-label="问卦 Wengua Labs" href="/" onClick={goClose(onClose ? 'welcome' : 'home')}>
            <BrandMark />
            <span>
              <b>问卦</b>
              <small>WENGUA LABS</small>
            </span>
          </a>
        )}
        <nav className="sn-links" aria-label="网页导航">
          {navLinks(false)}
          <a href="/about" className={page === 'about' ? 'on' : ''} onClick={goClose('about')}>
            关于我们
          </a>
          {companyPage && <a href="/support">帮助</a>}
          {!onClose && <a href="/about#en" lang="en" onClick={goClose('about', 'en')}>English</a>}
        </nav>
        <div className="sn-act">
          {themeBtn}
          {!onClose && !signedIn && !companyPage && (
            <a className="sn-login" aria-label="梅花登录" href="/app" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); onLogin(); }}>
              <span>梅花</span>登录
            </a>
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
          {menuBtn}
        </div>
      </div>
      {/* 官网先写进 HTML：脚本没到也打得开（prerender-site.mjs 的 early） */}
      {(menu || !onClose) && (
        <nav id="site-menu" className="sn-drop" aria-label="网页导航" hidden={!menu}>
          {navLinks(true)}
          <a href="/about" onClick={goClose('about')}>
            关于我们
            <i aria-hidden="true">›</i>
          </a>
          {!onClose && <a href="/support">帮助<i aria-hidden="true">›</i></a>}
          {!onClose && <a href="/huangli/?lang=zh-Hant" lang="zh-Hant">黃曆繁體版<i aria-hidden="true">›</i></a>}
          {!onClose && page === 'welcome' && <a href="/" onClick={goClose('home')}>Wengua Labs 首页<i aria-hidden="true">›</i></a>}
          {!onClose && <a href="/about#en" lang="en" onClick={goClose('about', 'en')}>English<i aria-hidden="true">›</i></a>}
          {!onClose && !signedIn && !companyPage && <a className="sn-in-menu" href="/app">梅花登录<i aria-hidden="true">›</i></a>}
          {!onClose && <button type="button" className="sn-tone" suppressHydrationWarning onClick={toggleTheme}>{dark ? '换成浅色' : '换成深色'}</button>}
        </nav>
      )}
    </header>
  );

  // 与 site/public 四张静态页、/huangli/ 同一套页脚。App 里（onClose）不出现黄历。
  const foot = (
    <footer className="sf">
      <div className="wrap sf-in">
        <div className="sf-co">
          <p className="sf-brand">
            <BrandMark />
            <span><b>问卦</b><small>WENGUA LABS</small></span>
          </p>
          <p>做有出处的黄历与易学应用。</p>
          <p><a href={MAIL}>support@wengualabs.com</a></p>
        </div>
        <nav className="sf-links" aria-label="页脚">
          <div>
            <b>产品</b>
            {!onClose && <a href="/huangli/">问卦•黄历</a>}
            {!onClose && <a href="/huangli/zeri/">按事看吉日</a>}
            <a href="/meihua" onClick={go('welcome')}>问卦•梅花易数</a>
          </div>
          <div>
            <b>支持</b>
            <a href="/support">帮助</a>
            {onClose ? <a href="/meihua#faq" onClick={go('welcome', 'faq')}>常见问题</a> : <a href="/huangli/#faq">常见问题</a>}
            {onClose ? <a href={MAIL}>联系我们</a> : <a href="/huangli/app/gengxin">更新记录</a>}
          </div>
          <div>
            <b>公司</b>
            <a href="/about" onClick={go('about')}>关于我们</a>
            <a href="/terms">使用条款</a>
            <a href="/privacy">隐私政策</a>{!onClose && <a href="/about#en" lang="en" onClick={goClose('about', 'en')}>English</a>}
          </div>
        </nav>
      </div>
      <div className="wrap"><p className="sf-legal"><span>传统民俗文化，仅供参考。</span><span>© 2026 Wengua Labs LLC</span></p></div>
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
                <p><a href={COMPANY}>关于我们 ›</a></p>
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
                <p className="model-lead">问卦的断语由我们自己训练的易学模型撰写。训练数据来自二十余部易学古籍，由我们逐部人工校理而成；模型在开源大模型的基础上训练、微调，专用于梅花易数的体用断法。每篇断语先经 AI 校验，再经人工逐篇审定，方才收录。上线之后，我们仍会收集真实卦例逐一对照，断错的照样列出，回头改。</p>
                <div className="model-points">
                  <div><b>二十余部</b><span>易学古籍，人工校理为训练数据</span></div>
                  <div><b>自研</b><span>专为易学训练、微调的模型</span></div>
                  <div><b>两道审定</b><span>AI 校验，人工逐篇审读</span></div>
                  <div><b>公开对照</b><span>断错的照样列出，回头改</span></div>
                </div>
              </div>
            </div>
          </section>
          <section className="pipe-sec">
            <div className="wrap">
              <p className="kicker">断语从哪里来</p>
              <h2 className="sec">一篇断语的成稿过程</h2>
              <div className="pipe">
                <div><small>一</small><h3>校理古籍</h3><p>二十余部易学典籍逐部人工校对、整理，制成训练数据。原文照录，个别订正的字都注明。断语里常引的有<span className="nw">《周易》</span><span className="nw">《梅花易数》</span><span className="nw">《周易正义》</span><span className="nw">《周易本义》</span><span className="nw">《伊川易传》。</span></p></div>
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
              <p className="kicker">古籍卦例</p>
              <h2 className="sec"><span className="nw">书里记的</span><span className="nw">四个卦例</span></h2>
              <p className="sec-lead">《梅花易数》旧题宋邵雍（康节）撰。原断和结果照录原文；「我们推演」是按体用之法排出的结论。四例都出自卷一（据维基文库本）；最后一例单看体用推不出，书里另有解释。</p>
              <div className="cmp">
                <div className="cmp-head">
                  <div className="figs">
                    <div><Gua l="101110" mv={1} />泽火革<small>本卦 · 初爻动</small></div>
                    <div><Gua l="011111" />天风姤<small>互卦</small></div>
                    <div><Gua l="001110" />泽山咸<small>变卦</small></div>
                  </div>
                  <div>
                    <p className="kicker">观梅占 · 辰年十二月十七日申时</p>
                    <h3>二雀争枝，坠地</h3>
                    <p>书里说，邵康节在园中看梅，见两只麻雀争枝，掉到地上。不动不占，这一动反常，于是起卦。</p>
                  </div>
                </div>
                <div className="cmp-cols">
                  <div><h4><i />书中原断</h4><p className="quote">明晚当有女子折花，园丁不知而逐之，女子失惊坠地，遂伤其股。……幸变为艮土，兑金得生，知女子但被伤，而不至凶危也。</p><p className="src">《梅花易数》卷一 · 观梅占，据维基文库本（「遂」原作「逐」，据文意订正）</p></div>
                  <div className="ours"><h4><i />我们推演</h4>
                    <ul className="tiyong">
                      <li><span>体</span><span>兑金（丑月 · 相）</span></li>
                      <li><span>用</span><span>离火克体</span></li>
                      <li><span>互</span><span>巽木生火，乾金比和</span></li>
                      <li><span>变</span><span>艮土生体</span></li>
                    </ul>
                    <p className="ww-verdict">先受克，有伤；结局得生，不至凶。兑为少女，巽为股。</p>
                  </div>
                  <div className="out"><h4><i />书中所记结果</h4><p>这一例书里只记了断语，没有写后来怎样。</p></div>
                </div>
                <div className="match"><b><i aria-hidden="true" />推演与原断一致</b><span>体受克而终得生：有伤，不重。</span></div>
              </div>
              <div className="lcards">
                {LEDGER.map((l) => (
                  <article key={l.name}>
                    <h3>{l.name}<small>{l.chart}</small></h3>
                    <dl>
                      <div><dt>书中原断</dt><dd>{l.theirs}</dd></div>
                      <div><dt>我们推演</dt><dd>{l.ours}</dd></div>
                      <div><dt>书中所记结果</dt><dd>{l.after}</dd></div>
                    </dl>
                    <p className={l.note ? 'miss' : 'ok'}><b>{l.ok}</b>{l.note}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
    </>
  );
  const honestSec = (
    <>
          <section className="honest">
            <div className="wrap cols">
              <div><p className="kicker">分寸</p><h2 className="sec"><span className="nw">卦理可以推得严谨，</span><span className="nw">世事仍有变数</span></h2></div>
              <div>
                <p>涉及健康、法律、钱财的事，请以实际情况和专业意见为准；遇到紧急情况，请拨打当地急救电话（美国是 911）。</p>
                <p className="gap">如有疑问，或愿意告诉我们<span className="nw">事后的结果，</span><span className="nw">请来信</span> <a href={MAIL}>support@wengualabs.com</a>。</p>
                {MEIHUA_OPEN && <div className="ctas"><button type="button" className="btn gold" onClick={onStart}>开始问卦 →</button></div>}
              </div>
            </div>
          </section>
    </>
  );

  const todaySec = (
    <section className="sh-sec" id="today">
      <div className="wrap">
        <TodayAlmanac web={!onClose} dark={dark} onStart={onStart} />
      </div>
    </section>
  );
  const time = sample.time;
  const upper = time.yearBranchNumber + time.lunarMonth + time.lunarDay;
  const lower = upper + time.hourBranchNumber;

  const content = page === 'home' ? (
    <CompanyHome onStart={onStart} onMeihua={go('welcome')} />
  ) : page === 'welcome' ? (
        <>
          {/* 首屏（2026-12-03 用户：官网首页就是介绍我们公司，点「开始问卦」再去起卦）。 */}
          <section className="sh-hero">
            <GoldDust />
            <div className="ink-hills" aria-hidden="true" />
            <div className="wrap sh-hero-in">
              <div className="sh-hero-copy">
                {/* 顶栏已写全名，这里只说状态 */}
                <p className="en-in" lang="en"><a href="/about#en-mh">In English ›</a></p>
                {!MEIHUA_OPEN && <p className="sh-eyebrow is-soon">起卦即将上线</p>}
                <h1>
                  <span>一件事，一卦，</span>
                  <br />
                  <span>读懂断语的来由。</span>
                </h1>
                <p className="sh-lead">梅花易数相传出自北宋邵雍，<span className="nw">默认按时间起卦</span>。问一件事，告诉你成不成、哪天前后有消息、<span className="nw">依据哪句古书；</span><span className="nw">断错的也公开。</span></p>
                <div className="sh-ctas">
                  {MEIHUA_OPEN && (
                    <button type="button" className="btn gold" onClick={onStart}>
                      {signedIn ? '进入问卦 →' : '开始问卦 →'}
                    </button>
                  )}
                  <a className={`btn ${MEIHUA_OPEN ? 'line' : 'gold'}`} href="/meihua#reading" onClick={go('welcome', 'reading')}>先读一篇断语</a>
                </div>
                <p className="sh-free">{MEIHUA_OPEN ? '每天一卦免费；可用 Apple、Google 或邮箱登录。' : signedIn ? '以前起过的卦，在问事录里照常可看。' : '以前起过卦的，登录后在问事录里照常可看。'}</p>
                {!MEIHUA_OPEN && !onClose && <p className="sh-free">哪天上线，看<a href="/huangli/app/gengxin">更新记录</a>，或<a href={TELL}>写信叫我们到时告诉你</a>。</p>}
                {!MEIHUA_OPEN && !onClose && (
                  <div className="mh-now">
                    <p><b>现在要挑日子？</b><span className="nw">先用问卦•黄历，</span><span className="nw">选一件事，</span><span className="nw">看哪天好。</span></p>
                    <a className="btn line" href="/huangli/">去问卦•黄历</a>
                    <p><b>现在就想问一件事？</b><span className="nw">黄历里有小六壬，</span><span className="nw">每天免费算 1 次。</span></p>
                    <a className="btn line" href="/huangli/app/#/tuisuan/xiaoliuren">用小六壬算一次</a>
                  </div>
                )}
              </div>
              <div className="sh-hero-shot">
                <BaguaRing className="bagua-ring" />
                <div className="card-jian" aria-label="卦笺实例">
                  <div className="xiang">
                    <small>面试{'　'}<span className="nw">{sample.castingLabel}午时起卦 · {sample.monthBranch}月</span></small>
                    <h2>这次面试能通过吗？</h2>
                    <div className="trio">
                      <div><Gua l="011010" mv={5} />{sample.names[0]}<small>本卦 · 目前</small>{!onClose && <small><span className="nw">坎＝面试</span> · <span className="nw">巽＝你</span></small>}</div>
                      <div><Gua l="110101" />{sample.names[1]}<small>互卦 · 经过</small></div>
                      <div><Gua l="011000" />{sample.names[2]}<small>变卦 · 结果</small></div>
                    </div>
                  </div>
                  <div className="jie">
                    <p className="tiny">简断（实例，取自我们写的断语）</p>
                    <p className="brief">{sample.brief}</p>
                    <p className="sh-plain"><Whole t={PLAIN} /><small className="nw">（本页加的白话，断语里没有这句）</small></p>
                    <div className="rows">
                      {sample.timing.map((t) => (
                        <div key={t.event}><b>应期<small>会员看</small></b><span>{t.dates}前后，<span className="timing-event">有消息　<span className={`tag ${t.valence === '吉' ? 'ji' : 'xiong'}`}>{t.valence}</span></span></span></div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="wrap">
              <div className="sh-stats">
                <div><b>20+</b><span><span className="nw">部易学古籍，</span><span className="nw">如《周易正义》</span><span className="nw">《伊川易传》</span></span></div>
                <div><b>4,608</b><span><span className="nw">种情形，</span><span className="nw">每一问都写到</span></span></div>
                <div><b>{caseTop.total}</b><span><span className="nw">例网上卦例对照，</span><span className="nw">断错的也公开</span></span></div>
                <div><b>10 问</b><span><span className="nw">{MEIHUA_OPEN ? '现已开放，' : '上线先开，'}</span>{FIRST_TEN.map(([k], i) => <span key={k} className="nw">{k}{i < FIRST_TEN.length - 1 ? '、' : ''}</span>)}</span></div>
              </div>
            </div>
          </section>

          <section className="sh-sec mh-ten" id="ten">
            <div className="wrap">
              <p className="kicker">问什么</p>
              <h2 className="sec"><span className="nw">{MEIHUA_OPEN ? '目前开放' : '上线先开'}</span><span className="nw">这十问</span></h2>
              <dl>
                {FIRST_TEN.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v.map((x) => <span key={x}>{x}</span>)}</dd></div>
                ))}
              </dl>
              <p>每一问都按六十四卦、六爻、十二月令分成 4,608 种情形，各写一篇。按卦象、爻辞、体用、月令断，不看起卦时身边的动静（书里叫外应）。考试、转正这些还没开放；其余的事，写好一问开放一问。</p>
              <p>起卦默认用年月日时，什么都不用填；也可以按报数、字数、声音、物象方位、尺寸起卦。</p>
            </div>
          </section>

          <section className="sh-sec alt" id="method">
            <div className="wrap">
              <p className="kicker">我们的方法</p>
              <h2 className="sec"><span className="nw">把古籍断法</span><span className="nw">做到每一种情形</span></h2>
              <div className="sh-pillars">
                <article><small>01</small><h3>校理古籍</h3><p>二十余部易学典籍逐部人工校对，原文照录，个别订正的字都注明，再用来训练模型。</p></article>
                <article><small>02</small><h3>自己训练的易学模型</h3><p>在开源大模型上，专门用这些古籍再训练，只会按《梅花易数》的法子断卦，不是什么都聊的 AI。</p></article>
                <article><small>03</small><h3>逐情形写定</h3><p>每一问分 <span className="nw">4,608 种情形，</span><span className="nw">一篇一篇</span>写好，<span className="nw">起卦时</span>不临场生成；同一盘，谁来问，读到的都是同一篇。</p></article>
                <article><small>04</small><h3>两道审定</h3><p>AI 逐项校验取象、体用、旺衰、应期与引文；再由人工逐篇审读，有一处不合即退回重写。</p></article>
              </div>
              {!onClose && <p className="sh-note mh-cited">断语里引到的有《周易》、旧题宋邵雍《梅花易数》、唐孔颖达《周易正义》（四库本题《周易注疏》）、宋程颐《伊川易传》、宋朱熹《周易本义》、元胡炳文《周易本义通释》、元赵采《周易程朱传义折衷》、明姚舜牧《重订易经疑问》。</p>}
              <div className="sh-loop">
                <p className="sh-loop-head"><b>断错了怎么办</b></p>
                <ol>
                  <li><b>照样列出</b><span><Whole t="收集有结果的公开卦例，与我们的断语逐一对照，断错的写出来" /></span></li>
                  <li><b>回头改</b><span>断法有疏漏的，查证古籍以后重写那一盘</span></li>
                  <li><b>不改旧账</b><span><Whole t="改过的断语，不因此算断对" /></span></li>
                </ol>
              </div>
              <a className="text-link" href={onClose ? '/meihua#model' : '/meihua#ledger'} onClick={go('welcome', onClose ? 'model' : 'ledger')}>{onClose ? '成稿过程与古籍卦例' : '看书里的四个古例'} ›</a>
            </div>
          </section>

          <section className="sh-sec" id="reading">
            <div className="wrap">
              <p className="kicker">你会读到什么</p>
              <h2 className="sec">问卦示例</h2>
              <p className="sec-lead">假设你 {sample.castingLabel}中午刚面完<span className="nw">一家公司，</span>在等通知，选「<span className="nw">这次面试</span><span className="nw">能通过吗？</span>」，按这一刻的年月日时起卦。</p>
              {!onClose && <details className="sh-terms mh-how"><summary>这一卦怎么起的</summary>
              <p className="mh-sum">
                午年 {time.yearBranchNumber}、冬月 {time.lunarMonth}、初四 {time.lunarDay}，合 {upper}，除以八余 {upper % 8}，上卦为坎；加午时 {time.hourBranchNumber}，合 {lower}，除以八余 {lower % 8}，下卦为巽；再除以六余 {lower % 6}，九五动。动在上卦，所以上坎为用、下巽为体。<span className="nw">得{sample.names[0]}，</span><span className="nw">{sample.monthBranch}月。</span>余数照先天八卦的次序认卦：一乾、二兑、三离、四震、五巽、六坎、七艮、八坤，除尽的算八。
              </p>
              <p className="mh-sum">日子和时辰默认照你所在地的钟表算：夜里 23 点起算第二天，闰月按本月的数算，年从正月初一换，月令按节气换。互卦一律取中间四爻，乾、坤两卦也一样；书里另有「乾坤无互，互其变卦」一说，<span className="nw">这里不用。</span></p>
              </details>}
              <div className="sh-demo">
                <article className="sh-read">
                  <p className="sh-label">简断（一句话结论）</p>
                  <p className="sh-short">{sample.brief}</p>
                  <p className="sh-plain"><Whole t={PLAIN} /><small className="nw">（本页加的白话，断语里没有这句）</small></p>
                  <p className="sh-label">详断（全文）</p>
                  <ReadingParts paragraphs={sample.paragraphs} after={!onClose && <>
                    <p className="sh-plain"><Whole t={PLAIN_LI} /><small className="nw">（也是本页加的）</small></p>
                    <details className="sh-terms">
                        <summary>这些词是什么意思，引的哪句</summary>
                        <p className="sh-note">「判断依据」开头的「亥子」指亥、子两个月，是水旺的时候；「体」代表问的人，也就是你，这里是巽；「用」代表所问的事，这次是面试，这里是坎。事来生你，就有利；事来克你，就费力。「本用」是本卦里的用卦；「体互」「用互」是互卦里靠体、靠用的那一半，这里是兑、离；「变用」是用卦动了以后变成的卦，这里是坤。「旺、相、休、囚、死」是五行在这个月的强弱，从强到弱。</p>
                        <p className="sh-note"><b>所引原文</b>　《周易·井》九五：「井洌，寒泉食。」《象》曰：「寒泉之食，中正也。」</p>
                      </details>
                  </>} />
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
                    <p className="sh-note">坎水当旺，生体卦巽木，所以取亥、子水日：15 日癸亥，16 日甲子。从起卦那天往后算，日后翻看不会变。</p>
                  </div>
                  <div className="sh-box">
                    <p className="sh-label">判断依据（可以逐条核对）</p>
                    <p className="sh-basis">{sample.judgment}</p>
                  </div>
                </aside>
              </div>
            </div>
          </section>

          <section className="sh-sec alt" id="why">
            <div className="wrap">
              <p className="kicker">为什么选问卦</p>
              <h2 className="sec"><span className="nw">同样起一卦，</span><span className="nw">差在哪里</span></h2>
              <Compare web={!onClose} />
            </div>
          </section>

          <section className="sh-sec" id="proof">
            <div className="wrap">
              <p className="kicker">公开对照</p>
              <h2 className="sec"><span className="nw">网上公开卦例，</span><span className="nw">逐一对照</span></h2>
              <p className="sec-lead" id="online">收了 {caseTop.total + caseTop.noResult} 例能还原本卦、动爻与月令的公开卦例，{caseTop.noResult} 例原帖没写到结果，不算；其余 {caseTop.total} 例，对与错都列出来。</p>
              <OnlineCases />
            </div>
          </section>

          {onClose && methodSecs}
          {caseSecs}

          {onClose && todaySec}

          <section className="sh-sec sh-price" id="price">
            <div className="wrap">
              <p className="kicker">价格</p>
              <h2 className="sec">{MEIHUA_OPEN ? '免费起卦，按需解锁' : <><span className="nw">还没开始卖，</span><span className="nw">上线时这样收</span></>}</h2>
              {MEIHUA_OPEN || onClose ? (
                <>
                <div className="ww-plans">
                  <div className="ww-plan"><h3>免费</h3><p className="p">$0</p><ul><li>每天一卦，看简断</li><li>每天的黄历宜忌</li><li>某一卦想看全文，可单买</li><li>问事录、卦册、藏经阁</li></ul></div>
                  <div className="ww-plan"><h3>月度会员</h3><p className="p">$14.99<small> / 月</small></p><ul><li>每天三卦，断语全文与应期</li><li>黄历择日，依据原文全看</li><li>按月自动续费，可随时取消</li></ul></div>
                  <div className="ww-plan hl"><h3>年度会员</h3><p className="p">$69.99<small> / 年</small></p><ul><li>每天五卦，断语全文与应期</li><li>黄历择日，依据原文全看</li><li>折合每月 $5.83，省六成</li><li>按年自动续费，可随时取消</li></ul></div>
                  <div className="ww-plan"><h3>单次</h3><p className="p">$1.99<small> / 篇</small></p><ul><li>看一篇断语全文</li><li>一次买 5 篇 $7.99</li><li>折合每篇约 $1.60，不过期</li><li>不用订阅</li></ul></div>
                </div>
                  <p className="price-note">{TRIAL_NOTE}</p>
                  {onClose ? <p className="price-note">在「我的 · 会员」里开通或购买；同一账号登录网页，也能读全文。</p> : <p className="price-note">同一账号的会员权益在网页和问卦 App 通用。</p>}
                </>
              ) : (
                <ul className="mh-price">
                  <li><b>免费</b><span>每天一卦，看简断；问事录、藏经阁（古籍原文）都能看</span></li>
                  <li><b>会员</b><span><Whole t="看断语全文与应期（应期准不准，还没对照过）。每月 14.99 美元，每天三卦；每年 69.99 美元，每天五卦，折合每月约 5.83 美元。问卦•黄历的会员功能也能用，不用另买" /></span></li>
                  <li><b>试用</b><span><Whole t="没试用过的账号，可先免费试 7 天，限一次。要先填付款方式，第 8 天起扣款，之后自动续费；第 8 天前取消不收钱（在 iPhone App 里开通的，请在试用结束前至少 24 小时取消）。黄历会员的试用另算" /></span></li>
                  <li><b>单买</b><span><Whole t="看一篇全文 1.99 美元；一次买 5 篇 7.99 美元，折合每篇约 1.60 美元，不过期。打开过的不退；删除账号时，没用完的次数也一并删除" /></span></li>
                </ul>
              )}
              <p className="price-note">订阅自动续费，可随时取消；扣款后，已开始的这一期一般不退剩余天数。重复扣、误扣（忘了取消的不算），或因我们的原因用不了的，扣款后 30 天内来信，核实后原路退；法律给你的退款权利不受影响。{!onClose && '如需另加税费，付款确认页会写明，以那里的总额为准。'}<a href="/terms#refund">退款说明</a></p>
              {!MEIHUA_OPEN && !onClose && <p className="price-note">上线后，同一账号的会员在网页和 iPhone App 里都能用；iPhone App 还没上架。哪天上线，看<a href="/huangli/app/gengxin">更新记录</a>，或<a href={TELL}>写信叫我们到时告诉你</a>。</p>}
            </div>
          </section>

          <section className="sh-sec alt faq-band" id="faq">
            <div className="wrap">
              <p className="kicker">常见问题</p>
              <h2 className="sec">问之前，你可能想知道</h2>
              <Faq web={!onClose} />
            </div>
          </section>

          {honestSec}

          {/* 网页上起卦还没开放时，收尾就请人先去用问卦•黄历 */}
          {!MEIHUA_OPEN && !onClose ? todaySec : (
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
                  </>
                )}
              </div>
            </section>
          )}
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
      {!onClose && <a className="sn-skip" href="#site-content" onClick={go(page, 'site-content')}>跳到正文</a>}
      {!onClose && <AppBar />}
      {nav}
      {onClose ? content : <main id="site-content" tabIndex={-1}>{content}</main>}
      {foot}
    </div>
  );
}
