// Usage: node scripts/review/check-interview-monthly.mjs [--hex 3,4] [--draft] [--docs] [--json path]
// This audit does not sign an author's full-text readback or an independent interpretation review.
import {readFile,writeFile,access} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {MONTHS,QI,DOC_DIR,stem,sha256,han,normalize,stripQuotes,listMonthlyIds,context,loadHex,oldFor,rowFor,independentFacts,readingFor,resolveTiming,timingSignature} from './interview-monthly-lib.mjs';

export async function auditMonthly({ids,draft=false,docs=false}={}) {
 ids=ids||await listMonthlyIds();const ctx=await context();
 const report={schemaVersion:'1.0.0',scope:'monthly-source-and-render-validation',articleCount:0,hexagrams:[],errors:[],warnings:[],judgmentCorrections:[],duplicateArticles:[],duplicateParagraphs:[],duplicateLongSentences:[],chartComparisons:0,chartMismatches:[],dateCases:0,bodyHanRange:[Infinity,0],shortHanRange:[Infinity,0],independentFullCopyReview:'not-performed-by-this-script',realWorldPredictionAccuracy:'not-validated'};
 const seenBody=new Map(),seenParagraph=new Map(),seenSentence=new Map();
 const err=(key,check,detail)=>report.errors.push({key,check,detail});
 const warn=(key,check,detail)=>report.warnings.push({key,check,detail});
 const compare=(key,field,a,b)=>{report.chartComparisons++;if(JSON.stringify(a)!==JSON.stringify(b)){const m={key,field,independent:a,engine:b};report.chartMismatches.push(m);err(key,'independent-chart',m);}};
 for(const id of ids) {
  const bundle=await loadHex(id),{source,receipt}=bundle;
  const keyRoot=String(id);let doc=null;
  if(docs)try {doc=await readFile(`${DOC_DIR}/${stem(id)}.md`,'utf8');}catch(e){err(keyRoot,'reading-document',e.message);}
  if(source.schemaVersion!=='1.0.0'||source.primaryId!==id)err(keyRoot,'identity','schemaVersion or primaryId mismatch');
  if(!Array.isArray(source.articles)){err(keyRoot,'articles','Expected array');continue;}
  if(!draft&&source.articles.length!==72)err(keyRoot,'coverage',`Expected 72, got ${source.articles.length}`);
  const keys=new Set(),sameQi=new Map();const counts={favourable:0,difficult:0};
  const detail={primaryId:id,name:ctx.library.getHexagram(id).name,articles:source.articles.length,sourceSha256:sha256(bundle.raw),authorWholeArticlesRead:receipt?.wholeArticlesRead??0,bodyHanRange:[Infinity,0],outcomes:counts};
  if(!draft) {
   if(!receipt)err(keyRoot,'author-receipt','Missing receipt');
   else {
    if(receipt.primaryId!==id)err(keyRoot,'author-receipt','primaryId mismatch');
    if(receipt.sourceSha256!==detail.sourceSha256)err(keyRoot,'author-receipt','Source hash is stale');
    if(receipt.wholeArticlesRead!==72)err(keyRoot,'author-receipt','Whole-article readback count must be 72');
   }
  }
  for(const [i,a] of source.articles.entries()) {
   report.articleCount++;const key=`${id}/${a.movingLine}/${a.monthBranch}`,monthKey=`${a.movingLine}/${a.monthBranch}`;
   if(keys.has(monthKey))err(key,'month-key','Duplicate');keys.add(monthKey);
   if(a.movingLine!==Math.floor(i/12)+1||a.monthBranch!==MONTHS[i%12])err(key,'order','Expected moving line then 寅卯辰巳午未申酉戌亥子丑');
   if(!QI[a.monthBranch]||!Number.isInteger(a.movingLine)||a.movingLine<1||a.movingLine>6){err(key,'identity','Invalid month/line');continue;}
   const old=oldFor(bundle,a);if(!old){err(key,'baseline','No source row');continue;}
   counts[a.outcome]=(counts[a.outcome]||0)+1;
   if(!['favourable','difficult'].includes(a.outcome))err(key,'outcome','Unexpected code');
   const dc=a.decisionCorrection;
   if(dc) {
    // 即应订正（2026-12-01，用户定，docs/review/INTERVIEW_IMMEDIATE_RESPONSE_20261201.md）：本用与变用一生一克时，
    // 面试能否通过依本用（「用为占之即应」）。只许这一种改结论，并绑定原结论、原判断、原取期。
    const rel=Object.fromEntries(independentFacts(id,a.movingLine,a.monthBranch).relations.map(e=>[e.role,e.type]));
    const ug=rel.use==='use_generates_body',uc=rel.use==='use_controls_body',cg=rel.changed_use==='use_generates_body',cc=rel.changed_use==='use_controls_body';
    if(dc.rule!=='immediate-response')err(key,'decision-correction','Unknown rule');
    if(!((ug&&cc)||(uc&&cg)))err(key,'decision-correction','Chart is not a use/changed-use generate-control conflict');
    else if(a.outcome!==(ug?'favourable':'difficult'))err(key,'decision-correction','Outcome must follow the starting use (即应)');
    if(a.outcome===old[2])err(key,'decision-correction','Outcome unchanged; remove the record');
    if(dc.old?.outcome!==old[2]||dc.old?.judgment!==old[9]||JSON.stringify(dc.old?.timing)!==JSON.stringify(old[10]))err(key,'decision-correction','Must bind the exact baseline outcome, judgment and timing');
    if(dc.new?.outcome!==a.outcome||dc.new?.judgment!==a.judgment||JSON.stringify(dc.new?.timing)!==JSON.stringify(a.timing))err(key,'decision-correction','Must bind the exact new outcome, judgment and timing');
    if(typeof dc.reason!=='string'||han(dc.reason)<20)err(key,'decision-correction','Reason too short');
    if(typeof dc.decidedBy!=='string'||!dc.decidedBy.trim())err(key,'decision-correction','decidedBy required');
    if(!Array.isArray(dc.quotes)||!dc.quotes.length||dc.quotes.some(q=>typeof q?.title!=='string'||typeof q?.quote!=='string'||!q.quote.trim()))err(key,'decision-correction','Classical quotations required');
    const local=(dc.sourceEvidence||[]).filter(e=>typeof e?.path==='string'&&typeof e?.scope==='string'&&e.scope.trim());
    if(!local.length)err(key,'decision-correction','At least one concrete local source path and scope are required');
    for(const e of local){if(!/^(sources|data|docs)\//u.test(e.path)||e.path.split('/').includes('..'))err(key,'decision-correction','Source must be a repository-relative evidence path');else try {await access(e.path);}catch {err(key,'decision-correction','Evidence path not found: '+e.path);}}
    if(a.judgmentCorrection)err(key,'decision-correction','Do not combine with judgmentCorrection');
    report.decisionCorrections=(report.decisionCorrections||0)+1;
   } else if(a.outcome!==old[2])err(key,'baseline-decision','Outcome changed without a separately implemented decision correction review');
   if(dc) {} else if(a.judgment!==old[9]) {
    const c=a.judgmentCorrection;
    if(!c||c.old!==old[9]||c.new!==a.judgment||typeof c.reason!=='string'||han(c.reason)<12||c.impact?.outcomeChanged!==false||c.impact?.timingSignatureChanged!==false)err(key,'judgment-correction','Correction must bind exact old/new wording, a substantive reason and unchanged outcome/timing structure');
    else {
     const local=(c.sourceEvidence||[]).filter(e=>typeof e?.path==='string'&&typeof e?.scope==='string'&&e.scope.trim());
     if(!local.length)err(key,'judgment-correction','At least one concrete local source path and scope are required');
     for(const e of local) {
      if(!/^(sources|data|docs)\//u.test(e.path)||e.path.split('/').includes('..'))err(key,'judgment-correction','Source must be a repository-relative evidence path');
      else try {await access(e.path);}catch {err(key,'judgment-correction','Evidence path not found: '+e.path);}
     }
     report.judgmentCorrections.push({key,old:c.old,new:c.new,reason:c.reason,sourceEvidence:c.sourceEvidence,interpretationApproval:'not-implied-by-structural-check'});
    }
   } else if(a.judgmentCorrection)err(key,'judgment-correction','Correction record present but judgment is unchanged');
   // 应期第二版（2026-12-04）：逐月长稿可补取期，须带 timingUpgrade（原第 10 栏全文与理由），新结构由 timing-v2.mjs 按原书条文核对；五气稿不动。
   const tu=a.timingUpgrade;
   if(tu&&(JSON.stringify(tu.old)!==JSON.stringify(old[10])||typeof tu.reason!=='string'||han(tu.reason)<12))err(key,'timing-upgrade','Upgrade must bind the exact column-10 timing and give a reason');
   if(tu&&JSON.stringify(a.timing)===JSON.stringify(old[10]))err(key,'timing-upgrade','Upgrade record present but timing unchanged');
   if(!dc&&!tu&&timingSignature(a.timing)!==timingSignature(old[10]))err(key,'baseline-timing','Changed timing kind, role, method, count or presence');
   if(typeof a.title!=='string'||!a.title.trim()||typeof a.short!=='string'||!Array.isArray(a.paragraphs)||a.paragraphs.some(p=>typeof p!=='string'||!p.trim())){err(key,'copy-shape','Missing title, short or nonempty paragraphs');continue;}
   const body=a.paragraphs.join('\n\n'),bLen=han(body),sLen=han(a.short);
   detail.bodyHanRange=[Math.min(detail.bodyHanRange[0],bLen),Math.max(detail.bodyHanRange[1],bLen)];
   report.bodyHanRange=[Math.min(report.bodyHanRange[0],bLen),Math.max(report.bodyHanRange[1],bLen)];
   report.shortHanRange=[Math.min(report.shortHanRange[0],sLen),Math.max(report.shortHanRange[1],sLen)];
   if(bLen<400||bLen>700)err(key,'body-length',`${bLen} Han; expected full long-form copy around 450–650`);
   else if(bLen<450||bLen>650)warn(key,'flexible-body-length',bLen);
   // 简断第四版（两行：结论、建议）字数与术语由 short-v4.mjs 查；旧版一段仍按 60–120 汉字。
   const v4=a.short.includes('\n');
   if(!v4&&(sLen<60||sLen>120))err(key,'short-length',sLen);
   if(a.paragraphs.length<3)err(key,'body-paragraphs','Too few independent paragraphs');
   const first=a.paragraphs[0].split(/[。！？]/u)[0];
   const negative=/不能通过|过不了|无法通过|不会通过|不能过关/u.test(first);
   const positive=/(?:能|能够|可以)通过|能过关|能够过关|本轮能过|这一轮能过|这轮能过/u.test(first.replace(/不能通过|无法通过|不会通过|不能过关/gu,''));
   if(a.outcome==='difficult'?!negative:!positive||negative)err(key,'opening-verdict',first);
   const shortFirst=v4?a.short.split('\n')[0]:a.short.split(/[。！？]/u)[0];
   if(a.outcome==='difficult'&&!/不能通过|过不了|无法通过|不会通过|不能过关/u.test(shortFirst))err(key,'short-verdict',shortFirst);
   if(a.outcome==='favourable'&&!/(?:能|能够|可以)通过|能过关|能够过关|本轮能过|这一轮能过|这轮能过/u.test(shortFirst))err(key,'short-verdict',shortFirst);
   if(/\{\{|\bTODO\b|\[待(?:补|写)\]/u.test(body+a.short))err(key,'placeholder','Unfinished prose');
   const qiKey=`${a.movingLine}/${QI[a.monthBranch]}`,sig=JSON.stringify([a.outcome,a.judgment,timingSignature(a.timing)]);
   if(sameQi.has(qiKey)&&sameQi.get(qiKey)!==sig)err(key,'same-qi','Judgment or timing structure differs within same seasonal qi');sameQi.set(qiKey,sig);
   const nb=normalize(body);if(seenBody.has(nb))report.duplicateArticles.push([seenBody.get(nb),key]);else seenBody.set(nb,key);
   for(const [pidx,p] of a.paragraphs.entries()) {
    const pk=`${key}/p${pidx+1}`,np=normalize(p);if(seenParagraph.has(np))report.duplicateParagraphs.push([seenParagraph.get(np),pk]);else seenParagraph.set(np,pk);
    for(const s of stripQuotes(p).split(/[。！？]/u))if(han(s)>=24){const ns=normalize(s);if(seenSentence.has(ns))report.duplicateLongSentences.push({first:seenSentence.get(ns),second:pk,sentence:s});else seenSentence.set(ns,pk);}
   }
   const independent=independentFacts(id,a.movingLine,a.monthBranch),r=readingFor(ctx,id,a),row=rowFor(bundle,a);
   compare(key,'primaryBits',independent.bits,r.stages.primary.bitsBottomUp);
   compare(key,'stageIds',independent.stageIds,Object.values(r.stages).map(s=>s.id));
   compare(key,'lineLabel',independent.lineLabel,r.selectedMovingLine.label);
   for(const n of independent.nodes) {const actual=r.nodes.find(x=>x.role===n.role);for(const f of ['trigram','element','qi'])compare(key,`${n.role}.${f}`,n[f],f==='qi'?actual.strength.state:actual[f]);}
   for(const edge of independent.relations)compare(key,`${edge.role}.relation`,edge.type,r.edges.find(e=>e.targetRole===edge.role)?.type);
   if(row) {compare(key,'storedStageIds',independent.stageIds,row.facts.stages.map(s=>s.id));compare(key,'storedLineText',r.selectedMovingLine.text,row.facts.movingLine.fullText);}
   try {
    for(const date of ['2026-11-11','2026-12-31']) {
     const timing=resolveTiming(readingFor(ctx,id,a,date),a,date);report.dateCases++;
     for(const w of timing.dateMatches)if(w.displayedDates.some(d=>d<date))err(key,'past-date',{date,dates:w.displayedDates});
     if(timing.slots.some(s=>/^(name-support|name-body)$/.test(s.kind)&&a.outcome!=='favourable'))err(key,'timing-verdict','Favourable-result window on difficult verdict');
     const later=resolveTiming(readingFor(ctx,id,a,date),a,date,'2027-02-01');
     if(JSON.stringify(timing.dateMatches.map(m=>m.displayedDates))!==JSON.stringify(later.dateMatches.map(m=>m.displayedDates)))err(key,'history-date','Viewing date rolled saved candidate dates');
    }
   }catch(e){err(key,'timing',e.message);}
   if(doc)for(const [label,value] of [['title',a.title],...a.short.split('\n').map((s,i)=>['short '+(i+1),s]),...a.paragraphs.map((p,i)=>['paragraph '+(i+1),p])])if(!doc.includes(value))err(key,'reading-document',`${label} missing from Markdown`);
  }
  if(!draft)for(let line=1;line<=6;line++)for(const month of MONTHS)if(!keys.has(`${line}/${month}`))err(`${id}/${line}/${month}`,'month-key','Missing');
  report.hexagrams.push(detail);
 }
 for(const field of ['duplicateArticles','duplicateParagraphs','duplicateLongSentences'])if(report[field].length)err('all',field,report[field].length);
 report.status=report.errors.length?'failed':'passed';return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 const args=process.argv.slice(2),value=flag=>args.includes(flag)?args[args.indexOf(flag)+1]:null;
 const ids=value('--hex')?.split(',').map(Number);
 const report=await auditMonthly({ids,draft:args.includes('--draft'),docs:args.includes('--docs')});
 if(value('--json'))await writeFile(value('--json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({status:report.status,articles:report.articleCount,decisionCorrections:report.decisionCorrections||0,hexagrams:report.hexagrams.length,bodyHanRange:report.bodyHanRange,shortHanRange:report.shortHanRange,chartComparisons:report.chartComparisons,chartMismatches:report.chartMismatches.length,dateCases:report.dateCases,errors:report.errors.slice(0,30),duplicateLongSentences:report.duplicateLongSentences.slice(0,12),flexibleLengthWarnings:report.warnings.length},null,2));
 process.exitCode=report.errors.length?1:0;
}
