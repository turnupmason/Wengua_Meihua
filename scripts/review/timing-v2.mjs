// 应期第二版检查（用户 2026-12-04 定，测试者反馈「应期写不出哪天发生什么、你那天做什么」）。
// 取期只用原书有明文的取法（用户 2026-12-04：「严格遵守古籍，不要自己无中生有，任何结论必须有证据」），出处为
// sources/revised/meihua-volumes-1-3.txt：
//  吉期（成事之期）：
//   - 生体之卦卦气日：《占卦诀》792 行「便看生体之卦，于八卦时序类决其日时」，793 行「事应于生体卦气之日」，
//     《克应》823 行「生体及比和之年月为吉期」，《求名占》553 行「欲知名成之日，生体之卦气详之」，《求财占》556 行。
//     原文未限旺衰，生体之卦本月无气也取（用户定）。
//   - 无生体而有比和：取比和之卦（823 行）。
//   - 无生体无比和：只有两种有明文——求财体克用取被克之卦（557 行「卦中有体克用之卦……此卦气即见财之日」），
//     求名无克体之卦取体卦（553 行「若无克体之卦，则名易就，止看卦体时序之类，以定日期」）。其余原书不给成事之日，不许写吉期。
//  凶期：
//   - 克体之卦卦气日：793 行「有克体之卦，则事败于克体卦气之日」，823 行「克体之年月为不吉之期」。
//   - 无克体之卦：只有求财体生用取破财之日（557 行）；其余不写失败之日（体生用只可按 968 行《日应》「亦不宜体卦生之」写耗力之日）。
//  行人类（宠物找回、失联寻人）：823 行「以生体之日为归期，无生体比和之日，则归必迟」——无生体比和不给吉期。
// 以下两项是展示约定，不是原书结论：简断第三行在几处生体中按本用、两互、变用的顺序取第一处（对应 792 行即成、渐成、稍迟）；
// 宠物「约 N 天」只是起卦日到参考日期的天数。
// 每条应期：事件写那天看得见的实事，≤25 汉字、不含术语（第三行要显示）；做法写那天做什么，不以「若、如、要是、近期」起句；依据不写原书行号。
// 用法：node scripts/review/timing-v2.mjs <问项> [--hex 1,2] [--list]
import {readFileSync, existsSync} from 'node:fs';
import {independentFacts} from './monthly-lib.mjs';
import {TERMS} from './short-v4.mjs';
import {TRIGRAM_PERIOD_SPECS} from '../../src/timing-rules.js';
const [item, ...rest] = process.argv.slice(2);
const hi = rest.indexOf('--hex'), only = hi >= 0 ? new Set(rest[hi + 1].split(',').map(Number)) : null;
const GOOD = {'interview-pass': ['favourable'], 'job-change': ['switch', 'prepare'], 'promotion-pay': ['favourable'], 'workplace-stability': ['stable'],
 'relationship-establishment': ['favourable'], 'relationship-reconciliation': ['favourable'], 'new-relationship-opportunity': ['favourable'],
 'lost-pet-recovery': ['favourable'], 'missing-contact': ['favourable'], 'wealth-fortune': ['favourable']};
