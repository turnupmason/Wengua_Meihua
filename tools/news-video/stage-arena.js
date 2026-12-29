// 球馆：单位米，篮筐中心在 (0, 3.05, 0)，底线在 z=-1.6，往 +z 是中场。ESPN 的出手坐标用 spot() 换过来。
import { THREE, W, H, gl, rnd, clamp, lerp, ease, tex, mat, plain, light, board, mesh, box, tube, many, envFrom, mirror, flare, NOISE } from './stage.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const FT = .3048, BASE = -1.6, LEN = 28.65, WID = 15.24
export const spot = (x, y) => [(x - 25) * FT, y * FT]
let fans
export const loadFans = () => loadFans.once ??= (async () => { fans = await Promise.all(['men__Smooth_Male_Shirt', 'women__Smooth_Female_Casual', 'men__Smooth_Male_Casual', 'women__Smooth_Female_TankTop', 'men__Smooth_Male_LongSleeve', 'women__Smooth_Female_Alternative', 'men__Smooth_Male_Suit', 'women__Smooth_Female_Dress'].map(f => new GLTFLoader().loadAsync(`/models/animated${f}.glb`))) })()

// 观众：把真模型在几种姿势下各拍一张，几千个座位共用这些照片
const CELL = [160, 224], COLS = 24, ROWS = 4
export function fanSheet(colors, turn = 0) { // turn = π 拍背影：镜头在观众身后时用
  const rt = new THREE.WebGLRenderTarget(CELL[0] * COLS, CELL[1] * ROWS, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.8, .8, 2.24, 0, -5, 5)
  s.add(new THREE.HemisphereLight('#cfe0ff', '#4a3a30', 1.6)); const k = new THREE.DirectionalLight('#fff', 2.6); k.position.set(1, 3, 2); s.add(k)
  const keep = gl.toneMapping, bg = new THREE.Color(); gl.getClearColor(bg); const ba = gl.getClearAlpha(); gl.toneMapping = THREE.NoToneMapping; gl.setClearColor(0, 0); gl.setRenderTarget(rt); gl.clear(); gl.autoClear = false
  for (let c = 0; c < COLS; c++) {
    const g = fans[c % fans.length], mx = new THREE.AnimationMixer(g.scene); s.add(g.scene); const size = new THREE.Box3()
    const skins = ['#e8b896', '#8a5a3c', '#c98f68', '#5a3826', '#f0c8a8', '#a8714c'], hairs = ['#1a120e', '#3a2416', '#0e0b0a', '#6a4a2a', '#8a7a6a', '#24160f'], pants = ['#1c2433', '#2c2c30', '#4a4438', '#141518']
    g.scene.traverse(o => { if (o.isMesh) { const n = o.material.name; o.frustumCulled = false; o.material = plain(n === 'Skin' ? skins[(c * 7 + (c >> 2)) % 6] : /Hair/.test(n) ? hairs[(c * 5 + (c >> 3)) % 6] : /Shirt/.test(n) ? colors[(c * 5 + (c >> 3)) % colors.length] : /Pants/.test(n) ? pants[c % 4] : n === 'Eyes' ? '#111' : '#d8d8d8', .8); o.material.name = n } })
    const pick = n => g.animations.find(a => a.name.endsWith(n))
    ;[['Sitting', 4], ['Clapping', .35], ['Clapping', .85], ['Idle', 1 + c * .2]].forEach(([n, t], r) => {
      mx.stopAllAction(); mx.clipAction(pick(n)).play(); mx.setTime(t); g.scene.scale.setScalar(1); g.scene.position.set(0, 0, 0); g.scene.rotation.y = turn + (rnd(c * 4 + r) - .5) * .7; g.scene.updateMatrixWorld(true)
      if (r === 3) g.scene.traverse(o => { if (/^UpperArm|^Upper_?Arm/i.test(o.name)) { const up = new THREE.Vector3(/L$|\.L|_L|L_/.test(o.name) || o.getWorldPosition(new THREE.Vector3()).x > 0 ? .45 : -.45, 1, .15).normalize(), child = o.children.find(x => x.isBone); if (!child) return; const a = o.getWorldPosition(new THREE.Vector3()), d = child.getWorldPosition(new THREE.Vector3()).sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(d, up), wq = o.getWorldQuaternion(new THREE.Quaternion()), pq = o.parent.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.copy(pq.invert().multiply(q.multiply(wq))); o.updateMatrixWorld(true) } })
      let lo = 1e9, hi = -1e9; g.scene.traverse(o => { if (o.isBone) { const y = o.getWorldPosition(new THREE.Vector3()).y; if (/foot|head/i.test(o.name) || r) { lo = Math.min(lo, y); hi = Math.max(hi, y) } } }); size.setFromObject(g.scene)
      const h = g.scene.userData.h ??= (() => { const b = g.scene.getObjectByName('Head') ?? g.scene; return b.getWorldPosition(new THREE.Vector3()).y })(); cam.top = 2.24; const f = r ? 1.62 / Math.max(.2, headHeight(g)) : g.scene.userData.f; if (r === 1) g.scene.userData.f = f
      g.scene.scale.multiplyScalar(g.scene.userData.f ?? 1.62 / Math.max(.2, h)); g.scene.updateMatrixWorld(true); const foot = lowest(g); g.scene.position.y -= foot; g.scene.updateMatrixWorld(true)
      rt.viewport.set(c * CELL[0], r * CELL[1], ...CELL); rt.scissor.copy(rt.viewport); rt.scissorTest = true; gl.setRenderTarget(rt); gl.render(s, cam)
    }); s.remove(g.scene)
  }
  rt.viewport.set(0, 0, rt.width, rt.height); rt.scissorTest = false; gl.setRenderTarget(null); gl.autoClear = true; gl.toneMapping = keep; gl.setClearColor(bg, ba); return rt.texture
}
const headBone = g => { let b; g.scene.traverse(o => { if (o.isBone && /^head/i.test(o.name) && !b) b = o }); return b }
const headHeight = g => headBone(g).getWorldPosition(new THREE.Vector3()).y - lowest(g)
const lowest = g => { let y = 1e9; g.scene.traverse(o => { if (o.isBone) y = Math.min(y, o.getWorldPosition(new THREE.Vector3()).y) }); return y }

