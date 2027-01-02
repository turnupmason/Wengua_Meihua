# 问卦 · iOS 美国区上架步骤

2026-11-17 定：先上美国 App Store。用公司（LLC）注册开发者账号；Mac 上用 Xcode 打包；登录用「通过 Apple 登录」、Google 和邮箱验证码；会员与充值用 RevenueCat，账号与解锁次数存在 Supabase。

代码已经接好，填上各平台的钥匙就能用。没填钥匙的版本（包括网页预览）照旧全部开放，不出现付费。

标 **【你】** 的步骤要你本人登录各平台操作。每一步拿到的值，按最后的「钥匙对照表」填进去。

---

## 一、Apple 开发者账号【你】

公司已注册。商店里的卖家名会是公司名。

**进度（2026-11-28）**：D-U-N-S 编码和 EIN 都已拿到；Apple ID 已用公司邮箱 developer@wengualabs.com 注册。同日已提交开发者计划注册申请（公司 Wengua Labs LLC），Apple 已收到，正在核实签约权限；核实后会发邮件说明如何付款完成注册。Bundle ID 同日定为 `com.wengualabs.wengua`，代码已改好。

**进度（2026-12-01）**：Apple 开发者账号（公司 Wengua Labs LLC）已正式开通，App Store Connect 可以登录；免费 App 协议已生效，欧盟 DSA 合规已完成。付费 App 协议状态为 New：要先开公司银行账户（户名 Wengua Labs LLC），再填银行与税表。12-01 已在 Capital One 申请 Basic Checking（单一成员 LLC），银行人工核实中，3 个工作日内邮件答复。**12-02 Capital One 公司账户已批准；同日付费 App 协议已提交**：银行账户（Wengua Labs Operating）处理中，W-9 已生效（LLC - Disregarded Entity，用 EIN，Non-Exempt），协议状态 Processing，等苹果审核变 Active。同日：Stripe 已注册（Managed Payments）；App Store Connect 已建四个内购商品（单次 $1.99、5 次香火包 $7.99、年度 $69.99、月度 $14.99 首月 $4.99），状态 Prepare for Submission，随第一版一起送审；claim-purchases、adopt-guest、delete-account 已从 Mac 部署，REVENUECAT_SECRET_KEY 已设。**12-03：付费 App 协议已生效（Active）；`20261202000000_new_account_trial.sql` 已在 SQL Editor 运行（新注册送 3 天会员已生效）。** **12-03：RevenueCat 已连好（第四节），公开密钥已内置；四个内购商品的中英名称描述、审核截图与备注已补齐。** 待办：在 Mac 上打包（第八节）；阿灵顿县居家经营许可与营业执照。开户期间可以先做第二、三节（App ID、建 App、内购商品、.p8 钥匙）。

