// بيئة كل حيوان في صفحة الاستكشاف: أشجار وصخور ونباتات وجبال مبنية كلها بالحساب، بلا ملفات خارجية.
// تُوصف في animal.json تحت scene.habitat، مثل:
//   "habitat": { "far": {"kind": "snow", ...}, "put": [{ "kind": "conifer", "at": [[30, -8, 1.2]], "n": 40, "from": 18, "to": 60 }] }
// at: [البعد بالمتر، الزاوية بالدرجات، الحجم]. الزاوية صفر خلف الحيوان تمامًا في اللقطة الأولى، والموجب يمينه.
// n وfrom وto: توزيع عشوائي ثابت حوله. كل نوع يُرسم دفعة واحدة، فتبقى الهواتف سلسة.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, clamp, lerp } = THREE.MathUtils, TAU = Math.PI * 2, HOME = .75;
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export const TIME = { value: 0 }, CLEAR = { value: 0 };      // CLEAR: ما هو أقرب إلى الكاميرا من الحيوان يشفّ كي لا يحجبه

/* ---------- الأرض ---------- */
export function height(x, z) {
  const r = Math.hypot(x, z), k = smoothstep(r, 7, 40), a = Math.sin(x * .09 + Math.sin(z * .05) * 1.6), b = Math.sin(z * .11 + x * .04 + 1);
  return k * ((1 - Math.abs(a)) * 4.2 + b * 1.6 - .6) + Math.sin(x * .7 + z * .3) * .015;
}

/* ---------- أدوات البناء ---------- */
class Build {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  get size() { return this.p.length / 3; }
  v(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.c.push(c.r, c.g, c.b); }
  // بطاقة أوراق مركزها p. الناظم يتجه إلى خارج الشجرة لتبدو الكتلة مستديرة تحت الضوء
  card(p, w, h, face, out, col, roll = 0) {
    const f = face.clone().normalize(), up = Math.abs(f.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), r = up.clone().cross(f).normalize(), u = f.clone().cross(r), k = this.size, cs = Math.cos(roll), sn = Math.sin(roll);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = (a * cs - b * sn) * w / 2, y = (a * sn + b * cs) * h / 2; this.v(p.clone().addScaledVector(r, x).addScaledVector(u, y), out, (a + 1) / 2, (b + 1) / 2, col); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tube(pts, rad, col, sides = 7, col2 = col) {
    const k = this.size, n = pts.length;
    for (let i = 0; i < n; i++) {
      const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), a = (Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), b = d.clone().cross(a), c = col.clone().lerp(col2, i / (n - 1));
      for (let j = 0; j <= sides; j++) { const t = j / sides * TAU, o = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); this.v(pts[i].clone().addScaledVector(o, rad[i] * (1 + .12 * Math.sin(t * 3 + i))), o, j / sides, i, c); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = k + i * (sides + 1) + j, b = a + sides + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // كتلة صخر أو أي جسم مستدير: كرة مشوّهة بدالة f
  blob(c, rx, ry, rz, col, f = () => 1, col2 = col, det = 3) {
    const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, k = this.size, q = V(), b = [];
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); b.push(q.clone().multiplyScalar(f(q)).multiply(V(rx, ry, rz)).add(c)); }
    for (let i = 0; i < b.length; i += 3) {
      const n = b[i + 1].clone().sub(b[i]).cross(b[i + 2].clone().sub(b[i])).normalize();
      for (let j = 0; j < 3; j++) { const d = V().fromBufferAttribute(p, i + j), m = n.clone().lerp(d, .45).normalize(); this.v(b[i + j], m, 0, 0, col.clone().lerp(col2, clamp(m.y * .6 + .4, 0, 1))); this.i.push(k + i + j); }
    }
    g.dispose();
  }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.uv, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g; }
}
const C = c => new THREE.Color(c), tone = (c, k) => C(c).multiplyScalar(k);

