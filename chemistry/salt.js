// ملح الطعام: ينقل الطالب إلكترونًا من الصوديوم إلى الكلور، فيتجاذب الأيونان وتنمو البلورة، ثم يذوب الملح في الماء.
// المقياس: كل نانومتر = متر. المسافة بين أيونين متجاورين 0.282 نانومتر، وأنصاف الأقطار Na⁺ 0.102 وCl⁻ 0.181.
import * as THREE from 'three';
import { V, damp, clamp, lerp, ease, random, letter, glowMap, bubble } from '../lab/stage.js?v=10';

const A = .282, NA = 0x9a63d8, CL = 0x58c24f, GOLD = 0xffc04a, RED = 0xd42a1f, WHITE = 0xf4f1ea, rNa = .102, rCl = .181;
const HALF = 104.5 / 2 * Math.PI / 180, SITE = [V(-Math.sin(HALF), Math.cos(HALF), 0), V(Math.sin(HALF), Math.cos(HALF), 0)].map(v => v.multiplyScalar(.0958));
const SHELL = [V(1), V(-1), V(0, 1), V(0, -1), V(0, 0, 1), V(0, 0, -1)];
const Y = V(0, 1, 0), M = new THREE.Matrix4(), one = V(1, 1, 1), q0 = new THREE.Quaternion();

export async function load(lab) { return new Salt(lab); }

class Salt {
  constructor(lab) {
    this.lab = lab; this.group = new THREE.Group(); this.radius = .42; this.reach = 1.2; this.look = { build: [.12, .1], crystal: [.62, .42], water: [.5, .3] };
    this.views = [{ id: 'build', label: 'كوّنه' }, { id: 'crystal', label: 'البلورة' }, { id: 'water', label: 'ذوّبه' }];
    this.slider = { views: ['crystal'], label: 'باعد الأيونات', min: 0, max: 100, show: v => `${v}%`, bar: 'linear-gradient(90deg,#58c24f,#9a63d8)' }; this.slide = 0; this.open = 0;
    this.quiz = {
      kids: [{ view: 'crystal', tap: 'sodium' }, { view: 'crystal', choices: ['كرة', 'مكعب', 'هرم'], right: 1 }, { view: 'water', choices: ['اختفى', 'تفرّق في الماء', 'صار هواء'], right: 1 }],
      school: [{ view: 'crystal', tap: 'chloride' }, { view: 'crystal', choices: ['4', '6', '8'], right: 1 }, { view: 'water', choices: ['الأكسجين', 'الهيدروجين', 'كلاهما بالتساوي'], right: 0 }],
    };
    this.makePair(); this.makeLattice(); this.makeWater(); const self = this;
    this.parts = {
      sodium: { label: 'الصوديوم', r: .1, get edge() { return self.view === 'build' && !self.grown ? .048 : .03; }, at: v => self.spot('na', v) },
      chloride: { label: 'الكلور', r: .1, get edge() { return self.view === 'build' && !self.grown ? .048 : .03; }, at: v => self.spot('cl', v) },
      shell: { label: 'جزيئات الماء', r: .08, at: v => self.spot('shell', v) },
    };
  }
  spot(k, v) {
    if (this.view === 'build' && !this.grown) return k === 'shell' ? false : v.copy(this[k].p);
    if (this.view === 'water') { const i = this.marked; if (k === 'shell') { if (this.clock < 5) return false; const w = this.waters[i.cl * 6 + 2]; return v.copy(w.p).multiplyScalar(this.wet.scale.x); } return v.copy(this.salt[k === 'na' ? i.na : i.cl].p).multiplyScalar(this.wet.scale.x); }
    if (k === 'shell' || (this.view === 'build' && this.grownT < 3.2)) return false; const n = this.show[k]; return n ? v.copy(n.now).multiplyScalar(this.net.scale.x) : false;
  }

