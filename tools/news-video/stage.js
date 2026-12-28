// 三维布景的底子：渲染器、实拍材质、倒影、烟火粒子、穿球衣的人。画面只由时间决定。
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js'

export { THREE }
export const W = 1080, H = 1920
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const clamp = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k, ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }
export const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
gl.setSize(W, H); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false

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
  return { texture: rt.texture, shoot(scene, from, target, hide) { cam.copy(from); cam.position.y *= -1; cam.up.set(0, 1, 0); cam.lookAt(target.x, -target.y, target.z); hide.forEach(o => o.visible = false); gl.clippingPlanes = up; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null); gl.clippingPlanes = []; hide.forEach(o => o.visible = true) } }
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
let man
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
// 十二种虚构长相：脸宽、下巴、鼻宽、鼻高、颧骨、额头、头长 + 发型、胡子、肤色、身高、手臂粗细、配件
const F = (wide, jaw, nose, nosez, cheek, brow, long) => ({ wide, jaw, nose, nosez, cheek, brow, long })
export const LOOKS = [
  { face: F(1, .96, 1.25, .002, .003, 0, 1), skin: '#cb9c7e', hair: 'curls', hc: '#1a110c', beard: .35, tall: 1.0, arm: .84, band: 1 },
  { face: F(.93, .88, .92, .009, -.002, .003, 1.05), skin: '#f6d6bd', hair: 'swept', hc: '#4a2f1a', beard: .25, tall: 1.06, arm: .76 },
  { face: F(1.07, 1.12, 1.45, -.002, .005, .002, .97), skin: '#a0735a', hair: 'locs', hc: '#120c09', beard: 1, tall: 1.03, arm: .94, sleeve: 1 },
  { face: F(.96, 1.04, 1.05, .006, .001, .004, 1.04), skin: '#f2cdb0', hair: 'crop', hc: '#8a6236', beard: .6, tall: 1.1, arm: .82 },
  { face: F(.95, .9, 1.3, .001, .006, -.001, 1.02), skin: '#a06c4c', hair: 'fade', hc: '#15100d', beard: 0, tall: .98, arm: .8, sleeve: 2 },
  { face: F(1.04, 1.08, 1.35, .003, 0, .005, 1), skin: '#8d6048', hair: 'bald', hc: '#120c09', beard: 1, tall: 1.05, arm: .98 },
  { face: F(1.02, .94, 1.1, .004, .004, 0, .98), skin: '#e2b08a', hair: 'bun', hc: '#2a1a10', beard: .8, tall: 1.02, arm: .86, band: 1 },
  { face: F(.98, 1, 1.5, 0, .004, .002, 1.03), skin: '#845a44', hair: 'afro', hc: '#17100c', beard: .2, tall: 1.0, arm: .8 },
  { face: F(1.05, 1.02, .95, .005, .002, .003, .99), skin: '#efc3a2', hair: 'crop', hc: '#241812', beard: 1, tall: 1.04, arm: .92 },
  { face: F(.92, .92, 1.2, .003, .003, .001, 1.06), skin: '#94623f', hair: 'locs', hc: '#3a2414', beard: 0, tall: 1.07, arm: .76, band: 1 },
]
function sculpt(geo, L) { // 按长相推动头部顶点；眼睛、眉毛、皮肤、头发走同一套，才对得上
  const g = geo.clone(), P = g.attributes.position = geo.attributes.position.clone(), f = L.face, bell = (v, c, w) => Math.exp(-(((v - c) / w) ** 2))
  for (let n = 0; n < P.count; n++) {
    let x = P.getX(n), y = P.getY(n), z = P.getZ(n); const ax = Math.abs(x)
    if (y > 1.5 && ax < .16) { const up = ease((y - 1.55) / .07), front = clamp((z - .02) / .06), jaw = bell(y, 1.615, .035) * up
      x *= lerp(1, f.wide, up) * lerp(1, f.jaw, jaw) * lerp(1, f.nose, bell(y, 1.665, .014) * bell(ax, .0, .024) * front); x += Math.sign(x) * f.cheek * bell(y, 1.672, .018) * bell(ax, .05, .02) * front
      z += f.nosez * bell(y, 1.672, .017) * bell(ax, 0, .013) * front + f.brow * bell(y, 1.722, .014) * front + (f.jaw - 1) * .05 * bell(y, 1.605, .02) * front; y = lerp(y, 1.6 + (y - 1.6) * f.long, up) }
    P.setXYZ(n, x, y, z)
  }
  return g
}
const HAIR = { // 发型：[往外撑多少, 哪里算头发（line 以上留）, 起伏]
  crop: (x, y, z) => .006 + .010 * clamp((y - 1.74) / .05), fade: (x, y) => .002 + .030 * ease((y - 1.765) / .03), curls: (x, y) => .010 + .022 * clamp((y - 1.70) / .08), afro: (x, y) => .052 * ease((y - 1.66) / .06), swept: (x, y, z) => .008 + .026 * clamp((y - 1.75) / .04) * clamp((z + .08) / .12), locs: () => .010, bun: () => .007, bald: () => .0012,
}
export function player({ num, name = '', main, trim, text = '#fff', look = 0, shoe = '#f4f4f4', word = '' }) {
  const L = LOOKS[look % LOOKS.length], { skin } = L, hair = L.hc
  const rig = cloneRig(man.scene); let body; rig.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.name === 'SuperHero_Male') body = o; if (o.name === 'Eyebrows') o.material = plain(hair, .9, 0, { map: null, alphaMap: null }) })
  rig.scale.setScalar(L.tall); rig.traverse(o => { if (o.isMesh && o !== body) o.geometry = sculpt(o.geometry, L) })
  const g = body.geometry, bm = body.material = body.material.clone(); bm.color.set(skin).multiplyScalar(1.45); bm.roughnessMap = bm.metalnessMap = null; bm.roughness = .68; bm.metalness = 0
  topShape(g); shapes.short ??= cloth(g, 26, (x, y) => .02 + .05 * clamp((.95 - y) / .42)); shapes.shoe ??= cloth(g, 14, (x, y, z) => y < .05 ? .02 : .014); shapes.sock ??= cloth(g, 3, () => .005); 
  // 皮肤用捏过脸的身体；手臂粗细也在这里调
  const own = sculpt(g, L), P = own.attributes.position; for (let n = 0; n < P.count; n++) { const x = Math.abs(P.getX(n)), y = P.getY(n); if (y > 1.25 && x > .24 && x < .66) { const f = 1 + (L.arm / .84 - 1) * ease((x - .24) / .08) * (1 - ease((x - .58) / .08)); P.setY(n, 1.452 + (y - 1.452) * f); P.setZ(n, -.045 + (P.getZ(n) + .045) * f) } }; body.geometry = own
  const wig = cloth(own, L.hair === 'afro' ? 3 : 1, HAIR[L.hair])
  bm.customProgramCacheKey = () => 'skin' + look % LOOKS.length; bm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>\nfloat ax=abs(vR.x);if(ax<.35&&(vR.y<.115||vR.y>.6&&vR.y<1.05||vR.y>=1.05&&vR.y<1.4&&ax<.15))discard;
      {vec3 r=vR;float ay=abs(r.x);float jawl=smoothstep(1.672,1.652,r.y+.35*max(0.,.05-r.z)*0.)*smoothstep(1.575,1.60,r.y)*smoothstep(-.01,.03,r.z);float side=smoothstep(.045,.062,ay)*smoothstep(1.70,1.68,r.y)*smoothstep(1.6,1.62,r.y)*smoothstep(-.005,.015,r.z);float lip=1.-smoothstep(.006,.011,abs(r.y-1.6375))*1.;lip*=1.-smoothstep(.022,.03,ay);float stub=max(jawl*(1.-lip),side)*${(L.beard * .85).toFixed(2)};float nb=h2(floor(r.xy*1500.)+floor(r.z*1500.));diffuseColor.rgb=mix(diffuseColor.rgb,${col(hair)},clamp(stub*(.55+.6*nb),0.,.92));
      ${L.sleeve ? `if(r.x*${L.sleeve === 1 ? '1.' : '-1.'}>.33&&abs(r.x)<.68)diffuseColor.rgb=${L.sleeve === 1 ? 'vec3(.02)' : 'vec3(.9)'};` : ''}}`) }
  const art = shirtArt(num, name, word, text), fabric = () => clothMat(art)
  wear(body, shapes.top, fabric(), shirtCut(main, trim))
  wear(body, shapes.short, fabric(), `
    if(r.y>1.0||r.y<.53||abs(r.x)>.33)discard;vec3 c=${col(main)};float side=smoothstep(.115,.12,abs(r.x))*smoothstep(.055,.05,abs(r.z));c=mix(c,${col(trim)},side*step(r.y,.97));if(r.y<.55||r.y>.965)c=${col(trim)};else if(r.y<.558)c=vec3(.92);diffuseColor.rgb=c;`)
  wear(body, shapes.sock, plain('#f2f2f2', .95), `if(r.y>.27||r.y<.06||abs(r.x)>.4)discard;if(r.y>.245&&r.y<.255)diffuseColor.rgb=${col(main)};diffuseColor.rgb*=.93+.07*sin(r.y*900.);`)
  wear(body, shapes.shoe, plain('#fff', .5), `
    if(r.y>.125+.02*sin(r.z*30.)||abs(r.x)>.4)discard;vec3 c=${col(shoe)};float sole=.032+.01*smoothstep(.0,.2,r.z);if(r.y<sole)c=vec3(.95);if(r.y<.010)c=${col(trim)};
    if(r.y>sole){float sw=r.y-.05-r.z*.22;if(sw>0.&&sw<.018)c=${col(main)};if(r.z>.03&&abs(vO.x)<.45&&fract(r.z*48.)<.42)c=mix(c,${col(main)},.85);if(r.y>.112)c=${col(trim)};}diffuseColor.rgb=c;`)
  const hm = plain(hair, .82), tight = L.hair === 'bald' || L.hair === 'fade' || L.hair === 'crop'; hm.defines = { ...hm.defines, HAIRY: '1.' }
  wear(body, wig, hm, `float back=smoothstep(.0,-.06,r.z);float line=${L.hair === 'afro' ? '1.742' : '1.748'}-.075*back+.02*smoothstep(.055,.075,abs(r.x))*step(0.,r.z)-.03*smoothstep(.05,.0,r.z)*step(0.,r.z);float hn=h2(floor(r.xz*1100.)+floor(r.y*1100.));float fd=clamp((r.y-line)/${L.hair === 'fade' ? '.045' : L.hair === 'bald' ? '.4' : '.012'},0.,1.);if(r.y<line||hn>fd*1.25${L.hair === 'bald' ? '*.5' : ''})discard;diffuseColor.rgb*=.8+.5*fbm(r.xz*${tight ? '520' : '300'}.+r.y*280.);`)
  if (L.beard >= 1) { const bg = cloth(own, 1, (x, y, z) => .004 + .012 * clamp((1.64 - y) / .04) * clamp(z / .06)); wear(body, bg, plain(hair, .9), `float ay=abs(r.x);float cheek=smoothstep(.02,.065,ay);float topl=mix(1.628,1.69,cheek);float mus=step(abs(r.y-1.6495),.0045)*step(ay,.032);float hn=h2(floor(r.xy*1300.)+floor(r.z*1300.));if((r.y>topl-.012*hn&&mus<.5)||r.y<1.578+.01*hn||r.z<.0)discard;diffuseColor.rgb*=.5+1.3*fbm(r.xy*420.+r.z*300.);`) }
  if (L.band) wear(body, cloth(own, 1, () => .011 + (L.hair === 'curls' ? .012 : 0)), plain('#f5f5f5', .95), `if(r.y<1.742-.02*smoothstep(.02,-.06,r.z)||r.y>1.772-.02*smoothstep(.02,-.06,r.z))discard;diffuseColor.rgb*=.9+.1*sin(r.y*1800.);`)
  if (L.hair === 'locs' || L.hair === 'bun') { // 脏辫一根根挂在头骨上；丸子头是一团
    const head = rig.getObjectByName('Head'), inv = head.matrixWorld.clone().invert(); man.scene.updateMatrixWorld(true); inv.copy(man.scene.getObjectByName('Head').matrixWorld).invert(); const holder = new THREE.Group(); holder.applyMatrix4(inv); head.add(holder); const hmat = plain(hair, .85)
    if (L.hair === 'bun') { const b = mesh(new THREE.IcosahedronGeometry(.045, 5), hmat, [0, 1.8, -.095]); const q = b.geometry.attributes.position; for (let n = 0; n < q.count; n++) { const k = 1 + .1 * Math.sin(q.getX(n) * 260 + q.getY(n) * 190); q.setXYZ(n, q.getX(n) * k, q.getY(n) * k, q.getZ(n) * k) } b.geometry.computeVertexNormals(); holder.add(b) }
    else for (let n = 0; n < 74; n++) { const a = lerp(-2.45, 2.45, rnd(n + 3)) + Math.PI, ring = rnd(n + 60), top = 1.79 - ring * .055, rad = .03 + ring * .062, x0 = Math.sin(a) * rad * L.face.wide, z0 = Math.cos(a) * rad - .012, len = .1 + rnd(n + 9) * .09, pts = [new THREE.Vector3(x0, top, z0), new THREE.Vector3(x0 * 1.35, top - .012, z0 * 1.3), new THREE.Vector3(x0 * (1.42 + rnd(n) * .15), top - len * .5, z0 * 1.42 - .008), new THREE.Vector3(x0 * 1.38, top - len, z0 * 1.4 - .012)]; const o = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .0062, 6), hmat); holder.add(o) }
  }
  const mixer = new THREE.AnimationMixer(rig), acts = Object.fromEntries(man.animations.map(a => [a.name, mixer.clipAction(a)])), bone = n => rig.getObjectByName(n), v = new THREE.Vector3(), w = new THREE.Vector3(), root = new THREE.Group(); root.add(rig)
  // 手指自然弯曲，动作数据里手指是绷直的
  const curl = []; for (const s of ['l', 'r']) for (const f of ['index', 'middle', 'ring', 'pinky']) for (const k of ['01', '02', '03']) { const b = bone(`${f}_${k}_${s}`); if (b) curl.push([b, b.quaternion.clone(), f, k]) }
  // 手臂：给定手腕位置、指尖方向、手心朝向，反推大臂和小臂；身体仍用真人动作
  const V3 = () => new THREE.Vector3(), basis = (d, nrm) => { const a = d.clone().normalize(), b = nrm.clone().addScaledVector(a, -nrm.dot(a)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b))) }
  rig.updateMatrixWorld(true); const arm = {}; for (const [s, x] of [['l', 1], ['r', -1]]) { const [u, f, h] = ['upperarm_', 'lowerarm_', 'hand_'].map(n => bone(n + s)), [pu, pf, ph, pm] = [u, f, h, bone('middle_01_' + s)].map(b => b.getWorldPosition(V3())), hinge = new THREE.Vector3(0, -x, 0), keep = (b, d, nrm) => basis(d, nrm).invert().multiply(b.getWorldQuaternion(new THREE.Quaternion())); arm[s] = { u, f, h, q0: u.quaternion.clone(), d0: pf.clone().sub(pu).normalize().applyQuaternion(u.getWorldQuaternion(new THREE.Quaternion()).invert()), L1: pu.distanceTo(pf), L2: pf.distanceTo(ph), ku: keep(u, pf.clone().sub(pu), hinge), kf: keep(f, ph.clone().sub(pf), hinge), kh: keep(h, pm.clone().sub(ph), new THREE.Vector3(0, -1, 0)), x } }
  function reach(s, wrist, fingers, palm, pole, k) { // k：1 全听我的，0 用动作数据
    const A = arm[s], S = A.u.getWorldPosition(V3()), D = wrist.clone().sub(S), l = Math.min(D.length(), (A.L1 + A.L2) * .985), dir = D.normalize(), c = (A.L1 ** 2 + l * l - A.L2 ** 2) / (2 * A.L1 * l), bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), E = S.clone().addScaledVector(dir, A.L1 * c).addScaledVector(bend, A.L1 * Math.sqrt(Math.max(0, 1 - c * c))), T = S.clone().addScaledVector(dir, l), d1 = E.clone().sub(S).normalize(), d2 = T.clone().sub(E).normalize(), nrm = d1.clone().cross(d2); if (nrm.lengthSq() < 1e-5) nrm.copy(d1).cross(bend.clone().negate()); nrm.normalize()
    const palmHinge = fingers.clone().cross(palm).multiplyScalar(1).normalize(), mid = nrm.clone().lerp(palmHinge.dot(nrm) < 0 ? palmHinge.negate() : palmHinge, .35).normalize()
    // 大臂尽量不拧，免得肩膀鼓包；拧转交给小臂
    const qu = A.u.parent.getWorldQuaternion(new THREE.Quaternion()).multiply(A.q0), arc = new THREE.Quaternion().setFromUnitVectors(A.d0.clone().applyQuaternion(qu), d1).multiply(qu)
    for (const [b, q] of [[A.u, arc.slerp(basis(d1, nrm).multiply(A.ku), .3)], [A.f, basis(d2, mid).multiply(A.kf)], [A.h, basis(fingers, palm).multiply(A.kh)]]) { const p = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q); b.quaternion.slerp(p, k); b.updateMatrixWorld(true) }
  }
  // 投篮：球在身体前的路线（前、上、右，单位米，从两肩中点量起），两只手跟着球走
  const PATH = [[.2, .36, -.36, .02], [.6, .36, -.40, .05], [.84, .27, .02, .08], [1.0, .20, .29, .10], [1.18, .36, .60, .10], [9, .36, .60, .10]]
  const start = {}
  return { root, rig, body, bone, pose(clip, time, grip = .3) { for (const [n, a] of Object.entries(acts)) n === clip ? a.play() : a.stop(); mixer.setTime(time); const q = new THREE.Quaternion(); for (const [b, q0, f, k] of curl) b.quaternion.copy(q0).multiply(q.setFromAxisAngle(w.set(0, 0, 1), grip * (k === '01' ? .7 : 1))); root.updateMatrixWorld(true) },
    // 站到 (x,z)、面朝 turn；动作自带的起始位移先扣掉
    shoot(time, x, z, turn, OUT = 1.18) { this.place('jump', Math.min(time, 2.25), x, z, turn, time < OUT ? .32 : .16)
      const T = L.tall, F3 = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), U = new THREE.Vector3(0, 1, 0), R = F3.clone().cross(U), S0 = bone('upperarm_l').getWorldPosition(V3()).add(bone('upperarm_r').getWorldPosition(w)).multiplyScalar(.5), mix = (a, b, c) => V3().addScaledVector(F3, a).addScaledVector(U, b).addScaledVector(R, c), n = PATH.findIndex((q, i) => PATH[i + 1][0] > time), a = PATH[Math.max(0, n)], b = PATH[Math.max(0, n) + 1], q = ease((time - a[0]) / (b[0] - a[0])), [pf, pu, pr] = [1, 2, 3].map(i => lerp(a[i], b[i], q) * T), C = S0.clone().add(mix(pf, pu, pr))
      const up = ease((time - .62) / .3), gone = ease((time - OUT) / .14), drop = ease((time - 1.6) / .35), hold = (wristAt, fingers, palm) => wristAt.clone().addScaledVector(palm.clone().normalize(), -(.121 + .022) * T).addScaledVector(fingers.clone().normalize(), -.1 * T)
      // 右手：托在球后下方；出手后手臂伸直、手腕下压，最后从身侧放下
      const side = (x, k) => mix(lerp(.1, .14, k) * T, -.5 * T, x * .3 * T), down = mix(.2, -1, 0), rf = mix(lerp(.75, -.12, up), lerp(-.25, 1, up), 0).lerp(mix(.86, -.5, 0), gone).lerp(down, drop), rp = mix(lerp(.25, .85, up), .5, lerp(-.6, -.05, up)).lerp(mix(-.4, -.9, 0), gone).lerp(mix(0, 0, -1), drop), via = d => mix(.22 * Math.sin(d * Math.PI) * T, 0, 0)
      const rw = hold(C, rf, rp).lerp(S0.clone().add(mix(.27 * T, .63 * T, .15 * T)), gone).lerp(S0.clone().add(side(1, 0)), drop).add(via(drop))
      reach('r', rw, rf, rp, mix(lerp(lerp(-.2, .55, up), -.6, drop), lerp(-1, -.3, drop), lerp(.7, .28, up)), 1)
      // 左手：扶在球侧面，出手后停一下再放下
      const ld = ease((time - 1.4) / .4), lf = mix(lerp(.8, .15, up), lerp(-.2, 1, up), 0).lerp(down, ld), lp = mix(.05, 0, 1), lw = hold(C, lf, lp).lerp(S0.clone().add(mix(.30 * T, .36 * T, -.17 * T)), gone).lerp(S0.clone().add(side(-1, 0)), ld).add(via(ld))
      reach('l', lw, lf, lp, mix(lerp(lerp(-.2, .35, up), -.6, ld), lerp(-1, -.3, ld), -.55), 1); root.updateMatrixWorld(true); return C },
    // 庆祝：双臂举起，跟着节拍往上蹦
    cheer(t, x, z, turn, hop = .16) { this.place('free', 1.2 + .1 * Math.sin(t * 2), x, z, turn, .18); const T = L.tall, b = Math.abs(Math.sin(t * 5)); root.position.y = b * hop; root.updateMatrixWorld(true); const F3 = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), U = new THREE.Vector3(0, 1, 0), R = F3.clone().cross(U)
      for (const [s, d] of [['r', 1], ['l', -1]]) { const S = bone('upperarm_' + s).getWorldPosition(V3()), tilt = .12 * Math.sin(t * 5 + d); reach(s, S.clone().addScaledVector(U, (.46 + .05 * b) * T).addScaledVector(R, (d * .17 + tilt * .4) * T).addScaledVector(F3, .1 * T), U.clone().addScaledVector(R, d * .15), F3, R.clone().multiplyScalar(d).addScaledVector(F3, -.2), 1) } root.updateMatrixWorld(true) },
    place(clip, time, x, z, turn, grip) { root.position.set(0, 0, 0); root.rotation.y = 0; rig.position.set(0, 0, 0); const o = start[clip] ??= (this.pose(clip, 0), this.at('pelvis')); rig.position.set(-o.x, 0, -o.z); root.position.set(x, 0, z); root.rotation.y = turn; this.pose(clip, time, grip) },
    at: n => bone(n).getWorldPosition(new THREE.Vector3()), hands() { return bone('middle_01_l').getWorldPosition(v.clone()).add(bone('middle_01_r').getWorldPosition(w)).multiplyScalar(.5) } }
}
// 挂在衣架上的球衣：同一件衣服压扁，肩线挂平
export function hanging({ num, name = '', main, trim, text = '#fff', word = '' }) {
  const src = topShape(man.scene.getObjectByName('SuperHero_Male').geometry); shapes.hung ??= (() => { const g = src.clone(); g.setAttribute('rest', src.attributes.position); const p = src.attributes.position.clone(); for (let n = 0; n < p.count; n++) { const x = p.getX(n), y = p.getY(n); p.setXYZ(n, x * (1 + .16 * clamp((1.3 - y) / .4)), y - 1.27, p.getZ(n) * .42 + .012 * Math.sin(x * 34) * clamp((1.45 - y) / .3)) } g.setAttribute('position', p); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g })()
  const m = clothMat(shirtArt(num, name, word, text)); tailor(m, shirtCut(main, trim).replaceAll('neck=', 'neck=').trim()); const base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('vR=position;', 'vR=rest;') }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => 'hung' + key
  const o = new THREE.Mesh(shapes.hung, m); o.receiveShadow = true; o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); return o
}
export const clips = () => man.animations
