# 问卦 · 仓库说明

每个窗口开局都会读这一页，所以只写人人要守的规矩和去哪里查。各问项的来历、回测、旧口径见旧版全文 [CLAUDE_MD_ARCHIVE](docs/review/CLAUDE_MD_ARCHIVE_20261227.md)，按问项 ID 搜索，不必通读。

## 先看这次要做什么

| 要做的事 | 开工前先读 |
|---|---|
| 写、改、审断语，定口径、应期，动 `sources/editorial`、`data/authored-readings`、`scripts/review` | **必读** [CLAUDE_WORKFLOW](docs/review/CLAUDE_WORKFLOW.md) 全文和 [HANDOFF](docs/review/HANDOFF_20261119.md) 第〇、三节（用 `duanyu` Skill） |
| 手机 App、网页版 | [apps/mobile/README](apps/mobile/README.md) |
| 官网 | [site/README](site/README.md)；黄历介绍页在 `Wengua_Huangli` 仓库改 |
| 上架、付款 | [IOS_APP_STORE_RELEASE](docs/IOS_APP_STORE_RELEASE.md)、[APP_STORE_LISTING](docs/APP_STORE_LISTING.md) |
| 排盘、体用、应期、接口代码 | 下面「排盘不可改」，再读 [RULES](docs/RULES.md)、[DATA_AND_API](docs/DATA_AND_API.md)、[V9 交接](docs/CLAUDE_BUILD_PROMPT_V9.md) |
| 看哪里费 Token | `token-report` Skill |

## 对用户

- 汇报、小结一律中文，不夹英文句子。App 面向美国用户，求助写 911、动物收容所等美国机构。
- 用户要求行动时直接做，不停在规划；已确认的方向不重复询问。
- 事实照实说：AI 核读、作者核读、独立真人审核、用户验收分别记录，不互相冒充。不编准确率，不保证现实结果。

## 硬规矩

- **已写好的断语不碰**：面试、跳槽、晋升、转正、职场、考试、确定关系、表白、婚后、财运、宠物找回、失联寻人、失物、复合、新桃花，查出问题只报不改，用户明说才改。别的窗口正在写的文件不碰。
- `sources/original` 和上传原文不改写；`.env`、密钥不提交。
- **`main` 一推送就自动部署官网和网页版。** 推送前 `git fetch`，再 `git merge --no-edit origin/main`；永远不用 `rebase --autostash`。
- 只 `git add` 自己这次改的文件。
- 严禁跑 `npm run build:relationship-establishment`，它会把运行数据从 1.0.0 换成 3.0.0，要用户定。
- 改断语正文只许逐句手写替换，不许用正则或脚本批量生成。
- 正式断语的固定格式、已通过的文风，没有用户明说不改。断语不看空亡。
- 正式产品不得拿别的事项或旧通用稿顶替；没写完的显示编写中，未审稿不当正式结果。

## 排盘不可改

- 六爻自下而上 1–6；动侧为用、静侧为体；互卦没有独立动爻；用九、用六不是第七爻。
- 旺衰统一用 `assessSeasonalQi`／`buildInterpretationEvidence`；旧 `createReading.strength` 只为兼容，不混用。不自创倍率。
- 十二月令分别有键：寅卯木、巳午火、申酉金、亥子水、辰未戌丑土，不能按公历月份硬套。没给具体月令时显示「具体月令未提供」。
- 应期先定事件、吉凶，再换日期；按保存的起卦日换算，看旧卦不滚动改期。日期动态算，不存死日期。
- 天风姤展示「中」卦。
- App 通过 `@knowledge` 直接用 `src/index.js`，不在界面里复制排盘算法。问项 ID 不改名。

## 验证

- 知识库 `npm test`、`npm run validate`；App `npm run app:test`、`npm run app:build`；官网 `node site/worker-check.mjs`。断语、数据的分项校验命令见 `package.json`。
- 测试没过就照实说，附输出。

## 省 Token

- 长窗口隔一阵再开口，会整段重读旧内容。一件事做完就开新窗口，把结论写进 HANDOFF，不靠旧窗口记。
- 大文件先搜再读一段。`data/authored-readings` 单个文件可达数 MB，不整份读。
- 一次派出多个子任务前先想：每个都会从头读一遍这一页和它的材料。