// 各问项「现场」用词：应期事件不许写这些（日子在起卦之后，现场的事不会刚好落在那天）。
const SCENE = {'interview-pass': /追问|问到|提问|回答|答题|作答|当场|现场|面试中|开场|开头的交谈|问答|题目|自我介绍/u};
const FAME = new Set(['interview-pass', 'promotion-pay']);
const ORDER = ['use', 'use_mutual', 'body_mutual', 'changed_use'];
const GOODK = /^(name-support|support|equal|name-body|name-overcome)$/;
const han = s => (String(s).match(/\p{Script=Han}/gu) || []).length;
const out = []; let n = 0;
for (let h = 1; h <= 64; h++) {
 if (only && !only.has(h)) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`; if (!existsSync(p)) continue;
 for (const a of JSON.parse(readFileSync(p, 'utf8')).articles) {
  n++; const k = `${h}/${a.movingLine}/${a.monthBranch}`, add = w => out.push(`${k}\t${w}`);
  const t = Array.isArray(a.timing) ? a.timing : [];
  const rel = Object.fromEntries(independentFacts(h, a.movingLine, a.monthBranch).relations.map(r => [r.role, r.type]));
  const of = type => ORDER.filter(r => rel[r] === type);
  const gen = of('use_generates_body'), eq = of('equal'), over = of('body_controls_use'), ctl = of('use_controls_body'), leak = of('body_generates_use');
  if ((GOOD[item] || []).includes(a.outcome)) {
   let need = null;
   // 求名（面试、晋升）照《求名占》553 行分两种：有克体之卦，名成之日取生体之卦气；「若无克体之卦……止看卦体时序之类，以定日期」，取体卦。
   if (FAME.has(item)) need = !ctl.length ? {roles: ['body'], kinds: /^name-body$/, why: '体卦（求名 553 行：无克体之卦，止看卦体时序）'} : gen.length ? {roles: gen, kinds: /^name-support$/, why: '生体之卦（求名 553 行：欲知名成之日，生体之卦气详之）'} : null;
   else if (gen.length) need = {roles: gen, kinds: /^(name-support|support)$/, why: '生体之卦'};
   else if (eq.length) need = {roles: [...eq, 'body'], kinds: /^(equal|name-body)$/, why: '比和之卦'};
   else if (item === 'wealth-fortune' && over.length) need = {roles: over, kinds: /^name-overcome$/, why: '体克用之卦（求财 557 行）'};
   // 判好而有克体之卦：《占卦诀》792 行「便看克体卦气阻于几日，若乾克体，阻一日，兑克体，阻二日之类推之」——按卦数计耽搁天数，
   // 阅读页与 App 自动写「约耽搁几天」，不另给日期窗口（用户 2026-12-04 定）。所以判好的篇不许有 control 条。
   for (const s of t) if (s[0] === 'control') add(`判好的阻节按原书以卦数计耽搁天数，不给日期窗口，删去这条（${s[1]}）`);
   if (FAME.has(item) && !ctl.length && t.some(s => s[0] === 'name-support')) add('无克体之卦，名成之日看体卦，生体之卦只作得助（support），不标 name-support（553 行）');
   if (need && !t.some(s => need.kinds.test(s[0]) && need.roles.includes(s[1]))) add(`判好但没有成事吉期（应取${need.why}：${need.roles.join('、')}）`);
   if (!need && !FAME.has(item) && t.some(s => GOODK.test(s[0]))) add('判好、原书此盘不给成事之日，却写了吉期');
  } else {
   // 判不好不出吉期（测试者 2026-12-04；原书 793 行「有救无害」指问凶事，不是成事之期）。
   for (const s of t) if (GOODK.test(s[0])) add(`判不好却列了吉期（${s[0]}／${s[1]}）`);
   if (ctl.length && !t.some(s => s[0] === 'control' && ctl.includes(s[1]))) add(`判不好但没有克体之卦的凶期（${ctl.join('、')}）`);
   if (!ctl.length && item === 'wealth-fortune' && leak.length && !t.some(s => s[0] === 'drain' && leak.includes(s[1]))) add(`求财判不好但没有破财之日（${leak.join('、')}）`);
  }
  for (const s of t) {
   const [, , event, hint, basis] = s;
   // 应期是起卦以后的某几天，事件只写结果那一侧看得见的事（消息、回音、通知、安排变动），不写面试现场（测试者 2026-12-04）。
   if (SCENE[item]) { const m = String(event).match(SCENE[item]); if (m) add(`事件写了现场的事「${m[0]}」，应写结果那一侧：${event}`); }
   if (han(event) > 25) add(`事件 ${han(event)} 字（≤25）：${event}`);
   for (const [name, re] of TERMS) { const m = String(event).match(re); if (m) add(`事件有术语（${name}）：${m[0]}｜${event}`); }
   if (!hint || /^(若|如|要是|近期)/.test(hint)) add(`做法缺或以若、如、要是、近期起句：${hint}`);
   if (/\d{3}\s*行|\d{3}–\d{3}/.test(basis || '')) add(`依据写了原书行号：${basis}`);
   // 结果那天（名成、事败）的做法写面试之后的事：判过写确认安排，判不过写为下一次做什么（测试者第四轮）。
   if (s[0].startsWith('name-') && !/确认|回复|答复|入职|报到|安排|通知|手续/.test(hint)) add(`名成那天的做法应写确认安排一类：${hint}`);
   if (s[0] === 'control' && !(GOOD[item] || []).includes(a.outcome) && !/下次|下一次|以后|往后|复盘|记下|总结|留着/.test(hint)) add(`事败那天的做法应写为下一次做什么：${hint}`);
   if ((s[0] === 'support' || s[0] === 'equal') && /名成之日/.test(basis || '')) add('得助条的依据重复了名成之日，删去');
   // 第五轮（试读员两人，2026-12-04）：日子可能就在起卦后一两天，事件不写时长；没到出结果那天，不写成已经通过；落选不写得生硬。
   { const m = String(event).match(/几天|迟迟|久等|一直没|盼了|晚到|晚了|好几天|多日/u); if (m) add(`事件写了时长「${m[0]}」，日子可能就在起卦后一两天：${event}`); }
   if (!/^name-|^control$/.test(s[0])) { const m = String(event).match(/后续|下一步|流程|录用|入职|通过/u); if (m) add(`出结果之前的事件写成了已经通过「${m[0]}」：${event}`); }
   { const m = String(event + hint).match(/没有你的名字|名单|落选|不在其中|此盘|这盘/u); if (m) add(`应期用词「${m[0]}」生硬或是术语腔：${event}`); }
   // 体卦名成之日按《八卦万物属类》各卦「时序」条取支（乾戌亥、坤未申、震卯、巽辰巳、坎子、离午、艮丑寅、兑酉），依据须写对（测试者第三轮查出写成五行）。
   if (s[0] === 'name-body') { const tri = independentFacts(h, a.movingLine, a.monthBranch).nodes.find(n => n.role === 'body').trigram; const spec = TRIGRAM_PERIOD_SPECS.find(x => x.trigram === tri); if (spec && (!spec.branches.every(b => String(basis).includes(b)) || /金日|木日|水日|火日|土日/.test(basis))) add(`体卦名成之日依据须照《八卦万物属类》${tri}卦时序取${spec.branches.join('、')}日：${basis}`); }
  }
 }
}
// 详断（测试者 2026-12-04，用户同意）：不写「王孔」（写王弼、孔颖达）；取期笔记（某日参……、不作录取日期）挪进应期依据；
// 第一段前两句白话起头，不带术语，术语往后放。
for (let h = 1; h <= 64; h++) {
 if (only && !only.has(h)) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`; if (!existsSync(p)) continue;
 for (const a of JSON.parse(readFileSync(p, 'utf8')).articles) {
  const k = `${h}/${a.movingLine}/${a.monthBranch}`, add = w => out.push(`${k}	${w}`), body = a.paragraphs.join('');
  if (/王孔/.test(body)) add('详断写「王孔」，应写王弼、孔颖达');
  for (const [i, para] of a.paragraphs.entries()) { const m = para.match(/[子丑寅卯辰巳午未申酉戌亥、]+日参|不作(?:录取|通过|名成)[^。]*|取期/u); if (m) add(`详断第${i + 1}段有取期笔记「${m[0]}」，挪进应期依据`); }
  // 第三轮（测试者，2026-12-04）：详断正文不出现盘面术语（旺衰、体用、五行、八卦名、月令），整句挪进「盘面」说明（chartNote）；
  // 引文要跟一句白话（由通读核）；面试不写「下一轮」（问的可能是终面），写「下一步安排」；「不必……也不」「不是……而是」每篇至多一处。
  for (const [i, para] of a.paragraphs.entries()) { const bare = para.replace(/「[^」]*」/gu, ''); for (const [name, re] of TERMS.filter(([n]) => n !== '引文' && n !== '爻名')) { const m = bare.match(re); if (m) { add(`详断第${i + 1}段有术语（${name}）「${m[0]}」，整句挪进盘面说明`); break; } } }
  // 正文白话也不许用没有所指的比喻（测试者第三轮：「帮你的一方」是谁？），照白话对照表写（CLAUDE_WORKFLOW 3c）。
  { const m = body.match(/帮你的一方|同路的一方|帮衬|往外耗|往外流|往外走|往外付出|往外给|一路出力|出力|收成|没接成|被压着|有劲|没劲/u); if (m) add(`详断用了没有所指的比喻「${m[0]}」，照白话对照表改`); }
  // 第四轮（测试者五人，2026-12-04）：专业说明（阅读页依据栏）不留内部记号；正文、简断不断人（「底子、底气」）；
  // 「打了折扣」须说清被什么削弱；判不过不写好结果的话。
  { const m = a.judgment.match(/\d{3}\s*行|按定稿|定稿回测|定稿口径|据此降档|王孔|待复核|本批|核读记录|R\d/u); if (m) add(`专业说明有内部记号「${m[0]}」`); }
  { const m = (a.short + a.title + body).match(/底子|底气|状态好|状态不错|状态一般|状态偏弱|状态差|状态不佳/u); if (m) add(`写了「${m[0]}」，是断人，改说你这边的条件`); }
  for (const s of body.split(/(?<=[。！？])/u)) if (/打了折扣/.test(s) && !/被|因|受|让|叫/.test(s)) { add(`「打了折扣」没说是什么削弱：${s.slice(0, 30)}`); break; }
  if (!(GOOD[item] || []).includes(a.outcome)) { const m = (a.short + body).match(/会有好结果|有利条件都在|结果会好|一定能|必能/u); if (m) add(`判不过却写「${m[0]}」`); }
  if (item === 'interview-pass' && /下一轮/.test([a.short, body, JSON.stringify(a.timing)].join(''))) add('写了「下一轮」，改「下一步安排」');
  const pat = (body.match(/不必[^。！？]{0,24}也不|不是[^。！？]{0,24}而是/gu) || []).length; if (pat > 1) add(`「不必……也不」「不是……而是」用了 ${pat} 处（每篇至多 1）`);
  if (/待复核|本批不改|待决|待定|待核/.test(a.judgment)) add('专业说明含改稿批注（待复核、本批不改一类），按定稿口径定下后用 judgmentCorrection 改');
  // 第五轮（试读员两人，2026-12-04）：
  const [c1 = '', a2 = ''] = String(a.short).split('\n');
  if (!(GOOD[item] || []).includes(a.outcome) && /过不了/.test(c1 + a.paragraphs[0].split(/[。！？]/u)[0])) add('判不过的结论用了生硬的「过不了」，说委婉（离通过还差一截一类），不含糊');
  { const m = (c1 + a2 + body).match(/讲了很多|讲太满|收不拢|讲偏|说得多|没讲透|答得顺|还没讲完整|讲得太|说了很多/u); if (m) add(`断定了你在面试里的表现「${m[0]}」，盘面断不出这个`); }
  { const m = (a.title + a.short + body).match(/你这边的条件|你这边条件|有有利条件/u); if (m) add(`「${m[0]}」：你这边写「处境」，「条件」只指有利条件`); }
  { const m = (a.short + body).match(/此盘|这盘|吉辞|爻辞|成局|中行|朋亡|虚己|相引/u); if (m) add(`正文、简断用了术语腔或爻辞词「${m[0]}」，换白话或先解释`); }
  { const m = (a.short + body).match(/问题不在你没有能力|看低|不用担心|自然会有|别灰心/u); if (m) add(`安慰话「${m[0]}」`); }
  { const m = body.match(/要你推动的那件事/u); if (m) add('「要你推动的那件事」没有所指，说清是什么'); }
  if (item === 'interview-pass') { const m = a.judgment.match(/晋升|在职|职场|上六开头|六五开头|另一爻|那一爻/u); if (m) add(`专业说明提到别的问项或别的爻「${m[0]}」，只讲本篇`); }
  if (a.chartNote) { const m = a.chartNote.match(/通过|宜|准备|建议|面试/u); if (m) add(`盘面栏混进了结论或建议「${m[0]}」，盘面只放盘面`); }
  const lead = a.paragraphs[0].split(/(?<=[。！？])/u).slice(0, 2).join('').replace(/「[^」]*」/gu, '');
  for (const [name, re] of TERMS) { const m = lead.match(re); if (m) { add(`详断第一段前两句有术语（${name}）「${m[0]}」，白话起头、术语后移`); break; } }
 }
}
// 套话每卦限量（试读员：多篇一个模子）。
for (let h = 1; h <= 64; h++) {
 if (only && !only.has(h)) continue;
 const p = `sources/editorial/${item}/monthly/hex-${String(h).padStart(3, '0')}.json`; if (!existsSync(p)) continue;
 const arts = JSON.parse(readFileSync(p, 'utf8')).articles, txt = a => [a.title, a.short, ...a.paragraphs, JSON.stringify(a.timing)].join('');
 for (const [re, max, name] of [[/打了折扣/u, 12, '打了折扣'], [/翻不过|帮不上|补不上/u, 12, '翻不过、帮不上、补不上'], [/整盘没有一处对你有利/u, 6, '整盘没有一处对你有利'], [/虽未成，仍可|未成，仍可|未成，也/u, 6, '虽未成，仍可'], [/确认后续安排|确认后续/u, 12, '确认后续安排'], [/补来一份|补来一段|补发了/u, 8, '补来一份']]) {
  const c = arts.filter(a => re.test(txt(a))).length; if (c > max) out.push(`hex ${h}\t套话「${name}」见于 ${c} 篇（每卦至多 ${max}）`);
 }
}
if (rest.includes('--list')) for (const x of out) console.log(x);
console.log(JSON.stringify({item, articles: n, problems: out.length}));
if (out.length) process.exitCode = 1;
