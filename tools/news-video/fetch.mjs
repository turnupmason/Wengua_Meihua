// 抓各家最新头条，把几家都在报的同一件事排到前面。用法：node fetch.mjs [小时数]
import { pathToFileURL } from 'node:url'

const bbc = path => `https://feeds.bbci.co.uk/${path}/rss.xml`
const FEEDS = {
  国际: { BBC: bbc('news/world'), 'France 24': 'https://www.france24.com/en/rss', 'Al Jazeera': 'https://www.aljazeera.com/xml/rss/all.xml', DW: 'https://rss.dw.com/rdf/rss-en-world' },
  体育: { BBC: bbc('sport'), 'France 24': 'https://www.france24.com/en/sport/rss', DW: 'https://rss.dw.com/rdf/rss-en-sports' },
  财经: { BBC: bbc('news/business'), 'France 24': 'https://www.france24.com/en/business-tech/rss', DW: 'https://rss.dw.com/rdf/rss-en-bus' },
  科技: { BBC: bbc('news/technology') },
  科学: { BBC: bbc('news/science_and_environment'), DW: 'https://rss.dw.com/rdf/rss-en-science' },
  娱乐: { BBC: bbc('news/entertainment_and_arts'), DW: 'https://rss.dw.com/rdf/rss-en-cul' },
}
const ESPN = { NBA: 'basketball/nba', NFL: 'football/nfl', NHL: 'hockey/nhl', 英超: 'soccer/eng.1' }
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
  const get = async url => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res
  }
  const quiet = (name, e) => console.error(`${name} 没抓到：${e.cause?.code ?? e.message}`)
  let total = 0
  for (const [topic, feeds] of Object.entries(FEEDS)) {
    const all = (await Promise.all(Object.entries(feeds).map(async ([outlet, url]) => {
      try { return parseFeed(await (await get(url)).text(), outlet).filter(x => !(x.time < since)) } catch (e) { quiet(`${topic} ${outlet}`, e); return [] }
    }))).flat()
    total += all.length
    if (all.length) console.log(`\n【${topic}】`)
    for (const g of group(all).slice(0, topic === '国际' ? 8 : 5)) {
      console.log(`${new Set(g.map(x => x.outlet)).size} 家｜${g[0].title}`)
      for (const x of g.slice(0, 4)) console.log(`    ${x.outlet} ${x.link}`)
    }
  }
  // 比赛：冷门和大比分最有得讲，summary 接口里有每次出手、名单和走势
  const day = new Date(since).toISOString().slice(0, 10).replaceAll('-', '')
  for (const [name, path] of Object.entries(ESPN)) {
    try {
      const { events } = await (await get(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${day}`)).json()
      if (events.length) console.log(`\n【${name} ${day}】`)
      for (const e of events) { const c = e.competitions[0]; console.log(`${e.id} ${c.competitors.map(t => `${t.team.abbreviation} ${t.score}`).join(' : ')}｜${c.headlines?.[0]?.shortLinkText ?? e.status.type.description}`) }
    } catch (e) { quiet(name, e) }
  }
  if (!total) { console.error('一条都没抓到'); process.exit(1) }
}
