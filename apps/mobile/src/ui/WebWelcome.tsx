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
import { CLOUD, native } from '../services/cloud';
import { BrandMark } from './BrandMark';
import { useEdgeSwipeBack } from './edgeSwipe';
import { DOMAINS, enabledQuestions, questionById, readinessOf } from '../domain/questionCatalog';
import type { Profile } from '../domain/profile';
import '../web-welcome.css';
import { AlmanacLeaf, AlmanacSheet } from './AlmanacSheet';
import { ymd } from '../domain/almanacShared';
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


/** 首页与关于页的「黄历择日」：左边说清楚做什么，右边是今天这一页黄历。 */
function TodayAlmanac({ about = false, onStart }: { about?: boolean; onStart: () => void }) {
  const [open, setOpen] = useState(false);
  const date = ymd(new Date());
  return (
    <div className={`hl-promo ${about ? 'is-about' : ''}`}>
      <div className="hl-copy">
        <p className="kicker">{about ? '黄历择日' : '今日黄历 · 吉日查询'}</p>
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
  ['价格', '免费或低价', '通用服务订阅', '按次收费，价格不一', '每天一卦免费；会员年付折合每月约 $5.83'],
];

/** 常见问题，分五组。每一条都与 App、隐私政策和价格一致。 */
const FAQ: { group: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    group: '断语',
    items: [
      { q: '断语是起卦时由 AI 临时生成的吗？', a: '不是。问卦的断语出自我们自己训练的易学大模型：二十余部易学古籍由我们逐部人工校理成训练数据，专为梅花易数的体用断法训练、微调，不是通用聊天 AI。每一种卦象情形的断语都在上线前写定，先经 AI 逐项校验，再由人工逐篇审定，有一处不合古法即退回重写；你起卦时，调取的就是为这一盘写定的那一篇，不临场生成。' },
      { q: '准不准？', a: <><TallyText />断法严格依《梅花易数》古籍：体用生克、互变、月令旺衰，引文逐字对照原典，并用书中邵康节的古例回测。我们一直在网上和身边收集新的卦例，定期更新准确率，也用这些卦例继续训练模型。卦理之外仍有世事变数，断语供你参考。</> },
      { q: '断语专业吗？', a: '每一问都按六十四卦、六爻、十二月令分为 4,608 种情形，各写一篇，同一卦在不同月份轻重各别。取象、体用、旺衰、应期逐篇核过，经传引文与古注逐字对照古籍原文；断语的依据与条文出处在详断里一并列出，可以自行核对。' },
      { q: '同一卦，为什么不同月份断语不一样？', a: '梅花易数既看体用生克，也看月令旺衰。同一个体卦，当令时有力，休囚时无力，受生受克的轻重就不同，结论也可能不同。所以每一问都按十二个月令分写，起卦时按当时所在的节气月，取对应的那一篇。' },
      { q: '断语说「不成」，就没希望了吗？', a: '断语按开局、过程、结局来写，并有「该怎么做」一段；有条件的盘会写明在什么条件下能转好、什么情况下会落空。卦理是一种参考，不是定数，请结合实际情况判断。' },
      { q: '应期是什么？', a: '卦中所示事情应验的时间。断语依卦理推出应期，从起卦那天往后换算成具体日期，并写明那天应的是什么事、是吉是凶；过程中的波折与最终结果分开写。以后打开旧卦，日期仍按当初起卦的日子算，不随查看日期改变。' },
    ],
  },
  {
    group: '起卦',
    items: [
      { q: '梅花易数是什么？', a: '相传为北宋邵雍（康节）所传的占法，收在《梅花易数》一书中。以数起卦，看本卦、互卦、变卦，以动爻分体用，凭五行生克与月令旺衰断吉凶。书里的观梅、牡丹等古例，本馆都拿来回测过断法。' },
      { q: '怎么起卦？', a: '默认用「年月日时」：按你点下起卦那一刻的年、月、日、时辰起卦，什么都不用填。也可以点「更多起卦方式」，用报数、字数、声音、物象方位、尺寸等梅花古法，心里先浮现一个数或一个字时可以用。第一反应选哪种就用哪种。' },
      { q: '现在可以问哪些事？', a: '目前开放四个领域、十六问：事业工作（面试、晋升加薪、跳槽去留、职场稳定、考试、试用期转正）；财富财运（近期财运、进账机会）；感情姻缘（新感情、对方心意、确定关系、复合、婚姻）；寻人失物（失物、走失的宠物、失联的人）。健康、家宅两个领域正在写，写好再开放。' },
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
      { q: '免费能用什么？', a: '每天起一卦，看简断；每天的黄历宜忌、藏经阁、问事录都免费。想看某一卦的全文与应期，可以单篇解锁，$1.99 一篇。以前起过的卦随时打开复盘，不计次数。' },
      { q: '会员怎么收费？', a: '月度会员 $14.99 / 月，首次订阅首月 $4.99，每天三卦；年度会员 $69.99 / 年，每天五卦，折合每月约 $5.83。会员看断语全文与应期，黄历择日与依据也一直可用。不想订阅，可以买「5 次香火包」$7.99，不过期。新注册的账号送 3 天会员，与月度相同。' },
      { q: '新账号送的 3 天会扣费吗？', a: '不会。这 3 天由我们直接送到账号上，不用绑卡，也不是订阅试用；到期自动回到免费版。' },
      { q: '怎么取消订阅？', a: '订阅由 Apple 管理：在 iPhone 的「设置」里点你的名字，进「订阅」，选问卦取消即可。取消后本期结束前仍可使用。' },
      { q: '网页上能付款吗？', a: '目前在 iPhone 的问卦 App 里购买；用同一账号登录网页，也能读全文。网页付款即将开通。' },
    ],
  },
  {
    group: '账号与隐私',
    items: [
      { q: '要注册吗？', a: '需要登录才能起卦，用 Apple、Google 或邮箱验证码都可以，不用另设密码。网页和 App 用同一个账号，起过的卦随账号保存，换手机或换到网页登录，问事录会自动取回。' },
      { q: '我问的事别人看得到吗？', a: '服务器上的起卦记录只有你本人的账号能读取。你在问题框里自己输入的文字、写的笔记和收藏只存在你的设备上，不上传。我们不投放广告，不追踪你在别处的行为，也不出售任何个人信息。详见隐私政策。' },
      { q: '怎么删除账号？', a: '在「我的」页面点「删除账号」，账号以及服务器上的起卦、购买与解锁记录会一并删除，无法恢复。若开着会员订阅，请另到 Apple 账户的「订阅」里取消。' },
      { q: '健康、法律、钱财的大事能只看卦吗？', a: '不能。问卦给的是依循传统易学的解读，供你参考，不是对未来的保证。涉及健康、法律、钱财的事，请以实际情况和专业意见为准；遇到紧急情况，请拨打 911。' },
    ],
  },
];

