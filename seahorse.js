// حصان البحر: رفرفة الزعانف، وحركة العينين، والتفاف الذيل، والصغار الخارجون من الجيب. والباقي مشترك في animal.js
import * as THREE from 'three';
import { Animal, V } from './animal.js?v=13';

const { damp, smoothstep } = THREE.MathUtils;

export default class Seahorse extends Animal {
  setup() {
    super.setup();
    this.tail = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(i => this.bone('Bone.' + String(i).padStart(3, '0'))); this.head = this.bone('Bone.001');
    this.kept = [...new Set([...this.kept, this.head, ...this.tail])]; this.saved = this.kept.map(b => b.quaternion.clone());
    this.fx = { curl: 0, nod: 0, slow: 0, young: 0 }; this.to = { ...this.fx }; this.spin = 0; this.eyeT = 0; this.eyeTo = [0, 0, 0, 0];
    // الصغار: نسخ ثابتة من المجسم نفسه
    let body; this.model.traverse(o => { if (o.isSkinnedMesh) body = o; }); this.skin = body.skeleton;
    const m = body.material.clone(); m.color.set('#ffd9b0'); this.young = Array.from({ length: 7 }, () => { const b = new THREE.Mesh(body.geometry, m); b.visible = false; b.castShadow = true; this.model.add(b); return b; });
  }

  patch(m) {
    super.patch(m); const base = m.onBeforeCompile, u = this.sea ??= { uFin: { value: 0 }, uEye: { value: new THREE.Vector4() } };
    m.onBeforeCompile = s => {
      base(s); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFin; uniform vec4 uEye;').replace('vBind = position;', `vBind = position;
        float df = smoothstep(-.265, -.38, position.z) * step(.8, position.y) * step(position.y, 1.26);                 // زعنفة الظهر: موجة تسري فيها
        transformed.x += df * .034 * sin(position.y * 34. - uFin);
        float pf = smoothstep(.088, .135, abs(position.x)) * step(1.56, position.y) * step(position.y, 1.72);               // الزعنفتان الصغيرتان خلف الرأس
        transformed.z += pf * .035 * sin(uFin * 1.13 + position.y * 40.); transformed.x += sign(position.x) * pf * .012 * cos(uFin * 1.13);
        vec3 ec = vec3(sign(position.x) * .075, 1.51, .335); float ek = smoothstep(.034, .012, distance(position.yz, ec.yz)) * step(.045, abs(position.x));   // كل عين تتحرك وحدها
        transformed.yz += ek * (position.x > 0. ? uEye.xy : uEye.zw);`);
    };
  }

  // at: موضع النقطة على المجسم نفسه، فتتبع الرأس حين يلتفت
  spotWorld(id, out = V()) {
    const s = this.spots[id], b = this.bone(s.bone); if (!s.at) return super.spotWorld(id, out);
    const k = this.skin.bones.indexOf(b); out.set(...s.at); if (this.flip[id]) out.x *= -1;
    return out.applyMatrix4(this.skin.boneInverses[k]).applyMatrix4(b.matrixWorld);
  }
  react() { this.spin = 1; }

  story(id, k, t) {
    super.story(id, k, t);
    this.to.slow = id === 'fin' ? 1 : 0; this.to.curl = id === 'tail' ? .5 - .5 * Math.cos(t * 1.7) : 0;
    this.to.nod = id === 'snout' ? Math.max(0, Math.sin(t * 2.6)) ** 3 : 0; this.to.young = id === 'pouch' ? smoothstep(t, 1, 5) : 0;
  }
  end() { super.end(); for (const k in this.to) this.to[k] = 0; }

  update(dt, eye) {
    super.update(dt, eye); const f = this.fx, m = this.model;
    for (const k in f) f[k] = damp(f[k], this.to[k], k === 'young' ? 2 : 5, dt);
    this.sea.uFin.value += dt * (46 - 38 * f.slow);                  // أبطأ أثناء شرح الزعنفة حتى تُرى الموجة
    if ((this.eyeT -= dt) < 0) { this.eyeT = .7 + Math.random() * 1.4; const i = Math.random() < .5 ? 0 : 2; this.eyeTo[i] = (Math.random() - .5) * .02; this.eyeTo[i + 1] = (Math.random() - .5) * .024; }
    const e = this.sea.uEye.value; e.fromArray(e.toArray().map((v, i) => damp(v, this.eyeTo[i], 11, dt)));
    this.tail.forEach((b, i) => b.rotateX(f.curl * -.3 + Math.sin(this.t * 1.1 - i * .5) * .025)); this.head.rotateX(f.nod * .16);
    // عند اللمس يدور حول نفسه ويرتفع قليلًا
    this.spin = Math.max(0, this.spin - dt / 2.2); const s = this.spin ? 1 - this.spin : 0, k = s * s * (3 - 2 * s);
    m.rotation.y = k * Math.PI * 2; m.position.y += Math.sin(Math.PI * s) * .018;
    this.young.forEach((b, i) => {
      const p = THREE.MathUtils.clamp(f.young * 1.9 - i * .13, 0, 1), a = i * 2.4 + this.t * .35, r = .16 + .2 * p + (i % 3) * .05; b.visible = p > .02; if (!b.visible) return;
      b.scale.setScalar(.085 * Math.min(1, p * 2.5)); b.rotation.y = a + 1.2 + Math.sin(this.t * 2 + i) * .3; b.rotation.z = Math.sin(this.t * 3 + i * 2) * .12;
      b.position.set(Math.sin(a) * r * p, .82 + p * (.1 + (i * .17) % .6) + Math.sin(this.t * 1.6 + i) * .02, .13 + p * (.22 + Math.cos(a) * r * .8));
    });
    this.root.updateMatrixWorld(true);
  }
}
