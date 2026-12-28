// الجمل: التفات العنق، والوبر، وميل السنام، والعاصفة والحوض وحرارة الجسم. والباقي مشترك في animal.js
import * as THREE from 'three';
import { Animal, V } from './animal.js?v=30';

const { clamp, damp } = THREE.MathUtils;

export default class Camel extends Animal {
  boneName(n) { return n.replace(/_0?\d+$/, ''); }

  setup() {
    const model = this.model;
    // الوبر على مرحلتين: قلب معتم ثم أطراف شفافة ناعمة
    let hair; model.traverse(o => { if (o.isMesh && /Hair/.test(o.material.name)) hair = o; });
    hair.material.alphaTest = .55;
    const soft = hair.clone(); soft.material = hair.material.clone(); this.patch(soft.material);
    Object.assign(soft.material, { transparent: true, alphaTest: .04, depthWrite: false });
    soft.bind(hair.skeleton, hair.bindMatrix); soft.castShadow = false; soft.renderOrder = 2;
    hair.parent.add(soft);

    const [idle, look, walk] = this.gltf.animations.map(a => this.mixer.clipAction(a));
    this.clips = { idle, look, walk };
    for (const a of [idle, look, walk]) { a.play(); a.setEffectiveWeight(0); }
    idle.setEffectiveWeight(1);
    this.w = { idle: 1, look: 0, walk: 0 }; this.idleT = 0;
    this.neck = ['Neck001', 'Neck002', 'Neck003', 'Neck004', 'Neck005', 'Neck006', 'Head'].map(n => this.bones[n]).filter(Boolean);
    this.posed = [...this.neck, ...['Jaw', 'Ear001_L', 'Ear001_R', 'UpperNose001_L', 'UpperNose001_R', 'LowerNose001_L', 'LowerNose001_R', 'Tail001', 'Tail002'].map(n => this.bones[n]).filter(Boolean)];
    this.saved = this.posed.map(b => b.quaternion.clone());
    this.jaw = 0; this.nostril = 0; this.fx = { jaw: 0, nostril: 0, ears: 0 };
  }

  patch(m) {
    const u = this.cu ??= { uGlow: { value: 0 }, uC: { value: V() }, uR: { value: .3 }, uCol: { value: new THREE.Color(0xff9a2e) }, uHump: { value: 0 }, uHeat: { value: 0 }, uHeatCol: { value: new THREE.Color() } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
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

  spotWorld(id, out = V()) {
    if (id === 'hump') return out.copy(this.root.position).add(V(0, 1.9 * this.size * this.cfg.scale, 0));
    this.bone(this.sideBone(id)).getWorldPosition(out);
    return out.add(V(...this.spots[id].off).multiply(this.sideOf(id)).multiplyScalar(this.size * this.cfg.scale).applyQuaternion(this.facing(id)));
  }

  react() { this.fx.jaw = this.fx.ears = 1; clearTimeout(this.calm); this.calm = setTimeout(() => { if (!this.telling) this.fx.jaw = this.fx.ears = 0; }, 1900); }
  begin(id) { const s = this.spots[id]; this.telling = !!s; if (s) { this.cu.uC.value.set(...s.glow).multiply(this.sideOf(id)); this.cu.uR.value = s.r; } }
  end({ world, sound }) { this.telling = false; Object.assign(this.fx, { jaw: 0, nostril: 0, ears: 0 }); world.sandTo = 0; sound.setWind(0); world.tank.visible = false; }
  story(n, k, t, { world, sound, calm, chip }) {
    const u = this.cu, to = this.to = { glow: 0, hump: 0, heat: 0 };
    to.glow = n === 'body' ? 0 : (.34 + .16 * Math.sin(t * 4)) * (n === 'eye' ? Math.max(0, .5 - k * 2) : k < .45 || n === 'foot' ? 1 : .25);
    if (n === 'hump' && k > .68) to.hump = 1;
    if (n === 'nose') { world.sandTo = calm ? .15 : k < .8 ? 1 : 0; sound.setWind(k < .8 ? .5 : 0); this.fx.nostril = k > .3 ? 1 : 0; this.fx.ears = 1; }
    if (n === 'mouth') {
      const w = world.tank; w.visible = true; w.scale.setScalar(this.size);
      w.position.set(.75, 0, 1.75).multiplyScalar(this.size).applyQuaternion(this.root.quaternion).add(this.root.position);
      world.water.scale.y = Math.max(.02, 1 - Math.max(0, k - .2) / .75); this.fx.jaw = k > .2 && k < .95 ? .3 + .3 * Math.sin(t * 9) : 0;
    }
    if (n === 'body') { to.heat = Math.sin(Math.min(1, k * 1.15) * Math.PI); const hot = THREE.MathUtils.smoothstep(k, .1, .5); chip(`حرارة جسمه ${Math.round(34 + 7 * hot)}°`); u.uHeatCol.value.setRGB(.12 + .9 * hot, .35 - .15 * hot, .95 - .9 * hot); }
  }

  update(dt, eye) {
    const u = this.cu, to = this.to || {}; this.to = null;
    u.uGlow.value = damp(u.uGlow.value, to.glow || 0, 5, dt); u.uHump.value = damp(u.uHump.value, to.hump || 0, 1.6, dt); u.uHeat.value = damp(u.uHeat.value, (to.heat || 0) * .85, 4, dt);
    this.t += dt;
    this.size = damp(this.size, this.sizeTo, 5, dt); this.root.scale.setScalar(this.size);
    const walking = this.stride(dt, this.w.walk);
    this.idleT += dt;
    const looking = !walking && this.idleT % 22 > 13 ? 1 : 0;   // يتناوب بين وضعيتي وقوف
    const mix = { walk: walking, look: looking * (1 - walking), idle: (1 - looking) * (1 - walking) };
    let sum = 0; for (const k in mix) sum += this.w[k] = damp(this.w[k], mix[k], k === 'walk' ? 5 : 3, dt);
    for (const k in mix) this.clips[k].setEffectiveWeight(this.w[k] / sum);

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
}
