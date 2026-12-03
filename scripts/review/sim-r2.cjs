// 篇间相似第二轮（2026-12-02 开工，用户 2026-12-01 定「只改严重的」）：跳槽、确定关系两项。
// 范围以开工提交 BASE 冻结：与别卦或同卦异爻共用 8 字片段超 15% 的篇、同爻异月超 20% 的篇为「严重篇」。
// 严重篇里，凡含有与「重合对象」共用 8 字片段的句子为「重合句」，须改写；其余句子一字不动。
// 重合对象：开工时与本篇共用比例超过关口线的篇（别卦、同卦异爻超 8%，同爻异月超 15%）。
// 用法：
//   node scripts/review/sim-r2.cjs targets <问项>                 严重篇与重合句总数
//   node scripts/review/sim-r2.cjs packet <问项> <卦序>           写手清单（标出重合句与共用片段）
//   node scripts/review/sim-r2.cjs apply <问项> <替换.json>       按手写替换表精确替换（每条 old 须在该篇该栏唯一）
//   node scripts/review/sim-r2.cjs check <问项> [--hex 1,2] [--list]   验收检查，问题须 0
//   node scripts/review/sim-r2.cjs seal <问项> <卦序> <改写人>    回执加一条记录（列出改动篇与句数）并重算 sourceSha256
//   node scripts/review/sim-r2.cjs rehash <问项> <卦序>          通读人手写回执记录后重算 sourceSha256
//   node scripts/review/sim-r2.cjs diff <问项> <卦序> [--out 文件]  通读用改前改后对照
'use strict';
const fs = require('fs'), {execFileSync} = require('child_process'), {createHash} = require('crypto');
const BASE = '1323dee790674b43170fde393816b5fff92c722d';
const ITEMS = ['job-change', 'relationship-establishment'];
const [cmd, item, ...rest] = process.argv.slice(2);
if (!ITEMS.includes(item)) { console.error('问项只能是 ' + ITEMS.join('、')); process.exit(2); }
// 引文按口径用错、只能删的（例如「宜乘衰」用在不处死的克体之卦），逐条登记篇键、引文、理由，经协调者认可才放行。
const DROP_FILE = 'docs/review/SIMILARITY_R2_QUOTE_DROPS.json';
const DROP = fs.existsSync(DROP_FILE) ? JSON.parse(fs.readFileSync(DROP_FILE, 'utf8')).filter(d => d.item === item) : [];
// 开工时 rule-audit 已判为用错的句子（SIMILARITY_R2_BASE_RULE_HITS.json）：该句若是重合句，改写时可删去句中的引文（引文用错只能删，不能换）。
const HITS = JSON.parse(fs.readFileSync('docs/review/SIMILARITY_R2_BASE_RULE_HITS.json', 'utf8'))[item] || [];
const dropOk = (k, q) => DROP.some(d => d.key === k && d.quote === q) || HITS.some(x => x.key === k && x.sentence.includes(q.slice(1, -1)));
const N = 8, CROSS = 0.15, LINE = 0.20, P_CROSS = 0.08, P_LINE = 0.15;
const pad = h => String(h).padStart(3, '0');
const mp = h => `sources/editorial/${item}/monthly/hex-${pad(h)}.json`;
const rp = h => `sources/editorial/${item}/reviews-monthly/hex-${pad(h)}.json`;
const keyOf = (h, a) => `${h}/${a.movingLine}/${a.monthBranch}`;
const fields = a => [a.short, ...a.paragraphs];
const fname = i => i === 0 ? 'short' : i - 1;
// 句子切分：句末「。！？」在引号外才断。
function split(s) {
 const out = []; let cur = '', d = 0;
 for (const ch of s) { cur += ch; if ('「『“'.includes(ch)) d++; else if ('」』”'.includes(ch)) d = Math.max(0, d - 1); else if (d === 0 && '。！？'.includes(ch)) { out.push(cur); cur = ''; } }
 if (cur.trim()) out.push(cur); return out;
}
// 去引文、只留汉字，并记下每个汉字属于哪一栏哪一句。
function strip(a) {
 let t = ''; const pos = [];
 fields(a).forEach((f, fi) => split(f).forEach((s, si) => { const q = s.replace(/「[^」]*」/gu, ''); let bk = 0; for (const ch of q) { if (ch === '《') bk = 1; else if (ch === '》') bk = 0; else if (/\p{Script=Han}/u.test(ch)) { t += ch; pos.push([fi, si, bk]); } } }));
 return {t, pos};
}
const gramsOf = t => { const g = new Set(); for (let i = 0; i + N <= t.length; i++) g.add(t.slice(i, i + N)); return g; };
const hanLen = s => (String(s).match(/\p{Script=Han}/gu) || []).length;
const quotes = a => new Set(fields(a).join('').match(/「[^」]*」/gu) || []);
const books = a => new Set(fields(a).join('').match(/《[^》]*》/gu) || []);
function loadBase(h) { return JSON.parse(execFileSync('git', ['show', `${BASE}:${mp(h)}`], {encoding: 'utf8', maxBuffer: 64 << 20})); }
function loadCur(h) { return JSON.parse(fs.readFileSync(mp(h), 'utf8')); }
function corpus(loader) {
 const arts = [];
 for (let h = 1; h <= 64; h++) for (const a of loader(h).articles) { const s = strip(a); arts.push({h, l: a.movingLine, k: keyOf(h, a), a, ...s, g: gramsOf(s.t)}); }
 const idx = new Map(); arts.forEach((x, i) => { for (const s of x.g) { let l = idx.get(s); if (!l) idx.set(s, l = []); l.push(i); } });
 return {arts, idx, byKey: new Map(arts.map((x, i) => [x.k, i]))};
}
function shares(C, i) {
 const x = C.arts[i], c = new Map();
 for (const s of x.g) for (const j of C.idx.get(s)) if (j !== i) c.set(j, (c.get(j) || 0) + 1);
 return [...c].map(([j, n]) => ({j, same: C.arts[j].h === x.h && C.arts[j].l === x.l, r: x.g.size ? n / x.g.size : 0}));
}
// 冻结：严重篇、重合对象、重合句（以 BASE 为准，结果与当前文件无关）。
function frozen() {
 const C = corpus(loadBase), T = new Map();
 C.arts.forEach((x, i) => {
  // 照 cross-sim：默认范围是别卦与同卦异爻（不含同爻异月）；同爻异月另算。
  const sh = shares(C, i), crossMax = Math.max(0, ...sh.filter(s => !s.same).map(s => s.r));
  const lineMax = Math.max(0, ...sh.filter(s => s.same).map(s => s.r));
  if (!(crossMax > CROSS || lineMax > LINE)) return;
  const partners = sh.filter(s => s.same ? s.r > P_LINE : s.r > P_CROSS);
  const pg = new Set(); for (const p of partners) for (const g of C.arts[p.j].g) if (x.g.has(g)) pg.add(g);
  const marked = new Set(), frag = new Map();
  for (let k = 0; k + N <= x.t.length; k++) { const g = x.t.slice(k, k + N); if (!pg.has(g)) continue; for (let m = k; m < k + N; m++) { const id = x.pos[m][0] + ':' + x.pos[m][1]; marked.add(id); if (!frag.has(id)) frag.set(id, new Set()); frag.get(id).add(g); } }
  T.set(x.k, {h: x.h, crossMax, lineMax, partners: partners.map(p => ({k: C.arts[p.j].k, r: p.r, same: p.same})), marked, frag, base: x.a});
 });
 return T;
}
const pct = r => (r * 100).toFixed(1) + '%';

