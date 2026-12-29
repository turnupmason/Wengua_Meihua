// 出片前的关口：每句事实都要有出处，且全片至少两家媒体。
const words = scene => (scene.say ?? []).flatMap(l => l.text.toLowerCase().split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')))

// 和最近三条比：一半以上的布景重复，或配乐、配音都一样，就算没新意
export function stale(story, earlier) {
  const look = s => s.shot ? `${s.kind}/${s.shot}` : s.kind, kinds = story.scenes.map(look)
  return [...earlier].filter(o => o !== story).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3).flatMap(old => {
    const seen = new Set(old.scenes.map(look)), same = kinds.filter(k => seen.has(k)).length
    return [...(same * 2 > kinds.length ? [`和 ${old.date} 那条重复了 ${same}/${kinds.length} 个布景`] : []),
      ...(old.voice === story.voice && JSON.stringify(old.music) === JSON.stringify(story.music) ? [`配音和配乐与 ${old.date} 那条一样`] : [])]
  })
}

// 用户原话：「要保证每个视频具有独特性」。最近十条用过的布景、运镜、配乐都不许再用；地图是新闻必需，除外
const MAPS = ['title', 'map', 'react']
const looks = story => story.scenes.filter(s => !MAPS.includes(s.kind)).flatMap(s => [s.shot, ...(s.cuts ?? []).map(c => c.shot)].filter((x, n) => x || !n).map(x => x ? `${s.kind}/${x}` : s.kind))
const moves = story => story.scenes.flatMap(s => [s, ...(s.cuts ?? [])]).filter(c => c.eye).map(c => JSON.stringify([c.eye, c.aim]))
export function twin(story, earlier) {
  const mine = new Set(looks(story)), path = new Set(moves(story))
  return earlier.filter(o => o !== story).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10).flatMap(old => {
    const same = [...new Set(looks(old))].filter(x => mine.has(x)), name = old.scenes[0].say?.[0]?.text ?? old.date
    return [...(same.length ? [`布景 ${same.join('、')} 在「${name}」里用过，换一个`] : []), ...(moves(old).some(x => path.has(x)) ? [`运镜和「${name}」一样`] : []), ...(JSON.stringify(old.music) === JSON.stringify(story.music) ? [`配乐和「${name}」一样`] : [])]
  })
}

// 用户原话：「就两三个画面然后就是说话了」「一看就是 AI 生成的垃圾」。镜头太少、画面停太久都不许出片
export const SHOTS = 14, HOLD = 3.2
export function thin(story, timing) {
  const shots = story.scenes.reduce((n, s) => n + 1 + (s.cuts?.length ?? 0) + (s.beats?.length ?? 0) + (s.plays?.length ?? 0), 0), out = shots < SHOTS ? [`只有 ${shots} 个镜头，至少 ${SHOTS} 个`] : []
  const marks = [...timing.scenes.flatMap(s => [s.start, ...s.fx.flatMap(f => Array.from({ length: f.times ?? 1 }, (_, n) => f.t + n * (f.every ?? 0)))]), timing.outro].filter(t => t >= 0).sort((a, b) => a - b)
  marks.slice(1).forEach((t, n) => { if (t - marks[n] > HOLD) out.push(`${marks[n].toFixed(1)} 秒起画面 ${(t - marks[n]).toFixed(1)} 秒没有变化`) })
  return out
}

export function problems(story) {
  const out = []
  const used = new Set()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(story.date ?? '')) out.push('缺日期')
  if (!(story.cover?.at > 0 && story.cover.title?.length === 2)) out.push('缺封面：cover { at: 第几秒的画面, title: [上行, 下行] }')
  if (!(story.post?.title && story.post.title.length <= 100 && story.post.text)) out.push('缺发布文案：post { title: 题目（100 字符内）, text: 简介和标签 }')
  for (const [key, s] of Object.entries(story.sources ?? {})) {
    if (!s.name || !/^https:\/\//.test(s.url ?? '')) out.push(`来源 ${key} 缺名称或链接`)
  }
  for (const [i, scene] of (story.scenes ?? []).entries()) {
    if (!scene.say?.length) out.push(`第 ${i + 1} 幕没有配音稿`)
    for (const line of scene.say ?? []) {
      // src 写成空数组＝作者确认这句不是新闻事实（过场、常识、算出来的距离）
      if (!Array.isArray(line.src)) out.push(`没标出处：${line.text}`)
      for (const key of line.src ?? []) {
        if (story.sources?.[key]) used.add(story.sources[key].name)
        else out.push(`出处 ${key} 不在来源表：${line.text}`)
      }
    }
    for (const fx of scene.fx ?? []) {
      const want = fx.on?.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
      if (want && !words(scene).some(w => w.startsWith(want))) out.push(`动作 ${fx.do} 等的词没念到：${fx.on}`)
    }
    for (const beat of scene.beats ?? []) {
      if (!scene.say.some(l => l.text.split(/\W+/).includes(beat.word))) out.push(`配音里没念到 ${beat.word}`)
    }
  }
  if (!story.scenes?.length) out.push('没有内容')
  if (used.size < 2) out.push('少于两家媒体，先不发')
  return out
}
