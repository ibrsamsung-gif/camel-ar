// العالمان الصغيران: الخلية الحيوانية، وجزيء الماء. مرسومان بالكامل هنا دون ملفات
import * as THREE from 'three';
import { TAIL } from './space.js?v=1';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1+3.)*.3+n3(p*4.3+7.)*.15;}`;
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// سائل مضيء حول المجسم: تدرّج وضوء من الأعلى وأشكال ضبابية بعيدة
function fluid(lo, mid, hi, blob) {
  const time = { value: 0 }, m = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time, lo: { value: new THREE.Color(lo) }, mid: { value: new THREE.Color(mid) }, hi: { value: new THREE.Color(hi) }, blob: { value: new THREE.Color(blob) } },
    vertexShader: 'varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 o;uniform float time;uniform vec3 lo,mid,hi,blob;${NOISE}
      void main(){vec3 d=normalize(o);float y=d.y*1.5;vec3 c=mix(mid,hi,smoothstep(-.05,.85,y));c=mix(c,lo,smoothstep(.05,-.75,y));
        float w=fb(d*2.6+vec3(0.,time*.03,time*.02));c+=blob*smoothstep(.42,.8,w)*.8;
        float a=atan(d.x,-d.z)*6.,r=n3(vec3(a+time*.05,time*.09,1.))*n3(vec3(a*2.1-time*.04,3.,time*.06));c+=hi*r*smoothstep(-.1,.7,y)*.9;
        gl_FragColor=vec4(c+(h31(d*917.)-.5)/160.,1.);${TAIL}}` }));
  m.renderOrder = -20; m.userData.time = time; return m;
}
function motes(n, r, color, size, seed) {
  const p = [], s = [], rnd = seeded(seed); for (let i = 0; i < n; i++) { const a = rnd() * TAU, b = Math.acos(2 * rnd() - 1), k = r[0] + rnd() * (r[1] - r[0]); p.push(Math.sin(b) * Math.cos(a) * k, Math.cos(b) * k, Math.sin(b) * Math.sin(a) * k); s.push(rnd()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(s, 1));
  const u = { time: { value: 0 }, px: { value: 1 }, c: { value: new THREE.Color(color) }, size: { value: size } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float seed;uniform float time,px,size;varying float a;void main(){vec3 p=position+vec3(sin(time*.3+seed*40.),cos(time*.23+seed*70.),sin(time*.27+seed*90.))*.12;vec4 v=modelViewMatrix*vec4(p,1.);float big=step(.9,seed);a=mix(.7,.13,big)*smoothstep(.6,2.,-v.z);gl_PointSize=px*size*mix(.5+seed,7.,big)/max(-v.z,.4);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,.3,d)*a;if(k<.003)discard;gl_FragColor=vec4(c,k);\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.userData.u = u; return m;
}

/* ---------- الخلية ---------- */
const KEY = V(.5, .8, .6).normalize();
// مادة واحدة لكل العضيات: ضوء ناعم يلفّ الجسم، وحافة مضيئة، وعمق يذوب في السائل
function flesh(color, deep, { pattern = '', cut = '', rim = '#ffd9b0', side = THREE.FrontSide, time } = {}) {
  const m = new THREE.ShaderMaterial({ side, uniforms: { time, color: { value: new THREE.Color(color) }, deep: { value: new THREE.Color(deep) }, rimC: { value: new THREE.Color(rim) }, L: { value: KEY } },
    vertexShader: `varying vec3 o,N,P;varying vec2 vUv;void main(){vUv=uv;o=position;mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix;
      #endif
      vec4 w=m*vec4(position,1.);P=w.xyz;N=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 o,N,P;varying vec2 vUv;uniform vec3 color,deep,rimC,L;uniform float time;${NOISE}
      void main(){${cut}
        vec3 n=normalize(N),v=normalize(cameraPosition-P);if(dot(n,v)<0.)n=-n;vec3 c=color;float bump=0.;${pattern}
        n=normalize(n+bump*(vec3(n3(P*30.),n3(P*30.+5.),n3(P*30.+9.))-.5));
        float w=dot(n,L)*.5+.5,nv=max(dot(n,v),0.);vec3 col=mix(deep,c,smoothstep(.1,.85,w))*(.45+w*.95);
        col+=rimC*pow(1.-nv,3.)*(.25+.6*w)+vec3(1.,.95,.88)*pow(max(dot(n,normalize(L+v)),0.),46.)*.55;
        gl_FragColor=vec4(col,1.);${TAIL}}` });
  return m;
}
const MEMBRANE_V = `uniform float time;varying vec3 N,P,o;${NOISE}
  float d(vec3 p){return 1.+.045*sin(p.x*3.1+time*.5)*sin(p.y*2.7-time*.4)+.035*sin(p.z*3.7+time*.45+p.x*2.)+.012*sin(p.y*9.+p.z*7.+time*.7);}
  void main(){vec3 p=normalize(position),t=normalize(cross(p,vec3(.3,1.,.2))),b=cross(p,t);float e=.02;vec3 a0=p*d(p),a1=normalize(p+t*e),a2=normalize(p+b*e);a1*=d(a1);a2*=d(a2);
    o=p;vec4 w=modelMatrix*vec4(a0,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*cross(a1-a0,a2-a0));gl_Position=projectionMatrix*viewMatrix*w;}`;
const MEMBRANE_F = `varying vec3 N,P,o;uniform vec3 L;uniform float inner,time;${NOISE}
  void main(){vec3 n=normalize(N),v=normalize(cameraPosition-P);if(dot(n,v)<0.)n=-n;float nv=dot(n,v),f=pow(1.-nv,2.4),w=dot(n,L)*.5+.5;
    float pt=smoothstep(.62,.8,n3(o*26.));vec3 c=mix(vec3(1.,.42,.36),vec3(1.,.78,.5),w);
    float a=inner>.5?f*.5+.10:f*.86+.05+pt*.10*(1.-f);c+=vec3(1.)*pow(max(dot(n,normalize(L+v)),0.),70.)*(1.-inner)*1.2;a+=pow(max(dot(n,normalize(L+v)),0.),70.)*(1.-inner)*.6;
    c+=pt*.25;gl_FragColor=vec4(c*(.5+.75*w),clamp(a,0.,1.));${TAIL}}`;

export function makeCell() {
  const scene = new THREE.Scene(), cell = new THREE.Group(), time = { value: 0 }, rnd = seeded(41); scene.add(cell);
  const bg = fluid('#1c0716', '#6d1830', '#c8493f', '#7a2036'); scene.add(bg);
  const membrane = (inner, side, order) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({ vertexShader: MEMBRANE_V, fragmentShader: MEMBRANE_F, side, transparent: true, depthWrite: false, uniforms: { time, L: { value: KEY }, inner: { value: inner } } })); m.renderOrder = order; cell.add(m); };
  membrane(1, THREE.BackSide, 1); membrane(0, THREE.FrontSide, 9);

  // النواة ونويّتها
  const nuc = V(-.13, .08, -.05), core = new THREE.Group(); core.position.copy(nuc); cell.add(core);
  core.add(new THREE.Mesh(new THREE.SphereGeometry(.365, 72, 54), flesh('#a764c9', '#3a1450', { time, rim: '#ffb8e8', pattern: 'float q=fb(o*11.);c=mix(c,vec3(.95,.55,.85),smoothstep(.45,.75,q)*.55);float hole=smoothstep(.70,.80,n3(o*44.));c*=1.-hole*.55;bump=.25;float nu=smoothstep(.30,.08,length(o-vec3(.12,.1,.32)));c=mix(c,vec3(1.,.42,.40),nu*.8);' })));
  // الشبكة الإندوبلازمية: طبقات متموّجة حول النواة
  for (let i = 0; i < 4; i++) {
    const R = .43 + i * .062, g = new THREE.SphereGeometry(R, 120, 48, 0, TAU * .62, .75, 1.65 - i * .1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const q = V().fromBufferAttribute(p, k), a = Math.atan2(q.z, q.x), y = q.y / R; q.multiplyScalar(1 + .028 * Math.sin(a * 9 + i) * Math.cos(y * 6) + .012 * Math.sin(a * 23 + y * 9)); p.setXYZ(k, q.x, q.y, q.z); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, flesh('#2f9c86', '#0a3b3c', { time, side: THREE.DoubleSide, rim: '#a8ffe2', cut: `if(n3(o*7.+${i}.*3.)>.60||vUv.x<.03+.05*n3(o*12.)||vUv.y<.05*n3(o*16.))discard;`, pattern: 'float rb=smoothstep(.70,.78,n3(o*62.));c=mix(c,vec3(1.,.86,.6),rb);' }));
    m.position.copy(nuc); m.rotation.set(.15, 2.5, .25); cell.add(m);
  }
  // الميتوكوندريا
  const mitoMat = flesh('#ff9a3c', '#8a2412', { time, rim: '#ffe0a0', pattern: 'float s=sin(o.y*78.+sin(o.x*30.)*1.6);c=mix(c,vec3(.72,.18,.08),smoothstep(.1,.8,s)*.62);' }), mitos = [];
  [[.56, .34, .36, .5], [.62, -.22, .3, 1.9], [.2, -.6, .42, 1.2], [-.38, -.55, .42, 2.5], [-.66, -.12, .38, .2], [.12, .7, .2, 1.5], [-.5, .56, .3, .9], [.5, -.45, -.4, .7], [.68, .2, -.36, 2.2], [-.3, .5, -.6, 1.1], [-.6, -.3, -.45, 1.7]].forEach(([x, y, z, a], i) => {
    const g = new THREE.CapsuleGeometry(.068, .17 + .05 * rnd(), 12, 28, 18), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k); p.setX(k, p.getX(k) + yy * yy * 1.5); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, mitoMat); m.position.set(x, y, z); m.rotation.set(a, a * 1.7, a * 2.3); m.userData = { p: m.position.clone(), a: i * 1.3 }; mitos.push(m); cell.add(m);
  });
  // جهاز غولجي: أقراص منحنية فوق بعضها
  const golgi = new THREE.Group(), gm = flesh('#ffc266', '#a5452a', { time, rim: '#fff3df' });
  for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(.17 + i * .042, .022, 12, 60, 2.5 - i * .16); g.scale(1, 1, 3.4 - Math.abs(i - 2) * .5); const m = new THREE.Mesh(g, gm); m.rotation.z = -(2.5 - i * .16) / 2; golgi.add(m); }
  golgi.position.set(.27, -.13, .5); golgi.rotation.set(.35, -.5, -.6); cell.add(golgi);
  // حويصلات وريبوسومات
  const balls = (n, size, mat, seg) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, seg, seg), mat, n), o = new THREE.Object3D(); let i = 0;
    while (i < n) { const p = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); if (p.length() > .86 || p.distanceTo(nuc) < .46) continue; o.position.copy(p); o.scale.setScalar(size[0] + rnd() * rnd() * (size[1] - size[0])); o.updateMatrix(); m.setMatrixAt(i++, o.matrix); } m.frustumCulled = false; cell.add(m); };
  balls(26, [.028, .062], flesh('#ff7d86', '#7d1730', { time, rim: '#ffe3dc' }), 20); balls(16, [.03, .05], flesh('#7fd4c0', '#0f5c4c', { time, rim: '#e0fff5' }), 20); balls(420, [.007, .012], flesh('#ffe7c2', '#b8622a', { time }), 7);

  // خلايا مجاورة بعيدة
  const far = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { L: { value: KEY } },
    vertexShader: 'varying vec3 N,P;void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 N,P;uniform vec3 L;void main(){vec3 n=normalize(N),v=normalize(cameraPosition-P);float nv=max(dot(n,v),0.),e=smoothstep(0.,.35,nv);gl_FragColor=vec4(mix(vec3(.9,.3,.27),vec3(1.,.55,.4),dot(n,L)*.5+.5)*.8,(pow(1.-nv,1.6)*.34+.07)*e);${TAIL}}` });
  const pals = [[-2.3, 1.75, -3.6, 1.2], [2.6, .9, -4.6, 1.3], [-2.4, -1.5, -3.9, 1.1], [1.9, -2.4, -4.2, 1.35], [.6, 3.1, -5.4, 1.3], [-5, .3, -5, 1.5], [5.3, -1, -5.2, 1.4]].map(([x, y, z, r], i) => { const g = new THREE.Group(), s = new THREE.SphereGeometry(1, 40, 28), a = new THREE.Mesh(s, far), b = new THREE.Mesh(s, far); b.scale.setScalar(.36); b.position.set(.15, -.1, 0); g.add(a, b); g.scale.set(r, r * .92, r); g.position.set(x, y, z); g.userData = { y, i }; scene.add(g); return g; });
  const dust = motes(260, [1.3, 5], '#ffb59a', 34, 7), drops = motes(150, [.2, .9], '#ffe2b8', 16, 9); drops.renderOrder = 5; cell.add(drops); scene.add(dust);

  return {
    scene, target: V(), aim: nuc, fit: 1.14, dist: 6, lift: .1, yaw: .1, dive: .2,
    update(dt, t, cam, px) {
      time.value = bg.userData.time.value = dust.userData.u.time.value = drops.userData.u.time.value = t; dust.userData.u.px.value = drops.userData.u.px.value = px; bg.position.copy(cam.position);
      cell.scale.setScalar(1 + .012 * Math.sin(t * .9)); cell.position.y = .03 * Math.sin(t * .6); core.rotation.y = t * .07;
      for (const m of mitos) { const { p, a } = m.userData; m.position.set(p.x + .018 * Math.sin(t * .5 + a), p.y + .022 * Math.cos(t * .43 + a * 2), p.z + .018 * Math.sin(t * .37 + a * 3)); m.rotation.z += dt * .05 * Math.sin(t * .3 + a); }
      for (const g of pals) g.position.y = g.userData.y + .12 * Math.sin(t * .35 + g.userData.i * 2);
    },
    spin(a) { cell.rotation.y = a + .12 * Math.sin(time.value * .25); cell.rotation.x = .12; },
  };
}

