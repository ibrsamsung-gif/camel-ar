// القلب: مجسم منحوت بالحساب (tools/lab/heart/sculpt.py)، ينقبض بالمظلِّل، وتتحرك صماماته ودمه مع النبضة نفسها.
// الوحدة داخل inner سنتيمتر، فالحجم 1 في الغرفة هو الحجم الحقيقي. يسار القلب على يمين المشاهد.
import * as THREE from 'three';
import { V, damp, clamp, lerp, ease, random, bubble } from '../lab/stage.js?v=7';

const at = a => V(...a), BLUE = new THREE.Color(.16, .22, .68), RED = new THREE.Color(.78, .035, .03);
// حركة العضلة: البطينان يضيقان ويلتفّان وتنزل قاعدتهما، والأذينان ينقبضان قبلهما، والشرايين تتسع
const MOVE = `uniform float cV,cA,cP;uniform vec3 axA,axB;attribute vec4 w;varying vec3 vP;varying vec4 vW;
  vec3 beat(vec3 p,vec3 n){vec3 ax=normalize(axB-axA);float L=length(axB-axA),s=dot(p-axA,ax),t=clamp(s/L,0.,1.);vec3 r=p-axA-ax*s;float m=w.x;
  vec3 q=p-r*cV*m*(.075+.17*w.z);float a=cV*m*(.05+.13*t);q=axA+ax*s+(q-axA-ax*s)*cos(a)+cross(ax,q-axA-ax*s)*sin(a);
  q+=ax*cV*(m*(1.-t)*.55+w.y*.38);vec3 c=mix(vec3(-3.,.95,-.95),vec3(.65,2.05,-2.95),smoothstep(-1.9,-.6,p.x));q+=(c-p)*w.y*cA*(.06+.12*w.z);
  q+=n*cP*.05*clamp(1.-w.x-w.y,0.,1.)*(1.-2.*w.z);return q;}`;

export async function load(lab) {
  const [buf, info] = await Promise.all([fetch('biology/heart.bin?v=7').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), fetch('biology/heart.json?v=7').then(r => r.json())]);
  return new Heart(lab, buf, info);
}

