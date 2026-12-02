# 网页版：微信扫码登录与微信支付（方案一）

2026-12-01 用户选定方案一：网页版 app.wengualabs.com 面向海外华人，中国大陆用户也能打开；不设中国公司、不办 ICP、不在大陆正式推广。方案二（大陆正式运营）以后再评估。

## 已做（2026-12-01）

- 网页版欢迎页与「关于我们」：`apps/mobile/src/ui/WebWelcome.tsx` + `src/web-welcome.css`，按 `docs/design/web-welcome-v1.html`。只在浏览器出现；未登录访客打开 `/` 先到欢迎页，`/about` 是关于我们；「开始问卦」「登录」进入现有登录页。创始人卡与现代案例按设计稿留空，未上线；关于页写明自研易学模型、AI 校验、人工逐篇审核。
- 邮箱登录：`sendEmailCode` 带 `emailRedirectTo`（当前网站），邮件里若有链接会回到本站而不是 Supabase 的默认 Site URL。

## 目标

| 功能 | 做法 |
| --- | --- |
| 网页版上线 | Cloudflare Worker `wengua-app`，从 `main` 自动构建（[上架说明 七之二](IOS_APP_STORE_RELEASE.md)） |
| 登录 | 现有：邮箱验证码、Google；新增：Apple（网页）、**微信扫码** |
| 网页收款 | **Stripe**：银行卡、Apple Pay、Google Pay、**微信支付**、**支付宝**；经 RevenueCat Web Billing 与 App 的会员打通 |
| 大陆访问 | 服务器在海外，能打开但可能偏慢；Google 登录在大陆不可用，靠微信登录补上 |

## 用户要做的（按顺序）

**进度（2026-12-01）**：微信开放平台已注册，海外主体开发者资质认证已提交（Wengua Labs LLC，弗吉尼亚 Entity ID 12106463；管理员 Ziao Liu，证件为驾照；附申请函、运营授权书、三个月 T-Mobile 话费账单），等审核（1–5 个工作日）。网页版 `wengua-app` 已在 Cloudflare 建好并开始首次构建。

### 1. 发布网页版（现在就能做）

照[上架说明 七之二](IOS_APP_STORE_RELEASE.md)「一次性设置」：Cloudflare 升级 Workers Paid（$5/月），导入仓库，项目名 `wengua-app`，根目录 `apps/mobile`，构建命令 `npm run build:web`，填四个构建变量，然后在 Supabase 的 URL Configuration 里加上 `https://app.wengualabs.com`。

### 2. 微信开放平台（现在开始，审核要几天到几周）

1. 打开 <https://open.weixin.qq.com>，用一个**没有注册过任何微信公众号、小程序或开放平台的邮箱**注册，建议 `wechat@wengualabs.com` 或 `developer@wengualabs.com`（若已被占用就新建一个公司邮箱）。
2. 账号中心 → **开发者资质认证**：主体选海外公司 Wengua Labs LLC，按页面要求上传公司注册文件、EIN 确认信、法定代表人证件等，并付认证费（以平台页面为准）。**没有认证就不能用微信登录。**
3. 管理中心 → 网站应用 → **创建网站应用**：
   - 名称：问卦 · 梅花易数（或 问卦 Wengua）
   - 简介：依《梅花易数》古籍推演的起卦与断语工具
   - 网站：`https://wengualabs.com`（2026-12-02 起网页版在主域名）
   - 图标：`brand/app-icon/wengua-app-icon-28.png` 和 `wengua-app-icon-108.png`
   - **授权回调域**：`wengualabs.com`
   - 如果表单要求「网站备案号（ICP）」而海外主体没有，截图发给 Claude，再想办法。
4. 审核通过后，在应用详情里拿到 **AppID** 和 **AppSecret**。AppID 可以发给 Claude；**AppSecret 不要贴到聊天里**，部署时直接填进 Supabase 的密钥（`npx supabase secrets set WECHAT_APP_SECRET=...`）。

### 3. Stripe（等 Capital One 公司账户开好）

**进度（2026-12-02）**：Stripe 已注册并提交激活（Wengua Labs LLC，Single-member LLC，Software）。税务与争议选 **Managed Payments**（Stripe 作为 merchant of record，代收代缴各地销售税与增值税，每笔另加 3.5%）；防欺诈 Radar Standard；账单显示名 `WENGUALABS.COM`，简称 `WENGUA`；收据不显示客服电话。付款方式：银行卡、Apple Pay、Google Pay、Link、Amazon Pay、Cash App Pay 已开；**微信支付、支付宝待 Stripe 审批**。Stripe 商品不在 Stripe 里建，以后经 RevenueCat Web Billing 统一建。

