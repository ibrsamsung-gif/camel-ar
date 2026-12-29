// المشاهد الحية خلف الشرائح: عوالم الصفحة الرئيسية نفسها، ومشهد «كم يرتفع الجمل». كل الأماكن بوحدات المسرح 1600×900
import * as THREE from 'three';
import { makeSpace } from '../home/space.js?v=1';
import { loadAnimal } from '../animal.js?v=31';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils, ease = k => k * k * (3 - 2 * k);
export const EXP = [12742000, 2.15, 2e-5, 2.8e-10].map(Math.log10);
const METRE = 230, GROUND = 790;                       // كما في talk.css

export class Worlds {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.cam = new THREE.PerspectiveCamera(34, 1, .02, 400); this.list = []; this.yaw = [0, 0, 0, 0]; this.spin = [0, 0, 0, 0];
    this.s = 0; this.tween = null; this.at = { x: 500, y: 455, r: 325 }; this.to = { ...this.at }; this.mode = 'world'; this.time = 0; this.k = 1; this.ox = this.oy = 0; this.tgt = new THREE.Vector3();
    this.veil = this.makeVeil();
  }
  size(k, x, y) { this.k = k; this.ox = x; this.oy = y; this.renderer.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.old = null; if (this.flat) this.frame(); }
  async load(onReady) {
    const warm = async w => { try { await this.renderer.compileAsync(w.scene, w.cam || this.cam); } catch { /* يُجهَّز عند أول رسم */ } };
    const add = async (i, make) => { try { const w = await make(); await warm(w); this.list[i] = w; if (i === this.want) this.go(i); } catch (e) { console.warn('world', i, e); } };
    await add(0, () => makeSpace(() => {})); onReady();
    try { await this.makeGuess(); await warm(this.flat); } catch (e) { console.warn('guess', e); }
    await add(1, () => import('../home/desert.js?v=11').then(m => m.makeDesert(this.renderer)));
    await add(2, () => import('../home/small.js?v=1').then(m => m.makeCell()));
    await add(3, () => import('../home/small.js?v=1').then(m => m.makeMolecule(this.renderer)));
    this.done = true;
  }
  go(i, now) { this.want = i; if (!this.list[i]) return; const n = Math.abs(i - this.s); if (now || !n) { this.s = i; this.tween = null; } else this.tween = { from: this.s, to: i, t: 0, d: 1 + .8 * n }; }
  place(x, y, r) { this.to = { x, y, r }; }

  /* ---------- العوالم الأربعة ---------- */
  aim(w, i, d, dt) {
    const W = innerWidth, h = innerHeight, x = this.ox + this.at.x * this.k, y = this.oy + this.at.y * this.k, R = this.at.r * this.k, c = this.cam, T = this.tgt;
    const tan = Math.tan(c.fov * Math.PI / 360), base = h / 2 * w.fit * (w.orbit ? 1.62 : 1) / (R * tan), into = clamp(d, 0, 1), out = clamp(-d, 0, 1);
    const dist = base * Math.exp(Math.log(w.dive) * ease(into) + Math.log(2.6) * ease(out)), pitch = w.lift + (w.high || .25) * ease(out), a = w.orbit ? w.yaw - this.yaw[i] - .5 * out : 0;
    T.copy(w.target).lerp(w.aim, ease(into)); if (!w.orbit) w.spin(w.yaw + this.yaw[i] + .9 * out - .6 * into);
    c.position.set(Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)).multiplyScalar(dist).add(T); if (w.orbit) c.position.y = Math.max(.35, c.position.y); c.lookAt(T);
    c.setViewOffset(W, h, W / 2 - x, h / 2 - y, W, h); c.updateMatrixWorld(true); w.dist = dist; w.update(dt, this.time, c, this.renderer.getPixelRatio()); w.scene.updateMatrixWorld(true);
  }
  makeVeil() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, r: { value: 0 }, c: { value: new THREE.Vector2(.5, .5) }, asp: { value: 1 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform float r,asp;uniform vec2 c;void main(){vec2 p=(u-c)*vec2(1.,1./asp);float g=atan(p.y,p.x),l=length(p)+.012*sin(g*5.+r*6.)+.009*sin(g*9.-r*8.);gl_FragColor=vec4(texture2D(a,u).rgb,smoothstep(r-.34,r+.03,l));}' });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene(); q.frustumCulled = false; scene.add(q); return { scene, m, cam: new THREE.Camera() };
  }
  draw(dt) {
    const L = this.list, R = this.renderer; let lo = Math.floor(this.s), hi = Math.min(3, lo + 1); while (lo > 0 && !L[lo]) lo--; while (hi < 3 && !L[hi]) hi++; if (!L[lo]) return;
    const f = hi > lo && L[hi] ? (this.s - lo) / (hi - lo) : 0, k = smoothstep(f, .2, .86);
    if (k < 1) { this.aim(L[lo], lo, f, dt); R.render(L[lo].scene, this.cam); }
    if (k <= 0) return;
    const u = this.veil.m.uniforms;
    if (k < 1) { const v = R.getDrawingBufferSize(new THREE.Vector2()); if (!this.old) { u.a.value?.dispose(); u.a.value = new THREE.FramebufferTexture(v.x, v.y); this.old = v; } R.copyFramebufferToTexture(u.a.value); }
    this.aim(L[hi], hi, f - 1, dt); R.render(L[hi].scene, this.cam);
    if (k < 1) { u.asp.value = innerWidth / innerHeight; u.c.value.set((this.ox + this.at.x * this.k) / innerWidth, 1 - (this.oy + this.at.y * this.k) / innerHeight); u.r.value = k * 1.6; R.autoClear = false; R.render(this.veil.scene, this.veil.cam); R.autoClear = true; }
  }

  /* ---------- كم يرتفع الجمل: إسقاط متعامد، فالقياس على الشاشة صحيح ---------- */
  async makeGuess() {
    const cfg = await (await fetch('animals/camel/animal.json?v=31')).json(), pet = await loadAnimal('camel', cfg), scene = new THREE.Scene(); scene.background = new THREE.Color('#fff3df');
    scene.add(new THREE.HemisphereLight('#fff6e8', '#c79a6c', 1.5)); const sun = new THREE.DirectionalLight('#fff0da', 3.2); sun.position.set(-3, 5, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 20 }); sun.target.position.set(0, 1, 0); scene.add(sun, sun.target, pet.root); this.sun = sun;
    this.flat = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40), pet }; this.hide(); this.frame();
  }
  // المبدأ (0،0) عند الأرض أسفل x = 400 على المسرح
  frame() { const c = this.flat.cam, m = METRE * this.k, x0 = this.ox + 400 * this.k, y0 = this.oy + GROUND * this.k; c.left = -x0 / m; c.right = (innerWidth - x0) / m; c.top = y0 / m; c.bottom = -(innerHeight - y0) / m; c.position.set(0, 0, 12); c.updateProjectionMatrix(); }
  hide() { const p = this.flat?.pet; if (!p) return; p.halt?.(); p.goal = null; p.root.position.set(-6.5, 0, 0); p.root.rotation.y = Math.PI / 2; p.root.visible = false; this.sun.target.position.x = 0; }
  enter(done) {
    const p = this.flat?.pet; if (!p) { done(); return; } this.hide(); p.root.visible = true; const x = -this.ox / (METRE * this.k) - 400 / METRE - 2; p.root.position.x = x; this.walk = { x, t: 0, done };
  }
  stand() { const p = this.flat?.pet; if (!p) return; this.walk = null; p.root.visible = true; p.root.position.set(-.1, 0, 0); p.root.rotation.y = Math.PI / 2; p.halt?.(); p.goal = null; }
  drawGuess(dt) {
    const { scene, cam, pet } = this.flat, eye = new THREE.Vector3(3, 1.4, 5);
    if (this.walk) { const w = this.walk; if (!w.t) pet.walkTo(new THREE.Vector3(-.1, 0, 0)); w.t += dt; if (Math.abs(pet.root.position.x + .1) < .12 || w.t > 9) { this.stand(); w.done(); } }
    pet.update(dt, eye); this.renderer.render(scene, cam);
  }

  step(dt) {
    this.time += dt; if (this.mode === 'off') return;
    if (this.mode === 'guess') { if (this.flat) this.drawGuess(dt); return; }
    if (this.tween) { const t = this.tween; t.t += dt / t.d; const k = Math.min(1, t.t), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; this.s = lerp(t.from, t.to, e); if (k >= 1) this.tween = null; }
    for (const a of ['x', 'y', 'r']) this.at[a] = damp(this.at[a], this.to[a], 3, dt);
    for (let i = 0; i < 4; i++) { this.yaw[i] += this.spin[i] * dt; this.spin[i] = damp(this.spin[i], 0, 3, dt); }
    this.draw(dt);
  }
}
