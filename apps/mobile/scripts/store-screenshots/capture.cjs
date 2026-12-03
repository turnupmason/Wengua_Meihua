// App Store screenshots, step 1: the raw screens at iPhone 6.9" (440 x 956 at 3x = 1320 x 2868).
// Needs the dev server as described in README.md. Writes raw-*.png into the current directory.
const {chromium}=require('playwright');const {open}=require('./lib.cjs');
const scroller=`(() => {const els=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+50&&getComputedStyle(e).overflowY!=='visible'&&e.clientHeight>400);return els.sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];})()`;
(async()=>{const b=await chromium.launch();
{const {p,c}=await open(b,{dpr:3});
await p.screenshot({path:'raw-1-home.png'});
await p.getByRole('button',{name:/开始问卦/}).click();await p.waitForTimeout(1200);
await p.getByRole('button',{name:'跳过引导'}).click().catch(()=>{});await p.waitForTimeout(500);
await p.locator('button:visible',{hasText:'事业工作'}).first().click();await p.waitForTimeout(800);
await p.screenshot({path:'raw-2-ask.png'});
await p.locator('button:visible',{hasText:'求职录用'}).first().click();await p.waitForTimeout(800);
await p.locator('button:visible',{hasText:'确认，进入起卦'}).click();await p.waitForTimeout(7000);
await p.screenshot({path:'raw-3-jian.png'});
await p.evaluate(`(() => {const e=${scroller};if(!e)return;const t=[...e.querySelectorAll('*')].find(x=>/^应期参考/.test(x.textContent||'')&&x.children.length<4);e.scrollTop=t?t.getBoundingClientRect().top-e.getBoundingClientRect().top+e.scrollTop-90:1700;})()`);
await p.waitForTimeout(600);await p.screenshot({path:'raw-5-timing.png'});
await p.locator('button:visible',{hasText:'回到问事'}).click();await p.waitForTimeout(1200);
await p.locator('button:visible',{hasText:'黄历'}).last().click();await p.waitForTimeout(1500);
await p.locator('.place-panel.is-almanac .alm-events button',{hasText:'搬家入宅'}).click();await p.waitForTimeout(1500);
await p.locator('.place-panel .alm-cell.lv-top').first().click().catch(()=>{});await p.waitForTimeout(800);
await p.locator('.place-panel.is-almanac').evaluate(e=>e.scrollTo(0,0));await p.waitForTimeout(500);
await p.screenshot({path:'raw-6-almanac.png'});
await p.locator('.place-panel.is-almanac').evaluate(e=>{const l=e.querySelector('.alm-side');e.scrollTo(0,l.getBoundingClientRect().top-e.getBoundingClientRect().top+e.scrollTop-70)});await p.waitForTimeout(500);
await p.screenshot({path:'raw-7-leaf.png'});
await p.locator('button:visible',{hasText:'藏经阁'}).last().click();await p.waitForTimeout(1500);
await p.screenshot({path:'raw-8-library.png'});
await c.close();}
// The plans page as a free account sees it (for the in-app purchase review screenshot).
{const {p}=await open(b,{dpr:3,member:false});
await p.addStyleTag({content:'.member-note{display:none!important}'});
await p.locator('button:visible',{hasText:'黄历'}).last().click();await p.waitForTimeout(1500);
await p.locator('.place-panel.is-almanac .alm-events button',{hasText:'婚嫁'}).click();await p.waitForTimeout(1800);
await p.locator('.sheet-body.member-body').evaluate(e=>{const t=e.querySelector('.plan');e.scrollTop=t.getBoundingClientRect().top-e.getBoundingClientRect().top+e.scrollTop-160});await p.waitForTimeout(500);
await p.screenshot({path:'raw-9-paywall.png'});}
await b.close();})();
