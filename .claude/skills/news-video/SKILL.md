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

## 每条怎么做

1. `npm run news` 抓近 24 小时各领域头条和 NBA、NFL、NHL、英超赛果。抓不到就用网页搜索。
2. 选题要跨领域，别连着做同一类。挑有冲突、有反转、有数字的：冷门、逆转、第一次、最大一次。
3. 逐句找出处，写进 `src`：核心事实至少两家；只有一方说的，台词里说清是谁说的；原话搜到原文才加引号。`src` 写空数组只限过场句和算出来的距离。出处不上画面，发给用户时附链接。
4. 写稿到 `stories/日期-名字.json`，45–60 秒，每句短。**先想这件事真实发生了什么画面，再写**：球赛就用球场、真实进球。不玩队名谐音（给火箭队放火箭发射，用户说「很奇怪，跟篮球没关系」）。
5. 每条至少新做一幕只属于这件事的三维布景（写在 `stage-daily.js`，叠字用稿子里的 `cards`，不用另写代码）；`voice`、`music`（root 主音、bpm、beat 鼓点）、`cut` 转场也换。和最近三条太像，`render.mjs` 会拒绝出片。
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
- 每日布景 `stage-daily.js`，用 `shot` 切机位：`darts` 飞镖、`meteors` 流星雨、`finland`（chase、hit 战机追导弹，phone 两国通电话）、`toppled`（fall、above、crew 塌楼）、`storm`（sat 云图、street 淹水街、board 航班翻牌、snow 积雪）、`cinema`（front 门头、popcorn 柱状图、screen 银幕）、`chips`（chip、hall 机房、belt 传送带、court 法槌）、`serbia`（lab 量筒得票柱、square 广场人海、seats 议席、ballot 投票箱）。可复用小件：`loft` 放样外壳、`car`、`fighter`、`pines`、`road`、`blocks`、`Rain`、`gloss` 反光地面。
- 卡片：`"cards":[{ "on":"动作名", "off":"动作名", "big"|"strip"|"quote":"字", "count":[从,到,秒], "y":380, "size":180 }]`；`titleOff` 收标题，`dim` 压暗顶部。
- 二维零件（`fx.js`）：地图上的战机、炸弹、飘旗、篮球。
- 动作 `fx`：`do` 名字，`on` 念到哪个词触发，`plus` 加减秒，`sound` 音效（boom jet rumble thunder stamp swish crowd horn tick），`times`＋`every` 连响，`shake` 震屏。画面里用 `since('名字', i)` 取已过几秒。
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
