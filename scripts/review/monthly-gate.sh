#!/usr/bin/env bash
# 逐月长稿一次过关（2026-11-20 定稿，之后不再中途加规则）：把全部关口合成一条命令，写手交稿前自己跑，协调者验收照跑。
# 用法：bash scripts/review/monthly-gate.sh <问项目录> <卦序>
set -u; item=$1; h=$2; fail=0
run(){ echo "== $1"; shift; "$@" || fail=1; }
run 结构与查重 node scripts/review/check-monthly.mjs "$item" --hex "$h"
run 口吻厚度套话 node scripts/review/style-monthly.mjs "$item" --hex "$h" --list
run 安慰许诺 node scripts/review/consolation-scan.mjs "$item" --hex "$h" --list
if [ "$item" = exam ]; then
  run 考试题情 node scripts/review/exam-scenario-scan.mjs --hex "$h" --list
fi
echo "== 篇内重复（8 字，须 0）"; r=$(node scripts/review/intra-repeat.cjs "$item" 8 --hex "$h" --list); echo "$r"; echo "$r" | tail -1 | grep -q '"articlesWithRepeat":0' || fail=1
echo "== 篇间相似（别卦、同卦异爻：共用 8 字片段超 8% 的篇须 0；同爻异月超 15% 须 0；2026-11-20 未济照抄既济后补，用户定按面试稿全改）"; node scripts/review/cross-sim.cjs "$item" --hex "$h" --list || fail=1; node scripts/review/cross-sim.cjs "$item" --hex "$h" --scope line --max 0.15 --list || fail=1
echo "== 高频短语（见于 18 篇以上，除必要指称外须无）"; ph=$(node scripts/review/phrase-scan.cjs "sources/editorial/$item/monthly" 18 | grep "hex-$(printf %03d "$h")"); if [ -n "$ph" ]; then echo "$ph"; case "$item" in relationship-reconciliation|new-relationship-opportunity|lost-pet-recovery) fail=1;; esac; else echo 无; fi
# 2026-11-22：复合、新桃花的「复合这件事」「你这一方的」等指称也算高频短语（用户面试稿此类每卦至多 14 篇），超 18 篇即不过关。
# 2026-12-01：协调者逐条裁定、原先只靠派单文字约束的口径，做成按盘面判定的检查（rule-audit.mjs），月稿与第 9 栏都须 0。
case "$item" in relationship-reconciliation|new-relationship-opportunity|lost-pet-recovery)
  run 口径审计（月稿） node scripts/review/rule-audit.mjs "$item" --hex "$h" --list
  run 口径审计（第9栏） node scripts/review/rule-audit.mjs "$item" --hex "$h" --col9 --list;;
esac
# 2026-12-02：简断须过 App 摘要规则（src/interview-decision-checks.js checkInterviewShort），宠物找回起从第一篇就拦；已写完问项另列清单，不在此拦。
case "$item" in lost-pet-recovery) run 简断用词 node scripts/review/short-check.mjs "$item" --hex "$h" --list; run 不推气候节日 node scripts/review/climate-scan.mjs "$item" --hex "$h" --list; run 同爻注疏不重引 node scripts/review/line-quote-repeat.mjs "$item" --hex "$h" --list;; esac
echo "== 引文"
tmp=$(mktemp) || exit 1
trap 'rm -f "$tmp"' EXIT
report=$(cygpath -m "$tmp" 2>/dev/null || echo "$tmp")
run 引文底本核对 node scripts/review/commentary-audit.mjs "$item" --monthly --hex "$h" --out "$report"
node -e 'const rows=JSON.parse(require("node:fs").readFileSync(process.argv[1],"utf8")); console.log("本卦未核实",rows.length); process.exit(rows.length ? 1 : 0)' "$report" || fail=1
[ $fail = 0 ] && echo "GATE PASSED $item $h" || { echo "GATE FAILED $item $h"; exit 1; }
