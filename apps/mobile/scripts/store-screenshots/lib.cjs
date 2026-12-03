const {chromium}=require('playwright');const mock=require('./mock.cjs');
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
exports.open=async(b,{member=true,dpr=3}={})=>{
 const c=await b.newContext({viewport:{width:440,height:956},deviceScaleFactor:dpr,isMobile:true,hasTouch:true,userAgent:UA,timezoneId:'America/New_York',locale:'zh-CN'});
 await mock(c);
 if(member)await c.addInitScript(()=>{try{localStorage.setItem('wengua.entitlement.v1',JSON.stringify({plan:'yearly',expiresAt:'2027-12-01T00:00:00Z',unlocked:[]}));}catch{}});
 const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-04T09:30:00-05:00'));await p.addInitScript(()=>{const st=()=>{const e=document.createElement('style');e.textContent='.dark-home{display:none!important}';document.head.appendChild(e)};if(document.head)st();else document.addEventListener('DOMContentLoaded',st)});p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto('http://127.0.0.1:5190/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
 await p.getByRole('button',{name:'开始问卦'}).first().click();await p.waitForTimeout(1500);
 await p.getByRole('button',{name:'邮箱登录'}).click();await p.fill('input[type=email]','t@example.com');await p.locator('.email-row button').first().click();await p.waitForTimeout(800);
 await p.locator('.email-row input').nth(1).fill('123456');await p.locator('.email-row button').first().click();await p.waitForTimeout(5000);
 for(const name of ['跳过','知道了']){const x=p.getByRole('button',{name});if(await x.count()){await x.first().click().catch(()=>{});await p.waitForTimeout(600);}}
 return {c,p};};
