/**
 * 开头介绍（2026-12-03，用户真机试用后定）：iPhone App 第一次打开，登录之前先左右滑几页，讲清楚问卦是什么、
 * 怎么用、断语从哪里来（内容取自官网首页）。最后一页「登录，开始问卦」；「看完整介绍」打开 App 内的官网页。
 * 登录页的「了解问卦」可以再看。与开篇同一套玄墨绿、香槟金。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import { HexagramSVG } from './HexagramSVG';
import { EVENT_LIST } from '../domain/almanacShared';
import '../first-run.css';
import { MEIHUA_OPEN } from '../domain/launch';

const KEY = 'wengua.firstrun.v1';

export const firstRun = {
  seen: () => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  },
  done: () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* this session only */
    }
  },
};

const FIELDS = ['事业工作', '财富财运', '感情姻缘', '健康疾病', '家庭家宅', '寻人失物'];

function Fields() {
  return (
    <div className="fr-fields" aria-hidden="true">
      {FIELDS.map((f, i) => (
        <span key={f} className={i === 0 ? 'is-on' : ''}>
          {f}
        </span>
      ))}
      <p className="fr-picked">
        事业工作 <i>›</i> <b>求职录用</b>
      </p>
    </div>
  );
}

function Trio() {
  const rows: [string, string, number[], number | null][] = [
    ['泽天夬', '本卦 · 目前', [1, 1, 1, 1, 1, 0], 1],
    ['乾为天', '互卦 · 经过', [1, 1, 1, 1, 1, 1], null],
    ['泽风大过', '变卦 · 结果', [0, 1, 1, 1, 1, 0], null],
  ];
  return (
    <div className="fr-trio" aria-hidden="true">
      {rows.map(([name, label, bits, moving]) => (
        <div key={name}>
          <HexagramSVG bits={bits} hexagramId={0} title={name} movingLine={moving} width={74} />
          <b>{name}</b>
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}

function Reading() {
  return (
    <div className="fr-reading" aria-hidden="true">
      <div>
        <small>简断</small>
        <b>一句话的结论：成与不成</b>
      </div>
      <div>
        <small>详断</small>
        <span>为什么这么断，事情怎么走，该怎么准备</span>
      </div>
      <div>
        <small>应期</small>
        <span>
          哪几天、应何事 <em className="is-ji">吉</em> <em className="is-xiong">凶</em>
        </span>
      </div>
    </div>
  );
}

function Almanac() {
  return (
    <div className="fr-events" aria-hidden="true">
      {EVENT_LIST.slice(0, 12).map((e) => (
        <span key={e.id}>{e.label}</span>
      ))}
    </div>
  );
}

function Trust() {
  return (
    <div className="fr-stats" aria-hidden="true">
      <div>
        <b>20+</b>
        <span>部易学古籍，人工校理为训练数据</span>
      </div>
      <div>
        <b>4,608</b>
        <span>每一问按卦、动爻、月令分写的篇数</span>
      </div>
      <div>
        <b>两道</b>
        <span>审定：AI 校验，再人工逐篇审读</span>
      </div>
    </div>
  );
}

interface Props {
  /** Open on this page (登录页「了解问卦」opens on the first). */
  start?: number;
  /** 最后一页的主按钮，或右上「跳过」。 */
  onDone: () => void;
  /** 「看完整介绍」：App 内的官网页。 */
  onMore: () => void;
  /** 已登录时从「我的」打开：最后一页的按钮与右上角改为「知道了」「关闭」。 */
  signedIn?: boolean;
  /** App 第一次打开：先放开屏动画，再淡入介绍（2026-12-04 用户：一下就跳出来了，中间需要一个过渡）。 */
  opening?: boolean;
}

const OPEN_RECTS: [number, number, number, number][] = [
  // 门: left post, its stub, the lintel, right post; then 兑 from the top: broken, solid, solid.
  [20, 18, 7, 66],
  [20, 18, 13, 7],
  [39, 18, 41, 7],
  [73, 18, 7, 66],
  [35, 38, 12, 6],
  [53, 38, 12, 6],
  [35, 51, 30, 6],
  [35, 64, 30, 6],
];

/** The opening: the mark drawn stroke by stroke, then 问卦 and the motto; a tap moves on. */
function Opening({ leaving, onSkip }: { leaving: boolean; onSkip: () => void }) {
  return (
    <div className={`fr-open${leaving ? ' is-leaving' : ''}`} aria-hidden="true" onClick={onSkip}>
      <svg className="fr-open-mark" viewBox="20 18 60 66" fill="currentColor">
        {OPEN_RECTS.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} className={h > w ? 'is-v' : 'is-h'} style={{ animationDelay: `${180 + i * 110}ms` }} />
        ))}
      </svg>
      <p className="fr-open-name">问卦</p>
      <p className="fr-open-motto">观象知变 · 以理明心</p>
      <p className="fr-open-latin">WENGUA LABS</p>
    </div>
  );
}

export function FirstRun({ start = 0, onDone, onMore, signedIn = false, opening = false }: Props) {
  const [open, setOpen] = useState<'on' | 'leaving' | 'off'>(opening ? 'on' : 'off');
  useEffect(() => {
    if (open === 'off') return;
    let calm = false;
    try {
      calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('calm');
    } catch {
      /* motion as usual */
    }
    const id = window.setTimeout(() => setOpen(open === 'on' ? 'leaving' : 'off'), open === 'on' ? (calm ? 1000 : 2700) : 700);
    return () => window.clearTimeout(id);
  }, [open]);
  const pages: { kicker: string; title: string; text: ReactNode; art: ReactNode }[] = [
    {
      kicker: '梅花易数 · 体用断法',
      title: '一事一占，断有所本',
      text: '选一件具体的事起卦，读为这一盘写定的断语：成与不成、过程如何、应在哪几天。',
      art: (
        <div className="fr-mark" aria-hidden="true">
          <BrandMark />
        </div>
      ),
    },
    {
      kicker: '一 · 问一件具体的事',
      title: '先选方面，再选事',
      text: MEIHUA_OPEN
        ? '现已开放十问：面试、跳槽、升职、职场处境，表白、新桃花、恋爱、复合、婚姻，走失的宠物；其余陆续上线。一件事就是一问，问得越具体，断得越清楚。'
        : '梅花易数即将上线：断语还在逐篇修订，问卦暂未开放。上线后一件事就是一问，问得越具体，断得越清楚。',
      art: <Fields />,
    },
    {
      kicker: '二 · 起卦',
      title: '此刻起卦，一盘三卦',
      text: '默认按你点下起卦那一刻的年月日时起卦，什么都不用填；同一时辰起出的是同一卦，想另起可心里想一个数。本卦看目前，互卦看经过，变卦看结果；标红的是动爻。',
      art: <Trio />,
    },
    {
      kicker: '三 · 读断语',
      title: '先看简断，再看详断',
      text: '简断一句话给结论；详断讲清为什么、过程怎样、怎么准备。应期从起卦那天推算到具体日子，写明应何事、是吉是凶。',
      art: <Reading />,
    },
    {
      kicker: '四 · 黄历择日',
      title: '要办事，先看日子',
      text: '依许真君《玉匣记》：婚嫁、搬家、开业、签约等十四件事，挑出宜办的好日子，每一条宜忌都有原文可查。',
      art: <Almanac />,
    },
    {
      kicker: '断语何以可信',
      title: '提前写定，逐篇审过',
      text: (
        <>
          二十余部易学古籍由我们逐部人工校理，做成训练数据；自研易学模型按《梅花易数》体用之法撰写断语。每一问按卦、动爻、月令分为 4,608 种情形，各写一篇，先经 AI 校验，再由人工逐篇审读，有一处不合即退回重写。断语不是起卦时临场生成的。
        </>
      ),
      art: <Trust />,
    },
  ];
  const n = pages.length;
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(() => Math.max(0, Math.min(n - 1, start)));
  const drag = useRef<{ id: number; x: number; y: number; dx: number; horizontal: boolean | null } | null>(null);
  useEffect(() => {
    const el = track.current;
    if (el) el.style.transform = `translate3d(${-page * 100}%, 0, 0)`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (i: number) => {
    const next = Math.max(0, Math.min(n - 1, i));
    const el = track.current;
    if (el) {
      el.style.transition = '';
      el.style.transform = `translate3d(${-next * 100}%, 0, 0)`;
    }
    setPage(next);
  };
  const last = page === n - 1;
  return (
    <div className={`fr${open !== 'off' ? ' is-opening' : ''}${open === 'leaving' ? ' is-revealing' : ''}`} role="dialog" aria-modal="true" aria-label="了解问卦" onClick={(e) => e.stopPropagation()}>
      {open !== 'off' && <Opening leaving={open === 'leaving'} onSkip={() => open === 'on' && setOpen('leaving')} />}
      <header className="fr-top">
        <span className="fr-brand">WENGUA · 问卦</span>
        {(!last || signedIn) && (
          <button type="button" className="fr-skip" onClick={onDone}>
            {signedIn ? '关闭' : '跳过'}
          </button>
        )}
      </header>
      <div
        className="fr-viewport"
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, horizontal: null };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = track.current;
          if (!d || d.id !== e.pointerId || !el) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (d.horizontal === null && Math.abs(dx) + Math.abs(dy) > 6) {
            d.horizontal = Math.abs(dx) > Math.abs(dy);
            if (d.horizontal) e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (!d.horizontal) return;
          // Past the first or last page it gives a little, then stops.
          d.dx = (page === 0 && dx > 0) || (page === n - 1 && dx < 0) ? dx / 3 : dx;
          el.style.transition = 'none';
          el.style.transform = `translate3d(calc(${-page * 100}% + ${d.dx}px), 0, 0)`;
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d || d.id !== e.pointerId || !d.horizontal) return;
          const w = e.currentTarget.clientWidth || 1;
          go(d.dx < -w * 0.18 ? page + 1 : d.dx > w * 0.18 ? page - 1 : page);
        }}
        onPointerCancel={() => {
          drag.current = null;
          go(page);
        }}
      >
        <div ref={track} className="fr-track">
          {pages.map((p, i) => (
            <article key={p.title} className="fr-page" aria-hidden={i !== page}>
              <div className="fr-art">{p.art}</div>
              <p className="fr-kicker">{p.kicker}</p>
              <h2>{p.title}</h2>
              <p className="fr-text">{p.text}</p>
            </article>
          ))}
        </div>
      </div>
      <footer className="fr-foot">
        <span className="fr-dots" aria-hidden="true">
          {pages.map((p, i) => (
            <i key={p.title} className={i === page ? 'is-on' : ''} />
          ))}
        </span>
        {last ? (
          <>
            <button type="button" className="fr-go" onClick={onDone}>
              {signedIn ? '知道了' : MEIHUA_OPEN ? '登录，开始问卦' : '登录'}
            </button>
            <button type="button" className="fr-more" onClick={onMore}>
              看完整介绍 ›
            </button>
          </>
        ) : (
          <div className="fr-nav">
            <button type="button" className="fr-prev" onClick={() => go(page - 1)} disabled={page === 0}>
              上一页
            </button>
            <button type="button" className="fr-next" onClick={() => go(page + 1)}>
              下一页
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
