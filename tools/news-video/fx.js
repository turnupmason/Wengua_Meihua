// 小动画零件。全部只由时间决定，同一秒永远画出同一帧。
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const lerp = (a, b, k) => a + (b - a) * k
const out3 = x => 1 - (1 - clamp(x)) ** 3
const at = (x, y, turn, k, draw) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); draw(); g.restore() }
const glow = (x, y, r, stops) => { const q = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([p, col]) => q.addColorStop(p, col)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
const poly = (pts, fill, stroke, w = 2) => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill() } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke() } }

function puff(x, y, r, life, seed) { // life 0→1：白热、橙、黑烟
  const a = (1 - life) ** .8
  const [c1, c2] = life < .18 ? ['255,250,214', '255,190,60'] : life < .42 ? ['255,196,74', '232,72,20'] : life < .62 ? ['214,84,30', '84,40,32'] : ['92,88,92', '44,44,52']
  glow(x, y, r, [[0, `rgba(${c1},${a})`], [.55, `rgba(${c2},${a * .75})`], [1, `rgba(${c2},0)`]])
}
function explosion(x, y, age, s = 1, seed = 1) {
  if (age < 0 || age > 2.6) return
  if (age < .5) { g.beginPath(); g.arc(x, y, out3(age / .5) * 260 * s, 0, 7); g.strokeStyle = `rgba(255,255,255,${.8 * (1 - age / .5)})`; g.lineWidth = 14 * s * (1 - age / .5) + 1; g.stroke() }
  for (let n = 0; n < 16; n++) {
    const a = rnd(seed + n) * 6.28, d = (30 + rnd(seed + n + 50) * 120) * s * out3(age / .8), born = rnd(seed + n + 9) * .18, life = (age - born) / (1.1 + rnd(seed + n + 77) * 1.2)
    if (life > 0 && life < 1) puff(x + Math.cos(a) * d, y + Math.sin(a) * d * .8 - age * 70 * s, (36 + 80 * out3(life)) * s, life, seed + n)
  }
  g.lineCap = 'round'
  for (let n = 0; n < 22; n++) { const a = -rnd(seed + n * 3) * 3.6 + .2, v = (260 + rnd(seed + n * 5) * 520) * s, l = 1 - age / 1.1; if (l <= 0) break; const px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 480 * s * age * age; g.strokeStyle = `rgba(255,${170 + n * 3},80,${l})`; g.lineWidth = 5 * s * l + 1; g.beginPath(); g.moveTo(px, py); g.lineTo(px - Math.cos(a) * 26 * s, py - Math.sin(a) * 26 * s - age * 30 * s); g.stroke() }
  if (age < .16) glow(x, y, 330 * s, [[0, `rgba(255,255,255,${1 - age / .16})`], [1, 'rgba(255,240,200,0)']])
}
function fire(x, y, s, t, seed = 1) { // 炸后一直烧着、冒烟
  for (let n = 0; n < 13; n++) { const p = (t * (.32 + rnd(seed + n) * .2) + rnd(seed + n * 7)) % 1; puff(x + Math.sin(p * 5 + n) * 26 * s + p * p * 70 * s, y - p * 300 * s, (18 + p * 60) * s, .12 + p * .86, seed + n) }
}
function jet(x, y, turn, s, t) { // 俯视隐身战机，机头朝上
  at(x, y, turn, s, () => {
    const f = 34 + 12 * Math.sin(t * 60)
    glow(0, 70 + f * .4, f, [[0, 'rgba(255,240,200,.95)'], [.4, 'rgba(255,150,50,.7)'], [1, 'rgba(255,90,20,0)']])
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetX = 14; g.shadowOffsetY = 20
    poly([[0, -92], [9, -62], [14, -38], [22, -22], [70, 22], [70, 34], [24, 34], [27, 50], [46, 66], [46, 76], [14, 70], [8, 78], [-8, 78], [-14, 70], [-46, 76], [-46, 66], [-27, 50], [-24, 34], [-70, 34], [-70, 22], [-22, -22], [-14, -38], [-9, -62]], '#8794a3', '#dfe7ee', 2.5)
    g.shadowColor = 'transparent'
    poly([[0, -92], [9, -62], [14, -38], [22, -22], [70, 22], [70, 34], [24, 34], [8, 78], [0, 78]], 'rgba(20,28,40,.28)')
    poly([[0, -66], [7, -50], [6, -30], [0, -24], [-6, -30], [-7, -50]], '#f2b84b', '#29323d', 2)
    g.strokeStyle = 'rgba(30,38,50,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-20, 0); g.lineTo(-12, 60); g.moveTo(20, 0); g.lineTo(12, 60); g.stroke()
  })
}
function contrail(pts, w = 7) { g.lineCap = 'round'; for (let n = 1; n < pts.length; n++) { g.strokeStyle = `rgba(235,244,255,${.55 * n / pts.length})`; g.lineWidth = w * (1.8 - n / pts.length); g.beginPath(); g.moveTo(...pts[n - 1]); g.lineTo(...pts[n]); g.stroke() } }
function bomb(x, y, turn, s) { at(x, y, turn, s, () => { poly([[-9, 24], [-20, 44], [20, 44], [9, 24]], '#59636f'); g.fillStyle = '#3c4652'; g.beginPath(); g.ellipse(0, 0, 12, 34, 0, 0, 7); g.fill(); g.strokeStyle = '#e9eef3'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffc53d'; g.fillRect(-11, -14, 22, 6) }) }
function wavingFlag(code, x, y, w, t) { // 左上角是旗杆顶
  const img = flags[code], h = w * .66, step = 4
  g.fillStyle = '#d9dee4'; g.fillRect(x - 12, y - 16, 10, h * 2.1); g.fillStyle = '#ffc53d'; g.beginPath(); g.arc(x - 7, y - 22, 12, 0, 7); g.fill()
  for (let p = 0; p < w; p += step) {
    const k = p / w, ph = k * 7 - t * 5.5, dy = Math.sin(ph) * 20 * k * w / 300, sh = Math.cos(ph)
    g.drawImage(img, k * img.width, 0, step / w * img.width + 1, img.height, x + p, y + dy, step + .8, h)
    g.fillStyle = sh > 0 ? `rgba(255,255,255,${sh * .2 * k})` : `rgba(0,0,0,${-sh * .34 * k})`; g.fillRect(x + p, y + dy, step + .8, h)
  }
}
function rocket(x, y, turn, s, t, burn, label) {
  at(x, y, turn, s, () => {
    if (burn > 0) for (const [w, l, col] of [[46, 330, 'rgba(255,110,20,.85)'], [32, 230, 'rgba(255,196,60,.95)'], [17, 140, 'rgba(255,255,235,1)']]) { const L = l * burn * (.86 + .14 * Math.sin(t * 70 + w)); g.fillStyle = col; g.beginPath(); g.moveTo(-w, 200); g.quadraticCurveTo(-w * .9, 200 + L * .55, 0, 200 + L); g.quadraticCurveTo(w * .9, 200 + L * .55, w, 200); g.fill() }
    poly([[-58, 90], [-118, 196], [-112, 226], [-52, 190]], '#b50d25', '#fff', 3); poly([[58, 90], [118, 196], [112, 226], [52, 190]], '#8d0a1d', '#fff', 3)
    const q = g.createLinearGradient(-60, 0, 60, 0); q.addColorStop(0, '#fff'); q.addColorStop(.55, '#e4e9ef'); q.addColorStop(1, '#9aa6b4')
    g.fillStyle = q; g.beginPath(); g.moveTo(-60, 190); g.lineTo(-60, -80); g.quadraticCurveTo(-54, -190, 0, -262); g.quadraticCurveTo(54, -190, 60, -80); g.lineTo(60, 190); g.closePath(); g.fill()
    g.save(); g.clip(); g.fillStyle = '#ce0e2d'; g.fillRect(-60, -300, 120, 158); g.fillRect(-60, 150, 120, 18); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(24, -300, 60, 500); g.restore()
    g.fillStyle = '#26313d'; g.beginPath(); g.arc(0, -78, 32, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#c4ccd5'; g.stroke(); glow(-9, -88, 15, [[0, 'rgba(180,225,255,.9)'], [1, 'rgba(180,225,255,0)']])
    text(label, 0, 78, 68, { color: '#ce0e2d', shadow: false }); poly([[-34, 190], [34, 190], [46, 212], [-46, 212]], '#3a4450')
  })
}
function bolt(x0, y0, x1, y1, seed, a = 1) {
  const pts = [[x0, y0]]; for (let n = 1; n < 12; n++) { const k = n / 12; pts.push([lerp(x0, x1, k) + (rnd(seed + n) - .5) * 150, lerp(y0, y1, k) + (rnd(seed + n * 2) - .5) * 40]) } pts.push([x1, y1])
  g.lineJoin = 'round'; for (const [w, col] of [[44, `rgba(70,150,255,${.22 * a})`], [20, `rgba(140,200,255,${.5 * a})`], [7, `rgba(255,255,255,${a})`]]) {
    g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke()
    g.lineWidth = w * .5; for (const b of [3, 6, 8]) { g.beginPath(); g.moveTo(...pts[b]); const d = rnd(seed + b) > .5 ? 1 : -1; g.lineTo(pts[b][0] + d * 90, pts[b][1] + 90); g.lineTo(pts[b][0] + d * 120, pts[b][1] + 190); g.stroke() }
  }
}
function cloud(x, y, s, col, seed = 1) { for (let n = 0; n < 9; n++) { const r = (60 + rnd(seed + n) * 70) * s; glow(x + (n - 4) * 52 * s, y + (rnd(seed + n * 3) - .5) * 60 * s, r * 1.5, [[0, `rgba(${col},.95)`], [.6, `rgba(${col},.7)`], [1, `rgba(${col},0)`]]) } }
function ball(x, y, r, turn = 0) {
  at(x, y, turn, r / 100, () => {
    const q = g.createRadialGradient(-32, -38, 8, 0, 0, 104); q.addColorStop(0, '#ffb066'); q.addColorStop(.55, '#e8752a'); q.addColorStop(1, '#9c3f0e')
    g.fillStyle = q; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.fill(); g.strokeStyle = '#2a1208'; g.lineWidth = 6; g.stroke()
    g.beginPath(); g.moveTo(-100, 0); g.lineTo(100, 0); g.moveTo(0, -100); g.lineTo(0, 100); g.stroke()
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 104, 0, 62, 92, 0, d > 0 ? 1.75 : -1.39, d > 0 ? 4.53 : 1.39); g.stroke() }
  })
}
function jersey(x, y, s, turn, main, trim, num, name, dead = 0) {
  at(x, y, turn, s, () => {
    g.globalAlpha *= 1; const p = new Path2D('M-40,-72 L-24,-72 Q0,-36 24,-72 L40,-72 Q40,-30 64,-18 L62,76 Q0,88 -62,76 L-64,-18 Q-40,-30 -40,-72Z')
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 8; g.fillStyle = dead ? '#3b444f' : main; g.fill(p); g.shadowColor = 'transparent'
    g.save(); g.clip(p); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(26, -90, 60, 200); g.fillStyle = dead ? '#5d6773' : trim; g.fillRect(-70, 62, 140, 9); g.restore()
    g.strokeStyle = dead ? '#6d7885' : trim; g.lineWidth = 6; g.stroke(p)
    text(num, 0, 44, 66, { color: dead ? '#929da9' : '#fff', shadow: false }); if (name) text(name, 0, 112, 25, { font: 'Inter', color: dead ? '#97a2ae' : '#fff', max: 138 })
  })
}
function confetti(age, cols) { if (age < 0) return; for (let n = 0; n < 130; n++) { const x = rnd(n) * W + Math.sin(age * 2 + n) * 40, y = -80 + ((rnd(n + 200) * 900 + age * (330 + rnd(n + 300) * 330)) % 2100), w = 14 + rnd(n + 5) * 16; at(x, y - 80, age * 4 + n, 1, () => { g.fillStyle = cols[n % cols.length]; g.fillRect(-w / 2, -5, w * Math.abs(Math.cos(age * 6 + n)), 11) }) } }
function crowd(y, t, wild = 0) { // 看台：人头起伏，偶尔闪光灯
  for (let r = 0; r < 5; r++) for (let n = 0; n < 24; n++) {
    const id = r * 40 + n, x = n * 48 - 30 + (r % 2) * 24, yy = y + r * 44 - Math.abs(Math.sin(t * (3 + rnd(id) * 3) + id)) * (4 + wild * 30)
    g.fillStyle = `hsl(${rnd(id) > .5 ? 214 : 226},${18 + r * 4}%,${9 + r * 3 + rnd(id + 3) * 6}%)`; g.beginPath(); g.arc(x, yy, 17, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, yy + 40, 27, 28, 0, 0, 7); g.fill()
    if (wild > .3 && rnd(id + 8) > .72) { g.strokeStyle = g.fillStyle; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 20, yy + 28); g.lineTo(x - 27, yy - 26); g.moveTo(x + 20, yy + 28); g.lineTo(x + 27, yy - 26); g.stroke() }
    if (rnd(id + Math.floor(t * 9) * 13) > .985) glow(x, yy, 90, [[0, 'rgba(255,255,255,.95)'], [.2, 'rgba(210,230,255,.5)'], [1, 'rgba(210,230,255,0)']])
  }
}
function beams(t, cols) { g.globalCompositeOperation = 'screen'; cols.forEach((col, n) => { const x = W * (n + .5) / cols.length, a = Math.sin(t * .8 + n * 1.7) * .35; at(x, -40, a, 1, () => { const q = g.createLinearGradient(0, 0, 0, 1300); q.addColorStop(0, `rgba(${col},.5)`); q.addColorStop(1, `rgba(${col},0)`); poly([[-14, 0], [14, 0], [210, 1300], [-210, 1300]], q) }) }); g.globalCompositeOperation = 'source-over' }

// ---- 频道标志：地球就是字母 G，右上开口，赤道是 G 的横杠，左边一条经线，声音从开口冲出去。单色，严肃和轻松的新闻都压得住。r 是整个标志的半径，k 0→1 是入场，t 让声波跳 ----
const BRAND = { name: 'GLOBE OUT LOUD', handle: '@globeoutloud', line: 'THE NEWS, ANIMATED DAILY', ink: '#0b1020', red: '#ff3b30', paper: '#fff8ea' }
function logo(x, y, r, k = 1, t = 0) {
  const R = 50, w = 20, A = -1.38, D = -.74, draw = ease(k / .5), bar = pop(clamp((k - .3) / .25)); g.save(); g.translate(x, y); g.scale(r / 100, r / 100); g.translate(-13, 11); g.strokeStyle = g.fillStyle = BRAND.paper; g.lineCap = 'butt'
  g.lineWidth = w; g.beginPath(); g.arc(0, 0, R, 0, (Math.PI * 2 + A) * draw); g.stroke(); g.save(); g.beginPath(); g.arc(0, 0, R + w / 2, 0, 7); g.clip(); const L = (R + w / 2) * bar; g.fillRect(R + w / 2 - L, -w / 2, L, w); g.restore()
  g.save(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip(); g.lineWidth = 11; g.beginPath(); g.ellipse(0, 0, 24, R, 0, Math.PI / 2, Math.PI / 2 + Math.PI * clamp(draw * 1.3 - .3)); if (draw > .25) g.stroke(); g.restore()
  g.lineCap = 'round'; g.lineWidth = 14; for (let n = 0; n < 2; n++) { const a = pop(clamp((k - .6 - n * .14) / .22)), h = (.34 - n * .01) * a; if (a > 0) { g.beginPath(); g.arc(0, 0, 61 + n * 25 + (t ? Math.sin(t * 13 - n * 1.3) * 1.6 : 0), D - h, D + h); g.stroke() } }
  g.restore()
}
// 品牌底：红色放射光、网点、压暗的边；片头片尾共用，每条都一样
function brandWall(t) {
  g.fillStyle = BRAND.red; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, 760); g.rotate(t * .22); g.fillStyle = '#ff5a4a'; for (let n = 0; n < 14; n++) { const a = n * Math.PI / 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 1700, Math.sin(a) * 1700); g.lineTo(Math.cos(a + .224) * 1700, Math.sin(a + .224) * 1700); g.fill() } g.restore()
  g.fillStyle = 'rgba(120,8,14,.34)'; for (let y = 0; y < 34; y++) for (let x = 0; x < 20; x++) { const X = x * 58 + (y % 2) * 29, Y = y * 58, r = 17 * clamp((Math.abs(Y - 800) - 380) / 760); if (r > 1) { g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill() } }
  glow(W / 2, 700, 760, [[0, 'rgba(255,214,150,.55)'], [1, 'rgba(255,120,80,0)']])
}
const brandName = (y, k0, k1, size) => { scaled(W / 2, y, k0, () => text('GLOBE', W / 2, y + size * .36, size, { color: BRAND.paper, max: 960 })); scaled(W / 2, y + size * 1.02, k1, () => { const s = size * .92; g.font = `${s}px Anton`; const w = g.measureText('OUT LOUD').width + 70; g.fillStyle = BRAND.ink; g.beginPath(); g.roundRect(W / 2 - w / 2, y + size * 1.02 - s * .62, w, s * 1.28, 18); g.fill(); text('OUT LOUD', W / 2, y + size * 1.02 + s * .38, s, { color: BRAND.paper, shadow: false }) }) }
// 片头 1.6 秒：标志出声、频道名砸出来，G 的圆环张成圆窗，露出第一幕。第 0 帧标志就要在
function intro(d, t) {
  const open = clamp((d - timing.intro + .42) / .42), mouth = [W / 2 - 55 - open * 70, 746 + open * 60], bite = open ** 2.4 * 1500; g.save(); g.beginPath(); g.rect(0, 0, W, H); if (open > 0) { g.moveTo(mouth[0] + bite, mouth[1]); g.arc(...mouth, bite, 0, Math.PI * 2) } g.clip('evenodd')
  brandWall(t); const kick = 1 + .16 * Math.exp(-d * 9) + open * 1.3; for (let n = 0; n < 3; n++) { const r = (d * 1.25 - n * .24) % 1; if (r > 0 && d > .2) { g.strokeStyle = `rgba(255,248,234,${.5 * (1 - r)})`; g.lineWidth = 16 * (1 - r) + 2; g.beginPath(); g.arc(W / 2, 700, 300 + r * 620, 0, 7); g.stroke() } }
  scaled(W / 2, 700, kick, () => logo(W / 2, 700, 420, clamp(.42 + d / .6), t)); g.globalAlpha = 1 - clamp(open * 2.5); brandName(1235, pop(clamp((d + .12) / .2)), pop(clamp((d - .34) / .2)), 210); g.restore()
  if (open > 0) { g.strokeStyle = BRAND.paper; g.lineWidth = 26; g.beginPath(); g.arc(...mouth, bite, 0, 7); g.stroke() }
}
// 片尾 3 秒：同一面红底合上来，频道名、关注按钮、账号
function outro(d, t) {
  const r = ease(d / .34) * 1600; g.save(); g.beginPath(); g.arc(W / 2, 810, r, 0, 7); g.clip(); brandWall(t); scaled(W / 2, 560, 1, () => logo(W / 2, 560, 360, clamp((d - .1) / .7), t)); brandName(1010, pop(clamp((d - .3) / .24)), pop(clamp((d - .48) / .24)), 180)
  const press = d > 1.35 ? 1 - .10 * Math.exp(-(((d - 1.5) / .09) ** 2)) : 1, on = d > 1.5; scaled(W / 2, 1420, pop(clamp((d - .8) / .28)) * press, () => { g.fillStyle = on ? BRAND.ink : BRAND.paper; g.beginPath(); g.roundRect(W / 2 - 270, 1350, 540, 140, 70); g.fill(); text(on ? 'FOLLOWING ✓' : '+ FOLLOW', W / 2, 1450, 84, { color: on ? BRAND.paper : BRAND.red, shadow: false }) })
  g.globalAlpha = clamp((d - 1) / .25); g.fillStyle = BRAND.paper; g.font = '800 58px Inter'; g.textAlign = 'center'; g.fillText(BRAND.handle, W / 2, 1590); g.restore()
  if (d < .34) { g.strokeStyle = BRAND.paper; g.lineWidth = 26; g.beginPath(); g.arc(W / 2, 810, r, 0, 7); g.stroke() }
}
