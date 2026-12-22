# 问卦 · App Store 商店文案（iOS 1.0，2026-12-04 版）

填在 App Store Connect → 问卦 · 梅花易数 → iOS App 1.0。主要语言简体中文，英文（English (U.S.)）在「本地化」里另加。截图见 [screenshots/](screenshots/) 与 [README.md](README.md)。

本版取代 [../APP_STORE_LISTING.md](../APP_STORE_LISTING.md)（12-01/12-03 稿）。改动如下：
- 上线问项按 12-04 用户定的十项写：财运、失联寻人本次不上，文案都不提。十项均经创始人逐篇审定。
- 两个订阅都改为「前 3 天免费试用」，原月度「首月 $4.99」已停用。
- 年度会员每天 5 卦，月度每天 3 卦。
- 不做 iPad（2026-12-04 用户定），工程改为仅 iPhone（`TARGETED_DEVICE_FAMILY = 1`），只传 iPhone 截图。

字符数按 App Store Connect 的算法（一个汉字、一个字母、一个标点各算 1）标在每个字段后面，校验脚本见文末。

**写法约束**
- 不写准确率、灵验、必中，也不保证结果。
- 不构成医疗、投资、法律建议。健康类只是古籍参考。
- 不写财运、模型名、内部定稿日期、稿件版本、源文件路径。
- 价格与 `apps/mobile/src/domain/membership.ts` 和 App Store Connect 一致：单次 $1.99；5 次 $7.99；月度 $14.99，每天 3 卦；年度 $69.99，每天 5 卦；两个订阅都先免费试用 3 天。

---

## 一、简体中文

### App 名称（9 / 30）

```
问卦 · 梅花易数
```

（已在 App Store Connect 建好，不改。）

### 副标题（13 / 30）

```
梅花易数起卦，一盘一篇断语
```

> 若想更短可用「梅花易数起卦，古籍断语」（11）。

### 推广文本 Promotional Text（77 / 170）

```
十个具体问题已上线：面试、跳槽、晋升、职场，恋爱、复合、桃花、表白、婚后，走失的宠物。每个问题按六十四卦、六个动爻、十二个月令逐篇写成断语，逐篇人工审读。
```

推广文本以后可随时改，不用重新送审。

### 描述 Description（1,195 / 4,000）

```
问卦依《梅花易数》古法断事。立一个具体的问题，起一卦，读一篇专为这一盘写的断语。

【一事一问，问得具体】
首批开放十个具体问题：
· 事业：这次面试能过吗、该不该跳槽、能不能升上去、眼下职场稳不稳；
· 感情：恋爱能否确定关系、能否复合、近期有没有新桃花、该不该表白、婚后的日子；
· 寻找：走失的宠物能否找回。
其他问题会在古籍考据写定后逐项上线。同一件事七天内再问，会先提醒你——初筮告，再三渎。

【一盘一篇断语】
同一个问题，按六十四卦、六个动爻、十二个月令分别成篇，每个问题 4,608 种盘面都有对应的完整断语，不是一卦一句的通用解释。每一篇都经人工逐篇审读，通过后才上线。

【简断与详断】
简断先给结论：成还是不成、卡在哪里。详断按体用生克与月令旺衰，讲清开局、过程、结局和该怎么准备。引用的《周易》经传与历代注疏放在依据里，可以对照原典核查。

【应期参考】
需要看时间的问题，从起卦那天推出参考窗口，换算成具体日期，写明那几天应的是什么事、是吉是凶；可以设提醒，到那天再回来看。

【古法起卦】
默认以起卦时刻的年月日时起卦，也可用数字、声音、字数、方位、尺寸等《梅花易数》起卦法；本卦、互卦、变卦与动爻一目了然。

【黄历择日】
每天的宜忌依许真君《玉匣记》推算：建除、二十八宿、九星、彭祖百忌，每一条都附原文出处。会员可从搬家、开业、婚嫁、出行等十四件事中选一件，日历上标出本月宜办的日子。

【问事录与藏经阁】
起过的卦都记在问事录里，随账号保存，可以写笔记、日后回访，对照实际结果。藏经阁收录六十四卦卦辞、爻辞与《梅花易数》原文，随时翻阅。

会员与解锁
· 免费：每天起卦一次，看简断；每天的黄历宜忌。
· 月度会员 $14.99/月：每天起卦三次，断语全文与应期，黄历择日与原文依据。
· 年度会员 $69.99/年：每天起卦五次，含月度会员全部内容。
· 两种会员都先免费试用 3 天，试用期内随时取消不扣费；每个 Apple 账户限一次。
· 也可单次解锁一卦（$1.99），或购买 5 次解锁包（$7.99，不会过期）。
· 以前起过的卦随时可以打开复盘，不计次数。

订阅会自动续期：试用结束或当期结束前 24 小时内未取消，将按所选方案价格自动续订并从 Apple 账户扣款。可随时在 iPhone「设置 › Apple 账户 › 订阅」中管理或取消。

说明：问卦是学习传统文化的工具。断语依古籍推演，供学习与参考，不保证现实结果，也不构成医疗、法律、投资或其他专业建议。如遇人员失联或安全问题，请先报警（911）。

使用条款（EULA）：https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
隐私政策：https://wengualabs.com/privacy
```

