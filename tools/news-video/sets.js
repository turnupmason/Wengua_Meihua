// 整幕布景。每个都是 (幕, 本幕已过秒数, 全片秒数, 第几幕)；since('名字') 给出某个动作发生了几秒。
const sky = (...c) => { const q = g.createLinearGradient(0, 0, 0, H); c.forEach((x, n) => q.addColorStop(n / (c.length - 1), x)); g.fillStyle = q; g.fillRect(0, 0, W, H) }
const stars = (dy = 0, n = 120) => { for (let k = 0; k < n; k++) { g.fillStyle = `rgba(255,255,255,${.25 + rnd(k) * .6})`; const s = 1.5 + rnd(k + 5) * 3; g.fillRect(rnd(k + 9) * W, (rnd(k + 20) * H + dy) % H, s, s) } }
// 三维球场：单位英尺，篮筐在 (25, 0, 10)
const view = t => {
  const C = [25 + 13 * Math.sin(t * .35), 50, 25], d = [25 - C[0], 5 - C[1], 7 - C[2]], L = Math.hypot(...d), F = d.map(v => v / L), r = Math.hypot(F[0], F[1])
  const R = [F[1] / r, -F[0] / r, 0], U = [R[1] * F[2], -R[0] * F[2], R[0] * F[1] - R[1] * F[0]], dot = (v, p) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]
  return (x, y, z = 0) => { const p = [x - C[0], y - C[1], z - C[2]], f = 1110 / Math.max(2, dot(F, p)); return [W / 2 + dot(R, p) * f, 880 - dot(U, p) * f, f] }
}
function court(P, t, main) {
  const floor = pts => pts.map(([x, y]) => P(x, y).slice(0, 2)), line = pts => { g.beginPath(); floor(pts).forEach(p => g.lineTo(...p)); g.stroke() }
  poly(floor([[-7, -9], [57, -9], [57, 41], [-7, 41]]), '#5c2f12')
  for (let x = 0; x < 50; x += 2.5) poly(floor([[x, -5], [x + 2.5, -5], [x + 2.5, 41], [x, 41]]), (x / 2.5) % 2 ? '#d99a55' : '#d0904b')
  const arc = (cx, cy, r, a, b) => Array.from({ length: 41 }, (_, n) => { const q = lerp(a, b, n / 40); return [cx + r * Math.cos(q), cy + r * Math.sin(q)] })
  poly(floor([[17, -5], [33, -5], [33, 14], [17, 14]]), main); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round'
  line([[0, 41], [0, -5], [50, -5], [50, 41]]); line([[17, -5], [17, 14], [33, 14], [33, -5]]); line(arc(25, 14, 6, 0, 3.1416)); line([[3, -5], [3, 9], ...arc(25, 0, 23.75, Math.PI - .388, .388), [47, 9], [47, -5]])
  // 篮架
  const b = [[22, -1.3, 9.2], [28, -1.3, 9.2], [28, -1.3, 13], [22, -1.3, 13]].map(p => P(...p).slice(0, 2)), pole = [P(25, -7, 0), P(25, -7, 11), P(25, -1.3, 11)]
  g.strokeStyle = '#1c2530'; g.lineWidth = 22; g.beginPath(); pole.forEach(p => g.lineTo(p[0], p[1])); g.stroke()
  poly(b, 'rgba(225,240,255,.42)', '#fff', 7); poly([[24, -1.3, 10.1], [26, -1.3, 10.1], [26, -1.3, 11.6], [24, -1.3, 11.6]].map(p => P(...p).slice(0, 2)), null, '#ff5a36', 5)
}
function hoop(P, sw) { // sw：刚进球的晃动 0–1
  const ring = Array.from({ length: 25 }, (_, n) => P(25 + .85 * Math.cos(n / 4), .85 * Math.sin(n / 4), 10)), low = ring.map((_, n) => P(25 + (.45 + sw * .3) * Math.cos(n / 4 + sw), .45 * Math.sin(n / 4 + sw), 8.3 - sw * .6))
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; for (let n = 0; n < 24; n += 2) { g.beginPath(); g.moveTo(ring[n][0], ring[n][1]); g.lineTo(low[(n + 3) % 25][0], low[(n + 3) % 25][1]); g.moveTo(ring[n][0], ring[n][1]); g.lineTo(low[(n + 22) % 25][0], low[(n + 22) % 25][1]); g.stroke() }
  g.strokeStyle = '#ff5a2a'; g.lineWidth = 9; g.beginPath(); ring.forEach(p => g.lineTo(p[0], p[1])); g.stroke()
}
function shooter(x, y, u, k, main, num) { // u：每英尺多少像素；k：0 蹲下 → 1 出手
  const jump = Math.sin(clamp((k - .35) / .65) * Math.PI * .62) * 2, bend = k < .35 ? Math.sin(k / .35 * Math.PI) * .9 : 0
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y, u * (1.5 - jump * .3), u * .45, 0, 0, 7); g.fill()
  at(x, y - jump * u, 0, u, () => {
    const hip = 3 - bend, sh = 5.1 - bend, up = clamp((k - .2) / .45); g.lineCap = g.lineJoin = 'round'
    const limb = (pts, w) => { for (const [ww, col] of [[w + .14, 'rgba(255,255,255,.85)'], [w, '#151b26']]) { g.strokeStyle = col; g.lineWidth = ww; g.beginPath(); pts.forEach(p => g.lineTo(p[0], -p[1])); g.stroke() } }
    limb([[-.4, hip], [-.75 - bend * .5, hip / 2], [-.55, .1]], .5); limb([[.4, hip], [.75 + bend * .5, hip / 2], [.55, .1]], .5)
    limb([[-.75, sh], [lerp(-1.25, -.95, up), lerp(3.9, 6, up) - bend], [lerp(-.3, -.3, up), lerp(3.8, 7.3, up) - bend]], .36); limb([[.75, sh], [lerp(1.25, .95, up), lerp(3.9, 6.1, up) - bend], [lerp(.3, .25, up), lerp(3.8, 7.6, up) - bend]], .36)
    g.fillStyle = '#151b26'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = .1; g.beginPath(); g.arc(0, -(sh + .95), .52, 0, 7); g.fill(); g.stroke()
    poly([[-.85, -(sh + .1)], [.85, -(sh + .1)], [.72, -hip + .5], [-.72, -hip + .5]], main, '#fff', .1)
    text(num, 0, -hip - .55, 1.25, { shadow: false, max: 1.5 })
  })
}
const big = (str, y, size, k, opt) => scaled(W / 2, y - size * .4, pop(k), () => text(str, W / 2, y, size, opt))

