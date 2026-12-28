// الحيوان: التحميل والحركة والالتفات والتوهج التعليمي. كل ما يخص حيوانًا بعينه يأتي من animals/<الاسم>/animal.json
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/addons/libs/meshopt_decoder.module.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, damp, smoothstep } = THREE.MathUtils, UP = V(0, 1, 0);
const clean = n => THREE.PropertyBinding.sanitizeNodeName(n);     // المحمّل يحذف النقاط من أسماء العظام

async function fetchBytes(url, total, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const reader = r.body?.getReader();
  if (!reader) return r.arrayBuffer();
  const parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; onProgress(Math.min(1, n / total)); }
  return new Blob(parts).arrayBuffer();
}

export async function loadAnimal(id, cfg, onProgress = () => {}) {
  const bytes = await fetchBytes(`animals/${id}/model.glb`, cfg.bytes, onProgress);
  // فك الصور خارج الخيط الرئيسي يمنع التعثر. وبعض الاستضافات تمنع fetch لعناوين blob، فهناك نجبر المحمّل على استعمال <img>
  const cib = self.createImageBitmap, probe = URL.createObjectURL(new Blob(['1'])), open = await fetch(probe).then(r => r.ok, () => false); URL.revokeObjectURL(probe);
  if (!open) self.createImageBitmap = undefined;
  let gltf;
  try { gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, ''); } finally { self.createImageBitmap = cib; }
  // driver: ملف اختياري لحيوان يحتاج إلى حركات خاصة. من دونه تكفي البيانات
  const Kind = cfg.driver ? (await import(`./${cfg.driver}?v=26`)).default : Animal;
  return new Kind(gltf, cfg, id);
}

