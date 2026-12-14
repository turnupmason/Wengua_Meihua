# 问卦 · App Store 商店文案（iOS 1.0）

2026-12-01 起草，填在 App Store Connect → 问卦 · 梅花易数 → iOS App 1.0 → Product Page Information。主要语言简体中文；英文版（English (U.S.)）在「本地化」里另加，文案见文末（2026-12-03 写）。截图见 [app-store-screenshots/](app-store-screenshots/)。

写法约束：不写健康问事（审核规则 1.4.1 医疗类风险），不写准确率、不保证预测结果；会员价格与 `apps/mobile/src/domain/membership.ts` 一致；订阅说明、使用条款和隐私政策链接放在描述末尾（自动续期订阅的要求）。

## 简体中文

**名称**（30 字以内，已定）：问卦 · 梅花易数

**副标题**（30 字以内，在 App 信息页填）：

```
梅花易数起卦，古籍断语
```

**宣传文本 Promotional Text**（170 字以内，以后可随时改，不用重新审核）：

```
不是一卦一句的通用解释：每个问题按六十四卦、六个动爻、十二个月令逐篇写成断语，逐篇人工审核。结论明确，依据可查，应期算到具体日期。
```

**描述 Description**（2026-12-01 第二版：突出断语；起卦一段按现在的宣纸版 App 写，`PAPER = true`，没有道观和神像）：

```
问卦依《梅花易数》古法断事。立一个具体的问题，起一卦，得到一篇专为这一盘写的断语。

【一盘一篇】
同一个问题，按六十四卦、六个动爻、十二个月令分别成篇。每个问题 4,608 种盘面，都有对应的完整断语，不是一卦一句的通用解释。每一篇都经人工逐篇审读，通过后才上线。

【结论明确】
先按体用生克定成败，再按月令旺衰定轻重。能不能成、在什么条件下成、卡在哪一步，直接说清楚；开局、过程、结局分开讲。

【依据可查】
断法规则用《梅花易数》原书卦例回测过。专业依据放在详情里，引用的《周易》经传与历代注疏逐字对照原典，可以一条条核对。

【应期算到日子】
需要看时间的问题，按起卦当天推出应期，换算成具体日期，并写明那天应的是什么事、是吉是凶。

【问得具体】
事业、财运、感情、寻人寻物等门类，每类都拆成具体问题：面试能不能过、该不该跳槽、走失的宠物能不能找回……一事一问；同一件事七天内再问，会先提醒你——初筮告，再三渎。

【古法起卦】
选好问题，默认以起卦时刻的年月日时起卦，也可以用物数、声音、字数、方位、尺寸等《梅花易数》起卦法；本卦、互卦、变卦与动爻一目了然。

【黄历择日】
每天的宜忌依许真君《玉匣记》推算：建除、二十八宿、九星、彭祖百忌一目了然。会员可选一件事，从搬家、开业到婚嫁共十四件，日历上标出本月吉日，每一条宜忌都附原文出处。

【藏经阁与问事记录】
六十四卦卦辞、爻辞与《梅花易数》原文随时翻阅；起过的卦都有记录，日后可以回看，对照实际结果。

会员与解锁
· 免费：每天起卦一次，看简断；每天的黄历宜忌。
· 会员：断语全文与应期，黄历择日与原文依据。年度 $69.99，每天起卦五次；月度 $14.99（首次订阅首月 $4.99），每天起卦三次。新注册账号送 3 天会员体验（同月度），不用绑卡，到期不扣费。
· 也可以单次解锁一卦（$1.99），或购买 5 次香火包（$7.99，折合每次约 $1.60，不会过期）。
· 以前起过的卦随时可以打开复盘，不计次数。一事不二占，无事不乱占。

订阅会自动续期。可随时在 iPhone「设置 › Apple 账户 › 订阅」中取消；在当期结束前 24 小时内未取消，将自动续订并扣费。

说明：问卦是传统文化学习工具。断语依古籍推演，供学习与参考，不保证现实结果，也不构成医疗、法律或投资建议。

使用条款（EULA）：https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
隐私政策：https://wengualabs.com/privacy
```

