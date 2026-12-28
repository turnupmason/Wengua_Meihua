// 抓各家最新头条，把几家都在报的同一件事排到前面。用法：node fetch.mjs [小时数]
import { pathToFileURL } from 'node:url'

const FEEDS = {
  BBC: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  'France 24': 'https://www.france24.com/en/rss',
  'Al Jazeera': 'https://www.aljazeera.com/xml/rss/all.xml',
  DW: 'https://rss.dw.com/rdf/rss-en-world',
}
const COMMON = new Set('about after again against amid been before being could does first from have here into just know live more most news over says said some than that their them they this told under update updates video want were what when where which while will with would year years'.split(' '))

const clean = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()
const tag = (xml, name) => clean(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '')

export function parseFeed(xml, outlet) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([item]) => ({
    outlet, title: tag(item, 'title'), link: tag(item, 'link'),
    time: Date.parse(tag(item, 'pubDate') || tag(item, 'dc:date')),
  })).filter(x => x.title && /^https?:/.test(x.link))
}

const keys = title => new Set(title.toLowerCase().match(/[a-z]{4,}/g)?.filter(w => !COMMON.has(w)).map(w => w.replace(/s$/, '')) ?? [])

export function group(items) {
  const groups = []
  for (const item of items) {
    const k = keys(item.title)
    // shortcut: 标题共用两个词就算同一件事，偶尔会并错；写稿前要人看链接
    const hit = groups.find(g => g.some(x => [...keys(x.title)].filter(w => k.has(w)).length >= 2))
    hit ? hit.push(item) : groups.push([item])
  }
  const outlets = g => new Set(g.map(x => x.outlet)).size
  return groups.sort((a, b) => outlets(b) - outlets(a) || b.length - a.length)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const since = Date.now() - (Number(process.argv[2]) || 24) * 3600e3
  const all = []
  for (const [outlet, url] of Object.entries(FEEDS)) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      all.push(...parseFeed(await res.text(), outlet).filter(x => !(x.time < since)))
    } catch (e) { console.error(`${outlet} 没抓到：${e.cause?.code ?? e.message}`) }
  }
  if (!all.length) { console.error('一条都没抓到'); process.exit(1) }
  for (const g of group(all).slice(0, 12)) {
    console.log(`\n${new Set(g.map(x => x.outlet)).size} 家｜${g[0].title}`)
    for (const x of g.slice(0, 6)) console.log(`  ${x.outlet}: ${x.title}\n    ${x.link}`)
  }
}