export function crowd(seats, sheet) { // seats: [x,y,z,朝向]
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(.86, 1.2).translate(0, .6, 0)), a = new Float32Array(seats.length * 4), b = new Float32Array(seats.length * 2)
  seats.forEach((s, n) => { a.set(s, n * 4); b.set([Math.floor(rnd(n * 3.7) * COLS), rnd(n * 1.9)], n * 2) }); g.setAttribute('seat', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('who', new THREE.InstancedBufferAttribute(b, 2))
  g.instanceCount = seats.length
  const m = new THREE.ShaderMaterial({ uniforms: { sheet: { value: sheet }, t: { value: 0 }, wild: { value: 0 }, dim: { value: .3 }, blur: { value: 1.6 } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seat;attribute vec2 who;uniform float t,wild;varying vec2 u;varying float lit;void main(){float k=who.y,up=step(1.-wild*.85,fract(k*7.31)),beat=t*(1.6+k)+k*20.;float row=up<.5?(fract(k*13.7)<.25+wild*.5?1.+step(.5,fract(beat*1.4)):0.):(fract(k*5.1)<.62?3.:1.+step(.5,fract(beat*1.4)));
      vec3 p=position*vec3(1.86,1.86,1.);p.y+=up*abs(sin(beat*3.))*.16-.42*(1.-step(.5,row))+ (row<.5?0.:-.02);p.x+=sin(beat)*.02;float c=cos(seat.w),s=sin(seat.w);vec3 w=vec3(p.x*c,p.y,-p.x*s)+seat.xyz;u=vec2((who.x+uv.x)/${COLS}.,(row+uv.y)/${ROWS}.);lit=.55+.75*fract(k*3.3);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform sampler2D sheet;uniform float dim,blur;varying vec2 u;varying float lit;void main(){vec4 k=texture2D(sheet,u,blur);if(k.a<.42)discard;gl_FragColor=vec4(k.rgb/k.a*lit*dim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o
}

function courtArt(art) { // 标线和漆面，一像素不到一厘米
  const S = 110, w = Math.round((WID + 3) * S), h = Math.round((LEN + 3) * S), X = x => (x + WID / 2 + 1.5) * S, Y = z => (z - BASE + 1.5) * S
  return board(w, h, c => {
    c.fillStyle = art.edge; c.fillRect(0, 0, w, h); c.clearRect(X(-WID / 2), Y(BASE), WID * S, LEN * S)
    c.fillStyle = 'rgba(255,255,255,.92)'; c.textAlign = 'center'; c.font = `${1.02 * S}px Anton`
    c.save(); c.translate(X(0), Y(BASE) - .28 * S); c.fillText(art.home, 0, 0); c.restore(); c.save(); c.translate(X(0), Y(BASE + LEN) + .28 * S); c.rotate(Math.PI); c.fillText(art.home, 0, 0); c.restore()
    for (const d of [-1, 1]) { c.save(); c.translate(X(d * (WID / 2 + .72)), Y(BASE + LEN * .25)); c.rotate(d * Math.PI / 2 * -1); c.font = `${.8 * S}px Anton`; c.fillText(art.home, 0, .28 * S); c.restore() }
    c.strokeStyle = '#fff'; c.lineWidth = .051 * S; c.lineJoin = 'miter'
    const half = () => {
      c.fillStyle = art.key; c.globalAlpha = .9; c.fillRect(X(-2.44), Y(BASE), 4.88 * S, 5.79 * S); c.globalAlpha = 1; c.strokeRect(X(-2.44), Y(BASE), 4.88 * S, 5.79 * S); c.strokeRect(X(-1.83), Y(BASE), 3.66 * S, 5.79 * S)
      c.beginPath(); c.arc(X(0), Y(BASE + 5.79), 1.83 * S, 0, Math.PI); c.stroke(); c.setLineDash([.38 * S, .38 * S]); c.beginPath(); c.arc(X(0), Y(BASE + 5.79), 1.83 * S, Math.PI, 0); c.stroke(); c.setLineDash([])
      c.beginPath(); c.arc(X(0), Y(0), 1.22 * S, 0, Math.PI); c.stroke()
      const a = Math.acos(6.7 / 7.24); c.beginPath(); c.moveTo(X(-6.7), Y(BASE)); c.lineTo(X(-6.7), Y(7.24 * Math.sin(a))); c.arc(X(0), Y(0), 7.24 * S, Math.PI - a, a, true); c.lineTo(X(6.7), Y(BASE)); c.stroke()
      for (const d of [-1, 1]) for (const z of [.55, 1.45, 2.35, 3.25]) c.fillRect(X(d * 2.44) - (d < 0 ? .15 * S : 0), Y(BASE + z + 1.2), .15 * S, .05 * S)
    }
    c.fillStyle = '#fff'; half(); c.save(); c.translate(0, h); c.scale(1, -1); c.fillStyle = '#fff'; half(); c.restore()
    c.strokeRect(X(-WID / 2), Y(BASE), WID * S, LEN * S); const mid = BASE + LEN / 2; c.beginPath(); c.moveTo(X(-WID / 2), Y(mid)); c.lineTo(X(WID / 2), Y(mid)); c.stroke(); c.fillStyle = art.key; c.beginPath(); c.arc(X(0), Y(mid), 1.83 * S, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(X(0), Y(mid), .61 * S, 0, 7); c.stroke()
  })
}

export function basket(style) {
  const g = new THREE.Group(), dark = plain('#14171c', .45, .6), pad = plain(style.key, .55), steel = plain('#8d959e', .3, .9), rim = plain('#e2461a', .38, .55, { emissive: '#401004', emissiveIntensity: .6 })
  // 玻璃篮板：白边、白框、铝合金外沿、底边软包
  const glass = board(1080, 640, c => { c.fillStyle = 'rgba(190,215,235,.10)'; c.fillRect(0, 0, 1080, 640); c.strokeStyle = 'rgba(255,255,255,.96)'; c.lineWidth = 30; c.strokeRect(15, 15, 1050, 610); c.lineWidth = 30; c.strokeRect(1080 / 2 - 180 + 15, 640 - 90 - 270 + 15, 330, 240); const q = c.createLinearGradient(0, 0, 1080, 640); q.addColorStop(.3, 'rgba(255,255,255,0)'); q.addColorStop(.42, 'rgba(255,255,255,.13)'); q.addColorStop(.5, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 1080, 640) })
  const zb = -.38, bw = 1.83, bh = 1.07, by = 2.9 + bh / 2; g.add(mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshPhysicalMaterial({ map: glass, transparent: true, roughness: .06, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }), [0, by, zb], [0, 0, 0], false))
  for (const [w, h, x, y] of [[bw + .05, .03, 0, by + bh / 2], [.03, bh, -bw / 2, by], [.03, bh, bw / 2, by]]) g.add(box(w, h, .05, steel, [x, y, zb])); g.add(box(bw + .09, .09, .11, pad, [0, by - bh / 2, zb])); for (const d of [-1, 1]) g.add(box(.07, .38, .11, pad, [d * bw / 2, by - bh / 2 + .16, zb]))
  const led = light('#ff2a12', 3), top = box(bw * .98, .012, .012, led, [0, by + bh / 2 - .03, zb - .03]); top.visible = false; g.add(top)
  g.add(mesh(new THREE.TorusGeometry(.2286, .0095, 12, 48), rim, [0, 3.05, 0], [Math.PI / 2, 0, 0])); g.add(box(.17, .13, .04, rim, [0, 3.02, zb + .03]), tube([-.06, 3.03, zb + .04], [-.13, 3.045, -.19], .009, rim), tube([.06, 3.03, zb + .04], [.13, 3.045, -.19], .009, rim), box(.15, .02, .14, rim, [0, 3.04, -.29]))
  // 液压篮架：斜臂、平行拉杆、包垫底座
  for (const d of [-1, 1]) g.add(tube([d * .16, 3.62, zb - .06], [d * .26, 2.55, -2.6], .05, dark, 14), tube([d * .16, 3.05, zb - .06], [d * .22, 1.95, -2.75], .038, dark, 14)); for (const k of [.2, .5, .8]) g.add(tube([-.21, lerp(3.62, 2.55, k), lerp(zb, -2.6, k)], [.21, lerp(3.62, 2.55, k), lerp(zb, -2.6, k)], .022, dark))
  g.add(box(.62, .05, .06, dark, [0, 3.62, zb - .07]), box(.62, .05, .06, dark, [0, 3.05, zb - .07])); g.add(box(1.02, 1.95, .5, pad, [0, 1.0, -2.62]), box(1.1, .75, 1.9, pad, [0, .38, -3.5]), box(.9, 1.3, .3, dark, [0, 1.9, -2.85], [.3, 0, 0])); g.add(tube([0, 1.6, -3.9], [0, 2.7, -2.7], .06, steel))
  const word = board(512, 256, c => { c.fillStyle = '#fff'; c.font = '150px Anton'; c.textAlign = 'center'; c.fillText(style.short, 256, 185) }); g.add(mesh(new THREE.PlaneGeometry(.9, .45), new THREE.MeshStandardMaterial({ map: word, transparent: true, roughness: .6 }), [0, 1.2, -2.365], [0, 0, 0], false))
  const clock = board(256, 160); const cb = box(.62, .4, .12, dark, [0, 4.02, zb - .1]); g.add(cb, mesh(new THREE.PlaneGeometry(.56, .35), new THREE.MeshBasicMaterial({ map: clock }), [0, 4.02, zb - .035], [0, 0, 0], false))
  // 网：十二股绳交叉打结
  const net = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0048, .0048, 1, 5), plain('#fbfbfb', .9, 0, { emissive: '#777', emissiveIntensity: .35 }), 12 * 7 * 2); net.castShadow = true; net.frustumCulled = false; g.add(net)
  const A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1), C = new THREE.Vector3()
  const knot = (v, l, n, sw, t) => { const k = l / 7, a = (n + (l % 2) * .5) / 12 * 6.283, puff = sw > 0 ? Math.sin(clamp(k * 1.1) * 3.14) * Math.exp(-sw * 5) * .07 : 0, whip = sw > 0 ? Math.exp(-sw * 3.2) * Math.sin(sw * 17) * k * k : 0, r = lerp(.2286, .135, Math.pow(k, .7)) + puff - Math.abs(whip) * .02; return v.set(Math.cos(a) * r + whip * .05, 3.045 - k * .44 * (1 + whip * -.55), Math.sin(a) * r + Math.sin(t * 1.3) * .004 * k + whip * .06) }
  return { group: g, led: top, clock, net(sw, t) { let i = 0; for (let l = 0; l < 7; l++) for (let n = 0; n < 12; n++) for (const d of [0, 1]) { knot(A, l, n, sw, t); knot(B, l + 1, n + (l % 2 ? d : -d), sw, t); C.copy(A).add(B).multiplyScalar(.5); const L = A.distanceTo(B); Q.setFromUnitVectors(UP, B.sub(A).normalize()); net.setMatrixAt(i++, M.compose(C, Q, S.set(1, L, 1))) } net.instanceMatrix.needsUpdate = true } }
}
export function basketball() {
  const t = board(1024, 512, c => { c.drawImage(tex('Leather038_c').image, 0, 0, 1024, 512); c.fillStyle = 'rgba(196,84,28,.62)'; c.fillRect(0, 0, 1024, 512); c.strokeStyle = '#140b07'; c.lineWidth = 11; c.beginPath(); c.moveTo(0, 256); c.lineTo(1024, 256); for (const x of [0, 512, 1024]) { c.moveTo(x, 0); c.lineTo(x, 512) } c.stroke(); for (const x of [256, 768]) { c.beginPath(); for (let a = 0; a <= 6.3; a += .05) c.lineTo(x + Math.cos(a) * 138, 256 + Math.sin(a) * 168); c.stroke() } })
  const n = tex('Leather038_n', [7, 4], false); return mesh(new THREE.SphereGeometry(.121, 48, 32), new THREE.MeshStandardMaterial({ map: t, normalMap: n, normalScale: new THREE.Vector2(1.6, 1.6), roughness: .62 }))
}

export function arena(style) { // style: key 漆面色、edge 边线色、home 主队城市、short 篮架上的字、seats 观众衣服颜色、led 看台灯带的字
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070c'); scene.fog = new THREE.Fog('#0a0f1a', 22, 70); const env = envFrom('IndoorEnvironmentHDRI007')
  const art = courtArt(style), mir = mirror(.5), wood = [WID + 3, LEN + 3].map(v => v / 1.35)
  const fm = mat('WoodFloor040', wood, { roughness: .42, normalScale: new THREE.Vector2(.25, .25), envMapIntensity: .25 }); fm.onBeforeCompile = s => { Object.assign(s.uniforms, { art: { value: art }, mir: { value: mir.texture }, res: { value: new THREE.Vector2(W, H) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vA;uniform sampler2D art,mir;uniform vec2 res;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vec3(1.12,.98,.80);vec4 pa=texture2D(art,vA);diffuseColor.rgb=mix(diffuseColor.rgb,pa.rgb/max(pa.a,.01)*(.5+.42*diffuseColor.g),pa.a);')
      .replace('#include <opaque_fragment>', `vec2 su=gl_FragCoord.xy/res;su.y=1.-su.y;su+=normal.xz*.004;float dist=length(vViewPosition),fres=.10+.75*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);vec3 rf=vec3(0.);float sp=.0055;for(int i=0;i<9;i++){float a=float(i)*2.4,q=sqrt(float(i)/9.);rf+=texture2D(mir,su+vec2(cos(a),sin(a)*2.2)*q*sp).rgb;}outgoingLight+=rf/9.*fres*.8;\n#include <opaque_fragment>`) }
  const floor = mesh(new THREE.PlaneGeometry(WID + 3, LEN + 3), fm, [0, 0, BASE + LEN / 2], [-Math.PI / 2, 0, 0]); floor.castShadow = false; scene.add(floor)
  scene.add(mesh(new THREE.PlaneGeometry(80, 80), plain('#0b0d12', .8), [0, -.02, 12], [-Math.PI / 2, 0, 0], false))
  const near = basket(style), far = basket(style); far.group.rotation.y = Math.PI; far.group.position.z = LEN + 2 * BASE; far.net(0, 0); scene.add(near.group, far.group)
  // 看台：四面台阶、观众、两层灯带
  const stepM = plain('#1d1418', .85), seats = [], midz = BASE + LEN / 2, stairs = []
  for (const [ax, d0, len] of [['z', LEN / 2 + 5.6, 34], ['x', WID / 2 + 3.4, 46]]) for (const sgn of [-1, 1]) for (let r = 0; r < 30; r++) {
    const up = r > 14 ? 2.6 : 0, d = d0 + r * .86 + (r > 14 ? 1 : 0), y = .25 + r * .4 + up, L = len + r * 1.5; stairs.push({ p: ax === 'z' ? [0, y / 2, midz + sgn * (d + .4)] : [sgn * (d + .4), y / 2, midz], s: ax === 'z' ? [L, y, .86] : [.86, y, L] })
    for (let u = -L / 2 + .3; u < L / 2; u += .58) { const n = seats.length + r * 7 + sgn * 3; if (Math.abs(((u + 60) % 9) - 4.5) > 4.05 || rnd(n * 1.37) > .955) { if (rnd(n) > .5) seats.push([0, -50, 0, 0]); continue } const j = (rnd(n) - .5) * .1; seats.push(ax === 'z' ? [u + j, y, midz + sgn * d, sgn < 0 ? 0 : Math.PI] : [sgn * d, y, midz + u + j, sgn < 0 ? Math.PI / 2 : -Math.PI / 2]) }
  }
  scene.add(many(new THREE.BoxGeometry(1, 1, 1), stepM, stairs)); const people = crowd(seats, fanSheet(style.seats)); scene.add(people)
  const ledArt = board(4096, 128), ledM = new THREE.MeshBasicMaterial({ map: ledArt }), ribbon = (w, h, p, ry) => { const o = mesh(new THREE.PlaneGeometry(w, h), ledM, p, [0, ry, 0], false); scene.add(o) }
  for (const sgn of [-1, 1]) { ribbon(38, .85, [0, 7.35, midz + sgn * (LEN / 2 + 5.6 + 13.3)], sgn < 0 ? 0 : Math.PI); ribbon(52, .85, [sgn * (WID / 2 + 3.4 + 13.3), 7.35, midz], -sgn * Math.PI / 2); ribbon(17, .82, [0, .43, midz + sgn * (LEN / 2 + 3.1)], sgn < 0 ? 0 : Math.PI); ribbon(24, .82, [sgn * (WID / 2 + 2.3), .43, midz], -sgn * Math.PI / 2) }
  // 场边摄影记者和地板座
  const front = []; for (let n = 0; n < 16; n++) { const x = (n - 7.5) * .74; if (Math.abs(x) > 1.4) front.push([x, -.05, BASE - 1.85, 0]) } for (const s of [-1, 1]) for (let n = 0; n < 30; n++) front.push([s * (WID / 2 + 1.75), .05, BASE + 1.6 + n * .62, -s * Math.PI / 2]); const vip = crowd(front, people.material.uniforms.sheet.value); vip.material.uniforms.dim.value = .5; vip.material.uniforms.blur.value = 1.9; scene.add(vip)
  // 顶棚：桁架、灯阵、光柱
  const truss = plain('#20242c', .6, .7), bars = [], lamps = []; for (let z = -29; z <= 34; z += 7) for (const y of [17, 18.2]) bars.push({ p: [0, y, z], s: [46, .12, .12] }); for (let x = -21; x <= 21; x += 7) for (const y of [17, 18.2]) bars.push({ p: [x, y, 3], s: [.12, .12, 64] }); for (let z = -29; z <= 34; z += 7) for (let x = -21; x < 21; x += 2.4) bars.push({ p: [x + 1.2, 17.6, z], s: [2.6, .07, .07], turn: [0, 0, (Math.round(x / 2.4) % 2 ? 1 : -1) * .46] }); scene.add(many(new THREE.BoxGeometry(1, 1, 1), truss, bars))
  for (const x of [-10.5, -7, 0, 7, 10.5]) for (let z = -24; z <= 30; z += 3.3) if (x || z < -6) lamps.push({ p: [x, 16.6, z], turn: [Math.PI / 2, 0, 0] }); scene.add(many(new THREE.CylinderGeometry(.34, .34, .1, 20), light('#eef4ff', 6), lamps.map(l => ({ p: l.p })))); lamps.forEach(({ p }) => scene.add(flare([p[0], p[1] - .1, p[2]], 2.6, '#bcd4ff', .5)))
  const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color('#9fc0ff') } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform vec3 tint;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.5);gl_FragColor=vec4(tint*e*pow(u.y,1.6)*.085,1.);}' })
  for (const [x, z, a, b] of [[-10, -3, .5, .16], [10, -3, -.5, .16], [-10, 7, .42, -.1], [10, 7, -.42, -.1], [-7, 15, .3, -.3], [7, 15, -.3, -.3]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.3, 2.7, 17, 32, 1, true).translate(0, -8.5, 0), beamM); c.position.set(x, 16.6, z); c.rotation.set(b, 0, a); scene.add(c) }
  // 吊顶大屏
  const cube = new THREE.Group(), screen = board(1280, 800), shell = plain('#10131a', .4, .7), sm = new THREE.MeshBasicMaterial({ map: screen }); cube.add(box(6.2, 4.3, 6.2, shell)); for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2; cube.add(mesh(new THREE.PlaneGeometry(5.8, 3.62), sm, [Math.sin(a) * 3.12, .1, Math.cos(a) * 3.12], [0, a, 0], false)) } cube.add(mesh(new THREE.CylinderGeometry(3.6, 3.6, .7, 64, 1, true), ledM, [0, -2.75, 0], [0, Math.PI, 0]), mesh(new THREE.TorusGeometry(2.6, .05, 8, 60), light('#7fc0ff', 3), [0, -3.24, 0], [Math.PI / 2, 0, 0], false), mesh(new THREE.TorusGeometry(1.2, .04, 8, 48), light('#ffffff', 2.5), [0, -3.24, 0], [Math.PI / 2, 0, 0], false), mesh(new THREE.CylinderGeometry(3.7, 3.4, .16, 48), shell, [0, -3.14, 0]), mesh(new THREE.CylinderGeometry(3.7, 3.7, .12, 48), shell, [0, -2.36, 0])); for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) cube.add(tube([x, 2, z], [x * .6, 8, z * .6], .035, truss)); cube.position.set(0, 10.4, midz); scene.add(cube)
  // 灯光：一盏带影子的主灯跟着人，四面补光
  const key = new THREE.SpotLight('#fff6e8', 900, 40, .34, .6, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .02; key.shadow.radius = 4; key.shadow.camera.near = 6; key.shadow.camera.far = 24; scene.add(key, key.target)
  const fill = new THREE.DirectionalLight('#cfe0ff', 1.15), rim = new THREE.DirectionalLight('#ffe2c0', 1.5); fill.position.set(-6, 9, 6); rim.position.set(3, 7, -9); scene.add(fill, rim, new THREE.HemisphereLight('#d9e6ff', '#8a5a30', .75))
  const cam = new THREE.PerspectiveCamera(50, W / H, .05, 120), ball = basketball(); scene.add(ball)
  const self = { scene, cam, near, far, ball, cube, screen, ledArt, people, vip, key, floor,
    shoot(t, target, focus, wild = .2, shiny = true) { // shiny=false：地板不反光，俯视时免得一地灯影
       scene.environment = env.texture; scene.environmentIntensity = .45; people.material.uniforms.t.value = vip.material.uniforms.t.value = t; people.material.uniforms.wild.value = vip.material.uniforms.wild.value = wild
      const led = self.led ?? style.led; ledArt.paint((c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, led[0]); q.addColorStop(1, led[1]); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '92px Anton'; c.textAlign = 'left'; const word = led[2] + '     ', L = c.measureText(word).width; for (let x = -((t * 130) % L); x < w; x += L) c.fillText(word, x, 98); c.fillStyle = 'rgba(0,0,0,.22)'; for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 1.5, h) })
      key.position.set(focus.x + 3.5, 15, focus.z + 3.5); key.target.position.copy(focus); key.target.updateMatrixWorld(); cam.lookAt(target); cam.updateMatrixWorld(); gl.shadowMap.needsUpdate = true; mir.shoot(scene, cam, target, shiny ? [floor] : scene.children.filter(o => o.visible)); gl.shadowMap.needsUpdate = !shiny; gl.render(scene, cam); return gl.domElement } }
  return self
}