1. ~~**等 D-U-N-S 编码**~~（已完成）。编码刚下来的 1–2 个工作日内，Apple 可能还查不到。可以先在 [Apple 的 D-U-N-S 查询页](https://developer.apple.com/enroll/duns-lookup/)查一下：查得到，就记下那里显示的公司名和地址，注册时照抄；查不到，过一两天再试。
2. **同时准备好**：
   - ~~**EIN（美国税号）**~~（已有）：在 [IRS 网站](https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online)在线申请，当场拿到；填 W-9 税表要用。
   - **公司官网**：Apple 要求填一个属于公司的网站（域名最好和公司名对得上，比如 `wengualabs.com`）。隐私政策和技术支持页可以放在同一个站上（见第七步）。
   - **公司域名邮箱**：比如 `support@wengualabs.com`。Apple 审核公司账号时常用它确认你代表公司，客服邮箱也用它。
   - **公司电话**：Apple 可能会打来核实身份。
3. **注册开发者账号**：打开 <https://developer.apple.com/programs/enroll/>，用 developer@wengualabs.com 这个 Apple ID 登录，选 **Organization（公司）**。
   - Apple ID 要先开**双重认证**，并绑定你本人能接的手机号；账户里的姓名填你本人的真实姓名（不是公司名）。
   - 填 D-U-N-S 编码和公司法定名称，**与邓白氏记录完全一致**（包括 "LLC"、标点和地址写法）。名称或地址对不上是被卡住最常见的原因；不一致就先去邓白氏改，不要在 Apple 这边硬填。
   - 你的身份写法定代表人（Owner / Member），说明你有权代表公司签协议；工作邮箱填 developer@wengualabs.com，网站填 `https://wengualabs.com`（域名一致，Apple 核实更顺）。
   - 付 $99/年。Apple 核实一般 2–7 天，可能打电话确认，请留意陌生来电和这个邮箱。
   - 这个 Apple ID 会成为账号的「账户持有人（Account Holder）」，以后签协议、续费都要它。只做开发不用把它借给别人：账号开通后在 App Store Connect → 用户与访问里给其他人另开账号就行。
4. 开通后进 [App Store Connect](https://appstoreconnect.apple.com) → **业务（Business）**：签署 **付费 App 协议（Paid Apps Agreement）**，填公司银行账户和 W-9（用 EIN）。
   - **不签这份协议，内购在沙盒里也拿不到商品**，所以开通后要最先做。

> 等 D-U-N-S 和 Apple 审核的这段时间，可以先做：第七步（发布官网，Apple 注册时要填）、第五步（Supabase）、第六步（Google 登录）。RevenueCat 可以先建项目，App Store 那部分要等 Apple 账号。第二、三步（App ID、建 App、内购商品）要等 Apple 账号开通。

## 二、App ID 与商店里的 App【你】

**进度（2026-12-01）**：团队 Wengua Labs LLC，Team ID `MQCLK7GGD2`（Xcode 签名选这个团队）。App ID 已登记：Description `Wengua`，Bundle ID `com.wengualabs.wengua`（Explicit），已开 Sign In with Apple。App Store Connect 已建 App「问卦 · 梅花易数」（开发者名称 Wengua Labs，填后不可改；主要语言简体中文；SKU `wengua-ios`）。销售范围只选美国，不上中国大陆（大陆要求安全评估报告）。Sign in with Apple 提示里的 Service ID、Key、Email Sources 是网页版 Apple 登录和隐藏邮箱转发才要，App 原生登录暂不需要。

1. [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list) → Identifiers → **+** → App IDs → App。
   - Bundle ID 填 `com.wengualabs.wengua`（2026-11-28 定，代码里已用这个；**第一次上传后不能再改**）。
   - Capabilities 勾上 **Sign In with Apple**（In-App Purchase 默认就有）。
2. App Store Connect → 我的 App → **+ 新建 App**。
   - 平台 iOS；名称 **问卦 · 梅花易数**（商店内名称须唯一，若被占可用「问卦 Wengua」）。
   - 主要语言选 **简体中文** 或 **English (U.S.)**，另一种在「本地化」里补上。
   - Bundle ID 选上一步的；SKU 随便填一个，比如 `wengua-ios`。

## 三、内购商品（App Store Connect → 你的 App → 营利）【你】

商品 ID 必须和下面**一字不差**（代码按这些 ID 购买）：

| 类型 | 商品 ID | 价格 | 说明 |
| --- | --- | --- | --- |
| 消耗型 Consumable | `wengua.reading.single` | $1.99 | 单次解锁本卦断语 |
| 消耗型 Consumable | `wengua.reading.pack5` | $7.99 | 5 次香火包（折合每次约 $1.60，随用随开，不过期） |
| 自动续期订阅 | `wengua.member.monthly` | $14.99 / 1 个月 | 月度会员，每天三卦（前 3 天免费试用） |
| 自动续期订阅 | `wengua.member.yearly` | $69.99 / 1 年 | 年度会员，每天五卦（前 3 天免费试用） |

- 两个订阅放进同一个**订阅群组**（比如「会员 Membership」），年度排在上面（级别 1）。
- 推介促销（Introductory Offer，2026-12-04 用户定：「年度会员跟月度会员，都是先给 3 天免费用，随时可以结束的，3 天后再扣款」；既然有 3 天试用，就没有首月优惠）：
  - **年度、月度都一样**：**Free（免费试用）→ 3 Days**，所有地区，无结束日期；试用期内取消不扣款，3 天后按原价扣款并自动续费。
  - 原月度「随用随付 $4.99 首月」（12-02 起）已停用：同一订阅同一地区的推介促销日期不能重叠，先结束旧的，再从次日起建免费试用。
  - 两个方案在同一订阅组，同一 Apple 账户只能试用一次（App 内写明「每个 Apple 账户限一次」）。
  - 网页端（Stripe）在 RevenueCat → Product catalog → Products 里给两个网页商品各设 3 天试用。
  - **12-04 已完成**：App Store Connect 两个订阅的 3 天免费试用已建好（月度旧的 $4.99 首月已停用），RevenueCat 网页商品的 3 天试用已设好。
  - 「新账号送 3 天会员」不是苹果的试用，由我们服务器发放（`supabase/migrations/20261202000000_new_account_trial.sql`，在 SQL Editor 运行一次），不用绑卡、不会扣费。
- 每个商品都要填中英文显示名称和描述，并上传一张**审核截图**（付费页截图即可，可以用网页预览截一张）。
- 用户与访问 → **集成 → App 内购买项目**：生成一把 **In-App Purchase Key（.p8）**，记下 Key ID 和 Issuer ID（给 RevenueCat 用）。
- 用户与访问 → **沙盒 → 测试员**：加一个沙盒测试账号（用一个没注册过 Apple ID 的邮箱），用来在 TestFlight 里试购买，不扣真钱。

## 四、RevenueCat（核对购买）【你】

**进度（2026-12-03）**：已完成。.p8 内购密钥已上传（凭证有效）；四个商品手动建好（标识符与代码一致）；权益 `member` 已建，只挂月度、年度；App Store 公开密钥 `appl_fEhgGZQVzMSGNyQrhBERqRdYMPC` 已写进 `apps/mobile/src/services/cloud.ts` 作默认值，Mac 上的 `.env` 不用再填这一项。没配 App Store Connect API 密钥，所以「导入」用不了、商品状态从苹果同步得慢，不影响购买。商品显示 Missing Metadata：要在 App Store Connect 给四个商品补审核截图（`docs/app-store-screenshots/iap-review/paywall.jpg`）、审核备注、英文本地化，给订阅群组补英文显示名称，变成 Ready to Submit 才能在 TestFlight 里取到价格。（12-03 用户已补齐。）

**进度（2026-12-01）**：账号刚注册。连 App Store 的部分（上传 .p8、导入商品）要等 Apple 开发者账号开通；Secret key 选 v1（`claim-purchases` 调的是 v1 接口）。

1. 注册 <https://app.revenuecat.com>，新建 Project「问卦」，添加 **App Store** 应用。
   - Bundle ID 填 `com.wengualabs.wengua`；上传上一步的 .p8 和 Key ID、Issuer ID。
2. **Products**：导入上面 4 个商品。
3. **Entitlements**：新建一个，标识符必须是 **`member`**，把 `wengua.member.monthly` 和 `wengua.member.yearly` 挂进去。消耗型不挂。
4. **API keys**：
   - App Store 的 **Public key**（`appl_` 开头）→ 填到 `VITE_REVENUECAT_IOS_KEY`。
   - 新建一把 **Secret key**（v1，`sk_` 开头）→ 只放进 Supabase 的密钥（第五步），**不要放进 App 里**。

## 五、Supabase（账号与解锁次数）【你】

**进度（2026-11-30 核对）**：第 1、2、4、5 项已完成，五张表都在。第 3 项登录方式已设好：Email、Google（Web 与 iOS 两个 Client ID 用逗号分隔，Skip nonce checks 已开）、Apple（Client IDs `com.wengualabs.wengua`）均已打开，游客登录已开。还剩：第 6 项部署三个后台函数（等 RevenueCat 的 Secret key），以及上线前调高发信上限。暂不开 captcha：App 的游客登录没接人机验证，开了会登录失败。

1. 注册 <https://supabase.com>，新建 Project，区域选 **East US**。
   - Project Settings → API：记下 **Project URL** 和 **anon public key**。
2. **建表**：SQL Editor 里粘贴并运行 [`apps/mobile/supabase/migrations/20261117000000_credits.sql`](../apps/mobile/supabase/migrations/20261117000000_credits.sql)。
3. **Authentication → Providers**：
   - **Apple**：打开；Client IDs 填 `com.wengualabs.wengua`。App 里是原生登录，不用填 Secret Key。
   - **Google**：打开；Client ID 填 Google 的 **Web** 客户端 ID 和 **iOS** 客户端 ID（用逗号隔开），Client Secret 填 Web 客户端的密钥（第六步）；打开 **Skip nonce check**。
   - **Email**：打开。
   - Authentication → Sign In / Providers 里打开 **Allow anonymous sign-ins**（游客购买要用）。
4. **邮件模板**（2026-11-17 已设好）：Authentication → Emails → Templates。**Confirm signup**（新用户第一封）贴 [`supabase/templates/confirm-signup.html`](../apps/mobile/supabase/templates/confirm-signup.html)，标题「欢迎来到问卦 · 你的验证码」；**Magic Link**（之后每次登录）贴 [`supabase/templates/magic-link.html`](../apps/mobile/supabase/templates/magic-link.html)，标题「问卦 Wengua 登录验证码」。正文只放验证码 `{{ .Token }}`，不放链接。
5. **发信服务**（2026-11-17 已设好）：SMTP 走 Google Workspace，`smtp.gmail.com:465`，账号 developer@wengualabs.com，密码是这个账号的「应用专用密码」（要先开两步验证）。上线前把 Authentication → Rate Limits 的发信上限调到每小时 100 左右。
6. **部署三个后台函数**（在 Mac 或这台电脑上装 [Supabase CLI](https://supabase.com/docs/guides/cli) 后，在 `apps/mobile` 目录运行）：

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref 你的项目ID
   ```

   ```bash
   npx supabase secrets set REVENUECAT_SECRET_KEY=sk_你的RevenueCat密钥
   ```

   ```bash
   npx supabase functions deploy claim-purchases adopt-guest delete-account
   ```

   - `claim-purchases`：按 RevenueCat 的购买记录给账号记解锁次数（每笔交易只记一次）。
   - `adopt-guest`：游客买过东西后再登录，把次数转到正式账号。
   - `delete-account`：App 内「删除账号」（苹果规定必须有）。

## 六、Google 登录【你】

**进度（2026-12-01）**：已完成。Google Cloud 项目「Wengua」里有 Wengua iOS 与 Wengua Web 两个客户端（11-17 建）；iOS 客户端的 Bundle ID 已改为 `com.wengualabs.wengua`，Client ID 不变。

1. [Google Cloud Console](https://console.cloud.google.com) 新建项目 → **OAuth 同意屏幕**：外部（External），填应用名「问卦」、支持邮箱、隐私政策网址（第七步），发布为正式（In production）。
2. 凭据 → 创建 **OAuth 客户端 ID**，建两个：
   - **iOS**：Bundle ID 填 `com.wengualabs.wengua` → 得到 iOS Client ID（以及一个「iOS URL scheme」，形如 `com.googleusercontent.apps.xxxx`）。
   - **Web 应用**：已获授权的重定向 URI 填 `https://你的项目.supabase.co/auth/v1/callback` → 得到 Web Client ID 和 Client Secret。
3. Web Client ID / Secret 和 iOS Client ID 填进 Supabase（第五步）。
4. iOS Client ID 填到 `VITE_GOOGLE_IOS_CLIENT_ID`，Web Client ID 填到 `VITE_GOOGLE_WEB_CLIENT_ID`。

## 七、公司官网 wengualabs.com（2026-11-17 已上线）

网站在仓库的 [`site/`](../site/) 文件夹，页面在 `site/public/`，中英双语：

| 网址 | 页面 | 用在哪里 |
| --- | --- | --- |
| `https://wengualabs.com` | 公司首页（Wengua Labs LLC 与问卦介绍） | Apple 公司账号注册时填的官网 |
| `https://wengualabs.com/privacy` | 隐私政策（与 App 里的是同一份） | App Store Connect「隐私政策网址」；App 付费页的链接 |
| `https://wengualabs.com/support` | 技术支持（联系邮箱、恢复购买、取消订阅、退款、删除账号） | App Store Connect「技术支持网址」 |

- 联系邮箱 support@wengualabs.com；使用条款用 Apple 的标准许可协议（EULA），不用另写。
- App 里的隐私政策链接默认指向 `https://wengualabs.com/privacy`，`.env` 里不用再填。
- 隐私政策只改 `apps/mobile/public/legal/privacy.html` 这一份，再复制到 `site/public/privacy.html`。测试会检查两份是否一致。

**怎么托管的**

- 网站是 Cloudflare 上的 Worker `wengualabs`，配置在 [`site/wrangler.jsonc`](../site/wrangler.jsonc)：
  - 发布 `site/public/` 里的页面；
  - 绑定 `wengualabs.com` 和 `www.wengualabs.com`；
  - `/privacy` 打开的是 `privacy.html`；找不到的页面显示 `404.html`。
- DNS 已从 Squarespace 搬到 Cloudflare（名称服务器 `rocky` / `tani.ns.cloudflare.com`）。Google Workspace 邮箱的三条记录（MX、SPF、DKIM）保留在 Cloudflare 的 DNS 里，**改 DNS 时别动它们**，否则 support@wengualabs.com 会收不到信。

**以后怎么更新：推送到 GitHub 就自动发布**

一次性设置【你，约 5 分钟】：

1. Cloudflare → **Workers & Pages** → 点 `wengualabs` → **Settings（设置）** → **Build（构建）** → **Connect（连接）**。
2. 选 **GitHub**，按提示授权 Cloudflare 访问仓库 `turnupmason/Wengua_Meihua`（只授权这一个仓库即可）。
3. 填写：
   - Branch（分支）：`main`
   - **Root directory（根目录）：`site`**
   - Build command（构建命令）：留空
   - Deploy command（部署命令）：`npx wrangler@4.156.2 deploy`
4. 保存。之后每次推送到 `main`，Cloudflare 会自动重新发布，一两分钟后生效。在 **Deployments（部署）** 里能看到每次发布的记录，出错也会在那里显示。

设置好之后，改网站只要告诉我改什么。我改完提交推送，网站就自动更新，不用再拖文件夹。

## 七之二、网页版（2026-12-02 起在 wengualabs.com）

> 2026-12-02 用户定：官网就是网页版，首页、关于我们、网上卦例对照和起卦都在 `wengualabs.com`。官网的 Worker `wengualabs`（[`site/worker.js`](../site/worker.js)）除 `/privacy`、`/support` 外，把请求都经服务绑定交给 `wengua-app`；`www` 转到不带 www 的地址。iOS App 自 2026-12-02 的版本起改从 `wengualabs.com/api/reading` 取断语；`app.wengualabs.com` 只为此前打包的测试版保留，页面一律转到 `wengualabs.com`，旧版不再使用后可删除。Supabase 的 Site URL 改为 `https://wengualabs.com`，Redirect URLs 加 `https://wengualabs.com/**`。下文是当初在 app.wengualabs.com 上线的记录。

**进度（2026-12-01）**：网页版还没上线，Cloudflare 上没有 `wengua-app` 的自动构建记录。App（宣纸版，`PAPER = true`）是最新版本，框架已基本搭好，正在逐个问项接通断语。网页版等 App 接通后再按下面的步骤发布。

和 App 是同一套代码（`apps/mobile`）。在电脑的宽窗口里用桌面布局，在手机浏览器里和 App 一样。登录用邮箱验证码和 Google，Apple 登录等 Apple 开发者账号开通后再加。

**断语不随网页或 App 下发（2026-11-18 起）**

- 网页和 App 里都没有断语文件。起卦后向 `/api/reading` 要这一卦的断语（[`apps/mobile/server/reading.ts`](../apps/mobile/server/reading.ts)）。服务器先核对登录（Supabase 的签名），再问数据库函数 `reading_access` 这个账号能看多少：
  - 免费：每天 1 次，只给简断；
  - 会员：每天 3 次，给全文；
  - 用次数解锁的那一卦：全文；
  - 正式登录（邮箱 / Google / Apple，不含游客）的账号：第一篇写定的断语送全文，只送一次。
- 只返回这一卦、这一动爻、这个月令的那一篇。只给简断时，详断、应期、计算说明都不出服务器。
- 每个账号每小时最多 60 次、每天 200 次查询；同一次起卦（cast id）第一次问的是哪一卦就固定了，不能拿去查别的卦。
- 次数和赠阅都记在服务器（表 `casts`），清本机数据不会重置。会员到期时间由 `claim-purchases` 从 RevenueCat 抄进表 `memberships`。
- 网页（Stripe）买的会员，RevenueCat 记的是 Stripe 的商品号，不是 `wengua.member.yearly`。2026-12-04 起 `claim-purchases` 查 Offering 里「年度」套餐（`$rc_annual`）对应的商品号，再按我们自己的商品号写进 `memberships.product_id`，`reading_access()` 才给网页年度会员每天 5 卦（3 天试用期内也算年度）。改了要重新部署：`npx supabase functions deploy claim-purchases`。年度的 Stripe 价格号 `price_1UifSHCSRpJPE1R1pwW6zBYD` 已写进代码，**12-04 也已设为 Secret `STRIPE_YEARLY`**（以后换价格号，在这里加，多个用逗号）。
- 网页上暂不卖：会员和次数在 iPhone App 里买，用同一账号登录，网页上也能看全文。以后网页收款用 RevenueCat Web Billing（Stripe，要公司的 Stripe 账号）。
- 数据库：在 SQL Editor 里运行过 [`20261117000000_credits.sql`](../apps/mobile/supabase/migrations/20261117000000_credits.sql) 和 [`20261118000000_readings.sql`](../apps/mobile/supabase/migrations/20261118000000_readings.sql)（2026-11-18 已运行）。

**怎么托管的**

- Cloudflare 上的 Worker `wengua-app`（[`apps/mobile/worker/index.ts`](../apps/mobile/worker/index.ts)，配置 [`apps/mobile/wrangler.jsonc`](../apps/mobile/wrangler.jsonc)），绑定 `app.wengualabs.com`。
- `npm run build:web` 先构建网页（`dist/`），再由 `scripts/pack-web.mjs` 把断语数据放进 `dist-web/_data/`。最后 `scripts/prerender-site.mjs` 把官网三页（/、/about、/meihua）写成整页 HTML；iOS 用的 `dist/` 不受影响。`_data/` 只有 Worker 自己能读，浏览器直接访问一律 404。iOS App 用的是 `dist/`，里面没有断语。
- 一次取断语要解析一个卦的文件（最大约 4 MB），免费版每次只有 10 毫秒计算时间，不够用，所以 **Cloudflare 账户要升级到 Workers Paid（每月 $5）**。
- `apps/mobile/public/_headers`：带哈希的文件长期缓存，其余加两条安全头。

一次性设置【你】：

1. Cloudflare → **Workers & Pages** → 右上 **Plans** 升级到 **Workers Paid**。
2. **Create（创建）** → **Import a repository（导入仓库）** → 选 `turnupmason/Wengua_Meihua`。
3. 填写：
   - Project name：`wengua-app`（必须和 `wrangler.jsonc` 里的 `name` 一样）
   - Build command：`npm run build:web`
   - Deploy command：`npx wrangler@4.156.2 deploy`
   - Advanced settings → **Root directory：`apps/mobile`**
   - Advanced settings → **Build variables（构建变量）**，加四条（都是公开值，本来就会出现在网页里）：

     | 名称 | 值 |
     | --- | --- |
     | `VITE_SUPABASE_URL` | `https://yjrldtbxorarrfkndzzt.supabase.co` |
     | `VITE_SUPABASE_ANON_KEY` | Supabase 的 publishable key（`sb_publishable_` 开头） |
     | `VITE_GOOGLE_WEB_CLIENT_ID` | Google 的 Web Client ID |
     | `NODE_VERSION` | `22` |

   Worker 运行时要用的 Supabase 地址和 publishable key 已写在 `wrangler.jsonc` 的 `vars` 里，不用另填。**不需要** service role key。
4. **Deploy**。第一次构建约 3～5 分钟（要上传约 950 个文件、约 280 MB，其中断语数据约 266 MB）。成功后 `app.wengualabs.com` 会自动加好 DNS。
5. Supabase → Authentication → **URL Configuration**：Site URL `https://app.wengualabs.com`；Redirect URLs 有 `https://app.wengualabs.com/**` 和 `http://localhost:5173/**`。

之后每次推送到 `main`，网页版和官网都会各自重新发布。

**上线前**：GitHub 仓库改成私有（Settings → General → Danger Zone → Change repository visibility），否则断语库仍可从仓库直接下载。

## 八、在 Mac 上打包【你，按步骤做】

1. Mac 上安装：
   - App Store 里的最新 **Xcode**；
   - [Node.js 22](https://nodejs.org)（Capacitor 8 要求）；
   - CocoaPods：在终端运行下面这一行。

   ```bash
   sudo gem install cocoapods
   ```

2. 拉代码并装依赖：

   ```bash
   git clone https://github.com/turnupmason/Wengua_Meihua.git
   ```

   ```bash
   cd Wengua_Meihua/apps/mobile && npm ci
   ```

3. 在 `apps/mobile` 下新建 `.env`。照 [`.env.example`](../apps/mobile/.env.example) 填好上面拿到的值；这个文件不要提交到 GitHub。
4. 构建并同步到 iOS 工程：

   ```bash
   npm run build && npx cap sync ios
   ```

   ```bash
   npx cap open ios
   ```

5. Xcode 里选左侧 **App** → **Signing & Capabilities**：
   - Team 选你的开发者账号，Bundle Identifier 确认是 `com.wengualabs.wengua`；
   - 点 **+ Capability**，加 **Sign in with Apple** 和 **In-App Purchase**。
6. **Info → URL Types → +**：URL Schemes 填 Google 给的 iOS URL scheme（`com.googleusercontent.apps.xxxx`），Google 登录回到 App 要用。
7. 版本：General 里 Version `1.0`、Build `1`。以后每次上传，Build 要加 1。
   - 签名提示 “Your team has no devices”：用数据线接上自己的 iPhone、点信任，顶部选这台手机，再点 **Try Again**（2026-12-03 已登记）。
   - **In-App Purchase** 在新版 Xcode 的列表里可能没有，可跳过：App ID 默认开着内购。
8. 顶部设备选 **Any iOS Device (arm64)** → 菜单 **Product → Archive** → 弹出窗口里 **Distribute App → App Store Connect → Upload**。

   - 报错 RevenueCat「PaywallColor：Invalid redeclaration of synthesized memberwise init」：旧版 RevenueCat 不支持 Xcode 27。2026-12-03 已升到 Capacitor 8 与 RevenueCat 插件 14.2；苹果电脑要 Node 22（`node -v` 查看），拉最新代码后在 `apps/mobile` 运行 `npm ci && npm run build && npx cap sync ios`。
   - 报错 “The iOS deployment target … is set to 14.0”：新版 Xcode 只支持 iOS 15 起。2026-12-03 已把工程与 Podfile 升到 15.0；拉最新代码后运行 `npx cap sync ios`，再 **Product → Clean Build Folder**。

## 九、TestFlight 自测（先自己试，再交审核）【你】

上传后约 10–30 分钟，App Store Connect → TestFlight 出现这个版本。把自己加进内部测试，手机装 TestFlight 打开。

逐项试：

- [ ] 「通过 Apple 登录」「使用 Google 登录」「邮箱登录」（收验证码、填码进入）都能进
- [ ] 没登录时不能起卦，提示先登录（游客入口已关）；新注册账号三天内黄历、整篇断语都能看
- [ ] 黄历：没登录也能看日历和当天宜忌；点「婚嫁」等事项，会员显示各日等级，非会员弹出付费页
- [ ] 起卦后的付费页显示 App Store 的真实价格
- [ ] 用沙盒账号买月度会员：付费页显示会员到期日（沙盒里 1 个月 = 5 分钟）
- [ ] 买 5 次香火包：「还可解锁 N 卦」出现，用一次后减 1；换一台手机登录同一账号，次数还在
- [ ] 「恢复购买」能找回会员
- [ ] 「我的 → 删除账号」能删，删完回到登录页
- [ ] 没写完的问题显示「古籍考据编写中·即将上线」，不扣次数

## 十、提交审核【你，我帮你写文案】

App Store Connect → 你的 App → iOS App 1.0：

- **截图**：iPhone 6.9 英寸（1320 × 2868）已做好（2026-12-03），在 [app-store-screenshots/](app-store-screenshots/)：`zh-Hans/` 传到简体中文页，`en-US/` 传到英文（美国）页，各 7 张，按文件名顺序上传；`iap-review/paywall.jpg` 是内购商品的「审核截图」，四个商品都用这张。重截方法见 `apps/mobile/scripts/store-screenshots/README.md`。
- **描述、关键词、宣传文本**：中文版、英文版都已写在 [APP_STORE_LISTING.md](APP_STORE_LISTING.md)。描述末尾附上使用条款（EULA）和隐私政策链接（订阅类 App 的要求）。
- **类别**：主类「生活（Lifestyle）」，副类「参考（Reference）」或「娱乐（Entertainment）」。
- **年龄分级问卷**：没有暴力、赌博、成人内容，一般是 4+。
- **App 隐私（营养标签）**：
  - 「联系信息 → 电子邮件地址、姓名」：与用户关联，用途「App 功能」；
  - 「标识符 → 用户 ID」：与用户关联，用途「App 功能」；
  - 「购买项目 → 购买历史」：与用户关联，用途「App 功能」；
  - 「用户内容 → 其他用户内容」（起卦记录：问题编号、所选条件、卦、动爻、月令、日期、方式）：与用户关联，用途「App 功能」；
  - 都**不用于追踪**。问题框里自己输入的文字、笔记、收藏只在本机，不算收集。
- **App 审核信息 → 备注**：英文全文已写在 [APP_STORE_LISTING.md](APP_STORE_LISTING.md)，直接粘贴。说明这几点：
  - 游客入口已关（用户 2026-11 定），审核员用「通过 Apple 登录」即可，新账号自带三天会员，能看全部内容。注意审核规则 5.1.1(v)：不依赖账号的功能应允许不登录使用。我们没登录也能看黄历日历、藏经阁，起卦要登录的理由（服务端次数、购买归属）已写进备注；若仍被拒，改回开游客入口即可；
  - 付费页在哪里打开，内购用沙盒测试；
  - 断语由我们自研的易学大模型预先逐篇生成（以开源大模型为基础，用二三十部术数古籍专门训练，配合自建断语库；每个问题按卦、动爻、月令成篇），先经 AI 校验，再人工逐篇审核，通过后才上线，不是随机生成，也不是用户使用时即时生成（2026-12-01 用户说明）；
  - 本应用是传统文化学习工具，不作现实预测保证。

  这也是为了应对审核规则 4.3：占卜类 App 常被以“同类太多”拒绝，备注要讲清楚我们的内容是独有的。
- 选择这个 Build、内购商品一起提交（**首次提交时，内购商品要和 App 版本一起送审**）。

审核一般 1–3 天。被拒了把原因发给我，我来改。

---

## 十一、上架以后：网站引导手机用户下载 App

手机上主要用 App，网页是退一步的办法（2026-12-03 用户定）。iPhone 用浏览器打开 wengualabs.com 时，顶部有一条「问卦 App」：上架前写「iPhone 版即将上架 App Store」；上架后在 Cloudflare 的 `wengua-app` → Settings → Build → **Build variables** 里加 `VITE_APP_STORE_URL` = App Store 页面地址（`https://apps.apple.com/app/id…`，App Store Connect → App 信息 → Apple ID 那串数字），再推一次 main，这一条就变成「下载」按钮。

---

## 钥匙对照表

| 填在哪里 | 值从哪里来 |
| --- | --- |
| `.env` → `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API |
| `VITE_REVENUECAT_IOS_KEY`（已内置在 `src/services/cloud.ts`，可不填） | RevenueCat → API keys → App Store public key（`appl_`） |
| `.env` → `VITE_GOOGLE_IOS_CLIENT_ID`、`VITE_GOOGLE_WEB_CLIENT_ID` | Google Cloud → 凭据 |
| App Store Connect 隐私政策 / 技术支持网址 | `https://wengualabs.com/privacy`、`https://wengualabs.com/support` |
| Supabase 密钥 `REVENUECAT_SECRET_KEY` | RevenueCat → API keys → Secret key（`sk_`），**只放服务器** |
| RevenueCat → App Store 设置 | App Store Connect 的 In-App Purchase Key（.p8、Key ID、Issuer ID） |
| Supabase → Google 提供商 | Google Web 客户端 ID + 密钥，iOS 客户端 ID |
| Supabase → Apple 提供商 | `com.wengualabs.wengua` |
| Xcode → URL Types | Google 的 iOS URL scheme |

## 代码里对应的地方

- 账号：`apps/mobile/src/services/accounts.ts`（登录、游客匿名账号、删除账号）、`services/appAuth.ts`
- 购买：`apps/mobile/src/services/store.ts`（RevenueCat）、`src/domain/membership.ts`（商品、价格、次数）
- 付费页：`src/ui/MembershipSheet.tsx`；「我的」会员卡与删除账号：`src/ui/MeScreen.tsx`
- 服务器：`apps/mobile/supabase/`（建表 SQL 与三个函数）
- 内测开关：`OPEN_BETA` 在 iOS App 填了 RevenueCat 与 Supabase 钥匙后自动关闭；网页预览一直开放。
- 图标与启动图：`apps/mobile/scripts/build-app-icon.py` 生成。
