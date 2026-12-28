// يبني planets/suit/emu/model.glb من نموذج ناسا "Extravehicular Mobility Unit"
// npm i three@0.188 three-mesh-bvh @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer draco3dgltf sharp
// node tools/planets/build_suit.mjs <nasa-emu.glb> <model.glb>
// الملف الأصلي: أسطح مكررة، ومواد شفافة بالخطأ، ولا هيكل فيه ولا حركة. هنا نزيل المكرر، ونخفف الأسطح، ونحسب الظلال الخفيفة، ونضيف العظام والحركات.
import * as THREE from 'three'; import { MeshBVH } from 'three-mesh-bvh'; import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize } from '@gltf-transform/functions'; import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'; import draco from 'draco3dgltf'; import sharp from 'sharp';
const [, , src, dst] = process.argv, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder });
const inDoc = await io.read(src), node = inDoc.getRoot().listNodes()[0], [tx, ty, tz] = node.getTranslation();

/* ---------- 1. المثلثات بلا تكرار، والقطع المتصلة ---------- */
const DROP = new Set([6, 8, 17, 18, 23, 24]), YAW = .215, tris = [], seen = new Set(), key = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
const rot = V(), up = V(0, 1, 0);
inDoc.getRoot().listMeshes()[0].listPrimitives().forEach((p, part) => {
  if (DROP.has(part)) return; const a = p.getAttribute('POSITION').getArray(), ix = p.getIndices().getArray(), uv = part === 11 ? p.getAttribute('TEXCOORD_0').getArray() : null;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [], k = []; for (let j = 0; j < 3; j++) { const n = ix[i + j]; rot.set(-(a[n * 3] + tx), -a[n * 3 + 2] + ty, -(a[n * 3 + 1] + tz)); k.push(key(rot.x, rot.y, rot.z)); rot.z += .17; rot.applyAxisAngle(up, YAW); rot.y -= .048; v.push(rot.x, rot.y, rot.z); }
    const id = [...k].sort().join(); if (seen.has(id) || new Set(k).size < 3) continue; seen.add(id); tris.push({ part, v, k, uv: uv && [0, 1, 2].flatMap(j => [uv[ix[i + j] * 2], uv[ix[i + j] * 2 + 1]]) });
  }
});
const par = new Map(), find = k => { let r = k; while (par.get(r) !== r) r = par.get(r); while (par.get(k) !== r) { const n = par.get(k); par.set(k, r); k = n; } return r; };
for (const t of tris) { for (const k of t.k) if (!par.has(k)) par.set(k, k); par.set(find(t.k[1]), find(t.k[0])); par.set(find(t.k[2]), find(t.k[0])); }
const comps = new Map(); for (const t of tris) { const r = find(t.k[0]); if (!comps.has(r)) comps.set(r, { list: [], box: new THREE.Box3(), n: {} }); const c = comps.get(r); c.list.push(t); c.n[t.part] = (c.n[t.part] || 0) + 1; for (let j = 0; j < 9; j += 3) c.box.expandByPoint(V(...t.v.slice(j, j + 3))); }

