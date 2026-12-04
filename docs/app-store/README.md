# App Store 上架素材（iOS 1.0，2026-12-04）

- 文案：[LISTING.md](LISTING.md)，含中英名称、副标题、推广文本、描述、关键词、网址、分级与类别建议、审核备注、订阅说明。字符数用 `python3 docs/app-store/tools/count.py` 校验。
- 截图：`screenshots/{zh,en}/{iphone,ipad}/`，共 24 张 PNG（RGB，不带透明通道）。上传时按文件名顺序拖入。
  - `zh/` 传简体中文页，`en/` 传 English (U.S.) 页。
  - 旧的 7 张 iPhone 截图在 `../app-store-screenshots/`。那一套是黑底，含旧的「财运」字样和旧价格说明，本版取代它。内购审核截图仍用其中的 `iap-review/paywall.jpg`。

## 尺寸

| 目录 | App Store Connect 栏位 | 像素 | 由来 |
| --- | --- | --- | --- |
| `*/iphone/` | iPhone 6.9 英寸显示屏 | 1320 × 2868（竖） | 440 × 956 视口 × 3 倍 |
| `*/ipad/` | iPad 13 英寸显示屏 | 2064 × 2752（竖） | 1032 × 1376 视口 × 2 倍 |

其他尺寸（6.5 寸、12.9 寸等）App Store Connect 会按这两种自动缩放，不用另传。工程目前同时支持 iPhone 与 iPad（Targeted Device Family = 1,2），所以 iPad 截图必传。

## 每张的用途

| 文件 | 中文标题 / 副句 | 英文标题 / 副句 | 画面 |
| --- | --- | --- | --- |
| `01-home.png` | 心有所问，起一卦 / 依《梅花易数》古法起卦，按体用断事 | Ask what is on your mind / Cast with the classic Plum Blossom method | 首页：开始问卦、今日一卦、今日黄历（英文界面没有黄历小卡） |
| `02-ask.png` | 一事一问，问得具体 / 事业、感情、寻人寻宠，十一个具体问题 | One matter, one question / Career, love, and the lost and missing | 选问项：展开「感情姻缘」。画面从「感情姻缘」一行起截，不出现财运；「谈婚论嫁」显示「即将上线」，只占一行 |
| `03-confirm.png` | 先立问，再起卦 / 年月日时起卦，也可用数字、声音、方位 | Set the question, then cast / By the hour, or by numbers, sounds and directions | 确认所问：起卦时辰，以及这一卦给什么（简断、详断、应期） |
| `04-reading.png` | 一盘一篇断语 / 每个问题 4,608 种盘面，逐篇写成、逐篇审读 | A reading for every chart / 4,608 charts per question, each written and reviewed | 卦笺：本卦、互卦、变卦，简断与详断开头 |
| `05-timing.png` | 应期参考，推到日子 / 按起卦日推算，写明何事、是吉是凶 | Timing, down to the day / Worked out from the day you cast, for reference | 应期参考：12月6–7日前后（吉）与「到应期那天提醒我」 |
| `06-almanac.png` | 黄历择日，一眼看吉日 / 依许真君《玉匣记》，十四件事分别择日 | Find the good days / Day selection from the Yu Xia Ji almanac | 黄历：选「搬家入宅」，本月 3 个吉日标在日历上（iPad 另有当日宜忌卡） |

所有画面用的是同一卦：2026-12-04 上午 9:30（美东）起「感情姻缘 › 恋爱发展」，得火天大有初九动。这是真实的逐月稿断语，结论为「自身虽弱，结局有人接住」。账号是开发服务器的假账号，界面里没有个人信息，也没有调试信息。

## 重新生成

界面改了要重截时，按下面三步做。

1. 在 `apps/mobile` 起开发服务器，见 `apps/mobile/scripts/store-screenshots/README.md`：要有假账号服务、会员、整篇断语和逐月稿覆盖层，端口 5190。
2. 截原始画面。在一个空的临时目录里运行，每种语言、每种设备各跑一次：

   ```bash
   node <仓库>/docs/app-store/tools/capture.cjs zh phone raw-zh-phone
   node <仓库>/docs/app-store/tools/capture.cjs en phone raw-en-phone
   node <仓库>/docs/app-store/tools/capture.cjs zh ipad raw-zh-ipad
   node <仓库>/docs/app-store/tools/capture.cjs en ipad raw-en-ipad
   ```

   - App 按原生 iOS 模式打开：用 iPhone/iPad 的 UA，预留顶部安全区，日间主题，年度会员。
   - 时钟固定在 2026-12-04 09:30（美东）。
3. 合成营销图：`node <仓库>/docs/app-store/tools/compose.cjs <仓库>/docs/app-store/screenshots`（在第 2 步的目录里运行）。
   - 纸色 `#f6f1e4`、朱红 `#ac5145`、墨色 `#17252a`。
   - 标题用 `apps/mobile/public/fonts/wengua-serif-heading.woff2`（思源宋体 SemiBold 子集），副句用正文子集。
   - 合成后用 Python 转成 RGB 并校验尺寸，见下方「尺寸校验」。

**英文截图的一处临时处理**：英文界面的确认页里，「Answer / Reading / Timing」三个标签挤在 40px 宽的栏里，会折成「Ans wer」。`capture.cjs` 只在截英文图时临时加宽这一栏。送审前应在 App 里把这个排版修掉（`apps/mobile/src/today.css` 的 `.confirm-get li`），修好后删掉 `capture.cjs` 里这一行再重截，保证截图与 App 一致。

## 尺寸校验

```bash
python3 - <<'EOF'
from PIL import Image; import glob
for f in sorted(glob.glob('docs/app-store/screenshots/*/*/*.png')):
    im = Image.open(f); want = (1320, 2868) if '/iphone/' in f else (2064, 2752)
    assert im.size == want and im.mode == 'RGB', (f, im.size, im.mode)
print('ok')
EOF
```

2026-12-04 校验结果：24 张全部为指定尺寸、RGB。
