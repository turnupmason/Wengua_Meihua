// 出片前的关口：每句事实都要有出处，且全片至少两家媒体。
export function problems(story) {
  const out = []
  const used = new Set()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(story.date ?? '')) out.push('缺日期')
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
    for (const beat of scene.beats ?? []) {
      if (!scene.say.some(l => l.text.split(/\W+/).includes(beat.word))) out.push(`配音里没念到 ${beat.word}`)
    }
  }
  if (!story.scenes?.length) out.push('没有内容')
  if (used.size < 2) out.push('少于两家媒体，先不发')
  return out
}
