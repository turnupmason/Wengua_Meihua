// 三维布景的底子：渲染器、实拍材质、倒影、烟火粒子、穿球衣的人。画面只由时间决定。
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export { THREE }
export const W = 1080, H = 1920
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const clamp = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k, ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }
export const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
gl.setSize(W, H); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.localClippingEnabled = true

const files = new THREE.TextureLoader(), pending = [], cache = {}
export const ready = () => Promise.all(pending)
export function tex(name, repeat = [1, 1], srgb = true) {
  const key = name + repeat + srgb; if (cache[key]) return cache[key]
  let done; pending.push(new Promise((ok, no) => { done = ok; cache[key] = files.load(`/models/tex/${name}.jpg`, ok, null, () => no(new Error('缺材质 ' + name))) }))
  const t = cache[key]; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t
}
// 实拍材质：颜色、凹凸、粗糙度三张一套
export const mat = (name, repeat, more = {}) => new THREE.MeshStandardMaterial({ map: tex(name + '_c', repeat), normalMap: tex(name + '_n', repeat, false), roughnessMap: tex(name + '_r', repeat, false), ...more })
export const plain = (color, roughness = .6, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more })
export const light = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: true })
export function board(w, h, paint, { srgb = true } = {}) { // 用二维画布画的贴图：标线、字、屏幕
  const el = Object.assign(document.createElement('canvas'), { width: w, height: h }), t = new THREE.CanvasTexture(el); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  t.paint = f => { const c = el.getContext('2d'); f(c, w, h); t.needsUpdate = true }; if (paint) t.paint(paint); return t
}
export const mesh = (geo, m, p = [0, 0, 0], turn = [0, 0, 0], cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...turn); o.castShadow = o.receiveShadow = cast; return o }
export const box = (w, h, d, m, p, turn, cast) => mesh(new THREE.BoxGeometry(w, h, d), m, p, turn, cast)
export const tube = (a, b, r, m, seg = 10) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o }
export const many = (geo, m, list) => { const o = new THREE.InstancedMesh(geo, m, list.length), d = new THREE.Object3D(); list.forEach(({ p, turn = [0, 0, 0], s = [1, 1, 1], color }, n) => { d.position.set(...p); d.rotation.set(...turn); d.scale.set(...s); d.updateMatrix(); o.setMatrixAt(n, d.matrix); if (color) o.setColorAt(n, new THREE.Color(color)) }); o.castShadow = o.receiveShadow = true; return o }
const pm = new THREE.PMREMGenerator(gl)
export const envFrom = name => { let t; pending.push(new Promise(ok => files.load(`/models/tex/${name}.jpg`, x => { x.mapping = THREE.EquirectangularReflectionMapping; x.colorSpace = THREE.SRGBColorSpace; t.texture = pm.fromEquirectangular(x).texture; ok() }))); return t = {} }

// 倒影：把镜头翻到水平面下再拍一遍，地面和水面按屏幕位置取用
export function mirror(scale = .5) {
  const rt = new THREE.WebGLRenderTarget(W * scale, H * scale, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(), up = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -.005)]
  return { texture: rt.texture, shoot(scene, from, target, hide) { cam.copy(from); cam.position.y *= -1; cam.up.set(0, 1, 0); cam.lookAt(target.x, -target.y, target.z); const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false); gl.clippingPlanes = up; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null); gl.clippingPlanes = []; hide.forEach((o, n) => o.visible = was[n]) } }
}

