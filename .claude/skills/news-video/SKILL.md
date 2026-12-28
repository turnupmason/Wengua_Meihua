---
name: news-video
description: 抓当天国际新闻，做成竖屏地图动画加英文配音短视频（YouTube Shorts、TikTok、Instagram）。用户说「做一条新闻视频」「今天的新闻」「出一条短视频」时用。
---

# 新闻短视频

工具在 `tools/news-video`。第一次用先装：

```
cd tools/news-video && npm i && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
mkdir -p voice-model && B=https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main
curl -fL -o voice-model/model.onnx $B/onnx/model.onnx && curl -fL -o voice-model/am_michael.bin $B/voices/am_michael.bin
```

没有 `voice-model` 会用机器腔，只能试排版，不发布。

## 每条怎么做

1. `npm run news` 抓近 24 小时头条，几家同报的排在前面。抓不到就用网页搜索。
2. 选一件地图上讲得清的事。逐句找出处：核心事实至少两家；只有一方说的，画面上写明是谁说的；原话要搜到原文才加引号。
3. 照 `stories/` 里现成的稿子写新稿：约 45 秒，每句短，先说发生了什么，再说在哪、多大、对方怎么说、各国反应、接下来。`src` 写空数组只限过场句和算出来的距离。
4. `node render.mjs stories/稿子.json 2,8,15` 先出截图看，再去掉秒数出整片。
5. 成片在 `out/稿子名/video.mp4`，用 SendUserFile 发给用户，附来源链接。**用户看过才发布**，发出后有变化要更正。

## 不做

- 不用真实政治人物的照片、抠图、合成画面或仿声；用国旗和地图。
- 不用媒体台标、新闻画面、照片。
- 左下角「AI voice and animation」标注不去掉。
- 画面种类：`title`、`map`、`number`、`quote`、`react`、`versus`。同一套连着用会被平台当成模板化内容，每条至少换选题角度和画面顺序。
