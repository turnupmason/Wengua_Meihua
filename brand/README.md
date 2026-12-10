# Wengua Labs 品牌标志

2026-12-01 定稿：D · 问象，内为兑卦。总览图见 [wengua-brand-sheet.png](wengua-brand-sheet.png)。两款 App 与官网共用的字号、组件、吉凶色、深色底与文案标准见 [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)。

## 含义

「问」字外为「门」，内为兑卦（上爻断、下二爻实）。《说卦》「兑为口」：门中有口即为「问」，用卦象写出名字本身；开口在上，问出口。外框是秩序，内爻是变化。

Wengua Labs 是母品牌，覆盖易学与各门术数（梅花易数、八字、奇门……）。各个 App 可以有自己的图标；母品牌标志不随产品改动。

## 文件

| 文件夹 | 内容 |
| --- | --- |
| `svg/` | 矢量原件，文字已转成路径，不需要装字体 |
| `png/` | 透明底 PNG：单独标志高 1024 px，横版、竖版宽 2400 px |
| `fonts/` | 「问卦」两字的 Noto Serif SC Bold 子集（SIL OFL），App 横版用 |
| `app-icon/` | 方形不透明图标：1024（App Store / Xcode）、512（Google Play）、180–20（iOS 各处）、32 与 16（网页 favicon） |

| 文件 | 用在哪里 |
| --- | --- |
| `wengua-logo-horizontal-on-dark` / `-on-light` | 官网页头、名片、邮件签名、文件抬头 |
| `wengua-logo-app-on-light` / `-on-dark` | 问卦 App 自己的横版：只有标志和「问卦」，用在付款页、App 内页头等小位置 |
| `wengua-logo-vertical-on-dark` / `-on-light` | 启动页、海报、社交媒体头图 |
| `wengua-mark-gold` / `-ink` / `-cream` / `-black` / `-white` | 只放标志的地方：头像、角标、印章、水印 |
| `wengua-app-icon-*` | App 图标、网页图标 |

## 标准色

| 名称 | 色值 | 用途 |
| --- | --- | --- |
| 玄墨绿 | `#202724` | 主底色；浅底上的标志 |
| 香槟金 | `#c6b18b` | 深底上的标志与文字 |
| 米白 | `#f3ecdd` | 浅底色 |
| 辅助灰（深底 / 浅底） | `#8f8672` / `#6f695c` | 「易学 · 术数」一行 |

## 使用规则

- 四周留白至少等于外框竖笔的宽度 × 2（约标志宽的 1/4）。
- 最小尺寸：单独标志 16 px；横版标志宽不小于 120 px。
- 不改内部三爻（必须是兑：上断、下二实），不旋转、不拉伸、不加描边或阴影，不换颜色以外的标准色。
- 深底用金或米白，浅底用玄墨绿或黑。

## 重新生成

字形取自 App 里的 Noto Serif SC 子集（`apps/mobile/public/fonts/`，SIL OFL 授权）；App 横版的「问卦」用粗体，取自 `brand/fonts/`。

App 横版的比例（2026-12-03 定）：「问卦」用粗体，让字的竖笔和标志的爻一样有分量；字高是标志高的 56%，上下居中；字离标志是标志高的 32%；两字间距是字高的 16%。

```bash
pip install fonttools brotli
python brand/scripts/build_brand.py
node brand/scripts/render_brand.mjs
```

总览图由 `brand/scripts/sheet.html` 截图生成。

## 待办

- 正式启用前查商标：美国 USPTO（图形与 WENGUA 字样），以后进中国大陆再查中国商标网。
- 「问卦」App 现在的图标是乾卦双环（`apps/mobile/scripts/build-app-icon.py`），是否换成本标志由用户决定。