### 关键词 Keywords（50 / 100）

```
易经,周易,占卜,算卦,六十四卦,卦象,起卦,解卦,八卦,黄历,择日,国学,邵雍,面试,感情,寻宠物
```

规则：用逗号分隔、不加空格；不重复名称里已有的「问卦」「梅花易数」；不放「财运」。

### 此版本新增内容 What's New（8 / 4,000）

首版可以不填，Connect 要求时再填。

```
问卦第一版上线。
```

### 网址

| 栏目 | 网址 | 仓库里的页面 |
| --- | --- | --- |
| 技术支持网址 Support URL | `https://wengualabs.com/support` | `site/public/support.html` |
| 营销网址 Marketing URL（可选） | `https://wengualabs.com` | `apps/mobile/src/ui/WebWelcome.tsx` |
| 隐私政策网址 Privacy Policy URL | `https://wengualabs.com/privacy` | `site/public/privacy.html`（与 App 内 `apps/mobile/public/legal/privacy.html` 同一份） |
| 使用条款（在描述末尾写明） | `https://www.apple.com/legal/internet-services/itunes/dev/stdeula/` | Apple 标准 EULA，App 内付费页也链这里（`VITE_TERMS_URL` 默认值） |

### 版权 Copyright

```
2026 Wengua Labs LLC
```

（请确认署名，见文末「待你补充」。）

---

## 二、English (U.S.)

App 界面可切英文；断语正文为中文原稿，英文界面下附机器翻译（可一键看原文），黄历只有中文。描述里写明，免得英文用户下载后失望。上架前须在 Cloudflare 设好 GOOGLE_TRANSLATE_KEY，否则英文用户看到的仍是中文。

### Name（21 / 30）

```
Wengua · Meihua Yishu
```

### Subtitle（29 / 30）

```
Plum Blossom I Ching readings
```

### Promotional Text（157 / 170）

```
Ten questions are live: interviews, job moves, promotion, love, reconciliation, a lost pet and more. Each is written out chart by chart and reviewed by hand.
```

### Description（3,541 / 4,000）

```
Wengua reads a matter the way the classic Meihua Yishu (Plum Blossom Numerology) does. Pick one clear question, cast a hexagram, and read a judgment written for that exact chart.

The menus can be shown in English. The readings are written in Simplified Chinese; in English they come with a machine translation, and the original is one tap away. The almanac is in Chinese.

ONE MATTER, ONE QUESTION
Ten questions open first:
• Work: will this interview go through, should I change jobs, will I be promoted, how secure is my job.
• Love: will we become a couple, can we get back together, is someone new coming, should I say how I feel, our married life.
• Finding: will my lost pet come home.
More questions open one by one as their sources are finished. Ask the same thing again within seven days and the app reminds you first.

ONE CHART, ONE READING
Each question is written out for 64 hexagrams, 6 moving lines and 12 months: 4,608 charts, each with its own full reading rather than a one-line meaning per hexagram. Every reading is reviewed by hand before it goes live.

IN SHORT, AND IN FULL
The short reading gives the answer first: does it work out, and where does it get stuck. The full reading sets out the start, the middle and the end from the relation of body and use (ti and yong) and the strength of the month. Quotations from the Book of Changes and its classical commentaries are shown with their sources.

TIMING FOR REFERENCE
Where timing matters, the reading works out windows from the day you cast and turns them into dates, saying what to watch for and whether it is favourable. Set a reminder and come back on the day.

CAST THE CLASSIC WAY
Cast by the year, month, day and hour, or by numbers, sounds, characters, directions or measurements, as the Meihua Yishu teaches. The primary, nuclear and changed hexagrams and the moving line are laid out at a glance.

ALMANAC
Each day's dos and don'ts, worked out from the Yu Xia Ji almanac, with the source text for every verdict. Members pick one of fourteen occasions, from moving house and opening a business to weddings and travel, and see the month's good days marked on the calendar.

JOURNAL AND LIBRARY
Every cast is kept with your account in the journal, with notes and follow-ups, so you can compare it with what happened. The library holds all 64 hexagrams with their judgments and line texts, and the Meihua Yishu itself.

MEMBERSHIP
• Free: one cast a day with the short reading, and the daily almanac.
• Monthly, $14.99/month: three casts a day, full readings with timing, almanac day selection with sources.
• Yearly, $69.99/year: five casts a day, and everything in the monthly plan.
• Both plans start with a 3-day free trial; cancel during the trial and nothing is charged. One trial per Apple Account.
• Or unlock a single reading for $1.99, or a pack of 5 for $7.99 (never expires).
• Opening a past cast again is always free.

Subscriptions renew automatically and are charged to your Apple Account unless cancelled at least 24 hours before the trial or current period ends. Manage or cancel them any time in Settings › Apple Account › Subscriptions.

Wengua is a tool for learning a traditional practice. Readings follow the classical texts for study and reference; they do not guarantee outcomes and are not medical, legal, financial or other professional advice. If someone is missing or in danger, call 911 first.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://wengualabs.com/privacy
```

