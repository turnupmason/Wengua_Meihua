import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { problems, stale, thin, twin } from './story.mjs'
import { parseFeed, group } from './fetch.mjs'

test('现有新闻稿都过关，缺出处或只有一家的过不了', () => {
  for (const f of readdirSync(new URL('./stories/', import.meta.url))) {
    const story = JSON.parse(readFileSync(new URL(`./stories/${f}`, import.meta.url)))
    assert.deepEqual(problems(story), [])
    delete story.scenes[0].say[0].src
    assert.match(problems(story).join(), /没标出处/)
  }
  const one = { date: '2026-01-01', cover: { at: 3, title: ['A', 'B'] }, post: { title: 'A', text: 'B' }, sources: { a: { name: 'A', url: 'https://a.com' } }, scenes: [{ say: [{ text: 'x', src: ['a'] }] }] }
  assert.match(problems(one).join(), /少于两家/)
})

test('布景太像的不让出，动作等的词没念到也不让出', () => {
  const scene = kind => ({ kind, say: [{ text: 'Two big storms', src: [] }] })
  const make = (date, kinds, voice) => ({ date, voice, scenes: kinds.map(scene) })
  const old = make('2026-01-01', ['a', 'b', 'c'], 'x')
  assert.equal(stale(make('2026-01-02', ['a', 'b', 'd'], 'y'), [old]).length, 1)
  assert.deepEqual(stale(make('2026-01-02', ['a', 'd', 'e'], 'y'), [old]), [])
  assert.match(problems({ ...old, scenes: [{ ...scene('a'), fx: [{ do: 'x', on: 'rain' }] }] }).join(), /没念到：rain/)
})

test('镜头太少或画面停太久的不让出，用户通过的除外', () => {
  const scene = { cuts: [{}, {}, {}, {}], say: [] }, story = { scenes: [scene, scene, scene] }, timing = { outro: 9, scenes: [0, 3, 6].map(start => ({ start, fx: [] })) }
  assert.deepEqual(thin(story, timing), [])
  assert.match(thin({ scenes: [scene] }, timing).join(), /只有 5 个镜头/)
  assert.match(thin(story, { ...timing, outro: 12 }).join(), /6.0 秒起画面 6.0 秒没有变化/)
})

test('读得懂两种订阅格式，并把两家同报的排前', () => {
  const rss = parseFeed('<item><title><![CDATA[Floods hit Jakarta &amp; Bogor]]></title><link>https://a.com/1</link><pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate></item><item><title>Chess final</title><link>https://a.com/2</link></item>', 'A')
  const rdf = parseFeed('<item rdf:about="x"><title>Jakarta floods kill two</title><link>https://b.com/1</link><dc:date>2026-12-28T10:00:00Z</dc:date></item>', 'B')
  assert.equal(rss[0].title, 'Floods hit Jakarta & Bogor')
  assert.equal(rdf[0].time, Date.UTC(2026, 11, 28, 10))
  const [top] = group([rss[1], rss[0], ...rdf])
  assert.deepEqual(top.map(x => x.outlet), ['A', 'B'])
})

test('最近十条用过的布景、运镜、配乐不能再用', () => {
  const make = (shot, eye, root) => ({ date: '2026-01-01', music: { root }, scenes: [{ kind: 'storm', shot, cuts: [{ shot, eye }] }, { kind: 'map' }] }), old = make('street', [1, 2, 3], 40)
  assert.deepEqual(twin(make('grid', [4, 5, 6], 41), [old]), [])
  assert.equal(twin(make('street', [4, 5, 6], 41), [old]).length, 1)
  assert.equal(twin(make('street', [1, 2, 3], 40), [old]).length, 3)
})

test('早已发生的动作（负数秒）不算画面没变化', () => {
  const story = { scenes: [{ cuts: Array(14) }] }, fx = Array.from({ length: 11 }, (_, n) => ({ t: n }))
  assert.deepEqual(thin(story, { scenes: [{ start: 0, fx: [{ t: -9 }, ...fx] }], outro: 11 }), [])
})