/* ---------- 2. دور كل قطعة: المادة والعظمة ---------- */
const FAB = 'fabric', HARD = 'hard', col = h => new THREE.Color(h), WHITE = col('#e9e7e1'), SHELL = col('#eceded');
for (const c of comps.values()) {
  const b = c.box, s = b.getSize(V()), m = b.getCenter(V()), n = c.list.length; let role = 'body';
  if (c.n[16] > 5000) role = 'lamp'; else if (c.n[13] > 2000) role = 'visor'; else if (n > 9000 && b.min.y > 1.7) role = 'helmet';
  else if (n > 15000 && s.y > 1.5) role = 'suit'; else if ((c.n[20] || c.n[21]) && n > 5000) role = 'arm'; else if (c.n[20] || c.n[21]) role = 'cap';
  else if ((c.n[0] || 0) > 4000) role = 'hand'; else if (n > 2000 && n < 2300 && b.max.y < 1) role = 'pocket'; else if (n === 1600) role = 'cuff';
  c.role = role; c.side = m.x > 0 ? 1 : -1; if (n > 700) console.log(role, c.side, n, b.min.toArray().map(x => x.toFixed(2)).join(), b.max.toArray().map(x => x.toFixed(2)).join());
}
const SOFT = new Set(['suit', 'arm', 'cap', 'hand', 'pocket', 'cuff']);
function look(c, t) {                                        // [المادة، اللون]
  const p = t.part;
  if (p === 11) return ['label', col('#ffffff')]; if (p === 13 && c.role === 'visor') return ['gold', col('#ffffff')];
  if (c.role === 'lamp') return p === 22 ? ['lamp', col('#fff1cf')] : [HARD, p === 16 ? col('#8d9094') : SHELL];
  if (p === 9) return [SOFT.has(c.role) || c.role === 'body' ? FAB : HARD, col('#c4161c')];
  if (p === 15) return [HARD, col('#d8782a')]; if (p === 22) return [HARD, col('#3b3e44')]; if (p === 1 || p === 7 || p === 16 || p === 13) return [HARD, col('#8f9296')];
  if (p === 4 || p === 5) return [HARD, col('#d3d5d6')];
  return SOFT.has(c.role) ? [FAB, WHITE] : [HARD, SHELL];
}

/* ---------- 3. تخفيف الأسطح ---------- */
const KEEP = { lamp: .05, visor: .4, helmet: .22, suit: .75, arm: .75, hand: .8, cap: .6, cuff: .35, pocket: .4 }, bags = {};
for (const c of comps.values()) {
  const groups = {}; for (const t of c.list) { const [mat, color] = look(c, t), k = mat + color.getHexString(); (groups[k] ??= { mat, color, list: [] }).list.push(t); }
  for (const g of Object.values(groups)) {
    const at = new Map(), P = [], UV = [], I = []; for (const t of g.list) for (let j = 0; j < 3; j++) { const k = t.k[j] + (t.uv ? '|' + t.uv.slice(j * 2, j * 2 + 2).map(x => x.toFixed(3)) : ''); if (!at.has(k)) { at.set(k, P.length / 3); P.push(...t.v.slice(j * 3, j * 3 + 3)); UV.push(...(t.uv ? t.uv.slice(j * 2, j * 2 + 2) : [0, 0])); } I.push(at.get(k)); }
    let ix = Uint32Array.from(I); const pos = Float32Array.from(P), want = Math.max(60, Math.floor(ix.length / 3 * (KEEP[c.role] ?? (g.list.length > 500 ? .35 : 1)))) * 3;
    if (want < ix.length) [ix] = MeshoptSimplifier.simplify(ix, pos, 3, want, .02, ['LockBorder']);
    (bags[g.mat] ??= []).push({ c, color: g.color, pos, uv: UV, ix });
  }
}