// ---------- 烟火：每团是一张正对镜头的片，用噪声侵蚀出火舌和烟 ----------
const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+17.;a*=.5;}return s;}`
export { NOISE }
export const noiseTex = (() => { const N = 256, d = new Uint8Array(N * N * 4), v = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), r = (a, b) => rnd((a % p + p) % p + ((b % p + p) % p) * 57.3 + s * 131.7); return lerp(lerp(r(i, j), r(i + 1, j), u), lerp(r(i, j + 1), r(i + 1, j + 1), u), w) }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) { let a = .5, k = 0; for (let o = 0; o < 5; o++) { const p = 4 << o; k += a * v(x / N * p, y / N * p, p, c + o * 7); a *= .5 } d[(y * N + x) * 4 + c] = clamp(k * 1.03) * 255 }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t })()
export class Puffs { // add({p,size,life 0–1,seed,heat 0–1,alpha})：life 决定被噪声吃掉多少，heat 决定是火还是烟
  constructor(max = 400, { smoke = '#3a3836', lit = '#ffb37a' } = {}) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)); this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.max = max; this.list = []
    g.setAttribute('ipos', this.pa = new THREE.InstancedBufferAttribute(this.a, 4)); g.setAttribute('idat', this.pb = new THREE.InstancedBufferAttribute(this.b, 4))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { smoke: { value: new THREE.Color(smoke) }, lit: { value: new THREE.Color(lit) }, glow: { value: 0 }, nz: { value: noiseTex } },
      vertexShader: `attribute vec4 ipos,idat;varying vec2 q;varying vec4 d;void main(){q=position.xy;d=idat;float r=idat.y*6.28+idat.x*.5;vec2 c=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy;vec4 v=viewMatrix*vec4(ipos.xyz,1.);v.xy+=c*ipos.w;q=position.xy;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 q;varying vec4 d;uniform vec3 smoke,lit;uniform float glow;uniform sampler2D nz;
        void main(){float r=length(q);if(r>1.)discard;float life=d.x,seed=d.y*91.7;vec2 p=q*.19+seed;float w=texture2D(nz,p+life*.08).g;vec2 pw=p*1.6+w*.16-vec2(0.,life*.16);float n=texture2D(nz,pw).r;
        float e=texture2D(nz,pw+vec2(.018,.026)).r;float body=(1.-r*r)*1.25+n*1.1-.75;float a=smoothstep(life*.55,life*.55+.42,body)*d.w*smoothstep(1.,.75,r);if(a<.004)discard;
        float heat=clamp(d.z*(1.35-life*.9)*(.35+body*1.05)-(1.-n)*.32,0.,1.);
        vec3 fire=vec3(3.3,1.0,.18)*smoothstep(.05,.55,heat)+vec3(1.5,1.35,.7)*smoothstep(.5,.95,heat);float shade=.55+(n-e)*3.2;
        vec3 sm=smoke*shade+lit*glow*(.35+shade*.5)*(1.-life);vec3 col=mix(sm,fire,smoothstep(.03,.3,heat));float aa=a*mix(.92,.62,smoothstep(.2,.8,heat));gl_FragColor=vec4(col*aa,aa);#include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`.replace(';#include <tone', ';\n#include <tone') }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10
  }
  start() { this.list.length = 0 }
  add(p) { if (this.list.length < this.max && p.life > 0 && p.life < 1 && p.alpha !== 0) this.list.push(p) }
  end(cam) { // 远的先画
    const c = cam.position; for (const p of this.list) p.far = (p.p[0] - c.x) ** 2 + (p.p[1] - c.y) ** 2 + (p.p[2] - c.z) ** 2; this.list.sort((a, b) => b.far - a.far)
    this.list.forEach(({ p, size, life, seed, heat = 0, alpha = 1 }, n) => { this.a.set([...p, size], n * 4); this.b.set([life, seed, heat, alpha], n * 4) }); this.pa.needsUpdate = this.pb.needsUpdate = true; this.mesh.geometry.instanceCount = this.list.length
  }
  blast([x, y, z], age, s, seed) { // 一次爆炸：火球翻滚、碎焰外抛、黑烟上升
    if (age < 0 || age > 5) return 0
    for (let n = 0; n < 26; n++) { const a = rnd(seed + n) * 6.28, e = rnd(seed + n + 40), born = rnd(seed + n + 9) * .12, dur = 1 + rnd(seed + n + 70) * 2.2, life = (age - born) / dur, d = s * (.25 + e * .8) * (1 - Math.exp(-Math.max(0, age - born) * 5)); this.add({ p: [x + Math.cos(a) * d, y + s * .2 + e * s * .8 * (1 - Math.exp(-age * 4)) + age * s * .5, z + Math.sin(a) * d], size: s * (.35 + .75 * (1 - Math.exp(-Math.max(0, age - born) * 3.2))), life, seed: rnd(seed + n * 3), heat: clamp(.98 - life * 1.9) * (.62 + rnd(seed + n * 11) * .38), alpha: 1 }) }
    for (let n = 0; n < 9; n++) { const a = rnd(seed + n + 200) * 6.28, v = s * (2.5 + rnd(seed + n + 210) * 3), up = s * (3 + rnd(seed + n + 220) * 4); for (let k = 0; k < 6; k++) { const q = age - k * .008, life = q / .75; if (q > 0) this.add({ p: [x + Math.cos(a) * v * q, y + up * q - 4.9 * q * q, z + Math.sin(a) * v * q], size: s * .085 * (1 - k * .13), life, seed: rnd(seed + n + k), heat: 1.2 - life, alpha: 1 }) } }
    return Math.exp(-age * 3.2)
  }
  fire([x, y, z], t, s, seed, k = 1) { // 一直烧着
    for (let n = 0; n < 16; n++) { const life = (t * (.3 + rnd(seed + n) * .22) + rnd(seed + n * 7)) % 1; this.add({ p: [x + (rnd(seed + n * 5) - .5) * s * 1.1 + life * life * s * 1.6, y + life * s * 4.2, z + (rnd(seed + n * 9) - .5) * s * .6], size: s * (.45 + life * 1.5), life: .06 + life * .92, seed: rnd(seed + n * 3 + Math.floor(t * .3 + rnd(seed + n * 7))), heat: clamp(1.25 - life * 2.6), alpha: k * Math.min(1, life * 8) }) }
  }
}
export const glowTex = board(128, 128, c => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.18, 'rgba(255,255,255,.55)'); q.addColorStop(.5, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128) })
// 飘扬的旗：布面顶点随时间起伏；image 是画好的旗面
export function cloth3d(image, w, h) {
  const map = new THREE.CanvasTexture(image); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const geo = new THREE.PlaneGeometry(w, h, 48, 28).translate(w / 2, 0, 0), P = geo.attributes.position, base = P.array.slice(), o = mesh(geo, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .72 }))
  o.wave = (t, k = 1) => { for (let n = 0; n < P.count; n++) { const x = base[n * 3] / w, y = base[n * 3 + 1] / h, a = x * 7.2 - t * 5.2 + y * 1.1; P.setXYZ(n, base[n * 3] * (1 - .05 * k), base[n * 3 + 1] - x * x * h * .07 + Math.sin(a * .8) * x * h * .03 * k, (Math.sin(a) * .085 + Math.sin(a * 1.9 + 1.3 + y * 2) * .028) * w * k * Math.min(1, x * 2.4)) } P.needsUpdate = true; geo.computeVertexNormals() }
  return o
}
export const flare = (p, size, color, k = 1) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); o.position.set(...p); o.scale.setScalar(size); return o }

