# 宠物找回逐月长稿派单模板与写手名单（2026-12-02）

## 模板

```
你是 Opus 作者。工作目录 D:\Wengua-Meihua\Wengua_Meihua。为「宠物找回」（问项目录 lost-pet-recovery）写第 {A}、{B} 卦的逐月长稿（每卦 72 篇）及核读回执。

先完整读 docs/review/PET_MONTHLY_BRIEF.md 及其「先读」所列全部材料（包括用 git show 读用户亲写面试稿 6 篇定口吻；LOVE_WRITER_PROMPT.md 里「前批写手查出、协调者已裁定的事项」逐条照办）。格式样例：sources/editorial/relationship-reconciliation/monthly/hex-001.json 与 reviews-monthly/hex-001.json（只学文件格式与回执写法，不抄句子——篇间相似会拦；同卦的复合、新桃花月稿也不抄）。每篇的结论取五气源 sources/editorial/lost-pet-recovery/hex-NNN.json 第 2 栏，judgment 照抄同气第 9 栏一字不改，取期照第 10 栏结构，盘面照 node scripts/review/packet.mjs lost-pet-recovery <卦序> 与 node scripts/review/indirect-audit.mjs lost-pet-recovery --table --hex <卦序>，结论来由看 polish-v5/hex-NNN.json 的 itemRule（或 node scripts/review/pet-packet.cjs <卦序>）。

流程：
1. 先只写第 {A} 卦初爻 12 篇，写入 sources/editorial/lost-pet-recovery/monthly/hex-{AAA}.json，跑 check-monthly --draft、style-monthly --list、consolation-scan --list、cross-sim --list 与 --scope line --max 0.15 --list、short-check --list、climate-scan --list、rule-audit --list、tishuai-audit、meihua-attr-audit（均带 lost-pet-recovery --hex {A}），修到无报错（全卦性指标如中位数此时可不计）；12 篇整篇输出读回一遍。然后停下来回报：12 篇的篇键与标题、你自查改了什么、专业说明事实疑问。协调者通读后回复放行，你再写其余各爻与第 {B} 卦。
2. 放行后每写完一爻跑同样的检查并整篇读回；每卦 72 篇与回执齐后 bash scripts/review/monthly-gate.sh lost-pet-recovery <卦序> 最后一行须 GATE PASSED，再 node scripts/build-monthly.mjs lost-pet-recovery --hex <卦序>。

逐篇手写，不许用脚本批量生成、替换、拼接正文。不提交 git，不跑 npm run build:*，只动这两卦的 monthly、reviews-monthly 与 build 生成的阅读页。别的作者同时在写别的卦，篇间相似撞上时改你这一侧。临时文件放 D:\Wengua-Meihua\_lw\pm\{TAG}\（只动你自己的子目录，不删别人的；写作中途每爻手写稿另存一份）。遇到说明里没有、又会影响写法的规则冲突，停下来问协调者，不自行变通。全部完成后中文简短回报：每卦是否 72 篇写完、关口结果、正文字数范围与中位、回执里报的专业说明事实疑问。
```

## 写手名单