- Publishable key（公开，可放进网页代码）：`pk_live_51UiLxkCSRpJPE1R1HlyV25A2aD9jm90nlkuJiZtaM0ijkoKFYFrZqxmv0z4vXuHAl8AZaGT4ADLSuhHOredQdDIg00moRQEd63`
- Secret key（`sk_live_`）只放进服务器密钥，不进仓库、不进聊天。

1. 用 Wengua Labs LLC 注册 <https://stripe.com>：EIN、公司地址、公司银行账户（Capital One 的 routing / account number）。网站填 `https://wengualabs.com`，业务描述如实写「传统易学（梅花易数）文化研习应用，按卦提供预先写定并经人工审定的解读，供参考」；对账单名称 `WENGUA`，客服邮箱 support@wengualabs.com。
   - 拿到后交给 Claude：可公开的 Publishable key（`pk_live_…`）可以发；Secret key（`sk_live_…`）和 Webhook signing secret（`whsec_…`）**不要贴到聊天里**，部署时由你直接填进 Supabase / Cloudflare 的密钥。
2. Settings → **Payment methods**：打开 Cards、Apple Pay、Google Pay、**WeChat Pay**、**Alipay**。
3. RevenueCat → 你的项目 → 添加 **Web（RevenueCat Web Billing）**，按提示连接 Stripe。
4. 注意：**微信支付不能自动续费**。网页上卖单次、十次包，以及一次付清的月度 / 年度会员（不自动续，到期再买）；能自动续费的订阅只走银行卡、Apple Pay、Google Pay。

### 4. 网页的 Apple 登录（可选，现在能做）

Apple 开发者后台 → Identifiers：建一个 **Services ID**（如 `com.wengualabs.wengua.web`），打开 Sign in with Apple，域名 `wengualabs.com`，回调 `https://yjrldtbxorarrfkndzzt.supabase.co/auth/v1/callback`；Keys 里建一把 Sign in with Apple 的 Key（.p8，**只下载一次**，存好）。然后在 Supabase 的 Apple 提供商里把 Services ID 加进 Client IDs，填 Secret Key。

## Claude 要写的代码（等对应账号办好）

1. **微信扫码登录**：Supabase 没有内置微信提供商。做法：
   - 网页点「微信登录」→ 跳到微信扫码页（`https://open.weixin.qq.com/connect/qrconnect?appid=…&redirect_uri=https://wengualabs.com/auth/wechat&response_type=code&scope=snsapi_login&state=…`）；
   - 回调页把 `code` 交给新的 Supabase 函数 `wechat-login`：用 AppSecret 换 `access_token` 和 `unionid`（无 unionid 时用 `openid`），按它找到或建立 Supabase 用户，再签发登录会话返回网页；
   - 用户表记 `wechat_unionid`；同一人以后用 App 的微信登录（若做）也能对上。
   - 隐私政策加上「用微信登录：微信提供的账号标识、昵称和头像」。
2. **网页收款**：商品与 App 对应：单次 $1.99、5 次香火包 $7.99、月度 $14.99（首月 $4.99，每天三卦）、年度 $69.99（每天五卦，无试用）（网页上用微信 / 支付宝买的会员为一次付清）。先核对 RevenueCat Web Billing 是否支持微信支付和支付宝：支持就全部走它（`claim-purchases` 已按 RevenueCat 记次数与会员）；不支持的话，银行卡和自动续费走 RevenueCat，微信 / 支付宝走 Stripe Checkout 直连，由新的 Stripe webhook 函数把购买记进同一套次数与会员表。
3. **登录页**：网页显示 微信、Apple、Google、邮箱；在中国大陆网络下把微信放第一个。

## 风险与限制

- 大陆访问速度不稳定；断语数据从 Cloudflare 读，图片和字体已在本站，不依赖 Google 字体。
- 不在大陆做推广、不在大陆应用商店上架；内容与收费面向海外用户。若以后要在大陆正式运营，需另设中国主体、ICP 经营许可、境内服务器、内容与生成式 AI 备案，届时请律师评估。
