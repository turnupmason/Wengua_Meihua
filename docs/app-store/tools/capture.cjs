// Raw App screens for the store images: node capture.cjs <zh|en> <phone|ipad> <outdir>
const {open,login,chromium}=require('./lib.cjs');const fs=require('fs');
const lang=process.argv[2]||'zh', dev=process.argv[3]||'phone', out=process.argv[4]||`raw-${lang}-${dev}`;
const ipad=dev==='ipad';const W=ipad?1032:440,H=ipad?1376:956,DPR=ipad?2:3;
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch();
const {p}=await open(b,{w:W,h:H,dpr:DPR,lang,ipad});await login(p);await p.waitForTimeout(1500);
// English labels on the confirm page wrap inside a 40px column (reported to the app side); give them room for the shot.
if(lang==='en')await p.addStyleTag({content:'.confirm-get li{grid-template-columns:74px 1fr!important}.confirm-get b{text-align:start!important;white-space:nowrap}'});
const shot=async(n)=>{await p.waitForTimeout(500);await p.screenshot({path:`${out}/${n}.png`});};
await shot('01-home');
await p.locator('.dark-cta, .desk-cta, button:has-text("开始问卦"), button:has-text("Begin")').first().click();await p.waitForTimeout(900);
await p.locator('[data-tour="relationships"]').first().click();await p.waitForTimeout(800);
// 财运 is not in this release: bring 感情姻缘 to the top (phone), or note where to crop (iPad, where the list does not scroll).
const relTop=await p.locator('[data-tour="relationships"]').first().evaluate((e)=>{let s=e.parentElement;while(s&&!(s.scrollHeight>s.clientHeight+20&&/(auto|scroll)/.test(getComputedStyle(s).overflowY)))s=s.parentElement;
 const top=()=>e.getBoundingClientRect().top;if(s){s.scrollTop+=top()-s.getBoundingClientRect().top-24;}return top();});
void relTop;await shot('02-ask');const bb=await p.locator('[data-tour="relationships"]').first().boundingBox();fs.writeFileSync(`${out}/02-ask.crop.json`,JSON.stringify({top:Math.max(0,Math.round((bb.y-20)*DPR))}));
await p.locator('[data-tour="relationships.dating"]').first().click();await p.waitForTimeout(900);
if(await p.locator('.question-list button').count()){await p.locator('.question-list button').first().click();await p.waitForTimeout(900);}
await shot('03-confirm');
await p.locator('.flow-confirm .enter-row button').last().click();await p.waitForTimeout(6500);
await shot('04-reading');
const tm=p.locator('.jian-timing');console.log('timing',await tm.count());
if(await tm.count()){await tm.evaluate((e,off)=>{let s=e.parentElement;while(s&&!(s.scrollHeight>s.clientHeight+20&&/(auto|scroll)/.test(getComputedStyle(s).overflowY)))s=s.parentElement;if(s){s.scrollTop+=e.getBoundingClientRect().top-s.getBoundingClientRect().top-off;}else e.scrollIntoView();},ipad?140:120);await shot('05-timing');}
await p.locator('button:has-text("回到问事"), button:has-text("Back to Ask")').first().click();await p.waitForTimeout(1200);
await p.locator('.tab-bar button, nav button').filter({hasText:/黄历|Almanac/}).first().click();await p.waitForTimeout(2000);
await p.getByRole('radio').nth(+(process.env.ALM_EVENT||5)).click();await p.waitForTimeout(3000);
console.log('seals',await p.locator('.alm-cell .seal').count(),'radios',await p.getByRole('radio').allInnerTexts());
if(ipad)await p.locator('.alm-cal').first().evaluate((e,off)=>{let s=e.parentElement;while(s&&!(s.scrollHeight>s.clientHeight+20&&/(auto|scroll)/.test(getComputedStyle(s).overflowY)))s=s.parentElement;if(s)s.scrollTop+=e.getBoundingClientRect().top-s.getBoundingClientRect().top-off;},ipad?260:290).catch(()=>{});
await shot('06-almanac');
await b.close();})();
