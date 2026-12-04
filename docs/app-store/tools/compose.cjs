// Store images: a caption over each raw screen (raw-<lang>-<phone|ipad>/ from capture.cjs, in the current directory).
// node compose.cjs <outroot>
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const FONTS=path.resolve(__dirname,'../../../apps/mobile/public/fonts')+'/';
const CAP={
 zh:[['01-home','心有所问，起一卦','依《梅花易数》古法起卦，按体用断事'],
     ['02-ask','一事一问，问得具体','事业、感情、宠物找回，十个具体问题'],
     ['03-confirm','先立问，再起卦','年月日时起卦，也可用数字、声音、方位'],
     ['04-reading','一盘一篇断语','每个问题 4,608 种盘面，逐篇写成、逐篇审读'],
     ['05-timing','应期参考，推到日子','按起卦日推算，写明何事、是吉是凶'],
     ['06-almanac','黄历择日，一眼看吉日','依许真君《玉匣记》，十四件事分别择日']],
 en:[['01-home','Ask what is on your mind','Cast with the classic Plum Blossom method'],
     ['02-ask','One matter, one question','Career, love, and lost pets'],
     ['03-confirm','Set the question, then cast','By the hour, or by numbers, sounds and directions'],
     ['04-reading','A reading for every chart','4,608 charts per question, each written and reviewed'],
     ['05-timing','Timing, down to the day','Worked out from the day you cast, for reference'],
     ['06-almanac','Find the good days','Day selection from the Yu Xia Ji almanac']],
};
const SIZE={iphone:{W:1320,H:2868,shot:1000,top:600,rad:72,h1:{zh:108,en:92},sub:{zh:46,en:44},capTop:200},
            ipad:{W:2064,H:2752,shot:1500,top:640,rad:48,h1:{zh:120,en:104},sub:{zh:52,en:50},capTop:190}};
const b64=f=>fs.readFileSync(f).toString('base64');
const html=(img,h,s,lang,z,crop)=>`<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:WH;src:url(data:font/woff2;base64,${b64(FONTS+'wengua-serif-heading.woff2')})}
@font-face{font-family:WB;src:url(data:font/woff2;base64,${b64(FONTS+'wengua-serif-body.woff2')})}
html,body{margin:0;width:${z.W}px;height:${z.H}px;overflow:hidden}
body{background:#f6f1e4;background-image:radial-gradient(ellipse 90% 45% at 50% 0%,#fbf8f0 0%,rgba(251,248,240,0) 70%);color:#17252a;position:relative;font-family:WH,WB,serif}
.mark{position:absolute;top:${z.capTop-70}px;left:0;right:0;text-align:center;font:600 ${lang==='zh'?34:30}px WH,serif;letter-spacing:${lang==='zh'?'.5em':'.32em'};text-indent:.5em;color:#ac5145}
h1{position:absolute;top:${z.capTop}px;left:50px;right:50px;margin:0;text-align:center;white-space:nowrap;font:600 ${z.h1[lang]}px/1.2 WH,serif;letter-spacing:${lang==='zh'?'.06em':'0'}}
p{position:absolute;top:${z.capTop+z.h1[lang]*1.2+44}px;left:70px;right:70px;margin:0;text-align:center;font:500 ${z.sub[lang]}px/1.4 WB,WH,serif;color:#3d4a4e}
.seal{position:absolute;top:${z.capTop-84}px;left:50%;transform:translateX(-50%)}
.shot{position:absolute;left:50%;top:${z.top}px;width:${z.shot}px;transform:translateX(-50%);border-radius:${z.rad}px;overflow:hidden;box-shadow:0 30px 90px rgba(23,37,42,.28),0 0 0 3px rgba(172,81,69,.55)}
.shot img{display:block;width:100%}${crop?`.shot{height:${crop.h}px;top:${Math.round(z.top+(z.H-z.top-crop.h)/2-40)}px}.shot img{margin-top:-${crop.top}px}`:''}
</style></head><body><div class="mark">${lang==='zh'?'问卦 · 梅花易数':'WENGUA · PLUM BLOSSOM'}</div><h1>${h}</h1><p>${s}</p><div class="shot"><img src="data:image/png;base64,${b64(img)}"></div></body></html>`;
(async()=>{const outRoot=process.argv[2];const b=await chromium.launch();
for(const dev of ['iphone']){const z=SIZE[dev];const c=await b.newContext({viewport:{width:z.W,height:z.H},deviceScaleFactor:1});const p=await c.newPage();
 for(const lang of ['zh','en']){const raw=`raw-${lang}-${dev==='iphone'?'phone':'ipad'}`;const out=path.join(outRoot,lang,dev);fs.mkdirSync(out,{recursive:true});
  if(!fs.existsSync(raw))continue;
  for(const [n,h,s] of CAP[lang]){const cf=`${raw}/${n}.crop.json`;let crop=null;
   if(fs.existsSync(cf)){const {top}=JSON.parse(fs.readFileSync(cf));const rw=dev==='iphone'?1320:2064,rh=dev==='iphone'?2868:2752,k=z.shot/rw;crop={top:Math.round(top*k),h:Math.round((rh-top)*k)};}
   await p.setContent(html(`${raw}/${n}.png`,h,s,lang,z,crop),{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
   await p.screenshot({path:path.join(out,`${n}.png`)});}}
 await c.close();}
await b.close();})();