class Heart {
  constructor(lab, buf, info) {
    this.lab = lab; this.group = new THREE.Group(); const inner = this.inner = new THREE.Group(); inner.scale.setScalar(.01); this.group.add(inner);
    this.radius = .078; this.rest = .075; this.reach = .5; this.max = 16; this.look = { beat: [-.12, .06], open: [.12, .1], pulse: [-.12, .06] };
    this.views = [{ id: 'beat', label: 'من الخارج' }, { id: 'open', label: 'افتحه' }, { id: 'pulse', label: 'نبضك' }];
    this.slider = { views: ['beat', 'open'], label: 'نبضة في الدقيقة', min: 50, max: 160, show: v => `${v}`, bar: 'linear-gradient(90deg,#8fd3ff,#ffc266 45%,#e0402f)' }; this.slide = this.bpm = 75;
    this.quiz = {
      kids: [{ view: 'beat', choices: ['بحجم قبضة اليد', 'بحجم الرأس', 'بحجم حبة العنب'], right: 0 }, { view: 'beat', choices: ['يبطئ', 'يسرع', 'يتوقف'], right: 1 }, { view: 'open', choices: ['واحدة', 'اثنتان', 'أربع'], right: 2 }],
      school: [{ view: 'open', tap: 'lv' }, { view: 'beat', tap: 'aorta' }, { view: 'open', choices: ['تبريد الدم', 'منع رجوع الدم', 'صنع الدم'], right: 1 }],
    };
    const u = this.u = { cV: { value: 0 }, cA: { value: 0 }, cP: { value: 0 }, axA: { value: at(info.axis[0]) }, axB: { value: at(info.axis[1]) }, hot: { value: V(0, 0, 0) }, hotR: { value: 0 } };
    this.N = at(info.plane.slice(0, 3)); const n = info.n; let o = 0; const take = (T, c) => { const a = new T(buf, o, c); o += Math.ceil(a.byteLength / 4) * 4; return a; };
    const g = new THREE.BufferGeometry(), P = take(Int16Array, n * 3), Nn = take(Int8Array, n * 3), C = take(Uint8Array, n * 3), W = take(Uint8Array, n * 4), I = take(Uint32Array, info.i);
    // المواضع بالسنتيمتر، كي يحسب المظلِّل بالوحدة نفسها
    const F = new Float32Array(n * 3); for (let i = 0; i < F.length; i++) F[i] = P[i] / 32767 * info.scale; g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setAttribute('w', new THREE.BufferAttribute(W, 4, true));
    const part = (...names) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); let len = 0; for (const m of names) len += info.groups[m][1]; const ix = new Uint32Array(len); len = 0; for (const m of names) { ix.set(I.subarray(info.groups[m][0], info.groups[m][0] + info.groups[m][1]), len); len += info.groups[m][1]; } q.setIndex(new THREE.BufferAttribute(ix, 1)); return q; };
    this.back = new THREE.Mesh(part('back', 'backCut'), this.flesh()); this.front = new THREE.Mesh(part('front', 'frontCut'), this.flesh()); this.vein = [new THREE.Mesh(part('red', 'blue'), this.flesh([-1])), new THREE.Mesh(part('red', 'blue'), this.flesh([1]))]; this.d0 = info.plane[3];
    this.lid = new THREE.Group(); this.lid.add(this.front, this.vein[1]); inner.add(this.back, this.vein[0], this.lid); for (const m of [this.back, this.front, ...this.vein]) m.frustumCulled = false;
    this.glass = ['glassRed', 'glassBlue'].map((n, i) => { const m = new THREE.Mesh(part(n), bubble(i ? 0x5f8fe8 : 0xff6a55, { rim: 1.7, base: .16 })); m.renderOrder = 5; m.frustumCulled = false; inner.add(m); return m; });
    this.k = 0; this.open = 0; this.tc = 0; this.taps = []; this.makeValves(); this.makeBlood(info.paths);
    const c = (x, y, z) => v => v.set(x, y, z), spots = { aorta: ['الأبهر', c(-.95, 4.6, 1.1), 'beat', 1.3, [-.2, .2, 1]], pulmonary: ['الشريان الرئوي', c(.85, 3.0, 2.95), 'beat', 1.2, [.1, 0, 1]], cava: ['الوريد الأجوف', c(-2.65, 5.6, .15), 'beat', 1], coronary: ['الشرايين التاجية', c(2.45, -2.6, 2.95), 'beat', .7, [.5, 0, .85]], ra: ['الأذين الأيمن', c(-3.3, .9, -1), 'open', 1.5], rv: ['البطين الأيمن', c(-.7, -1.9, 1.2), 'open', 1.6], la: ['الأذين الأيسر', c(1.0, 2.3, -3.0), 'open', 1.5], lv: ['البطين الأيسر', c(2.3, -2.2, 0), 'open', 1.6], valve: ['صمام', c(1.25, .3, -1.35), 'open', .7] };
    this.parts = {}; const eye = V(), inv = new THREE.Matrix4(); for (const k in spots) { const [label, put, view, r, f] = spots[k], face = f && at(f).normalize(); this.parts[k] = { label, r: r * .01, at: v => (this.view === view || (view === 'beat' && this.view === 'pulse' && k === 'aorta')) && (view === 'beat' || this.open > .85) && (!face || face.dot(eye.copy(lab.camera.position).applyMatrix4(inv.copy(inner.matrixWorld).invert()).sub(put(v)).normalize()) > -.05) && (put(v), v.applyQuaternion(inner.quaternion).multiplyScalar(.01).add(inner.position)) }; }
    this.spots = spots;
  }
  flesh(half) {                                             // عضلة رطبة: ألياف دقيقة ولمعة ماء
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .75, clearcoatRoughness: .24, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(1, .45, .35), side: half ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u); s.uniforms.cut = { value: half ? new THREE.Vector4(this.N.x * half[0], this.N.y * half[0], this.N.z * half[0], this.d0 * half[0]) : new THREE.Vector4(0, 0, 0, -1) };
      s.vertexShader = MOVE + '\nvarying mat3 vNM;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vP=position;vW=w;vNM=normalMatrix;vec3 transformed=beat(position,normal);');
      s.fragmentShader = `varying mat3 vNM;varying vec3 vP;varying vec4 vW;uniform vec4 cut;uniform vec3 hot;uniform float hotR;
        float fib(vec3 p){vec3 q=p*vec3(2.2,5.5,2.2)+vec3(p.y*1.6,p.x*3.2,p.x);return sin(q.y*2.1+sin(q.x*1.7+q.z)*1.4)*.5+sin(q.y*4.3+q.x*2.1+sin(q.z*3.)*1.2)*.28+sin(q.x*7.+q.y*3.+sin(q.y*5.))*.12;}
        ` + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(dot(vP,cut.xyz)<cut.w)discard;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fb=fib(vP);diffuseColor.rgb*=diffuseColor.rgb;float mus=clamp(vW.x+vW.y,0.,1.)*(1.-.7*vW.z)*(1.-vW.w);diffuseColor.rgb*=.62*(1.+.13*fb*(.25+.75*mus));diffuseColor.rgb+=vec3(.55,.16,.05)*hotR*(1.-smoothstep(.2,1.,distance(vP,hot)/2.1));')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 e=vec2(.03,0.);vec3 gr=vec3(fib(vP+e.xyy)-fb,fib(vP+e.yxy)-fb,fib(vP+e.yyx)-fb)/.03;normal=normalize(normal-(vNM*gr)/length(vNM[0])*.011*(.2+.8*clamp(vW.x+vW.y,0.,1.)*(1.-.7*vW.z)*(1.-vW.w)));}');
    }; return m;
  }

  /* ---------- الصمامات ---------- */
  makeValves() {
    this.valves = []; const mat = new THREE.MeshPhysicalMaterial({ color: 0xd9a98a, roughness: .55, clearcoat: .25, clearcoatRoughness: .3, side: THREE.DoubleSide });
    const add = (c, d, r, n, av, turn, pap) => {
      const ax = at(d).normalize(), x = V(0, 0, 1).cross(ax).normalize().applyAxisAngle(ax, turn), y = ax.clone().cross(x), S = 9, Q = 14, shut = [], wide = [], idx = [], q = (rad, a, h) => at(c).addScaledVector(x, Math.cos(a) * rad).addScaledVector(y, Math.sin(a) * rad).addScaledVector(ax, h);
      const surf = (l, i, j, o) => { const s = i / S, f = j / Q, a = (l + f) / n * Math.PI * 2, e = Math.sin(f * Math.PI), len = av ? .62 + .38 * e : .55 + .45 * e; if (o) return q(r * (1 - s * (av ? .22 : .06) * len), a, s * len * r * (av ? 1.05 : .95)); const rad = r * (1 - s) + r * s * .02; return q(rad, a, av ? r * .42 * Math.sin(s * 1.9) : r * (.32 * s - .38 * Math.sin(s * Math.PI) * e)); };
      for (let l = 0; l < n; l++) { const b = shut.length; for (let i = 0; i <= S; i++) for (let j = 0; j <= Q; j++) { shut.push(surf(l, i, j, 0)); wide.push(surf(l, i, j, 1)); if (i < S && j < Q) { const k = b + i * (Q + 1) + j; idx.push(k, k + 1, k + Q + 1, k + 1, k + Q + 2, k + Q + 1); } } }
      // الحبال الوترية تشد الصمامين الأذينيين إلى العضلات الحليمية
      if (pap) for (let l = 0; l < n; l++) for (let j = 2; j <= Q - 2; j += 2) { const foot = at(pap[(l + (j > Q / 2 ? 1 : 0)) % pap.length]), b = shut.length; for (const [A, B] of [[surf(l, S, j, 0), surf(l, S, j, 1)]]) for (let k = 0; k < 4; k++) { const o = V(Math.cos(k * Math.PI / 2), 0, Math.sin(k * Math.PI / 2)).multiplyScalar(.022); shut.push(A.clone().add(o), foot.clone().add(o)); wide.push(B.clone().add(o), foot.clone().add(o)); } for (let k = 0; k < 4; k++) { const a0 = b + k * 2, a1 = b + (k + 1) % 4 * 2; idx.push(a0, a0 + 1, a1, a1, a0 + 1, a1 + 1); } }
      const g = new THREE.BufferGeometry(), arr = L => new THREE.Float32BufferAttribute(L.flatMap(v => [v.x, v.y, v.z]), 3); g.setAttribute('position', arr(shut)); g.setIndex(idx); g.computeVertexNormals(); const h = new THREE.BufferGeometry(); h.setAttribute('position', arr(wide)); h.setIndex(idx); h.computeVertexNormals(); g.morphAttributes.position = [h.attributes.position]; g.morphAttributes.normal = [h.attributes.normal]; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.inner.add(m); this.valves.push({ m, av, k: 0, ax });
    };
    add([1.2, .35, -1.4], [.15, -.77, .62], 1.02, 2, true, .5, [[3.0, -2.6, -.3], [1.7, -3.0, .9]]); add([-2.0, 0, .02], [.95, -1.15, .95], 1.12, 3, true, 0, [[-.2, -3.0, 1.6], [.4, -2.6, 1.3]]);
    add([-.12, 1.75, -.45], [-.26, .95, .28], 1.18, 3, false, .4); add([.52, 1.75, 1.92], [.25, .97, -.05], 1.12, 3, false, .2);
  }

  /* ---------- الدم ---------- */
  makeBlood(p) {
    const L = (...a) => new THREE.CatmullRomCurve3(a.map(at), false, 'centripetal'), rev = a => [...a].reverse(), thin = a => a.filter((_, i) => i % 4 === 0 || i === a.length - 1);
    const rIn = [[-3.0, 1.0, -.9], [-2.0, 0, .02], [-.6, -2.1, 1.35], [.5, -2.6, 1.75], [.15, -.6, 1.95], [.5, 1.7, 1.93]], lIn = [[.65, 2.0, -2.9], [1.2, .35, -1.4], [2.0, -2.0, -.2], [2.55, -3.3, .6], [1.5, -1.7, .15], [.45, .3, -.4], [-.12, 1.75, -.45]];
    const defs = []; for (const v of ['sv', 'iv']) for (const e of ['pl', 'pr']) defs.push({ c: L(...thin(rev(p[v])).slice(0, -1), ...rIn, ...thin(p.pt).slice(2), ...thin(p[e]).slice(1)), av: rIn[1], sl: rIn[5], blue: true });
    for (let i = 0; i < 4; i++) defs.push({ c: L(...thin(rev(p['pv' + i])).slice(0, -1), ...lIn, ...thin(p.ao).slice(2)), av: lIn[1], sl: lIn[6], blue: false });
    const r = random(9); this.cells = [];
    for (const d of defs) { d.len = d.c.getLength(); d.pts = d.c.getSpacedPoints(160); const near = q => d.pts.reduce((b, v, i) => v.distanceTo(at(q)) < d.pts[b].distanceTo(at(q)) ? i : b, 0) / 160; d.a = near(d.av); d.s = near(d.sl); for (let i = 0; i < 46; i++) this.cells.push({ d, u: r(), o: V(r() - .5, r() - .5, r() - .5).multiplyScalar(2), v: .8 + r() * .4, s: r() * 9, q: new THREE.Quaternion().random(), ax: V(r() - .5, r() - .5, r() - .5).normalize() }); }
    // خلية دم حمراء: قرص مقعّر الوجهين
    const g = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI, x = Math.sin(a); return new THREE.Vector2(x * .17, Math.cos(a) * .17 * (.22 + .36 * x * x)); }), 16);
    this.blood = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ roughness: .35, clearcoat: .6 }), this.cells.length); this.blood.frustumCulled = false; this.cells.forEach((c, i) => this.blood.setColorAt(i, c.d.blue ? BLUE : RED)); this.inner.add(this.blood);
  }
  flow(dt, sys) {
    const M = new THREE.Matrix4(), p = V(), one = V(1, 1, 1), q = new THREE.Quaternion(); let i = 0;
    for (const c of this.cells) {
      const d = c.d, before = c.u < d.a, mid = !before && c.u < d.s, rate = before ? lerp(5, 2.2, sys) : mid ? (c.u < (d.a + d.s) / 2 ? lerp(9, 1.5, sys) : lerp(1.6, 17, sys)) : lerp(3, 19, sys); let u = c.u + rate * c.v * dt / d.len;
      if (before && u >= d.a && sys > .5) u = c.u; if (mid && u >= d.s && sys < .5) u = c.u; if (u > 1) { u -= 1; } c.u = u;      // الصمام المغلق يوقف الدم
      const f = u * 160, k = Math.min(159, f | 0); p.lerpVectors(d.pts[k], d.pts[k + 1], f - k); const room = lerp(.55, 1.05, Math.max(Math.exp(-(((u - d.a * .62) / .07) ** 2)), Math.exp(-(((u - (d.a + d.s) / 2) / .07) ** 2)))); p.addScaledVector(c.o, room * .62);
      q.setFromAxisAngle(c.ax, dt * 1.6); c.q.multiply(q); const edge = clamp(Math.min(u, 1 - u) * 22, .001, 1); M.compose(p, c.q, one.set(edge, edge, edge)); this.blood.setMatrixAt(i++, M);
    }
    this.blood.instanceMatrix.needsUpdate = true;
  }

  /* ---------- النبضة ---------- */
  cycle(dt) {
    const T = 60 / this.bpm, S = .1 + .23 * Math.sqrt(T); const was = this.tc; this.tc += dt; if (this.tc >= T) this.tc -= T; const t = this.tc, s = this.lab.sound, soft = this.lab.sound.token && !s.el.paused && !s.ended ? .35 : 1;
    const hit = x => (was < x || was > t) && t >= x && t < x + .1; if (this.lab.ready !== false && this.audible) { if (hit(.02)) { s.tone(62, { to: 38, len: .16, vol: .5 * soft }); s.tone(120, { to: 60, len: .09, vol: .1 * soft }); if (this.lab.ar && this.view === 'pulse') this.lab.buzz(18); } if (hit(S)) { s.tone(88, { to: 58, len: .1, vol: .3 * soft }); s.tone(170, { to: 90, len: .06, vol: .05 * soft }); } }
    const up = ease(clamp(t / .13, 0, 1)), down = ease(clamp((t - S) / .2, 0, 1)), pre = t - (T - .1), a = Math.exp(-((pre / .055) ** 2)) + Math.exp(-(((t + .1) / .055) ** 2)); this.u.cV.value = up * (1 - down); this.u.cA.value = a; this.u.cP.value = Math.exp(-(((t - S * .62) / .12) ** 2)); this.sys = t > .03 && t < S ? 1 : 0;
    for (const v of this.valves) { v.k = damp(v.k, v.av ? (this.sys ? 0 : clamp(.62 + .38 * a + .3 * (t < S + .25 ? 1 : 0), 0, 1)) : this.sys, 26, dt); v.m.morphTargetInfluences[0] = v.k; v.m.position.copy(this.u.axB.value).sub(this.u.axA.value).normalize().multiplyScalar(this.u.cV.value * (v.av ? .5 : .25)); }
  }
  onSlide(v, user) { this.slide = this.bpm = v; if (user && v > 125 && !this.said && !this.lab.quiz) { this.said = true; this.lab.tell('fast'); } }
  tap() {                                                   // المستخدم يلمس مع كل نبضة يحس بها، فيتبعه القلب
    if (this.view !== 'pulse' || this.lab.quiz) return false; const n = performance.now() / 1000, L = this.taps; if (L.length && n - L.at(-1) > 2.2) L.length = 0; L.push(n); if (L.length > 9) L.shift(); this.tc = 0; this.lab.buzz(15); this.lab.guide('');
    if (L.length > 3) { const b = clamp(Math.round(60 * (L.length - 1) / (L.at(-1) - L[0])), 40, 190); this.bpm = b; this.mine = b; if (L.length === 7) { this.slide = clamp(b, 50, 160); this.lab.tell('mine'); } } this.lab.chip(); return true;
  }

  /* ---------- ما يطلبه المحرّك ---------- */
  setView(v, idle) {
    this.view = v; this.openTo = v === 'open' ? 1 : 0; this.audible = !idle; document.body.toggleAttribute('data-hush', !idle); this.said = false; if (idle) { this.bpm = this.slide = 75; this.radius = .088; return ''; } this.radius = v === 'open' ? .076 : .086; if (v === 'pulse') { this.taps = []; this.mine = 0; } else this.bpm = this.slide; return { beat: 'intro', open: 'open', pulse: 'pulse' }[v];
  }
  guide(v, level, ar) { return v === 'pulse' ? `ضع إصبعيك برفق على معصمك${level === 'kids' ? '' : '، أو على جانب واحد من رقبتك'}، والمس الشاشة مع كل نبضة` : v === 'beat' ? (ar ? 'هذا حجمه الحقيقي. باعد بإصبعيك لتكبّره' : 'حرّك شريط النبض') : ''; }
  placed(v) { return { beat: 'intro', open: 'open', pulse: 'pulse' }[v]; }
  chip(level, size, ar) {
    const big = ar ? (Math.abs(size - 1) < .06 ? 'بحجم قلب الإنسان البالغ' : size < 1 ? 'أصغر من الحقيقي' : `مكبّر ${size.toFixed(1).replace('.0', '')} مرات`) : 'نموذج مبسّط، بألوان للتوضيح';
    if (this.view === 'pulse') return [this.mine ? `نبضك ${this.mine} في الدقيقة` : 'قِس نبضك', this.mine ? 'والقلب ينبض معك' : this.taps.length ? 'واصل اللمس…' : big]; return [this.view === 'open' ? 'القلب من الداخل' : 'قلب الإنسان', big];
  }
  inAR(on) { for (const m of this.glass) m.material.uniforms.ar.value = +on; }
  focus(k) { this.glowing = k; if (k && this.spots[k]) this.spots[k][1](this.u.hot.value); }
  update(dt, t) {
    this.cycle(dt); this.open = damp(this.open, this.openTo, 2.6, dt); const o = ease(clamp(this.open, 0, 1)); this.u.hotR.value = damp(this.u.hotR.value, this.glowing ? .55 + .3 * Math.sin(t * 5) : 0, 6, dt);
    this.inner.rotation.x = .5 * o; this.inner.position.set(lerp(.001, 0, o), lerp(-.009, .006, o), lerp(.004, .014, o)); this.lid.position.copy(this.N).multiplyScalar(o * 9).add(V(o * 3, o * 2.5, 0)); this.lid.visible = o < .985;
    for (const m of [this.front, this.vein[1]]) { const f = o > .3; if (m.material.transparent !== f) { m.material.transparent = f; m.material.needsUpdate = true; } m.material.opacity = clamp(1 - (o - .3) / .6, 0, 1); }
    for (const m of this.glass) { m.visible = o > .3; m.material.uniforms.fade.value = clamp((o - .3) / .6, 0, 1); }
    const inside = o > .02 || this.lab.ar; this.blood.visible = inside; for (const v of this.valves) v.m.visible = inside; if (inside) this.flow(dt, this.sys);
  }
}
