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

const SETS = {
  // 夜里的军港：吊车、仓库、无人机；一颗颗落弹，数字跟着涨
  port(s, local, t, i) {
    sky('#050a18', '#0d1c38', '#27365a', '#0a1424'); stars(0, 80)
    const sea = 1210
    at(160, 700, Math.sin(t * .9) * .9 - .2, 1, () => { const q = g.createLinearGradient(0, 0, 1100, 0); q.addColorStop(0, 'rgba(255,240,190,.45)'); q.addColorStop(1, 'rgba(255,240,190,0)'); poly([[0, 0], [1100, -110], [1100, 110]], q) })
    for (let n = 0; n < 26; n++) { const x = n * 44 - 20, h = 90 + rnd(n) * 190; g.fillStyle = '#0b1526'; g.fillRect(x, sea - 90 - h, 46, h + 90); for (let r = 0; r < h / 26; r++) for (let q = 0; q < 2; q++) if (rnd(n * 9 + r * 3 + q) > .55) { g.fillStyle = 'rgba(255,214,130,.65)'; g.fillRect(x + 9 + q * 17, sea - 78 - h + r * 26, 8, 11) } }
    poly([[136, sea], [146, 720], [174, 720], [184, sea]], '#cfd6de'); g.fillStyle = '#c1202f'; g.fillRect(143, 800, 34, 60); g.fillRect(139, 950, 42, 66); glow(160, 702, 60, [[0, 'rgba(255,250,220,1)'], [1, 'rgba(255,240,180,0)']])
    const boom = since('bombs', i), drones = since('drones', i), dead = n => boom > n * .42 + .15
    for (let n = 0; n < 4; n++) { // 四座仓库
      const x = 230 + n * 208, hurt = dead(n)
      g.fillStyle = hurt ? '#1b1d24' : '#33445c'; g.fillRect(x, sea - 170, 186, 170); poly(hurt ? [[x - 8, sea - 170], [x + 40, sea - 205], [x + 72, sea - 160], [x + 110, sea - 190], [x + 194, sea - 170]] : [[x - 8, sea - 170], [x + 93, sea - 236], [x + 194, sea - 170]], hurt ? '#14161c' : '#475c7a')
      g.fillStyle = hurt ? '#e0531c' : '#ffd27a'; g.fillRect(x + 48, sea - 96, 90, 96); g.fillStyle = hurt ? '#1a0d08' : '#1d2a3c'; for (let r = 0; r < 4; r++) g.fillRect(x + 48, sea - 80 + r * 24, 90, 7)
    }
    for (const [x, d] of [[330, 1], [830, -1]]) { g.strokeStyle = '#e8a11f'; g.lineWidth = 13; g.beginPath(); g.moveTo(x, sea); g.lineTo(x, 760); g.lineTo(x + d * 250, 800); g.moveTo(x, 760); g.lineTo(x - d * 90, 800); g.moveTo(x, 690); g.lineTo(x, 760); g.moveTo(x, 690); g.lineTo(x + d * 250, 800); g.stroke(); const hx = x + d * (150 + 60 * Math.sin(t)); g.lineWidth = 4; g.beginPath(); g.moveTo(hx, 790); g.lineTo(hx, 900); g.stroke(); g.fillStyle = '#c4502b'; g.fillRect(hx - 36, 900, 72, 44) }
    const q = g.createLinearGradient(0, sea, 0, H); q.addColorStop(0, '#16325a'); q.addColorStop(1, '#040a14'); g.fillStyle = q; g.fillRect(0, sea, W, H - sea)
    for (let n = 0; n < 70; n++) { const y = sea + 12 + n * 10; g.fillStyle = boom > 0 ? `rgba(255,140,60,${.22 * (1 - n / 70)})` : `rgba(150,195,255,${.16 * (1 - n / 70)})`; g.fillRect(W / 2 + Math.sin(n * 2.3 + t * 2) * 420 - 90, y, 110 + 90 * rnd(n), 4) }
    if (drones > 0 && boom < .5) for (let n = 0; n < 5; n++) { const k = pop((drones - n * .13) / .4); at(170 + n * 185, 610 + (n % 2) * 100 + Math.sin(t * 3 + n) * 16, Math.sin(t * 2 + n) * .12, k * 1.15, () => { g.strokeStyle = '#dfe6ee'; g.lineWidth = 7; g.beginPath(); g.moveTo(-52, -14); g.lineTo(52, -14); g.stroke(); g.fillStyle = '#55657a'; g.beginPath(); g.roundRect(-24, -20, 48, 34, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; const w = 34 * Math.abs(Math.sin(t * 40)) + 5; g.fillRect(-52 - w, -26, w * 2, 5); g.fillRect(52 - w, -26, w * 2, 5); glow(0, 0, 12, [[0, '#ff4a3a'], [1, 'rgba(255,60,40,0)']]) }) }
    if (boom > 0) {
      for (let n = 0; n < 4; n++) if (dead(n)) fire(323 + n * 208, sea - 130, 1.15, t, n * 31)
      const total = s.number
      for (let n = 0; n < total; n++) { const hit = .15 + n * .105, x = 235 + rnd(n * 3 + 1) * 800, y = sea - 60 - rnd(n) * 90, k = (boom - hit + .42) / .42; if (k > 0 && k < 1) bomb(lerp(x + 190, x, k), lerp(420, y, k * k), 3.14 + .3, .85); explosion(x, y, boom - hit, .62 + rnd(n) * .3, n * 17) }
      const done = Math.min(total, Math.max(0, Math.floor((boom - .15) / .105) + 1))
      scaled(W / 2, 400, 1 + .1 * Math.exp(-((boom - .15) % .105) * 20) * (done < total ? 1 : 0), () => text(String(done), W / 2, 470, 380, { color: AMBER }))
      if (boom > .3) strip(s.label, W / 2, 590, 78, RED, '#fff')
    } else title(s.title, local)
  },
  // 讲台、话筒、飘扬的国旗，引语逐词打出来
  podium(s, local, t, i) {
    sky('#071022', '#12305a', '#0a1730'); beams(t, ['90,150,255', '255,255,255', '90,150,255'])
    wavingFlag(s.flag, 330, 250, 460, t)
    const words = `“${s.quote}”`.split(' '), n = Math.floor(clamp((since('quote', i) + .1) / 2.4) * words.length + .001)
    const all = wrap(words.join(' '), 118, 930, 'Anton'); let used = 0
    all.forEach((l, r) => { const ws = l.split(' '), show = ws.slice(0, Math.max(0, n - used)).join(' '); used += ws.length; g.font = '118px Anton'; const w = g.measureText(l).width; if (show) text(show, (W - w) / 2, 770 + r * 142, 118, { align: 'left', max: 960 }) })
    poly([[330, H], [380, 1560], [700, 1560], [750, H]], '#20395f', '#6f93c8', 4); g.fillStyle = '#2c4c7e'; g.fillRect(350, 1530, 380, 40)
    for (const d of [-90, -30, 30, 90]) { g.strokeStyle = '#a9b8cb'; g.lineWidth = 8; g.beginPath(); g.moveTo(W / 2 + d * .5, 1535); g.lineTo(W / 2 + d, 1490); g.stroke(); g.fillStyle = '#0d131c'; g.beginPath(); g.ellipse(W / 2 + d, 1482, 15, 24, d * .004, 0, 7); g.fill() }
    const f = Math.floor(t * 5); if (rnd(f) > .6) glow(rnd(f + 3) > .5 ? 60 : W - 60, 1200 + rnd(f) * 300, 260, [[0, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']])
    if (since('stat', i) > 0) scaled(W / 2, 1290, pop(since('stat', i) / .3), () => strip(s.stat, W / 2, 1310, 80, RED, '#fff'))
  },
  // 紧张程度仪表：指针随台词摆动
  gauge(s, local, t, i) {
    sky('#0a0f1c', '#2a1420', '#0a0f1c'); title(s.title, local, 325)
    const cx = W / 2, cy = 1200, R = 400, up = since('up', i), down = since('down', i)
    let v = .3 * ease(local / .8); if (up > 0) v = lerp(v, .9, pop(up / .7)); if (down > 0) v = lerp(v, .55, ease(down / 1)); v += Math.sin(t * 21) * .008 + (up > 0 && down < 0 ? Math.sin(t * 43) * .02 : 0)
    ;['#2fbf71', '#9ccc3c', AMBER, '#ff8a2a', RED].forEach((col, n) => { g.beginPath(); g.arc(cx, cy, R, Math.PI * (1 + n / 5) + .015, Math.PI * (1 + (n + 1) / 5) - .015); g.strokeStyle = col; g.lineWidth = 96; g.globalAlpha = v * 5 > n - .1 ? 1 : .28; g.stroke(); g.globalAlpha = 1 })
    for (let n = 0; n <= 20; n++) { const a = Math.PI * (1 + n / 20); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = n % 5 ? 3 : 7; g.beginPath(); g.moveTo(cx + Math.cos(a) * 335, cy + Math.sin(a) * 335); g.lineTo(cx + Math.cos(a) * (n % 5 ? 315 : 295), cy + Math.sin(a) * (n % 5 ? 315 : 295)); g.stroke() }
    if (v > .75) glow(cx + 370, cy - 120, 260 + 30 * Math.sin(t * 12), [[0, 'rgba(255,70,40,.5)'], [1, 'rgba(255,70,40,0)']])
    at(cx, cy, Math.PI * (v - .5), 1, () => { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; poly([[-17, 0], [0, -360], [17, 0]], '#fff'); g.shadowColor = 'transparent' }); g.fillStyle = '#e8edf3'; g.beginPath(); g.arc(cx, cy, 46, 0, 7); g.fill(); g.fillStyle = '#1b2433'; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.fill()
    text(s.low, 150, 1290, 52, { color: '#2fbf71' }); text(s.high, 930, 1290, 52, { color: RED })
    if (up > 0 || down > 0) { const f = down > 0 ? s.sides[1] : s.sides[0], a = down > 0 ? down : up; at(0, (1 - pop(a / .3)) * 60, 0, 1, () => { wavingFlag(f.flag, 90, 595, 190, t); wrap(f.text, 62, 640, 'Anton').forEach((l, n) => text(l, 340, 650 + n * 74, 62, { align: 'left', max: 660 })) }) }
  },
  // 更衣室：一排球衣，伤的盖章后掉下去
  roster(s, local, t, i) {
    sky('#04101f', '#0a2c52', '#04101f'); beams(t, ['0,122,193', '255,255,255', '239,59,36'])
    const all = since('out', i), left = s.players.filter(p => !p.out || goneFor(p) < .25).length
    function goneFor(p) { const own = since(`out${p.num}`, i); if (own > -90) return own; const k = s.players.filter(x => x.out && !x.star).indexOf(p); return all - k * .11 }
    text('ACTIVE PLAYERS', W / 2, 270, 70, { color: '#9fd0f5' }); scaled(W / 2, 400, 1 + .25 * Math.exp(-Math.min(...s.players.filter(p => p.out && goneFor(p) > .25).map(p => goneFor(p) - .25), 9) * 9), () => text(String(left), W / 2, 500, 250, { color: left > s.players.length / 2 ? '#fff' : '#ff6a3d' }))
    s.players.forEach((p, n) => {
      const x = 105 + (n % 6) * 174, y = 660 + Math.floor(n / 6) * 236, inn = pop((local + .6 - n * .025) / .35), gone = p.out ? goneFor(p) : -1
      g.strokeStyle = 'rgba(160,205,245,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 30, y - 92); g.lineTo(x, y - 112); g.lineTo(x + 30, y - 92); g.stroke()
      if (gone > .55) { const f = gone - .55; if (f < 1.3) jersey(x + (rnd(n) - .5) * 260 * f, y + 1500 * f * f, 1.12, (rnd(n + 4) - .5) * 7 * f, p.color, p.trim, p.num, p.name, 1); g.setLineDash([10, 10]); g.strokeStyle = 'rgba(255,106,61,.5)'; g.lineWidth = 3; g.strokeRect(x - 60, y - 66, 120, 140); g.setLineDash([]); return }
      jersey(x, y + Math.sin(t * 2 + n) * 3 - (1 - inn) * 900, 1.12 * (p.star && gone > -.4 && gone < .5 ? 1.25 : 1), Math.sin(t * 1.6 + n) * .03, '#007ac1', '#ef3b24', p.num, p.name, gone > 0)
      if (gone > 0) at(x, y, -.28, lerp(2.4, 1, clamp(gone / .12)), () => { g.strokeStyle = g.fillStyle = '#ff3b30'; g.lineWidth = 8; g.strokeRect(-70, -36, 140, 72); text('OUT', 0, 24, 64, { color: '#ff3b30' }) })
    })
  },
  // 火箭发射台：倒数、点火、镜头跟着上天
  launch(s, local, t, i) {
    const go = since('liftoff', i), alt = go > 0 ? 260 * go * go : 0
    sky('#0b1030', '#4a2458', '#d8603a', '#f2a65a'); stars(alt * .5, 70)
    cloud(220, 700 + alt * .7, 1, '255,190,150', 3); cloud(880, 480 + alt * .8, .8, '255,200,170', 8); cloud(560, -500 + alt * .9, 1.4, '255,215,190', 5)
    const base = 1290 + alt
    g.fillStyle = '#1a1424'; g.fillRect(0, base, W, H); for (let n = 0; n < 24; n++) { const h = 40 + rnd(n + 60) * 170; g.fillRect(n * 48, base - h, 44, h) }
    g.strokeStyle = '#2c2236'; g.lineWidth = 14; g.beginPath(); for (const x of [700, 800]) { g.moveTo(x, base); g.lineTo(x, base - 640) } for (let n = 0; n < 8; n++) { g.moveTo(700, base - n * 80); g.lineTo(800, base - n * 80 - 80); g.moveTo(800, base - n * 80); g.lineTo(700, base - n * 80 - 80) } g.stroke(); const arm = ease(go / .5); g.lineWidth = 20; g.beginPath(); g.moveTo(700, base - 420); g.lineTo(lerp(600, 690, arm), base - 420 - arm * 80); g.stroke(); if (Math.sin(t * 8) > 0) glow(750, base - 660, 46, [[0, '#ff3b30'], [1, 'rgba(255,59,48,0)']])
    const burn = clamp((go + .7) / .7), rise = go > 0 ? Math.min(go * go * 190, 330) : 0, ry = 1060 - rise + (burn > 0 ? Math.sin(t * 90) * 3 : 0)
    rocket(W / 2, ry, 0, 1, t, burn * 1.1, s.label)
    if (burn > 0) for (let n = 0; n < 34; n++) { const p = (t * .55 + rnd(n)) % 1, d = n % 2 ? 1 : -1, x = W / 2 + d * p * (170 + rnd(n + 3) * 520), y = base - 20 - rnd(n + 8) * 130 * p; glow(x, y, (50 + 150 * p) * burn, [[0, `rgba(255,${230 - p * 30},${200 - p * 10},${.75 * (1 - p)})`], [1, 'rgba(240,220,220,0)']]) }
    const cd = go + 2.1; if (go < 0 && cd > 0) { const n = Math.min(3, Math.ceil(-go / .7)); scaled(215, 960, .8 + .5 * ((-go / .7) % 1), () => text(String(n), 215, 1080, 330, { color: '#fff' })) }
    title(s.title, local); if (since('odds', i) > 0 && go < 0) scaled(W / 2, 650, pop(since('odds', i) / .3), () => strip(s.odds, W / 2, 680, 92, '#ce0e2d', '#fff'))
  },
  // 比分走势：球拖着线跑，零线以上归客队，以下归主队
  margin(s, local, t, i) {
    sky('#04101f', '#0c2340', '#04101f'); title(s.title, local, 325)
    const mid = 900, sx = 80, w = 920, k = ease((local - .3) / (local - since('peak', i) - .3)), [t0, t1] = s.window, now = lerp(t0, t1, k), Y = d => mid - d * 27
    g.fillStyle = 'rgba(0,122,193,.13)'; g.fillRect(sx, Y(12), w, mid - Y(12)); g.fillStyle = 'rgba(206,14,45,.15)'; g.fillRect(sx, mid, w, Y(-12) - mid)
    text(s.teams[0], sx + 20, Y(12) + 70, 60, { align: 'left', color: '#4fb4f2' }); text(s.teams[1], sx + 20, Y(-12) - 24, 60, { align: 'left', color: '#ff5a6e' }); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(sx, mid); g.lineTo(sx + w, mid); g.stroke(); g.setLineDash([])
    let last = [0, 0, 0]; const pts = [[sx, mid]]; for (const p of s.flow) { if (p[0] > now) break; const x = sx + (p[0] - t0) / (t1 - t0) * w * .93; pts.push([x, Y(last[1] - last[2])], [x, Y(p[1] - p[2])]); last = p } const tip = [sx + (now - t0) / (t1 - t0) * w * .93, Y(last[1] - last[2])]; pts.push(tip)
    for (const [ww, col] of [[26, 'rgba(255,197,61,.2)'], [10, AMBER]]) { g.lineWidth = ww; g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke() }
    ball(tip[0], tip[1] - 6, 44, now / 40); text(`${last[1]} – ${last[2]}`, W / 2, 1330, 110)
    const pk = since('peak', i); if (pk > 0) { for (const o of [0, .4]) { const r = (pk + o) % .8 / .8; g.beginPath(); g.arc(...tip, 50 + r * 120, 0, 7); g.strokeStyle = `rgba(255,90,110,${1 - r})`; g.lineWidth = 8; g.stroke() } scaled(tip[0] - 230, tip[1] - 90, pop(pk / .3), () => strip(s.callout, tip[0] - 230, tip[1] - 80, 70, '#ce0e2d', '#fff')) }
  },
  // 雷暴：火箭钻进乌云，被闪电劈下来
  storm(s, local, t, i) {
    const hit = since('strike', i), fl = Math.max(0, ...[0, .35, .8, 1.3].map(d => hit > d ? Math.exp(-(hit - d) * 9) : 0))
    sky('#070b16', '#1a2540', '#2d3a58', '#0a0f1c'); g.fillStyle = `rgba(190,215,255,${fl * .6})`; g.fillRect(0, 0, W, H)
    for (let n = 0; n < 7; n++) cloud(((n * 260 + t * (30 + n * 8)) % 1500) - 200, 420 + (n % 3) * 90, 1.5, n % 2 ? '44,54,80' : '62,74,104', n * 9)
    const fall = hit > 0 ? hit : 0, x = W / 2 + fall * 110, y = (hit > 0 ? 880 : lerp(1700, 880, out3(local / Math.max(.6, local - hit)))) + 420 * fall * fall
    if (y < 2100) { if (hit > .1) fire(x, y, 1, t, 4); rocket(x, y, .1 + fall * 1.5 + Math.sin(t * 9) * .03, .82, t, hit > 0 ? .3 * Math.abs(Math.sin(t * 30)) : 1, s.label) }
    for (const [d, sd] of [[0, 3], [.35, 11], [.8, 25], [1.3, 40]]) if (hit > d && hit < d + .22) bolt(rnd(sd) * W, 330, d ? 120 + rnd(sd + 1) * 840 : x, d ? 1300 : y - 160, sd + Math.floor((hit - d) * 30), 1 - (hit - d) / .22)
    explosion(W / 2, 760, hit, 1.5, 6)
    g.strokeStyle = 'rgba(170,200,240,.35)'; g.lineWidth = 3; for (let n = 0; n < 90; n++) { const rx = rnd(n) * 1200, ry = (rnd(n + 100) * H + t * 1900) % H; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 14, ry + 60); g.stroke() }
    title(s.title, local, 325)
    const run = since('run', i); if (run > -.1) { const p = clamp((hit - .2) / 1.5), [a0, b0] = s.from, [a1, b1] = s.to; scaled(W / 2, 1180, pop((run + .1) / .3), () => { g.fillStyle = 'rgba(4,8,18,.88)'; g.beginPath(); g.roundRect(120, 1070, 840, 230, 30); g.fill(); g.strokeStyle = '#4fb4f2'; g.lineWidth = 6; g.stroke(); text(s.teams[0], 290, 1135, 50, { color: '#4fb4f2' }); text(s.teams[1], 790, 1135, 50, { color: '#ff5a6e' }); text(String(Math.round(lerp(a0, a1, p))), 290, 1275, 140); text(String(Math.round(lerp(b0, b1, p))), 790, 1275, 140, { color: '#c3cbd6' }); text('–', W / 2, 1255, 110) }) }
  },
  // 真实出手点：每个球按记录的位置出手
  shots(s, local, t, i) {
    let who = s.players[0], age = since(who.cue, i); for (const p of s.players) if (since(p.cue, i) > -.35) { who = p; age = since(p.cue, i) }
    const P = view(t + s.players.indexOf(who) * 4), span = who.each ?? .3
    sky('#050c18', '#10203a', '#0a1220'); crowd(560, t, .35); beams(t, ['0,122,193', '255,255,255', '239,59,36']); court(P, t, '#007ac1')
    let made = 0, sw = 0; const flying = []
    who.shots.forEach(([x, y, v], n) => {
      const a = age + .35 - n * span, from = P(x, y); if (a < 0) return
      if (a < .55) shooter(from[0], from[1], from[2] * 1.5, clamp(a / .45), '#007ac1', who.num)
      else { g.fillStyle = v === 3 ? '#ffc53d' : '#fff'; g.beginPath(); g.ellipse(from[0], from[1], 16, 8, 0, 0, 7); g.fill() }
      const k = (a - .4) / .7; if (k > 0 && k < 1) flying.push([x, y, k, n]); if (k >= 1) { made += v; sw = Math.max(sw, Math.exp(-(k - 1) * 4)) }
    })
    hoop(P, sw)
    for (const [x, y, k, n] of flying) { const h = 5 + Math.hypot(x - 25, y) * .28, z = q => lerp(7.5, 10, q) + 4 * h * q * (1 - q), pos = q => P(lerp(x, 25, q), lerp(y, 0, q), z(q)); for (let q = Math.max(0, k - .3); q < k; q += .03) { const p = pos(q); g.fillStyle = `rgba(255,170,60,${.55 * (1 - (k - q) / .3)})`; g.beginPath(); g.arc(p[0], p[1], p[2] * .38, 0, 7); g.fill() } const p = pos(k); ball(p[0], p[1], Math.max(22, p[2] * 1), k * 9 + n) }
    g.fillStyle = 'rgba(4,10,22,.72)'; g.fillRect(0, 190, W, 330); at((1 - out3((age + .35) / .35)) * -W, 0, 0, 1, () => { jersey(170, 350, 1.55, -.06, '#007ac1', '#ef3b24', who.num, ''); text(who.name, 320, 320, 92, { align: 'left', max: 700 }); text(who.line, 320, 420, 66, { align: 'left', color: AMBER, max: 700 }) })
    if (sw > .05) glow(...P(25, 0, 10).slice(0, 2), 200 * sw, [[0, 'rgba(255,220,120,.7)'], [1, 'rgba(255,220,120,0)']])
    const all = age > who.shots.length * span + .6; scaled(W / 2, 1290, 1 + sw * .1, () => text(`${all ? who.points : Math.min(made, who.points)} PTS`, W / 2, 1335, 150, { color: '#fff' }))
  },
  // 终场：吊顶大屏、彩带、满场跳
  buzzer(s, local, t, i) {
    const on = since('score', i), hype = clamp(on / .5)
    sky('#04101f', '#0d2a4c', '#081425'); beams(t * 1.6, ['0,122,193', '255,197,61', '255,255,255', '239,59,36']); crowd(1130, t, hype)
    const sway = Math.sin(t * 1.3) * .012, y = 330 - (1 - out3(local / .5)) * 700
    at(W / 2, y - 330, sway, 1, () => {
      g.strokeStyle = '#6d7b8c'; g.lineWidth = 8; g.beginPath(); g.moveTo(-300, -400); g.lineTo(-300, 330); g.moveTo(300, -400); g.lineTo(300, 330); g.stroke(); g.fillStyle = '#111a26'; g.beginPath(); g.roundRect(-460, 300, 920, 560, 34); g.fill(); g.strokeStyle = '#4b5a6d'; g.lineWidth = 14; g.stroke(); for (let n = 0; n < 26; n++) { g.fillStyle = (n + Math.floor(t * 8)) % 3 ? '#5b2d12' : '#ffc53d'; for (const yy of [325, 835]) { g.beginPath(); g.arc(-430 + n * 34.4, yy, 8, 0, 7); g.fill() } }
      s.teams.forEach((tm, n) => { const x = n ? 225 : -225, k = clamp(on / .9), v = Math.round(tm.points * out3(k)); g.fillStyle = tm.color; g.beginPath(); g.roundRect(x - 200, 360, 400, 100, 14); g.fill(); text(tm.name, x, 438, 80, { shadow: false }); text(on > 0 ? String(v) : '--', x, 690, 250, { color: n ? '#93a0b0' : '#fff', shadow: false }) })
      text('FINAL', 0, 805, 84, { color: AMBER, shadow: false })
    })
    if (since('tag', i) > 0) s.tag.forEach((l, n) => big(l, 1050 + n * 130, 118, (since('tag', i) - n * .18) / .3, { color: n ? AMBER : '#fff' })); confetti(on - .5, ['#007ac1', '#ef3b24', '#ffc53d', '#fff'])
  },
}
