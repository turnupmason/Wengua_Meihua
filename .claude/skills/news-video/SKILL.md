---
name: news-video
description: 抓当天新闻（国际、战争、体育、财经、科技、科学、娱乐），做成竖屏地图动画加英文配音短视频（YouTube Shorts、TikTok、Instagram）。用户说「做一条新闻视频」「今天的新闻」「出一条短视频」时用。
---

# 新闻短视频

工具在 `tools/news-video`。第一次用先装：

```
cd tools/news-video && npm i && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
mkdir -p voice-model && B=https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main
curl -fL -o voice-model/model.onnx $B/onnx/model.onnx 
for v in am_michael am_fenrir am_puck; do curl -fL -o voice-model/$v.bin $B/voices/$v.bin; done
```

没有 `voice-model` 会用机器腔，只能试排版，不发布。

## 每条都要到的标准（用户定的，不许偷懒）

用户原话：「要保持前两个的完美才可以，不能任何偷懒」「就两三个画面然后就是说话了」「一看就是那种 AI 生成的垃圾东西」。标杆是 `2026-12-27-okc`（篮球）和 `2026-12-28-cuba`；飞镖第二版 `2026-12-28-darts` 是后来照这个标准重做的，写法可以照抄。

- **一条 45–60 秒至少 12 个镜头，画面不许 3.2 秒没变化。** `render.mjs` 会数，不够就拒绝出片；数字只是底线，靠多塞动作凑数不算。`approved` 只写给用户看过成片、明说可以的。
- **一句话切两三个镜头**：幕里写 `"cuts":[{"on":"动作名","shot":"机位"}]`。每个镜头讲一件新的事；同一个布景里换特写、全景、俯拍、跟拍，不靠一个镜头慢慢推。
- **先把资料挖够再写稿**：比分过程、人数、金额、前纪录、下一步，至少十条能画出来的事实。写稿时先列「镜头表」：每个镜头画什么、上面有什么真实信息，列不满 12 行就回去查资料。
- **字做进画面里**：记分牌、名牌、灯牌、招牌、滚轮、门楣，不要一条白字加红底贴到底。画面里已经写了的，不再贴一遍。
- **要有一个只属于这条新闻的高潮镜头**：飞镖那条是穿过三道门、撞碎玻璃，露出「16 强」。
- 每个镜头截图都要逐张放大看，过这几条才算过：主体完整不出框；字不叠字、不压主体、不碰字幕；灯不过曝成白；背景不是一片黑或一片灰；近处的人不糊；道具不像积木。
- 一条没到标准就不发，宁可少一条。不要为了凑够十条降标准。
- **声音**：不用白噪声装人声、欢呼、风雨，用户说「一直嗖嗖嗖好吵」；`voice.py` 会量底噪，超了不出片。片头频道名上不压任何音效，成片用语音识别听一遍，前三秒必须听得出「Globe Out Loud」。

## 每条怎么做

1. `npm run news` 抓近 24 小时各领域头条和 NBA、NFL、NHL、英超赛果。抓不到就用网页搜索。
2. 选题要跨领域，别连着做同一类。挑有冲突、有反转、有数字的：冷门、逆转、第一次、最大一次。
3. 逐句找出处，写进 `src`：核心事实至少两家；只有一方说的，台词里说清是谁说的；原话搜到原文才加引号。`src` 写空数组只限过场句和算出来的距离。出处不上画面，发给用户时附链接。
4. 写稿到 `stories/日期-名字.json`，45–60 秒，每句短。**先想这件事真实发生了什么画面，再写**：球赛就用球场、真实进球。不玩队名谐音（给火箭队放火箭发射，用户说「很奇怪，跟篮球没关系」）。
5. 每条至少新做一幕只属于这件事的三维布景（写在 `stage-daily.js`，一个布景做八到十二个机位，照 `darts` 的写法）；`voice`、`music`（root 主音、bpm、beat 鼓点）、`cut` 转场也换。和最近三条太像，`render.mjs` 会拒绝出片。
   人名、地名会念错的，在那句加 `read` 写按读音拼的版本，字幕仍用 `text`。大响声放在地名、数字念完之后。
6. `node render.mjs stories/稿子.json 0,2,8,15` 先出截图逐张看，第 0 秒就是封面。人物动作要连着看几帧，别只看一张。没问题再去掉秒数出整片，每条约 10–15 分钟，放后台跑。只改了后面几幕，用 `node render.mjs stories/稿子.json 25-` 从 25 秒起重出，前面接用上一版。成片要抽帧连着看：出过镜头钻进观众身体、球没进网就切走。
7. 出片前把会变的新闻（战争、风暴、票房）再搜一遍：古巴那条做好半天后，「不打算再打」就被推翻了。口播写「周一清晨」，不写「昨夜」。
8. 用语音识别把成片听一遍：爆炸声盖住过「Havana」，听成了「Afghanistan」。
9. 成片在 `out/稿子名/video.mp4`，用 SendUserFile 发给用户。**用户看过才发布**，发出后有变化要更正。