/* ---------- صور الأوراق، تُرسم مرة واحدة ---------- */
const TEX = {};
function leaves(kind) {
  if (TEX[kind]) return TEX[kind];
  const S = 256, c = document.createElement('canvas'), x = c.getContext('2d'), rnd = seeded(kind.length * 977 + 11); c.width = c.height = S;
  const shade = () => { const g = 120 + rnd() * 135 | 0; return `rgb(${g},${g},${g})`; };
  const leaf = (px, py, a, l, w) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = shade(); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -w, l, 0); x.quadraticCurveTo(l * .5, w, 0, 0); x.fill(); x.restore(); };
  const cloud = (n, l, w) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (S / 2 - l), lump = .72 + .28 * Math.sin(a * 5 + 1); leaf(S / 2 + Math.cos(a) * r * lump, S / 2 + Math.sin(a) * r * lump, rnd() * TAU, l * (.7 + rnd() * .6), w); } };
  if (kind === 'fine') cloud(620, 13, 3.4);
  if (kind === 'broad') cloud(230, 32, 10);
  if (kind === 'needle') {                                  // غصن صنوبري: محور تتدلى منه إبر كثيفة
    for (let i = 0; i < 430; i++) { const t = rnd(), px = 8 + t * 236, w = (1 - t) * 96 + 10, s = rnd() < .5 ? 1 : -1; leaf(px, S / 2, s * (.55 + rnd() * .7), w * (.45 + rnd() * .6), 3.4); }
  }
  if (kind === 'frond') {                                   // سعفة نخيل
    x.strokeStyle = '#bbb'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, S / 2); x.lineTo(S - 6, S / 2); x.stroke();
    for (let i = 0; i < 74; i++) { const t = i / 74, l = 118 * Math.sin(Math.PI * Math.min(1, t * .82 + .2)) ** .7; for (const s of [1, -1]) leaf(6 + t * 240, S / 2, s * (1.05 - t * .55), l * (.85 + rnd() * .2), 4.2); }
  }
  if (kind === 'blade') { for (let i = 0; i < 34; i++) { const px = 40 + rnd() * 176, h = 130 + rnd() * 115, b = (px - S / 2) * .5; x.fillStyle = shade(); x.beginPath(); x.moveTo(S / 2 + (px - S / 2) * .4 - 4, S); x.quadraticCurveTo(px, S - h * .6, px + b, S - h); x.quadraticCurveTo(px + 6, S - h * .6, S / 2 + (px - S / 2) * .4 + 5, S); x.fill(); } }
  if (kind === 'shadow') { const g = x.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  const t = TEX[kind] = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

const FADE = `
  {float cd=length(vHab-cameraPosition),dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(smoothstep(clearD*.86,clearD*1.04,cd)<dn+.001)discard;}`;
// مادة واحدة للجميع: لون من الرؤوس، وصورة أوراق اختيارية، وتمايل مع الريح
function material({ tex, sway = 0, glow = .3, snow = 0, rough = 0, lit = tex ? .5 : .72 }) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: tex ? THREE.DoubleSide : THREE.FrontSide }), map = tex && leaves(tex);
  if (tex) m.alphaTest = .42;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { ht: TIME, clearD: CLEAR, leaf: { value: map || null } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHab;varying vec2 vLeaf;uniform float ht;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLeaf=uv;${sway ? `{vec2 at=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float w=${sway.toFixed(3)}*position.y;transformed.x+=w*sin(ht*1.1+at.x*.6+position.x*.8);transformed.z+=w*cos(ht*.9+at.y*.5+position.z*.8);}` : ''}
        vHab=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHab;varying vec2 vLeaf;uniform float clearD;uniform sampler2D leaf;float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float hn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <color_fragment>', `#include <color_fragment>${FADE}
        ${tex ? `vec4 lf=texture2D(leaf,vLeaf);diffuseColor.a=lf.a;diffuseColor.rgb*=${lit.toFixed(2)}*(.35+.95*lf.r/max(lf.a,.05));` : `diffuseColor.rgb*=${lit.toFixed(2)};`}
        ${rough ? `diffuseColor.rgb*=.72+.5*hn(vHab*${rough.toFixed(2)})*(.6+.8*hn(vHab*${(rough * 4.3).toFixed(2)}));` : ''}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${snow ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,1.),smoothstep(.42,.72,(vec4(normal,0.)*viewMatrix).y*.62+.55*hn(vHab*2.3)-.18)*${snow.toFixed(2)});` : ''}
        totalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => ['hab', tex, sway, glow, snow, rough, lit].join();
  return m;
}

/* ---------- الأنواع: كل دالة تعيد أجزاء [هندسة، مادة] ومدى الظل ---------- */
const branch = (b, from, to, r0, r1, col, rnd, bend = .3) => { const mid = from.clone().lerp(to, .5).add(V((rnd() - .5) * bend, bend * .5, (rnd() - .5) * bend)); b.tube([from, from.clone().lerp(mid, .55), mid, mid.clone().lerp(to, .55), to], [r0, lerp(r0, r1, .3), lerp(r0, r1, .5), lerp(r0, r1, .75), r1], col, 6); };
const KINDS = {
  // سنط السافانا: تاج مسطح كالمظلة
  acacia({ leaf = '#6d7d35', bark = '#5b4634', wide = 1 }) {
    const rnd = seeded(41), w = new Build(), l = new Build(), bk = C(bark), fork = V(.15, 2.1, 0);
    w.tube([V(0, -.3, 0), V(.05, .5, .02), V(-.06, 1.3, .05), fork], [.34, .24, .2, .2], bk, 8);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU + rnd() * .5, r = (k % 2 ? 1.6 : 3) * wide * (.85 + rnd() * .3), end = V(Math.cos(a) * r, 5.1 + rnd() * .7 - r * .12, Math.sin(a) * r); branch(w, fork, end, .13, .03, bk, rnd, .7);
      for (let j = 0; j < 27; j++) {
        const q = rnd() * TAU, d = Math.sqrt(rnd()) * 1.75 * wide, y = (rnd() - .3) * .75 * (1 - d / 3.4), p = end.clone().add(V(Math.cos(q) * d, .25 + y, Math.sin(q) * d)), out = V(Math.cos(q) * d * .35, 1 + y, Math.sin(q) * d * .35).normalize(), c = tone(leaf, .62 + .55 * clamp(y + .45, 0, 1) + rnd() * .16);
        if (j % 3) l.card(p, 1.7, .85, V(rnd() - .5, .15, rnd() - .5), out, c, (rnd() - .5) * .3); else l.card(p, 1.5, 1.5, V((rnd() - .5) * .9, 1, (rnd() - .5) * .9), out, c, rnd() * 6);
      }
    }
    return { parts: [[w.done(), { rough: 6 }], [l.done(), { tex: 'fine', sway: .006, glow: .34 }]], shade: 3.6 * wide };
  },
  baobab({ bark = '#8d7a68', leaf = '#76823f' }) {
    const rnd = seeded(77), w = new Build(), l = new Build(), bk = C(bark), dk = tone(bark, .8);
    w.tube([V(0, -.4, 0), V(0, .6, 0), V(.05, 2.6, 0), V(0, 5, .05), V(0, 6.4, 0)], [2.05, 1.62, 1.55, 1.25, .75], dk, 14, bk);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rnd() * .4, r = 2.6 + rnd() * 1.5, s = V(Math.cos(a) * .6, 5.4 + rnd() * .7, Math.sin(a) * .6), e = V(Math.cos(a) * r, 7.4 + rnd() * 1.6, Math.sin(a) * r); branch(w, s, e, .42, .08, bk, rnd, .5);
      for (let j = 0; j < 3; j++) { const e2 = e.clone().add(V((rnd() - .5) * 2.2, .4 + rnd(), (rnd() - .5) * 2.2)); branch(w, e, e2, .08, .02, bk, rnd, .2); for (let i = 0; i < 6; i++) { const o = V(rnd() - .5, rnd() * .8, rnd() - .5); l.card(e2.clone().add(o.clone().multiplyScalar(1.3)), 1.2, 1, V(rnd() - .5, .3, rnd() - .5), o.add(V(0, .6, 0)).normalize(), tone(leaf, .7 + rnd() * .5), rnd() * 6); } } }
    return { parts: [[w.done(), { rough: 3 }], [l.done(), { tex: 'broad', sway: .003, glow: .34 }]], shade: 4 };
  },
  palm({ leaf = '#5f7d3a', bark = '#7a5c3e' }) {
    const rnd = seeded(19), w = new Build(), l = new Build(), top = V(.7, 7.2, .2), path = [V(0, -.3, 0), V(.05, 1.5, 0), V(.2, 3.3, .05), V(.42, 5.2, .1), top]; w.tube(path, [.3, .2, .18, .17, .2], C(bark), 8, tone(bark, 1.15));
    for (let k = 0; k < 26; k++) {
      const a = k * 2.4, lift = 1 - k / 26 * 1.5, L = 2.9 + rnd() * .5; let p = top.clone(), dir = V(Math.cos(a), .35 + lift * .9, Math.sin(a)).normalize(); const c = tone(k > 20 ? '#a58a4e' : leaf, .75 + .35 * (lift + .5) / 1.5 + rnd() * .1), n = 5, side = V(-Math.sin(a), 0, Math.cos(a)), k0 = l.size;
      for (let i = 0; i <= n; i++) { const u = V().crossVectors(side, dir).normalize(), out = V(0, 1, 0).lerp(dir, .2).normalize(); for (const s of [-1, 0, 1]) l.v(p.clone().addScaledVector(side, s * .62).addScaledVector(u, s ? -.16 : 0), out, i / n, (s + 1) / 2, c); p = p.clone().addScaledVector(dir, L / n); dir = dir.clone().add(V(0, -.36, 0)).normalize(); }
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const q = k0 + i * 3 + j; l.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
    }
    return { parts: [[w.done(), { rough: 7 }], [l.done(), { tex: 'frond', sway: .008, glow: .32 }]], shade: 2.6 };
  },
  // تنوب الغابات الشمالية، بثلج على أغصانه
  conifer({ leaf = '#2f4a3c', bark = '#4a3a30', snow = .9 }) {
    const rnd = seeded(5), w = new Build(), l = new Build(), H = 11; w.tube([V(0, -.3, 0), V(0, 3, 0), V(0, 7, 0), V(0, H, 0)], [.26, .19, .1, .02], C(bark), 7);
    for (let t = 0; t < 21; t++) {
      const y = 1.1 + t / 21 * (H - 1.2), R = 2.35 * (1 - t / 21) ** .85 + .22, m = 7 + Math.round(R * 2.6);
      for (let k = 0; k < m; k++) { const a = k / m * TAU + t * .7 + rnd() * .3, d = V(Math.cos(a), -.34 - rnd() * .16, Math.sin(a)), r = R * (.85 + rnd() * .3), side = V(-Math.sin(a), 0, Math.cos(a)), k0 = l.size, c = tone(leaf, .7 + rnd() * .5), out = V(Math.cos(a) * .55, .8, Math.sin(a) * .55).normalize();
        for (const [u, v] of [[0, -1], [1, -1], [1, 1], [0, 1]]) l.v(V(0, y, 0).addScaledVector(d, r * u).addScaledVector(side, v * r * .42).add(V(0, -Math.abs(v) * .12 * r * (.4 + u * .3), 0)), out, u, (v + 1) / 2, u ? c : tone('#' + c.getHexString(), .5)); l.i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3); }
    }
    return { parts: [[w.done(), { rough: 7 }], [l.done(), { tex: 'needle', sway: .002, glow: .3, snow, lit: .62 }]], shade: 2.3 };
  },
  // شجرة عريضة الأوراق لحافة الغابة والحديقة
  tree({ leaf = '#5d8a35', bark = '#5a4637' }) {
    const rnd = seeded(63), w = new Build(), l = new Build(), bk = C(bark), f = V(0, 2.3, 0); w.tube([V(0, -.3, 0), V(.04, .8, 0), V(-.03, 1.6, 0), f], [.38, .27, .23, .22], bk, 8);
    const pads = []; for (let k = 0; k < 11; k++) { const a = k * 2.4, r = k < 7 ? 1.9 + rnd() * .5 : .8, y = k < 7 ? 3.6 + rnd() * 1.4 : 5.6 + rnd() * .9; pads.push(V(Math.cos(a) * r, y, Math.sin(a) * r)); branch(w, f, pads[k], .14, .03, bk, rnd, .4); }
    for (const p of pads) for (let i = 0; i < 26; i++) { const o = V(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), q = p.clone().addScaledVector(o, .55 + rnd() * .75), out = q.clone().sub(V(0, 4.2, 0)).normalize().lerp(o, .4).normalize(); l.card(q, 1.35, 1.35, o.clone().add(V(rnd() - .5, rnd() - .5, rnd() - .5)), out, tone(leaf, .55 + .5 * clamp(out.y * .6 + .5, 0, 1) + rnd() * .22), rnd() * 6); }
    return { parts: [[w.done(), { rough: 7 }], [l.done(), { tex: 'broad', sway: .004, glow: .34 }]], shade: 3 };
  },
  shrub({ leaf = '#7c8a4a', bark = '#6b5640', fine = true, dense = 60, low = .8 }) {
    const rnd = seeded(29), w = new Build(), l = new Build(), bk = C(bark);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rnd() * .4, r = .3 + rnd() * .35; branch(w, V(0, -.05, 0), V(Math.cos(a) * r, low * (.6 + rnd() * .4), Math.sin(a) * r), .025, .008, bk, rnd, .12); }
    for (let i = 0; i < dense; i++) { const a = rnd() * TAU, e = Math.acos(rnd()), r = .5 + rnd() * .2, o = V(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)); l.card(V(o.x * r, .16 + o.y * low * .8, o.z * r), .52, .46, o.clone().add(V(rnd() - .5, rnd() - .5, rnd() - .5)), o.clone().add(V(0, .4, 0)).normalize(), tone(leaf, .6 + .45 * o.y + rnd() * .25), rnd() * 6); }
    return { parts: [[w.done(), {}], [l.done(), { tex: fine ? 'fine' : 'broad', sway: .01, glow: .32 }]], shade: .75 };
  },
  // حزمة عشب صحراوي أو أعشاب جافة أعلى من البساط
  tuft({ leaf = '#c8ad68', h = .55, glow = .34 }) {
    const rnd = seeded(13), l = new Build(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI + rnd() * .3; l.card(V(Math.cos(a) * .04, h * .47, Math.sin(a) * .04), h * 1.15, h, V(Math.sin(a), .05, Math.cos(a)), V(0, 1, 0), tone(leaf, .8 + rnd() * .3)); }
    return { parts: [[l.done(), { tex: 'blade', sway: .05, glow }]], shade: h * .5 };
  },
  rock({ color = '#a58f78', top = null, flat = .62, snow = 0 }) {
    const b = new Build(), f = s => q => 1 + .2 * Math.sin(q.x * 3.1 + s) * Math.cos(q.z * 2.7 + s) + .12 * Math.sin(q.y * 7 + q.x * 5 + s) + .06 * Math.sin(q.z * 13 + s * 2), c2 = C(top || color); b.blob(V(0, flat * .42, 0), 1, flat, .82, tone(color, .8), f(1), c2, 5);
    return { parts: [[b.done(), { rough: 2.6, snow, glow: .24 }]], shade: 1.1 };
  },
  // كومة صخور جرانيتية مستديرة، من معالم السافانا
  kopje({ color = '#a08a74', top = '#c2ab90' }) {
    const b = new Build(), f = s => q => 1 + .13 * Math.sin(q.x * 2.3 + s) * Math.cos(q.z * 2.9 + s) + .05 * Math.sin(q.y * 9 + s), c = tone(color, .85), d = C(top);
    [[0, 1.1, 0, 2.6, 1.9, 2.1], [2.7, .7, .5, 1.7, 1.3, 1.5], [-2.4, .6, .4, 1.8, 1.1, 1.6], [.6, 3.1, .1, 1.5, 1.2, 1.3], [-1.2, 2.5, -.4, 1.1, .8, 1], [1.1, .4, 2, 1.2, .7, 1], [4.3, .2, -.4, .9, .6, .8]].forEach(([x, y, z, a, e, g], i) => b.blob(V(x, y, z), a, e, g, c, f(i * 1.7), d, 4));
    return { parts: [[b.done(), { rough: 1.4, glow: .24 }]], shade: 4 };
  },
  termite({ color = '#a5663f' }) { const b = new Build(), c = C(color); b.blob(V(0, .6, 0), .5, 1.1, .48, tone(color, .8), q => 1 + .22 * Math.sin(q.x * 6 + q.y * 3) * Math.cos(q.z * 5) + (q.y > .3 ? -.25 * q.y : .1), c, 4); b.blob(V(.35, .3, .1), .3, .6, .3, tone(color, .8), q => 1 + .2 * Math.sin(q.y * 7 + q.x * 4), c, 3); return { parts: [[b.done(), { rough: 7 }]], shade: .8 }; },
  // زهرة أنبوبية حمراء (الزهرة القرمزية، Lobelia cardinalis)، من غذاء الطنان
  redflower({ petal = '#d6202c', leaf = '#4c7a34' }) {
    const rnd = seeded(3), l = new Build(), s = new Build(), pc = C(petal);
    for (let k = 0; k < 4; k++) { const ox = (rnd() - .5) * .3, oz = (rnd() - .5) * .3, H = .72 + rnd() * .3, tip = V(ox * 1.5, H, oz * 1.5); s.tube([V(ox * .4, 0, oz * .4), V(ox, H * .5, oz), tip], [.009, .007, .004], C(leaf), 5);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, t = i / 9; l.card(V(ox * .4, 0, oz * .4).lerp(tip, t * .5).add(V(Math.cos(a) * .06, 0, Math.sin(a) * .06)), .17, .1, V(Math.cos(a + 1.5), .7, Math.sin(a + 1.5)), V(0, 1, 0), tone(leaf, .8 + rnd() * .4), rnd()); }
      for (let i = 0; i < 15; i++) { const a = i * 2.4, y = H * (.52 + .46 * i / 15), p = V(ox * (.7 + .8 * y), y, oz * (.7 + .8 * y)), d = V(Math.cos(a), .15, Math.sin(a)), r = .055 * (1.15 - i / 22), e = p.clone().addScaledVector(d, r), side = V(-Math.sin(a), 0, Math.cos(a)), c = tone(petal, .8 + rnd() * .4); s.tube([p, e], [.004, .008], pc, 5);
        for (const [q, dy] of [[-1, -.6], [0, -1], [1, -.6], [-.7, .9], [.7, .9]]) { const k0 = s.size, t = e.clone().addScaledVector(side, q * .036).add(V(0, dy * .034, 0)).addScaledVector(d, .014), w = side.clone().multiplyScalar(.011 * (dy ? 1 : 0)).add(V(0, .008 * q, 0)), n = d.clone().add(V(0, .5, 0)).normalize(); for (const v of [e.clone().sub(w), t.clone().sub(w), t.clone().add(w), e.clone().add(w)]) s.v(v, n, 0, 0, c); s.i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3, k0, k0 + 2, k0 + 1, k0, k0 + 3, k0 + 2); } } }
    return { parts: [[s.done(), { sway: .03, glow: .38 }], [l.done(), { tex: 'broad', sway: .03, glow: .32 }]], shade: .3 };
  },
  // صبّار الجبال اليمنية: وردة أوراق عصارية وساق زهر
  aloe({ leaf = '#6f8f6a', bloom = '#e0803a' }) {
    const rnd = seeded(9), b = new Build();
    for (let k = 0; k < 22; k++) { const a = k * 2.4, t = k / 22, el = .25 + t * 1.05, L = .5 - t * .16, d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), p = V(0, .05, 0), e = d.clone().multiplyScalar(L).add(V(0, .05, 0)), m = p.clone().lerp(e, .5).add(V(0, -.05, 0)); b.tube([p, m, e], [.042, .035, .004], tone(leaf, .75 + t * .4), 5); }
    b.tube([V(0, .1, 0), V(.02, .5, 0), V(0, .95, .02)], [.014, .011, .008], C('#7a7a4a'), 5); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .68 + i * .012, p = V(0, y, 0); b.tube([p, p.clone().add(V(Math.cos(a) * .05, -.03, Math.sin(a) * .05))], [.006, .011], tone(bloom, .8 + rnd() * .3), 4); }
    return { parts: [[b.done(), { glow: .3, sway: .004 }]], shade: .5 };
  },
  // أعشاب بحرية شريطية طويلة تتمايل مع التيار
  seagrass({ leaf = '#5d9a4e', h = 1.1 }) {
    const rnd = seeded(21), b = new Build(); for (let k = 0; k < 13; k++) { const a = rnd() * TAU, x = Math.cos(a) * rnd() * .16, z = Math.sin(a) * rnd() * .16, H = h * (.6 + rnd() * .5), f = rnd() * TAU, wx = Math.cos(f) * .011, wz = Math.sin(f) * .011, lean = (rnd() - .5) * .3, k0 = b.size; for (let i = 0; i <= 6; i++) { const t = i / 6, c = tone(leaf, .5 + t * .75); for (const s of [-1, 1]) b.v(V(x + s * wx * (1 - t * .5) + lean * t * t, H * t, z + s * wz * (1 - t * .5) + lean * .5 * t * t), V(0, 1, 0), 0, 0, c); } for (let i = 0; i < 6; i++) { const q = k0 + i * 2; b.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    return { parts: [[b.done(), { sway: .13, glow: .34 }]], shade: 0 };
  },
  // مرجان مروحي لين يعيش بين الأعشاب
  seafan({ color = '#b5567a' }) {
    const rnd = seeded(33), b = new Build(), c = C(color); const grow = (p, a, L, r, d) => { const e = p.clone().add(V(Math.sin(a) * L, Math.cos(a) * L, (rnd() - .5) * .04)); b.tube([p, p.clone().lerp(e, .5).add(V((rnd() - .5) * .02, 0, 0)), e], [r, r * .85, r * .7], tone(color, .75 + d * .1), 4); if (d < 6) for (const s of [-1, 1]) if (d < 2 || rnd() < .86) grow(e, a + s * (.22 + rnd() * .3), L * (.78 + rnd() * .12), r * .72, d + 1); };
    grow(V(0, -.02, 0), 0, .12, .018, 0); return { parts: [[b.done(), { sway: .05, glow: .32 }]], shade: 0 };
  },
  sponge({ color = '#d49a3e' }) { const b = new Build(); [[0, .34, .075], [.12, .24, .06], [-.1, .2, .055], [.03, .16, .05]].forEach(([x, h, r], i) => { const z = i * .06 - .07; b.tube([V(x, -.03, z), V(x * 1.1, h * .5, z), V(x * 1.2, h, z), V(x * 1.2, h - .012, z), V(x * 1.2, h * .6, z)], [r * .8, r, r * 1.05, r * .7, r * .5], tone(color, .75), 10, C(color)); }); return { parts: [[b.done(), { rough: 30, glow: .3 }]], shade: 0 }; },
};

/* ---------- الجبال البعيدة ---------- */
const ridge = (a, s) => { let v = 0, k = 1, f = 3; for (let i = 0; i < 5; i++) { v += k * (1 - Math.abs(Math.sin(a * f + s * (i + 1) * 1.7 + Math.sin(a * f * .5 + s) * .8))); k *= .5; f = Math.round(f * 2.1); } return v / 1.9; };
function mountains({ kind = 'bare', color = '#8a7360', top = '#c9b598', h = 16, haze = .5, s = 1, layers = 2 }, fog) {
  const g = new THREE.Group();
  for (let q = 0; q < layers; q++) {
    const N = 300, M = kind === 'mesa' ? 16 : 14, R = 78 + q * 16, b = new Build(), H = h * (q ? 1.5 : .8), lo = C(color), hi = C(top), pt = (i, j) => {
      const a = i / N * TAU, t = j / M; let e = ridge(a, s + q * 3.3) * H; const jag = Math.sin(a * 47 + t * 6 + q) * .5 + Math.sin(a * 97 + t * 13) * .28;
      if (kind === 'mesa') { e = H * smoothstep(ridge(a, s + q * 3.3), .5, .6) * (.75 + .25 * Math.sin(a * 5 + q)); return V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R + (t < .35 ? t * 14 : 5 + t * 1.5) + jag * .8).setY(-2 + e * (t < .35 ? t * .9 : .315 + (t - .35) * 1.05)); }
      let y = e * t ** 1.05; if (kind === 'terrace') { const st = 1.15; y = Math.floor(y / st) * st + st * smoothstep(y / st % 1, .62, 1); }
      return V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R + t * 15 + jag * 1.7 * t).setY(-2 + y);
    };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const p = pt(i % N, j), t = clamp(p.y / H, 0, 1), c = lo.clone().lerp(hi, kind === 'snow' ? smoothstep(t + Math.sin(i * .9) * .05, .3, .52) : kind === 'terrace' ? (Math.floor((p.y + 2) / 1.15) % 2 ? .85 : .15) : kind === 'mesa' ? .5 + .5 * Math.sin(p.y * 2.3 + Math.sin(i * .2)) : t * .8 + .2 * Math.sin(i * 1.3 + j)); b.v(p, V(0, 1, 0), 0, 0, c); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, c = a + M + 1; b.i.push(a, a + 1, c, a + 1, c + 1, c); }
    const geo = b.done(); geo.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), k = clamp(haze + q * .2, 0, .95);
    m.onBeforeCompile = o => { o.uniforms.hz = { value: C(fog) }; o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY=position.y;'); o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;uniform vec3 hz;').replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb+diffuseColor.rgb*.25,hz,mix(1.,${k.toFixed(2)},smoothstep(-1.,${(H * .22).toFixed(1)},vY)));`); };
    m.customProgramCacheKey = () => 'far' + k + H; g.add(new THREE.Mesh(geo, m));
  }
  return g;
}

