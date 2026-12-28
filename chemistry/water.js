// جزيء الماء: يبنيه الطالب من ثلاث ذرات، ثم يرى مئة جزيء في الثلج والماء والبخار.
// المقياس: كل نانومتر = متر، أي تكبير مليار مرة. الأبعاد من القياسات: الرابطة 0.0958 نانومتر، والزاوية 104.5 درجة.
import * as THREE from 'three';
import { V, damp, clamp, lerp, ease, random, letter, glowMap } from '../lab/stage.js?v=11';

const OH = .0958, HALF = 104.5 / 2 * Math.PI / 180, RED = 0xd42a1f, WHITE = 0xf4f1ea, GOLD = 0xffc04a;
const SITE = [V(-Math.sin(HALF), Math.cos(HALF), 0).multiplyScalar(OH), V(Math.sin(HALF), Math.cos(HALF), 0).multiplyScalar(OH)];
const LONE = [V(0, -.55, .8).normalize(), V(0, -.55, -.8).normalize()];
const rO = .125, rH = .088, SMOOTH = .045;                  // حدود السحابة الإلكترونية (أصغر قليلًا من نصف قطر فان دير فالس لتظهر الذرات)

// السحابة: سطح واحد أملس يلتف حول الذرات القريبة. كل رأس يُدفع من مركز ذرته حتى يبلغ السطح
const cloudMaterial = atoms => i => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { atoms, me: { value: i }, solo: { value: 0 }, ar: { value: 0 } },
  vertexShader: `uniform vec4 atoms[3];uniform int me;varying vec3 P;varying vec3 W;
    float sm(float a,float b){float h=max(${SMOOTH}-abs(a-b),0.)/${SMOOTH};return min(a,b)-h*h*${SMOOTH}*.25;}
    float sd(vec3 p){return sm(sm(distance(p,atoms[0].xyz)-atoms[0].w,distance(p,atoms[1].xyz)-atoms[1].w),distance(p,atoms[2].xyz)-atoms[2].w);}
    void main(){vec3 c=me==0?atoms[0].xyz:me==1?atoms[1].xyz:atoms[2].xyz;vec3 d=normalize(position);float t=.02;for(int i=0;i<18;i++)t+=max(0.,-sd(c+d*t));
    P=c+d*t;W=(modelMatrix*vec4(P,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
  fragmentShader: `uniform vec4 atoms[3];uniform int me;uniform float solo,ar;uniform mat4 modelMatrix;varying vec3 P;varying vec3 W;
    float sm(float a,float b){float h=max(${SMOOTH}-abs(a-b),0.)/${SMOOTH};return min(a,b)-h*h*${SMOOTH}*.25;}
    float da(int i,vec3 p){return i==0?distance(p,atoms[0].xyz)-atoms[0].w:i==1?distance(p,atoms[1].xyz)-atoms[1].w:distance(p,atoms[2].xyz)-atoms[2].w;}
    float sd(vec3 p){return sm(sm(da(0,p),da(1,p)),da(2,p));}
    void main(){float a=da(0,P),b=min(da(1,P),da(2,P));
      if(solo<.5){float m=da(me,P);if(me==0&&b<m)discard;if(me==1&&(a<m||da(2,P)<m))discard;if(me==2&&(a<m||da(1,P)<m))discard;}
      vec2 e=vec2(.002,0.);vec3 n=normalize(vec3(sd(P+e.xyy)-sd(P-e.xyy),sd(P+e.yxy)-sd(P-e.yxy),sd(P+e.yyx)-sd(P-e.yyx)));
      n=normalize((modelMatrix*vec4(n,0.)).xyz);vec3 v=normalize(cameraPosition-W);float f=pow(1.-abs(dot(n,v)),2.2);
      vec3 col=mix(vec3(.95,.2,.13),vec3(.86,.93,1.),smoothstep(-.03,.03,a-b));col=mix(col,mix(vec3(.8,.1,.05),vec3(.36,.62,.9),smoothstep(-.03,.03,a-b)),ar);vec3 r=reflect(-v,n);
      float s=pow(max(0.,dot(r,normalize(vec3(-.45,.8,.45)))),60.)+.35*smoothstep(.93,.97,dot(r,normalize(vec3(.75,.35,.55))));
      float al=clamp(.10+.1*ar+.78*f+s,0.,1.);gl_FragColor=linearToOutputTexel(vec4(col*(.55+.75*f)+s,al));}`,
});

export async function load(lab) { return new Water(lab); }

class Water {
  constructor(lab) {
    this.lab = lab; this.group = new THREE.Group(); this.radius = .34; this.reach = 1; this.start = 1; this.look = { build: [.2, .08], states: [.1, .07] };
    this.views = [{ id: 'build', label: 'ابنِه' }, { id: 'states', label: 'ثلج وماء وبخار' }];
    this.slider = { views: ['states'], label: 'الحرارة', min: -30, max: 130, show: v => `${v}°` }; this.slide = -15;
    this.quiz = {
      kids: [{ view: 'build', tap: 'oxygen' }, { view: 'build', choices: ['واحدة', 'اثنتان', 'ثلاث'], right: 1 }, { view: 'states', choices: ['الثلج', 'الماء السائل', 'البخار'], right: 2 }],
      school: [{ view: 'build', tap: 'oxygen' }, { view: 'build', choices: ['تساهمية', 'أيونية', 'مغناطيسية'], right: 0 }, { view: 'states', choices: ['لأنه أبرد', 'لأن كثافته أقل', 'لأنه أصلب'], right: 1 }],
    };
    this.makeAtoms(); this.makeSwarm();
    const on = () => this.view === 'build', self = this;
    this.parts = {
      oxygen: { label: 'الأكسجين', r: .1, edge: .05, at: v => on() && v.copy(self.O.p) },
      hydrogen: { label: 'الهيدروجين', r: .07, edge: .032, at: v => on() && v.copy(self.H[1].p) },
      bond: { label: 'الرابطة', r: .02, at: v => on() && self.H[0].k > .9 && v.copy(self.O.p).lerp(self.H[0].p, .56) },
    };
  }

  /* ---------- ثلاث ذرات ---------- */
  makeAtoms() {
    const g = this.mol = new THREE.Group(); this.group.add(g); const ball = new THREE.SphereGeometry(1, 48, 32);
    const core = (r, color, t, ink) => { const m = new THREE.Mesh(ball, new THREE.MeshPhysicalMaterial({ color, roughness: .28, clearcoat: 1, clearcoatRoughness: .12, emissive: color, emissiveIntensity: .06 })); m.scale.setScalar(r); const s = letter(t, ink); s.scale.setScalar(r * 1.5); g.add(m, s); return { m, s, r, p: V(), v: V(), k: 0 }; };
    this.O = core(.05, RED, 'O', '#fff'); this.H = [core(.032, WHITE, 'H', '#2b1420'), core(.032, WHITE, 'H', '#2b1420')];
    this.atoms = { value: [new THREE.Vector4(0, 0, 0, rO), new THREE.Vector4(1, 0, 0, rH), new THREE.Vector4(2, 0, 0, rH)] };
    const make = cloudMaterial(this.atoms), shell = new THREE.SphereGeometry(1, 128, 80); this.clouds = [0, 1, 2].map(i => { const m = new THREE.Mesh(shell, make(i)); m.frustumCulled = false; m.renderOrder = 4; g.add(m); return m; });
    // إلكترونات الغلاف الخارجي: ستة للأكسجين، وواحد لكل هيدروجين
    this.e = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.0062, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: GOLD, transparent: true, opacity: .85, depthWrite: false })); h.scale.setScalar(.042); h.renderOrder = 3; m.add(h); g.add(m); return { m, p: V(), s: i * 1.7 }; });
    this.ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: GOLD, transparent: true, opacity: 0, depthWrite: false })); this.ring.renderOrder = 2; g.add(this.ring); this.pop = 0;
  }
  scatter() {
    this.O.home = V(0, -.075, 0); this.O.p.set(0, -.075, 0); this.done = false; this.told = 0; this.pop = 0;
    [[-.235, .16, .02], [.235, .12, -.02]].forEach((p, i) => Object.assign(this.H[i], { site: -1, k: 0, held: false })), this.H[0].p.set(-.235, .16, .02), this.H[1].p.set(.235, .12, -.02); for (const h of this.H) { h.home = h.p.clone(); h.v.set(0, 0, 0); }
  }
  complete() { this.scatter(); this.H.forEach((h, i) => { h.site = i; h.k = 1; h.p.copy(SITE[i]).add(this.O.p); }); this.done = true; }
  grab(ray, camera) {
    if (this.view !== 'build') return 0; let best = 0, near = 1e9; const c = V(), s = this.lab.size;
    for (const h of this.H) { if (h.site >= 0) continue; this.group.localToWorld(c.copy(h.p)); const d = ray.distanceToPoint(c), at = c.distanceTo(ray.origin); if (d < Math.max(rH * s * 1.05, at * .035) && d < near) { near = d; best = at; this.held = h; } }
    if (best) { this.held.held = true; this.off = null; } return best;
  }
  drag(p, ray) {
    const h = this.held; if (!h) return; this.off ||= h.p.clone().sub(p); this.off.multiplyScalar(.93); const to = p.add(this.off), d = to.distanceTo(this.O.p); if (!this.lab.ar && to.length() > .45) to.setLength(.45); if (this.lab.ar && to.length() > 2) to.setLength(2);
    h.want = to; const c = this.group.localToWorld(this.O.p.clone()), near = ray.distanceToPoint(c) / this.lab.size;   // يكفي أن تبدو الذرتان متلامستين من مكان المشاهد
    if (d < .2 || (near < .13 && d < .45)) this.join(h);
  }
  drop() { if (this.held) { this.held.held = false; this.held.home = this.held.p.clone(); this.held = null; } }
  join(h) {
    const free = [0, 1].filter(i => !this.H.some(o => o.site === i)); if (h.site >= 0 || !free.length) return; const rel = h.p.clone().sub(this.O.p); h.site = free.sort((a, b) => SITE[a].distanceTo(rel) - SITE[b].distanceTo(rel))[0]; h.held = false; this.held = null; this.pop = 1; this.lab.buzz([20, 40, 30]);
    this.lab.sound.tone(180, { to: 90, len: .25, vol: .16 }); const n = this.H.filter(o => o.site >= 0).length; this.lab.sound.chime(n === 2 ? [523, 659, 784, 1047] : [523, 659], .08); this.lab.guide('');
    if (n === 2) { this.done = true; setTimeout(() => { if (this.done && this.view === 'build') { this.lab.tell('built'); this.lab.chip(); } }, 900); } else setTimeout(() => { if (!this.done && this.view === 'build') this.lab.tell('one'); }, 500);
  }
  updateAtoms(dt, t) {
    const O = this.O, calm = this.lab.calm ? .2 : 1; O.p.lerp(O.home, 1 - Math.exp(-4 * dt)); const middle = this.done ? V(0, -.028, 0) : V(0, -.075, 0); O.home.lerp(middle, 1 - Math.exp(-2 * dt));
    this.H.forEach((h, i) => {
      if (h.site >= 0) {                                    // زنبرك يشد الذرة إلى مكانها، ثم تبقى الرابطة تهتز
        h.k = Math.min(1, h.k + dt * 1.6); const w = OH * (1 + .035 * Math.sin(t * 9 + i * 2) * calm), to = SITE[h.site].clone().setLength(w).add(O.p), a = to.sub(h.p).multiplyScalar(170).addScaledVector(h.v, -13); h.v.addScaledVector(a, dt); h.p.addScaledVector(h.v, dt);
      } else if (h.held && h.want) { h.p.lerp(h.want, 1 - Math.exp(-22 * dt)); h.v.set(0, 0, 0); }
      else { const to = h.home.clone().add(V(Math.sin(t * .9 + i * 3) * .012, Math.sin(t * 1.3 + i * 2) * .014, Math.cos(t * .8 + i) * .012).multiplyScalar(calm)); h.p.lerp(to, 1 - Math.exp(-3 * dt)); }
      const other = this.H[1 - i], gap = h.p.distanceTo(other.p); if (h.site < 0 && gap < .17) h.p.addScaledVector(h.p.clone().sub(other.p).normalize(), (.17 - gap) * .5);
      h.m.position.copy(h.p); h.s.position.copy(h.p); this.atoms.value[i + 1].set(h.p.x, h.p.y, h.p.z, rH * (this.glowing === 'hydrogen' ? 1 + .04 * Math.sin(t * 5) : 1));
    });
    O.m.position.copy(O.p); O.s.position.copy(O.p); this.atoms.value[0].set(O.p.x, O.p.y, O.p.z, rO * (this.glowing === 'oxygen' ? 1 + .035 * Math.sin(t * 5) : 1));
    const solo = this.H.every(h => h.k >= 1) ? 1 : 0; this.clouds[0].material.uniforms.solo.value = solo; this.clouds[1].visible = this.clouds[2].visible = !solo;
    // الإلكترونات: 0-3 زوجان حرّان، و4 و5 من الأكسجين للرابطتين، و6 و7 من الهيدروجين
    const set = (e, c, ax, r, w, ph) => { const u = V(0, 0, 1).cross(ax); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize(); const v = ax.clone().cross(u), a = t * w * (.35 + .65 * calm) + ph, to = c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(ax, Math.sin(a * .7 + ph) * r * .35); e.p.lerp(to, 1 - Math.exp(-14 * dt)); e.m.position.copy(e.p); };
    for (let i = 0; i < 4; i++) { const ax = LONE[i >> 1]; set(this.e[i], O.p.clone().addScaledVector(ax, .082), ax, .022, 2.4, (i % 2) * Math.PI + i); }
    this.H.forEach((h, i) => {
      const s = h.site >= 0 ? h.site : i, dir = SITE[s].clone().normalize(), k = ease(h.k), mid = O.p.clone().lerp(h.p, .56), ax = h.p.clone().sub(O.p).normalize();
      set(this.e[4 + i], O.p.clone().addScaledVector(dir, .088).lerp(mid, k), k > .5 ? ax : dir, lerp(.018, .02, k), 3, 0); set(this.e[6 + i], h.p.clone().lerp(mid, k), k > .5 ? ax : V(.3, 1, .2).normalize(), lerp(.055, .02, k), 3, Math.PI);
    });
    this.e.forEach((e, i) => { const on = this.glowing === 'bond' && i > 3 && this.done; e.m.scale.setScalar(damp(e.m.scale.x, on ? 1.7 : 1, 8, dt)); });
    this.pop = Math.max(0, this.pop - dt * 1.4); this.ring.position.copy(O.p); this.ring.scale.setScalar(.3 + (1 - this.pop) * .7); this.ring.material.opacity = this.pop * .8;
  }

  /* ---------- مئة جزيء: ثلج وماء وبخار ---------- */
  makeSwarm() {
    const g = this.swarm = new THREE.Group(); this.group.add(g); g.visible = false; g.scale.setScalar(.36); const rnd = random(11);
    // شبكة الثلج السداسية (Ice Ih) مقصوصة على شكل منشور سداسي
    const a = .4518, c = .7357, z = .0622, B = [[1 / 3, 2 / 3, z], [2 / 3, 1 / 3, z + .5], [2 / 3, 1 / 3, -z], [1 / 3, 2 / 3, .5 - z]], P = [];
    for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) for (let k = -1; k < 2; k++) for (const [u, v, w] of B) { const x = (i + u) * a - (j + v) * a / 2, y = (j + v) * a * Math.sqrt(3) / 2, q = (k + w) * c; if (Math.hypot(x, y) < .96 && Math.abs(q) < .62) P.push(V(x, y, q)); }
    const N = this.N = P.length, near = P.map((p, i) => P.map((_, j) => j).filter(j => j !== i && P[j].distanceTo(p) < .3)), out = P.map(() => []);
    for (let i = 0; i < N; i++) for (const j of near[i]) if (j > i) (rnd() < .5 ? out[i].push(j) : out[j].push(i));
    for (let n = 0; n < 4e4; n++) { const i = rnd() * N | 0; if (out[i].length > 2) { const j = out[i].splice(rnd() * out[i].length | 0, 1)[0]; out[j].push(i); } else if (out[i].length + 4 - near[i].length < 2) { const j = near[i].filter(j => out[j].includes(i))[rnd() * 4 | 0]; if (j !== undefined) { out[j].splice(out[j].indexOf(i), 1); out[i].push(j); } } }
    const face = (h1, h2) => { const y = h1.clone().add(h2).normalize(), zz = h1.clone().cross(h2).normalize(), x = y.clone().cross(zz); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, zz)); };
    this.mols = P.map((p, i) => {
      const d = out[i].slice(0, 2).map(j => P[j].clone().sub(p).normalize()), all = near[i].map(j => P[j].clone().sub(p).normalize());
      while (d.length < 2) { let best = null, low = 9; for (let n = 0; n < 80; n++) { const v = V(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), s = Math.max(...[...all, ...d].map(o => o.dot(v)), -.4); if (s < low) { low = s; best = v; } } d.push(best); }
      return { home: p, p: p.clone(), v: V(), q: face(d[0], d[1]), hq: face(d[0], d[1]), w: V(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(5), s: rnd() * 99, tq: new THREE.Quaternion() };
    });
    const O = new THREE.SphereGeometry(.082, 28, 18), H = new THREE.SphereGeometry(.052, 20, 14), hot = { roughness: .3, metalness: 0 };
    this.io = new THREE.InstancedMesh(O, new THREE.MeshStandardMaterial({ color: RED, ...hot }), N); this.ih = new THREE.InstancedMesh(H, new THREE.MeshStandardMaterial({ color: WHITE, ...hot }), N * 2);
    this.links = new THREE.InstancedMesh(new THREE.CylinderGeometry(.009, .009, 1, 8), new THREE.MeshBasicMaterial({ color: 0x8fd3ff, transparent: true, opacity: .75 }), 260);
    for (const m of [this.io, this.ih, this.links]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(m); } this.ice = 1; this.gas = 0; this.temp = -15; this.phase = 'ice'; this.rnd = rnd;
  }
  updateSwarm(dt, t) {
    this.temp = damp(this.temp, this.slide, 3, dt); const T = this.temp, m = this.mols, N = this.N, AR = this.lab.ar; this.ice = damp(this.ice, this.slide < 0 ? 1 : 0, this.slide < 0 ? 1.1 : 2.4, dt); this.gas = damp(this.gas, this.slide >= 100 ? 1 : 0, 1.7, dt);
    const ice = this.ice, gas = this.gas, liq = (1 - ice) * (1 - gas), hot = clamp((T + 40) / 150, 0, 1.2), box = AR ? 5.2 : 2.1, f = V(), d = V(), M = new THREE.Matrix4(), one = V(1, 1, 1), n = Math.max(1, Math.ceil(dt / .017)), h = dt / n;
    for (let s = 0; s < n; s++) {
      for (const a of m) a.f = (a.f || V()).set(0, 0, 0);
      if (ice < .97 && gas < .97) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { d.subVectors(m[i].p, m[j].p); const r2 = d.lengthSq(); if (r2 > .3 || r2 < 1e-6) continue; const r = Math.sqrt(r2), k = (r < .285 ? (.285 - r) * 260 : r < .5 ? -(r - .285) * 7 * liq : 0) * (1 - ice) / r; m[i].f.addScaledVector(d, k); m[j].f.addScaledVector(d, -k); }
      for (const a of m) {
        if (ice > .01) a.f.addScaledVector(f.subVectors(a.home, a.p), 26 * ice); if (liq > .02) a.f.addScaledVector(a.p, -3.2 * liq);
        const kick = lerp(1.6 + 3.4 * hot, 1.5, gas) * Math.sqrt(1 / h) * .16 * (1 - ice * .6); a.f.x += (this.rnd() - .5) * kick * 8; a.f.y += (this.rnd() - .5) * kick * 8; a.f.z += (this.rnd() - .5) * kick * 8;
        a.v.addScaledVector(a.f, h).multiplyScalar(Math.exp(-lerp(lerp(3, 6, ice), 0, gas) * h));
        if (gas > .3) { const sp = a.v.length() || .01, to = (AR ? 1.5 : 1.15) + .5 * Math.sin(a.s); a.v.multiplyScalar(lerp(1, to / sp, Math.min(1, h * 3 * gas))); const R = a.p.length(); if (R > box && a.v.dot(a.p) > 0) a.v.addScaledVector(a.p, -2 * a.v.dot(a.p) / R / R); }
        a.p.addScaledVector(a.v, h);
      }
    }
    let k = 0; const c = new THREE.Color();
    m.forEach((a, i) => {
      if (ice > .5) { const w = .05 + .12 * hot; a.tq.setFromEuler(new THREE.Euler(Math.sin(t * 7 + a.s) * w, Math.sin(t * 6 + a.s * 2) * w, Math.sin(t * 8 + a.s * 3) * w)).premultiply(a.hq); a.q.slerp(a.tq, 1 - Math.exp(-3.5 * ice * dt)); }
      else { const sp = lerp(.32 + .3 * hot, 1, gas), r = a.w.length() * sp * dt; a.q.multiply(a.tq.setFromAxisAngle(d.copy(a.w).normalize(), r)); if (this.rnd() < dt * .8 * liq) a.w.set(this.rnd() - .5, this.rnd() - .5, this.rnd() - .5).multiplyScalar(6); }
      this.io.setMatrixAt(i, M.compose(a.p, a.q, one)); for (const s of [0, 1]) this.ih.setMatrixAt(i * 2 + s, M.compose(f.copy(SITE[s]).applyQuaternion(a.q).add(a.p), a.q, one));
    });
    if (gas < .6) for (let i = 0; i < N; i++) for (let j = i + 1; j < N && k < 260; j++) { d.subVectors(m[j].p, m[i].p); const r = d.length(); if (r > lerp(.315, .33, ice) || r < .2) continue; f.addVectors(m[i].p, m[j].p).multiplyScalar(.5); this.links.setMatrixAt(k++, M.compose(f, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(r)), one.clone().set(1, r - .1, 1))); }
    this.links.count = k; this.links.material.opacity = .7 * (1 - gas) * lerp(.55, 1, ice); this.io.instanceMatrix.needsUpdate = this.ih.instanceMatrix.needsUpdate = this.links.instanceMatrix.needsUpdate = true;
  }
  onSlide(v, user) {
    this.slide = v; const p = v < 0 ? 'ice' : v < 100 ? 'liquid' : 'steam'; if (p === this.phase) return; this.phase = p; this.radius = p === 'steam' ? .78 : .4; this.lab.chip(); this.lab.buzz(18);
    if (user && !this.lab.quiz) { clearTimeout(this.say); this.say = setTimeout(() => this.view === 'states' && this.phase === p && !this.lab.quiz && this.lab.tell(p), 450); }
  }

  /* ---------- ما يطلبه المحرّك ---------- */
  setView(v, idle) {
    const again = v === this.view; this.view = v; this.held = null; clearTimeout(this.say); const b = v === 'build'; this.mol.visible = b; this.swarm.visible = !b;
    if (idle) { this.complete(); this.radius = .3; return ''; }
    if (b) { this.scatter(); this.radius = .34; for (const e of this.e) e.p.set(0, 0, 0); return 'intro'; }
    this.slide = -15; this.phase = ''; this.onSlide(-15, false); if (!again) { this.ice = 1; this.gas = 0; for (const a of this.mols) { a.p.copy(a.home); a.v.set(0, 0, 0); a.q.copy(a.hq); } } return 'states';
  }
  quizzed(q) { if (q.view === 'build') { this.complete(); this.radius = .3; } else { this.onSlide(50, false); this.lab.slide(50); } }
  guide(v, level) { return v === 'build' ? (this.done ? '' : 'اسحب ذرة الهيدروجين بإصبعك إلى الأكسجين') : 'حرّك شريط الحرارة'; }
  placed(v) { return v === 'build' ? (this.done ? 'built' : 'intro') : 'states'; }
  chip(level, size, ar) {
    const x = size * (this.view === 'build' ? 1000 : 360), big = ar ? `مكبّر ${x >= 950 ? `${(x / 1000).toFixed(1).replace('.0', '')} مليار `.replace(/^1 /, '').trim() : `${Math.round(x / 10) * 10} مليون`} مرة` : 'نموذج مبسّط، بألوان للتوضيح';
    if (this.view === 'build') return this.done ? ['جزيء الماء H₂O', big] : ['ابنِ جزيء الماء', big];
    return [{ ice: 'ثلج: صلب', liquid: 'ماء: سائل', steam: 'بخار: غاز' }[this.phase], big];
  }
  focus(k) { this.glowing = k; }
  inAR(on) { for (const c of this.clouds) c.material.uniforms.ar.value = +on; if (this.view === 'build' && !this.done) this.scatter(); }
  update(dt, t) { if (this.view === 'build') this.updateAtoms(dt, t); else this.updateSwarm(dt, t); }
}
