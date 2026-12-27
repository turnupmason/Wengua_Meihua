---
name: duanyu
description: 写、改、审梅花易数断语前必用。凡是断语正文、简断、标题、应期、结论口径、逐月长稿、第 9／10 栏，或要动 sources/editorial、data/authored-readings、scripts/review，都先用它读规程、跑关口。只改官网、App 界面或付款时不用。
---

# 断语工作

1. 读 `docs/review/CLAUDE_WORKFLOW.md` 全文，再读 `docs/review/HANDOFF_20261119.md` 第〇、三节。规程以那两份为准，这里不复述。
2. 确认用户点名要改这个问项。没点名的，查出问题只写报告。
3. 要查某问项的来历，用问项 ID 搜 `docs/review/CLAUDE_MD_ARCHIVE_20261227.md`。
4. 定位盘面用脚本，不整份读 JSON：

```bash
node scripts/review/packet.mjs <问项> <卦序>
node scripts/review/rule-audit.mjs <问项> --hex N --list
```

5. 改完一卦就跑关口，最后一行须是 `GATE PASSED`：

```bash
bash scripts/review/monthly-gate.sh <问项> <卦序>
node scripts/review/short-v4.mjs <问项> --hex N
node scripts/review/timing-v2.mjs <问项> --hex N
```

   第 9 栏另跑 `bash scripts/review/col9-gate.sh <问项> <卦序>`。

6. 派写手时，提示词只给文件路径和卦序，不把规程贴进去。同一卦同一时刻只许一人改。
7. 推送后更新 HANDOFF 第三节，再开新窗口做下一批。
