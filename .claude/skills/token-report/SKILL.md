---
name: token-report
description: 查 Token 花在哪、哪些操作重复、哪些话该做成 Skill。用户说「Token 太费」「额度不够」「分析用量」时用。读本机 Codex 和 Claude Code 的会话记录，只在本地算。
---

# 用量体检

```bash
node .claude/skills/token-report/report.mjs --days 30
```

记录在用户自己的电脑上；云端容器只有当前这个窗口的记录，跑出来不能当全部用量。目录不在默认位置时加 `--codex <目录>` 或 `--claude <目录>`。

看结果时：

- **冷启动多**：隔 5 分钟以上再开口，整段旧上下文重新计费。做完一件事就开新窗口。
- **开局就占很高**：每个窗口、每个子任务都要读的说明太长，把只在某类工作用到的挪进 Skill。
- **同一操作反复跑**：看是输出太长没记住，还是缺一个小脚本。
- **多个窗口反复说同一段话**：写成 Skill。

改完要实测：在改前、改后各跑一次 `claude -p "只回复：好" --output-format json --max-turns 1`，比较 `usage` 里三项输入之和；再用同一组规则问题问两边，确认没有丢规矩。