/* ---------- 4. العظام ---------- */
const box = (role, side) => [...comps.values()].find(c => c.role === role && (!side || c.side === side)).box, mid = (r, s) => box(r, s).getCenter(V());
const BONES = [['root', null, V(0, 0, 0)], ['body', 'root', V(0, 1.05, 0)]];
for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
  const cap = mid('cap', s), hand = box('hand', s), h = mid('hand', s), arm = box('arm', s), elbow = V(s > 0 ? arm.max.x - .085 : arm.min.x + .085, 1.25, arm.min.z + .1), wrist = V(h.x + s * .03, h.y + .01, hand.min.z + .03);
  BONES.push([`arm_${n}`, 'body', V(cap.x - s * .02, 1.52, cap.z)], [`fore_${n}`, `arm_${n}`, elbow], [`hand_${n}`, `fore_${n}`, wrist], [`thigh_${n}`, 'body', V(s * .13, .9, 0)], [`shin_${n}`, `thigh_${n}`, V(s * .14, .58, .1)], [`foot_${n}`, `shin_${n}`, V(s * .14, .13, 0)]);
}
const J = Object.fromEntries(BONES.map(([n, , p], i) => [n, { i, p }])); for (const [n, , p] of BONES) console.log(n, p.toArray().map(x => x.toFixed(2)).join());
function skin(c, p) {
  const w = {}, n = c.side > 0 ? 'L' : 'R', add = (k, x) => { if (x > .001) w[k] = (w[k] || 0) + x; };
  if (['arm', 'cap', 'hand'].includes(c.role)) {
    const a = J['arm_' + n].p, e = J['fore_' + n].p, h = J['hand_' + n].p, d1 = e.clone().sub(a).normalize(), d2 = h.clone().sub(e).normalize();
    const up1 = ss(p.clone().sub(a).dot(d1), -.13, .09), bis = d1.clone().add(d2).normalize(), el = ss(p.clone().sub(e).dot(bis), -.085, .085), wr = c.role === 'hand' ? ss(p.clone().sub(h).dot(d2), -.04, .02) : 0;
    add('body', 1 - up1); add('arm_' + n, up1 * (1 - el)); add('fore_' + n, up1 * el * (1 - wr)); add('hand_' + n, up1 * el * wr); return w;
  }
  if (c.role === 'suit' || c.role === 'pocket') {
    const leg = 1 - ss(p.y, .8, 1.0), kn = 1 - ss(p.y, .5, .66), an = 1 - ss(p.y, .09, .17), l = p.y < .72 ? (p.x > 0 ? 1 : 0) : ss(p.x, -.05, .05);
    add('body', 1 - leg); for (const [s, q] of [['L', l], ['R', 1 - l]]) { add('thigh_' + s, leg * (1 - kn) * q); add('shin_' + s, leg * kn * (1 - an) * q); add('foot_' + s, leg * kn * an * q); } return w;
  }
  return { body: 1 };
}

/* ---------- 5. تظليل الشقوق (AO) على الرؤوس ---------- */
const all = []; for (const l of Object.values(bags)) for (const g of l) for (const i of g.ix) all.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(all, 3)); const bvh = new MeshBVH(sg), ray = new THREE.Ray(), DIRS = Array.from({ length: 72 }, (_, i) => { const y = 1 - 2 * (i + .5) / 72, a = i * 2.39996, r = Math.sqrt(1 - y * y); return V(Math.cos(a) * r, y, Math.sin(a) * r); });
function ao(p, n) { let s = 0, w = 0; for (const d of DIRS) { const c = d.dot(n); if (c < .08) continue; w += c; ray.origin.copy(p).addScaledVector(n, .004); ray.direction.copy(d); const h = bvh.raycastFirst(ray, THREE.DoubleSide); s += c * (h ? clamp((h.distance - .01) / .45, 0, 1) ** .6 : 1); } return .28 + .72 * (s / w); }

