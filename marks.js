// نقاط اللمس: نقطة صغيرة على الجسم، وخط رفيع، والاسم خارج حدود الحيوان على الشاشة كي لا يحجبه
import * as THREE from 'three';
import { label } from './world.js?v=31';
import { V } from './animal.js?v=31';

const { damp, clamp } = THREE.MathUtils;
const PILL = 26, GAP = 9, TURNS = 24, STEP = 14, REACH = 420;   // كلها ببكسل الشاشة

const CELL = 12;                                                  // مربعات الشاشة التي يغطيها الجسم
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const cross = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

// بعد نقطة عن قطعة مستقيمة
const off = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(a[0] + x * k - p[0], a[1] + y * k - p[1]); };

export class Marks {
  // blocks: دالة تعيد مستطيلات الأزرار الظاهرة على الشاشة
  constructor(scene, blocks) {
    this.scene = scene; this.blocks = blocks; this.list = {}; this.off = false; this.wait = 0; this.shape = [];
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#2b142066'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
    x.fillStyle = '#ffffffd0'; x.beginPath(); x.arc(32, 32, 24, 0, 7); x.fill();
    x.fillStyle = '#ffb347'; x.beginPath(); x.arc(32, 32, 14, 0, 7); x.fill();
    this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace;
  }
  get objects() { return Object.values(this.list).flatMap(m => [m.dot, m.tag, m.line]); }
  build(pet) {
    for (const o of this.objects) { o.removeFromParent(); if (o.material.map !== this.map) o.material.map?.dispose(); o.material.dispose(); }
    this.list = {}; this.pet = pet; this.shape = []; this.wait = 0;
    const sprite = (o, n) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false, ...o })); s.renderOrder = n; return s; };
    for (const id in pet.spots) {
      const tag = label(pet.spots[id].label), line = sprite({ color: 0xfff3df }, 17), dot = sprite({ map: this.map }, 19);
      tag.renderOrder = 18; this.scene.add(line, dot, tag);
      this.list[id] = { id, dot, tag, line, a: 0, p: V(), x: 0, y: 0, to: null, w: PILL * tag.userData.aspect };
    }
    // نحو 700 رأس من سطح الحيوان تكفي لمعرفة حدوده
    this.skin = []; let total = 0; const mesh = [];
    pet.model.traverse(o => { if (o.isMesh) { mesh.push(o); total += o.geometry.attributes.position.count; } });
    for (const o of mesh) { const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += Math.max(1, total / 700 | 0)) this.skin.push([o, i]); }
  }
  hide() { for (const o of this.objects) o.visible = false; }
  dim(on) { this.off = on; }

  // نتذكر آخر أشكال الجسم بإحداثياته، كي تشمل الحدود خفقة الجناح كلها
  sample() {
    const inv = this.pet.root.matrixWorld.clone().invert();
    this.shape.push(this.skin.map(([o, i]) => o.getVertexPosition(i, V()).applyMatrix4(o.matrixWorld).applyMatrix4(inv)));
    if (this.shape.length > 3) this.shape.shift();
  }
  // خريطة المربعات التي يغطيها الجسم. count: كم مربعًا منها داخل المستطيل
  cover(px) {
    const w = Math.ceil(innerWidth / CELL), h = Math.ceil(innerHeight / CELL), map = new Uint8Array(w * h), v = V();
    for (const s of this.shape) for (const q of s) {
      px(v.copy(q).applyMatrix4(this.pet.root.matrixWorld)); if (v.z <= 0) continue;
      const x = v.x / CELL | 0, y = v.y / CELL | 0;
      for (let j = Math.max(0, y - 1); j <= y + 1 && j < h; j++) for (let i = Math.max(0, x - 1); i <= x + 1 && i < w; i++) map[j * w + i] = 1;
    }
    return r => { let n = 0; for (let j = r[1] / CELL | 0; j <= r[3] / CELL && j < h; j++) for (let i = r[0] / CELL | 0; i <= r[2] / CELL && i < w; i++) n += map[j * w + i]; return n; };
  }
  // يختار لكل اسم أقرب مكان خارج الجسم، لا يغطي زرًا ولا اسمًا آخر
  arrange(px, shown) {
    const body = this.cover(px), W = innerWidth, H = innerHeight, bars = this.blocks(), put = [];
    for (const m of shown.sort((a, b) => a.sy - b.sy)) {
      let best = null, cost = 1e9;
      for (let k = 0; k < TURNS; k++) {
        const an = k / TURNS * 2 * Math.PI, dx = Math.cos(an), dy = Math.sin(an);
        const turn = m.to ? 40 * (1 - (dx * m.to[0] + dy * m.to[1]) / Math.hypot(...m.to)) : 0;      // لا يقفز الاسم من جهة إلى أخرى
        for (let r = 34; r < REACH && r + turn < cost; r += STEP) {
          const x = m.sx + dx * r, y = m.sy + dy * r, b = [x - m.w / 2 - GAP, y - PILL / 2 - GAP, x + m.w / 2 + GAP, y + PILL / 2 + GAP];
          if (b[0] < 0 || b[2] > W || b[1] < 0 || b[3] > H) break;
          if (bars.some(q => overlap(b, q)) || put.some(q => overlap(b, q.b))) continue;
          let c = r + turn + body(b) * 14;
          for (const q of put) if (cross([m.sx, m.sy], [x, y], q.at, q.to)) c += 160;
          for (const q of shown) if (q !== m) c += overlap([q.sx - 8, q.sy - 8, q.sx + 8, q.sy + 8], b) ? 300 : off([q.sx, q.sy], [m.sx, m.sy], [x, y]) < 12 ? 110 : 0;
          for (const q of put) if (off([(b[0] + b[2]) / 2, y], q.at, q.to) < PILL) c += 200;
          if (c < cost) { cost = c; best = [dx * r, dy * r, b]; }
        }
      }
      if (!best) { m.to = null; continue; }
      if (!m.to) { m.x = best[0] * .6; m.y = best[1] * .6; }
      m.to = [best[0], best[1]]; put.push({ b: best[2], at: [m.sx, m.sy], to: [m.sx + best[0], m.sy + best[1]] });
    }
  }

  update(dt, camera, { on, quiz, busy }) {   // busy: الجزء الذي يُشرح الآن. تبقى نقاط غيره صغيرة وبلا أسماء، لتُلمس
    const pet = this.pet, W = innerWidth, H = innerHeight, eye = camera.getWorldPosition(V()), view = camera.matrixWorld.clone().invert(), P = camera.projectionMatrix;
    const px = v => { v.applyMatrix4(view); const z = -v.z; v.applyMatrix4(P); return v.set((v.x + 1) / 2 * W, (1 - v.y) / 2 * H, z); };
    const e = camera.matrixWorld.elements, right = V(e[0], e[1], e[2]).normalize(), up = V(e[4], e[5], e[6]).normalize(), shown = [];
    for (const m of Object.values(this.list)) {
      const s = pet.spots[m.id];
      if (!s.top && on && m.a < .1) {                                                                          // الجزء مخفي عن المشاهد: هل يراه من الجهة الأخرى؟
        const seen = () => eye.clone().sub(pet.spotWorld(m.id, m.p)).normalize().dot(pet.spotNormal(m.id)), was = seen();
        if (was < -.05 && !pet.spots[m.id].one) { pet.flip[m.id] = !pet.flip[m.id]; if (seen() < .05) pet.flip[m.id] = !pet.flip[m.id]; else { m.at = m.to = null; m.a = 0; } }
      }
      pet.spotWorld(m.id, m.p); pet.root.worldToLocal(m.p);
      if (m.at && dt < .2) m.at.lerp(m.p, 1 - Math.exp(-5 * dt)); else m.at = m.p.clone();                     // لا ترتجف النقطة مع خفقة الجناح
      pet.root.localToWorld(m.p.copy(m.at));
      const v = px(m.p.clone()); m.sx = v.x; m.sy = v.y; (m.trail ||= []).push([m.sx, m.sy, m.age = (m.age || 0) + dt]); while (m.age - m.trail[0][2] > .35) m.trail.shift(); m.u = 2 * v.z / P.elements[5] / H;                    // m.u: طول البكسل الواحد عند هذا البعد
      const to = eye.clone().sub(m.p), face = s.top ? .86 - Math.cos(Math.atan2(eye.x - pet.root.position.x, eye.z - pet.root.position.z) - pet.root.rotation.y) : to.normalize().dot(pet.spotNormal(m.id));
      const far = s.near && !quiz && m.u * H > 3 * pet.ext;                                                    // تفاصيل الوجه تظهر عند الاقتراب
      const live = on && m.id !== busy && (quiz || !this.off) && !far && face > -.05 && v.z > 0 && v.x > 0 && v.x < W && v.y > 0 && v.y < H;
      m.a = far ? 0 : damp(m.a, live ? 1 : 0, 7, dt); if (live) shown.push(m); else if (m.a < .02) m.to = null;
    }
    if ((this.wait -= dt) <= 0 && shown.length && !quiz && !busy) { this.wait = .22; this.sample(); this.arrange(px, shown); }
    const size = clamp(pet.ext / (Object.values(this.list)[0].u * H) * 24, 9, 15) + (quiz ? 5 : 0);            // النقطة تتبع حجم الحيوان على الشاشة
    for (const m of Object.values(this.list)) {
      const u = m.u, named = m.a > .02 && !quiz && !busy && !!m.to; m.dot.visible = m.a > .02; m.tag.visible = m.line.visible = named;
      if (!m.dot.visible) continue;
      m.dot.position.copy(m.p); m.dot.scale.setScalar(size * u); m.dot.material.opacity = m.a * (busy ? .55 : .9); m.size = size;
      if (!named) continue;
      m.x = damp(m.x, m.to[0], 9, dt); m.y = damp(m.y, m.to[1], 9, dt);
      const at = (x, y, o) => o.position.copy(m.p).addScaledVector(right, x * u).addScaledVector(up, -y * u);
      at(m.x, m.y, m.tag); m.tag.scale.set(m.w * u, PILL * u, 1); m.tag.material.opacity = m.a * .86;
      // الخط من حافة النقطة إلى حافة الاسم
      const d = Math.hypot(m.x, m.y) || 1, cx = m.x / d, cy = m.y / d, end = d - Math.min(m.w / 2 / (Math.abs(cx) || 1e-6), PILL / 2 / (Math.abs(cy) || 1e-6)), start = size / 2, len = Math.max(0, end - start), c = (start + end) / 2;
      at(cx * c, cy * c, m.line); m.line.scale.set(len * u, 1.6 * u, 1); m.line.material.rotation = Math.atan2(-cy, cx); m.line.material.opacity = m.a * .75;
    }
  }
  // هل يمكن لمس هذه النقطة الآن؟ وبلا اسم: هل يمكن لمس أي نقطة؟
  seen(id) { const bars = this.blocks(); return Object.values(this.list).some(m => (!id || m.id === id) && m.a >= .4 && (m.tag.visible || !bars.some(b => overlap([m.sx - 6, m.sy - 6, m.sx + 6, m.sy + 6], b)))); }
  // ونقبل موضعها في آخر ثلث ثانية، فالإصبع يصل بعد أن يحرّك الحيوان رأسه
  // اللمس: النقطة أو الاسم، بمساحة واسعة لإصبع الطفل
  pick(x, y) {
    let best = null, near = 1e9;
    for (const m of Object.values(this.list)) {
      if (m.a < .4) continue;
      let d = Math.min(...m.trail.map(p => Math.hypot(p[0] - x, p[1] - y))) - (this.off || !m.tag.visible ? 56 : 40);
      if (m.tag.visible) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(m.sx + m.x - x) - m.w / 2), Math.max(0, Math.abs(m.sy + m.y - y) - PILL / 2)) - 16);
      if (d < 0 && d < near) { near = d; best = m.id; }
    }
    return best;
  }
}