/** 常见问题：一次只展开一条，点开另一条时前一条自动收起，页面不会越拉越长（2026-12-03 用户要求）。 */
function Faq() {
  const [group, setGroup] = useState(FAQ[0].group);
  const [open, setOpen] = useState<string | null>(FAQ[0].items[0].q);
  const current = FAQ.find((g) => g.group === group) ?? FAQ[0];
  return (
    <div className="faq2">
      <div className="faq2-tabs" role="tablist" aria-label="问题分类">
        {FAQ.map((g) => (
          <button key={g.group} type="button" role="tab" aria-selected={g.group === current.group} className={g.group === current.group ? 'on' : ''} onClick={() => {
              setGroup(g.group);
              setOpen(g.items[0]?.q ?? null);
            }}>
            {g.group}
            <small>{g.items.length}</small>
          </button>
        ))}
      </div>
      <div className="faq" role="tabpanel">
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
    if (!iosBrowser()) return false;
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
        <small>{CLOUD.appStoreUrl ? '手机上用 App，起卦更顺手' : 'iPhone 版即将上架 App Store'}</small>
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

export function WebWelcome({ page, onStart, onLogin, onAsk, onNavigate, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [dark, toggleTheme] = useWebTheme();
  useEffect(() => {
    if (onClose) return;
    document.title = page === 'about' ? '关于问卦 · Wengua' : '问卦 · 梅花易数';
  }, [page, onClose]);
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

  const swipe = useEdgeSwipeBack(() => onClose?.());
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
      {onClose && (
        <button type="button" className="ww-close" onClick={onClose} aria-label="返回">
          ←
        </button>
      )}
      <a className="brand" href="/" onClick={go('welcome')}>
        <BrandMark />
        <b>WENGUA</b>
      </a>
      <nav className="links" aria-label="网页导航">
        <a href="/#today" onClick={go('welcome', 'today')}>黄历择日</a>
        <a href="/#why" onClick={go('welcome', 'why')}>为什么选问卦</a>
        <a href="/#proof" onClick={go('welcome', 'proof')}>真实反馈</a>
        <a href="/#price" onClick={go('welcome', 'price')}>价格</a>
        <a href="/#faq" onClick={go('welcome', 'faq')}>常见问题</a>
        <a href="/about" className={page === 'about' ? 'on' : ''} onClick={go('about')}>关于我们</a>
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={dark ? '切换到日间模式' : '切换到夜间模式'} title={dark ? '日间模式' : '夜间模式'}>
          {dark ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
          )}
        </button>
        {onClose ? (
          page === 'about' ? (
            <a href="/" className="ww-switch" onClick={go('welcome')}>问卦介绍</a>
          ) : (
            <a href="/about" className="ww-switch" onClick={go('about')}>关于我们</a>
          )
        ) : (
          <>
            <button type="button" className="login" onClick={onLogin}>登录</button>
            <button type="button" className="btn gold" onClick={onStart}>开始问卦</button>
          </>
        )}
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
    <div className={`ww ${dark ? 'dark' : ''} ${onClose ? 'is-app' : ''}`} ref={root} {...(onClose ? swipe : {})}>
      {!onClose && <AppBar />}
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
              <TodayAlmanac onStart={onStart} />
            </div>
          </section>

          <section className="ww-band why-band" id="why">
            <div className="wrap">
              <p className="kicker">为什么选问卦</p>
              <h2 className="sec">同样是起一卦，断语差在哪里</h2>
              <p className="sec-lead">市面上的起卦 App 多是一卦给一段通用解释；通用 AI 是你问一句、它临场编一段；网上真人测算全凭测算师个人经验。问卦把古籍的断法落到每一种情形上，提前写好、逐篇审过，对错公开，还在一直变准。</p>
              <div className="why-stats">
                <div><b>20+</b><span>部易学古籍，人工校理为训练数据</span></div>
                <div><b>4,608</b><span>篇断语，每一问按卦、动爻、月令分写</span></div>
                <div><b>到日</b><span>应期从起卦日推算，写明哪天、何事、吉凶</span></div>
                <div><b>{'≈'}85%</b><span>网上公开卦例中断对的比例，错的也公开</span></div>
              </div>
              <div className="vs-wrap">
                <table className="vs">
                  <thead>
                    <tr><th scope="col"></th><th scope="col">常见起卦 App</th><th scope="col">通用 AI 聊天</th><th scope="col">网上真人测算</th><th scope="col" className="us">问卦</th></tr>
                  </thead>
                  <tbody>
                    {VS_ROWS.map(([k, ...v]) => (
                      <tr key={k}><th scope="row">{k}</th><td data-k="常见起卦 App">{v[0]}</td><td data-k="通用 AI 聊天">{v[1]}</td><td data-k="网上真人测算">{v[2]}</td><td className="us" data-k="问卦">{v[3]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="vs-note">「常见起卦 App」「通用 AI 聊天」「网上真人测算」指的是这几类产品的常见做法，不针对某一家。</p>
              <div className="grow">
                <div className="grow-head">
                  <p className="kicker">越断越准</p>
                  <h3>卦例一直在收，模型一直在练</h3>
                  <p>断语上线不是终点。我们一直在网上和身边收集真实卦例，定期更新卦例库，追踪断语的准确率；新收的卦例再回到训练数据里，继续完善模型。</p>
                </div>
                <ol className="grow-steps">
                  <li><small>一</small><b>收集卦例</b><span>从论坛、博客和身边的求测者收集卦例，起卦时间与后来的结果都要齐全</span></li>
                  <li><small>二</small><b>对照追踪</b><span>每一例都和本馆断语逐一对照，记下对错与原因，准确率定期更新、公开</span></li>
                  <li><small>三</small><b>继续训练</b><span>新卦例回到训练数据，继续训练、微调模型，断错的地方逐条修正</span></li>
                </ol>
              </div>
            </div>
          </section>

          <section className="ww-band alt" id="proof">
            <div className="wrap">
              <p className="kicker">真实反馈</p>
              <h2 className="sec">网上公开卦例，逐一对照</h2>
              <p className="sec-lead">我们从论坛和博客收集了一批梅花易数卦例，每一例都能验算出本卦、动爻与月令，也都有当事人自述的结果。把同一盘交给本馆断语，对与错一并公开。卦例还在一直收集，准确率定期更新。</p>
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
                <div className="ww-plan"><h3>免费</h3><p className="p">$0</p><ul><li>每天一卦，看简断</li><li>每天的黄历宜忌</li><li>某一卦想看全文，可单买</li><li>问事录、卦册、藏经阁</li></ul></div>
                <div className="ww-plan"><h3>月度会员</h3><p className="p">$14.99<small> / 月</small></p><ul><li>每天三卦，断语全文与应期</li><li>黄历择日，依据原文全看</li><li>首次订阅，首月 $4.99</li><li>新注册送 3 天，不用绑卡</li></ul></div>
                <div className="ww-plan hl"><h3>年度会员</h3><p className="p">$69.99<small> / 年</small></p><ul><li>每天五卦，断语全文与应期</li><li>黄历择日，依据原文全看</li><li>折合每月 $5.83，省六成</li><li>复盘以前的卦，不计次数</li></ul></div>
                <div className="ww-plan"><h3>单次</h3><p className="p">$1.99<small> / 篇</small></p><ul><li>解锁一篇断语全文</li><li>5 次香火包 $7.99</li><li>折合每次 $1.59，不过期</li><li>不用订阅</li></ul></div>
              </div>
              {onClose ? <p className="price-note">在「我的 · 会员」里开通或购买；同一账号登录网页，也能读全文。</p> : <p className="price-note">目前在 iPhone 的问卦 App 里购买；同一账号登录网页，也能读全文。网页付款即将开通。</p>}
            </div>
          </section>

          <section className="ww-band alt faq-band" id="faq">
            <div className="wrap">
              <p className="kicker">常见问题</p>
              <h2 className="sec">问之前，你可能想知道</h2>
              <Faq />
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
                <p>易学 · 术数。第一款是梅花易数「问卦」，附《玉匣记》黄历择日；大六壬、奇门、紫微等门类陆续推出。</p>
                <p><a href={COMPANY}>公司介绍 · About Wengua Labs ›</a></p>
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

          <section className="model-sec">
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

          <section className="ww-band hl-about" id="almanac">
            <div className="wrap">
              <TodayAlmanac about onStart={onStart} />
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
