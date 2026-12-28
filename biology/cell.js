// الخلية الحيوانية، ثم تحوّلها إلى خلية نباتية، ثم الدخول إليها. المجسمات كلها مرسومة هنا بالحساب.
// داخل inner نصف قطر الخلية = 1. على الصفحة وفي الغرفة 25 سم، أي تكبير 25 ألف مرة لخلية قطرها 20 ميكرومترًا.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { V, damp, clamp, lerp, ease, random, bubble } from '../lab/stage.js?v=12';

const COLOR = { nucleus: 0x8f62e0, core: 0x5b2fb8, er: 0x35b4cf, golgi: 0xf3a63a, mito: 0xee6040, lyso: 0xe06ab2, membrane: 0xffb59c, wall: 0x9ed36a, chloro: 0x4cb648, vacuole: 0x6db8ff, ribo: 0xf7e2c4, tube: 0xd9c9ff };
const Y = V(0, 1, 0), M = new THREE.Matrix4(), one = V(1, 1, 1), at = a => V(...a);
const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: .7, clearcoatRoughness: .2, emissive: color, emissiveIntensity: .05, ...o });
const sunflower = (n, i) => { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, r = Math.sqrt(1 - y * y); return V(Math.cos(a) * r, y, Math.sin(a) * r); };
// صفيحة مغلقة رقيقة: map(u, v) يعطي سطحها الأوسط داخل قرص، وh(ρ) نصف سمكها
function sheet(map, h, nr = 10, na = 40) {
  const P = [], I = [], n = V(), a = V(), b = V(), put = (r, f, s) => { const x = Math.cos(f) * r, y = Math.sin(f) * r, e = .004, c = map(x, y); a.copy(map(x + e, y)).sub(c); b.copy(map(x, y + e)).sub(c); n.crossVectors(a, b).normalize(); P.push(c.addScaledVector(n, s * h(r))); };
  for (const s of [1, -1]) for (let i = 0; i <= nr; i++) for (let j = 0; j < na; j++) put(1 - (1 - i / nr) ** 1.6, j / na * Math.PI * 2, s);
  const k = (nr + 1) * na; for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const q = i * na + j, r = i * na + (j + 1) % na; I.push(q, q + na, r, r, q + na, r + na, k + q, k + r, k + q + na, k + r, k + r + na, k + q + na); }
  for (let j = 0; j < na; j++) { P[k + nr * na + j].copy(P[nr * na + j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(p => [p.x, p.y, p.z]), 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j < na; j++) { const i = nr * na + j, m = k + i; n.set(N.getX(i) + N.getX(m), N.getY(i) + N.getY(m), N.getZ(i) + N.getZ(m)).normalize(); N.setXYZ(i, n.x, n.y, n.z); N.setXYZ(m, n.x, n.y, n.z); } return g;
}
const ball = (r, a = 32, b = 20) => new THREE.SphereGeometry(r, a, b);
const dots = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => m.setMatrixAt(i, M.compose(p.p || p, p.q || new THREE.Quaternion(), p.s ? V(p.s, p.s, p.s) : one))); return m; };

export async function load(lab) { return new Cell(lab); }

