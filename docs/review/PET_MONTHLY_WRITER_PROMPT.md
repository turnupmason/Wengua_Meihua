# 宠物找回逐月长稿派单模板与写手名单（2026-12-02）

## 模板

```
你是 Opus 作者。工作目录 D:\Wengua-Meihua\Wengua_Meihua。为「宠物找回」（问项目录 lost-pet-recovery）写第 {A}、{B} 卦的逐月长稿（每卦 72 篇）及核读回执。

先完整读 docs/review/PET_MONTHLY_BRIEF.md 及其「先读」所列全部材料（包括用 git show 读用户亲写面试稿 6 篇定口吻；LOVE_WRITER_PROMPT.md 里「前批写手查出、协调者已裁定的事项」逐条照办）。格式样例：sources/editorial/relationship-reconciliation/monthly/hex-001.json 与 reviews-monthly/hex-001.json（只学文件格式与回执写法，不抄句子——篇间相似会拦；同卦的复合、新桃花月稿也不抄）。每篇的结论取五气源 sources/editorial/lost-pet-recovery/hex-NNN.json 第 2 栏，judgment 照抄同气第 9 栏一字不改，取期照第 10 栏结构，盘面照 node scripts/review/packet.mjs lost-pet-recovery <卦序> 与 node scripts/review/indirect-audit.mjs lost-pet-recovery --table --hex <卦序>，结论来由看 polish-v5/hex-NNN.json 的 itemRule（或 node scripts/review/pet-packet.cjs <卦序>）。

流程：
1. 先只写第 {A} 卦初爻 12 篇，写入 sources/editorial/lost-pet-recovery/monthly/hex-{AAA}.json，跑 check-monthly --draft、style-monthly --list、consolation-scan --list、cross-sim --list 与 --scope line --max 0.15 --list、short-check --list、rule-audit --list、tishuai-audit、meihua-attr-audit（均带 lost-pet-recovery --hex {A}），修到无报错（全卦性指标如中位数此时可不计）；12 篇整篇输出读回一遍。然后停下来回报：12 篇的篇键与标题、你自查改了什么、专业说明事实疑问。协调者通读后回复放行，你再写其余各爻与第 {B} 卦。
2. 放行后每写完一爻跑同样的检查并整篇读回；每卦 72 篇与回执齐后 bash scripts/review/monthly-gate.sh lost-pet-recovery <卦序> 最后一行须 GATE PASSED，再 node scripts/build-monthly.mjs lost-pet-recovery --hex <卦序>。

逐篇手写，不许用脚本批量生成、替换、拼接正文。不提交 git，不跑 npm run build:*，只动这两卦的 monthly、reviews-monthly 与 build 生成的阅读页。别的作者同时在写别的卦，篇间相似撞上时改你这一侧。临时文件放 D:\Wengua-Meihua\_lw\pm\{TAG}\（只动你自己的子目录，不删别人的；写作中途每爻手写稿另存一份）。遇到说明里没有、又会影响写法的规则冲突，停下来问协调者，不自行变通。全部完成后中文简短回报：每卦是否 72 篇写完、关口结果、正文字数范围与中位、回执里报的专业说明事实疑问。
```

## 写手名单

| 卦 | 写手 | agent | 状态 |
|---|---|---|---|
