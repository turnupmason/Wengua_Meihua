// 三维布景的分镜：每个 kind 先 build 一次，之后每帧摆好镜头和动作，返回画布给 sets.js 叠字
import { THREE, gl, W, H, rnd, clamp, lerp, ease, ready, tex, mat, plain, board, mesh, box, tube, many, envFrom, glowTex, hanging, loadPlayer, Puffs } from './stage.js'
import { arena, basketball, loadFans, spot } from './stage-arena.js'
import { player, MOVES } from './stage-player.js'
import { WORLD } from './stage-world.js'

const V = (...a) => new THREE.Vector3(...a), HOME = { key: '#a80f28', edge: '#a80f28', home: 'HOUSTON', short: 'HOU', seats: ['#c4122e', '#e8e8e8', '#1d1f26', '#8f0f22', '#c4122e', '#56606e', '#d8d2c4', '#20304f'], led: ['#c4122e', '#5a0613', 'DEFENSE'] }
let gym; const court = () => gym ??= arena(HOME)

const OKC = { word: 'OKC', main: '#006fc4', trim: '#ef3b24' }, ROX = { word: 'HOU', main: '#c4122e', trim: '#111' }
const cast = (a, list) => list.map(o => { const m = player(o); m.root.visible = false; m.root.userData.cast = true; a.scene.add(m.root); return m }), clear = a => a.scene.children.forEach(o => { if (o.userData.cast) o.visible = false })
const lasts = b => { const m = MOVES[b.move]; return m.OUT - m.from + m.fly + (b.hold ?? .25) } // 一记投篮从运球到进网后占几秒
const pick = (list, age) => { let n = 0; while (n < list.length - 1 && age >= lasts(list[n])) age -= lasts(list[n++]); return [n, age] }