class Cell {
  constructor(lab) {
    this.lab = lab; this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner); this.radius = .27; this.reach = 1.05; this.look = { whole: [.35, .22], enter: [.55, .1], plant: [.4, .24] };
    this.views = [{ id: 'whole', label: 'الخلية' }, { id: 'enter', label: 'ادخلها' }, { id: 'plant', label: 'نباتية' }]; this.zoom = 1; this.k = 0; this.r = random(17); this.glass = [];
    this.quiz = {
      kids: [{ view: 'whole', tap: 'nucleus' }, { view: 'whole', tap: 'mito' }, { view: 'plant', choices: ['الأخضر', 'الأزرق', 'الأسود'], right: 0 }],
      school: [{ view: 'whole', tap: 'mito' }, { view: 'whole', choices: ['النواة', 'جهاز غولجي', 'الغشاء'], right: 0 }, { view: 'plant', choices: ['النواة', 'الميتوكوندريا', 'الجدار الخلوي'], right: 2 }],
    };
    this.items = []; this.membrane(); this.nucleus(); this.reticulum(); this.golgi(); this.power(); this.small(); this.plant(); const S = this;
    const on = (label, spot, r, views) => ({ label, r: r * .25, at: v => views.includes(S.view) && spot(v) !== false && v.multiplyScalar(S.inner.scale.x) }), item = (i, x = 0, y = 0, z = 0) => v => v.set(x, y, z).applyQuaternion(i.g.quaternion).add(i.g.position), all = ['whole', 'enter', 'plant'];
    this.parts = {
      nucleus: on('النواة', item(this.nuc, 0, .12, .28), .34, all), mito: on('الميتوكوندريا', v => v.copy(S.mitos[0].p), .17, all), er: on('الشبكة الإندوبلازمية', item(this.er, -.44, -.2, .3), .16, ['whole', 'enter']), golgi: on('جهاز غولجي', item(this.gol, .08, 0, .06), .2, ['whole', 'enter']),
      lyso: on('الجسيم الحالّ', v => v.copy(S.lysos[0].p), .1, ['whole', 'enter']), membrane: on('الغشاء', v => v.set(-.5, .72, .38), .13, ['whole', 'enter']), chloro: on('البلاستيدة الخضراء', v => v.copy(S.chloros[0].p), .16, ['plant']), vacuole: on('الفجوة', v => v.set(.12, -.12, .4), .3, ['plant']), wall: on('الجدار الخلوي', v => v.set(-1.0, .62, .5), .14, ['plant']),
    };
  }
  bub(geo, color, o) { const m = new THREE.Mesh(geo, bubble(color, o)); m.renderOrder = 4; this.glass.push(m); return m; }
  // كل عضية لها مكانان: في الخلية الحيوانية (a) وفي النباتية (b). وs مقاسها في كل منهما
  item(a, b = a, s = [1, 1]) { const g = new THREE.Group(); this.inner.add(g); const o = { g, a: at(a), b: at(b), s, w: this.r() * 9 }; this.items.push(o); return o; }

  membrane() {
    const g = ball(1, 96, 64), P = g.attributes.position, v = V(), bend = v => 1 + .035 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + .03 * Math.sin(v.z * 3.7 + v.x * 2); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.multiplyScalar(bend(v)); P.setXYZ(i, v.x, v.y * .92, v.z); } g.computeVertexNormals();
    this.skin = this.bub(g, COLOR.membrane, { rim: 2.6, base: .05, side: THREE.DoubleSide }); this.skin.renderOrder = 8; const o = this.shell = this.item([0, 0, 0]); o.still = true; o.g.add(this.skin);
    // بروتينات مغروسة في الغشاء
    const pr = Array.from({ length: 150 }, (_, i) => { const p = sunflower(150, i); return { q: new THREE.Quaternion().setFromUnitVectors(Y, p), p: p.clone().multiplyScalar(bend(p)).multiply(V(1, .92, 1)), s: .7 + this.r() * .6 }; }); this.prot = dots(new THREE.CapsuleGeometry(.013, .035, 4, 10), gloss(0xf08a6c), pr); o.g.add(this.prot);
  }
  nucleus() {
    const o = this.nuc = this.item([-.12, .06, -.08], [-.6, .28, .12], [1, .72]), R = .34; this.nskin = this.bub(ball(R, 64, 40), COLOR.nucleus, { rim: 1.5, base: .3 }); this.nskin.renderOrder = 5; o.g.add(this.nskin);
    const pores = Array.from({ length: 70 }, (_, i) => { const p = sunflower(70, i); return { p: p.clone().multiplyScalar(R), q: new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), p) }; }); o.g.add(dots(new THREE.TorusGeometry(.0125, .0048, 8, 14), gloss(0xb99af2), pores));
    const core = new THREE.Mesh(ball(.105), gloss(COLOR.core)); core.position.set(.07, .05, .06); o.g.add(core);
    const tube = []; for (let k = 0; k < 5; k++) { const L = Array.from({ length: 15 }, () => V(this.r() - .5, this.r() - .5, this.r() - .5).normalize().multiplyScalar(.12 + this.r() * .15)); tube.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, true), 150, .0085, 6, true)); } o.g.add(new THREE.Mesh(mergeGeometries(tube), gloss(0xc9a9ff))); o.spin = .05;
  }
  reticulum() {
    const o = this.er = this.item([-.12, .06, -.08], [-.6, .28, .12], [1, .72]), geo = [], rib = []; o.still = true;
    // طبقات منحنية متموجة تحيط بالنواة، على جهتها اليسرى والسفلى
    for (let k = 0; k < 5; k++) { const R = .405 + k * .052, map = (x, y) => { const a = 3.55 + x * (1.15 - k * .06) + .1 * Math.sin(y * 5 + k), b = -.28 + y * (.72 - k * .05) + .07 * Math.sin(x * 7 + k * 2), r = R + .014 * Math.sin(x * 9 + k * 1.3) * Math.cos(y * 6); return V(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, -Math.sin(a) * Math.cos(b) * r); }; geo.push(sheet(map, r => .0125 * Math.sqrt(Math.max(0, 1 - r ** 6)), 12, 72)); for (let i = 0; i < 95; i++) { const r = Math.sqrt(this.r()) * .96, f = this.r() * 6.28, c = map(Math.cos(f) * r, Math.sin(f) * r); rib.push(c.setLength(c.length() + (i % 2 ? .017 : -.017))); } }
    o.g.add(new THREE.Mesh(mergeGeometries(geo), gloss(COLOR.er, { side: THREE.DoubleSide }))); this.ribs = dots(ball(.0085, 10, 8), gloss(COLOR.ribo), rib); o.g.add(this.ribs);
  }
  golgi() {
    const o = this.gol = this.item([.5, .3, .26], [.62, .5, .3], [1, .75]), geo = []; for (let k = 0; k < 6; k++) { const R = .2 - Math.abs(k - 2) * .018, z = (k - 2.5) * .036; geo.push(sheet((x, y) => { const w = 1 + .1 * Math.sin(Math.atan2(y, x) * 3 + k); return V(x * R * w * 1.25, z + .13 * (x * x) + .05 * y * y, y * R * w * .8); }, r => (.0085 + .009 * Math.exp(-(((r - .86) / .1) ** 2))) * Math.sqrt(Math.max(0, 1 - r ** 14)), 14, 48)); }
    o.g.add(new THREE.Mesh(mergeGeometries(geo), gloss(COLOR.golgi, { side: THREE.DoubleSide }))); o.g.rotation.set(.9, .35, -.45); o.fix = o.g.quaternion.clone();
    const bud = Array.from({ length: 16 }, () => { const a = this.r() * 6.28, r = .24 + this.r() * .06; return { p: V(Math.cos(a) * r * 1.15, (this.r() - .3) * .2, Math.sin(a) * r * .8), s: .6 + this.r() * .7 }; }); o.g.add(dots(ball(.018, 16, 12), gloss(0xffc977), bud));
  }
  // محطات الطاقة: غلاف شفاف وأعراف داخلية مطوية
  power() {
    const L = .13, r = .068, cap = new THREE.CapsuleGeometry(r, L * 1.25, 14, 30).rotateZ(Math.PI / 2), cr = []; for (let i = 0; i < 11; i++) { const x = (i - 5) * .0232, s = i % 2 ? 1 : -1, R = .052 * Math.sqrt(Math.max(.25, 1 - Math.max(0, Math.abs(x) - .09) ** 2 / .0036)); cr.push(sheet((a, b) => V(x + .006 * Math.sin(a * 5), a * R + s * .008, b * R), q => .0058 * Math.sqrt(Math.max(0, 1 - q ** 8)), 5, 22)); }
    const homes = [[[.36, -.36, .5], [.86, -.52, .5]], [[-.62, .34, .38], [-.92, -.15, .48]], [[.66, -.1, -.2], [.95, .1, -.45]], [[-.2, .66, .12], [.05, .68, -.42]], [[-.34, -.62, -.28], [-.5, -.68, -.4]], [[.28, .5, -.5], [.4, .7, .5]], [[-.66, .1, -.42], [-.95, .3, -.5]], [[.18, -.7, .1], [.3, -.72, -.2]]];
    this.mitos = homes.map(([a, b]) => ({ a: at(a), b: at(b), p: at(a), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(this.r() * 1.6 - .8, this.r() * 6, this.r() * 1.6 - .8)), w: this.r() * 9 })); this.mitos[0].q.setFromEuler(new THREE.Euler(.2, -.25, .35));
    this.mo = new THREE.InstancedMesh(cap, bubble(COLOR.mito, { rim: 1.4, base: .24, instanced: true }), 8); this.mi = new THREE.InstancedMesh(mergeGeometries(cr), gloss(0xffa36b, { side: THREE.DoubleSide }), 8); this.mo.renderOrder = 5; this.glass.push(this.mo); for (const m of [this.mo, this.mi]) { m.frustumCulled = false; this.inner.add(m); }
  }
  small() {
    // الجسيمات الحالّة، وحويصلات تنقل من غولجي إلى الغشاء
    this.lysos = [[-.52, -.3, .56], [.1, .74, .34], [.74, .02, .3], [-.1, -.6, .56], [-.76, -.14, .1], [.5, -.56, -.2]].map(a => ({ a: at(a), p: at(a), w: this.r() * 9 })); this.lo = new THREE.InstancedMesh(ball(.072, 28, 18), bubble(COLOR.lyso, { rim: 1.5, base: .32, instanced: true }), 6); this.lo.renderOrder = 5; this.glass.push(this.lo);
    const spec = []; for (let i = 0; i < 9; i++) spec.push(ball(.011 + this.r() * .008, 10, 8).translate(...sunflower(9, i).multiplyScalar(.036).toArray())); this.li = new THREE.InstancedMesh(mergeGeometries(spec), gloss(0xff9ad0), 6);
    this.cargo = Array.from({ length: 9 }, (_, i) => ({ u: i / 9, to: sunflower(9, i).multiplyScalar(.95), v: .7 + this.r() * .5 })); this.ca = new THREE.InstancedMesh(ball(.024, 18, 12), gloss(0xffc977), 9); for (const m of [this.lo, this.li, this.ca]) { m.frustumCulled = false; this.inner.add(m); }
    const free = []; while (free.length < 420) { const p = V(this.r() - .5, this.r() - .5, this.r() - .5).multiplyScalar(1.8); if (p.length() < .86 && p.distanceTo(V(-.12, .06, -.08)) > .4) free.push(p); } this.free = dots(ball(.0075, 8, 6), gloss(COLOR.ribo), free); this.inner.add(this.free);
    // الجسيم المركزي وخيوط الهيكل الخلوي
    const o = this.cen = this.item([.3, .02, .32]), nine = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const a = i / 9 * 6.283 + j * .17, r = .034 + j * .0065; nine.push(new THREE.CylinderGeometry(.0042, .0042, .1, 7).translate(Math.cos(a) * r, 0, Math.sin(a) * r)); } const b = mergeGeometries(nine), m1 = new THREE.Mesh(b, gloss(0xffe7b8)), m2 = new THREE.Mesh(b, m1.material); m2.rotation.z = Math.PI / 2; m2.position.x = .09; o.g.add(m1, m2);
    const mt = []; for (let i = 0; i < 26; i++) { const e = sunflower(26, i).multiplyScalar(.93), s = at([.3, .02, .32]), c = s.clone().lerp(e, .5).add(V(this.r() - .5, this.r() - .5, this.r() - .5).multiplyScalar(.3)); mt.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(s, c, e), 24, .0035, 5)); } this.mt = new THREE.Mesh(mergeGeometries(mt), gloss(COLOR.tube, { transparent: true, opacity: .32, depthWrite: false })); this.inner.add(this.mt);
  }
  plant() {
    const g = this.green = new THREE.Group(); this.inner.add(g); const box = (x, y, z, r) => { const G = new THREE.BoxGeometry(2, 2, 2, 40, 32, 32), P = G.attributes.position, v = V(), c = V(), h = V(x, y, z); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).multiply(h); c.copy(v).clamp(V(-x + r, -y + r, -z + r), V(x - r, y - r, z - r)); v.sub(c).setLength(r).add(c); P.setXYZ(i, v.x, v.y, v.z); } const q = G.toNonIndexed(); G.deleteAttribute('uv'); G.computeVertexNormals(); const N = G.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); c.copy(v).clamp(V(-x + r, -y + r, -z + r), V(x - r, y - r, z - r)); v.sub(c).normalize(); N.setXYZ(i, v.x, v.y, v.z); } q.dispose(); return G; };
    this.wallMesh = this.bub(box(1.3, .98, .84, .3), COLOR.wall, { rim: 1.7, base: .1, side: THREE.DoubleSide }); this.wallMesh.renderOrder = 9; const mem = this.bub(box(1.22, .9, .76, .26), COLOR.membrane, { rim: 2.8, base: .02 }); mem.renderOrder = 8; this.vac = this.bub(ball(1, 56, 36), COLOR.vacuole, { rim: 2, base: .14 }); this.vac.scale.set(.66, .5, .46); this.vac.position.set(.22, -.1, -.05); this.vac.renderOrder = 6; g.add(this.wallMesh, mem, this.vac);
    const st = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, r = i ? .032 + .0085 * i : 0, x = Math.cos(a) * r, z = Math.sin(a) * r * .55; for (let j = 0; j < 5; j++) st.push(new THREE.CylinderGeometry(.0195, .0195, .0078, 16).translate(x, (j - 2) * .0112, z)); }
    const homes = [[-.35, -.55, .55], [.35, .56, .5], [1.0, -.1, .3], [-.95, -.55, .1], [.75, -.68, .3], [-.15, .7, .1], [.95, .55, -.3], [-.2, -.72, -.3], [-1.0, .65, -.2], [.55, .6, -.45]]; this.chloros = homes.map((a, i) => ({ a: at(a), p: at(a), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(i ? this.r() * 1.2 - .6 : .75, this.r() * 6, i ? this.r() - .5 : .1)), w: this.r() * 9 }));
    this.co = new THREE.InstancedMesh(ball(1, 36, 24).scale(.145, .062, .095), bubble(COLOR.chloro, { rim: 1.3, base: .32, instanced: true }), 10); this.co.renderOrder = 5; this.glass.push(this.co); this.ci = new THREE.InstancedMesh(mergeGeometries(st), gloss(0x2f8f35), 10); for (const m of [this.co, this.ci]) { m.frustumCulled = false; g.add(m); }
  }

  /* ---------- ما يطلبه المحرّك ---------- */
  setView(v, idle) {
    const was = this.view; this.view = v; this.to = v === 'plant' ? 1 : 0; this.big = v === 'enter' ? 4.6 : 1; this.radius = v === 'plant' ? .335 : .27; if (idle) { this.k = this.to; this.zoom = 1; this.radius = .27; return ''; } if (was !== v) this.lab.sound.chime(v === 'enter' ? [262, 392, 523] : [392, 523], .05); return { whole: 'intro', enter: 'enter', plant: 'plant' }[v];
  }
  guide(v, level, ar) { return v === 'enter' ? (ar ? 'تقدّم ببطء، وامشِ بين الأجزاء' : 'اسحب لتلتفت داخل الخلية') : v === 'whole' ? 'المس أي جزء لتعرف عمله' : ''; }
  rise(v) { return v === 'enter'; }
  placed(v) { return { whole: 'intro', enter: 'enter', plant: 'plant' }[v]; }
  chip(level, size, ar) {
    const x = size * (this.view === 'plant' ? 13 : 25 * (this.view === 'enter' ? 4.6 : 1)); const big = ar ? `مكبّرة نحو ${x > 20 ? Math.round(x / 5) * 5 : Math.round(x)} ألف مرة` : 'نموذج مبسّط، بألوان للتوضيح';
    return [{ whole: 'خلية حيوانية', enter: 'داخل الخلية', plant: 'خلية نباتية' }[this.view], big];
  }
  focus(k) { this.glowing = k; }
  inAR(on) { for (const m of this.glass) m.material.uniforms.ar.value = +on; }
  update(dt, t) {
    this.k = damp(this.k, this.to, 2.6, dt); this.zoom = damp(this.zoom, this.big, 2.2, dt); const k = ease(clamp(this.k * 1.02 - .01, 0, 1)), calm = this.lab.calm ? .3 : 1, G = this.glowing, puls = n => G === n ? 1.05 + .05 * Math.sin(t * 5) : 1, v = V(), s = V(), q = new THREE.Quaternion(); this.inner.scale.setScalar(.25 * this.zoom); const inside = clamp((this.zoom - 1) / 2, 0, 1), drift = (o, a) => v.set(Math.sin(t * .5 + o.w), Math.sin(t * .43 + o.w * 2), Math.sin(t * .37 + o.w * 3)).multiplyScalar(a * calm);
    for (const o of this.items) { o.g.position.lerpVectors(o.a, o.b, k); if (!o.still) o.g.position.add(drift(o, .012)); o.g.scale.setScalar(lerp(o.s[0], o.s[1], k)); if (o.spin) o.g.rotation.y = t * o.spin * calm; }
    this.er.g.position.copy(this.nuc.g.position); this.nuc.g.scale.multiplyScalar(puls('nucleus')); this.er.g.scale.multiplyScalar(puls('er')); this.gol.g.scale.multiplyScalar(puls('golgi')); this.gol.g.quaternion.copy(this.gol.fix).multiply(q.setFromAxisAngle(Y, Math.sin(t * .3) * .08));
    // الغشاء الكروي يذوب ليظهر الجدار المستطيل
    this.shell.g.scale.setScalar(lerp(1, 1.12, k) * puls('membrane') ** .5); this.shell.g.visible = k < .97; this.skin.material.uniforms.fade.value = (1 - k) * lerp(1, .8, inside); this.prot.visible = k < .4; this.green.visible = k > .03; const a = Math.max(.001, k); this.wallMesh.material.uniforms.fade.value = this.green.children[1].material.uniforms.fade.value = k; this.vac.material.uniforms.fade.value = k; this.vac.scale.set(.66 * a, .5 * a, .46 * a).multiplyScalar(1 + .012 * Math.sin(t * .8)).multiplyScalar(puls('vacuole')); this.wallMesh.scale.setScalar(lerp(.85, 1, k) * puls('wall') ** .5);
    this.cen.g.visible = this.lo.visible = this.li.visible = k < .95; this.cen.g.scale.setScalar(Math.max(.001, 1 - k)); this.free.visible = this.mt.visible = k < .5; this.mt.material.opacity = .32 * (1 - k * 2);
    this.mitos.forEach((o, i) => { o.p.lerpVectors(o.a, o.b, k).add(drift(o, .02)); q.setFromAxisAngle(Y, Math.sin(t * .35 + o.w) * .16 * calm).multiply(o.q); const z = puls('mito') * lerp(1, .82, k) * (i % 3 === 1 ? .86 : 1); M.compose(o.p, q, s.set(z * (1 + .03 * Math.sin(t + o.w)), z, z)); this.mo.setMatrixAt(i, M); this.mi.setMatrixAt(i, M); });
    this.lysos.forEach((o, i) => { o.p.copy(o.a).add(drift(o, .03)); const z = puls('lyso') * (1 - k) * (1 - .1 * (i % 3)) + .001; M.compose(o.p, q.setFromAxisAngle(Y, t * .3 + o.w), s.set(z, z, z)); this.lo.setMatrixAt(i, M); this.li.setMatrixAt(i, M); });
    this.chloros.forEach((o, i) => { o.p.copy(o.a).add(drift(o, .02)); const z = puls('chloro') * a; M.compose(o.p, q.setFromAxisAngle(Y, Math.sin(t * .3 + o.w) * .2 * calm).multiply(o.q), s.set(z, z, z)); this.co.setMatrixAt(i, M); this.ci.setMatrixAt(i, M); });
    // حويصلة تخرج من غولجي، وتسافر، ثم تندمج مع الغشاء
    this.cargo.forEach((c, i) => { c.u += dt * .07 * c.v * calm; if (c.u > 1) c.u -= 1; const u = ease(c.u), z = Math.min(1, c.u * 8, (1 - c.u) * 10) * (1 - k) + .001; v.copy(this.gol.g.position).lerp(c.to, u); v.y += Math.sin(u * Math.PI) * .12; if (v.distanceTo(this.nuc.g.position) < .4) v.sub(this.nuc.g.position).setLength(.4).add(this.nuc.g.position); this.ca.setMatrixAt(i, M.compose(v, q.identity(), s.set(z, z, z))); });
    for (const m of [this.mo, this.mi, this.lo, this.li, this.co, this.ci, this.ca]) m.instanceMatrix.needsUpdate = true;
  }
}
