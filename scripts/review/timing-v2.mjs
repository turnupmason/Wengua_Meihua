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
//   - 求名有生体之卦，不论有无克体之卦，名成之日都取生体之卦气（用户 2026-12-04 定）：553 行「欲知名成之日，生体之卦气详之」、
//     793 行，823 行原书亲举「问求名则乾为体，看卦中有坤、艮，则断其辰、戌、丑、未之土月日……此为吉事生体之应」。
//     553 行后半句「止看卦体时序」只用在无生体（也无比和）之盘。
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
   if (FAME.has(item)) need = gen.length ? {roles: gen, kinds: /^name-support$/, why: '生体之卦（553 行「欲知名成之日，生体之卦气详之」，823 行乾体见坤艮断土日）'} : eq.length ? {roles: [...eq, 'body'], kinds: /^(equal|name-body)$/, why: '比和之卦（823 行）'} : !ctl.length ? {roles: ['body'], kinds: /^name-body$/, why: '体卦（求名 553 行：无克体之卦，止看卦体时序）'} : null;
   else if (gen.length) need = {roles: gen, kinds: /^(name-support|support)$/, why: '生体之卦'};
   else if (eq.length) need = {roles: [...eq, 'body'], kinds: /^(equal|name-body)$/, why: '比和之卦'};
   else if (item === 'wealth-fortune' && over.length) need = {roles: over, kinds: /^name-overcome$/, why: '体克用之卦（求财 557 行）'};
   // 判好而有克体之卦：《占卦诀》792 行「便看克体卦气阻于几日，若乾克体，阻一日，兑克体，阻二日之类推之」——按卦数计耽搁天数，
   // 阅读页与 App 自动写「约耽搁几天」，不另给日期窗口（用户 2026-12-04 定）。所以判好的篇不许有 control 条。
   for (const s of t) if (s[0] === 'control') add(`判好的阻节按原书以卦数计耽搁天数，不给日期窗口，删去这条（${s[1]}）`);
   if (FAME.has(item) && gen.length && t.some(s => s[0] === 'name-body')) add('盘中有生体之卦，名成之日取生体之卦气（823 行乾体见坤艮断土日），不取体卦时序，删去 name-body 条');
   { const nodes = independentFacts(h, a.movingLine, a.monthBranch).nodes, el = r => nodes.find(x => x.role === r)?.element; const ns = t.filter(s => s[0] === 'name-support').map(s => el(s[1])); for (const s of t) if (s[0] === 'support' && ns.includes(el(s[1]))) add(`得助条（${s[1]}）与名成之日同一五行、同一批日子，删去，免得同一天两件事`); }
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
  // 第六轮（试读员两人复读，2026-12-04）：
  // 原书「成迟」不换算成日子，日期照原书另取，所以正文、简断、专业说明都不拿快慢说出结果的时间（引文里的原话除外）；
  // 「刻期而至」与「成迟」并举会自相矛盾，面试不引。
  const good = (GOOD[item] || []).includes(a.outcome), noQ = s => String(s).replace(/「[^」]*」/gu, '');
  { const m = noQ(a.title + a.short + body + a.judgment).match(/来得慢|慢一些|慢一点|慢些|慢慢|成而慢|成而迟|成得迟|成得更迟|快不起来|快不了|不会太快|来得快|快慢|耐着性子|别催|不必去催|不必催/u); if (m) add(`拿快慢说出结果的时间「${m[0]}」：原书的迟不换算成日子，正文只讲费力，专业说明照实说迟早原书没给`); }
  if (item === 'interview-pass' && /刻期/.test(a.judgment + body)) add('引了「刻期而至」，与「成迟」并举自相矛盾，面试不引');
  if (good) { const m = (a.short + body).match(/前提是|才用得上|才能成|才能过|要你自己用上|等你把|一处处确认就能|只要你/u); if (m) add(`判能过写成了有条件「${m[0]}」（能否类不附条件）`); }
  if (!good) { const m = (a.short + body).match(/不论结果|无论结果|不管结果/u); if (m) add(`判不过写「${m[0]}」，结论已定，不要两头说`); }
  { const m = (body + JSON.stringify(a.timing)).match(/有人替你|有人帮你|有人转来|有人打听|替你打听|你之前漏交|漏交|失手/u); if (m) add(`凭空添了人物或经过「${m[0]}」`); }
  if (!good && /过不了|定为过不了/.test(a.judgment)) add('专业说明写「过不了」，写「不能通过」或「离通过还差一截」');
  { const m = (a.short + body).match(/牵住|牵制|牵着|盘里|盘中|盘面|这套判法|有气|那一环/u); if (m) add(`正文、简断用了盘面腔「${m[0]}」，说清是什么事`); }
  { const m = (a.short + body).match(/最(?:多|少|重|轻|大|小|强|弱|难|易|薄|厚)/u); if (m) add(`「${m[0]}」没有比较对象，删去或说清跟什么比`); }
  { const m = (a.short + body).match(/是这一回的毛病|你的毛病|图轻松|等人代答|有人替你完成|只等|自行顺遂|无所不能/u); if (m) add(`断人或说教「${m[0]}」`); }
  if (/条件/.test(String(a.title).replace(/有利条件/gu, ''))) add(`标题的「条件」当前提用：${a.title}`);
  { const own = a.monthBranch, other = (a.judgment.match(/[子丑寅卯辰巳午未申酉戌亥](?:[、]?[子丑寅卯辰巳午未申酉戌亥])*月/gu) || []).filter(x => x.replace(/[、月]/gu, '') !== own); if (other.length || /各月|这两个月|其他月份|别的月/.test(a.judgment)) add(`专业说明谈到了别的月份「${other[0] || '各月'}」，只讲本月`); }
  if (/后续仍按实际|以实际信息为准|按实际确认|以实际消息为准/.test(JSON.stringify(a.timing))) add('应期依据有没有所指的「按实际确认」一类话，删去');
  // 第七轮（试读员两人第三次读，2026-12-04）：
  // 取期卦位顺序：名成之日取生体之卦按本用、两互、变用的第一处；耗力按变用、本用、两互的第一处（与第三行同序）。
  const t = Array.isArray(a.timing) ? a.timing : [], rel = Object.fromEntries(independentFacts(h, a.movingLine, a.monthBranch).relations.map(r => [r.role, r.type]));
  { const G = ['use', 'use_mutual', 'body_mutual', 'changed_use'].filter(r => rel[r] === 'use_generates_body'), L = ['changed_use', 'use', 'use_mutual', 'body_mutual'].filter(r => rel[r] === 'body_generates_use');
    for (const s of t) { if (s[0] === 'name-support' && FAME.has(item) && G.length && s[1] !== G[0]) add(`名成之日应取${G[0]}（本用、两互、变用的第一处生体之卦），现取${s[1]}`); if (s[0] === 'drain' && L.length && s[1] !== L[0]) add(`耗力条应取${L[0]}（变用、本用、两互的第一处），现取${s[1]}`); }
    // 判不好：盘中有体生用之卦就列耗力条，不论旺衰（与吉期「本月无气也取」同理），标准全卦一致。
    if (!good && item === 'interview-pass' && L.length && !t.some(s => s[0] === 'drain')) add(`判不好、盘中有体生用之卦（${L.join('、')}），缺耗力条`); }
  for (const s of t) if (s[0] === 'drain' && /力气|精力|工夫|费力/.test(s[2])) add(`耗力条事件又写了费力（阅读页会自动补「要多花些精力」）：${s[2]}`);
  if (a.chartNote) { const m = a.chartNote.match(/成而迟|成迟|可成|不成|能成|名易|吉事/u); if (m) add(`盘面栏写了结论「${m[0]}」，盘面只放旺衰与生克`); }
  { const m = (a.title + a.short + body).match(/扛得住|担得起|担得住|承受得住|撑得住|扛得起|吃得消/u); if (m) add(`评价人「${m[0]}」，只说你这边的处境`); }
  { const m = (a.title + a.short + body + JSON.stringify(a.timing)).match(/别把|不把[^。]{0,12}(?:理解|当成|当作)|理解为|误作|误当|当成你的|托大|打包票|省事|代替自己判断|替自己作答|幸好有人|护着旧/u); if (m) add(`说教或暗指读者会犯错「${m[0]}」，写成正面做法`); }
  { const m = (a.short + body).match(/不安|安心|担心|焦虑|害怕|紧张/u); if (m) add(`替读者断心意「${m[0]}」`); }
  { const m = (a.title + a.short + body).match(/有利条件来了|有利条件[^。]{0,8}(?:理解|用上|辨明|判断)|小范围|此局|改过的做法|往届|所需的两样|两样都/u); if (m) add(`没有所指或说不通「${m[0]}」`); }
  { const m = JSON.stringify(a.timing).match(/不预设|通知形式|经历表/u); if (m) add(`应期没有所指「${m[0]}」`); }
  { const own = a.paragraphs.join('').match(/[初上][六九]|[六九][二三四五]/gu) || [], line = ['初', '二', '三', '四', '五', '上'][a.movingLine - 1]; const bad = own.filter(x => !x.includes(line)); const m = body.replace(/「[^」]*」/gu, '').match(/小象|阴爻|阳爻|爻位/u); if (bad.length) add(`正文提到别的爻「${bad[0]}」，读者不知道是什么，改白话`); if (m) add(`正文术语「${m[0]}」没解释，改白话`); }
  { const m = (a.short + body).match(/刚面完|面完|还记得清|答题时|面试时|面试中|从容地发挥|临场/u); if (m) add(`假定了面试已做完或还没开始「${m[0]}」，写成前后都用得上的话`); }
  if (good) { const m = (a.title + a.short + body).match(/可成[，。]?$|确认可成|主要靠|要自己备齐|事先备齐|要你自己理清|只是每一步|即可|别硬推/u); if (m) add(`判能过写成了有条件或把建议塞进结论「${m[0]}」`); }
  if (/合于中道|合乎中道/.test(a.judgment + body) && /王弼|孔颖达/.test(a.judgment + body)) add('王弼、孔颖达把「中行」读作六五（得配六五之中），「合乎中行之道」是朱熹的说法，分开写');
  if (/否不由于告命/.test(body + a.judgment) && /不相干|无关|不涉及/.test(body)) add('程颐「否不由于告命」是解释为什么说吝不说凶，不能推出与面试结果不相干');
  // 第八轮（试读员两人第四次读，2026-12-04）：体克用只说「要你自己多费力」，原书没说是什么事，不坐实成谈判、争取一类具体安排，也不教谈判做法；
  // 有利条件是卦里的情形，不是读者能拿来用的东西；不凭空写对方补来什么；结论行不用落实、着落一类空话。
  { const m = (a.title + a.short + body).match(/谈定|说定|谈妥|谈拢|敲定|说服|去争取|需你开口|能让的|不能让|要谈|去谈|谈之前|出面/u); if (m) add(`把「要你多费力」坐实成了具体的谈判安排「${m[0]}」：原书没说是什么事，只说费力`); }
  { const m = (a.title + a.short + body).match(/认真利用|可用时|有效补充|外来支持|支持有限|没到手的支持|帮助没落实|外部帮助|好条件宜用来|余力|能承担|承担较多/u); if (m) add(`把有利条件写成能拿来用的东西或评价承受力「${m[0]}」`); }
  { const m = (a.short + body).match(/对方补来|对方给的|对方若|对方发来的|对方来信|依反馈|反馈调整/u); if (m) add(`正文、简断凭空写了对方会做的事「${m[0]}」（应期栏才写那天的事）`); }
  { const m = c1.match(/落实|着落|落得实|落稳|踏实/u); if (m) add(`结论行用了空话「${m[0]}」，说清能过或不能过、难在哪`); }
  if (!good && /补充|补材料|补一段|说明/.test(c1)) add('判不过的结论行把「要你补充」写成没过的原因，读者会和耗力日的补材料混淆；写结局只有你的付出、没有回来的帮助');
  { const m = body.match(/硬撑|放松辨别|全部保证|当成现成|当成已经具备|代替判断|让熟悉代替|代替实际/u); if (m) add(`说教「${m[0]}」`); }
  if (/本义是/.test(body)) add('「本义是」会被当成引朱熹《本义》，改「原意是」');
  { const m = a2.match(/^(通知到了|收到通知|结果落定后|接到通知)/u); if (m && good) add(`建议行以「${m[0]}」开头，简断建议写现在做什么（这一步应期栏已写）`); }
  // 第九轮（试读员两人第五次读，2026-12-04）：
  // 有利条件被削弱，不写成你费的力造成的（盘上是另一卦克它，专业说明已讲）；中途两件事分开讲，不在同一句里既费力又平顺。
  { const m = body.match(/(?:你|多做|多下|费力|功夫|多投入|多花)[^。；]{0,16}(?:压薄|冲淡|分走|分去|削|压掉|压下)/u); if (m) add(`把有利条件被削弱写成了你费力造成的「${m[0]}」`); }
  { const m = body.match(/除此之外中途平顺|中途本身也?平顺|中途另外也都平顺|中途其余部分|其余部分也平顺/u); if (m) add(`中途既费力又平顺「${m[0]}」：把中途两件事分开讲`); }
  if (good && !/有利|没有阻碍|无阻碍|没有一道阻碍|一路|顺/.test(c1)) add(`判能过的结论行只说难处，没说为什么能过：${c1}`);
  if (!good) { const m = (c1 + a.paragraphs[0]).match(/帮助回来|回来的帮助|没有帮助回/u); if (m) add(`「${m[0]}」没有所指，写结果那一段没有对你有利的条件`); }
  if (!good) { const m = JSON.stringify(a.timing).match(/签名|签字|背景调查|入职|录用|薪资|offer/u); if (m) add(`判不过的应期事件像录用信号「${m[0]}」`); }
  { const m = body.match(/得不到补充|缺补充|仍缺补充|结局有补充|能得到补充|补得实在|补回付出/u); if (m) add(`「补充」用在有利条件上，和你补材料混了「${m[0]}」，有利条件写「补回来」或直说`); }
  { const m = (a.short + body).match(/那一位|下面的贤者|那位贤者|居中为主的|刚强居中的/u); if (m) add(`古注里的人没交代是谁「${m[0]}」，改白话或删去`); }
  { const m = (Array.isArray(a.timing) ? a.timing : []).map(s => s[3]).join('').match(/支持|帮助/u); if (m) add(`应期做法里「${m[0]}」没有所指`); }
  if (/相先/.test(body) && /抢着|争先/.test(body)) add('程颐「不唯志在相先」：相先是互相推举，不唯是不只是，不能解成抢着往前');
  if (/窘迫/.test(body)) add('「吝」是羞吝、难堪，不写窘迫');
  // 第十轮（试读员两人第六次读，2026-12-04）：
  const gen = Object.keys(rel).filter(r => rel[r] === 'use_generates_body' && r !== 'body_inherited'), ctl = Object.keys(rel).filter(r => rel[r] === 'use_controls_body' && r !== 'body_inherited');
  if (/羞吝/.test(body.replace(/「[^」]*」/gu, ''))) add('正文「羞吝」没译成白话，写「难堪」并说明讲的是局势');
  if (/「艰贞无咎，于食有福」/.test(body)) add('「艰贞无咎，于食有福」跳过了「勿恤其孚」，不能放在一对引号里当连续原话');
  { const m = a.judgment.match(/最(?:为|是)?(?:吃力|难|重|轻|弱|强)/u); if (m) add(`专业说明「${m[0]}」没有比较对象`); }
  if (!good) { const m = (Array.isArray(a.timing) ? a.timing : []).filter(s => s[0] === 'drain').map(s => s[2]).join('').match(/时段|另约|约一个|联系时间|方便联系|约时间|下一轮/u); if (m) add(`判不过的耗力事件像进下一轮的信号「${m[0]}」，换中性的事`); }
  { const m = (a.short + body).match(/不在你讲得|不在话多话少|不在材料多少|不在你讲|不在你的表现/u); if (m) add(`安慰口气「${m[0]}」，盘面断不出你讲得怎样，删去`); }
  if (!good && !gen.length) { const m = (a.short + body).match(/换回来的少|补回来的少|支持少|有利条件少/u); if (m) add(`整卦没有有利条件，却写「${m[0]}」，统一写没有`); }
  if (good && ctl.length) { const m = body.match(/过程和结果都比较顺|都比较顺|一路都顺|全程都顺/u); if (m) add(`有阻碍（中途可能耽搁）却写「${m[0]}」`); }
  if (!good && !/没有|缺|阻碍|不利|找不到|不见|无有利/.test(c1)) add(`判不过的结论行没说差在哪：${c1}`);
  // 第十二轮（八位真人测试者，用户 2026-12-04 定四条）：
  // 1. 耗力日事件泛说：原书只说这天耗力，没说是什么事，不编文件名、附件、联系人一类细事。
  for (const s of t) if (s[0] === 'drain') { const m = String(s[2]).match(/文件名|附件|邮箱|电话|签名|职位编号|编号|联系人|空档|字数|格式|模板|扫描|身份|表格|问卷|系统|链接|简历|作品|样例|方案|对比|证明|视频|时段|时间/u); if (m || !/材料|内容|说明|准备|解释/.test(s[2])) add(`耗力日事件要泛说（原书只说这天耗力）：${s[2]}`); }
  // 2. 「对你有利的条件」每篇第一次出现时说明大致对应外在的机会、时机一类；削弱只说帮得不多。「你这边的处境」同样说明一次。
  if (/有利/.test(body) && !/机会|时机/.test(body)) add('用了「对你有利的条件」却没说明它大致指外在的机会、时机一类');
  if (/处境/.test(body) && !/你自己这一方|你自身/.test(body)) add('用了「你这边的处境」却没说明它指你自己这一方的情况');
  { const m = (a.short + body).match(/分去|压薄|冲淡|折去|分走|压掉|压去|削弱|削去|被削|削薄/u); if (m) add(`削弱写成了「${m[0]}」，只说帮得不多`); }
  // 3. 第二段只留爻辞原话和白话，不点古人名字（古注在折叠栏的专业说明里）；不说「这一爻」；正文引号至多两处。
  { const m = body.match(/王弼|孔颖达|程颐|朱熹|程传|本义|伊川|古注|注家/u); if (m) add(`正文点了古注「${m[0]}」，古注留在折叠栏`); }
  { const bare = body.replace(/「[^」]*」/gu, ''); const m = bare.match(/爻|断开的线|征吉/u); if (m) add(`正文术语「${m[0]}」，改白话`); }
  { const q = (body.match(/「[^」]*」/gu) || []).length; if (q > 2) add(`正文引号 ${q} 处（至多 2）`); }
  // 4. 第三到五段口语、贴本月：不用书面腔。
  { const m = body.match(/而非|并非|更有实质|机械地|乃是|予以|亦即|方为|之所在|对依据负责|守正要求|实质/u); if (m) add(`书面腔「${m[0]}」，改口语`); }
  // 小处：判能过的上六不写吓人的话；判不过的建议行面试前后都用得上。
  if (good) { const m = (a.short + body).match(/城已塌|城塌|塌|由盛转衰|转衰|衰败/u); if (m) add(`判能过却写了吓人的话「${m[0]}」`); }
  if (!good && /^(下次|下一次|再面试|再次面试)/.test(a2)) add(`判不过的建议行只指向下一次面试，没顾到面试还没去的人：${a2}`);
  if (good && /费力|费劲|吃力/.test(c1) && /畅通|顺/.test(c1)) add(`结论行前后打架：${c1}`);
  // 一层间接作用（定稿「彼灭其吉」「稍解其穷」）：生体之卦受克一律算帮得少了，克体之卦受克算阻碍减弱但仍在；
  // 正文不写「影响不大、没怎么受影响」，免得和盘面栏「减薄」、和结论「照样挡住」相反（第十二轮协调者核出）。
  { const m = body.match(/影响不大|没怎么受影响|影响很小|没受什么影响|影响有限/u); if (m) add(`「${m[0]}」与一层间接作用相反：有利条件受克写帮得不多，阻碍受克写减弱了一些、仍挡在那里`); }
  // 第十三轮（试读员两人按八类读者读，2026-12-04）：
  { const bare = body.replace(/「[^」]*」/gu, ''); const m = bare.match(/古人|前人|有人解释|有人提醒|一种说法|另一种说法|注家|这一处的原话|这一处讲|守正|戒惧|中道|守中|天地交接|后半句|前后两句|前两句|后一句|这句话后面/u); if (m) add(`正文仍带古注或没讲开的古文词「${m[0]}」：第二段只留原话、白话和一句面试提醒`); }
  if (good) { const m = body.match(/走到头|往回落|往下走|人心|离散|已散|要转|就会转|过半|反复|盛到头|最后一步|要变/u); if (m) add(`判能过却写了让人担心的话「${m[0]}」，爻辞讲成一句「顺的时候也要留心」一类提醒`); }
  if (good) { const m = body.match(/处境[^。；]{0,10}(?:所以能成|所以可以成|才能成)|靠的是你这边处境|处境好[^。；]{0,6}所以/u); if (m) add(`把处境好写成能过的原因「${m[0]}」：能过是因为没有阻碍、有对你有利的条件`); }
  { const m = (a.short + body).match(/不会白费|能得到所求|你有自己的本事|你有经验/u); if (m) add(`安慰或断人「${m[0]}」`); }
  if (/耽搁几天/.test(body)) add('正文写「耽搁几天」，与简断「消息可能再晚约N天」统一');
  // 「照常去」第十六轮起不再篇篇要求（App 已可填面试日期；篇篇都写成了套话），改为每卦限量。
  { const m = body.match(/帮到你的有限|本来很足[^。]{0,8}帮得不多/u); if (m) add(`有利条件本身足、受克后的说法「${m[0]}」：与阻碍一侧对称，写「帮到你的少了一些」`); }
  // 第十四轮（试读员两人第二次按八类读者读，2026-12-04）：
  // 判不过的原因照原书《占卦诀》「如占吉事，无生体之卦，有克体之卦，则事不谐矣」：缺有利条件和有阻碍两样一起，不说阻碍不定输赢。
  { const m = (a.short + body + a.judgment).match(/不是定输赢|不定输赢|只是路上好不好走|成不成，?(?:原书)?看的是|单这一点|失在消耗|不在阻挡|关系的只是/u); if (m) add(`没过的原因说成只看有利条件或只在消耗「${m[0]}」：原书是没有有利条件、又有阻碍，两样一起才不成`); }
  if (/处境/.test(c1)) add(`结论行提了处境：${c1}（结论行只说能不能过和差在哪、靠什么）`);
  if (/亲事|这门亲/.test(body) && !/嫁妹|帝乙|嫁女|出嫁/.test(body)) add('「这门亲事」没交代：先说原话讲帝乙嫁妹');
  { const m = String(a.title).match(/戒满|恃|慎守|落明|根脉|会变|变化|拿得出|见识|有能力|本事|经验|处境/u); if (m) add(`标题用了书面词、断人或让人担心的话「${m[0]}」：${a.title}`); }
  { const m = (a.short + body).match(/(?<!离通过)(?<!离录用)还差一截|结局在你额外的付出上|已约好却没去|力气有限|不必发愁|开头说的那一样|这句原话描绘的是一种局势/u); if (m) add(`说不清或断人「${m[0]}」`); }
  { const m = body.match(/赞同证明不了|不等于所做的事一定合适|附和|收着用力|不靠加力|看方向|艰危|找苦吃/u); if (m) add(`正文仍带注家的意思「${m[0]}」，第二段只讲原话字面和一句面试提醒`); }
  if (a.chartNote) { const m = a.chartNote.match(/可补|没有转成|换来|补回|转成/u); if (m) add(`盘面栏写了结论「${m[0]}」`); }
  // 第十五轮（试读员第三次按八类读者读，2026-12-04）：
  // 判不过的第一句说对原因：有克体之卦的写没有有利条件又有阻碍；无克体之卦（结局体生用）的写结局要你额外付出、原书说这种情形办不成（体生用，名不可就）。不拿付出、处境打头。
  if (!good) { const first = (a.paragraphs[0].match(/^[^。]*。/u) || [''])[0] + (a.paragraphs[0].split('。')[1] || '');
    if (ctl.length && !(/有利/.test(first) && /阻碍|拦/.test(first))) add(`判不过第一句没说对原因（应为没有有利条件、又有阻碍）：${first.slice(0, 40)}`);
    if (!ctl.length && /有利条件/.test(c1)) add(`无阻碍的判不过，结论行仍拿缺有利条件当原因（应为结局要你额外付出，原书说这种情形办不成）：${c1}`);
    { const m = first.match(/处境|付出却|投入却|精力没有换回|换不回/u); if (m && ctl.length) add(`判不过第一句拿「${m[0]}」打头，原因应先说没有有利条件又有阻碍`); } }
  { const m = body.match(/放下身段|放低身段|降身|愿意和人结合|和人结亲|结伴往前的好处/u); if (m) add(`正文仍是注家的引申「${m[0]}」，第二段只讲原话字面`); }
  if (a.chartNote) { const m = a.chartNote.match(/不足以补|仍能补接|补接|不足以/u); if (m) add(`盘面栏写了结论「${m[0]}」`); }
  { const m = String(a.title).match(/肯|含混|兼顾之中|相成|所凭|强推|换取完整|无据处|守护|根基|恃/u); if (m) add(`标题书面腔或评人「${m[0]}」：${a.title}`); }
  { const m = body.match(/就出不了错|就站得住|一定能|准能/u); if (m) add(`许诺「${m[0]}」`); }
  // 第十六轮（试读员第四次按八类读者读，2026-12-04）：
  if (!good && !ctl.length && !/办不成|成不了|原书/.test(c1)) add(`无阻碍的判不过，结论行要说原书说这种情形办不成，不能只写要你多准备（读成多准备就能过）：${c1}`);
  { const m = (a.short + body).match(/只要你|单方面|只剩你在付出|只有你在付出/u); if (m) add(`「${m[0]}」会读反或读成对方不理你`); }
  { const m = (a.short + body).match(/你这边(?:本月|这个月)?(?:偏)?弱/u); if (m) add(`「${m[0]}」少了「处境」，读来像说你本人`); }
  { const m = (a.short + body + JSON.stringify(a.timing)).match(/没有选上你|没选上你|没有你/u); if (m) add(`落选写得针对个人「${m[0]}」`); }
  { const m = body.match(/就不会出错|就不出错|就出不了错/u); if (m) add(`许诺「${m[0]}」（无咎写「就没有过错」）`); }
  if (!good) { const m = body.match(/几乎不费|几乎没影响|几乎不碍事|几乎没有分量/u); if (m && ctl.length) add(`阻碍是没过的原因之一，却写「${m[0]}」`); }
  { const m = body.match(/阻碍[^。]{0,8}(?:仍有分量|依旧不轻|不轻)/u); if (m) add(`受克的阻碍写成「${m[0]}」，写减弱了一些、仍在`); }
  if (/成迟/.test(a.judgment) && rel.changed_use !== 'body_controls_use' && rel.use !== 'body_controls_use') add('结局不是体克用，专业说明却引「名可成，但成迟」：以结局为终应，体克用只在中段时只说中段费力');
  if (/正文里?作(?:一句)?提醒/.test(a.judgment) && !/提醒|留心|留神/.test(body)) add('专业说明说正文里作提醒，正文却没有');
  { const m = String(a.title).match(/须|着落|收得回|铺陈|余地|应守|分寸|化为|边界|照看|根本|谦和|虚心|所担|承担|为何/u); if (m) add(`标题书面腔「${m[0]}」：${a.title}`); }
  if (good) for (const s of t) if (/^name-/.test(s[0])) { const m = String(s[3]).match(/仍按|仍先|仍围绕|往后也|照依据调整|按实际讲|只写已经定下|先说清你负责|先标出来/u); if (m) add(`名成那天的做法后半句没有所指「${m[0]}」：只写确认安排一类实事`); }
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
 // 第六轮：高频句每卦限量；同一爻各月第一、二段不许像同一段话换词（三字组相似度 ≤0.30）。
 for (const [re, max, name] of [[/需要你主动推进/u, 8, '需要你主动推进'], [/没有挡你的事/u, 8, '没有挡你的事'], [/就足以让事情不成/u, 4, '就足以让事情不成'], [/结果出来前后/u, 4, '结果出来前后'], [/不另取日子/u, 3, '不另取日子'], [/只作一句提醒/u, 3, '只作一句提醒'], [/一句吉话要把结论翻过来|吉话要把结论翻/u, 3, '一句吉话要把结论翻过来'], [/城墙塌回了护城河/u, 3, '城墙塌回了护城河'], [/分清/u, 8, '分清'], [/讲清前提|前提讲清/u, 6, '讲清前提']]) {
  const c = arts.filter(a => re.test(txt(a))).length; if (c > max) out.push(`hex ${h}\t套话「${name}」见于 ${c} 篇（每卦至多 ${max}）`);
 }
 // 第七轮高频句限量。
 for (const [re, max, name, f] of [[/守正也难免难堪|难免难堪/u, 3, '守正也难免难堪'], [/承诺/u, 6, '承诺'], [/通过以后/u, 4, '通过以后'], [/下次面试也用得上|这次之后也照这样|以后也用得上/u, 6, '下次面试也用得上'], [/一句吉话要把结论翻过来/u, 12, '专业说明里「一句吉话要把结论翻过来」', a => a.judgment], [/记下来，下次先/u, 3, '记下来，下次先'], [/王弼[^。]{0,40}程颐[^。]{0,60}朱熹/u, 18, '第二段三家古注全列', a => a.paragraphs[1] || '']]) {
  const c = arts.filter(a => re.test(f ? f(a) : txt(a))).length; if (c > max) out.push(`hex ${h}\t套话「${name}」见于 ${c} 篇（每卦至多 ${max}）`);
 }
 // 第八轮：换词躲限量的套话按意思限量。
 const fail = arts.filter(a => !(GOOD[item] || []).includes(a.outcome)), lastSent = a => (a.paragraphs.at(-1).match(/[^。！？]+[。！？]?$/u) || [''])[0];
 for (const [arr, re, max, name, f] of [
  [fail, /下次|下一次|之后也|以后也|同样适用|照样|一样有用|也用得/u, 8, '判不过的末句「下次也用得上」一类', lastSent],
  [fail, /记下|记一笔|留着下次|下次照/u, 8, '事败那天做法「记下来、留着下次」一类', a => (Array.isArray(a.timing) ? a.timing : []).filter(s => s[0] === 'control').map(s => s[3]).join('')],
  [arts, /只作一句提醒|只作提醒|只是提醒|两回事|无关|不落在这一轮/u, 4, '上六「只作一句提醒、不落在这一轮」一类', a => a.paragraphs[1] || ''],
  [arts, /已落实的和待争取|设想不说成亲历|设想和亲历/u, 4, '「设想不说成亲历、已落实和待争取分开」一类', a => a.paragraphs.join('')],
  [arts, /分开写|分开讲|两栏|分成两|你做的和别人做的/u, 6, '「你做的和别人做的分开写」一类', a => a.short + a.paragraphs.join('')],
  [arts, /补交|补一段|补一份|补材料|补充材料|补些材料|补.{0,4}说明/u, 12, '耗力事件「对方请你补材料」一类', a => (Array.isArray(a.timing) ? a.timing : []).filter(s => s[0] === 'drain').map(s => s[2]).join('')],
  [arts, /当成/u, 6, '「当成」', a => a.paragraphs.join('')],
  // 第九轮：按意思再放宽一层。
  [fail, /记下|记一笔|留着|下次照|照此讲/u, 6, '事败那天「记下、留着、照此讲」一类', a => (Array.isArray(a.timing) ? a.timing : []).filter(s => s[0] === 'control').map(s => s[3]).join('')],
  [arts, /设想|亲历/u, 4, '「设想、亲历」一类', a => a.paragraphs.join('')],
  [arts, /分开|两栏|归给别人/u, 6, '「分开讲、两栏」一类', a => a.short + a.paragraphs.join('')],
  [arts, /备齐/u, 6, '「备齐」', a => a.short + a.paragraphs.join('')],
  [arts, /你这边能做的/u, 3, '「你这边能做的」', a => a.paragraphs.join('')],
  [arts, /守中道的意思|照这一爻/u, 3, '「照这一爻守中道的意思」', a => a.paragraphs.join('')],
  [arts, /答应的事|答应/u, 3, '「答应的事」', a => a.paragraphs.join('')],
  [arts, /通知|通过以后|也照这个/u, 4, '正文末句「接到通知后、通过以后也照这个」一类', lastSent],
  [arts, /变动/u, 8, '「变动」', a => a.paragraphs.join('')],
  [arts, /^你这边(?:的)?处境/u, 8, '末段以「你这边处境」开头', a => a.paragraphs.at(-1)],
  [arts, /你这边要做的/u, 3, '「你这边要做的」', a => a.paragraphs.join('')],
  [arts, /的这个月/u, 3, '末段以「……的这个月」开头', a => (a.paragraphs.at(-1).match(/^[^，。]*/u) || [''])[0]],
  [arts, /，(?:也|仍)/u, 24, '标题「……，也／仍要……」句式', a => String(a.title)],
  [arts, /照实/u, 12, '「照实」', a => a.short + a.paragraphs.join('')],
  [arts, /不等于/u, 8, '「不等于」', a => a.paragraphs.join('')],
  [arts, /没必要|犯不着/u, 6, '「没必要、犯不着」', a => a.paragraphs.join('')],
  [arts, /成立的[^。]{0,8}留|失效的[^。]{0,6}放|留着成立|放下失效/u, 3, '「成立的留着、失效的放下」一类', a => a.paragraphs.join('')],
  [arts, /已定[^。]{0,10}待确认|已落实[^。]{0,10}待/u, 4, '「已定的和待确认的分开」一类', a => a.paragraphs.join('')],
  [fail, /照常去|照常参加|还是去|照去|照样去/u, 12, '判不过的「还没去的照常去」', a => a.paragraphs.join('')],
  // 第十轮：按意思再收一层。
  [arts, /答应|应承|应下/u, 3, '「答应、应承」一类', a => a.short + a.paragraphs.join('')],
  [arts, /如实归属|是谁做的|出自谁|如实分开|如实归给|归给别人|别人负责的部分/u, 6, '「别人的贡献如实归属」一类', a => a.short + a.paragraphs.join('')],
  [arts, /设想|亲历|推想/u, 4, '「设想、亲历、推想」一类（连简断）', a => a.short + a.paragraphs.join('')],
  [arts, /中道/u, 3, '第五段「这一爻……中道，落到准备上」收尾', a => a.paragraphs.at(-1)],
  [fail, /记下|归档|往后对照|留作|留着|对照着/u, 6, '事败那天「记下、归档、往后对照」一类', a => (Array.isArray(a.timing) ? a.timing : []).filter(s => s[0] === 'control').map(s => s[3]).join('')]]) {
  const c = arr.filter(a => re.test(f(a))).length; if (c > max) out.push(`hex ${h}\t套话「${name}」见于 ${c} 篇（每卦至多 ${max}）`);
 }
 const g3 = s => { const t = String(s).replace(/[^\p{Script=Han}]/gu, ''), x = new Set(); for (let i = 0; i + 3 <= t.length; i++) x.add(t.slice(i, i + 3)); return x; };
 const jac = (A, B) => { let k = 0; for (const x of A) if (B.has(x)) k++; return k / (A.size + B.size - k || 1); };
 // 第十二轮起第三到五段也查（测试者：几个月份读着差不多），同一爻各月三字组相似 ≤0.30。
 for (let L = 1; L <= 6; L++) for (const pi of [0, 1, 2, 3, 4]) {
  const ps = arts.filter(a => a.movingLine === L).map(a => [a.monthBranch, g3(a.paragraphs[pi] || '')]);
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const v = jac(ps[i][1], ps[j][1]); if (v > 0.30) out.push(`hex ${h}/${L}\t第${pi + 1}段 ${ps[i][0]}月与${ps[j][0]}月像同一段话换词（三字组相似 ${v.toFixed(2)}，≤0.30）`); }
 }
}
if (rest.includes('--list')) for (const x of out) console.log(x);
console.log(JSON.stringify({item, articles: n, problems: out.length}));
if (out.length) process.exitCode = 1;
