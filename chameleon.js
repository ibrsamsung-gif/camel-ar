// الحرباء: عينان مستقلتان، ولسان يصيد ذبابة، ولون يتغيّر، وأقدام ثابتة على الغصن. كل حركتها محسوبة هنا، لأن المجسم الأصلي ثابت
import * as THREE from 'three';
import { Animal, V } from './animal.js?v=17';

const { clamp, damp, smoothstep } = THREE.MathUtils, UP = V(0, 1, 0), Q = () => new THREE.Quaternion();
const LEGS = [['arm_L', 'fore_L', 'hand_L'], ['arm_R', 'fore_R', 'hand_R'], ['thigh_L', 'shin_L', 'foot_L'], ['thigh_R', 'shin_R', 'foot_R']];
// مسار قطرة الماء من الخوذة إلى زاوية الفم، على جهتي الرأس
const DRIP = { L: [[-38.2, 176.3, .3], [-36.3, 167.3, 4], [-34.3, 158.3, 7.2], [-33, 148.3, 9.5], [-35.8, 137.3, 10], [-39.7, 133.9, 10.7]], R: [[-37.7, 176.3, -1.3], [-33.3, 167.3, -4.9], [-29.1, 158.3, -7.8], [-26.3, 148.3, -9.8], [-28.9, 137.3, -9.7], [-32.6, 133.9, -9.7]] };