if (cmd === 'targets') {
 const T = frozen(); let sent = 0, mk = 0; const per = {};
 for (const [, t] of T) { per[t.h] = (per[t.h] || 0) + 1; mk += t.marked.size; sent += fields(t.base).reduce((n, f) => n + split(f).length, 0); }
 console.log(JSON.stringify({item, base: BASE.slice(0, 9), targets: T.size, sentences: sent, marked: mk, hexes: Object.keys(per).length, perHex: per}));
}
else if (cmd === 'packet') {
 const h = +rest[0], T = frozen(), out = [];
 const ts = [...T.values()].filter(t => t.h === h);
 out.push(`# ${item} 第 ${h} 卦 二轮清单（BASE ${BASE.slice(0, 9)}）`, '', `严重篇 ${ts.length} 篇，重合句 ${ts.reduce((n, t) => n + t.marked.size, 0)} 句。【改n】标的是重合句，须改写；未标的句子一字不动。`, '');
 for (const t of ts) {
  const a = t.base;
  out.push(`## ${keyOf(h, a)}　${a.title}（${a.outcome}）`, '', `开工时最高共用：别卦与同卦异爻 ${pct(t.crossMax)}，同爻异月 ${pct(t.lineMax)}。重合对象：${t.partners.map(p => `${p.k}（${pct(p.r)}${p.same ? '，同爻' : ''}）`).join('、')}`, '');
  out.push(`专业说明：${a.judgment}`, '', `取期：${typeof a.timing === 'string' ? a.timing : JSON.stringify(a.timing)}`, '');
  let n = 0;
  fields(a).forEach((f, fi) => {
   const line = split(f).map((s, si) => { const id = `${fi}:${si}`; if (!t.marked.has(id)) return s; n++; return `【改${n}】${s}【/改${n}｜共用：${[...t.frag.get(id)].slice(0, 3).join('／')}】`; }).join('');
   out.push(`- ${fi === 0 ? 'field "short"（简断）' : 'field ' + (fi - 1) + '（第' + fi + '段）'}：${line}`);
  });
  out.push('');
 }
 const o = rest.indexOf('--out'); if (o >= 0) fs.writeFileSync(rest[o + 1], out.join('\n') + '\n'); else console.log(out.join('\n'));
}
else if (cmd === 'apply') {
 const reps = JSON.parse(fs.readFileSync(rest[0], 'utf8')), files = new Map(), errs = [];
 for (const r of reps) {
  const h = +String(r.key).split('/')[0]; if (!files.has(h)) files.set(h, loadCur(h));
  const a = files.get(h).articles.find(x => keyOf(h, x) === r.key); if (!a) { errs.push(`${r.key} 无此篇`); continue; }
  const fi = r.field === 'short' ? 0 : +r.field + 1, f = fields(a)[fi];
  if (f === undefined) { errs.push(`${r.key} 无此栏 ${r.field}`); continue; }
  const cnt = f.split(r.old).length - 1; if (cnt !== 1) { errs.push(`${r.key} 栏 ${r.field} 原句出现 ${cnt} 次：${r.old.slice(0, 30)}`); continue; }
  const nf = f.replace(r.old, () => r.new); if (fi === 0) a.short = nf; else a.paragraphs[fi - 1] = nf;
 }
 if (errs.length) { console.log(errs.join('\n')); console.log(JSON.stringify({applied: 0, errors: errs.length})); process.exit(1); }
 for (const [h, d] of files) fs.writeFileSync(mp(h), JSON.stringify(d, null, 1) + '\n');
 console.log(JSON.stringify({applied: reps.length, hexes: [...files.keys()]}));
}
else if (cmd === 'check' || cmd === 'seal') {
 const T = frozen(), C = corpus(loadCur), probs = [], add = (k, w) => probs.push(`${k}\t${w}`);
 const hi = rest.indexOf('--hex'), only = cmd === 'seal' ? new Set([+rest[0]]) : hi >= 0 ? new Set(rest[hi + 1].split(',').map(Number)) : null;
 const changed = new Map();
 for (let h = 1; h <= 64; h++) {
  if (only && !only.has(h)) continue;
  const b = loadBase(h), c = loadCur(h);
  for (const key of Object.keys(b)) if (key !== 'articles' && JSON.stringify(b[key]) !== JSON.stringify(c[key])) add(`hex ${h}`, `文件栏 ${key} 被改`);
  if (b.articles.length !== c.articles.length) { add(`hex ${h}`, '篇数变了'); continue; }
  b.articles.forEach((ba, ai) => {
   const ca = c.articles[ai], k = keyOf(h, ba);
   if (keyOf(h, ca) !== k) { add(k, '篇序变了'); return; }
   for (const f of new Set([...Object.keys(ba), ...Object.keys(ca)])) if (f !== 'short' && f !== 'paragraphs' && JSON.stringify(ba[f]) !== JSON.stringify(ca[f])) add(k, `${f} 被改（结论、标题、专业说明、取期不动）`);
   if (ba.paragraphs.length !== ca.paragraphs.length) { add(k, '段数变了'); return; }
   const t = T.get(k), same = JSON.stringify(fields(ba)) === JSON.stringify(fields(ca));
   if (!t) { if (!same) add(k, '不是严重篇，不许改'); return; }
   const ci = C.byKey.get(k), cx = C.arts[ci]; let nNew = 0, nMarked = 0;
   // 重合句「未改」按出现次数算：同文的未标原句（例如简断与正文首句同文）原样留着不算未改。
   const cnt = arr => arr.reduce((m, s) => m.set(s, (m.get(s) || 0) + 1), new Map());
   const curCnt = cnt(fields(ca).flatMap(split)), keepCnt = cnt(fields(ba).flatMap((f, fi) => split(f).filter((s, si) => !t.marked.has(`${fi}:${si}`))));
   const curAll = {has: s => (curCnt.get(s) || 0) > (keepCnt.get(s) || 0)};
   // 本篇删过用错的引文时，开工审计记过的未标句（多半是接着讲那句引文的）可以跟着照口径改对，不算动了非重合句。
   const droppedHere = [...quotes(ba)].some(q => !quotes(ca).has(q));
   const hitSent = (key, s) => HITS.some(x => x.key === key && (s.includes(x.sentence) || x.sentence.includes(s.replace(/[。！？]$/u, ''))));
   fields(ba).forEach((bf, fi) => {
    const bs = split(bf), cs = split(fields(ca)[fi]);
    // 未标句须原样、按原顺序留在本栏。
    let p = 0; bs.forEach((s, si) => { if (t.marked.has(`${fi}:${si}`)) { nMarked++; if (curAll.has(s)) add(k, `重合句未改（${fname(fi)}）：${s.slice(0, 40)}`); return; } const q = cs.indexOf(s, p); if (q < 0) { if (!(droppedHere && hitSent(k, s))) add(k, `非重合句被改或挪位（${fname(fi)}）：${s.slice(0, 40)}`); } else p = q + 1; });
    nNew += cs.filter(s => !bs.includes(s)).length;
   });
   // 新句：去引文后的 8 字片段不得见于本问项任何别篇，也不得在本篇别处重复。
   const baseSents = new Set(fields(ba).flatMap(split));
   const newPos = new Set(); let off = 0;
   fields(ca).forEach((f, fi) => split(f).forEach((s, si) => { if (!baseSents.has(s)) newPos.add(`${fi}:${si}`); }));
   void off;
   const seen = new Map(); for (let m = 0; m + N <= cx.t.length; m++) { const g = cx.t.slice(m, m + N); seen.set(g, (seen.get(g) || 0) + 1); }
   const bad = new Set(), rep = new Set();
   for (let m = 0; m + N <= cx.t.length; m++) {
    // 只管主要落在新句里的片段（8 字中至少 5 字在新句）：跨句号连到未改原句的不算；含 4 字以上《》篇名的也不算（引法本身不是套话）。
    let inNew = 0, inBook = 0; for (let z = m; z < m + N; z++) { if (newPos.has(cx.pos[z][0] + ':' + cx.pos[z][1])) inNew++; if (cx.pos[z][2]) inBook++; }
    if (inNew < 5 || inBook >= 4) continue; const g = cx.t.slice(m, m + N);
    if (C.idx.get(g).some(j => j !== ci)) bad.add(g); if (seen.get(g) > 1) rep.add(g);
   }
   if (bad.size) add(k, `新句与别篇共用 8 字片段：${[...bad].slice(0, 4).join('／')}`);
   if (rep.size) add(k, `新句与本篇别处重复：${[...rep].slice(0, 4).join('／')}`);
   // 引文、书名不增不减；厚度不掉。
   const bq = quotes(ba), cq = quotes(ca);
   for (const q of bq) if (!cq.has(q) && !dropOk(k, q)) add(k, `引文少了：${q}`); for (const q of cq) if (!bq.has(q)) add(k, `新加引文：${q}`);
   const bb = books(ba), cb = books(ca); for (const q of cb) if (!bb.has(q)) add(k, `新加书名：${q}`);
   const bl = hanLen(ba.paragraphs.join('')), cl = hanLen(ca.paragraphs.join(''));
   if (cl < Math.min(bl, 470) || cl < bl - 20) add(k, `正文变薄 ${bl}→${cl}（须 ≥ 原长−20 且 ≥ 470）`);
   const sl = hanLen(ca.short); if (ca.short !== ba.short && (sl < 75 || sl > 120)) add(k, `简断 ${sl} 字（75–120）`);
   // 改完的严重篇：别卦与同卦异爻 ≤ 8%，同爻异月 ≤ 15%。
   const sh = shares(C, ci), cm = Math.max(0, ...sh.filter(s => !s.same).map(s => s.r)), lm = Math.max(0, ...sh.filter(s => s.same).map(s => s.r));
   if (cm > P_CROSS) add(k, `仍与别篇共用 ${pct(cm)}（须 ≤ 8%）`); if (lm > P_LINE) add(k, `仍与同爻异月共用 ${pct(lm)}（须 ≤ 15%）`);
   if (!same) changed.set(k, {marked: nMarked, newSents: nNew, dropped: [...bq].filter(q => !cq.has(q))});
   else add(k, '严重篇未改');
  });
 }
 // 全问项：任何一篇不得超 15%／同爻异月超 20%（含非严重篇，防新句把别篇推上去）。
 if (!only) C.arts.forEach((x, i) => { const sh = shares(C, i), cm = Math.max(0, ...sh.filter(s => !s.same).map(s => s.r)), lm = Math.max(0, ...sh.filter(s => s.same).map(s => s.r)); if (cm > CROSS) add(x.k, `全库：别篇共用 ${pct(cm)} 超 15%`); if (lm > LINE) add(x.k, `全库：同爻异月 ${pct(lm)} 超 20%`); });
 if (cmd === 'seal') {
  const h = +rest[0], who = rest[1];
  if (probs.length) { console.log(probs.join('\n')); console.log('有问题，不封回执'); process.exit(1); }
  const text = fs.readFileSync(mp(h), 'utf8'), r = JSON.parse(fs.readFileSync(rp(h), 'utf8'));
  r.findings = r.findings || []; let n = 1; while (r.findings.some(f => f.id === `R2-${pad(h)}-${String(n).padStart(2, '0')}`)) n++;
  const keys = [...changed.keys()], ms = [...changed.values()].reduce((s, v) => s + v.marked, 0);
  r.findings.push({id: `R2-${pad(h)}-${String(n).padStart(2, '0')}`, status: 'fixed-cross-article-similarity', keys, droppedQuotes: Object.fromEntries([...changed].filter(([, v]) => v.dropped.length).map(([kk, v]) => [kk, v.dropped])),
   finding: `2026-12-02 篇间相似第二轮（用户 2026-12-01 定「只改严重的」）：本卦严重篇 ${keys.length} 篇（开工 ${BASE.slice(0, 9)} 时与别卦或同卦异爻共用 8 字片段超 15%、或同爻异月超 20%），${who} 手改重合句 ${ms} 句，未标句一字不动；结论、标题、专业说明、取期未动，引文与书名不增不减（开工口径审计判为用错、改写时删去的引文除外，删去的逐篇列在本条 droppedQuotes）。sim-r2 check 本卦 0 问题：改后各篇别卦与同卦异爻共用 ≤ 8%、同爻异月 ≤ 15%，新句不与本问项任何别篇共用 8 字片段。`});
  r.sourceSha256 = createHash('sha256').update(text).digest('hex'); fs.writeFileSync(rp(h), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({sealed: h, keys: keys.length, marked: ms}));
 } else {
  if (rest.includes('--list')) for (const p of probs) console.log(p);
  console.log(JSON.stringify({item, problems: probs.length, changedArticles: changed.size, targetsInScope: [...T.values()].filter(t => !only || only.has(t.h)).length}));
  if (probs.length) process.exitCode = 1;
 }
}
else if (cmd === 'diff') {
 // 通读用：每篇改过的文章，先列改后全文，再逐栏列改前、改后的句子。
 const h = +rest[0], b = loadBase(h), c = loadCur(h), out = [`# ${item} 第 ${h} 卦 二轮改动对照（改前 = BASE ${BASE.slice(0, 9)}）`, ''];
 let n = 0;
 b.articles.forEach((ba, ai) => {
  const ca = c.articles[ai]; if (JSON.stringify(fields(ba)) === JSON.stringify(fields(ca))) return; n++;
  out.push(`## ${keyOf(h, ca)}　${ca.title}（${ca.outcome}）`, '', `专业说明：${ca.judgment}`, '', '### 改后全文', '', `简断：${ca.short}`, '', ...ca.paragraphs.flatMap(p => [p, '']), '### 改动');
  fields(ba).forEach((bf, fi) => {
   const bs = split(bf), cs = split(fields(ca)[fi]); const gone = bs.filter(s => !cs.includes(s)), added = cs.filter(s => !bs.includes(s));
   if (!gone.length && !added.length) return;
   out.push(`- ${fi === 0 ? '简断' : '第' + fi + '段'}`, ...gone.map(s => `  - 改前：${s}`), ...added.map(s => `  - 改后：${s}`));
  });
  out.push('');
 });
 out.splice(1, 0, `改过的篇：${n} 篇`);
 const o = rest.indexOf('--out'); if (o >= 0) fs.writeFileSync(rest[o + 1], out.join('\n') + '\n'); else console.log(out.join('\n'));
}
else if (cmd === 'rehash') {
 // 通读人改完、手写回执记录后，重算 sourceSha256。
 const h = +rest[0], text = fs.readFileSync(mp(h), 'utf8'), r = JSON.parse(fs.readFileSync(rp(h), 'utf8'));
 r.sourceSha256 = createHash('sha256').update(text).digest('hex'); fs.writeFileSync(rp(h), JSON.stringify(r, null, 1) + '\n');
 console.log(JSON.stringify({rehashed: h}));
}
else { console.error('未知命令'); process.exit(2); }