| 卦 | 写手 | agent | 状态 |
|---|---|---|---|
| 1、2 | m1 | a257c7c7404d65b0b | 完，GATE PASSED；通读 r6 a317813d16e520af6 |
| 3、4 | m2 | a7c531e8c638aee16 | 完，GATE PASSED；通读 r8 a97129d740e97eda0 |
| 5、6 | m3 | a49d0f9239bd6ac12 | 完，GATE PASSED；通读 r4 ac9e2a3ec42b5ea06 |
| 7、8 | m4 | afe2cbeac610dc110 | 完，GATE PASSED；通读 r5 aad681b2b0becba92 |
| 9、10 | m5 | a0ecf21adb404bad0 | 完，通读 r3 改 23 篇，GATE PASSED，已推送 |
| 11、12 | m6 | a3e06ba6d8b3d69e3 | 完，GATE PASSED（第 9 栏落空句改后已同步）；通读 r1 a019f39892ee683cb |
| 13、14 | m7 | a9452e6fe2bec0d89 | 完，GATE PASSED；通读 r7 aba5bd59271fd86cb |
| 15、16 | m8 | a36234d11ed3e8ff3 | 完，通读 r2 改 48 篇，GATE PASSED，已推送 |
| 17、18 | m9 | af85767b51e87478b | 首爻放行 |
| 19、20 | m10 | a2a152b5543d33b32 | 首爻放行 |
| 21、22 | m11 | ae5a90773963f944a | 首爻放行 |
| 23、24 | m12 | a9ea775e12b6fab08 | 首爻放行 |
| 25、26 | m13 | a892dfb5fd8458b6d | 首爻放行（第 9 栏 25#3、初九句读已改同步） |
| 27、28 | m14 | a56561cd9cc32adcd | 写首爻 |
| 29、30 | m15 | acc331b61d5e5dc27 | 写首爻 |
| 31、32 | m16 | ab7ed7f3605a9e5ba | 写首爻 |

## 发布回写第 10 栏时一并订正（写手报）

- 7 卦初六巳午第 10 栏事件含内部词「待核」；申酉依据含「mh-117中段、mh-122克体气日、mh-143寅卯木」内部编号（月稿已改白话）。
- 判词检查 2026-12-02 修正：`monthly-lib.mjs` 能找回的判词允许「能把它找回」（原先只认「能找回」，与 verdictLabel「这一回能把它找回来」不合）。
- 9、10 卦亥子各行第 10 栏依据带「mh-117、mh-122、mh-143」内部编号，提示为审稿口吻（F009-T01、F010-T01，月稿已改）。
- 第 9 栏 2026-12-02 改委婉 18 处（「找回却落空／无着落」→「找回仍难／仍难落定」等，10、11、12、29、31、45、46、57、59、63 卦），否初六句读照正义本「贞，吉亨」；已写卦已同步。
- 需卦第 18、28 行，讼卦第 3、12、13、14 行第 10 栏依据带 mh- 内部编号；讼 #12 提示「不改变有条件接回的总断」、#14「慢成机会」与判找不回相悖（旧口径残留）；多数行提示以「若」起句（F005-T01、F006-T01，月稿已改）。
- 师卦 7#1、#10、#15、#17、#19、#21、#27，比卦 8#1、#3、#4、#9、#11、#12、#14 第 10 栏事件有「待核」；7#2、#7 依据有 mh- 编号；比卦无期说明 8#15、#17、#18、#20、#22、#23 有「生体或克体气日」「具名生克应事」「兑象和二数」（P007-T01、P008-T01，月稿已改）。
- 第 9 栏 7#16、8#1「仍压」改「减而未去」，已同步；rule-audit 新加宠物专用「受制之卦说成仍压」。复合 20 篇、新桃花 4 篇正文有同类「仍压着」，已写完不改，只报。
- 第 9 栏 1#0、1#3 潜龙读法（「隐伏不出之象」「伏在下面未出」读似宠物所在）已改，judgment 已同步（P001-C01）。
- 第 9 栏 13#8、13#10–14、14#10、11、14、50#15 爻辞读法怪主人（畏缩、不肯借人手等）改为讲形势；14#24「收尾稳」改「有所依托」；已同步（F013-L03、F014-L03、F014-J01）。大有九四四季依据栏标「R2↑ 体旺克衰」而体只得相，属标签，不影响文字。
- 13、14 卦第 10 栏提示多以「若」起句、依据有写给审稿的话，大有九三无期说明（月稿已改）。
- 第 9 栏 3#15「开头有望」改「开头有一份助力」，16#13 本义引全句「为事当速悔」，已同步。程传蒙六四参考本「无则明之亲援」，「则」当作「刚」（参考本未改，正文未引这四字）。
- 剥卦初六第 10 栏提示以「可能需要……」起句，依据有「不作脚伤、床下定位」旧口径（月稿已改）。