可以写和不能写的：
- 可以写：逐盘成篇（4,608 种盘面）、结论明确、规则用原书卦例回测、引文逐字核对、应期换算到日期。这些都有仓库里的记录可查。
- 不能写：准确率、「灵验」「必中」、保证结果。
- 「登录后在别的手机上回看以前的卦」：服务器已按账号保存起卦记录，但 App 还没有从服务器读回历史的功能（2026-12-01 查过代码），做好之前商店文案不写换机回看。
- 断语来源（2026-12-01 用户说明）：自研易学大模型生成——基础是开源大模型（Qwen 32B 系列，Apache 2.0，可商用），用户用收集整理的二三十部术数古籍（梅花易数、大小六壬、奇门、紫微等，目前只上线梅花）专门训练两个多月（用户说明：远超一般微调，对外不写「微调」），配合自建 SQL 断语库；AI 只做校验，不做生成；最后人工逐篇审核。对外不点名 Qwen。放法：审核备注写完整流程；官网「断语怎么来的」一段写；商店页面只写「依古籍推演，逐篇人工审核」，不提 AI。
- 人工审核：2026-12-01 用户说明，每一篇断语都由用户本人逐篇审读、通过后才上线，可以写「逐篇人工审核」。仓库里各问项的 `independentReview` 等记录未随之改动。
- 「每个问题 4,608 种盘面」只对已写完的问项成立；未写完的问项在 App 里显示「古籍考据编写中」，上架前确认上线的问项都已写满。

**关键词 Keywords**（100 字符以内，逗号分隔、不加空格；名称里已有的「问卦」「梅花易数」不用重复）：

```
易经,周易,占卜,算卦,六十四卦,卦象,起卦,解卦,八卦,国学,传统文化,邵雍,体用,事业,感情,财运
```

**技术支持网址 Support URL**：`https://wengualabs.com/support`

**营销网址 Marketing URL**（可选）：`https://wengualabs.com`

**版权 Copyright**：`2026 Wengua Labs LLC`

**截图**（2026-12-03 已做好）：iPhone 6.9 英寸（1320 × 2868）七张，在 [app-store-screenshots/zh-Hans/](app-store-screenshots/zh-Hans/)，按文件名顺序上传：问一件事得一篇断语（首页）、一事一问（立问）、一盘一篇断语（卦笺）、应期算到具体日子、黄历择日、每一条宜忌都有原文、六十四卦随时翻阅。英文页用 [en-US/](app-store-screenshots/en-US/)（同样的画面，说明文字是英文）。付费页截图（内购商品的「审核截图」，四个商品都可用这一张）：[iap-review/paywall.jpg](app-store-screenshots/iap-review/paywall.jpg)。
截图是网页预览在 iPhone 尺寸下截的，界面与 App 相同（App 里没有的「网站首页」链接与网页购买提示已隐去）；卦笺用的是 12 月 4 日上午 9:30 起「求职录用」得火天大有初爻的真实断语。重截方法见 `apps/mobile/scripts/store-screenshots/README.md`。

## English (U.S.)

App Store Connect → App 信息 / 版本页右上角语言选 English (U.S.) 后填。App 界面只有中文，描述里写明，免得英文用户下载后失望。

**Name**（30 以内）：

```
Wengua · Meihua Yishu
```

**Subtitle**（30 以内）：

```
I Ching readings & almanac
```

**Promotional Text**（170 以内）：

```
Not one generic line per hexagram: every question is written out for 64 hexagrams, 6 moving lines and 12 months, and each reading is reviewed by hand.
```

**Description**：

