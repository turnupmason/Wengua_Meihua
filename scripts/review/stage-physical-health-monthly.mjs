// Stages individually authored manuscripts and independently written review receipts.
// Never generates prose, fills missing articles, or invents a readback.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {independentFacts,MONTHS} from './monthly-lib.mjs';

const args=process.argv.slice(2);
const arg=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
const focusRework=args.includes('--focus-rework');
const mode=args[0],primary=Number(arg('--primary')),lines=arg('--lines')?.split(',').map(Number);
const dir=resolve(arg('--dir')||'.'),prefix=arg('--author-prefix');
if(!['drafts','reviews'].includes(mode)||!Number.isInteger(primary)||primary<1||primary>64||!lines?.length||lines.some(n=>!Number.isInteger(n)||n<1||n>6)||new Set(lines).size!==lines.length) {
 throw Error('Usage: node scripts/review/stage-physical-health-monthly.mjs drafts|reviews --primary 2 --lines 1,2 --dir /drafts [--author-prefix kun]');
}
if(mode==='drafts'&&!prefix)throw Error('Identify the actual author prefix');
const label=String(primary).padStart(3,'0'),name='hex-'+label+'.json';
const root='sources/editorial/physical-health';
const sourcePath=root+'/monthly/'+name,authorPath=root+'/reviews-monthly/'+name,secondPath=root+'/second-reviews-monthly/'+name;
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const readOr=async(p,fallback)=>{try{return await json(p);}catch(e){if(e.code==='ENOENT')return fallback;throw e;}};
const write=async(p,s)=>writeFile(p,JSON.stringify(s,null,2)+'\n');
const sha=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex');
const han=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
const branches={木:['寅','卯'],火:['巳','午'],土:['辰','戌','丑','未'],金:['申','酉'],水:['亥','子']};
const controlling={木:'金',火:'水',土:'木',金:'火',水:'土'};
const key=a=>primary+'/'+a.movingLine+'/'+a.monthBranch;
const expectedKeys=line=>MONTHS.map(m=>primary+'/'+line+'/'+m);
const source=await readOr(sourcePath,{schemaVersion:'1.0.0',primaryId:primary,scope:'cultural-health-observation-only',articles:[]});
const author=await readOr(authorPath,{schemaVersion:'1.0.0',primaryId:primary,editor:'collaborative-editorial',reviewerIsHuman:false,reviewStatus:'author-readback-complete',articleReviews:[]});
const second=await readOr(secondPath,{schemaVersion:'1.0.0',primaryId:primary,editor:'independent-review-coordination',reviewerIsHuman:false,reviewStatus:'second-read-complete',articleReviews:[]});
if([source,author,second].some(s=>s.primaryId!==primary))throw Error('Wrong primaryId');
const order=(a,b)=>a.movingLine-b.movingLine||MONTHS.indexOf(a.monthBranch)-MONTHS.indexOf(b.monthBranch);
const mapReceipts=(old,rows)=>{const m=new Map(old.map(r=>[r.key,r]));for(const row of rows)m.set(row.key,row);return source.articles.map(a=>m.get(key(a))).filter(Boolean);};
if(mode==='drafts'){
 for(const line of lines){
  const draft=await json(dir+'/'+label+'-line'+line+'.json');
  if(!Array.isArray(draft)||draft.length!==12||MONTHS.some(m=>draft.filter(a=>a.monthBranch===m).length!==1))throw Error('Incomplete months: '+line);
  const articles=[],receipts=[];
  for(const monthBranch of MONTHS){
   const {title,short,paragraphs,finding,evidence}=draft.find(a=>a.monthBranch===monthBranch);
   const b=han(paragraphs.join('\n')),s=han(short);
   if(!title||paragraphs.length<4||b<500||b>650||s<60||s>120||han(finding)<8||!Array.isArray(evidence)||evidence.length<6)throw Error(JSON.stringify({line,monthBranch,b,s,reason:'invalid manuscript or author readback'}));
   const f=independentFacts(primary,line,monthBranch),element=f.nodes.find(n=>n.role==='body').element,control=new Set(f.relations.filter(r=>r.type==='use_controls_body').map(r=>f.nodes.find(n=>n.role===r.role).element));
   const a={movingLine:line,monthBranch,title,short,paragraphs,chart:{stageIds:f.stageIds,nodes:f.nodes.filter(n=>n.role!=='body_inherited'),relations:f.relations},observationDate:{kind:'traditional-symbolic-timing',branches:branches[element],cautionBranches:branches[controlling[element]],chartControlBranches:[...control].flatMap(e=>branches[e])},evidence,editorialVersion:'physical-health-cultural-v1',voiceVersion:focusRework?'traditional-chart-plain-v3':'consultative-plain-v1'};
   articles.push(a);receipts.push({key:key(a),articleSha256:sha(a),finding,author:prefix+line});
  }
  source.articles=source.articles.filter(a=>a.movingLine!==line).concat(articles).sort(order);
  author.articleReviews=mapReceipts(author.articleReviews,receipts);
 }
 await mkdir(root+'/monthly',{recursive:true});await mkdir(root+'/reviews-monthly',{recursive:true});
 await write(sourcePath,source);await write(authorPath,author);
 // Leave stale prior second receipts untouched: the release audit rejects missing/stale locks.
 await mkdir(root+'/second-reviews-monthly',{recursive:true});
 try{await readFile(secondPath);}catch(e){if(e.code!=='ENOENT')throw e;await write(secondPath,second);}
} else {
 for(const line of lines){
  const rows=await json(dir+'/'+label+'-review-line'+line+'.json');
  if(!Array.isArray(rows)||rows.length!==12||expectedKeys(line).some(k=>rows.filter(r=>r.key===k).length!==1))throw Error('Incomplete independent review: '+line);
  for(const row of rows){
   const a=source.articles.find(a=>key(a)===row.key),ar=author.articleReviews.find(r=>r.key===row.key);
   if(!a||!ar||row.articleSha256!==sha(a)||ar.articleSha256!==sha(a)||!row.reviewer||row.reviewer===(ar.author||author.editor)||han(row.finding)<8)throw Error('Stale or non-independent review: '+row.key);
  }
  second.articleReviews=mapReceipts(second.articleReviews,rows);
 }
 second.reviewers=[...new Set(second.articleReviews.map(r=>r.reviewer||second.editor))];
 await mkdir(root+'/second-reviews-monthly',{recursive:true});await write(secondPath,second);
}
console.log(JSON.stringify({primary,mode,lines,articles:source.articles.length,authorReceipts:author.articleReviews.length,secondReceipts:second.articleReviews.length}));
