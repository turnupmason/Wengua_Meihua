/** Civil-date labels only. UTC arithmetic here avoids DST; it does not select a user's timezone. */
const FIRST_YEAR=1900,LAST_YEAR=2099;
const DAY=86400000,ANCHOR=Date.UTC(2000,0,7),STEMS=[...'甲乙丙丁戊己庚辛壬癸'],BRANCHES=[...'子丑寅卯辰巳午未申酉戌亥'];
function ordinal(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new TypeError('Expected a complete YYYY-MM-DD civil date, without a clock time');
 const [y,m,d]=value.split('-').map(Number);if(y<FIRST_YEAR||y>LAST_YEAR)throw new RangeError(`Civil date year must be ${FIRST_YEAR}..${LAST_YEAR}`);
 const t=Date.UTC(y,m-1,d),date=new Date(t);
 if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)throw new RangeError('Invalid civil date');
 return t/DAY;
}
export function getCivilDay(date){
 const index=((ordinal(date)-ANCHOR/DAY)%60+60)%60;
 return Object.freeze({date,dayGanzhi:STEMS[index%10]+BRANCHES[index%12],dayBranch:BRANCHES[index%12]});
}
/** Expands a chosen branch period into calendar matches. It does not choose an event's cycle. */
export function findCivilDayMatches({startDate,endDate,branches}){
 const start=ordinal(startDate),end=ordinal(endDate);
 if(end<start||end-start>732)throw new RangeError('Use an ordered date range no longer than two years plus leap allowance');
 if(!Array.isArray(branches)||!branches.length||branches.some(b=>!BRANCHES.includes(b)))throw new RangeError('Provide valid branch candidates');
 const wanted=new Set(branches),matches=[];
 for(let n=start;n<=end;n++){
  const day=getCivilDay(new Date(n*DAY).toISOString().slice(0,10));
  if(wanted.has(day.dayBranch))matches.push(Object.freeze({...day,display:formatCivilDay(day.date),kind:'calendar-match',selectedAsEventDate:false}));
 }
 return Object.freeze(matches);
}
export function formatCivilDay(date){
 const day=getCivilDay(date),[y,m,d]=date.split('-').map(Number);
 return `${y}年${m}月${d}日（${day.dayGanzhi}日）`;
}

/** Display a future candidate relative to the frozen casting date, never to a new cast. */
export function formatUpcomingCivilDay(date,{castingDate,viewDate=castingDate}={}){
 const target=ordinal(date),cast=ordinal(castingDate);ordinal(viewDate);
 if(target<cast)throw new RangeError('A forecast date cannot precede its casting date');
 const [y,m,d]=date.split('-').map(Number),[cy,cm]=castingDate.split('-').map(Number),[vy,vm]=viewDate.split('-').map(Number);
 const offset=(y-cy)*12+m-cm;
 if(vy===cy&&vm===cm&&offset<=1)return `${offset===0?'本月':'下月'}${d}号`;
 return `${y===vy?'':y+'年'}${m}月${d}号`;
}

/**
 * Calendar candidates only: current month first, next month only if none survive review.
 * `after` (optional, a civil date on or after the casting date): only days strictly after it are
 * candidates, and "current month" is that day's month. Used when the matter itself happens later
 * than the cast (面试日期, 用户 2026-12-04): the 原书 day kind is unchanged, only the start moves.
 */
export function findUpcomingCivilDayMatches({castingDate,branches,isEligible,after}={}){
 ordinal(castingDate);
 if(isEligible!==undefined&&typeof isEligible!=='function')throw new TypeError('isEligible must be a synchronous boolean predicate');
 if(after!==undefined&&ordinal(after)<ordinal(castingDate))throw new RangeError('after cannot precede the casting date');
 const base=after??castingDate;
 const [year,month]=base.split('-').map(Number);
 const maxOffset=year===LAST_YEAR&&month===12?0:1;
 const next=d=>new Date((ordinal(d)+1)*DAY).toISOString().slice(0,10);
 for(let offset=0;offset<=maxOffset;offset++){
  const start=offset===0?(after?next(after):castingDate):new Date(Date.UTC(year,month,1)).toISOString().slice(0,10);
  const end=new Date(Date.UTC(year,month+offset,0)).toISOString().slice(0,10);
  if(start>end)continue;
  const matches=findCivilDayMatches({startDate:start,endDate:end,branches}).filter(row=>{
   if(!isEligible)return true;
   const eligible=isEligible(row);
   if(typeof eligible!=='boolean')throw new TypeError('isEligible must return a boolean, not a Promise or another value');
   return eligible;
  }).map(row=>Object.freeze({...row,monthOffset:offset,storyDisplay:formatUpcomingCivilDay(row.date,{castingDate})}));
  if(matches.length)return Object.freeze({castingDate,monthOffset:offset,matches:Object.freeze(matches),selectedCycle:null,scope:'calendar-candidates-only'});
 }
 return Object.freeze({castingDate,monthOffset:null,matches:Object.freeze([]),selectedCycle:null,scope:'calendar-candidates-only'});
}
