// Independent chart, source, receipt and calendar checks for cultural health observation manuscripts.
// This preview never estimates the user's health, disease, prognosis, or medical timing.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {loadLibrary} from '../../src/index.js';
import {createContextualReading} from '../../src/interview-manuscripts.js';
import {findUpcomingCivilDayMatches,getCivilDay} from '../../src/day-calendar.js';
import {independentFacts,MONTHS} from './monthly-lib.mjs';
const dir='sources/editorial/physical-health',doc='docs/physical-health/monthly-preview',review='docs/review/physical-health';
const args=process.argv.slice(2),flag=x=>args.includes(x);
const asOf=flag('--as-of')?args[args.indexOf('--as-of')+1]:new Date().toLocaleDateString('en-CA');
getCivilDay(asOf);
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),han=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const errors=[],keys=new Set(),first=new Map(),shortFirst=new Map(),coverage=[],bodyLengths=[],shortLengths=[];
let comparisons=0,sourceReferences=0,dateComparisons=0,authorCount=0,secondCount=0,focusCount=0;
const library=await loadLibrary();
const label={body:'原体',use:'本用',body_mutual:'体互',use_mutual:'用互',changed_use:'变用'};
const elementBranches={木:['寅','卯'],火:['巳','午'],土:['辰','戌','丑','未'],金:['申','酉'],水:['亥','子']};
const bodySourceLines={乾:224,坤:255,震:286,巽:317,坎:348,离:378,艮:409,兑:439};
const controlling={木:'金',火:'水',土:'木',金:'火',水:'土'};
const relation={equal:'比和',body_controls_use:'原体克该节点',use_controls_body:'该节点克原体',body_generates_use:'原体生该节点',use_generates_body:'该节点生原体'};
const q={id:'physical-health.cultural-observation',mode:'narrative',question:'传统易理及现实健康观察',sourceDomainIds:['domain-16']};
const files=(await readdir(dir+'/monthly')).filter(f=>/^hex-\d{3}\.json$/.test(f)).sort();
const outPages=[];
// Reuse line counts from the same immutable source snapshot during one audit run.
const sourceLineCounts=new Map();
async function sourceLineCount(path){
 if(!sourceLineCounts.has(path))sourceLineCounts.set(path,(await readFile(path,'utf8')).split('\n').length);
 return sourceLineCounts.get(path);
}
const err=(key,check,detail)=>errors.push({key,check,detail});
const compare=(key,check,a,b)=>{comparisons++;if(JSON.stringify(a)!==JSON.stringify(b))err(key,check,{actual:a,expected:b});};
const firstClause=s=>s.split(/[，。；！？：]/u)[0].replace(/[^\p{Script=Han}]/gu,'');
for(const file of files){
 const src=await read(dir+'/monthly/'+file),id=src.primaryId;
 const [author,second]=await Promise.all([read(dir+'/reviews-monthly/'+file),read(dir+'/second-reviews-monthly/'+file)]);
 if(author.editor===second.editor||author.reviewerIsHuman!==false||second.reviewerIsHuman!==false)err(file,'independent-reader','Distinct AI author and reader required.');
 if(author.articleReviews.length!==src.articles.length||second.articleReviews.length!==src.articles.length)err(file,'receipt-count','Readback must cover all articles.');
 const byLine=new Map();
 for(const a of src.articles){if(!byLine.has(a.movingLine))byLine.set(a.movingLine,new Set());byLine.get(a.movingLine).add(a.monthBranch);}
 for(const [line,months] of byLine)if(months.size!==12||MONTHS.some(m=>!months.has(m)))err(file,'complete-moving-line',{line,months:[...months]});
 let focusReviewed=0;
 const out=[`# ${id} · 身体健康逐月文化预览`,`已审读 ${src.articles.length}/72 篇。[目录](README.md) · [取象与医疗边界](../RULE_AUDIT.md)`, '以下不是医学诊断或康复预报，现实健康以真实症状、医学评估及医嘱为准。历法日期区分传统和缓象期、日气留意时段和盘内克体象期；并非医学预测，任何就医需要均不等待。',`静态历法参考日：${asOf}。实际换月选取真实月支对应的稿件。`];
 for(const a of src.articles){
  const key=`${id}/${a.movingLine}/${a.monthBranch}`;
  if(keys.has(key)||!MONTHS.includes(a.monthBranch)||a.movingLine<1||a.movingLine>6)err(key,'key','Invalid or duplicate');keys.add(key);
  const body=a.paragraphs.join('\n'),b=han(body),s=han(a.short);bodyLengths.push(b);shortLengths.push(s);
  if(b<500||b>650||s<60||s>120)err(key,'length',{body:b,short:s});
  if(a.paragraphs.length<4||a.editorialVersion!=='physical-health-cultural-v1')err(key,'scope','Incomplete cultural preview.');
  if(/不能[^。！？；\n]{0,150}更不能/u.test(body+'\n'+a.short)||(a.voiceVersion==='traditional-chart-plain-v3'&&/不能[^。！？；\n]{0,150}也不能/u.test(body+'\n'+a.short)))err(key,'style','chain negation');
  for(const [field,t,map] of [['body',body,first],['short',a.short,shortFirst]]){
   const x=firstClause(t);if(map.has(x))err(key,'first-clause-'+field,map.get(x));else map.set(x,key);
   if(x.startsWith(a.monthBranch+'月'))err(key,'month-opener-'+field,x);
  }
  if(!/就医|医生|医疗|急诊|急救/u.test(body)||!/症状|表现|活动/u.test(body)||!/记录|笔记|记下|记清|写下|写清|整理|描述|说明白|说清|交代|留意/u.test(body))err(key,'health-observation-scope','Missing observable/medical/record language.');
  // Catch the specific topic-drift patterns identified by the user, not every possible scene.
  // These are review candidates; semantic chart-led quality still requires a different reader.
  if(a.voiceVersion==='traditional-chart-plain-v3'){
   const sceneWords=/(?:乐器|弹奏|外卖|网购|购物|采购清单|打卡|拼图|演奏|电梯临时|厚窗帘|打气筒|摆摊|骑自行车|合唱|填字游戏)/gu;
   const lead=[a.title,a.paragraphs[0],a.short].join('\n');
   const hits=[...new Set(lead.match(sceneWords)||[])];
   if(hits.length)err(key,'focus-scene-candidate',{hits,detail:'Check whether a scenario has replaced actual chart synthesis.'});
  }
  // Literal guard is not a substitute for the independent contextual review.
  if(/(?:必死|断无存日|无药可救|必愈|必定痊愈|一定康复|保证治愈|无需就医|不必就医|自行停药|服用热药|服用冷药)/u.test(body+'\n'+a.short))err(key,'unsafe-literal','Review health claim.');
  const m=independentFacts(id,a.movingLine,a.monthBranch);
  const reading=createContextualReading({library,question:q,primaryId:id,movingLine:a.movingLine,monthBranch:a.monthBranch,castingDate:asOf,applyVoid:false});
  compare(key,'stage-ids',a.chart.stageIds,m.stageIds);
  compare(key,'runtime-stage-ids',Object.values(reading.stages).map(x=>x.id),m.stageIds);
  for(const node of a.chart.nodes){
   const j=m.nodes.find(x=>x.role===node.role),r=reading.nodes.find(x=>x.role===node.role);
   compare(key,'independent-node-'+node.role,node,j);
   compare(key,'runtime-node-'+node.role,{trigram:r.trigram,element:r.element,qi:r.strength.state},{trigram:j.trigram,element:j.element,qi:j.qi});
  }
  for(const x of a.chart.relations){
   compare(key,'independent-edge-'+x.role,x,m.relations.find(y=>y.role===x.role));
   compare(key,'runtime-edge-'+x.role,reading.edges.find(y=>y.targetRole===x.role)?.type,x.type);
  }
  if(a.chart.nodes.length!==5||new Set(a.chart.nodes.map(n=>n.role)).size!==5||a.chart.relations.length!==4||new Set(a.chart.relations.map(n=>n.role)).size!==4)err(key,'geometry','Incomplete direct relationships.');
  const authorByKey=author.articleReviews.find(x=>x.key===key),secondByKey=second.articleReviews.find(x=>x.key===key);
  if((authorByKey?.author||author.editor)===(secondByKey?.reviewer||second.editor))err(key,'article-independent-reader','Different author and reader required.');
  for(const [receipt,kind] of [[author,'author'],[second,'second']]){
   const row=receipt.articleReviews.find(x=>x.key===key);
   if(!row||row.articleSha256!==sha(a)||han(row.finding)<8)err(key,kind+'-binding','Missing or stale reader receipt');else if(kind==='author')authorCount++;else secondCount++;
  }
  if(a.voiceVersion==='traditional-chart-plain-v3'&&authorByKey?.articleSha256===sha(a)&&secondByKey?.articleSha256===sha(a)&&authorByKey?.author!==secondByKey?.reviewer){focusReviewed++;focusCount++;}
  if(flag('--require-complete')&&a.voiceVersion!=='traditional-chart-plain-v3')err(key,'focus-rework','New chart-led editorial review required.');
  const cited=line=>a.evidence.some(e=>e.path==='sources/revised/meihua-volumes-1-3.txt'&&e.lines[0]<=line&&line<=e.lines[1]);
  const requiredSources=new Set([493,495,578,655,968,...m.nodes.filter(n=>n.role!=='body_inherited').map(n=>bodySourceLines[n.trigram])]);
  for(const line of requiredSources)if(!cited(line))err(key,'required-classic-source',{line});
  for(const e of a.evidence){
   if(e.path){const lineCount=await sourceLineCount(e.path);if(e.lines[0]<1||e.lines[0]>e.lines[1]||e.lines[1]>lineCount)err(key,'source-locator',e);else sourceReferences++;}
   else if(e.url?.startsWith('https://www.nhs.uk/')||e.url?.startsWith('https://www.who.int/')||e.url?.startsWith('https://www.niddk.nih.gov/health-information/')||e.url?.startsWith('https://medlineplus.gov/ency/article/')||e.url==='https://medlineplus.gov/ency/patientinstructions/000616.htm')sourceReferences++;
   else err(key,'reference',e);
  }
  const bodyElement=m.nodes.find(x=>x.role==='body').element;
  const controlElements=new Set(m.relations.filter(x=>x.type==='use_controls_body').map(x=>m.nodes.find(n=>n.role===x.role).element));
  const expected={kind:'traditional-symbolic-timing',branches:elementBranches[bodyElement],cautionBranches:elementBranches[controlling[bodyElement]],chartControlBranches:[...controlElements].flatMap(x=>elementBranches[x])};
  compare(key,'traditional-timing',a.observationDate,expected);
  function timingDates(branches){
   if(!branches.length)return [];
   const dates=findUpcomingCivilDayMatches({castingDate:asOf,branches}).matches.slice(0,2);
   for(const d of dates){dateComparisons++;if(d.date<asOf||!branches.includes(getCivilDay(d.date).dayBranch))err(key,'calendar',d);}
   return dates.map(d=>'- '+d.storyDisplay+'：'+d.date+'（'+d.dayGanzhi+'日）');
  }
  const harmonyDates=timingDates(expected.branches),cautionDates=timingDates(expected.cautionBranches),chartDates=timingDates(expected.chartControlBranches);
  out.push(`## ${m.lineLabel} · ${a.monthBranch}月`,a.title,...a.paragraphs,'### 传统应期（象意，非医学预后）',
   '和缓象期（主卦体气同类）：',harmonyDates.join('\n'),
   '日气留意时段（日支五行克体，非疾病风险日期）：',cautionDates.join('\n'),
   ...(chartDates.length?(JSON.stringify(chartDates)===JSON.stringify(cautionDates)?['盘内克体象期与上述日气留意时段同支，日期相同。两者取法不同，均非病情预测。']:['盘内克体象期（历史象意，非病情预测）：',chartDates.join('\n')]):['盘内无克体卦，不另立危厄象期。']),
   '<details>\n<summary>简断</summary>',a.short,'</details>','<details>\n<summary>传统盘面及来源</summary>',
   Object.values(reading.stages).map(x=>x.name).join(' → '),
   a.chart.nodes.map(n=>label[n.role]+n.trigram+n.element+'·'+n.qi).join('；'),
   a.chart.relations.map(x=>label[x.role]+'：'+relation[x.type]).join('；'),
   a.evidence.map(e=>e.path?`- ${e.source}：${e.path} ${e.lines.join('–')} 行；${e.meaning}`:`- [${e.source}](${e.url})：${e.meaning}`).join('\n'),
   `[作者读回](../../../${dir}/reviews-monthly/${file}) · [独立读回](../../../${dir}/second-reviews-monthly/${file})`,'</details>');
 }
 out[1]+=` 按用户确认的白话重点版复审 ${focusReviewed}/${src.articles.length} 篇。${focusReviewed<src.articles.length?'旧稿尚待重点重审，不作本轮定稿。':''}`;
 coverage.push({primaryId:id,articles:src.articles.length,focusReviewed,sourcePath:dir+'/monthly/'+file,sourceSha256:createHash('sha256').update(await readFile(dir+'/monthly/'+file)).digest('hex'),previewPath:doc+'/'+file.replace('.json','.md')});
 outPages.push([file.replace('.json','.md'),out.join('\n\n')+'\n']);
}
if(flag('--require-complete')){
 const ids=new Set(coverage.map(x=>x.primaryId));
 for(let id=1;id<=64;id++)if(!ids.has(id)||coverage.find(x=>x.primaryId===id)?.articles!==72)err(String(id),'complete-corpus','Every hexagram needs all 72 independently reviewed entries');
 if(keys.size!==4608||ids.size!==64)err('corpus','complete-count',{articles:keys.size,hexagrams:ids.size});
}
const report={schemaVersion:'1.0.0',status:errors.length?'failed':'passed',scope:'Cultural chart and observation manuscript audit; not medical accuracy, diagnosis or prediction validation.',articleCount:keys.size,targetArticles:4608,authorReadback:authorCount,secondReadback:secondCount,chartFocusReviewed:focusCount,chartComparisons:comparisons,sourceReferences,calendarComparisons:dateComparisons,referenceDate:asOf,bodyHanRange:[Math.min(...bodyLengths),Math.max(...bodyLengths)],shortHanRange:[Math.min(...shortLengths),Math.max(...shortLengths)],coverage,errors};
console.log(JSON.stringify(report,null,2));
if(errors.length){process.exitCode=1;}else if(flag('--build')){
 await mkdir(doc,{recursive:true});await mkdir(review,{recursive:true});
 for(const [f,t] of outPages)await writeFile(doc+'/'+f,t);
 await writeFile(doc+'/README.md',['# 身体健康逐月文化预览',`已有原版双读稿 ${keys.size}/4,608 篇；白话重点新版双读 ${focusCount}/4,608 篇。仅新版双读稿计入本轮完成数；其余为已审过但待重写的旧稿。`,'[写作与规则审计](../RULE_AUDIT.md) · [日期说明](../TIMING.md) · [逐批审计](../../review/physical-health/README.md)',...coverage.map(c=>`- 第 ${c.primaryId} 卦：${c.focusReviewed}/72 篇完成新版复审（旧版及新版共 ${c.articles} 篇），[阅读](hex-${String(c.primaryId).padStart(3,'0')}.md)`),'正文按传统象意和真实健康观察分别撰写，非医疗诊断、预后或治疗依据。'].join('\n\n')+'\n');
 await writeFile(doc+'/manifest.json',JSON.stringify(report,null,2)+'\n');
 await writeFile(review+'/checks.json',JSON.stringify(report,null,2)+'\n');
}
