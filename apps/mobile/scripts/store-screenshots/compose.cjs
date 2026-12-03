// App Store screenshots, step 2: a caption above each raw screen (raw-*.png from capture.cjs), in Chinese and English.
const {chromium}=require('playwright');const fs=require('fs');
const shots=[
 ['raw-1-home','问一件事，得一篇断语','依《梅花易数》古法起卦，按体用断事','Ask one clear question','Cast with the classic Meihua Yishu method'],
 ['raw-2-ask','一事一问，问得具体','事业、财运、感情、寻人寻物，分成具体问题','One matter, one question','Career, wealth, love, the lost and missing'],
 ['raw-3-jian','一盘一篇断语','每个问题 4,608 种盘面，逐篇写成、逐篇审核','A reading for every chart','4,608 charts per question, each written and reviewed'],
 ['raw-5-timing','应期算到具体日子','按起卦日推算，写明那几天应的是什么事','Timing down to the day','Dated from the day you cast, with what to expect'],
 ['raw-6-almanac','黄历择日，一眼看吉日','依许真君《玉匣记》，十四件事分别择日','Find the good days','Day selection from the Yu Xia Ji almanac'],
 ['raw-7-leaf','每一条宜忌，都有原文','建除、星宿、九星、彭祖百忌，逐条可查','Every verdict has a source','Each day’s dos and don’ts, quoted from the text'],
 ['raw-8-library','六十四卦，随时翻阅','卦辞、爻辞与《梅花易数》原文','All 64 hexagrams','Judgments, line texts and the classic itself'],
];
const page=(img,h,s,lang)=>`<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:WS;src:url(/fonts/wengua-serif-heading.woff2)}
@font-face{font-family:WB;src:url(/fonts/wengua-serif-body.woff2)}
html,body{margin:0;width:1320px;height:2868px;overflow:hidden}
body{background:radial-gradient(ellipse 120% 60% at 50% 0%,#2f3a35 0%,#202724 55%,#1a201d 100%);color:#efe6d2;font-family:WS,WB,serif;position:relative}
.k{position:absolute;top:150px;left:0;right:0;text-align:center;font:500 34px WB,serif;letter-spacing:${lang==='zh'?'.5em':'.3em'};color:#c6b18b;text-indent:.5em}
h1{white-space:nowrap;position:absolute;top:220px;left:60px;right:60px;margin:0;text-align:center;font:${lang==='zh'?'600 104px':'600 92px'} WS,WB,serif;letter-spacing:${lang==='zh'?'.06em':'0'};line-height:1.2}
p{position:absolute;top:${lang==='zh'?395:390}px;left:80px;right:80px;margin:0;text-align:center;font:400 44px WB,serif;color:rgba(239,230,210,.78);line-height:1.4}
.shot{position:absolute;left:50%;top:600px;width:1010px;transform:translateX(-50%);border-radius:64px;overflow:hidden;box-shadow:0 40px 120px rgba(0,0,0,.55),0 0 0 3px rgba(198,177,139,.45)}
.shot img{display:block;width:100%}
.rule{position:absolute;top:525px;left:50%;width:120px;height:2px;margin-left:-60px;background:#c6b18b;opacity:.6}
</style></head><body><div class="k">${lang==='zh'?'问卦 · 梅花易数':'WENGUA · MEI HUA YI SHU'}</div><h1>${h}</h1><p>${s}</p><div class="rule"></div><div class="shot"><img src="data:image/png;base64,${fs.readFileSync(img+'.png').toString('base64')}"></div></body></html>`;
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1320,height:2868},deviceScaleFactor:1});const p=await c.newPage();
fs.mkdirSync('store-zh',{recursive:true});fs.mkdirSync('store-en',{recursive:true}); // step 2: captions over the raw screens
await p.goto('http://127.0.0.1:5190/fonts/OFL.txt');
let i=0;for(const [img,hz,sz,he,se] of shots){i++;
 for(const [lang,h,s] of [['zh',hz,sz],['en',he,se]]){await p.setContent(page(img,h,s,lang),{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
 await p.screenshot({path:`store-${lang}/${String(i).padStart(2,'0')}-${img.replace('raw-','').replace(/^\d-/,'')}.png`});}}
await b.close();})();