/* ---------- 6. الملف ---------- */
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('suit'), acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
const joints = BONES.map(([n, parent, p]) => doc.createNode(n).setTranslation(p.clone().sub(parent ? J[parent].p : V()).toArray())); BONES.forEach(([, parent], i) => parent ? joints[J[parent].i].addChild(joints[i]) : scene.addChild(joints[i]));
const sk = doc.createSkin().setSkeleton(joints[0]).setInverseBindMatrices(acc('MAT4', new Float32Array(BONES.flatMap(([, , p]) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z).toArray())))); joints.forEach(j => sk.addJoint(j));
// نسيج القماش: حياكة دقيقة وثنيات ناعمة تتكرر بلا حدود ظاهرة
const N = 512, H = new Float32Array(N * N), r1 = (i, f) => { const x = Math.sin(i * 127.1 + f * 311.7) * 43758.5453; return x - Math.floor(x); };
const noise = (x, y, f) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, q = (a, b) => r1((a % f) + (b % f) * 57, f), s = t => t * t * (3 - 2 * t); return THREE.MathUtils.lerp(THREE.MathUtils.lerp(q(i, j), q(i + 1, j), s(u)), THREE.MathUtils.lerp(q(i, j + 1), q(i + 1, j + 1), s(u)), s(v)); };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; H[y * N + x] = 5 * noise(u, v, 5) + 2.6 * noise(u, v, 11) + 1.1 * noise(u, v, 23) + .34 * Math.sin(u * 128 * Math.PI) * Math.sin(v * 128 * Math.PI) + .3 * noise(u, v, 128); }
const px = Buffer.alloc(N * N * 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = (a, b) => H[((b + N) % N) * N + (a + N) % N], n = V(h(x - 1, y) - h(x + 1, y), h(x, y + 1) - h(x, y - 1), 1.1).normalize(); px.set([n.x, n.y, n.z].map(q => Math.round(q * 127.5 + 127.5)), (y * N + x) * 3); }
const cloth = doc.createTexture('cloth_normal').setMimeType('image/jpeg').setImage(await sharp(px, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 88, chromaSubsampling: '4:4:4' }).toBuffer());
const lab = doc.createTexture('label_base').setMimeType('image/png').setImage(await sharp(Buffer.from(inDoc.getRoot().listTextures()[3].getImage())).removeAlpha().png({ palette: true, colours: 32 }).toBuffer());
const MATS = {
  fabric: m => m.setRoughnessFactor(.88).setMetallicFactor(0).setNormalTexture(cloth).setNormalScale(.55), hard: m => m.setRoughnessFactor(.42).setMetallicFactor(0),
  gold: m => m.setBaseColorFactor([1, .62, .16, 1]).setRoughnessFactor(.07).setMetallicFactor(1), lamp: m => m.setRoughnessFactor(.2).setMetallicFactor(0).setEmissiveFactor([.9, .75, .45]), label: m => m.setRoughnessFactor(.5).setMetallicFactor(0).setBaseColorTexture(lab),
};
let total = 0;
for (const [name, list] of Object.entries(bags)) {
  const out = { p: [], n: [], u: [], c: [], j: [], w: [], i: [] }, at = new Map(), CREASE = name === 'fabric' ? .55 : name === 'gold' ? -1 : .78;
  for (const g of list) {
    const F = g.ix.length / 3, fn = [], by = new Map(), q = i => V(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
    for (let f = 0; f < F; f++) { const [a, b, c] = [0, 1, 2].map(j => q(g.ix[f * 3 + j])), n = b.sub(a).cross(c.sub(a)); fn.push(n); for (let j = 0; j < 3; j++) { const k = g.ix[f * 3 + j]; (by.get(k) || by.set(k, []).get(k)).push(f); } }
    for (let f = 0; f < F; f++) {
      const n0 = fn[f].clone().normalize(), ax = Math.abs(n0.x) > Math.abs(n0.y) && Math.abs(n0.x) > Math.abs(n0.z) ? 0 : Math.abs(n0.z) >= Math.abs(n0.y) ? 2 : 1;
      for (let j = 0; j < 3; j++) {
        const k = g.ix[f * 3 + j], p = q(k), n = V(); for (const o of by.get(k)) if (fn[o].clone().normalize().dot(n0) > CREASE) n.add(fn[o]); n.normalize();
        const uv = name === 'label' ? [g.uv[k * 2], g.uv[k * 2 + 1]] : name === 'fabric' ? [ax === 0 ? p.z : p.x, ax === 1 ? p.z : p.y].map(x => x * 3.2) : [0, 0];
        const id = [list.indexOf(g), k, ...n.toArray().map(x => x.toFixed(2)), ax * (name === 'fabric')].join(); if (!at.has(id)) {
          at.set(id, out.p.length / 3); out.p.push(...p.toArray()); out.n.push(...n.toArray()); out.u.push(...uv);
          const c = g.color.clone(); if (g.c.role === 'hand' && g.c.box) { const b = g.c.box, t = ss((p.z - b.min.z) / (b.max.z - b.min.z), .62, .8); c.lerp(col('#8fa0ad'), t * .8); } if (g.c.role === 'suit' && p.y < .035) c.lerp(col('#4a4d52'), .85);
          const s = name === 'gold' || name === 'lamp' ? 1 : ao(p, n); out.c.push(...c.toArray().map(x => Math.round(clamp(x * s, 0, 1) * 65535)), 65535);
          const w = Object.entries(skin(g.c, p)).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, b) => a + b[1], 0); for (let z = 0; z < 4; z++) { out.j.push(w[z] ? J[w[z][0]].i : 0); out.w.push(w[z] ? w[z][1] / sum : 0); }
        } out.i.push(at.get(id));
      }
    }
  }
  const m = doc.createMaterial(name).setDoubleSided(true); MATS[name](m); const prim = doc.createPrimitive().setMaterial(m).setIndices(acc('SCALAR', new Uint32Array(out.i))).setAttribute('POSITION', acc('VEC3', new Float32Array(out.p))).setAttribute('NORMAL', acc('VEC3', new Float32Array(out.n))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(out.j))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(out.w)));
  if (name === 'fabric' || name === 'label') prim.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(out.u))); if (name !== 'gold') prim.setAttribute('COLOR_0', acc('VEC4', new Uint16Array(out.c)).setNormalized(true));
  scene.addChild(doc.createNode('suit_' + name).setMesh(doc.createMesh(name).addPrimitive(prim)).setSkin(sk)); total += out.i.length / 3; console.log(name, out.i.length / 3, out.p.length / 3);
}
console.log('triangles', total);

