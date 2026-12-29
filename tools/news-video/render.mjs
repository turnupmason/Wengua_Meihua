// 新闻稿 → 竖屏视频。用法：node render.mjs stories/某天.json [只截图的秒数,逗号分隔 | 25- 只重出 25 秒以后，25-30 只重出这几秒，其余接用上一版]
import { createServer } from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, readdirSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { problems, stale, thin, twin } from './story.mjs'

const root = dirname(fileURLToPath(import.meta.url)), FPS = 30
const file = resolve(process.argv[2] ?? ''), part = /^(\d+)-(\d*)$/.exec(process.argv[3]), [, redo, until] = (part ?? [0, 0, 0]).map(Number), all = process.argv[3] === 'all'
const read = f => JSON.parse(readFileSync(f)), story = read(file)
const others = readdirSync(join(root, 'stories')).map(f => join(root, 'stories', f)).filter(f => f !== file).map(read).filter(s => s.date <= story.date)
const bad = [...problems(story), ...stale(story, others), ...twin(story, others)]
if (bad.length) { console.error('稿子没过关：\n' + bad.join('\n')); process.exit(1) }

const out = join(root, 'out', basename(file, '.json')); mkdirSync(out, { recursive: true })
if (spawnSync(join(root, '.venv/bin/python'), [join(root, 'voice.py'), file, out], { stdio: 'inherit' }).status) process.exit(1)

const timing = read(join(out, 'timing.json')), flat = thin(story, timing); if (timing.total < 62) flat.push(`只有 ${timing.total.toFixed(1)} 秒：TikTok 奖励要求超过 1 分钟，至少 62 秒`); if (flat.length) { console.error('画面太单薄：\n' + flat.join('\n')); if (part || !process.argv[3]) process.exit(1) }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const server = createServer(async (req, res) => {
  const path = resolve(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  try {
    if (!path.startsWith(root + '/')) throw 0
    const body = await readFile(path); res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end() }
}).listen(0, '127.0.0.1')
await once(server, 'listening')

const BLANK = 35000 // 一帧小于这么多字节就是黑屏；正常最暗的画面也有它两倍以上
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const open = async () => {
  const page = await browser.newPage()
  page.on('pageerror', e => { console.error('画面脚本出错：', e.message); process.exitCode = 1 })
  await page.goto(`http://127.0.0.1:${server.address().port}/scene.html`)
  const total = await page.evaluate(a => load(...a), [file, join(out, 'timing.json')].map(p => '/' + relative(root, p)))
  return { page, total }
}
const first = await open(), stills = all ? Array.from({ length: Math.floor(timing.outro / 1.4) }, (_, n) => +(n * 1.4 + .7).toFixed(1)) : part ? null : process.argv[3]?.split(',').map(Number)
if (story.cover) writeFileSync(join(out, 'cover.jpg'), Buffer.from(await first.page.evaluate(() => cover()), 'base64'))
if (stills) {
  for (const t of stills) { const a = Date.now(); writeFileSync(join(out, `still-${t}.jpg`), Buffer.from(await first.page.evaluate(t => shot(t), t), 'base64')); console.log(t, '秒：', Date.now() - a, '毫秒') }
  if (all) { // 整条每 1.4 秒一张拼成 sheet.jpg，出整片前看一遍有没有空画面
    const list = join(out, 'sheet.txt'); writeFileSync(list, stills.map(t => `file 'still-${t}.jpg'\nduration 1\n`).join(''))
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', list, '-vf', 'scale=200:-1,tile=12x5', '-frames:v', '1', join(out, 'sheet.jpg')], { stdio: 'inherit' })
  }
} else {
  const pages = [first.page, (await open()).page, (await open()).page], frames = until ? until * FPS : Math.ceil(first.total * FPS)
  const video = join(out, 'video.mp4'), fresh = join(out, 'new.mp4')
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-i', join(out, 'voice.wav'),
    ...(part ? ['-i', video, ...(until ? ['-i', video] : []), '-filter_complex', `${redo ? `[2:v]trim=end=${redo},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[a];` : ''}[0:v]scale=out_range=tv,format=yuv420p,setsar=1[b];${until ? `[3:v]trim=start=${until},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[c];` : ''}${redo ? '[a]' : ''}[b]${until ? '[c]' : ''}concat=n=${1 + !!redo + !!until}:v=1[v]`, '-map', '[v]', '-map', '1:a'] : []), '-c:v', 'libx264', '-preset', 'medium', '-crf', '11', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-af', 'volume=5dB,alimiter=limit=0.84:level=0', '-ar', '48000', '-movflags', '+faststart', '-shortest', fresh], { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = once(ff, 'close')
  for (let f = redo * FPS; f < frames; f += pages.length) {
    const batch = await Promise.all(pages.map((p, k) => f + k < frames ? p.evaluate(t => shot(t), (f + k) / FPS) : null))
    for (const b of batch) {
      if (!b) continue
      const jpg = Buffer.from(b, 'base64')
      if (jpg.length < BLANK) { ff.kill(); throw new Error(`第 ${(f / FPS).toFixed(1)} 秒画面是空的，多半是内存不够、画图进程被杀，别同时跑别的重活，重出`) }
      if (!ff.stdin.write(jpg)) await once(ff.stdin, 'drain')
    }
  }
  ff.stdin.end()
  if ((await done)[0]) process.exitCode = 1; else { renameSync(fresh, video); console.log(`出片：${video}`) }
}
await browser.close(); server.close()
