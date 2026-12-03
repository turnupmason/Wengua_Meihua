// 篇间相似第二轮：只扫本轮改写出来的新句（与开工提交 1323dee79 比），查通读人报过的写手共性毛病。
// 用法：node scripts/review/r2-newscan.cjs <问项> [--hex 1,2]   有命中即退出码 1。
'use strict';
const fs = require('fs'), {execFileSync} = require('child_process');
const BASE = '1323dee790674b43170fde393816b5fff92c722d';
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? new Set(rest[hi + 1].split(',').map(Number)) : null;
const RULES = [
 ['「退休」当「处休」', /退休/u],
 ['「作用互」歧读', /作用互/u],
 ['拟人「肯来」', /肯来|肯出来|肯去|不肯/u],
 ['拟人「没有谁／没人」（r9 通读后补）', /没有谁|没人(?:生|扶|来|替|接|管)|寻不到谁|无人来/u],
 ['套模子「X对它的解释是」（r9 通读后补）', /对(?:它|这一句|此句|这句)的解释是/u],
 ['跨月比较的「最」（只报旺衰轻重一类，由通读人逐条判）', /(?:一年|全年|四季|各月|五气|五种月|各季|诸月|五个时令|各令|十二个月|这一爻的五种)[^。，；]{0,10}最|最(?:旺|盛|衰|弱|重|轻|足|厚|薄|难|顺|实|沉|紧|硬|乏|吃力|不利|有利)/u],
 ['生硬「坐旺地」类', /坐在旺地|坐旺地|坐着的|作体的|可作体/u],
 ['写人心思「心里」', /心里打鼓|心里发虚|心里没底/u],
 ['许诺「迟早」「日后」', /迟早|日后|终会|自会/u],
 ['为躲重合造词', /死绝|[金木水火土]绝|下克|夹克|按下不表|内外互变|谐不了|谐不成/u],
 ['含糊词', /多半|大致|大概|或许|未必|恐怕/u],
 // r14、r17 通读后补：口径审计判过的错换个说法照写（受制之卦仍厚、成之迟写成不迟）、爻称作卦、引文前缺动词。
 ['受制之卦说成仍厚（换说法）', /仍有分量|分量仍在|分量依旧|依旧实在|仍然实在|仍然沉实|仍旧沉|照样在|依旧在|仍厚|仍实|仍是实的|根基依旧厚|依旧不轻|照旧吃重|仍旧不轻|依然不轻|仍旧吃重|仍压|仍旧压|照样压|依然压|依旧压/u],
 ['成之迟写成不迟（换说法）', /迟不了|拖不长|迟不多|不算迟|迟得有限|慢不了多少|成而不迟/u],
 ['爻称作卦', /[初上][六九](?:这一卦|此卦|这卦)|[六九][二三四五](?:这一卦|此卦|这卦)/u],
 ['引文前缺动词', /》以[，。；：]|》以$/u],
 // r19、r2、r5 通读后补：跨月比较换说法照写、「相比」当比和、「回头扶你」套话、替对方断心意的「并非谁有意刁难」。
 ['跨月比较换说法（极处、到顶、到底、居首）', /到极处|到极点|到顶|弱到底|衰到底|居五气之首|在全年里|放在一年当中|比别的月份|尤其久/u],
 ['「相比」当「比和」', /体用相比|[两二](?:木|金|土|水|火)相比|同气相比|([金木水火土])与\1相比/u],
 ['套话「回头扶你」', /回头扶你|回头生你|回过头来扶|回头来扶/u],
 ['替对方断心意', /并非(?:哪一个人|谁)(?:存心|有意)|存心刁难|有意刁难/u],
];
const split = s => { const out = []; let cur = '', d = 0; for (const ch of s) { cur += ch; if ('「『“'.includes(ch)) d++; else if ('」』”'.includes(ch)) d = Math.max(0, d - 1); else if (d === 0 && '。！？'.includes(ch)) { out.push(cur); cur = ''; } } if (cur.trim()) out.push(cur); return out; };
const fields = a => [a.short, ...a.paragraphs];
// 通读人判为不算问题的命中（如本月几处之间比较「中段挨得最重」、读者自己最看重的条款），逐条登记在 docs/review/r2-allow/<问项>-NNN.json：[{key, sentence（新句开头一段即可）, reason}]。
const allowOf = h => { const f = `docs/review/r2-allow/${item}-${String(h).padStart(3, '0')}.json`; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; };
const hits = [];
for (let h = 1; h <= 64; h++) {
 if (only && !only.has(h)) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`;
 const allow = allowOf(h);
 const b = JSON.parse(execFileSync('git', ['show', `${BASE}:${p}`], {encoding: 'utf8', maxBuffer: 1 << 26})), c = JSON.parse(fs.readFileSync(p, 'utf8'));
 c.articles.forEach((ca, i) => {
  const old = new Set(fields(b.articles[i]).flatMap(split));
  fields(ca).forEach((f, fi) => split(f).forEach(s => { if (old.has(s)) return; const bare = s.replace(/「[^」]*」/gu, ''); const key = `${h}/${ca.movingLine}/${ca.monthBranch}`; if (allow.some(x => x.key === key && s.startsWith(x.sentence) && x.reason)) return; if ((bare.match(/\p{Script=Han}/gu) || []).length > 65) hits.push(`${key}\t${fi === 0 ? '简断' : '第' + fi + '段'}\t新句过长（65 汉字以上，在原分号、逗号处断开）\t${s}`); for (const [name, re] of RULES) if (re.test(bare)) hits.push(`${h}/${ca.movingLine}/${ca.monthBranch}\t${fi === 0 ? '简断' : '第' + fi + '段'}\t${name}\t${s}`); }));
 });
}
for (const x of hits) console.log(x);
console.log(JSON.stringify({item, hits: hits.length}));
if (hits.length) process.exitCode = 1;