/* ---------- جزيء الماء ---------- */
// المقاسات حقيقية بالنسبة إلى بعضها: أنصاف أقطار فان دير فالس 1.52 و1.20، والرابطة 0.96، والزاوية 104.5°
const K = .62 / 1.52, RO = .62, RH = 1.2 * K * .9, HALF = 52.25 * Math.PI / 180, BOND = .957 * K * 1.12;
const H1 = V(Math.sin(HALF) * BOND, -Math.cos(HALF) * BOND), H2 = V(-Math.sin(HALF) * BOND, -Math.cos(HALF) * BOND);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const sdf = p => smin(p.distanceTo(H1) - RH, smin(p.distanceTo(H2) - RH, p.length() - RO, .07), .07);
function water(w, h) {
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, n = g.attributes.normal, e = .002, X = V(e), Y = V(0, e), Z = V(0, 0, e);
  for (let i = 0; i < p.count; i++) {
    const d = V().fromBufferAttribute(p, i).normalize(), q = V(); let r = 1.6; for (let k = 0; k < 60; k++) { const s = sdf(q.copy(d).multiplyScalar(r)); r -= s * .8; if (s < 1e-4) break; }
    q.copy(d).multiplyScalar(r); p.setXYZ(i, q.x, q.y, q.z);
    const f = v => sdf(q.clone().add(v)) - sdf(q.clone().sub(v)), nn = V(f(X), f(Y), f(Z)).normalize(); n.setXYZ(i, nn.x, nn.y, nn.z);
  }
  return g;
}
// لون الأكسجين والهيدروجين يُحسب لكل نقطة على الشاشة، فيبقى الحد بينهما حادًا على أي جزيء
function tint(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { h1: { value: H1 }, h2: { value: H2 }, cO: { value: new THREE.Color('#e3120b') }, cH: { value: new THREE.Color('#fff1dc') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform vec3 h1,h2,cO,cH;').replace('#include <color_fragment>', `float e=length(vO)-${RO.toFixed(4)}-min(distance(vO,h1),distance(vO,h2))+${RH.toFixed(4)},fe=max(fwidth(e),.004);diffuseColor.rgb=mix(cO,cH,smoothstep(-fe,fe,e));`);
  };
  return m;
}
export function makeMolecule(renderer) {
  const scene = new THREE.Scene(), hero = new THREE.Group(); scene.add(hero);
  // استوديو إضاءة صغير ينعكس على الجزيء
  const env = new THREE.Scene(); env.background = new THREE.Color(.03, .16, .17); const card = (w, h, x, y, z, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  card(5, 3, 2, 6, 3, 9, 8.4, 7.2); card(2, 6, -7, 1, 2, .6, 3.4, 3.1); card(2, 5, 7, 0, -3, 3.4, 1.7, .8); card(8, 4, 0, -7, 0, .5, .75, .7);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .03).texture; pm.dispose();
  scene.fog = new THREE.Fog('#0b5552', 6.2, 13); const bg = fluid('#031a20', '#0b4d4c', '#3fae95', '#0f5c56'); scene.add(bg);
  const key = new THREE.DirectionalLight('#fff0d8', 3); key.position.set(2, 3.4, 4.5); const low = new THREE.DirectionalLight('#ffc9a0', 1.3); low.position.set(-3, -2.5, 4); scene.add(key, low);
  const mat = tint(new THREE.MeshPhysicalMaterial({ roughness: .34, clearcoat: 1, clearcoatRoughness: .08 })), geo = water(180, 130); hero.add(new THREE.Mesh(geo, mat));
  // سحابة الإلكترونات: غلاف خافت
  const shell = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 N,P;uniform float t;void main(){vec3 p=position+normal*(.075+.012*sin(t*1.7+position.x*5.+position.y*4.));vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 N,P;void main(){float f=1.-max(dot(normalize(N),normalize(cameraPosition-P)),0.);gl_FragColor=vec4(vec3(.62,1.,.9),pow(f,2.2)*smoothstep(1.,.72,f)*.55);${TAIL}}` })); hero.add(shell); shell.renderOrder = 5;
  // جزيئات أخرى تسبح حوله
  const small = water(44, 32), sm = tint(new THREE.MeshStandardMaterial({ roughness: .3 })), n = 28, near = [V(1.62, -1.02, -.5), V(-1.66, -.98, -.7), V(.35, 1.75, -1)], many = new THREE.InstancedMesh(small, sm, n), rnd = seeded(23), list = []; many.frustumCulled = false; scene.add(many);
  while (list.length < n) { const p = V((rnd() * 2 - 1) * 7, (rnd() * 2 - 1) * 4.6, 1.2 - rnd() * 8.5); if (Math.hypot(p.x, p.y) < 1.75 && p.z > -2.6 || p.z > -1 && Math.hypot(p.x, p.y) < 2.6 || p.x > 1.9 && p.z > -4 || list.some(q => q.p.distanceTo(p) < 1.75) || near.some(q => q.distanceTo(p) < 2)) continue; list.push({ p, a: V(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), s: .15 + rnd() * .25, o: rnd() * TAU, z: .8 + rnd() * .25 }); }
  // روابط هيدروجينية منقّطة إلى جيران ثابتين
  const pair = [[near[0], 2.1], [near[1], -2.3], [near[2], 2.9]].map(([p, r]) => { const m = new THREE.Mesh(small, sm); m.position.copy(p); m.rotation.set(.4, r, r * .8); m.scale.setScalar(.74); hero.add(m); return m; });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe2b0', fog: false }), 21), o = new THREE.Object3D(); dots.frustumCulled = false; hero.add(dots);
  const from = [H1.clone().setLength(BOND + RH + .07), H2.clone().setLength(BOND + RH + .07), V(.1, RO + .08, -.12)];
  const dust = motes(220, [1.4, 6], '#9ff0dc', 30, 3); scene.add(dust); const q = new THREE.Quaternion(), S = V();
  return {
    scene, target: V(0, -.08, 0), aim: V(), fit: 1.2, dist: 6, lift: .06, yaw: .35, dive: .4,
    update(dt, t, cam, px) {
      scene.fog.near = this.dist + .9; scene.fog.far = this.dist + 7.2;                 // البعد يتغير مع مقاس الشاشة، فيبدأ الضباب خلف الجزيء دائمًا
      bg.userData.time.value = shell.material.uniforms.t.value = dust.userData.u.time.value = t; dust.userData.u.px.value = px; bg.position.copy(cam.position);
      const v = 1 + .018 * Math.sin(t * 3.1); hero.children[0].scale.set(v, 1 / v, 1); shell.scale.copy(hero.children[0].scale); hero.position.y = .05 * Math.sin(t * .7);
      list.forEach((m, i) => { o.position.copy(m.p); o.position.y += .22 * Math.sin(t * .3 + m.o); o.position.x += .18 * Math.cos(t * .23 + m.o * 2); o.quaternion.setFromAxisAngle(m.a, t * m.s + m.o); o.scale.setScalar(m.z); o.updateMatrix(); many.setMatrixAt(i, o.matrix); }); many.instanceMatrix.needsUpdate = true;
      pair.forEach((m, i) => { m.rotation.y += dt * .18 * (i - 1.2); const to = m.position.clone().sub(from[i]), len = to.length() - .5; to.normalize(); for (let k = 0; k < 7; k++) { const f = (k + (t * .5) % 1) / 7; o.position.copy(from[i]).addScaledVector(to, f * len); o.quaternion.copy(q); o.scale.copy(S.setScalar(Math.sin(f * Math.PI) ** .5 + .01)); o.updateMatrix(); dots.setMatrixAt(i * 7 + k, o.matrix); } }); dots.instanceMatrix.needsUpdate = true;
    },
    spin(a) { const t = bg.userData.time.value; hero.rotation.set(.12, a + .25 * Math.sin(t * .3), .16 * Math.sin(t * .22)); },
  };
}
