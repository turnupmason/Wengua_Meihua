#!/usr/bin/env bash
# 五气源三处（第 9 栏专业说明、计算说明、爻辞读法）一条关口（2026-12-01，宠物找回起用；复合、新桃花亦可跑）。
# 用法：bash scripts/review/col9-gate.sh <问项> <卦序>
set -u; item=$1; h=$2; fail=0
run(){ echo "== $1"; shift; "$@" || fail=1; }
echo "== 用语与结论（须 0）"; r=$(node scripts/review/col9-check.mjs "$item" --hex "$h" --list); echo "$r" | tail -25; echo "$r" | tail -1 | grep -q '"problems":0' || fail=1
run 口径审计 node scripts/review/rule-audit.mjs "$item" --hex "$h" --col9 --list
echo "== 体衰（须 0）"; r=$(node scripts/review/tishuai-audit.cjs "$item" --hex "$h" --list); echo "$r"; echo "$r" | tail -1 | grep -q '"col9Rows":0' || fail=1
echo "== 篇名（须 0）"; r=$(node scripts/review/meihua-attr-audit.cjs "$item" --hex "$h" --col9 --list 2>&1); echo "$r" | tail -5; echo "$r" | tail -1 | grep -q '"mismatches":0' || fail=1
# 第 9 栏、计算说明不写「最」（跨月比较站不住的「最」反复出错；原书「体互最紧」「卦用最紧」引文除外）。
echo "== 「最」（须 0）"; m=$(node -e '
const fs=require("fs");const [item,h]=process.argv.slice(1);const id=String(h).padStart(3,"0");const out=[];
const strip=s=>String(s).replace(/体互最紧|卦用最紧|用互次之|最近/g,"");
JSON.parse(fs.readFileSync(`sources/editorial/${item}/hex-${id}.json`,"utf8")).forEach((d,i)=>{if(/最/.test(strip(d[9])))out.push(`${h}#${i} 第9栏`);});
const pp=`sources/editorial/${item}/polish-v5/hex-${id}.json`;if(fs.existsSync(pp))JSON.parse(fs.readFileSync(pp,"utf8")).forEach((r,i)=>{if(/最/.test(strip((r.calculationNotes||[]).join(""))))out.push(`${h}#${i} 计算说明`);});
console.log(out.join("\n"));' "$item" "$h"); if [ -n "$m" ]; then echo "$m"; fail=1; else echo 无; fi
# 「同章」须紧接《失物占》（2026-12-01 写手查出「同章」误指《占卦诀》《体用衰旺之诀》）。
echo "== 同章指代（须 0）"; c=$(node -e '
const fs=require("fs");const [item,h]=process.argv.slice(1);const id=String(h).padStart(3,"0");const out=[];
const chk=(t,w)=>{let re=/同章/g,m;while(m=re.exec(t)){const bk=[...t.slice(0,m.index).matchAll(/《([^》]+)》/g)].pop();if(!bk||bk[1]!=="失物占")out.push(h+"#"+w+" 同章前一书是「"+(bk?bk[1]:"无")+"」");}};
JSON.parse(fs.readFileSync(`sources/editorial/${item}/hex-${id}.json`,"utf8")).forEach((d,i)=>chk(String(d[9]),i+" 第9栏"));
const pp=`sources/editorial/${item}/polish-v5/hex-${id}.json`;if(fs.existsSync(pp))JSON.parse(fs.readFileSync(pp,"utf8")).forEach((r,i)=>chk((r.calculationNotes||[]).join(""),i+" 计算说明"));
console.log(out.join("\n"));' "$item" "$h"); if [ -n "$c" ]; then echo "$c"; fail=1; else echo 无; fi
# 内部名目不进第 9 栏、计算说明（2026-12-02 通读查出「寻宠表」）。
echo "== 内部名目（须 0）"; z=$(node -e '
const fs=require("fs");const [item,h]=process.argv.slice(1);const id=String(h).padStart(3,"0");const out=[];
const re=/寻宠(?:爻辞)?表|爻辞表|升档|降档|翻档|R1[abc]|R[23]|比和专条|定稿/;
JSON.parse(fs.readFileSync(`sources/editorial/${item}/hex-${id}.json`,"utf8")).forEach((d,i)=>{const m=String(d[9]).match(re);if(m)out.push(h+"#"+i+" 第9栏 "+m[0]);});
const pp=`sources/editorial/${item}/polish-v5/hex-${id}.json`;if(fs.existsSync(pp))JSON.parse(fs.readFileSync(pp,"utf8")).forEach((r,i)=>{const m=(r.calculationNotes||[]).join("").match(re);if(m)out.push(h+"#"+i+" 计算说明 "+m[0]);});
console.log(out.join("\n"));' "$item" "$h"); if [ -n "$z" ]; then echo "$z"; fail=1; else echo 无; fi
echo "== 引文"; tmp=$(mktemp); rep=$(cygpath -m "$tmp" 2>/dev/null || echo "$tmp"); node scripts/review/commentary-audit.mjs "$item" --hex "$h" --out "$rep" >/dev/null 2>&1; node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const a=Array.isArray(r)?r:(r.findings||[]);console.log("本卦未核实",a.length);for(const x of a)console.log(" ",x.who,x.quote);process.exit(a.length?1:0)' "$rep" || fail=1; rm -f "$tmp"
[ $fail = 0 ] && echo "COL9 GATE PASSED $item $h" || { echo "COL9 GATE FAILED $item $h"; exit 1; }