// ---------- 球员：真人比例的身体，衣服从身体外形长出来，边缘和滚边在着色器里裁 ----------
export let man
export const loadPlayer = () => loadPlayer.once ??= (async () => {
  man = await new GLTFLoader().loadAsync('/models/player.glb'); man.scene.updateMatrixWorld(true)
  // 原模型是健美身材，把手臂和脖子收细成球员的线条
  const at = n => man.scene.getObjectByName(n).getWorldPosition(new THREE.Vector3()), P = man.scene.getObjectByName('SuperHero_Male').geometry.attributes.position, bones = ['upperarm_l', 'lowerarm_l', 'hand_l'].map(at)
  for (let n = 0; n < P.count; n++) { const x = Math.abs(P.getX(n)), y = P.getY(n); if (y < 1.2) continue; const [a, b, c] = bones; if (x > a.x + .02 && x < c.x + .02) { const [p, q] = x < b.x ? [a, b] : [b, c], k = clamp((x - p.x) / (q.x - p.x)), cy = lerp(p.y, q.y, k), cz = lerp(p.z, q.z, k), f = 1 - .2 * ease((x - a.x - .02) / .09) * (1 - ease((x - c.x + .07) / .07)); P.setY(n, cy + (y - cy) * f); P.setZ(n, cz + (P.getZ(n) - cz) * f) } }
})()
function cloth(src, rounds, offset) { // 把身体磨平再往外撑，得到布料的形状
  const P = src.attributes.position, N = P.count, ids = new Map(), of = new Int32Array(N), pts = []
  for (let n = 0; n < N; n++) { const k = [P.getX(n), P.getY(n), P.getZ(n)].map(v => Math.round(v * 2e4)).join(); if (!ids.has(k)) { ids.set(k, pts.length); pts.push([P.getX(n), P.getY(n), P.getZ(n)]) } of[n] = ids.get(k) }
  const near = pts.map(() => new Set()), I = src.index.array; for (let n = 0; n < I.length; n += 3) for (let a = 0; a < 3; a++) { near[of[I[n + a]]].add(of[I[n + (a + 1) % 3]]); near[of[I[n + (a + 1) % 3]]].add(of[I[n + a]]) }
  let cur = pts.map(p => [...p]); for (let r = 0; r < rounds; r++) cur = cur.map((p, n) => { const q = [0, 0, 0]; for (const m of near[n]) for (let a = 0; a < 3; a++) q[a] += cur[m][a] / near[n].size; return p.map((v, a) => v * .45 + q[a] * .55) })
  const nor = cur.map(() => new THREE.Vector3()), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let n = 0; n < I.length; n += 3) { const [a, b, c] = [0, 1, 2].map(k => of[I[n + k]]); A.set(...cur[a]); B.set(...cur[b]).sub(A); C.set(...cur[c]).sub(A); B.cross(C); nor[a].add(B); nor[b].add(B); nor[c].add(B) } nor.forEach(v => v.normalize())
  // 磨平后会缩进身体里：量出每点差多少，把差值也磨匀，再撑出去
  let out = pts.map((p, n) => Math.max(0, (p[0] - cur[n][0]) * nor[n].x + (p[1] - cur[n][1]) * nor[n].y + (p[2] - cur[n][2]) * nor[n].z)); for (let r = 0; r < 6; r++) out = out.map((v, n) => { let q = 0; for (const m of near[n]) q = Math.max(q, out[m] * .93); return Math.max(v, q) }); for (let r = 0; r < 8; r++) out = out.map((v, n) => { let q = 0; for (const m of near[n]) q += out[m] / near[n].size; return (v + q) / 2 })
  const g = src.clone(), pos = new Float32Array(N * 3), no = new Float32Array(N * 3); for (let n = 0; n < N; n++) { const k = of[n], o = offset(...cur[k], nor[k]) + out[k]; pos.set([cur[k][0] + nor[k].x * o, cur[k][1] + nor[k].y * o * .5, cur[k][2] + nor[k].z * o], n * 3); no.set([nor[k].x, nor[k].y, nor[k].z], n * 3) }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('rest', src.attributes.position); return g
}
function tailor(m, cut) { // cut：片元代码，按站立姿势的坐标 r 决定留哪块布、什么颜色
  m.side = THREE.DoubleSide; m.customProgramCacheKey = () => cut; m.onBeforeCompile = s => { if (m.userData.art) s.uniforms.art = { value: m.userData.art }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;varying vec3 vR,vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;vO=normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR,vO;uniform sampler2D art;${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>\nvec3 r=vR;${cut}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n#ifdef FOLDS\n{vec2 fp=vec2(vR.x*9.+vR.z*6.+vR.y*2.5*sign(vR.x),vR.y*2.6-abs(vR.x)*2.);float e=.08;float f0=fbm(fp),fx=fbm(fp+vec2(e,0.))-f0,fy=fbm(fp+vec2(0.,e))-f0;normal=normalize(normal+FOLDS*vec3(fx,fy,0.)/e*.2);vec2 w=vec2(vR.x+vR.z,vR.y)*900.;normal=normalize(normal+vec3(sin(w.x),sin(w.y),0.)*.035);}\n#endif\n#ifdef HAIRY\n{vec2 hp=vR.xz*260.+vR.y*210.;float a=fbm(hp),b=fbm(hp+vec2(.6,0.)),c=fbm(hp+vec2(0.,.6));normal=normalize(normal+vec3(b-a,c-a,0.)*1.1);}\n#endif`) }
}
function wear(body, geo, m, cut) {
  tailor(m, cut); const o = new THREE.SkinnedMesh(geo, m); o.bind(body.skeleton, body.bindMatrix); o.receiveShadow = true; /* 影子由身体来投：裁掉的布在影子里还在 */ o.frustumCulled = false; body.parent.add(o); return o
}
const col = x => { const k = new THREE.Color(x); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})` }
const shirtArt = (num, name, word, text) => board(1024, 512, c => { c.fillStyle = '#000'; c.clearRect(0, 0, 1024, 512); c.fillStyle = text; c.textAlign = 'center'; c.font = '205px Anton'; c.fillText(num, 256, 375); c.font = '66px Anton'; c.fillText(word, 256, 168); c.font = '275px Anton'; c.fillText(num, 768, 390); c.font = `${Math.min(72, 700 / Math.max(6, name.length))}px Anton`; c.fillText(name, 768, 122) })
const clothMat = art => { const m = plain('#fff', .78, 0); m.defines = { ...m.defines, FOLDS: '1.' }; m.userData.art = art; return m }
const shirtCut = (main, trim) => `
    float ax=abs(r.x);float arm=length(vec2((ax-.262)/.098,(r.y-1.44)/.155))-1.;float neck=length(vec2(r.x/.088,(r.y-1.60)/(r.z>0.?.125:.055)))-1.;
    if(r.y<.93||arm<0.&&ax>.13||ax>.25||neck<0.||r.y>1.62)discard;
    vec3 c=${col(main)};float side=smoothstep(.135,.140,ax)*step(r.y,1.3)*smoothstep(.10,.095,abs(r.z));c=mix(c,${col(trim)},side);
    if(arm<.14||neck<.15)c=${col(trim)};else if(arm<.2||neck<.22)c=vec3(.92);
    vec2 uv=vec2((r.x*(vO.z>0.?1.:-1.)/.42+.5)*.5+(vO.z>0.?0.:.5),(r.y-1.02)/.5);if(uv.y>0.&&uv.y<1.&&ax<.2){vec4 k=texture2D(art,uv);c=mix(c,k.rgb/max(k.a,.001),k.a);}diffuseColor.rgb=c;`
const shapes = {}
const topShape = g => shapes.top ??= cloth(g, 26, (x, y) => .02 + .016 * clamp((1.2 - y) / .25))
// 挂在衣架上的球衣：同一件衣服压扁，肩线挂平
export function hanging({ num, name = '', main, trim, text = '#fff', word = '' }) {
  const src = topShape(man.scene.getObjectByName('SuperHero_Male').geometry); shapes.hung ??= (() => { const g = src.clone(); g.setAttribute('rest', src.attributes.position); const p = src.attributes.position.clone(); for (let n = 0; n < p.count; n++) { const x = p.getX(n), y = p.getY(n); p.setXYZ(n, x * (1 + .16 * clamp((1.3 - y) / .4)), y - 1.27, p.getZ(n) * .42 + .012 * Math.sin(x * 34) * clamp((1.45 - y) / .3)) } g.setAttribute('position', p); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g })()
  const m = clothMat(shirtArt(num, name, word, text)); tailor(m, shirtCut(main, trim).replaceAll('neck=', 'neck=').trim()); const base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('vR=position;', 'vR=rest;') }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => 'hung' + key
  const o = new THREE.Mesh(shapes.hung, m); o.receiveShadow = true; o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); return o
}