// 演一记进球：b.at 是 ESPN 出手坐标，b.move 投法，b.go 突破时冲向哪边（度，0 正对底线，正数往右侧来）；cam 换机位
function score(a, man, foe, b, u, t, cam) {
  const m = MOVES[b.move], near = m.one && m.one !== 'push', time = m.from + u, side = V(), F = V(); let x, z, turn
  if (near) { turn = Math.PI + (b.go ?? 35) * Math.PI / 180; F.set(Math.sin(turn), 0, Math.cos(turn)); const r = F.clone().cross(V(0, 1, 0)), past = m.one === 'back' ? .5 : -.85, p = F.clone().multiplyScalar(past).addScaledVector(r, m.one === 'back' ? .1 : -.2); x = p.x; z = p.z } else { [x, z] = spot(...b.at); turn = Math.atan2(-x, -z); F.set(Math.sin(turn), 0, Math.cos(turn)) }
  const f = V(x, 0, z), sgn = b.flip ? -1 : 1; side.set(-F.z, 0, F.x).multiplyScalar(sgn); man.root.visible = true
  const out = b.out ??= man.shoot(m.OUT, x, z, turn, b.move).clone(), hand = man.shoot(time, x, z, turn, b.move), k = (time - m.OUT) / m.fly // b.out：出手那一刻球在哪
  if (k < 0) a.ball.position.copy(hand); else { const q = Math.min(k, 1); a.ball.position.set(lerp(out.x, 0, q), lerp(out.y, 3.05, q) + 4 * (m.arc + (near ? 0 : Math.hypot(x, z) * .16)) * q * (1 - q), lerp(out.z, 0, q)); if (k > 1) { const g = (k - 1) * m.fly; a.ball.position.y = Math.max(.121, 3.05 - 2.2 * g - 4.9 * g * g) } }
  a.ball.rotation.set(k > 0 ? -k * 9 : .4 + u * 3, turn, 0); a.near.net(k > .97 ? (k - .97) * m.fly : -1, t); a.near.led.visible = false
  a.near.clock.paint((c, w, h) => { c.fillStyle = '#080a0d'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff3a1e'; c.font = '128px Anton'; c.textAlign = 'center'; c.fillText(String((b.clock ?? 9) - Math.floor(u)), w / 2, 126) })
  const push = ease(u / 1.4), pel = man.at('pelvis'), rimCam = !near && cam !== 2 && k > .5; let aim, focus = f; foe.root.visible = true
  const guard = near ? f.clone().addScaledVector(side, -1.05).addScaledVector(F, -.1) : f.clone().addScaledVector(F, m.one ? 1.7 : 1.35).addScaledVector(side, m.one ? -1.1 : -.1); foe.cheer(1.2 + u * .5, guard.x, guard.z, near ? Math.atan2(side.x, side.z) : turn + Math.PI, .3)
  if (rimCam) { const q = clamp((k - .5) / 1.2), sg = x < 0 ? 1 : -1; a.cam.position.set(sg * lerp(2.3, 1.9, q), lerp(2.0, 1.9, q), lerp(2.7, 2.3, q)); aim = V(0, lerp(3.3, 2.75, ease(q)), -.05); a.cam.fov = 52; focus = V() }
  else if (near) { a.cam.position.copy(side).multiplyScalar(5.5).addScaledVector(F, lerp(-1.3, -.7, push)).setY(1.05); if (a.cam.position.z < -.9) a.cam.position.z = -.9; aim = pel.clone().multiplyScalar(.6).setY(lerp(1.6, 2.5, ease((u - .3) / .7))); a.cam.fov = 58 }
  else if (m.one) { a.cam.position.copy(f).multiplyScalar(.5).addScaledVector(side, 5.2).setY(1.0); aim = pel.clone().lerp(V(), clamp(.35 + k * .4)).setY(lerp(1.6, 2.6, ease((u - .3) / .8))); a.cam.fov = 56 }
  else if (cam === 0) { a.cam.position.copy(f).addScaledVector(F, lerp(3.5, 3.1, push)).addScaledVector(side, lerp(2.9, 2.4, push)).setY(.95); aim = pel.clone().addScaledVector(F, .2).setY(lerp(1.5, 1.85, push)); a.cam.fov = 48; foe.root.visible = false }
  else if (cam === 1) { a.cam.position.copy(f).addScaledVector(F, .6).addScaledVector(side, lerp(5.0, 4.5, push)).setY(.75); aim = pel.clone().addScaledVector(F, .12).setY(lerp(1.5, 1.95, push)); a.cam.fov = 46 }
  else { const q = ease(k); a.cam.position.copy(f).multiplyScalar(.62).addScaledVector(side, 6.4).setY(1.3); aim = pel.clone().setY(1.7).lerp(V(0, 2.7, 0), q); a.cam.fov = lerp(44, 40, q); focus = f.clone().multiplyScalar(1 - q) } // 跟着球从出手摇到篮筐
  a.cam.position.x = Math.max(-8.4, Math.min(8.4, a.cam.position.x)) // 别退进场边观众里
  a.cam.updateProjectionMatrix(); const pic = a.shoot(t, aim, focus, k > .9 ? .75 : .3); clear(a); return pic
}

const BUILD = {
  // 两位主角的投篮集锦：每人几记真实进球，投法照比赛记录
  async shots(s) {
    await Promise.all([loadPlayer(), loadFans()]); await ready(); const a = court(), men = cast(a, s.players.map((p, n) => ({ num: p.num, name: p.name.split(' ').at(-1), look: p.look ?? n, ...OKC }))), [foe] = cast(a, [{ num: '', look: 5, ...ROX }])
    return ({ who, age }, t) => { clear(a); const [n, u] = pick(s.players[who].hero, age); return score(a, men[who], foe, s.players[who].hero[n], u, t, (n + who) % 3) }
  },
  // 一波得分潮：按真实顺序一球接一球
  async run(s) {
    await Promise.all([loadPlayer(), loadFans()]); await ready(); const a = court(), who = [...new Set(s.plays.map(p => p.num))], men = cast(a, who.map(num => { const p = s.plays.find(p => p.num === num); return { num, name: p.name, look: p.look, ...OKC } })), [foe] = cast(a, [{ num: '', look: 7, ...ROX }])
    return ({ local }, t) => { clear(a); const [n, u] = pick(s.plays, local), p = s.plays[n]; return score(a, men[who.indexOf(p.num)], foe, p, u, t, n % 3) }
  },
  // 开场：镜头扫过主队首发五人，然后中圈跳球
  async tipoff(s) {
    await Promise.all([loadPlayer(), loadFans()]); await ready(); const a = court(), mid = a.cube.position.z, red = cast(a, s.home.map(([num, name, look]) => ({ num, name, look, ...ROX }))), blue = cast(a, s.away.map(([num, name, look]) => ({ num, name, look, ...OKC }))), front = new THREE.DirectionalLight('#fff2e2', 0); a.scene.add(front, front.target)
    return ({ local, tip, back }, t) => {
      clear(a); a.near.net(-1, t); const show = tip < -.75; let aim; a.ball.position.y = -9
      if (show) { red.forEach((m, n) => { m.root.visible = true; m.stand(t + n, (n - 2) * .70, mid - Math.abs(n - 2) * .5, (n - 2) * -.06, ['back', 'down', 'hips', 'down', 'back'][n]) }); const k = ease(local / 2.9), b = ease(back / .8); a.cam.position.set(lerp(lerp(-1.7, 1.5, k), 0, b), lerp(1.25, .8, b), mid + lerp(2.3, 6.6, b)); aim = V(a.cam.position.x * .92, lerp(1.5, 1.35, b), mid); a.cam.fov = 48 }
      else { const [A, B] = [blue[0], red[s.jumper]], ring = [...red.filter(m => m !== B), ...blue.slice(1)]; A.root.visible = B.root.visible = true; A.tip(tip, -.46, mid, Math.PI / 2); B.tip(tip + .03, .46, mid, -Math.PI / 2); ring.forEach((m, n) => { const g = -Math.PI * (.12 + .76 * n / (ring.length - 1)); m.root.visible = true; m.stand(t + n, Math.cos(g) * 3.4, mid + Math.sin(g) * 3.0, Math.atan2(-Math.cos(g), -Math.sin(g)), n % 2 ? 'hips' : 'down') })
        const u = Math.max(0, tip); a.ball.position.set(u * 2.6, 3.02 - (tip < 0 ? 4.9 * tip * tip : 1.2 * u + 4.9 * u * u), mid + u * .8); a.ball.rotation.set(tip * 4, tip * 3, 0); const k = ease((tip + .75) / 1.4); a.cam.position.set(lerp(-.5, .4, k), .55, mid + lerp(5.0, 4.5, k)); aim = V(0, lerp(1.7, 2.15, k), mid); a.cam.fov = 50 }
      a.cam.updateProjectionMatrix(); front.position.set(1.5, 3.2, mid + 9); front.target.position.set(0, 1.2, mid); front.intensity = 1.5; const pic = a.shoot(t, aim, V(0, 0, mid), show ? .5 : .9); front.intensity = 0; clear(a); return pic
    }
  },
  // 终场：场上击掌庆祝，镜头仰看吊顶大屏
  async buzzer(s) {
    await Promise.all([loadPlayer(), loadFans()]); await ready(); const a = court(), mid = a.cube.position.z
    const men = s.men.map(([num, name, look], n) => { const m = player({ num, name, look, ...OKC }); a.scene.add(m.root); m.root.visible = false; return { m, x: (n - (s.men.length - 1) / 2) * 1.05, z: mid + 6.4 + (n % 2) * .7, off: rnd(n + 3) * .8 } })
    const COL = ['#1682d4', '#ff5a36', '#ffc53d', '#ffffff'].map(c => new THREE.Color(c)), paper = many(new THREE.PlaneGeometry(.075, .045), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, emissive: '#fff', emissiveIntensity: .05 }), Array.from({ length: 900 }, (_, n) => ({ p: [0, -9, 0], color: COL[n % 4] }))); paper.frustumCulled = false; a.scene.add(paper); const d = new THREE.Object3D()
    return ({ local, on, team }, t) => {
      a.scene.children.forEach(o => { if (o.userData.cast) o.visible = false }); men.forEach(({ m, x, z, off }) => { m.root.visible = true; m.cheer(t + off * 3, x, z, Math.PI + (x > 0 ? .3 : -.3)) }); a.ball.position.y = -9
      a.near.net(-1, t); a.screen.paint((c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0b1830'); q.addColorStop(1, '#04080f'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.textAlign = 'center'; const flash = Math.floor(t * 6) % 2
        team.forEach((tm, n) => { const x = n ? w * .75 : w * .25; const b = c.createLinearGradient(0, 30, 0, 210); b.addColorStop(0, tm.color); b.addColorStop(1, '#00000088'); c.fillStyle = b; c.fillRect(x - 280, 34, 560, 170); c.fillStyle = '#fff'; c.font = '150px Anton'; c.fillText(tm.name, x, 175); c.font = '370px Anton'; c.fillStyle = n ? '#9aa6b6' : flash ? '#fff' : '#ffe9a8'; c.fillText(on > 0 ? String(Math.round(tm.points * (1 - (1 - clamp(on / .9)) ** 3))) : '--', x, 580) }); c.fillStyle = '#ffc53d'; c.fillRect(w / 2 - 4, 240, 8, 340); c.font = '130px Anton'; c.fillText('FINAL', w / 2, 755); c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 1.6) })
      for (let n = 0; n < 900; n++) { const u = on - .35 - rnd(n + 7) * 1.4; if (u < 0) d.position.set(0, -9, 0); else { const x = (rnd(n) - .5) * 13, z = mid + 1 + rnd(n + 50) * 9, y = 13 - u * (1.5 + rnd(n + 90) * 1.3); d.position.set(x + Math.sin(u * 2 + n) * .3, y < .01 ? .01 : y, z); y < .01 ? d.rotation.set(Math.PI / 2, 0, n) : d.rotation.set(u * 5 + n, u * 3 + n, u * 2) } d.updateMatrix(); paper.setMatrixAt(n, d.matrix) } paper.instanceMatrix.needsUpdate = true
      const k = ease(local / 5); a.led = ['#0a6fc4', '#04264a', 'FINAL']; a.cam.fov = 62; a.cam.position.set(Math.sin(t * .25) * .8, lerp(1.0, 1.25, k), mid + lerp(13.6, 12.6, k)); a.cam.updateProjectionMatrix(); const out = a.shoot(t, V(0, lerp(6.9, 6.6, k), mid), V(0, 0, mid + 5), clamp(on / .5) * .95 + .05); men.forEach(({ m }) => m.root.visible = false); a.led = null; return out
    }
  },
  // 比分走势的背景：高处慢慢环绕的球场
  async margin() { await loadFans(); await ready(); const a = court(); return ({ local }, t) => { a.ball.position.y = -9; a.near.net(-1, t); const g = -.5 + local * .06; a.cam.fov = 50; a.cam.position.set(Math.sin(g) * 13, 6.5, 6 + Math.cos(g) * 13); a.cam.updateProjectionMatrix(); return a.shoot(t, V(0, 2, 4), V(0, 0, 6), .3) } },
  // 更衣室：每件球衣一个木格子，缺阵的盖章、灭灯、掉下去
  async roster(s) {
    tex('Leather038_c'); await loadPlayer(); await ready(); const scene = new THREE.Scene(), env = envFrom('IndoorEnvironmentHDRI007'); scene.background = new THREE.Color('#05070b')
    const cols = 6, cw = .72, ch = 1.02, wood = mat('WoodFloor064', [.8, 1.1], { roughness: .55, color: '#c9a27e' }), dark = mat('WoodFloor064', [.7, .5], { color: '#6b4a33' }), metal = plain('#c9ced6', .22, 1), X = n => (n % cols - (cols - 1) / 2) * cw, Y = n => 2.35 - Math.floor(n / cols) * ch, rows = Math.ceil(s.players.length / cols), stamp = board(512, 256, c => { c.strokeStyle = c.fillStyle = '#ff2b20'; c.lineWidth = 20; c.strokeRect(18, 18, 476, 220); c.font = '190px Anton'; c.textAlign = 'center'; c.fillText('OUT', 256, 202); c.globalCompositeOperation = 'destination-out'; for (let n = 0; n < 420; n++) { c.globalAlpha = rnd(n) * .8; c.beginPath(); c.arc(rnd(n + 1) * 512, rnd(n + 2) * 256, rnd(n + 3) * 5, 0, 7); c.fill() } })
    scene.add(box(cw * cols + .1, ch * rows + .2, .06, dark, [0, Y(cols) + .06, -.33])); for (let c = 0; c <= cols; c++) scene.add(box(.045, ch * rows + .1, .62, wood, [(c - cols / 2) * cw, Y(cols) + .05, -.03])); for (let r = 0; r <= rows; r++) scene.add(box(cw * cols + .1, .045, .64, wood, [0, 2.35 + .56 - r * ch, -.03]))
    scene.add(box(14, .06, 9, mat('Carpet006', [10, 7]), [0, Y(12) - 1.12, 3.8], [0, 0, 0]), box(14, 9, .1, plain('#141b28', .85), [0, 1.4, -.45]), box(cw * cols + .1, .5, .62, dark, [0, Y(12) - .86, -.03])); scene.add(box(cw * cols, .09, .5, mat('Leather031', [6, 1], { color: '#8a8f99' }), [0, Y(12) - .72, .75]))
    for (let n = 0; n < 5; n++) { const b = basketball(); b.scale.setScalar(1.15); b.position.set((n - 2) * .62 + rnd(n) * .16, Y(12) - .535, .74); b.rotation.set(n, n * 2, n); scene.add(b) } const lamp = new THREE.PointLight('#ffd9a8', 14, 9); lamp.position.set(0, .4, 4.2); scene.add(lamp)
    const items = s.players.map((p, n) => { const g = new THREE.Group(), shirt = hanging({ num: p.num, name: '', ...OKC }); shirt.scale.setScalar(1.12); g.add(shirt); const hook = new THREE.TorusGeometry(.035, .006, 8, 20, 4.2); g.add(mesh(hook, metal, [0, .43, 0], [0, 0, -.6]), tube([0, .4, 0], [-.19, .31, 0], .008, metal), tube([0, .4, 0], [.19, .31, 0], .008, metal)); g.position.set(X(n), Y(n), 0); scene.add(g)
      const plate = board(512, 96, c => { const q = c.createLinearGradient(0, 0, 0, 96); q.addColorStop(0, '#f1f4f7'); q.addColorStop(1, '#aab3bd'); c.fillStyle = q; c.fillRect(0, 0, 512, 96); c.fillStyle = '#0a1524'; c.textAlign = 'center'; let z = 70; do c.font = `${z}px Anton`; while (c.measureText(p.name).width > 480 && z--); c.fillText(p.name, 256, 48 + z * .4) }); scene.add(mesh(new THREE.PlaneGeometry(cw * .86, .115), new THREE.MeshStandardMaterial({ map: plate, metalness: .3, roughness: .35 }), [X(n), Y(n) - .47, .295], [0, 0, 0], false))
      const bar = box(cw * .8, .018, .03, new THREE.MeshBasicMaterial(), [X(n), Y(n) + .525, .2], [0, 0, 0], false), wash = mesh(new THREE.PlaneGeometry(cw * .92, ch * .94), new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), [X(n), Y(n) + .2, -.29], [0, 0, 0], false); const st = mesh(new THREE.PlaneGeometry(.62, .31), new THREE.MeshBasicMaterial({ map: stamp, transparent: true, depthTest: false, toneMapped: false }), [0, 0, .2], [0, 0, .24], false); st.renderOrder = 5; g.add(st); scene.add(bar, wash); return { g, st, bar, wash, shirt } })
    const key = new THREE.SpotLight('#fff1dc', 120, 16, .62, .7, 2); key.position.set(1.6, 4.4, 4.6); key.target.position.set(0, 1.3, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .015; key.shadow.radius = 5; scene.add(key, key.target, new THREE.HemisphereLight('#bcd2ff', '#3a2418', .55)); const blue = new THREE.PointLight('#2a8cff', 9, 7); blue.position.set(-2.4, 2.6, 2.2); scene.add(blue)
    const cam = new THREE.PerspectiveCamera(41, W / H, .1, 40), GY = Y((rows - 1) * cols) - .57
    return ({ local, gone }, t) => { // gone[n]：第 n 件盖章后几秒，没缺阵为 null
      scene.environment = env.texture; scene.environmentIntensity = .35
      items.forEach(({ g, st, bar, wash, shirt }, n) => { const a = gone[n], f = a === null ? -1 : a - .5, off = a !== null && a > 0, y = Y(n); g.rotation.set(0, Math.sin(t * .9 + n) * .035 + (off && f < 0 ? Math.sin(a * 40) * Math.exp(-a * 9) * .3 : 0), Math.sin(t * 1.3 + n * 2) * .012); g.position.set(X(n), y, .03); g.visible = !(f > .9); if (f > 0) { g.position.set(X(n) + (rnd(n) - .5) * f * 1.1, y - 4.9 * f * f, .03 + f * 1.9); g.rotation.set(f * 2.6, f * (rnd(n + 3) - .5) * 5, f * (rnd(n + 8) - .5) * 6) }
        st.visible = off; if (off) st.scale.setScalar(lerp(2.6, 1, clamp(a / .1))); shirt.material.color.set(off ? '#6d7480' : '#fff'); const lit = off ? (a < .35 ? (Math.floor(a * 30) % 2) * .7 : .02) : 1; bar.material.color.set('#ffdba6').multiplyScalar(lit * 3); wash.material.color.set('#ffb45e').multiplyScalar(lit * .34) })
      cam.position.set(Math.sin(t * .3) * .25, 1.35, lerp(11.2, 10.7, ease(local / 8))); cam.lookAt(0, .92, 0); gl.shadowMap.needsUpdate = true; gl.render(scene, cam); return gl.domElement }
  },
}
Object.assign(BUILD, WORLD)
const made = new Map()
window.Stage = {
  // 二维地图上的爆炸和火：draw 往粒子里添，坐标就是画面像素；黑底，用滤色叠上去
  burn(draw) { const f = Stage.fx ??= (() => { const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, W, 0, -H, -2000, 2000), fx = new Puffs(900, { smoke: '#000000', lit: '#000000' }); scene.background = new THREE.Color(0); scene.add(fx.mesh); return { scene, cam, fx } })(); f.fx.start(); draw(f.fx); f.fx.end(f.cam); gl.render(f.scene, f.cam); return gl.domElement },
  has: s => s.kind in BUILD,
  span: b => ({ score: MOVES[b.move].OUT - MOVES[b.move].from + MOVES[b.move].fly, end: lasts(b) }), // 第几秒进球、第几秒切走
  async prepare(story, flags) { tex('Leather038_c'); await ready(); for (const s of story.scenes) if (BUILD[s.kind] && !made.has(s)) made.set(s, await BUILD[s.kind](s, flags)); await ready() },
  frame: (s, ...a) => made.get(s)(...a),
}