  /* ---------- انتقال الإلكترون ---------- */
  makePair() {
    const g = this.pair = new THREE.Group(); this.group.add(g); const ball = new THREE.SphereGeometry(1, 56, 36);
    const atom = (color, a, b, r, r2) => { const core = new THREE.Mesh(ball, new THREE.MeshPhysicalMaterial({ color, roughness: .28, clearcoat: 1, clearcoatRoughness: .12, emissive: color, emissiveIntensity: .08 })), skin = new THREE.Mesh(ball, bubble(color)), s1 = letter(a), s2 = letter(b); core.scale.setScalar(.046); skin.renderOrder = 4; s1.scale.setScalar(.085); s2.scale.setScalar(.1); g.add(core, skin, s1, s2); return { core, skin, s1, s2, p: V(), r, r2, now: r }; };
    this.na = atom(NA, 'Na', 'Na⁺', .186, rNa); this.cl = atom(CL, 'Cl', 'Cl⁻', .105, rCl);
    this.e = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(i ? .0072 : .012, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: GOLD, transparent: true, opacity: .85, depthWrite: false })); h.scale.setScalar(i ? .05 : .11); h.renderOrder = 3; m.add(h); g.add(m); return { m, p: V(), h }; });
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: GOLD, transparent: true, opacity: 0, depthWrite: false })); g.add(this.flash);
  }
  apart() { this.na.p.set(-.23, -.02, 0); this.cl.p.set(.25, -.02, 0); this.given = false; this.k = 0; this.since = 0; this.grown = false; this.pull = 0; this.pop = 0; this.held = false; this.want = null; this.pair.visible = true; this.net.visible = false; this.said = 0; }
  grab(ray) {
    if (this.view !== 'build' || this.given) return 0; const c = this.group.localToWorld(this.e[0].p.clone()), at = c.distanceTo(ray.origin), n = this.group.localToWorld(this.na.p.clone());
    // نمسك الإلكترون، أو ذرة الصوديوم كلها، فالطفل قد لا يصيب النقطة
    if (ray.distanceToPoint(c) > Math.max(.06 * this.lab.size, at * .05) && ray.distanceToPoint(n) > .13 * this.lab.size) return 0; this.held = true; this.want = this.e[0].p.clone(); return at;
  }
  drag(p, ray) { if (!this.held) return; this.want.copy(p); const c = this.group.localToWorld(this.cl.p.clone()); if (p.distanceTo(this.cl.p) < .15 || (ray.distanceToPoint(c) < .13 * this.lab.size && p.distanceTo(this.cl.p) < .5)) this.give(); }
  drop() { this.held = false; }
  give() {
    if (this.given) return; this.given = true; this.held = false; this.since = 0; this.pop = 1; const l = this.lab; l.buzz([20, 40, 30]); l.sound.chime([659, 988], .08); l.guide(''); l.tell('ions'); l.chip();
  }
  updatePair(dt, t) {
    const calm = this.lab.calm ? .2 : 1; if (this.given) this.since += dt; this.k = damp(this.k, this.given ? 1 : 0, 3.2, dt); const k = this.k;
    if (this.since > 1.5) { this.pull += dt * (.25 + this.pull * 5); const gap = this.cl.p.x - this.na.p.x, to = A, d = Math.min((gap - to), this.pull * dt * 2.4); if (gap > to + .001) { this.na.p.x += d * .5; this.cl.p.x -= d * .5; if (gap - d <= to + .001) { this.pop = 1; this.lab.buzz(40); this.lab.sound.tone(150, { to: 70, len: .3, vol: .18 }); this.lab.sound.chime([523, 784], .07); } } }
    for (const a of [this.na, this.cl]) {
      a.now = lerp(a.r, a.r2, k); const b = Math.sin(t * 1.4 + (a === this.na ? 0 : 2)) * .008 * calm * (1 - Math.min(1, this.pull)), p = a.p.clone().add(V(0, b, 0)); a.core.position.copy(p); a.skin.position.copy(p); a.s1.position.copy(p); a.s2.position.copy(p); a.skin.scale.setScalar(a.now * (this.glowing === (a === this.na ? 'sodium' : 'chloride') ? 1 + .035 * Math.sin(t * 5) : 1)); a.s1.material.opacity = clamp(1 - k * 2, 0, 1); a.s2.material.opacity = clamp(k * 2 - 1, 0, 1);
    }
    const E = this.e, na = this.na.p, cl = this.cl.p, a0 = t * .9 * calm, home = na.clone().add(V(Math.cos(a0 * .8) * .1 + .06, Math.sin(a0) * .13, .11));
    const seat = i => { const r = .8 * this.cl.now, tet = [V(1, 1, 1), V(-1, -1, 1), V(-1, 1, -1), V(1, -1, -1)][i >> 1].normalize(), w = V(0, 1, 0).cross(tet).normalize(); return cl.clone().add(tet.addScaledVector(w, (i % 2 ? .28 : -.28)).normalize().multiplyScalar(r).applyAxisAngle(Y, t * .35 * calm)); };
    for (let i = 1; i < 8; i++) { E[i].p.lerp(seat(i), 1 - Math.exp(-12 * dt)); E[i].m.position.copy(E[i].p); }
    const to = this.given ? seat(0) : this.held && this.want ? this.want : home; E[0].p.lerp(to, 1 - Math.exp(-(this.given ? 7 : this.held ? 24 : 5) * dt)); E[0].m.position.copy(E[0].p); const s = this.given ? lerp(1, .6, k) : 1 + .22 * Math.sin(t * 4); E[0].m.scale.setScalar(damp(E[0].m.scale.x, s, 8, dt));
    this.pop = Math.max(0, this.pop - dt * 1.3); this.flash.position.copy(cl).lerp(na, this.pull > 0 ? .5 : 0); this.flash.scale.setScalar(.4 + (1 - this.pop) * .8); this.flash.material.opacity = this.pop * .7;
    if (this.since > 5.2 && !this.grown) this.grow();
  }

  /* ---------- البلورة ---------- */
  makeLattice() {
    const g = this.net = new THREE.Group(); this.group.add(g); g.visible = false; this.ions = []; const n = 6, r = random(5);
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) { const at = V(x - 2.5, y - 2.5, z - 2.5).multiplyScalar(A), na = (x + y + z) % 2 === 0; this.ions.push({ at, na, now: at.clone(), x, y, z, from: V(r() - .5, r() - .5, r() - .5).setLength(2.6), d: Math.max(Math.abs(x - 2.5), Math.abs(y - 2.5), Math.abs(z - 2.5)) + r() * .9, s: r() * 99 }); }
    const at = (x, y, z) => this.ions[x * 36 + y * 6 + z]; this.edges = []; for (const i of this.ions) { if (i.x < 5) this.edges.push([i, at(i.x + 1, i.y, i.z)]); if (i.y < 5) this.edges.push([i, at(i.x, i.y + 1, i.z)]); if (i.z < 5) this.edges.push([i, at(i.x, i.y, i.z + 1)]); }
    const geo = new THREE.SphereGeometry(1, 28, 18), mat = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .26, clearcoat: .8, clearcoatRoughness: .15 });
    this.mNa = new THREE.InstancedMesh(geo, mat(NA), 108); this.mCl = new THREE.InstancedMesh(geo, mat(CL), 108); this.rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(.011, .011, 1, 6), new THREE.MeshStandardMaterial({ color: 0xf3e6cf, roughness: .5, transparent: true }), this.edges.length);
    this.near = this.ions[0]; for (const m of [this.mNa, this.mCl, this.rods]) { m.frustumCulled = false; g.add(m); } this.show = {}; this.grownT = 9;
  }
  grow() { this.grown = true; this.grownT = 0; this.net.visible = true; this.pair.visible = false; this.radius = .46; this.lab.tell('grow'); this.lab.chip(); this.lab.sound.chime([392, 494, 587, 784], .06); }
  updateLattice(dt, t) {
    const live = this.view === 'build'; this.grownT += dt; this.open = damp(this.open, live ? 0 : this.slide / 100, 6, dt); const o = this.open, f = 1 + o * 1.15; let a = 0, b = 0;
    // نختار للتسمية أيونين من الوجه القريب من المشاهد
    if (!(this.pickT > 0)) { this.pickT = 1.2; const e = this.net.worldToLocal(this.lab.camera.getWorldPosition(V())), best = { na: 1e9, cl: 1e9 }; for (const i of this.ions) { const k = i.na ? 'na' : 'cl', d = i.at.distanceTo(e) + (i.na ? 1 : -1) * .0 + Math.abs(i.y - (i.na ? 4 : 2)) * .25; if (d < best[k]) { best[k] = d; if (!(this.glowing && this.show[k])) this.show[k] = i; } } } this.pickT -= dt;
    for (const i of this.ions) {
      const k = live ? ease(clamp((this.grownT - i.d * .8) / 1.1, 0, 1)) : 1, w = .006 * (this.lab.calm ? .3 : 1); i.now.copy(i.at).multiplyScalar(f); if (k < 1) i.now.lerp(i.from, 1 - k); i.now.x += Math.sin(t * 5 + i.s) * w; i.now.y += Math.sin(t * 6 + i.s * 2) * w; i.now.z += Math.sin(t * 5.5 + i.s * 3) * w;
      const lit = this.glowing === (i.na ? 'sodium' : 'chloride') ? 1 + .09 * Math.sin(t * 5) : 1, r = (i.na ? rNa : rCl) * lerp(.97, .62, o) * lit * Math.min(1, k * 1.4 + .001); M.compose(i.now, q0, V(r, r, r)); if (i.na) this.mNa.setMatrixAt(a++, M); else this.mCl.setMatrixAt(b++, M);
    }
    this.rods.visible = o > .04; if (this.rods.visible) { this.rods.material.opacity = clamp(o * 4, 0, 1); const d = V(), c = V(), q = new THREE.Quaternion(); this.edges.forEach(([i, j], n) => { d.subVectors(j.now, i.now); const L = d.length(); this.rods.setMatrixAt(n, M.compose(c.addVectors(i.now, j.now).multiplyScalar(.5), q.setFromUnitVectors(Y, d.divideScalar(L)), V(1, L, 1))); }); this.rods.instanceMatrix.needsUpdate = true; }
    this.mNa.instanceMatrix.needsUpdate = this.mCl.instanceMatrix.needsUpdate = true;
  }
  onSlide(v, user) { this.slide = v; this.radius = lerp(.42, .72, v / 100); if (user && v > 60 && !this.said && !this.lab.quiz) { this.said = 1; this.lab.tell('six'); } }

  /* ---------- الذوبان ---------- */
  makeWater() {
    const g = this.wet = new THREE.Group(); this.group.add(g); g.visible = false; g.scale.setScalar(.3); const r = this.rnd = random(21); this.salt = []; this.waters = [];
    for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) for (let z = 0; z < 4; z++) this.salt.push({ at: V(x - 1.5, y - .5, z - 1.5).multiplyScalar(A), na: (x + y + z) % 2 === 0, p: V(), s: r() * 99, order: 0 });
    const order = [...this.salt].sort((a, b) => b.at.length() + (b.at.y > 0 ? .1 : 0) - a.at.length() - (a.at.y > 0 ? .1 : 0)); order.forEach((s, i) => { s.t0 = 2.2 + i * .62; const a = i * 2.39996, y = 1 - 2 * (i + .5) / order.length; s.dir = V(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)).multiplyScalar(.55 + .45 * ((i * 7) % 5) / 4); });
    this.salt.forEach((s, i) => { const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); for (let k = 0; k < 6; k++) { const free = V(r() - .5, r() - .5, r() - .5).setLength(.95 + r() * .75), dir = SHELL[k].clone().applyQuaternion(turn); this.waters.push({ i, k, dir, free, p: free.clone(), q: new THREE.Quaternion().random(), ax: V(r() - .5, r() - .5, r() - .5).normalize(), s: r() * 99, roll: r() * 6 }); } });
    const ball = new THREE.SphereGeometry(1, 28, 18), mat = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .28, clearcoat: .7, clearcoatRoughness: .15 }), N = this.waters.length;
    this.wNa = new THREE.InstancedMesh(ball, mat(NA), 16); this.wCl = new THREE.InstancedMesh(ball, mat(CL), 16); this.wO = new THREE.InstancedMesh(new THREE.SphereGeometry(.074, 18, 12), new THREE.MeshStandardMaterial({ color: RED, roughness: .3 }), N); this.wH = new THREE.InstancedMesh(new THREE.SphereGeometry(.047, 14, 10), new THREE.MeshStandardMaterial({ color: WHITE, roughness: .3 }), N * 2);
    for (const m of [this.wNa, this.wCl, this.wO, this.wH]) { m.frustumCulled = false; g.add(m); } const first = (na, n) => this.salt.indexOf(order.filter(s => s.na === na)[n]); this.marked = { na: first(true, 1), cl: first(false, 0) }; this.clock = 0;
  }
  soak() { this.clock = 0; for (const s of this.salt) s.p.copy(s.at); for (const w of this.waters) w.p.copy(w.free); this.radius = .5; }
  updateWater(dt, t) {
    this.clock += dt; const R = this.lab.ar ? 2.6 : 1.75, c = this.clock, calm = this.lab.calm ? .3 : 1, to = V(), out = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(); let a = 0, b = 0;
    this.radius = damp(this.radius, c > 8 ? .66 : .5, 1, dt);
    this.salt.forEach(s => {
      s.k = clamp((c - s.t0) / 9, 0, 1); s.go = clamp((c - s.t0 + 2) / 2, 0, 1); const e = 1 - (1 - s.k) ** 2; to.copy(s.at).lerp(out.copy(s.dir).multiplyScalar(R), e); const w = lerp(.006, .09, e) * calm; to.x += Math.sin(t * lerp(5, .7, e) + s.s) * w; to.y += Math.sin(t * lerp(6, .6, e) + s.s * 2) * w; to.z += Math.sin(t * lerp(5, .8, e) + s.s * 3) * w; s.p.lerp(to, 1 - Math.exp(-6 * dt));
      const r = (s.na ? rNa : rCl) * .95 * (this.glowing === (s.na ? 'sodium' : 'chloride') ? 1 + .1 * Math.sin(t * 5) : 1); M.compose(s.p, q0, V(r, r, r)); if (s.na) this.wNa.setMatrixAt(a++, M); else this.wCl.setMatrixAt(b++, M);
    });
    this.waters.forEach((w, n) => {
      const s = this.salt[w.i], g = ease(s.go) * clamp((s.k * 9 - w.k * .16) + s.go, 0, 1), L = s.na ? .24 : .315; w.g = g;
      out.copy(w.free).applyAxisAngle(w.ax, t * .16 * calm + w.s); to.copy(w.dir).applyAxisAngle(Y, t * .25 * calm * s.k).multiplyScalar(L); const d = to.clone().normalize(); to.add(s.p); if (g < 1) { if (s.k <= .02) { const push = s.at.clone().normalize(); to.addScaledVector(push, .25); } to.lerp(out, 1 - g); }
      w.p.lerp(to, 1 - Math.exp(-5 * dt)); if (this.glowing === 'shell' && w.i === this.marked.cl) w.p.addScaledVector(d, .004 * Math.sin(t * 6));
      // الأكسجين السالب نحو الصوديوم، والهيدروجين الموجب نحو الكلوريد
      if (s.na) q.setFromUnitVectors(Y, d); else { q.setFromUnitVectors(SITE[0].clone().normalize(), d.negate()); } q2.setFromAxisAngle(d, w.roll + t * .3 * calm); q.premultiply(q2); if (g < .5) q.setFromAxisAngle(w.ax, t * .8 * calm + w.s); w.q.slerp(q, 1 - Math.exp(-4 * dt));
      this.wO.setMatrixAt(n, M.compose(w.p, w.q, one)); for (const h of [0, 1]) this.wH.setMatrixAt(n * 2 + h, M.compose(to.copy(SITE[h]).applyQuaternion(w.q).add(w.p), w.q, one));
    });
    for (const m of [this.wNa, this.wCl, this.wO, this.wH]) m.instanceMatrix.needsUpdate = true;
  }

  /* ---------- ما يطلبه المحرّك ---------- */
  setView(v, idle) {
    this.view = v; this.held = false; this.net.scale.setScalar(.3); this.wet.visible = v === 'water'; this.pair.visible = v === 'build'; this.net.visible = v === 'crystal'; this.grown = false; this.pickT = 0;
    if (idle) { this.pair.visible = false; this.net.visible = true; this.grown = true; this.grownT = 9; this.slide = this.open = 0; this.radius = .44; return ''; }
    if (v === 'build') { this.apart(); this.radius = .44; for (const e of this.e) e.p.set(0, 0, 0); return 'intro'; }
    if (v === 'crystal') { this.slide = 0; this.said = 0; this.onSlide(0, false); return 'crystal'; }
    this.soak(); return 'water';
  }
  quizzed(q) { if (q.view === 'water') this.clock = 12; }
  guide(v, level) { return { build: this.given ? '' : level === 'kids' ? 'اسحب النقطة الذهبية الكبيرة من الصوديوم إلى الكلور' : 'اسحب الإلكترون الذهبي من الصوديوم إلى الكلور', crystal: 'حرّك الشريط لترى داخل البلورة', water: '' }[v]; }
  placed(v) { return { build: this.given ? 'grow' : 'intro', crystal: 'crystal', water: 'water' }[v]; }
  chip(level, size, ar) {
    const x = size * (this.view === 'build' && !this.grown ? 1000 : 300), big = ar ? `مكبّر ${x >= 950 ? `${(x / 1000).toFixed(1).replace('.0', '')} مليار`.replace(/^1 /, '') : `${Math.round(x / 10) * 10} مليون`} مرة` : 'نموذج مبسّط، بألوان للتوضيح';
    return [{ build: this.grown ? 'بلورة ملح الطعام NaCl' : this.given ? 'أيونان متجاذبان' : 'كوّن ملح الطعام', crystal: 'بلورة ملح الطعام NaCl', water: 'الملح يذوب في الماء' }[this.view], big];
  }
  focus(k) { this.glowing = k; }
  inAR(on) { for (const a of [this.na, this.cl]) a.skin.material.uniforms.ar.value = +on; if (this.view === 'build') { this.apart(); this.radius = .44; } }
  update(dt, t) { if (this.view === 'water') return this.updateWater(dt, t); if (this.view === 'build' && !this.grown) return this.updatePair(dt, t); this.updateLattice(dt, t); }
}