### Keywords（98 / 100）

```
i ching,yijing,zhouyi,divination,hexagram,oracle,plum blossom,almanac,huangli,chinese,taoist,tarot
```

> 想求稳可以把 `tarot` 换成 `daoist`：tarot 是竞品类词，Apple 一般允许描述性的类别词，但个别审核员会挑。

### What's New（14 / 4,000）

```
First release.
```

---

## 三、年龄分级问卷建议（App 信息 → 年龄分级）

| 问题 | 建议填写 | 理由 |
| --- | --- | --- |
| 卡通或幻想暴力、真实暴力、长时间血腥 | 无 None | 没有 |
| 色情或裸露、成人或性暗示主题 | 无 None | 没有 |
| 亵渎或粗俗幽默 | 无 None | 没有 |
| 酒精、烟草或毒品 | 无 None | 没有 |
| 惊悚／恐怖主题 | 无 None | 没有 |
| 模拟赌博 Simulated Gambling | 无 None | 起卦不是押注、不涉及奖金或筹码 |
| 赌博（真钱） | 否 No | 没有 |
| 医疗／治疗信息 Medical/Treatment Information | 无 None | 健康类只给古籍原文参考，明确写不是医疗建议，也不起卦预测 |
| 竞赛 Contests | 否 No | 没有 |
| 不受限制的网页访问 Unrestricted Web Access | 否 No | App 只打开自己的官网与 Apple 条款链接，没有内置浏览器 |
| 用户生成内容 / 社交互动 | 否 No | 笔记只存在本人账号里，别人看不到；分享卦签是系统分享面板，不是平台内社交 |
| 消息与聊天 | 否 No | 没有 |
| 广告 | 否 No | 没有 |

预期结果：**4+**。2025 年起的新问卷里，如出现「Guidance / Advice（建议类内容）」一项，选「不经常 / 轻微」（Infrequent/Mild），这样分级通常仍是 4+；不能选「Frequent」。

## 四、类别建议

- **主类别：生活（Lifestyle）**。问卦是帮人对日常的事（面试、感情、搬家择日）作传统文化参考的工具，和占星、黄历类 App 的通常归类一致。归「生活」也避免被当作「娱乐／游戏」，审核时更容易说明是传统文化学习工具而不是随机抽签。
- **副类别：参考（Reference）**。藏经阁的六十四卦原文、《梅花易数》原文和黄历宜忌原文都是可查的古籍资料。归「参考」能体现「依据可查」，也和描述里的「供学习与参考」口径一致。
- 不建议选「娱乐」：会削弱「逐篇写成、依据可查」的定位。不建议选「健康健美」或「医疗」：会招来医疗类审核要求。

---

## 五、给审核员的备注 App Review Information → Notes（英文，直接粘贴；2,592 / 4,000）

登录信息一栏：

| 栏目 | 填写 |
| --- | --- |
| 需要登录 Sign-in required | 勾选 |
| 用户名 User name | （待你填：一个专给审核用的测试账号邮箱；若只让审核员用「通过 Apple 登录」，这栏可留空并在备注说明） |
| 密码 Password | **不写进任何文件**，只在 App Store Connect 页面里直接输入 |

联系人：姓名、电话、邮箱（support@wengualabs.com）在 App Store Connect 页面填。电话不写进仓库。