export default class Chameleon extends Animal {
  setup() {
    this.gltf.animations = [new THREE.AnimationClip(this.cfg.clips.idle, 1, [])]; super.setup();
    const all = [...this.skin.bones], m = this.model; this.kept = all; this.saved = all.map(b => b.quaternion.clone());
    this.home = new Map(all.map(b => [b, b.position.clone()])); this.tail = Array.from({ length: 11 }, (_, i) => this.bone('tail' + i));
    m.updateWorldMatrix(true, true); this.feet = LEGS.map(l => m.worldToLocal(this.bone(l[2]).getWorldPosition(V())));
    this.eyes = [{ b: 'eye_L', s: 1 }, { b: 'eye_R', s: -1 }].map((e, i) => ({ ...e, y: 0, p: 0, ty: 0, tp: 0, next: i * .7 }));
    this.fx = { jaw: 0, uncurl: 0, hunt: 0, vivid: 0, dark: 0, sway: 1 }; this.to = { ...this.fx }; this.wave = 0; this.rock = 0; this.hunt = null;
    // اللسان: ساق بطول وحدة، ورأس لاصق
    const pink = new THREE.MeshStandardMaterial({ color: '#c9606a', roughness: .28 }), shaft = new THREE.CylinderGeometry(1, 1.35, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
    this.tongue = new THREE.Mesh(shaft, pink); this.tip = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), pink); this.fly = this.buildFly();
    // قطرات الندى
    const wet = new THREE.MeshPhysicalMaterial({ color: '#dff6ff', roughness: .04, metalness: 0, transparent: true, opacity: .62, clearcoat: 1 });
    this.drops = Array.from({ length: 6 }, (_, i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), wet); d.userData.side = i % 2 ? 'R' : 'L'; return d; });
    this.lines = {}; for (const k in DRIP) this.lines[k] = new THREE.CatmullRomCurve3(DRIP[k].map(a => V(...a)));
    for (const o of [this.tongue, this.tip, this.fly, ...this.drops]) { o.visible = false; o.castShadow = true; m.add(o); }
  }

  buildFly() {
    const g = new THREE.Group(), k = (c, r = .4) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), ball = new THREE.SphereGeometry(1, 16, 12);
    const add = (mat, x, y, z, a, b, c) => { const o = new THREE.Mesh(ball, mat); o.position.set(x, y, z); o.scale.set(a, b, c); o.castShadow = true; g.add(o); return o; };
    add(k('#2c3a45', .25), 0, 0, 0, 1.7, 1.6, 2); add(k('#1f5a4e', .2), 0, -.3, -3, 1.8, 1.6, 2.6); add(k('#222'), 0, 0, 2.5, 1.2, 1.1, 1);
    for (const s of [1, -1]) add(k('#a3271f', .2), s * .9, .3, 2.8, .75, .9, .75);
    const wing = new THREE.MeshStandardMaterial({ color: '#eaf6ff', transparent: true, opacity: .5, roughness: .1, side: THREE.DoubleSide, depthWrite: false });
    g.wings = [1, -1].map(s => { const p = new THREE.Group(), w = new THREE.Mesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), wing); w.scale.set(3.4, 1, 1.5); w.position.x = s * 3.4; p.position.set(s * .9, 1.2, -.4); p.rotation.y = s * .45; p.add(w); g.add(p); p.userData.s = s; return p; });
    return g;
  }

  patch(m) {
    super.patch(m); const base = m.onBeforeCompile, u = this.cu ??= { uAir: { value: 0 }, uVivid: { value: 0 }, uDark: { value: 0 }, uWave: { value: 0 } }, skin = /Skin|Spines/.test(m.name);
    if (skin) m.onBeforeCompile = s => {
      base(s); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uAir;').replace('vBind = position;', `vBind = position;
        vec3 fl = (position - vec3(8., 150., 0.)) / vec3(34., 26., 40.); float air = smoothstep(1., .1, length(fl)) * .9 * uAir;             // التنفس في الجنبين والحلق
        vec3 th = (position - vec3(-30., 126., 0.)) / vec3(16., 9., 16.); air += smoothstep(1., .1, length(th)) * .55 * sin(uAir * 1.5708 + 1.);
        transformed += normalize(normal) * air;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uVivid,uDark,uWave;
        float ch(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}
        float cn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <emissivemap_fragment>', `{
          // اللون ينتشر من الرأس إلى الذيل، على حدود الحراشف. الحراشف الحمراء تصير صفراء، والخضراء فيروزية
          vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3, .55, .15)), n = cn(vBind * .16) * 26. + cn(vBind * .7) * 9.;
          float w = smoothstep(0., 26., mix(-95., 150., uWave) - vBind.x - n + 18.), red = smoothstep(.0, .16, c.r - c.g), band = smoothstep(.35, .65, .5 + .5 * sin(vBind.x * .15 + cn(vBind * .09) * 5.));
          vec3 rest = mix(c, c * vec3(.78, 1.12, .62), .45);
          vec3 viv = l * mix(vec3(.25, 1.75, .75), vec3(2.1, 1.45, .12), red * .75 + band * .25) * 1.15 + pow(l, 3.) * .3; viv = mix(viv, l * vec3(.15, 1.35, 1.75), (1. - red) * (1. - band) * .8);
          vec3 drk = l * mix(vec3(.55, .42, .34), vec3(.2, .19, .2), band);
          diffuseColor.rgb = mix(mix(rest, viv, uVivid * w), drk, uDark * w * .9);
        }
        #include <emissivemap_fragment>`);
    };
  }

  // الغصن مكانها: لا تمشي، بل تلتفت وتلوّن جلدها
  walkTo(p, stop, done) { this.react(); done?.(); }
  react() { this.flash = 4.6; this.wave = 0; }

  story(id, k, t) {
    super.story(id, k, t); const o = this.to;
    o.uncurl = id === 'tail' ? .5 - .5 * Math.cos(t * 1.15) : 0; this.roll = id === 'eye'; this.dew = id === 'casque' ? t : null;
    if (id === 'skin') { const p = (t % 9) / 9; this.mood = p < .5 ? 'vivid' : 'dark'; } else this.mood = null;
    if (id === 'tongue') { this.hunt ??= { t: 0, n: 0 }; }
    o.sway = id === 'foot' ? 2.2 : 1;
  }
  end() { super.end(); Object.assign(this.to, { uncurl: 0, sway: 1 }); this.roll = false; this.dew = null; this.mood = null; if (this.hunt) this.hunt.last = true; }

  move(b, d) { const s = b.getWorldScale(V()); b.position.add(d.clone().multiplyScalar(s.x).applyQuaternion(this.model.getWorldQuaternion(Q())).applyQuaternion(b.parent.getWorldQuaternion(Q()).invert()).divide(b.parent.getWorldScale(V()))); }
  swing(b, from, to) {   // يدير العظمة حتى يصير الاتجاه from هو to
    const p = b.getWorldPosition(V()), q = Q().setFromUnitVectors(from.clone().sub(p).normalize(), to.clone().sub(p).normalize()), w = b.parent.getWorldQuaternion(Q());
    b.quaternion.premultiply(w.clone().invert().multiply(q).multiply(w)); b.updateMatrixWorld(true);
  }
  // الجسم يتحرك والقدم ثابتة: نحسب موضع الكوع أو الركبة
  plant(i) {
    const [a, b, c] = LEGS[i].map(n => this.bone(n)), A = a.getWorldPosition(V()), B = b.getWorldPosition(V()), C = this.model.localToWorld(this.feet[i].clone());
    const k = this.reach ??= {}, L = k[i] ??= [A.distanceTo(B) / this.size, B.distanceTo(C) / this.size], l1 = L[0] * this.size, l2 = L[1] * this.size;
    const d = clamp(A.distanceTo(C), Math.abs(l1 - l2) * 1.01, (l1 + l2) * .999), n = C.clone().sub(A).normalize(), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), pole = B.clone().sub(A); pole.addScaledVector(n, -pole.dot(n)).normalize();
    const E = A.clone().addScaledVector(n, x).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
    this.swing(a, B, E); const local = this.knee ??= {}, end = local[i] ??= b.worldToLocal(C.clone()); this.swing(b, b.localToWorld(end.clone()), C);
  }

  update(dt, eye) {
    for (const [b, p] of this.home) b.position.copy(p);
    super.update(dt, eye); const f = this.fx, o = this.to, T = this.t, m = this.model, side = V(1, 0, 0).applyQuaternion(this.root.quaternion), fwd = V(0, 0, 1).applyQuaternion(this.root.quaternion);
    // المزاج: لمسة تلوّنها ثم تهدأ
    this.flash = Math.max(0, (this.flash || 0) - dt); const mood = this.mood || (this.flash > 1.2 ? 'vivid' : null); if (mood && mood !== this.last) this.wave = 0; this.last = mood;
    o.vivid = mood === 'vivid' ? 1 : 0; o.dark = mood === 'dark' ? 1 : 0; this.wave = mood ? Math.min(1, this.wave + dt / 1.7) : 1;
    for (const k in f) f[k] = damp(f[k], o[k], k === 'jaw' ? 26 : k === 'vivid' || k === 'dark' ? (o[k] ? 7 : 1.7) : 4, dt);
    const u = this.cu; u.uVivid.value = f.vivid; u.uDark.value = f.dark; u.uWave.value = this.wave; u.uAir.value = Math.sin(T * 1.9);
    this.stalk(dt);
    // تمايل الحرباء المعروف إلى الأمام والخلف، على دفعات
    const bout = smoothstep(Math.sin(T * .37), -.25, .7) * f.sway, a = Math.sin(T * 2.3) * 2.3 * bout, up = Math.sin(T * 1.9 + .6) * .35;
    for (const n of ['pelvis', 'spine']) { this.move(this.bone(n), V(-a - f.hunt * 5, up - f.hunt * 1.2, Math.sin(T * 1.15) * .8 * bout)); }
    this.root.updateMatrixWorld(true);
    this.turn(this.bone('chest'), side, (Math.sin(T * 2.3 + .5) * .02 * bout)); this.turn(this.bone('head'), side, Math.sin(T * .9) * .02 - f.jaw * .1); this.turn(this.bone('head'), UP, Math.sin(T * .31) * .16 * (1 - f.hunt));
    this.turn(this.bone('jaw'), this.headAxis(side), f.jaw * .42 + Math.max(0, Math.sin(T * 9)) * .1 * (this.chew || 0));
    this.root.updateMatrixWorld(true); LEGS.forEach((_, i) => this.plant(i));
    this.tail.forEach((b, i) => { this.turn(b, side, f.uncurl * (i < 2 ? .02 : .2) + Math.sin(T * .8 - i * .55) * .018 * i ** .5); this.turn(b, fwd, Math.sin(T * .6 - i * .4) * .02 + f.uncurl * Math.sin(T * 1.4 - i * .5) * .03); });
    this.look(dt, eye); this.root.updateMatrixWorld(true); this.shoot(); this.drip();
  }
  headAxis(side) { return side.clone().applyAxisAngle(UP, this.yaw); }

  // كل عين تختار ما تنظر إليه وحدها، وتلتقيان على الفريسة وحدها
  look(dt, eye) {
    const h = this.bone('head'), hq = this.root.quaternion.clone().multiply(Q().setFromAxisAngle(UP, this.yaw)), prey = this.hunt && this.fly.visible && this.fly.getWorldPosition(V());
    for (const e of this.eyes) {
      const b = this.bone(e.b), aim = p => { const d = p.clone().sub(b.getWorldPosition(V())).applyQuaternion(hq.clone().invert()).normalize(); return [clamp(-Math.atan2(d.z, Math.max(.05, e.s * d.x)) * e.s, -.72, .72), clamp(Math.asin(d.y), -.45, .45)]; };
      if (prey) [e.ty, e.tp] = aim(prey);
      else if ((e.next -= dt) < 0) {
        e.next = (this.roll ? .45 : .9) + Math.random() * (this.roll ? .6 : 1.9);
        if (!this.roll && Math.random() < .3) [e.ty, e.tp] = aim(eye); else { e.ty = (Math.random() * 2 - 1) * .62; e.tp = (Math.random() * 2 - 1) * .4; }
      }
      e.y = damp(e.y, e.ty, 13, dt); e.p = damp(e.p, e.tp, 13, dt);
      this.turn(b, UP, e.y); this.turn(b, V(0, 0, 1).applyQuaternion(hq), e.p * e.s);
    }
  }

  // الصيد: ذبابة تقترب، ثم يخرج اللسان ويعود بها
  stalk(dt) {
    const h = this.hunt; this.to.jaw = 0; this.to.hunt = 0; this.chew = 0; if (!h) { this.fly.visible = this.tongue.visible = this.tip.visible = false; return; }
    h.t += dt; const t = h.t, near = smoothstep(t, 0, 1.5); this.to.hunt = t > .7 && t < 3.4 ? 1 : 0; this.to.jaw = t > 1.9 && t < 2.95 ? 1 : 0; this.chew = t > 3 && t < 4.4 ? 1 : 0;
    h.out = t < 2.2 ? 0 : t < 2.32 ? (t - 2.2) / .12 : t < 2.42 ? 1 : 1 - smoothstep(t, 2.42, 2.92);
    this.fly.visible = t < 2.9; if (t < 2.32) {
      this.fly.position.set(-168 - (1 - near) * 90 + Math.sin(t * 5) * 1.6, 137 + (1 - near) * 55 + Math.sin(t * 7.3) * 1.8, 6 + (1 - near) * 70 + Math.cos(t * 4.1) * 1.6); this.fly.rotation.set(0, 1.35 + Math.sin(t * 3) * .3, Math.sin(t * 6) * .12);
      this.fly.wings.forEach(w => w.rotation.z = w.userData.s * Math.sin(t * 130) * .75);
    }
    if (t > 5.4) this.hunt = h.last ? null : { t: 0, n: h.n + 1 };
    if (h.last && t < 2.1) this.hunt = null;
  }
  shoot() {
    const h = this.hunt, on = h?.out > .01; this.tongue.visible = this.tip.visible = !!on; if (!on) return;
    const m = this.model, a = m.worldToLocal(this.bone('mouth').getWorldPosition(V())); a.x += 9; a.y -= 1.4; if (h.t < 2.32 || !h.aim) h.aim = this.fly.position.clone();
    const e = a.clone().lerp(h.aim, h.out), len = a.distanceTo(e), sag = Math.max(0, h.t - 2.42) * 5 * h.out; e.y -= sag;
    this.tongue.position.copy(a); this.tongue.quaternion.setFromUnitVectors(V(0, 0, 1), e.clone().sub(a).normalize()); const r = 1.25 + .5 * (1 - h.out); this.tongue.scale.set(r, r, len);
    this.tip.position.copy(e); this.tip.quaternion.copy(this.tongue.quaternion); this.tip.scale.set(2.7, 2.5, 4.2); if (h.t > 2.3) this.fly.position.copy(e).add(V(-3.5, 0, 0).multiplyScalar(1));
  }
  drip() {
    const h = this.bone('head'), k = this.skin.boneInverses[this.skin.bones.indexOf(h)], mw = this.model.matrixWorld.clone().invert().multiply(h.matrixWorld).multiply(k);
    this.drops.forEach((d, i) => {
      const t = this.dew == null ? -1 : this.dew - .5 - i * .42; d.visible = t > 0; if (!d.visible) return;
      const p = (t % 2.6) / 2.2; d.visible = p < 1; const q = Math.min(1, p * p * .7 + p * .3), s = smoothstep(p, 0, .12) * (1 - smoothstep(p, .93, 1));
      this.lines[d.userData.side].getPoint(q, d.position); d.position.z += d.userData.side === 'L' ? .5 : -.5; d.position.applyMatrix4(mw); d.scale.set(s, s * (1 + q * .5), s);
    });
  }
}