```
Wengua reads a matter the way the classic Meihua Yishu (Plum Blossom Numerology) does. Pick one clear question, cast a hexagram, and read a judgment written for that exact chart.

The app is in Simplified Chinese.

ONE CHART, ONE READING
Each question is written out for 64 hexagrams, 6 moving lines and 12 months: 4,608 charts, each with its own full reading, not a one-line interpretation per hexagram. Every reading is reviewed by hand before it goes live.

A CLEAR ANSWER
The relation of body and use (ti and yong) decides whether a matter comes through; the strength of the month decides how hard it is. Each reading says whether it works out, on what conditions and where it gets stuck, with the start, the middle and the end set out separately.

SOURCES YOU CAN CHECK
The rules were tested against the worked examples in the original Meihua Yishu. Quotations from the Book of Changes and its classical commentaries are matched word for word against the texts and shown in the details.

TIMING TO THE DAY
Where timing matters, the reading works out the likely days from the day you cast, and says what to watch for on them and whether it is favourable.

SPECIFIC QUESTIONS
Career, wealth, love, and the lost and missing, each split into concrete questions: will this interview go through, should I change jobs, will my lost pet come home. One matter, one question: ask the same thing again within seven days and the app reminds you first.

ALMANAC
Each day's dos and don'ts, worked out from the Yu Xia Ji almanac. Members pick one of fourteen occasions, from moving house to weddings, and see the month's good days marked on the calendar, with the source text for every verdict.

THE CLASSICS AT HAND
All 64 hexagrams with their judgments and line texts, and the Meihua Yishu itself. Every cast is kept, so you can look back and compare it with what happened.

MEMBERSHIP
• Free: one cast a day with the short reading, and the daily almanac.
• Monthly, $14.99 (first month $4.99 for new subscribers): three casts a day, full readings with timing, almanac day selection with sources.
• Yearly, $69.99: five casts a day, and everything in the monthly plan.
• New accounts get 3 days of membership free: no card, nothing renews.
• Or unlock a single reading for $1.99, or buy a 5-reading pack for $7.99 (about $1.60 each, never expires).
• Opening a past cast again is always free.

Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel them any time in Settings › Apple Account › Subscriptions.

Wengua is a tool for learning a traditional practice. Readings follow the classical texts for study and reference; they do not guarantee outcomes and are not medical, legal or financial advice.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://wengualabs.com/privacy
```

**Keywords**（100 以内，逗号分隔、不加空格）：

```
i ching,yijing,zhouyi,divination,hexagram,oracle,plum blossom,almanac,huangli,chinese,fortune,taoist
```

## 审核备注 App Review Information → Notes（英文，2026-12-03 写）

填在版本页最下方「App 审核信息 → 备注」。登录信息一栏：不填演示账号，勾选「需要登录」并在备注里说明用「通过 Apple 登录」。

```
SIGN-IN
Casting a hexagram needs an account: each cast's reading is fetched from our server and counted against that account's daily allowance and purchases, and casts are kept with the account. Please use Sign in with Apple (Google and an email code also work). Every new account automatically gets 3 days of membership, so full readings and the almanac's day selection are available at once without buying anything.

WHERE TO FIND IN-APP PURCHASES
- After a cast, a free account sees the short reading; the full reading offers the plans.
- Menu (top right) > 我的 (Me) > membership card.
- Almanac tab (黄历): choosing an occasion is a member feature and opens the plans.
Products: wengua.member.monthly, wengua.member.yearly (auto-renewable, one group), wengua.reading.single and wengua.reading.pack5 (consumable). Please test with a sandbox account. "Restore Purchases" is on the plans page.

WHERE THE CONTENT COMES FROM (Guideline 4.3)
The readings are not generated at the moment of use and are not a generic chatbot. For each question we wrote a separate reading for every chart in advance: 64 hexagrams x 6 moving lines x 12 months = 4,608 readings per question. They were drafted with our own model, trained on twenty to thirty classical Chinese texts on divination and built on our own library of rules and readings; each reading was then checked automatically against the source texts and reviewed by a person one by one before release. When you cast, the app fetches the one reading written for that chart. The daily almanac is computed on our server from the Yu Xia Ji almanac and cites its text.

OTHER NOTES
- The app's interface is in Simplified Chinese.
- Health topics only open reference material from the classics; they do not cast or predict, and say they are not medical advice.
- The missing-person topic shows 911 and NCMEC contacts before anything else.
- Deleting the account: Menu > 我的 (Me) > 删除账号 (Delete account).
- Wengua is a tool for learning a traditional practice and does not guarantee real-world outcomes.
```