export class Animal {
  constructor(gltf, cfg, id) {
    this.id = id; this.cfg = cfg; this.spots = cfg.spots; this.flip = {};
    this.root = new THREE.Group();                 // الموضع والاتجاه والحجم، وأمام الحيوان هو +Z
    const model = this.model = gltf.scene; model.rotation.y = THREE.MathUtils.degToRad(cfg.turn || 0); model.scale.setScalar(cfg.scale);
    this.root.add(model);
    this.u = { uGlow: { value: 0 }, uC: { value: Array.from({ length: 5 }, () => V()) }, uN: { value: 1 }, uR: { value: .3 }, uMir: { value: V() }, uCol: { value: new THREE.Color(0xff9a2e) },
      uShC: { value: V() }, uShR: { value: 1 }, uShCol: { value: new THREE.Color(0) } };
    this.bones = {}; this.bind = {};
    model.traverse(o => {
      if (o.isBone) this.bones[this.boneName(o.name)] ??= o;
      if (o.isSkinnedMesh) this.skin ??= o.skeleton;
      if (o.isSkinnedMesh) o.skeleton.bones.forEach((b, i) => { this.bind[b.name] ??= V().setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert()); });
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (!o.material.userData.patched) { o.material.userData.patched = true; this.patch(o.material); }
        if (o.material.alphaTest && (o.geometry.index?.count || 0) > 60000) this.comb(o);
        for (const t of ['map', 'normalMap', 'roughnessMap']) if (o.material[t]) o.material[t].anisotropy = 8;
      }
    });
    if (cfg.shine) { this.u.uShC.value.copy(this.bindAt(cfg.shine.bone, cfg.shine.off)); this.u.uShR.value = cfg.shine.r; this.u.uShCol.value.set(cfg.shine.color).multiplyScalar(cfg.shine.power); }
    this.mixer = new THREE.AnimationMixer(model); this.gltf = gltf;
    this.t = 0; this.yaw = 0; this.pitch = 0; this.goal = null; this.size = this.sizeTo = cfg.sizes.start; this.phase = 0; this.onStep = () => {};
    this.setup();
  }
  boneName(n) { return n; }

  // الفرو أثقل ما في المشهد. نرتّب خصله ترتيبًا مبعثرًا، فيكون أي جزء من أول القائمة موزعًا على الجسم كله:
  // الظل يكتفي بثلثها، والأجهزة البطيئة ترسم أغلبها
  comb(o) {
    const g = o.geometry, ix = g.index.array, n = ix.length, up = new Uint32Array(g.attributes.position.count).map((_, i) => i);
    const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < n; i += 3) { const a = top(ix[i]); up[top(ix[i + 1])] = a; up[top(ix[i + 2])] = a; }
    const B = 20, bin = new Uint8Array(n / 3), size = new Uint32Array(B + 1);
    for (let t = 0; t < bin.length; t++) size[(bin[t] = (Math.imul(top(ix[t * 3]), 2654435761) >>> 16) % B) + 1]++;
    for (let i = 0; i < B; i++) size[i + 1] += size[i];
    const out = new ix.constructor(n), ends = size.slice(1);
    for (let t = 0; t < bin.length; t++) { const k = 3 * size[bin[t]]++; out[k] = ix[t * 3]; out[k + 1] = ix[t * 3 + 1]; out[k + 2] = ix[t * 3 + 2]; }
    g.setIndex(new THREE.BufferAttribute(out, 1));
    const cut = k => ends[Math.max(0, Math.round(k * B) - 1)] * 3;
    o.onBeforeShadow = () => { g.drawRange.count = cut(.35); }; o.onAfterShadow = () => { g.drawRange.count = cut(this.fur); };
    (this.coats ??= []).push(() => { g.drawRange.count = cut(this.fur); }); this.fur = 1;
  }
  // k: نصيب الفرو المرسوم، من 0 إلى 1
  thin(k) { this.fur = k; this.coats?.forEach(f => f()); }
  bone(n) { return this.bones[n] || this.bones[clean(n)]; }
  bindAt(bone, off = [0, 0, 0]) { return this.bind[clean(bone)].clone().add(V(...off)); }

  setup() {
    const c = this.cfg; this.acts = {}; this.w = {};
    for (const a of this.gltf.animations) { const x = this.acts[a.name] = this.mixer.clipAction(a); x.play(); x.setEffectiveWeight(0); this.w[a.name] = 0; }
    this.w[c.clips.idle] = 1; this.act = null;
    this.chain = (c.look?.bones || []).map(n => this.bone(n)); this.jaw = c.jaw && this.bone(c.jaw.bone); this.kept = this.jaw ? [...this.chain, this.jaw] : this.chain; this.saved = this.kept.map(b => b.quaternion.clone());
  }

  patch(m) {
    const mask = this.cfg.shine ? 'float shine = (1. - smoothstep(uShR * .5, uShR, distance(vBind, uShC))) * smoothstep(.02, .12, diffuseColor.r - diffuseColor.g * 1.3) * pow(saturate(dot(normal, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += uShCol * shine * (diffuseColor.r + .05);' : '';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow,uR,uN,uShR; uniform vec3 uC[5],uCol,uMir,uShC,uShCol; varying vec3 vBind;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 gp = mix(vBind, abs(vBind), uMir); float gm = distance(gp, uC[0]);
          for (int i = 1; i < 5; i++) if (float(i) < uN) gm = min(gm, distance(gp, uC[i]));
          float gk = (1. - smoothstep(uR * .4, uR, gm)) * uGlow, gl = dot(diffuseColor.rgb, vec3(.3, .5, .2));
          diffuseColor.rgb *= mix(vec3(1.), uCol * 1.25 + .06, saturate(gk * 1.7) * smoothstep(.22, .6, gl));   // الفرو الفاتح لا يُظهر الضوء، فنلوّنه
          totalEmissiveRadiance += uCol * gk * (.25 + 2.2 * min(gl, .35)); ${mask}`);
    };
    m.customProgramCacheKey = () => this.id + m.alphaTest + m.name;
  }

  get ext() { return this.size * this.cfg.unit; }          // الحجم الظاهر مقارنة بالجمل (الجمل = 1)
  get extTo() { return this.sizeTo * this.cfg.unit; }

  spotWorld(id, out = V()) {
    const s = this.spots[id];
    // at: موضع على سطح المجسم نفسه (atR للجهة اليمنى)، فتتبع النقطة الجزء حين يتحرك. ومن دونه: العظمة مع إزاحة
    if (s.at) {
      const b = this.bone(this.sideBone(id)); if (this.flip[id] && s.atR) out.set(...s.atR); else { out.set(...s.at); if (this.flip[id]) out[s.mirror || 'x'] *= -1; }
      return out.applyMatrix4(this.skin.boneInverses[this.skin.bones.indexOf(b)]).applyMatrix4(b.matrixWorld);
    }
    this.bone(this.sideBone(id)).getWorldPosition(out);
    return out.add(V(...s.off).multiply(this.sideOf(id)).multiplyScalar(this.size).applyQuaternion(this.facing(id)));
  }
  spotNormal(id) { return V(...this.spots[id].n).normalize().multiply(this.sideOf(id)).applyQuaternion(this.facing(id)); }
  // flip: الجزء معروض على الجهة اليمنى من الجسم بدل اليسرى، حتى يراه من يقف هناك
  sideOf(id) { return V(this.flip[id] ? -1 : 1, 1, 1); }
  sideBone(id) { const n = this.spots[id].bone, r = n.replace(/([._])L$/, '$1R'); return this.flip[id] && this.bone(r) ? r : n; }
  facing(id) { return this.spots[id].head ? this.root.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, this.yaw)) : this.root.quaternion; }
  middle(out = V()) { return out.copy(this.root.position).setY(this.root.position.y + (this.cfg.hover || 0)); }
  hit(ray) {
    const l = ray.clone().applyMatrix4(this.root.matrixWorld.clone().invert()), [a, b] = this.cfg.body, y = this.model.position.y;
    return !!l.intersectBox(new THREE.Box3(V(a[0], a[1] + y, a[2]), V(b[0], b[1] + y, b[2])), V());
  }

  walkTo(p, stop = 0, done = null) { this.goal = { p: p.clone(), stop, done, start: this.t }; }
  halt() { this.goal = null; }
  // يمشي نحو الهدف مع دوران تدريجي، ويعيد 1 أثناء المشي
  stride(dt, weight) {
    if (!this.goal) return 0;
    const w = this.cfg.walk, d = this.goal.p.clone().sub(this.root.position); d.y = 0;
    const dist = d.length(), want = Math.atan2(d.x, d.z); let turn = want - this.root.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (dist > this.goal.stop + .05 && this.t - this.goal.start < 25) {
      const rate = w.turn || .9; this.root.rotation.y += clamp(turn, -dt * rate, dt * rate);
      // يدور في مكانه أولًا إن كان الهدف خلفه، ثم يتقدم
      const v = Math.min(dist, w.speed * (w.fixed ? 1 : this.size) * weight * Math.max(0, Math.cos(turn)) ** 2 * dt);
      this.root.position.x += Math.sin(this.root.rotation.y) * v; this.root.position.z += Math.cos(this.root.rotation.y) * v;
      return 1;
    }
    const f = this.goal.done; this.goal = null; f?.(); return 0;
  }

  // cues: [[لحظة في اللقطة، صوت]]. stretch: [من، إلى، سرعة] يمدّ جزءًا من اللقطة، مثل عواء طويل.
  // act: لقطة تُعرض بدل الوقوف. swing يكررها ذهابًا وإيابًا بين from وto
  play(act) { this.act = act && { ...act, t: 0, cues: [...(act.cues || [])] }; if (act) { const a = this.acts[act.clip]; a.time = act.from || 0; } }
  react() { if (this.cfg.react) this.play({ ...this.cfg.react, once: true }); }
  begin(id) {
    const s = this.spots[id]; if (!s) return;
    this.goal = null; this.slow = s.slow || 1; this.play(s.clip ? s : null);
    const ax = V(1, 1, 1), across = Object.values(this.spots).find(q => q.mirror)?.mirror || 'x'; if (this.flip[id]) ax[across] = -1;   // المحور العرضي للنموذج
    const n = s.chain ? s.chain.map(b => this.bindAt(b)) : [s.glow ? V(...s.glow) : this.bindAt(this.sideBone(id), s.goff && V(...s.goff).multiply(ax).toArray())];
    n.forEach((p, i) => { if (s.mirror) p[s.mirror] = Math.abs(p[s.mirror]); this.u.uC.value[i].copy(p); });
    this.u.uN.value = n.length; this.u.uR.value = s.r; this.u.uMir.value.set(0, 0, 0); if (s.mirror) this.u.uMir.value[s.mirror] = 1;
  }
  end() { this.slow = 1; if (this.act && !this.act.once) this.act = null; }
  // يُستدعى في كل إطار أثناء شرح جزء. k من 0 إلى 1، وt بالثواني
  story(id, k, t) {
    const s = this.spots[id]; if (!s) return;
    this.glowTo = (s.power || .4) * (s.pulse ? .25 + .75 * Math.max(0, Math.sin(t * Math.PI * 2 * s.pulse)) ** 2 : s.tint ? 1 : (.8 + .3 * Math.sin(t * 4)) * (k < .5 ? 1 : .35));
    if (s.tint) this.u.uCol.value.set(s.tint[0]).lerp(new THREE.Color(s.tint[1]), smoothstep(k, .35, .8)); else this.u.uCol.value.set(0xff9a2e);
  }

  update(dt, eye) {
    const c = this.cfg, u = this.u; this.t += dt;
    this.size = damp(this.size, this.sizeTo, 5, dt); this.root.scale.setScalar(this.size);
    if (c.hover) this.model.position.y = (c.hover + (c.bob || 0) * Math.sin(this.t * 1.3)) / this.size;   // ارتفاع الطيران لا يتغير مع الحجم
    const walking = this.stride(dt, this.w[c.clips.walk]), a = this.act;
    if (a && walking) this.act = null;
    if (a) {
      const x = this.acts[a.clip], to = a.to || x.getClip().duration; a.t += dt;
      while (a.cues.length && x.time >= a.cues[0][0]) { const n = a.cues.shift()[1]; this.onCue?.(Array.isArray(n) ? n[Math.random() * n.length | 0] : n); }   // صوت الحيوان حين يفتح فمه
      if (a.once && x.time >= to - .05) this.act = null;
      else if (a.swing) { const n = (to - a.from) / 1.1, p = (a.t / n) % 2; x.time = a.from + (to - a.from) * (.5 - .5 * Math.cos(Math.PI * p)); }
    }
    const lead = walking ? c.clips.walk : this.act?.clip || c.clips.idle; let sum = 0;
    for (const n in this.w) sum += this.w[n] = damp(this.w[n], n === lead ? 1 : 0, 4.5, dt);
    for (const n in this.w) { const x = this.acts[n]; x.setEffectiveWeight(this.w[n] / sum); x.setEffectiveTimeScale(n === this.act?.clip && this.act.swing ? 0 : n === this.act?.clip && this.act.stretch && x.time > this.act.stretch[0] && x.time < this.act.stretch[1] ? this.act.stretch[2] : n === c.clips.walk && walking ? c.walk.rate || 1 : this.slow || 1); }
    this.kept.forEach((b, i) => b.quaternion.copy(this.saved[i]));
    this.mixer.update(dt);
    this.kept.forEach((b, i) => this.saved[i].copy(b.quaternion));
    if (this.jaw) this.jaw.rotateX(c.jaw.close * (this.w[c.clips.idle] + this.w[c.clips.walk]) / sum);   // إغلاق الفم في الوقوف والمشي
    this.root.updateMatrixWorld(true);
    if (walking && c.walk.steps) { const x = this.acts[c.clips.walk], ph = Math.floor(x.time / x.getClip().duration * c.walk.steps); if (ph !== this.phase) { this.phase = ph; this.onStep(ph); } }
    if (this.chain.length) this.lookAt(dt, eye, walking ? .3 : this.act ? .15 : 1);
    u.uGlow.value = damp(u.uGlow.value, this.glowTo || 0, this.glowTo ? 9 : 5, dt); this.glowTo = 0;
  }
  lookAt(dt, eye, k) {
    const { yaw, pitch } = this.cfg.look, head = this.chain.at(-1), d = eye.clone().sub(head.getWorldPosition(V())).applyQuaternion(this.root.quaternion.clone().invert());
    const ang = Math.atan2(d.x, d.z), seen = clamp((2.6 - Math.abs(ang)) * 1.6, 0, 1) * k;
    this.yaw = damp(this.yaw, clamp(ang, -yaw, yaw) * seen, 2.4, dt); this.pitch = damp(this.pitch, clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -pitch, pitch) * seen, 2.4, dt);
    const side = V(1, 0, 0).applyQuaternion(this.root.quaternion).applyAxisAngle(UP, this.yaw), n = this.chain.length;
    for (const b of this.chain) { this.turn(b, UP, this.yaw / n); this.turn(b, side, this.pitch / n); }
    this.root.updateMatrixWorld(true);
  }

  // تدوير عظمة حول محور عالمي
  turn(b, axis, a) {
    if (!b || !a) return;
    const local = axis.clone().applyQuaternion(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(local, a)); b.updateMatrixWorld(true);
  }
  dispose() {
    this.mixer.stopAllAction(); this.root.removeFromParent();
    this.root.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); o.skeleton?.dispose(); for (const k in o.material) if (o.material[k]?.isTexture) o.material[k].dispose(); o.material.dispose(); });
  }
}
