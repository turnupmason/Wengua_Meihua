// Monthly prose is written in the source JSON. This module only verifies and renders it.
import {readFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {loadLibrary} from '../../src/index.js';
import {createContextualReading, promotionTimingSlots, INTERVIEW_V3_PROFILE} from '../../src/interview-manuscripts.js';
import {resolveManuscriptDates} from '../../src/prewritten-manuscripts.js';
import {findUpcomingCivilDayMatches,formatUpcomingCivilDay,getCivilDay} from '../../src/day-calendar.js';
import {readFileSync} from 'node:fs';

export const MONTHS = [...'寅卯辰巳午未申酉戌亥子丑'];
export const QI = {寅:'spring-wood',卯:'spring-wood',辰:'seasonal-earth',巳:'summer-fire',午:'summer-fire',未:'seasonal-earth',申:'autumn-metal',酉:'autumn-metal',戌:'seasonal-earth',亥:'winter-water',子:'winter-water',丑:'seasonal-earth'};
export const SOURCE_DIR = 'sources/editorial/interview-pass/monthly';
export const RECEIPT_DIR = 'sources/editorial/interview-pass/reviews-monthly';
export const DOC_DIR = 'docs/interview-pass/monthly-preview';
export const DEMO_DATE = '2026-11-11';
export const QUESTION_ID = 'career.interview.interview-pass';
const QUESTION = {id:QUESTION_ID, mode:'narrative', question_type:'interview_pass', question:'这次面试能通过吗', sourceDomainIds:['domain-09']};
const LABELS = {body:'体卦',use:'本用',body_mutual:'体互',use_mutual:'用互',changed_use:'变用',body_inherited:'变卦原体'};
const REL_LABELS = {equal:'与体比和',body_controls_use:'受体所克',use_controls_body:'克体',use_generates_body:'生体',body_generates_use:'受体所生'};

// Independent, literal King Wen upper/lower order; no engine chart functions are reused here.
const PAIRS = ('乾乾 坤坤 坎震 艮坎 坎乾 乾坎 坤坎 坎坤 巽乾 乾兑 坤乾 乾坤 乾离 离乾 坤艮 震坤 兑震 艮巽 坤兑 巽坤 离震 艮离 艮坤 坤震 乾震 艮乾 艮震 兑巽 坎坎 离离 兑艮 震巽 乾艮 震乾 离坤 坤离 巽离 离兑 坎艮 震坎 艮兑 巽震 兑乾 乾巽 兑坤 坤巽 兑坎 坎巽 兑离 离巽 震震 艮艮 巽艮 震兑 震离 离艮 巽巽 兑兑 巽坎 坎兑 巽兑 震艮 坎离 离坎').split(' ');
const TRIGRAM_BITS = {乾:'111',兑:'110',离:'101',震:'100',巽:'011',坎:'010',艮:'001',坤:'000'};
const BY_BITS = Object.fromEntries(Object.entries(TRIGRAM_BITS).map(([k,v])=>[v,k]));
const ELEMENT = {乾:'金',兑:'金',离:'火',震:'木',巽:'木',坎:'水',艮:'土',坤:'土'};
const GENERATES = {木:'火',火:'土',土:'金',金:'水',水:'木'};
const CONTROLS = {木:'土',火:'金',土:'水',金:'木',水:'火'};
const STATES = {
 'spring-wood':{木:'旺',火:'相',土:'死',金:'囚',水:'休'},
 'summer-fire':{木:'休',火:'旺',土:'相',金:'死',水:'囚'},
 'seasonal-earth':{木:'囚',火:'休',土:'旺',金:'相',水:'死'},
 'autumn-metal':{木:'死',火:'囚',土:'休',金:'旺',水:'相'},
 'winter-water':{木:'相',火:'死',土:'囚',金:'休',水:'旺'},
};
const BITS_TO_ID = Object.fromEntries(PAIRS.map(([upper,lower],i)=>[TRIGRAM_BITS[lower]+TRIGRAM_BITS[upper],i+1]));
export const stem = id=>'hex-'+String(id).padStart(3,'0');
export const sha256 = text=>createHash('sha256').update(text).digest('hex');
export const han = text=>(text.match(/\p{Script=Han}/gu)||[]).length;
export const normalize = text=>text.replace(/[^\p{Letter}\p{Number}]/gu,'');
export const stripQuotes = text=>text.replace(/[「『“][^」』”]*[」』”]/gu,'');
export const readJSON = async path=>JSON.parse(await readFile(path,'utf8'));
export async function listMonthlyIds() {
 return (await readdir(SOURCE_DIR)).filter(f=>/^hex-\d{3}\.json$/.test(f)).map(f=>Number(f.slice(4,7))).sort((a,b)=>a-b);
}
export function independentFacts(primaryId,movingLine,monthBranch) {
 const [upper,lower] = PAIRS[primaryId-1];
 const bits = (TRIGRAM_BITS[lower]+TRIGRAM_BITS[upper]).split('');
 const changed = [...bits];changed[movingLine-1]=changed[movingLine-1]==='1'?'0':'1';
 const mutual = [...bits.slice(1,4),...bits.slice(2,5)];
 const lowerMoving = movingLine<=3;
 const trigrams = {
  use:lowerMoving?lower:upper, body:lowerMoving?upper:lower,
  use_mutual:BY_BITS[(lowerMoving?mutual.slice(0,3):mutual.slice(3)).join('')],
  body_mutual:BY_BITS[(lowerMoving?mutual.slice(3):mutual.slice(0,3)).join('')],
  changed_use:BY_BITS[(lowerMoving?changed.slice(0,3):changed.slice(3)).join('')],
  body_inherited:lowerMoving?upper:lower,
 };
 const nodes=Object.entries(trigrams).map(([role,trigram])=>({role,trigram,element:ELEMENT[trigram],qi:STATES[QI[monthBranch]][ELEMENT[trigram]]}));
 const body = ELEMENT[trigrams.body];
 const rel = other=>other===body?'equal':GENERATES[body]===other?'body_generates_use':GENERATES[other]===body?'use_generates_body':CONTROLS[body]===other?'body_controls_use':'use_controls_body';
 const relations=['use','use_mutual','body_mutual','changed_use'].map(role=>({role,type:rel(ELEMENT[trigrams[role]])}));
 return {bits:bits.map(Number),stageIds:[primaryId,BITS_TO_ID[mutual.join('')],BITS_TO_ID[changed.join('')]],nodes,relations,lineLabel:(movingLine===1?'初':movingLine===6?'上':'')+(bits[movingLine-1]==='1'?'九':'六')+(movingLine>1&&movingLine<6?'二三四五'[movingLine-2]:'')};
}
export async function context() {return {library:await loadLibrary()};}
export function readingFor(ctx,id,article,date=DEMO_DATE) {
 return createContextualReading({library:ctx.library,question:QUESTION,primaryId:id,movingLine:article.movingLine,monthBranch:article.monthBranch,castingDate:date,applyVoid:false});
}
export function resolveTiming(reading,article,date=DEMO_DATE,viewDate=date) {
 if(typeof article.timing==='string')return {slots:[],paragraphs:[article.timing],dateMatches:[],status:'not-derived'};
 const slots=promotionTimingSlots(reading,article.timing,article.outcome,INTERVIEW_V3_PROFILE);
 return {slots,...resolveManuscriptDates({paragraphs:slots.map(s=>s.token),dateSlots:slots,reading,castingDate:date,viewDate,timingScale:'day',timingContext:{castingMethod:'pre-heaven',periodMethod:'element-qi'}})};
}
export async function loadHex(id) {
 const sourcePath=`${SOURCE_DIR}/${stem(id)}.json`;
 const raw=await readFile(sourcePath,'utf8');
 const source=JSON.parse(raw);
 const base=await readJSON(`sources/editorial/interview-pass/${stem(id)}.json`);
 const data=await readJSON(`data/authored-readings/interview-pass/${stem(id)}.json`);
 let receipt=null;try {receipt=await readJSON(`${RECEIPT_DIR}/${stem(id)}.json`);}catch(e){if(e.code!=='ENOENT')throw e;}
 return {sourcePath,raw,source,base,data,receipt};
}
export function oldFor(bundle,a) {return bundle.base.find(d=>d[0]===a.movingLine&&d[1]===QI[a.monthBranch]);}
export function rowFor(bundle,a) {return bundle.data.rows.find(r=>r.movingLine===a.movingLine&&r.monthOrder===QI[a.monthBranch]&&r.baseProse!==false);}
export function timingSignature(timing) {return typeof timing==='string'?'not-derived':JSON.stringify(timing.map(s=>[s[0],s[1],s[5]||'element-qi']));}

// 简断第四版（用户 2026-12-04 定）：short 存「结论\n建议」两行；第三行「留意」由应期取一条拼成，不写进稿子。
// 判好取成事吉期，判不好取克体之卦的凶期；几处并存时按展示约定取：吉期本用＞两互＞变用（《占卦诀》792 行即成、渐成、稍迟），
// 凶期变用＞本用＞两互（《体用互变之诀》「变为事占之终应」）。原书不给日子的盘不显示第三行。
const LINE3_GOOD=['use','use_mutual','body_mutual','changed_use','body'],LINE3_BAD=['changed_use','use','use_mutual','body_mutual'];
export function shortLine3(timing,favourable) {
 const pick=(kinds,order)=>{let best=-1;timing.slots.forEach((s,i)=>{if(!kinds.test(s.kind)||!timing.dateMatches[i]?.displayedDates.length)return;if(best<0||order.indexOf(s.role)<order.indexOf(timing.slots[best].role))best=i;});return best;};
 // 判好先取名成一类（name-*，原书所说成事之日），没有才退到得助、比和一类。
 const res=pick(/^(name-support|name-body|name-overcome)$/,LINE3_GOOD);
 // 判不好先取克体之卦的事败之日（793 行），没有才退到耗力之日（968 行，测试者「最多写耗力之日」），与 App watchWindow 一致。
 const bad=pick(/^control$/,LINE3_BAD);
 // 判不好只取事败之日；没有就不显示第三行（用户 2026-12-04 第十二轮定：耗力日放第三行，读者以为对方还在要材料、还有希望）。
 const i=favourable?(res>=0?res:pick(/^(support|equal)$/,LINE3_GOOD)):bad;
 // 原书不给日子的盘不显示第三行（测试者 2026-12-04，用户定），不编日子。
 if(i<0)return null;
 const when=(timing.paragraphs[i].match(/^可留意(.+?)前后/)||[])[1];
 return when?`${when}前后：${timing.slots[i].event}。`:null;
}
// 时间先后（测试者第三轮，2026-12-04）：判好以名成之日、判不好以事败之日为终点，第一个日子晚于终点的其他窗口不列，
// 免得「先等来没通过的消息，后又来补材料」。日子按起卦日换算，先后随起卦日而变，所以在显示时筛。App 的 watchWindow 同规则。
export function orderedTiming(timing,favourable) {
 const first=i=>timing.dateMatches[i]?.displayedDates?.[0];
 const term=timing.slots.map((s,i)=>i).filter(i=>first(i)&&(favourable?/^name-(support|body|overcome)$/.test(timing.slots[i].kind):timing.slots[i].kind==='control'));
 if(!term.length)return timing;
 const end=term.map(first).sort()[0],keep=timing.slots.map((s,i)=>term.includes(i)||!first(i)||first(i)<=end);
 const f=arr=>arr.filter((x,i)=>keep[i]);
 return {...timing,slots:f(timing.slots),paragraphs:f(timing.paragraphs),dateMatches:f(timing.dateMatches)};
}
// 显示取日（试读第六轮，2026-12-04，展示约定，不是原书结论）：起卦当天不算；每条只给头一个候选日，紧挨着的第二天才一起写；
// 窗口按头一天先后排。候选日本身仍按原书卦气、时序取地支，本月无候选才查下月。App 的 watchWindow 须同规则。
export function displayTiming(timing,castingDate){
 if(!timing.slots?.length)return timing;
 const next=d=>new Date(Date.parse(d+'T00:00:00Z')+864e5).toISOString().slice(0,10);
 const rows=timing.slots.map((slot,i)=>{
  const m=findUpcomingCivilDayMatches({castingDate,branches:slot.branches,isEligible:r=>r.date!==castingDate}).matches;
  // 紧挨的第二天落在下个月也算（与 src/prewritten-manuscripts.js 的 firstDay 同规则）。
  const follows=m.length&&(m[1]?.date===next(m[0].date)||slot.branches.includes(getCivilDay(next(m[0].date)).dayBranch));
  const shown=m.length?(follows?[m[0],m[1]?.date===next(m[0].date)?m[1]:{date:next(m[0].date)}]:[m[0]]):[];
  const labels=shown.map(r=>formatUpcomingCivilDay(r.date,{castingDate}));
  const head=l=>l.replace(/\d+号$/,'');
  const label=labels.length===2&&head(labels[0])===head(labels[1])?labels[0].replace(/号$/,'')+'、'+labels[1].slice(head(labels[1]).length):labels.join('、');
  return {slot,para:shown.length?slot.prefix+label+slot.suffix:slot.emptyText,dm:{...timing.dateMatches[i],matches:m,displayedDates:shown.map(r=>r.date)}};
 });
 const key=r=>r.dm.displayedDates[0]||'9999';
 rows.sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0);
 return {...timing,slots:rows.map(r=>r.slot),paragraphs:rows.map(r=>r.para),dateMatches:rows.map(r=>r.dm)};
}
// 原书条文栏（试读第六轮）：取期条文只列本篇显示出来的窗口真用到的；《求名占》体用四句只列专业说明引到的。
const REL_QUOTES=[['体克用，名可成','体克用，名可成，但成迟。'],['用克体，名不可成','用克体，名不可成。'],['体生用，名不可就','体生用，名不可就，或因名有丧。'],['用生体，名易成','用生体，名易成，或因名有得。'],['体用比和，功名称意','体用比和，功名称意。']];
const TIMING_Q=/事应于生体卦气之日|欲知名成之日|日应者|不宜体卦生之|止看卦体时序|阻于几日|细观生体之卦|事不谐矣/;
// 专业说明引到的《梅花易数》原句，原样从底本取整句列进条文栏（试读第七轮：定判用到的条文漏列）。
let MH=null;
function judgmentQuotes(judgment,whole=true){
 MH??=readFileSync('sources/revised/meihua-volumes-1-3.txt','utf8').split('\n');
 const out=[];
 for(const m of String(judgment).matchAll(/「([^」]{5,})」/gu)){
  // 专业说明引文的标点可能与底本不同（如底本「无克体之卦。则吉事……」），逗号换句号再找；列出时照底本。
  let q=m[1],i=MH.findIndex(l=>l.includes(q));if(i<0){const alt=q.replace(/，/g,'。');i=MH.findIndex(l=>l.includes(alt));if(i<0)continue;q=alt;}
  let h=i;while(h>0&&!/^【[^】]+】$/.test(MH[h].trim()))h--;
  const title=MH[h].trim().replace(/[【】]/g,''),line=MH[i],at=line.indexOf(q);
  let st=line.lastIndexOf('。',at-1)+1;
  if(/^[则便盖]/.test(q)&&st>0)st=line.lastIndexOf('。',st-2)+1;
  // 判好的篇列整句（懂行的人会追问后半句）；判不好的篇只列到所引那一句，免得带出取吉期的后半句（试读第十二轮）。
  const en=whole?line.indexOf('。',at+q.length):-1,end=at+q.length;
  out.push({title,core:q,quote:whole?line.slice(st,en<0?line.length:en+1):line.slice(st,end)+(line[end]==='。'?'。':'……')});
 }
 return out;
}
export function citedQuotes(a,row,timing,delay,reading){
 const kinds=new Set((timing.slots||[]).map(x=>x.kind));
 const base=row.decision.sourceEvidence.filter(e=>!/谒见占/.test(e.title)&&!TIMING_Q.test(e.quote)&&!(e.title==='求名占第九'&&REL_QUOTES.some(([k])=>e.quote.startsWith(k))));
 // 判不好的篇只列到专业说明引到的半句（「或因名有丧」没有解释会吓人，试读第十三轮）。
 const fav=a.outcome==='favourable',rel=REL_QUOTES.filter(([k])=>a.judgment.includes(k)).map(([k,q])=>({title:'求名占第九',quote:fav||q===k+'。'?q:k+'……'}));
 const t=[];
 { const g=kinds.has('support')||kinds.has('name-support'),c=kinds.has('control');
  if(g&&c)t.push({title:'占卦诀',quote:'若以日期而论，看卦中有生体之卦，则事应于生体卦气之日；有克体之卦，则事败于克体卦气之日。'});
  else if(g)t.push({title:'占卦诀',quote:'若以日期而论，看卦中有生体之卦，则事应于生体卦气之日……'});
  else if(c)t.push({title:'占卦诀',quote:'若以日期而论……有克体之卦，则事败于克体卦气之日。'}); }
 if(kinds.has('name-support'))t.push({title:'求名占第九',quote:'欲知名成之日，生体之卦气详之。'});
 if(kinds.has('name-body'))t.push({title:'求名占第九',quote:'若无克体之卦，则名易就，止看卦体时序之类，以定日期。'});
 if(kinds.has('drain'))t.push({title:'日应',quote:'日应者，以体卦为主，看所占属何卦，及体卦与本日衰旺如何。盖卦宜生体，宜比和；不宜克体，亦不宜体卦生之也。'});
 if(delay)t.push({title:'占卦诀',quote:'若有生体之卦，又有克体之卦，则事有阻节，好中不足产。便看克体卦气阻于几日，若乾克体，阻一日，兑克体，阻二日之类推之。'});
 // 求名名成之日取土日、体为金时，补《占卜克应之诀》原书亲举的例子（用户 2026-12-04 定取期依据）。
 if(kinds.has('name-support')&&reading){const ns=(timing.slots||[]).filter(x=>x.kind==='name-support').map(x=>reading.nodes.find(n=>n.role===x.role)?.element),body=reading.nodes.find(n=>n.role==='body')?.element;
  if(body==='金'&&ns.includes('土'))t.push({title:'占卜克应之诀',quote:'如问求名则乾为体，看卦中有坤、艮，则断其辰、戌、丑、未之土月日。盖乾、兑，金体也。此为吉事生体之应。'});}
 const fixed=[...base,...rel,...t],jq=judgmentQuotes(a.judgment,a.outcome==='favourable').filter(q=>!fixed.some(x=>x.quote.includes(q.core))),all=[...base,...rel,...jq.map(({title,quote})=>({title,quote})),...t],seen=[];
 for(const q of all)if(!seen.some(x=>x.quote.includes(q.quote.replace(/。$/,''))||q.quote.includes(x.quote.replace(/。$/,''))&&(Object.assign(x,q),true)))seen.push({...q});
 return seen;
}
export function shortBlock(a,timing,delay) {
 const [c,adv]=a.short.split('\n'),l3=shortLine3(timing,a.outcome==='favourable');
 // 阻节：第三行后补一句耽搁约几天（原书按卦数计，见 delayNote）。
 const lag=delay?(delay.match(/约耽搁(.+?)天/)||[])[1]:null;
 return ['**简断**',`结论：${c}  \n建议：${adv}`+(l3?`  \n留意${plainTiming(l3)}${lag?`中途有阻碍，消息可能再晚约${lag}天。`:''}`:'')];
}
// 阅读页演示起卦日：每个月令取该节气月中的 12 日，「本月」就是这一篇的月份。
export const DEMO_BY_BRANCH={寅:'2027-02-12',卯:'2027-03-12',辰:'2027-04-12',巳:'2027-05-12',午:'2027-06-12',未:'2027-07-12',申:'2027-08-12',酉:'2027-09-12',戌:'2027-10-12',亥:'2027-11-12',子:'2027-12-12',丑:'2028-01-12'};
// 白话显示：吉凶标签换成白话；不相连的两天写「某号和某号」。
const NUM={乾:1,兑:2,离:3,震:4,巽:5,坎:6,艮:7,坤:8},CN='零一二三四五六七八';
export function plainTiming(text){
 return String(text).replace(/，属吉应。/g,'，是好事。').replace(/，属凶应。/g,'，是不利的消息。').replace(/，属耗应。/g,'，要多花些精力。')
  .replace(/(本月|下月)(\d+)、(\d+)号/g,(m,w,a,b)=>Number(b)===Number(a)+1?m:`${w}${a}号和${b}号`);
}
// 阻节（判能过而有克体之卦）：原书《占卦诀》「便看克体卦气阻于几日，若乾克体，阻一日，兑克体，阻二日之类推之」，按先天卦数计耽搁天数，不另给日期窗口（用户 2026-12-04 定）。
export function delayNote(reading,favourable){
 if(!favourable)return null;
 const ctl=reading.edges.filter(e=>e.type==='use_controls_body').map(e=>reading.nodes.find(n=>n.role===e.targetRole).trigram);
 if(!ctl.length)return null;
 return `中途有${ctl.length>1?'几':'一'}道阻碍，按原书的算法约耽搁${ctl.map(t=>CN[NUM[t]]).join('、')}天，所以消息可能比上面的日子再晚约${ctl.map(t=>CN[NUM[t]]).join('、')}天。`;
}
export function renderHex(ctx,bundle) {
 const id=bundle.source.primaryId,name=ctx.library.getHexagram(id).name,s=stem(id);
 const out=[`# ${id} · ${name}：六动爻与十二月令`,
 `本页为逐月长稿预览中的${name}，共 ${bundle.source.articles.length} 篇：六个动爻各写十二个月。`,
 `[返回预览目录](README.md) · [查看原版作对照](../${s}.md)`,
 `每篇的日子按那个月的演示起卦日（当月 12 日）换算，按「面试已经面完」演示，「本月」就是那一篇的月份。在 App 里填了面试日期的，日子从面试那天之后算起，结果不会早于面试；实际使用按你的起卦日换算。本页的“本轮”只指本轮面试。`];
 for(const a of bundle.source.articles) {
  const date=DEMO_BY_BRANCH[a.monthBranch],fav=a.outcome==='favourable';
  const r=readingFor(ctx,id,a,date),row=rowFor(bundle,a),raw=orderedTiming(displayTiming(resolveTiming(r,a,date),date),fav),delay=delayNote(r,fav);
  const timing={...raw,paragraphs:raw.paragraphs.map(plainTiming)};
  const timingReason=typeof a.timing==='string'?a.timing:timing.slots.map(s=>s.reason).join('')+(delay?(()=>{const ts=r.edges.filter(e=>e.type==='use_controls_body').map(e=>r.nodes.find(n=>n.role===e.targetRole).trigram);return `盘中有克体之卦${ts.join('、')}，事有阻节。原书「便看克体卦气阻于几日，若乾克体，阻一日，兑克体，阻二日之类推之」，按先天卦数（乾一兑二离三震四巽五坎六艮七坤八），${ts.map(t=>t+'是'+CN[NUM[t]]).join('、')}，所以约耽搁${ts.map(t=>CN[NUM[t]]).join('、')}天。`;})():'')+(timing.slots.some(x=>x.kind==='name-support')&&!r.edges.some(e=>e.type==='use_controls_body')?'名成之日照原书「欲知名成之日，生体之卦气详之」，以及《占卜克应之诀》「问求名则乾为体，看卦中有坤、艮，则断其辰、戌、丑、未之土月日」一例，取生体之卦的五行日，不取体卦时序。《求名占》后半句「若无克体之卦，则名易就，止看卦体时序之类，以定日期」与原书亲举的这一例在这一盘说法不同，本页照原书亲举的例子取。':'');
  const effects=row.decision.indirectEffectsApplied||[];
  // Collate this quotation for the monthly reading page without changing chart facts.
  const xiaoguoFourth=id===62&&a.movingLine===4;
  const inheritedLine='无咎，弗过遇之；往厉必戒，勿用，永贞。';
  const collatedLine='无咎，弗过遇之；往厉必戒，勿用永贞。';
  if(xiaoguoFourth&&![inheritedLine,collatedLine].includes(r.selectedMovingLine.text))
   throw new Error('Unexpected wording for hex-62-line-4; recheck the punctuation witness');
  const displayedLine=xiaoguoFourth?collatedLine:r.selectedMovingLine.text;
  const v4=a.short.includes('\n');
  out.push(`## ${r.selectedMovingLine.label}动 · ${a.monthBranch}月`,a.title,Object.values(r.stages).map(s=>s.name).join(' → '),...(v4?shortBlock(a,timing,delay):[]),...a.paragraphs,
   '### 应期参考',...(timing.slots.length?[`以下为传统推算的参考窗口，日子按演示起卦日 ${date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1年$2月$3日')}换算。`]:[]),...timing.paragraphs,...(!fav&&timing.slots.length&&!timing.slots.some(x=>x.kind==='control')?['按原书的取法，这一卦不给出结果的日子。上面的日子只是要你多花精力准备的时候，不是结果消息。']:[]),...(delay?[delay]:[]),
   '<details>\n<summary>卦理与出处</summary>',
   `判断：本轮面试${a.outcome==='favourable'?'能通过':'不能通过'}。`+r.edges.map(e=>{const n=r.nodes.find(n=>n.role===e.targetRole);return LABELS[n.role]+n.trigram+n.element+REL_LABELS[e.type];}).join('；')+'。',
   `旺衰：${a.monthBranch}月，`+r.nodes.filter(n=>n.role!=='body_inherited').map(n=>LABELS[n.role]+n.trigram+n.element+n.strength.state).join('；')+'。',
   ...(effects.length?['间接作用：'+effects.map(e=>{const n=r.nodes.find(n=>n.role===e.role);return LABELS[e.role]+n.trigram+n.element+'：'+e.label;}).join('；')+'。']:[]),
   `爻辞：${r.selectedMovingLine.label}「${displayedLine}」；象曰「${r.selectedMovingLine.image}」。`,
   ...(xiaoguoFourth?['句读依据：本页依[《周易正义·小过》](https://zh.wikisource.org/zh-hans/周易正義/06小過)及程、朱注连读“勿用永贞”。王孔重免咎而不足长行其正，程传重随时之宜，不可固守。']:[]),
   ...(a.chartNote?['盘面：'+a.chartNote]:[]),
   '专业说明：'+a.judgment,
   ...(a.decisionCorrection?['结论订正：'+a.decisionCorrection.reason+' 原结论为「'+(a.decisionCorrection.old.outcome==='favourable'?'能通过':'不能通过')+'」，原判断、原取期与改前全文保存在作者源的 decisionCorrection 及[改前存档](../../../sources/editorial/interview-pass/monthly-immediate-response-replaced/'+s+'.json)中；依据见[即应订正记录](../../review/INTERVIEW_IMMEDIATE_RESPONSE_20261201.md)。']:[]),
   '取期依据：'+timingReason,
   '原书相关条文（供对照，并非每条都适用于本盘）：',
   [...(a.decisionCorrection?.quotes||[]),...citedQuotes(a,row,timing,delay,r)].map(s=>`- 《梅花易数·${s.title}》：“${s.quote}”`+(/好中不足产/.test(s.quote)?'（「产」字底本原文如此）':'')).join('\n'),
   '</details>',...(v4?[]:['<details>\n<summary>简断摘要</summary>',a.short,'</details>']));
 }
 return out.join('\n\n')+'\n';
}
