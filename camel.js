// الجمل: التحميل والحركة والالتفات والمؤثرات التعليمية على الجسم
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const REAL = 1.15;            // يجعل قمة السنام على ارتفاع 2.15 م تقريبًا
const WALK = 1.017;                  // م/ث: سرعة القدم الثابتة في لقطة المشي
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;

// النقاط: عظمة + إزاحة بمحاور الجمل (x يساره، y أعلى، z أمامه)، واتجاه الظهور، ومركز التوهج في فضاء المجسم
export const SPOTS = {
  hump: { label: 'السنام', bone: 'Back002', off: [0, 0, 0], n: [0, 1, 0], glow: [0, .02, 1.78], r: .42 },
  eye:  { label: 'العين', bone: 'Eye_L', off: [.02, .01, .01], n: [1, 0, .4], glow: [0, 1.343, 1.76], r: .16 },
  nose: { label: 'الأنف', bone: 'UpperNose002_L', off: [0, .03, .03], n: [0, .4, 1], glow: [0, 1.56, 1.72], r: .12 },
  mouth:{ label: 'الفم', bone: 'Jaw', off: [0, -.07, .06], n: [0, -.2, 1], glow: [0, 1.5, 1.63], r: .15 },
  body: { label: 'حرارة الجسم', bone: 'Belly001', off: [.36, .1, 0], n: [1, 0, 0], glow: [0, 0, 1.2], r: 3 },
  foot: { label: 'الخُفّ', bone: 'FrontFoot_L', off: [.05, .02, .1], n: [.5, .2, 1], glow: [-.13, .8, .05], r: .3 },
};

async function fetchBytes(url, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const total = 4109900, reader = r.body?.getReader();
  if (!reader) return r.arrayBuffer();
  const parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; onProgress(Math.min(1, n / total)); }
  return new Blob(parts).arrayBuffer();
}

export async function loadCamel(url, onProgress) {
  const bytes = await fetchBytes(url, onProgress);
  // بعض الاستضافات تمنع fetch لعناوين blob، فنجبر المحمّل على استعمال <img>
  const cib = self.createImageBitmap; self.createImageBitmap = undefined;
  let gltf;
  try { gltf = await new GLTFLoader().parseAsync(bytes, ''); } finally { self.createImageBitmap = cib; }
  return new Camel(gltf);
}

export class Camel {
  constructor(gltf) {
    this.root = new THREE.Group();                 // الموضع والاتجاه والحجم، وأمام الجمل هو +Z
    const model = gltf.scene; model.rotation.y = Math.PI; model.scale.setScalar(REAL);
    this.root.add(model);
    this.u = { uGlow: { value: 0 }, uC: { value: V(0, 0, 0) }, uR: { value: .3 }, uCol: { value: new THREE.Color(0xffb347) }, uHump: { value: 0 }, uHeat: { value: 0 }, uHeatCol: { value: new THREE.Color() } };
    this.bones = {};
    model.traverse(o => {
      if (o.isBone) this.bones[o.name.replace(/_0?\d+$/, '')] ??= o;
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        this.patch(o.material);
        for (const t of ['map', 'normalMap', 'roughnessMap']) if (o.material[t]) o.material[t].anisotropy = 8;
      }
    });
    // الوبر على مرحلتين: قلب معتم ثم أطراف شفافة ناعمة
    let hair; model.traverse(o => { if (o.isMesh && /Hair/.test(o.material.name)) hair = o; });
    hair.material.alphaTest = .55;
    const soft = hair.clone(); soft.material = hair.material.clone(); this.patch(soft.material);
    Object.assign(soft.material, { transparent: true, alphaTest: .04, depthWrite: false });
    soft.bind(hair.skeleton, hair.bindMatrix); soft.castShadow = false; soft.renderOrder = 2;
    hair.parent.add(soft);