## 现成零件

- 布景：地图类 `title` `map` `react`（在 `scene.html`）；三维布景 `port` 军港、`podium` 讲台引语、`gauge` 仪表、`roster` 球衣名单、`launch` 火箭发射（只给真的航天新闻）、`lineup` 首发亮相、`margin` 比分走势、`run` 一波得分潮（只拍篮筐进球）、`shots` 主角亮相接俯视出手图、`buzzer` 终场大屏。
- 三维零件：`stage.js` 有材质 `mat`、灯、烟火粒子 `Puffs`、飘旗 `cloth3d`、倒影 `mirror`；`stage-player.js` 是球员 `player`（`look` 0–9 是十种虚构长相，同场不要重复；`stand` 端正站着、`cheer` 举手庆祝）；`stage-arena.js` 是整座球馆；`stage-world.js` 有天空 `sky`、海面 `sea`、桁架、吊车、军舰、仓库、无人机、火箭。
- 小人只站着亮相或举手庆祝，不做投篮、上篮、跳球、奔跑这类复杂动作：用户看了几版都不满意，明说「少弄」。比赛过程用篮筐、球、记分牌、出手图、走势图来讲。进球声：`run` 照 `plays[].in`；`shots` 第 n 球在亮相后 `HERO + .8 + n * every` 秒落网。
- 频道：GLOBE OUT LOUD，`@globeoutloud`。标志是字母 G：带经线的地球，右上开口冲出声波，不用笑脸（用户否了：报战争不合适）。标志、片头、片尾在 `fx.js` 的 `BRAND`、`logo`、`intro`、`outro`，配音在 `voice.py` 的 `HELLO`、`BYE`，**每条自动加，全频道同一套，不单独改**；头像、横幅在 `brand/`。
- 每日布景 `stage-daily.js`，用 `shot` 切机位：`darts` 飞镖（十二个机位；`label` 画进场景里的字、`gloss` 反光地面、`wash` 虚焦的灯、`rain` 彩带、`crowd` 观众背影都在里面）、`meteors` 流星雨、`finland`（chase、hit 战机追导弹，phone 两国通电话）、`toppled`（fall、above、crew 塌楼）、`storm`（sat 云图、street 淹水街、board 航班翻牌、snow 积雪）、`cinema`（front 门头、popcorn 柱状图、screen 银幕）、`chips`（chip、hall 机房、belt 传送带、court 法槌）、`serbia`（lab 量筒得票柱、square 广场人海、seats 议席、ballot 投票箱）。可复用小件：`loft` 放样外壳、`car`、`fighter`、`pines`、`road`、`blocks`、`Rain`、`gloss` 反光地面。
- 卡片：`"cards":[{ "on":"动作名", "off":"动作名", "big"|"strip"|"quote":"字", "count":[从,到,秒], "y":380, "size":180 }]`；`titleOff` 收标题，`dim` 压暗顶部。
- 二维零件（`fx.js`）：地图上的战机、炸弹、飘旗、篮球。
- 动作 `fx`：`do` 名字，`on` 念到哪个词触发，`plus` 加减秒，`sound` 音效（boom jet rumble thunder stamp swish win pop horn tick），`times`＋`every` 连响，`shake` 震屏。画面里用 `since('名字', i)` 取已过几秒。
- 比赛数据：`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=编号`，有名单、伤停、每次出手坐标（篮筐在 25,0，单位英尺）和逐分走势。

## 画面标准（用户定的）

- 要真实、好看、细节多，但别做过头：干净的动画质感，不堆毛孔、胡茬、夸张肌肉。
- 人物用 `stage-player.js` 里干净圆润的动画小人，用户看过说「这样的小人就够了，物极必反」：别再往写实改，也别再加细节。
- 同场的人长相、发型、体格要不同；站姿要直、头要正、胳膊不能拧。
- 标题和字幕不挡主体；画面上不放日期、来源、「AI」字样。

## 不做

- 不用真人照片、抠图、合成画面或仿声；用国旗、球衣号码、虚构长相的通用人物和地图，不照着真人捏脸。
- 不用媒体台标、球队队徽、新闻画面、比赛录像。
- 图表只画有出处的数，不为好看编中间点。
- 动画要和事实相符：投的是炸弹就不画导弹；伤亡事件不拿来搞笑，不画受害者。
- 用户不要画面上的来源页和「AI」字样。平台上传页若问是否含 AI 内容，提醒用户如实勾选。
