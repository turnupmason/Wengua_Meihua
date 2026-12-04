const {chromium}=require('playwright');const mock=require(require('path').resolve(__dirname,'../../../apps/mobile/scripts/store-screenshots/mock.cjs'));
exports.chromium=chromium;
exports.open=async(b,{w=440,h=956,dpr=1,lang='zh',ipad=false}={})=>{
 const UA=ipad?'Mozilla/5.0 (iPad; CPU OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148':'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,isMobile:true,hasTouch:true,userAgent:UA,timezoneId:'America/New_York',locale:lang==='zh'?'zh-CN':'en-US'});
 await mock(c);
 await c.route('https://wengualabs.com/api/**',async r=>{const u=new URL(r.request().url());// WENGUA_SHOT_ZH_READING=1: ask for the 断语 without English (as the app shows it before the translation key is set).
 let post=r.request().postData();if(post&&process.env.WENGUA_SHOT_ZH_READING){try{const j=JSON.parse(post);delete j.lang;post=JSON.stringify(j);}catch{}}
 const res=await r.fetch({url:'http://127.0.0.1:5190'+u.pathname+u.search,...(post?{postData:post}:{})});await r.fulfill({response:res,headers:{...res.headers(),'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 await c.addInitScript(({lang,ipad})=>{window.webkit={messageHandlers:{bridge:{postMessage(){}}}};
  try{localStorage.setItem('wengua.entitlement.v1',JSON.stringify({plan:'yearly',expiresAt:'2099-12-01T00:00:00Z',unlocked:[],credits:0}));
  localStorage.setItem('wengua.firstrun.v1','1');localStorage.setItem('wengua.tour.v2',JSON.stringify({step:0,done:true}));
  const s=JSON.parse(localStorage.getItem('wengua.settings.v1')||'{}');s.theme='light';s.lang=lang;s.langChosen=true;localStorage.setItem('wengua.settings.v1',JSON.stringify(s));}catch{}
  const st=()=>{const e=document.createElement('style');e.textContent=`:root{--safe-t:${ipad?24:62}px!important;--safe-b:${ipad?20:34}px!important}`;document.head.appendChild(e)};if(document.head)st();else document.addEventListener('DOMContentLoaded',st);},{lang,ipad});
 const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-04T09:30:00-05:00'));p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto('http://127.0.0.1:5190/',{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 return {c,p};};
exports.login=async(p)=>{
 if(!(await p.locator('.email-row, button:has-text("邮箱登录"), button:has-text("with email")').count())){await p.mouse.click(200,600);await p.waitForTimeout(1500);}
 const em=p.getByRole('button',{name:/邮箱登录|with email/i});if(await em.count()){await em.first().click();await p.fill('input[type=email]','t@example.com');await p.locator('.email-row button').first().click();await p.waitForTimeout(800);
 await p.locator('.email-row input').nth(1).fill('123456');await p.locator('.email-row button').first().click();await p.waitForTimeout(5000);}
 for(const n of ['跳过','知道了','Skip','Got it']){const x=p.getByRole('button',{name:n,exact:true});if(await x.count()){await x.first().click().catch(()=>{});await p.waitForTimeout(500);}}
};
