#!/usr/bin/env bash
# 篇间相似第二轮关口（2026-12-02，说明见 docs/review/SIMILARITY_R2_BRIEF.md）。
# sim-r2 check 须 0；原问项各项检查与开工快照对比，不许多出问题（开工前本来就有的照旧只报不改）。
# 用法：bash scripts/review/r2-gate.sh <问项> <卦序>   快照目录默认 ../_lw/r2/snap0（snap.sh 在 BASE 时跑出）
set -u; item=$1; h=$2; fail=0; snap=${R2_SNAP:-../_lw/r2/snap0}/$item
[ -d "$snap" ] || { echo "找不到开工快照 $snap"; exit 2; }
tmp=$(mktemp -d)
echo "== 二轮核对（sim-r2，须 0）"; node scripts/review/sim-r2.cjs check "$item" --hex "$h" --list || fail=1
# 2026-12-02 通读查出的写手新句毛病（退休、作用互、跨月「最」等）与风格化新词扎堆，做成检查。
echo "== 新句毛病（r2-newscan，须 0；确不算问题的登记 docs/review/r2-allow/）"; node scripts/review/r2-newscan.cjs "$item" --hex "$h" || fail=1
echo "== 新词扎堆（r2-wordrise 每卦限度，须 0）"; node scripts/review/r2-wordrise.cjs "$item" --hex "$h" --hexonly --list || fail=1
node scripts/review/check-monthly.mjs "$item" --hex "$h" > "$tmp/check.txt" 2>&1
node scripts/review/style-monthly.mjs "$item" --hex "$h" --list > "$tmp/style.txt" 2>&1
node scripts/review/consolation-scan.mjs "$item" --hex "$h" --list > "$tmp/consol.txt" 2>&1
node scripts/review/intra-repeat.cjs "$item" 8 --hex "$h" --list > "$tmp/intra.txt" 2>&1
node scripts/review/rule-audit.mjs "$item" --hex "$h" --list > "$tmp/rule.txt" 2>&1
node scripts/review/commentary-audit.mjs "$item" --monthly --hex "$h" --out "$(cygpath -m "$tmp/comm.json" 2>/dev/null || echo "$tmp/comm.json")" >/dev/null 2>&1
node scripts/review/phrase-scan.cjs "sources/editorial/$item/monthly" 18 > "$tmp/phrase.txt" 2>&1
R2_ITEM="$item" node - "$snap" "$tmp" "$h" <<'EOF' || fail=1
const fs=require('fs');const [snap,cur,h]=process.argv.slice(2);let bad=0;
const rd=(d,f)=>{try{return fs.readFileSync(`${d}/${f}`,'utf8')}catch{return ''}};
const say=(name,arr)=>{console.log(`== ${name}：${arr.length?'多出 '+arr.length+' 处':'无新增'}`);for(const x of arr.slice(0,30))console.log('  '+x);if(arr.length)bad=1;};
// 列表式输出：当前有、快照没有的行即新增问题（表格框线与汇总 JSON 不算）。
const lines=t=>t.split(/\r?\n/).filter(l=>l.trim()&&!/^[┌├└│{]/.test(l));
const diff=(f,g)=>{const b=new Set(lines(rd(snap,f)));return lines(rd(cur,g)).filter(l=>!b.has(l));};
// 结构：快照通过的，现在须通过；错误条目不许新增。
{const b=rd(snap,`check-${h}.txt`),c=rd(cur,'check.txt');const st=t=>(t.match(/"status":\s*"(\w+)"/)||[])[1];const errs=t=>{try{const j=JSON.parse(t.slice(t.indexOf('{')));return [...(j.errors||[]),...(j.duplicateLongSentences||[])].map(x=>JSON.stringify(x));}catch{return ['无法解析：'+t.slice(0,200)];}};
 const be=new Set(errs(b));const add=errs(c).filter(x=>!be.has(x));if(st(b)==='passed'&&st(c)!=='passed')add.unshift('结构检查由通过变为 '+st(c));say('结构与查重',add);}
// 口吻厚度：快照通过的现在须通过；疑似句不许新增。
{const st=t=>(t.match(/'(passed|failed)'/)||[])[1];const add=diff(`style-${h}.txt`,'style.txt');if(st(rd(snap,`style-${h}.txt`))==='passed'&&st(rd(cur,'style.txt'))!=='passed')add.unshift('口吻厚度套话由通过变为不过：'+rd(cur,'style.txt').split('\n').filter(l=>/'failed'/.test(l)).join(' '));say('口吻厚度套话',add);}
say('安慰许诺',diff(`consol-${h}.txt`,'consol.txt'));
say('篇内重复',diff(`intra-${h}.txt`,'intra.txt'));
say('口径审计',diff(`rule-${h}.txt`,'rule.txt'));
{const ld=t=>{try{const r=JSON.parse(t);return (Array.isArray(r)?r:r.findings||[]).map(x=>x.who+' '+x.quote);}catch{return [];}};const b=new Set(ld(rd(snap,`comm-${h}.json`)));say('引文底本',ld(rd(cur,'comm.json')).filter(x=>!b.has(x)));}
// 高频短语：本卦见于 18 篇以上的短语，不许出现快照里没有的；phrase-scan 只列前六名，别的套话改少后原有短语会被「顶」进名单，
// 所以名单里新出现的短语再按 phrase-scan 同一算法数开工时与现在的篇数，只有比开工时多才算新增（2026-12-02 w17 第 48 卦查出）。
{const id='hex-'+String(h).padStart(3,'0')+'.json';const ph=t=>{const l=t.split('\n').find(x=>x.startsWith(id));return l?l.slice(id.length).trim().split(/\s+/).map(x=>x.split(':')):[];};const b=new Set(ph(rd(snap,'phrase.txt')).map(x=>x[0]));
 const count=(arts,g)=>arts.filter(a=>{const cut=s=>s.replace(/^[^。！？]*[。！？]/u,'');const t=[cut(a.short),cut(a.paragraphs[0]),...a.paragraphs.slice(1)].join('。').replace(/「[^」]*」|《[^》]*》/gu,'').replace(/[^\p{Script=Han}。，；：、！？]/gu,'');return t.split(/[。，；：、！？]/u).some(seg=>seg.includes(g));}).length;
 const p=`sources/editorial/${process.env.R2_ITEM}/monthly/${id}`;let baseArts=null;
 const add=[];for(const [g,c] of ph(rd(cur,'phrase.txt'))){if(b.has(g))continue;baseArts=baseArts||JSON.parse(require('child_process').execFileSync('git',['show','1323dee790674b43170fde393816b5fff92c722d:'+p],{encoding:'utf8',maxBuffer:1<<26})).articles;const bc=count(baseArts,g);if(+c>bc)add.push(`${g}：开工 ${bc} 篇，现 ${c} 篇`);}
 say('高频短语',add);}
process.exit(bad);
EOF
rm -rf "$tmp"
[ $fail = 0 ] && echo "R2 GATE PASSED $item $h" || { echo "R2 GATE FAILED $item $h"; exit 1; }