// 玻璃面板与人名条
const panel = (x, y, w, h, r = 18) => { g.beginPath(); g.roundRect(x, y, w, h, r); const q = g.createLinearGradient(x, y, x, y + h); q.addColorStop(0, 'rgba(22,34,54,.82)'); q.addColorStop(1, 'rgba(6,11,20,.86)'); g.fillStyle = q; g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.stroke() }
function plate(num, name, line, k) {
  at((1 - k) * -W, 0, 0, 1, () => { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(4,14,30,.94)'); q.addColorStop(1, 'rgba(4,14,30,.8)'); poly([[0, 190], [W, 190], [W, 400], [0, 400]], q); poly([[0, 190], [238, 190], [190, 400], [0, 400]], '#006fc4'); poly([[238, 190], [256, 190], [208, 400], [190, 400]], '#ef3b24')
    text(num, 104, 354, 150, { max: 150 }); text(name, 290, 300, 92, { align: 'left', max: 500 }); text(line, 276, 376, 56, { align: 'left', color: AMBER, max: 500 }) })
}
// 通用叠字：标题加卡片。cuts [{ on 动作名, shot 机位 }] 让一句话切几个镜头。卡片 { on 动作名, off 收走它的动作名, big 大字 | strip 色条 | quote 引语, count:[从,到,几秒], y, size, bg, fg }
const money = n => n.toLocaleString('en-US')
function hud(s, local, t, i) {
  const c0 = (s.cuts ?? []).findLast(c => since(c.on, i) >= 0); stage(s, { local: c0 ? since(c0.on, i) : local, since: n => since(n, i), shot: c0?.shot ?? s.shot, view: c0 ?? s }, t); if (window.covering) return; const seen = n => n ? since(n, i) : -1
  const q = g.createLinearGradient(0, 0, 0, 760); q.addColorStop(0, `rgba(3,6,14,${s.dim ?? .78})`); q.addColorStop(1, 'rgba(3,6,14,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 760)
  if (s.title && seen(s.titleOff) < 0) title(s.title, local)
  for (const c of s.cards ?? []) {
    const d = seen(c.on), e = seen(c.off); if (d <= 0 || e > .16) continue; const k = pop(d / .28) * (e > 0 ? 1 - e / .16 : 1), x = c.x ?? W / 2, y = c.y ?? 430
    const str = c.tally ? `${c.pre ?? ''}${Math.min(c.tally[0], Math.floor(d / c.tally[1]) + 1)}${c.post ?? ''}` : c.count ? (c.pre ?? '') + money(c.count[2] ? Math.round(lerp(c.count[0], c.count[1], out3(d / c.count[2])) / (c.step ?? 1)) * (c.step ?? 1) : c.count[1]) + (c.post ?? '') : c.big ?? c.strip ?? c.quote
    if (c.quote) { const size = c.size ?? 92, n = Math.floor(clamp(d / (c.secs ?? 2)) * c.quote.split(' ').length + .001); let used = 0; g.globalAlpha = clamp(d / .3) * (e > 0 ? 1 - e / .16 : 1); const ls = wrap(`“${c.quote}”`, size, 880, 'Anton'); panel(60, y - size * 1.35, 960, ls.length * size * 1.2 + size * .75, 26); ls.forEach((l, r) => { const ws = l.split(' '), show = ws.slice(0, Math.max(0, n - used)).join(' '); used += ws.length; g.font = `${size}px Anton`; const w = g.measureText(l).width; if (show) text(show, (W - w) / 2, y + r * size * 1.2, size, { align: 'left', shadow: false }) }); g.globalAlpha = 1 }
    else if (c.strip) scaled(x, y - 30, k, () => strip(str, x, y, c.size ?? 76, c.bg ?? RED, c.fg ?? '#fff'))
    else scaled(x, y - (c.size ?? 260) * .35, k, () => text(str, x, y, c.size ?? 260, { color: c.fg ?? '#fff', max: c.max ?? 960 }))
  }
}
const SETS = {
  // 夜里的军港：先看厂房前一排无人机，再切全景，一颗颗落弹，数字跟着涨
  port(s, local, t, i) {
    const boom = since('bombs', i); stage(s, { local, boom }, t)
    if (boom <= 0) { title(s.title, local); const d = since('drones', i); if (d > 0 && boom < -.4) scaled(W / 2, 1270, pop(d / .3), () => strip(s.claim, W / 2, 1300, 72, AMBER, INK)); return }
    const total = s.number, done = Math.min(total, Math.max(0, Math.floor((boom - .15) / .105) + 1)), q = g.createLinearGradient(0, 0, 0, 640); q.addColorStop(0, 'rgba(3,6,14,.75)'); q.addColorStop(1, 'rgba(3,6,14,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 640)
    scaled(W / 2, 330, 1 + .1 * Math.exp(-((boom - .15) % .105) * 20) * (done < total ? 1 : 0), () => text(String(done), W / 2, 430, 360, { color: '#fff' })); if (boom > .3) scaled(W / 2, 530, pop((boom - .3) / .3), () => strip(s.label, W / 2, 555, 76, RED, '#fff'))
  },
  // 讲台、话筒、飘扬的国旗，引语逐词打出来
  podium(s, local, t, i) {
    const st = since('stat', i); stage(s, { local, shot: st > 0 ? 'flag' : since('quote', i) > -.05 ? 'mics' : '' }, t); if (st > 0) { scaled(W / 2, 1200, pop(st / .3), () => strip(s.stat, W / 2, 1230, 130, RED, '#fff')); return } { const q = g.createLinearGradient(0, 560, 0, 1400); q.addColorStop(0, 'rgba(4,10,24,0)'); q.addColorStop(.3, 'rgba(4,10,24,.62)'); q.addColorStop(.75, 'rgba(4,10,24,.62)'); q.addColorStop(1, 'rgba(4,10,24,0)'); if (since('quote', i) > 0) { g.globalAlpha = ease(since('quote', i) / .5); g.fillStyle = q; g.fillRect(0, 560, W, 840); g.globalAlpha = 1 } }
    const words = `“${s.quote}”`.split(' '), n = Math.floor(clamp((since('quote', i) + .1) / 2.4) * words.length + .001)
    const all = wrap(words.join(' '), 124, 930, 'Anton'); let used = 0
    all.forEach((l, r) => { const ws = l.split(' '), show = ws.slice(0, Math.max(0, n - used)).join(' '); used += ws.length; g.font = '124px Anton'; const w = g.measureText(l).width; if (show) text(show, (W - w) / 2, 520 + r * 150, 124, { align: 'left', max: 960 }) })
  },
  // 紧张程度仪表：指针随台词摆动
  gauge(s, local, t, i) {
    const up = since('up', i), down = since('down', i)
    let v = .3 * ease(local / .8); if (up > 0) v = lerp(v, .83, pop(up / .7)); if (down > 0) v = lerp(v, .55, ease(down / 1)); v += Math.sin(t * 21) * .006 + (up > 0 && down < 0 ? Math.sin(t * 43) * .014 : 0)
    const other = since('other', i), tight = since('tight', i) > 0 && other < 0, side = other > 0 ? 1 : up > 0 ? 0 : -1; stage(s, { v, side, tight: tight ? since('tight', i) : 0 }, t)
    if (tight) { s.alarm.forEach((l, n) => scaled(W / 2, 330 + n * 150, pop((since('tight', i) - n * .15) / .3), () => text(l, W / 2, 380 + n * 170, 160))); return } title(s.title, local, 325)
    text(s.low, 172, 1186, 46, { color: INK, shadow: false }); text(s.high, 908, 1186, 50)
    if (side >= 0) { const f = s.sides[side], a = side ? other : up; at(0, (1 - pop(a / .3)) * 60, 0, 1, () => { wrap(f.text, 62, 610, 'Anton').forEach((l, n) => text(l, 400, 650 + n * 74, 62, { align: 'left', max: 640 })) }) }
  },
  // 更衣室：三维木格里的一排排球衣，伤的盖章后掉下去
  roster(s, local, t, i) {
    const all = since('out', i), rest = s.players.filter(p => p.out && !p.star), gone = s.players.map(p => !p.out ? null : p.star ? since(`out${p.num}`, i) : all - rest.indexOf(p) * .11), left = gone.filter(a => a === null || a < .1).length
    stage(s, { local, gone }, t); const kick = Math.exp(-Math.min(9, ...gone.filter(a => a !== null && a > .1).map(a => a - .1)) * 9)
    const q = g.createLinearGradient(0, 0, 0, 560); q.addColorStop(0, 'rgba(3,8,18,.92)'); q.addColorStop(1, 'rgba(3,8,18,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 560)
    text('PLAYERS LEFT', W / 2, 200, 74, { color: '#a9d6fa' }); scaled(W / 2, 330, 1 + .22 * kick, () => text(String(left), W / 2, 440, 260, { color: left > s.players.length / 2 ? '#fff' : '#ff6a3d' }))
  },
  // 火箭发射台：倒数、点火、镜头跟着上天
  launch(s, local, t, i) {
    const go = since('liftoff', i); stage(s, { go }, t)
    const cd = go + 2.1; if (go < 0 && cd > 0) { const n = Math.min(3, Math.ceil(-go / .7)); scaled(215, 960, .8 + .5 * ((-go / .7) % 1), () => text(String(n), 215, 1080, 330, { color: '#fff' })) }
    if (go < .5) { g.globalAlpha = clamp(1 - go / .4); title(s.title, local); g.globalAlpha = 1 } if (since('odds', i) > 0 && go < 0) scaled(W / 2, 650, pop(since('odds', i) / .3), () => strip(s.odds, W / 2, 680, 92, '#ce0e2d', '#fff'))
  },
  // 首发亮相、让分
  lineup(s, local, t, i) {
    const odds = since('odds', i); const close = since('close', i); stage(s, { local, back: odds + .5, close }, t)
    const q = g.createLinearGradient(0, 0, 0, 640); q.addColorStop(0, 'rgba(3,8,18,.8)'); q.addColorStop(1, 'rgba(3,8,18,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 760)
    if (close > 0) { scaled(W / 2, 400, pop(close / .3), () => strip(s.odds, W / 2, 440, 130, '#ce0e2d', '#fff')); return } title(s.title, local); if (odds > 0) scaled(W / 2, 650, pop(odds / .3), () => strip(s.odds, W / 2, 680, 92, '#ce0e2d', '#fff'))
  },
  // 比分走势：球拖着线跑，零线以上归客队，以下归主队
  margin(s, local, t, i) {
    g.filter = 'blur(9px) brightness(.5)'; stage(s, { local }, t); g.filter = 'none'; panel(50, 540, 980, 700, 30); title(s.title, local, 325)
    const mid = 900, sx = 80, w = 920, k = ease((local - .3) / (local - since('peak', i) - .3)), [t0, t1] = s.window, now = lerp(t0, t1, k), Y = d => mid - d * 27
    g.fillStyle = 'rgba(0,122,193,.13)'; g.fillRect(sx, Y(12), w, mid - Y(12)); g.fillStyle = 'rgba(206,14,45,.15)'; g.fillRect(sx, mid, w, Y(-12) - mid)
    text(s.teams[0], sx + 20, Y(12) + 70, 60, { align: 'left', color: '#4fb4f2' }); text(s.teams[1], sx + 20, Y(-12) - 24, 60, { align: 'left', color: '#ff5a6e' }); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(sx, mid); g.lineTo(sx + w, mid); g.stroke(); g.setLineDash([])
    let last = [0, 0, 0]; const pts = [[sx, mid]]; for (const p of s.flow) { if (p[0] > now) break; const x = sx + (p[0] - t0) / (t1 - t0) * w * .93; pts.push([x, Y(last[1] - last[2])], [x, Y(p[1] - p[2])]); last = p } const tip = [sx + (now - t0) / (t1 - t0) * w * .93, Y(last[1] - last[2])]; pts.push(tip)
    for (const [ww, col] of [[26, 'rgba(255,197,61,.2)'], [10, AMBER]]) { g.lineWidth = ww; g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke() }
    ball(tip[0], tip[1] - 6, 44, now / 40); text(`${last[1]} – ${last[2]}`, 990, 640, 84, { align: 'right' })
    const pk = since('peak', i); if (pk > 0) { for (const o of [0, .4]) { const r = (pk + o) % .8 / .8; g.beginPath(); g.arc(...tip, 50 + r * 120, 0, 7); g.strokeStyle = `rgba(255,90,110,${1 - r})`; g.lineWidth = 8; g.stroke() } scaled(tip[0] - 230, tip[1] - 90, pop(pk / .3), () => strip(s.callout, tip[0] - 230, tip[1] - 80, 70, '#ce0e2d', '#fff')) }
  },
  // 得分潮：上方记分牌一球一跳
  run(s, local, t, i) {
    stage(s, { local }, t); const n = s.plays.findLastIndex(p => local >= p.in), hit = n < 0 ? 0 : local - s.plays[n].in
    const [x, y] = n < 0 ? s.from : s.plays[n].score, kick = Math.exp(-Math.max(0, hit) * 7) * (n < 0 ? 0 : 1); const q = g.createLinearGradient(0, 0, 0, 620); q.addColorStop(0, 'rgba(3,8,18,.9)'); q.addColorStop(1, 'rgba(3,8,18,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 620)
    panel(120, 170, 840, 250, 26); text(s.teams[0], 290, 245, 56, { color: '#4fb4f2' }); text(s.teams[1], 790, 245, 56, { color: '#ff5a6e' }); scaled(290, 330, 1 + .28 * kick, () => text(String(x), 290, 395, 150, { color: kick > .3 ? AMBER : '#fff' })); text(String(y), 790, 395, 150, { color: '#c3cbd6' }); text('–', W / 2, 375, 110)
    if (n < 0) return; const p = s.plays[n]; scaled(W / 2, 500, pop(hit / .25), () => strip(`${p.name}  ${p.call}`, W / 2, 520, 66, '#0a6fc4', '#fff'))
  },
  // 主角：人名条、累计得分，画面是亮相接出手图
  shots(s, local, t, i) {
    let who = 0; s.players.forEach((p, n) => { if (since(p.cue, i) > -.3) who = n }); const p = s.players[who], age = Math.max(0, who ? since(p.cue, i) + .3 : local); stage(s, { who, age }, t)
    const seen = Math.max(0, Math.min(p.shots.length, Math.floor((age - Stage.HERO - .8) / p.every) + 1)), pts = seen === p.shots.length ? p.points : p.shots.slice(0, seen).reduce((a, x) => a + x[2], 0) // 最后补上罚球得分
    plate(p.num, p.name, p.line, out3(age / .4)); if (age > Stage.HERO) { text(String(pts), 905, 335, 150, { max: 220 }); text('POINTS', 905, 385, 40, { color: AMBER }) }
  },
  // 终场：三维球馆的吊顶大屏，彩带和字
  buzzer(s, local, t, i) {
    const tag = since('tag', i); stage(s, { local, on: since('score', i), team: s.teams, big: since('big', i), tag }, t)
    if (tag > 0) s.tag.forEach((l, n) => { const k = pop((tag - n * .18) / .3); if (k > 0) scaled(W / 2, 330 + n * 150, k, () => n ? strip(l, W / 2, 500, 140, AMBER, INK) : text(l, W / 2, 330, 170)) })
  },
}