    this.mixer = new THREE.AnimationMixer(model);
    const [idle, look, walk] = gltf.animations.map(a => this.mixer.clipAction(a));
    this.clips = { idle, look, walk };
    for (const a of [idle, look, walk]) { a.play(); a.setEffectiveWeight(0); }
    idle.setEffectiveWeight(1);
    this.w = { idle: 1, look: 0, walk: 0 }; this.idleT = 0;
    this.neck = ['Neck001', 'Neck002', 'Neck003', 'Neck004', 'Neck005', 'Neck006', 'Head'].map(n => this.bones[n]).filter(Boolean);
    this.posed = [...this.neck, ...['Jaw', 'Ear001_L', 'Ear001_R', 'UpperNose001_L', 'UpperNose001_R', 'LowerNose001_L', 'LowerNose001_R', 'Tail001', 'Tail002'].map(n => this.bones[n]).filter(Boolean)];
    this.saved = this.posed.map(b => b.quaternion.clone());
    this.yaw = 0; this.pitch = 0; this.jaw = 0; this.nostril = 0; this.t = 0;
    this.fx = { jaw: 0, nostril: 0, ears: 0 };
    this.goal = null; this.size = 1; this.sizeTo = 1; this.phase = 0; this.onStep = () => {};
  }

  patch(m) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uHump; varying vec3 vBind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vBind = position;
          float hw = smoothstep(1.52, 1.86, position.z) * smoothstep(.62, .25, length(position.xy - vec2(0., .02))) * uHump;
          transformed.z -= hw * .2; transformed.x += hw * .13;`);
      const fur = m.name === 'Camel';
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uGlow,uR,uHeat; uniform vec3 uC,uCol,uHeatCol; varying vec3 vBind;
          float fh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}
          float fn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          ${fur ? `float fd = smoothstep(2.6, .5, length(vViewPosition));
          if (fd > 0.) { float f1 = fn(vBind * vec3(520., 520., 70.) + fn(vBind * 40.) * 6.), f2 = fn(vBind * vec3(190., 190., 40.)); diffuseColor.rgb *= 1. + fd * ((f1 - .5) * .5 + (f2 - .5) * .28); }` : ''}
          float gd = 1. - smoothstep(uR * .45, uR, distance(vBind, uC));
          totalEmissiveRadiance += uCol * gd * uGlow;
          diffuseColor.rgb = mix(diffuseColor.rgb, uHeatCol * (.35 + diffuseColor.g), uHeat * .75);
          totalEmissiveRadiance += uHeatCol * uHeat * .12;`);
    };
    m.customProgramCacheKey = () => 'camel' + m.alphaTest + m.name;
  }

  spotWorld(id, out = V(0, 0, 0)) {
    const s = SPOTS[id], b = this.bones[s.bone];
    b.getWorldPosition(out);
    const o = V(...s.off).multiplyScalar(this.size * REAL).applyQuaternion(this.facing(id));
    if (id === 'hump') { out.copy(this.root.position); o.set(0, 1.9 * this.size * REAL, 0); }
    return out.add(o);
  }
  spotNormal(id) { return V(...SPOTS[id].n).normalize().applyQuaternion(this.facing(id)); }
  facing(id) { return /eye|nose|mouth/.test(id) ? this.root.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw)) : this.root.quaternion; }

  walkTo(p, stop = 0, done = null) { this.goal = { p: p.clone(), stop, done, start: this.t }; }
  halt() { this.goal = null; }

  update(dt, eye) {
    this.t += dt;
    this.size = damp(this.size, this.sizeTo, 5, dt); this.root.scale.setScalar(this.size);
    // المشي نحو الهدف مع الدوران التدريجي
    let walking = 0;
    if (this.goal) {
      const d = this.goal.p.clone().sub(this.root.position); d.y = 0;
      const dist = d.length(), want = Math.atan2(d.x, d.z);
      let turn = want - this.root.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (dist > this.goal.stop + .05 && this.t - this.goal.start < 25) {
        walking = 1;
        this.root.rotation.y += clamp(turn, -dt * .9, dt * .9);
        // يدور في مكانه أولًا إن كان الهدف خلفه، ثم يتقدم
        const fwd = Math.max(0, Math.cos(turn)) ** 2;
        const v = WALK * this.size * this.w.walk * fwd * dt;
        this.root.position.x += Math.sin(this.root.rotation.y) * Math.min(v, dist);
        this.root.position.z += Math.cos(this.root.rotation.y) * Math.min(v, dist);
      } else { const f = this.goal.done; this.goal = null; f?.(); }
    }
    this.idleT += dt;
    const looking = !walking && this.idleT % 22 > 13 ? 1 : 0;   // يتناوب بين وضعيتي وقوف
    const to = { walk: walking, look: looking * (1 - walking), idle: (1 - looking) * (1 - walking) };
    let sum = 0; for (const k in to) sum += this.w[k] = damp(this.w[k], to[k], k === 'walk' ? 5 : 3, dt);
    for (const k in to) this.clips[k].setEffectiveWeight(this.w[k] / sum);

    this.posed.forEach((b, i) => b.quaternion.copy(this.saved[i]));
    this.mixer.update(dt);
    this.posed.forEach((b, i) => this.saved[i].copy(b.quaternion));
    this.root.updateMatrixWorld(true);

    if (walking) {
      const ph = Math.floor(this.clips.walk.time / 1.625 * 4);
      if (ph !== this.phase) { this.phase = ph; this.onStep(ph); }
    }

    // العنق يرتفع ويلتفت نحو المشاهد، ثم يصحّح الرأس اتجاه الوجه
    const up = V(0, 1, 0), head = this.bones.Head, k = walking ? .35 : 1;
    const hp = head.getWorldPosition(V(0, 0, 0)), base = this.bones.Neck001.getWorldPosition(V(0, 0, 0));
    const inv = this.root.quaternion.clone().invert();
    const dir = eye.clone().sub(base).applyQuaternion(inv), cur = hp.clone().sub(base).applyQuaternion(inv);
    const ang = Math.atan2(dir.x, dir.z), seen = clamp((2.6 - Math.abs(ang)) * 1.6, 0, 1);
    const near = clamp(1.6 - Math.hypot(dir.x, dir.z) / (3 * this.size), 0, 1);
    this.attend = damp(this.attend ?? 0, seen * k * (this.t % 26 > 20 && near < .3 ? .25 : 1), 1.6, dt);
    const lift = Math.max(0, .46 - Math.atan2(cur.y, Math.hypot(cur.x, cur.z))) * this.attend;
    this.yaw = damp(this.yaw, clamp(ang - Math.atan2(cur.x, cur.z), -1.15, 1.15) * seen * k, 2.2, dt);
    const side0 = V(1, 0, 0).applyQuaternion(this.root.quaternion);
    this.lift = damp(this.lift ?? 0, lift, 3, dt);
    this.neck.slice(0, 3).forEach(b => this.turn(b, side0, -this.lift * .62));
    for (const b of this.neck) this.turn(b, up, this.yaw / this.neck.length);
    const side = side0.clone().applyAxisAngle(up, this.yaw);
    const h2 = head.getWorldPosition(V(0, 0, 0)), face = this.bones.UpperNose002_L.getWorldPosition(V(0, 0, 0)).sub(h2), to2 = eye.clone().sub(h2);
    const fe = Math.atan2(face.y, Math.hypot(face.x, face.z)), te = clamp(Math.atan2(to2.y, Math.hypot(to2.x, to2.z)) - .12, -.8, .15);
    this.pitch = damp(this.pitch, clamp(fe - te, -1.2, 1.2) * this.attend, 3, dt);
    this.turn(this.bones.Neck006, side, this.pitch * .35); this.turn(head, side, this.pitch * .65);

    // الفك والأذنان والمنخران والذيل
    const chew = Math.max(0, Math.sin(this.t * 5.2)) * .06 * (this.t % 9 < 4 ? 1 : 0);
    this.jaw = damp(this.jaw, this.fx.jaw, 9, dt);
    this.turn(this.bones.Jaw, side, this.jaw * .42 + chew * (1 - this.jaw));
    const fwd = V(0, 0, 1).applyQuaternion(this.root.quaternion).applyAxisAngle(up, this.yaw);
    const flick = this.t % 6.5 < .5 ? Math.sin((this.t % 6.5) * 25) * .25 : 0;
    this.turn(this.bones.Ear001_L, fwd, flick - this.fx.ears * .5);
    this.turn(this.bones.Ear001_R, fwd, (this.t + 2) % 8 < .4 ? Math.sin(this.t * 25) * .25 : this.fx.ears * .5);
    this.turn(this.bones.Tail001, fwd, Math.sin(this.t * 1.7) * .16); this.turn(this.bones.Tail002, fwd, Math.sin(this.t * 1.7 - .7) * .2);
    this.nostril = damp(this.nostril, this.fx.nostril, 4, dt);
    for (const s of ['L', 'R']) {
      this.turn(this.bones['UpperNose001_' + s], side, this.nostril * .16);
      this.turn(this.bones['LowerNose001_' + s], side, -this.nostril * .16);
    }
    this.root.updateMatrixWorld(true);
  }

  // تدوير عظمة حول محور عالمي
  turn(b, axis, a) {
    if (!b || !a) return;
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    const local = axis.clone().applyQuaternion(pq.invert());
    b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(local, a));
    b.updateMatrixWorld(true);
  }
}