/* ---------- 7. الحركات ---------- */
const TAU = Math.PI * 2, E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
function clip(name, len, pose, move) {                      // pose(t من 0 إلى 1) يعيد دوران العظام
  const a = doc.createAnimation(name), n = Math.round(len * 12), T = acc('SCALAR', new Float32Array(Array.from({ length: n + 1 }, (_, i) => i / n * len))), rows = Array.from({ length: n + 1 }, (_, i) => pose(i / n));
  const put = (bone, path, type, arr) => { const s = doc.createAnimationSampler().setInput(T).setOutput(acc(type, new Float32Array(arr))); a.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(joints[J[bone].i]).setTargetPath(path).setSampler(s)); };
  for (const [b] of BONES.slice(1)) put(b, 'rotation', 'VEC4', rows.flatMap(r => (r[b] || E(0, 0, 0)).toArray()));
}
const drift = (t, k = 1) => { const s = (f, o = 0) => Math.sin(TAU * (t * f + o)); return {
  body: E(.05 * s(1) * k, .04 * s(1, .3) * k, .045 * s(1, .6) * k), thigh_L: E(-.10 + .07 * s(1, .1), 0, .05), thigh_R: E(.02 + .07 * s(1, .55), 0, -.05), shin_L: E(.16 + .08 * s(1, .2), 0, 0), shin_R: E(.10 + .08 * s(1, .7), 0, 0), foot_L: E(.05 + .04 * s(2), 0, 0), foot_R: E(.07 + .04 * s(2, .4), 0, 0) }; };
clip('Float', 9, t => drift(t));
clip('Fly', 4, t => { const d = drift(t, .5); d.body = E(.24, 0, .03 * Math.sin(TAU * t)); d.thigh_L = E(.22, 0, .04); d.thigh_R = E(.3, 0, -.04); d.shin_L = E(.3 + .05 * Math.sin(TAU * t), 0, 0); d.shin_R = E(.22, 0, 0); return d; });
const dirArm = J.fore_L.p.clone().sub(J.arm_L.p).normalize(), dirFore = J.hand_L.p.clone().sub(J.fore_L.p).normalize();
clip('Wave', 5, t => {
  const d = drift(t * .555), k = ss(t, 0, .2) * (1 - ss(t, .8, 1)), w = Math.sin(TAU * t * 5) * .3 * ss(t, .18, .26) * (1 - ss(t, .74, .82));
  const A = new THREE.Quaternion().setFromUnitVectors(dirArm, V(.93, -.12, .34).normalize()), F = new THREE.Quaternion().setFromUnitVectors(dirFore, V(.12 + w, 1, .22).normalize().applyQuaternion(A.clone().invert())), I = E(0, 0, 0);
  d.arm_L = I.clone().slerp(A, k); d.fore_L = I.clone().slerp(F, k); d.hand_L = I.clone().slerp(E(0, 0, w * .5), k); return d; });
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD|WEIGHTS)(_\d)?$/, quantizeNormal: 10, quantizeTexcoord: 14 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(dst, doc);