/* ---------- بركة ماء ---------- */
function pool({ at: [r, deg, size], sky }) {
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { t: TIME, lo: { value: C(sky[0]) }, hi: { value: C(sky[1]) } }, vertexShader: 'varying vec3 w;varying vec2 q;void main(){q=uv*2.-1.;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w;varying vec2 q;uniform float t;uniform vec3 lo,hi;void main(){float a=atan(q.y,q.x),e=length(q)*(1.+.12*sin(a*3.+1.)+.06*sin(a*7.));if(e>1.)discard;vec3 v=normalize(cameraPosition-w);vec2 n=vec2(sin(w.x*5.+t*1.2)+sin(w.z*7.-t),cos(w.z*6.+t)+sin(w.x*3.+w.z*4.+t*.8))*.018;float f=clamp(v.y*2.4+n.x+n.y,0.,1.);vec3 c=mix(lo*.62,hi*.55,smoothstep(0.,.5,f));c=mix(c,vec3(.30,.24,.15),smoothstep(.72,1.,e)*.8);gl_FragColor=vec4(c,smoothstep(1.,.93,e));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const p = polar(r, deg), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m); o.scale.set(size, 1, size * .72); o.position.set(p.x, .03, p.z); o.userData.flat = p; return o;
}

const polar = (r, deg) => { const a = HOME + Math.PI - deg * Math.PI / 180; return { x: Math.sin(a) * r, z: Math.cos(a) * r }; };
// سرب سمك صغير يدور ببطء بعيدًا عن حصان البحر
function fish({ n = 26, color = '#d8e8e4', r = 3.2, y = 1.5 }) {
  const b = new Build(), c = C(color), d = tone(color, .6); b.blob(V(), .05, .018, .009, d, q => 1 - .25 * Math.max(0, -q.x), c, 2); const k = b.size; for (const v of [V(-.04, 0, 0), V(-.07, .018, 0), V(-.07, -.018, 0)]) b.v(v, V(0, 1, 0), 0, 0, c); b.i.push(k, k + 1, k + 2, k, k + 2, k + 1);
  const m = new THREE.InstancedMesh(b.done(), material({ glow: .4 }), n), o = new THREE.Object3D(), rnd = seeded(8), S = Array.from({ length: n }, () => [rnd() * .9, (rnd() - .5) * .7, (rnd() - .5) * .9, .8 + rnd() * .5]);
  m.frustumCulled = false; m.userData.tick = t => { S.forEach(([a, h, q, k], i) => { const w = t * .13 + a + 2.4, R = r + q; o.position.set(Math.cos(w) * R, y + h + Math.sin(t * .7 + i) * .03, Math.sin(w) * R); o.rotation.set(0, -w - Math.PI / 2 + Math.sin(t * 5 + i * 2) * .12, 0); o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }; m.userData.tick(0); return m;
}
// ثلج خفيف يتساقط
function snowfall({ n = 420 }) {
  const p = new Float32Array(n * 3), rnd = seeded(4); for (let i = 0; i < n * 3; i++) p[i] = rnd(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const px = { value: 1 }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: TIME, px }, vertexShader: 'uniform float t,px;varying float a;void main(){vec3 p=vec3((position.x-.5)*16.,fract(position.y-t*(.035+position.z*.03))*7.,(position.z-.5)*16.);p.x+=sin(t*.6+position.y*30.)*.35;vec4 v=modelViewMatrix*vec4(p,1.);a=smoothstep(.6,2.5,-v.z)*.8;gl_Position=projectionMatrix*v;gl_PointSize=px*(16.+12.*position.x)/max(-v.z,.5);}', fragmentShader: 'varying float a;void main(){float k=smoothstep(.5,.1,length(gl_PointCoord-.5))*a;if(k<.01)discard;gl_FragColor=vec4(1.,1.,1.,k);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.userData.px = px; return o;
}

/* ---------- التجميع ---------- */
export class Habitat {
  constructor(h, scene) {
    this.group = new THREE.Group(); this.ticks = []; const dy = scene.dunes, up = (x, z) => height(x, z) * dy, spots = [], taken = [];
    if (h.far) this.group.add(mountains(h.far, scene.fog));
    if (h.pool) { const p = pool({ ...h.pool, sky: scene.sky }), f = p.userData.flat; p.position.y = up(f.x, f.z) + .04; this.group.add(p); taken.push([f.x, f.z, h.pool.at[2]]); }
    if (h.fish) { const f = fish(h.fish); this.group.add(f); this.ticks.push(f.userData.tick); }
    if (h.snowfall) this.group.add(this.flakes = snowfall(h.snowfall));
    (h.put || []).forEach((u, k) => {
      const { parts, shade } = KINDS[u.kind](u), rnd = seeded(101 + k * 37 + (u.seed || 0)), L = [];
      for (const [r, deg, s = 1] of u.at || []) L.push({ ...polar(r, deg), s });
      for (let i = 0, tries = 0; i < (u.n || 0) && tries < u.n * 12; tries++) {
        const r = lerp(u.from, u.to, rnd() ** (u.near || 1)), deg = (rnd() - .5) * 360, p = polar(r, deg), s = (u.size || 1) * (.7 + rnd() * .6), rel = Math.abs(((deg + 540) % 360) - 180);
        if (u.gap && rel < u.gap) continue;                   // gap: فراغ خلف الحيوان في اللقطة الأولى
        if (taken.some(t => Math.hypot(t[0] - p.x, t[1] - p.z) < t[2] + shade * s * .6)) continue;
        L.push({ ...p, s }); i++;
      }
      const o = new THREE.Object3D(); for (const e of L) { e.y = up(e.x, e.z); e.a = rnd() * TAU; if (shade > .7) taken.push([e.x, e.z, shade * e.s * .7]); if (shade) spots.push([e, shade * e.s]); }
      for (const [geo, mat] of parts) { const m = new THREE.InstancedMesh(geo, material(mat), L.length); L.forEach((e, i) => { o.position.set(e.x, e.y, e.z); o.rotation.set(0, e.a, 0); o.scale.setScalar(e.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = .9 + ((i * 37) % 10) / 45; m.setColorAt(i, new THREE.Color(v, v, v)); }); m.frustumCulled = false; this.group.add(m); }
    });
    if (spots.length) {                                      // ظل ناعم تحت كل شيء، ممتد عكس الشمس
      const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ map: leaves('shadow'), color: scene.shade || '#2a1a10', transparent: true, opacity: scene.shadeK || .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), s = new THREE.InstancedMesh(g, m, spots.length), o = new THREE.Object3D();
      spots.forEach(([e, r], i) => { const x = e.x + r * .55, z = e.z - r * .38, d = .8; o.position.set(x, up(x, z) + .03, z); const nx = -(up(x + d, z) - up(x - d, z)) / (2 * d), nz = -(up(x, z + d) - up(x, z - d)) / (2 * d); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(nx, 1, nz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), .6)); o.scale.set(r * 1.5, 1, r * 1.05); o.updateMatrix(); s.setMatrixAt(i, o.matrix); });
      m.onBeforeCompile = c => {                             // يختفي الظل مع صاحبه حين يشفّ قرب الكاميرا
        c.uniforms.clearD = CLEAR;
        c.vertexShader = 'varying vec3 vMid;\n' + c.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvMid=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;');
        c.fragmentShader = 'varying vec3 vMid;uniform float clearD;\n' + c.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=smoothstep(clearD*.95,clearD*1.15,length(vMid-cameraPosition));\n#include <opaque_fragment>');
      };
      s.frustumCulled = false; s.renderOrder = 1; this.group.add(s);
    }
  }
  update(t, px) { for (const f of this.ticks) f(t); if (this.flakes) this.flakes.userData.px.value = px; }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); o.isInstancedMesh && o.dispose(); }); }
}
