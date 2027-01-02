// 分享卡 site/public/og.png（1200×630，/、/about、/support 等各页共用）。左边首页那句话，右边八部书对同一天怎么说。
// 例子与 /huangli/ 介绍页「八部都这样翻」的搬家一例相同（2027 年 4 月 17 日，三月丙寅日）；不写公历日期，免得过了就旧。改了那边，这里同改。
// 用法（仓库根目录，需 Playwright）：node site/og-shot.cjs。字大小按聊天里缩到约 300 宽还读得清来定。
// 改了文字，同步各页的 og:image:alt（site/public/*.html 与 apps/mobile/scripts/prerender-site.mjs）。
// 另出 og-meihua.png 给 /meihua：右边与那一页的「问卦示例」同一卦（webSample.json），换了示例这里同改。
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const font = (f) => `url(data:font/woff2;base64,${readFileSync(resolve(__dirname, '../apps/mobile/public/fonts', f)).toString('base64')})`;
const BOOKS = [['玉匣记', '宜'], ['协纪辨方书', '宜'], ['诹吉便览', '同协纪'], ['鳌头通书', '没提'], ['臞仙肘后神枢', '中吉'], ['董公选择日要览', '次吉'], ['历学会通', '宜'], ['剋择讲义', '有小忌']]; // 和首页八格同一天、同一说法
const html = `<style>
@font-face { font-family: S; src: ${font('wengua-serif-heading.woff2')}; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; position: relative; overflow: hidden; background: linear-gradient(160deg, #24362f, #1d2c28 60%); color: #f1ebdd; font-family: 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif; }
.b { position: absolute; left: 64px; top: 64px; display: flex; gap: 16px; align-items: center; font: 40px S; letter-spacing: .14em; }
.b svg { width: 42px; height: 46px; fill: #d8bd86; }
h1 { position: absolute; left: 64px; top: 152px; font: 400 80px/1.34 S; }
p { position: absolute; left: 64px; bottom: 64px; font-size: 34px; color: #d8bd86; }
.r { position: absolute; right: 64px; top: 64px; bottom: 64px; width: 452px; padding: 22px 30px 18px; background: #fffdf7; color: #1d2c28; border-radius: 16px; display: flex; flex-direction: column; justify-content: space-between; }
.r h2 { font: 400 32px S; padding-bottom: 12px; border-bottom: 2px solid #d9cfb6; }
.r div { display: flex; justify-content: space-between; align-items: center; font: 400 32px/46px S; }
i { font: 600 28px/42px 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif; color: #665f52; }
i.y { width: 46px; text-align: center; border-radius: 8px; background: #2c6a4c; color: #fff; }
</style><div class="b"><svg viewBox="20 18 60 66"><path d="M20 18h13v7h-6v59h-7zM39 18h41v66h-7V25H39zM35 38h12v6H35zM53 38h12v6H53zM35 51h30v6H35zM35 64h30v6H35z"/></svg>问卦</div>
<h1>挑个好日子，<br>也告诉你<br>为什么好。</h1><p>八部择日书，各怎么说</p>
<section class="r"><h2>例：三月丙寅日，搬家</h2>${BOOKS.map(([n, v]) => `<div>${n}<i class="${v === '宜' ? 'y' : ''}">${v}</i></div>`).join('')}</section>`;
const HEX = [['水风井', '本卦', '011010'], ['火泽睽', '互卦', '110101'], ['地风升', '变卦', '011000']]; // 由下往上，1 为阳爻
const lines = (h) => [...h].reverse().map((x) => `<u class="${x === '1' ? 'yang' : ''}"></u>`).join('');
const meihua = html.slice(0, html.indexOf('<h1>')).replace('问卦</div>', '问卦•梅花易数</div>').replace('</style>', `
@font-face { font-family: D; src: ${font('wengua-dot-heading.woff2')}; unicode-range: U+2022; } .b { font-family: D, S; letter-spacing: .06em; }
.q { justify-content: center !important; gap: 34px; }
.q h2 { border: 0; padding: 0; text-align: center; font-size: 38px; } .q h2 + div { gap: 30px; justify-content: center; }
.q div b { display: grid; gap: 9px; width: 104px; font: 400 28px/1.5 S; text-align: center; } .q small { font: 22px 'Microsoft YaHei', sans-serif; color: #665f52; }
u { display: block; height: 11px; background: linear-gradient(90deg, #a2762e 42%, transparent 42% 58%, #a2762e 58%); } u.yang { background: #a2762e; }
.q p { position: static; text-align: center; padding-top: 24px; border-top: 2px solid #d9cfb6; font: 400 32px/1.5 S; color: #226243; }
h1.m { font-size: 64px; }</style>`) + `<h1 class="m">问一件事，起一卦，<br>明白为什么<br>这么断。</h1><p>有出处，有应期，断错的也公开</p>
<section class="r q"><h2>这次面试能通过吗？</h2><div>${HEX.map(([n, k, h]) => `<b>${lines(h)}<span>${n}</span><small>${k}</small></b>`).join('')}</div><p>本轮能通过</p></section>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [name, page] of [['og', html], ['og-meihua', meihua]]) {
    await p.setContent(page); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: resolve(__dirname, `public/${name}.png`) });
  }
  await b.close();
})();