```
ABOUT THE APP
Wengua is a tool for learning Meihua Yishu (Plum Blossom Numerology), a traditional Chinese method of reading the I Ching. The readings are traditional-culture reference material for study and reflection. They do not predict real-world outcomes, give no guarantees, and are not medical, legal or financial advice; the app says so under every reading.

SIGN-IN
Casting needs an account: each cast's reading is fetched from our server and counted against that account's daily allowance and purchases, and casts are kept with the account. Please use Sign in with Apple (Google and an email code also work). The almanac and the library of classical texts can be read without casting.

HOW TO TRY IT
1. Tap 开始问卦 (Begin) on the home screen.
2. Choose a topic, for example 感情姻缘 (Love) > 恋爱发展 (Dating & relationship growth), then 确认，进入起卦 (Confirm and cast).
3. The reading opens: the short answer (简断), the full reading (详断) and, where it applies, reference dates (应期).
4. The almanac tab (黄历): choose an occasion such as 搬家入宅 (moving house) to see the month's good days.
Entries marked 即将上线 (coming soon) are not available yet and cannot be tapped; the server returns no reading for them.
The menus can be switched to English in Settings. Readings are written in Chinese; with English chosen, each reading also shows a machine translation (Google Cloud Translation, done on our server) with a link back to the original.

IN-APP PURCHASES
Products: wengua.member.monthly and wengua.member.yearly (auto-renewable, one subscription group, each with a 3-day free trial), wengua.reading.single and wengua.reading.pack5 (consumable). Please test with a sandbox account.
- After a cast, a free account sees the short reading; the full reading offers the plans.
- Menu (top right) > 我的 (Me) > membership card.
- Almanac: choosing an occasion is a member feature and opens the plans.
"Restore Purchases" (恢复购买) is on the plans page.

WHERE THE CONTENT COMES FROM (Guideline 4.3)
Readings are not generated at the moment of use and the app is not a chatbot. For each question a separate reading was written in advance for every chart: 64 hexagrams x 6 moving lines x 12 months = 4,608 readings per question. Each was checked against the classical sources and reviewed by a person before release. When you cast, the app fetches the one reading written for that chart. The daily almanac is computed on our server from the Yu Xia Ji almanac and quotes its text.

OTHER NOTES
- Health topics open reference passages from the classics only; they do not cast or predict.
- The missing-person question is not in this release; the 现实寻人线索 entry gives only real-world help (911, NCMEC).
- Deleting the account: Menu (top right) > 我的 (Me) > settings (账号、外观、历法) > 删除账号 (Delete account).
```

（关于「断语怎么写成的」：上一版备注写了自研模型与训练细节。这一版按本次约束不写模型，只写「事先逐篇写成、核对古籍、人工审读」。如果你希望审核员看到完整流程，可以把 [../APP_STORE_LISTING.md](../APP_STORE_LISTING.md) 里那一段贴回来。）

---

## 六、订阅相关的必填说明（核对清单）

Apple 审核规则 3.1.2 对自动续期订阅有以下要求：

- [x] **App 内付费页**写明订阅名称、时长、价格、每期内容（每天几卦），以及试用期后自动扣款与续订。见 `i18n.ts` 中的 `memberTrial` 等文案。
- [x] **App 内付费页**有使用条款（EULA）和隐私政策的可点链接（`cloud.ts` 的 `terms`、`privacy`）。
- [x] **商店描述末尾**写使用条款与隐私政策链接，见上面中英描述最后两行。
- [x] **App Store Connect → App 信息**：隐私政策网址填 `https://wengualabs.com/privacy`。
- [ ] **App Store Connect → App 信息 → 许可协议**：保持「Apple 标准许可协议」。如以后改用自写条款，要同时改描述里的链接和 `VITE_TERMS_URL`。
- [x] 有「恢复购买」入口。
- [x] App 内能删除账号（审核规则 5.1.1(v)）。
- [ ] 两个订阅的「推介促销 → 免费 3 天」在 App Store Connect 里已建好（12-04）。送审前在 TestFlight 沙盒里确认付费页显示「3 天免费试用」，试用结束按 $14.99 / $69.99 续费。
- [ ] 订阅群组和四个商品随 1.0 一起提交，状态要是 Ready to Submit。

续期说明的标准句（已放进描述里）：
- 中文：订阅会自动续期：试用结束或当期结束前 24 小时内未取消，将按所选方案价格自动续订并从 Apple 账户扣款。可随时在「设置 › Apple 账户 › 订阅」中管理或取消。
- 英文：Subscriptions renew automatically and are charged to your Apple Account unless cancelled at least 24 hours before the trial or current period ends. Manage or cancel them any time in Settings › Apple Account › Subscriptions.

---

## 待你补充

1. **测试账号**：要不要给审核员一个现成账号（邮箱 + 密码）。密码只在 App Store Connect 页面里填，不进仓库。也可以只写「请用通过 Apple 登录」。
2. **审核联系人电话**：在 App Store Connect 页面填，不进仓库。
3. **版权署名**：是否就用 `2026 Wengua Labs LLC`。
4. **副标题二选一**：「梅花易数起卦，一盘一篇断语」（13）或「梅花易数起卦，古籍断语」（11）。
5. **英文关键词里的 `tarot`** 要不要换成 `daoist`。
6. **iPad**：已定不做，工程仅 iPhone，不传 iPad 截图。Apple 仍可能在 iPad 上以 iPhone 兼容模式打开测试，那时显示的就是 iPhone 版画面。

## 字符数校验

```bash
python3 docs/app-store/tools/count.py
```

逐字段打印 App Store Connect 口径的字符数（一个字符算 1）。
