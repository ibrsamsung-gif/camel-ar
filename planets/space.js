// الكواكب والشمس والنجوم: البيانات والأسطح والمدارات. كل الأطوال بالمتر.
import * as THREE from 'three';
import { label } from '../world.js?v=5';
import { TRIO, EDGES } from './trio.js?v=10';
import { BODIES, IDS, PLANETS } from './data.js?v=10';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
// مقاس المكان. au: كم مترًا يساوي بُعد الأرض عن الشمس في عرض المسافات، q: حجم الأجسام فيه، size وsizes: حجم عرضي المدارات والأحجام
export const SCALES = {
  table: { name: 'طاولة', au: .025, q: .07, size: .35, sizes: .3, dist: .9 },
  room:  { name: 'غرفة', au: .1, q: .26, size: 1, sizes: 1, dist: 2.1 },
  hall:  { name: 'قاعة', au: 1, q: 1, size: 1.7, sizes: 1, dist: 3.2 },
};
export const metres = m => m >= 1 ? `${m < 10 ? m.toFixed(1) : Math.round(m)} م` : `${m < .1 ? +(m * 100).toFixed(1) : Math.round(m * 100)} سم`;
const KM = .30 / 71492;                                     // في عرض الأحجام: نصف قطر المشتري 30 سم، والباقي بالنسبة نفسها

const START = { moon: 5.4, mercury: 2.3, venus: 4.3, earth: 1.05, mars: 5.6, jupiter: .35, saturn: 2.3, uranus: 5.1, neptune: 3.6 };

// صفّ الأحجام: قوس حول المشاهد من اليمين إلى اليسار، والحواف متباعدة 12 سم
const NEAR = .062;                                          // بُعد القمر عن الأرض في عرض الأحجام، وهو صف للمقارنة لا يدل على المسافات
const ARC = 2.1, spots = {};
{ let x = 0, last = 0; for (const id of PLANETS) { const r = BODIES[id].km * KM * (id === 'saturn' ? 2.05 : 1); if (last) x += last + r + .12; spots[id] = x; last = r; } const mid = x / 2; for (const id of PLANETS) spots[id] = (mid - spots[id]) / ARC; }

/* ---------- المظلِّلات ---------- */
const TAIL = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
const N3 = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.07+3.1;a*=.5;}return s;}`;
const VERT = `varying vec2 vUv;varying vec3 vN,vP,vO;void main(){vUv=uv;vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const PLANET = `varying vec2 vUv;varying vec3 vN,vP,vO;
uniform sampler2D map,hmap,xmap,ring;uniform vec3 L,C,ringN,eye;uniform vec4 air;uniform float R,relief,fill,dim,cloud,time;uniform mat3 rot;
#ifdef SHADE
uniform vec4 occ;uniform vec2 edge;uniform float copper;
#endif
void main(){
  vec3 n=normalize(vN),v=normalize(eye-vP);vec3 tex=texture2D(map,vUv).rgb;vec3 N=n;
  #ifdef RELIEF
    vec2 e=vec2(1./2048.,1./1024.);float hu=texture2D(hmap,vUv+vec2(e.x,0.)).r-texture2D(hmap,vUv-vec2(e.x,0.)).r,hv=texture2D(hmap,vUv+vec2(0.,e.y)).r-texture2D(hmap,vUv-vec2(0.,e.y)).r;
    vec3 on=normalize(vO),T=cross(vec3(0.,1.,0.),on);float c=max(length(T),.12);T=normalize(T+vec3(1e-5));vec3 B=cross(on,T);
    N=normalize(rot*normalize(on-relief*2.2*(T*hu/c+B*hv)));
  #endif
  float nl=dot(n,L),d=max(dot(N,L),0.)*smoothstep(-.02,.1,nl),night=0.;vec3 add=vec3(0.);
  #ifdef EARTH
    vec3 x=texture2D(xmap,vUv).rgb;float cl=texture2D(xmap,vUv+vec2(cloud,0.)).g;cl=smoothstep(.12,.95,cl);
    float sh=smoothstep(.12,.95,texture2D(xmap,vUv+vec2(cloud+.0025,.0015)).g);
    tex*=1.-.35*sh*(1.-cl);
    vec3 hv2=normalize(L+v);add+=vec3(1.,.93,.8)*pow(max(dot(n,hv2),0.),90.)*x.b*(1.-cl)*.2*smoothstep(0.,.2,nl);
    tex=mix(tex,vec3(.96),cl*.93);
    night=smoothstep(.06,-.16,nl);add+=vec3(1.,.66,.3)*x.r*night*(1.-cl*.75)*2.1;
  #endif
  #ifdef RINGED
    vec3 p=(vP-C)/R;float dn=dot(L,ringN);float t=-dot(p,ringN)/(abs(dn)<.001?.001:dn);
    if(t>0.){float q=length(p+t*L);float o=texture2D(ring,vec2((q-1.1100)/1.2227,.5)).a*step(1.11,q)*step(q,2.332);d*=1.-.82*o;}
  #endif
  #ifdef SHADE
    // ظل الجسم الحاجب: كسوف على الأرض، وخسوف نحاسي على القمر
    if(occ.w>0.){vec3 o=occ.xyz-vP;float t=dot(o,L);if(t>0.){float q=length(o-L*t)/occ.w,s=smoothstep(edge.x,edge.y,q);add+=tex*vec3(.62,.15,.06)*copper*(1.-s)*max(nl,0.);d*=s;add*=mix(1.,s,1.-copper);}}
  #endif
  float nv=max(dot(n,v),0.);
  vec3 col=tex*(pow(d,.9)*1.5+fill*(.25+.75*nv)+.012);
  float rim=pow(1.-nv,2.6);col=mix(col,air.rgb*(max(nl+.25,0.)*1.1+fill*.35),clamp(rim*air.a*.8,0.,.9));
  gl_FragColor=vec4((col+add)*dim,1.);${TAIL}
}`;
const HALO = `varying vec2 vUv;varying vec3 vN,vP,vO;uniform vec3 L,eye;uniform vec4 air;uniform float dim,fill;
void main(){vec3 n=normalize(vN),v=normalize(eye-vP);float k=clamp(-dot(n,v)*2.6,0.,1.);k=k*k*k;float day=smoothstep(-.35,.5,dot(n,L))+fill*.4;gl_FragColor=vec4(air.rgb,k*air.a*.75*day*dim);${TAIL}}`;
const RING = `varying vec2 vUv;varying vec3 vN,vP,vO;uniform sampler2D ring;uniform vec3 L,C,ringN,eye;uniform float R,dim,fill;
void main(){vec3 p=(vP-C)/R;float q=length(p);vec4 t=texture2D(ring,vec2((q-1.1100)/1.2227,.5));
  float b=dot(p,L),m=length(p-b*L);float sh=b<0.?smoothstep(.985,1.03,m):1.;
  float same=dot(L,ringN)*dot(eye-C,ringN)>0.?1.:.42;
  gl_FragColor=vec4(t.rgb*(sh*same*1.15+fill*.5+.02)*dim,t.a*.96);${TAIL}}`;
// نسيج الشمس ودرب التبانة يُرسمان مرة واحدة عند التحميل، فلا يثقلان الهاتف في كل إطار
const BAKE_V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', DIR = 'vec3 dir(){float a=vUv.x*6.2831853,b=(1.-vUv.y)*3.14159265;return vec3(-cos(a)*sin(b),cos(b),sin(a)*sin(b));}';
const SUN_BAKE = `varying vec2 vUv;${N3}${DIR}
float heat(vec3 o,float t){vec3 q=o*3.6+vec3(0.,t,0.);float w=fb(q+fb(q*1.7-t)*1.6),g=fb(o*22.+w*2.4+t*2.),f=1.-abs(2.*fb(o*8.+w*1.5-t)-1.);return w*.72+g*.34+pow(f,7.)*.16;}
void main(){vec3 o=dir();gl_FragColor=vec4(heat(o,0.),heat(o,3.7),0.,1.);}`;
const SKY_BAKE = `varying vec2 vUv;uniform vec3 ng,gc;${N3}${DIR}
void main(){vec3 d=dir();float b=dot(d,ng),c=max(dot(d,gc),0.),w=.13+.12*c*c,m=exp(-b*b/(w*w)),t=fb(d*5.),dust=fb(d*9.+4.),lane=smoothstep(.62,.36,dust+.22*exp(-b*b/.003)-.05);
  vec3 mw=mix(vec3(.20,.13,.14),vec3(.46,.30,.17),c*c)*m*(.35+t)*mix(.35,1.,lane)*(.5+c);gl_FragColor=vec4(sqrt(mw*.8),1.);}`;
const SUN = `varying vec2 vUv;varying vec3 vN,vP,vO;uniform sampler2D map;uniform vec3 eye;uniform float time,dim;
void main(){vec3 n=normalize(vN),v=normalize(eye-vP);float s=sin(time*.23)*.5+.5;vec2 wob=vec2(sin(vO.y*9.+time*.31),cos(vO.x*8.+time*.27))*.0025;
  vec4 a=texture2D(map,vUv+wob),b=texture2D(map,vUv-wob*1.4);float h=mix(a.r,b.g,smoothstep(.1,.9,s));h=(h-.5)*(1.+.45*sin(s*3.14159))+.5;
  vec3 c=mix(vec3(.55,.05,.0),vec3(1.,.27,.012),smoothstep(.30,.56,h));c=mix(c,vec3(1.,.62,.13),smoothstep(.54,.80,h));
  float nv=max(dot(n,v),0.);c*=.72+.62*pow(nv,.6);c+=vec3(1.,.42,.08)*pow(1.-nv,3.)*.75;
  gl_FragColor=vec4(c*1.12*mix(1.,dim,.55),1.);${TAIL}}`;
const ORBIT_V = `attribute float ang,side;uniform float rad,wide;uniform vec3 eye;varying float a,far;
void main(){vec3 p=vec3(cos(ang),0.,-sin(ang))*rad,t=vec3(-sin(ang),0.,-cos(ang));vec4 w=modelMatrix*vec4(p,1.);vec3 T=normalize(mat3(modelMatrix)*t),to=eye-w.xyz;float d=length(to);
 w.xyz+=normalize(cross(T,to))*side*wide*d;a=ang;far=d;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ORBIT_F = `varying float a,far;uniform float phase,alpha;uniform vec3 color;void main(){float k=fract((phase-a)/6.2831853);float tail=pow(1.-k,5.);gl_FragColor=vec4(mix(color,vec3(1.),tail*.4),alpha*(.26+.74*tail)*smoothstep(.12,.5,far));${TAIL}}`;

function bake(renderer, fragmentShader, uniforms, w) {
  const rt = new THREE.WebGLRenderTarget(w, w / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.anisotropy = 4;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: BAKE_V, fragmentShader, uniforms, depthTest: false })); q.frustumCulled = false;
  renderer.setRenderTarget(rt); renderer.render(q, new THREE.Camera()); renderer.setRenderTarget(null); q.geometry.dispose(); q.material.dispose(); return rt.texture;
}
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let i = 0; i <= 24; i++) { const r = i / 24; g.addColorStop(r, `rgba(255,255,255,${(Math.pow(1 - r, 2.6) * (1 - r)).toFixed(4)})`); } x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
// ضوء مضاف فوق صورة الكاميرا: لا نغيّر الشفافية كي لا تسودّ الغرفة خلفه
const LIGHT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const glow = (color, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, toneMapped: false, ...LIGHT })); s.userData.o = opacity; return s; };

const loader = new THREE.TextureLoader(), url = f => `planets/img/${f}?v=1`;
const tex = (f, srgb) => loader.loadAsync(url(f)).then(t => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });

const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k), D = THREE.MathUtils.damp;

// لوحة بسطرين: الاسم، وتحته بعده الحقيقي عن الشمس
function plate(name, sub) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), a = '600 44px Alexandria, Tahoma, sans-serif', b = '500 32px Alexandria, Tahoma, sans-serif';
  x.font = a; let w = x.measureText(name).width; x.font = b; w = Math.ceil(Math.max(w, x.measureText(sub).width) + 40); c.width = w; c.height = 128;
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2b1420'; x.beginPath(); x.roundRect(0, 0, w, 128, 27); x.fill(); x.fillStyle = '#fff3df'; x.font = a; x.fillText(name, w / 2, 42); x.fillStyle = '#ffc266'; x.font = b; x.fillText(sub, w / 2, 94);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false })); s.userData = { aspect: w / 128, tall: 128 / 84 }; s.renderOrder = 20; return s;
}

class Body {
  constructor(id, sp, t) {
    Object.assign(this, { id, ...BODIES[id], sp, f: 0, focusTo: 0, spin: Math.random() * 6, dimmed: 1, r: .001, rFrom: .001, from: V(), local: V(), world: V(), radius: .001, turnBy: 0, tip: 0 });
    this.angle = START[id] || 0; this.root = new THREE.Group(); this.axis = new THREE.Group(); this.axis.rotation.z = -THREE.MathUtils.degToRad(this.tilt); this.root.add(this.axis);
    const u = this.u = { L: { value: V(0, 1, 0) }, C: { value: V() }, eye: sp.eye, R: { value: 1 }, fill: { value: .3 }, dim: { value: 1 }, time: sp.time, air: { value: new THREE.Vector4(...(this.air || [0, 0, 0, 0])) }, rot: { value: new THREE.Matrix3() } };
    const geo = sp.sphere;
    if (id === 'sun') {
      u.map = { value: bake(sp.renderer, SUN_BAKE, {}, 2048) }; this.ball = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SUN, uniforms: u }));
      this.glows = [glow(0xffb45a, .95), glow(0xff7a22, .5)]; this.root.add(...this.glows);
    } else {
      const defines = {}; Object.assign(u, { map: { value: t[id] }, relief: { value: this.relief || 0 } });
      if (this.relief) { defines.RELIEF = 1; u.hmap = { value: t[id + '_h'] }; }
      if (id === 'earth') { defines.EARTH = 1; u.xmap = { value: t.earth_x }; u.cloud = { value: 0 }; }
      if (EDGES[id]) { defines.SHADE = 1; u.occ = { value: new THREE.Vector4() }; u.edge = { value: new THREE.Vector2(...EDGES[id]) }; u.copper = { value: id === 'moon' ? 1 : 0 }; }
      if (id === 'saturn') { defines.RINGED = 1; u.ring = { value: t.ring }; u.ringN = { value: V(0, 1, 0) }; }
      this.ball = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: PLANET, uniforms: u, defines }));
      if (this.air) { const h = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HALO, uniforms: u, side: THREE.BackSide, ...LIGHT })); h.scale.setScalar(1.045 + .02 * this.air[3]); this.axis.add(h); }
      if (id === 'saturn') {
        const g = new THREE.RingGeometry(1.11, 2.332, 180, 1).rotateX(-Math.PI / 2);
        this.ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: RING, uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false })); this.axis.add(this.ring);
      }
      if (!this.of) { this.beacon = glow(id === 'mars' ? 0xffa070 : /ura|nep/.test(id) ? 0x9fd4ff : 0xffe2b0, .0); sp.scene.add(this.beacon); }
    }
    this.axis.add(this.ball); sp.scene.add(this.root);
    this.tag = label(this.name, { size: 44 }); this.tag.center.set(.5, this.of ? 1 : 0); sp.scene.add(this.tag); this.ta = 0;
    this.measure();
  }
  measure() {                                               // الاسم مع متوسط البعد الحقيقي عن الشمس
    if (!this.au) return;
    this.far = plate(this.name, `${Math.round(this.au * 149.6).toLocaleString('en')} مليون كم`); this.far.center.set(.5, 0); this.far.visible = false; this.sp.scene.add(this.far);
  }
  goal(view, out) {
    const s = this.sp;
    if (view === 'trio') { const T = TRIO[this.id]; if (this.of) s.lab.moonAt(out.p); else out.p.set((T || TRIO.sun).x, 0, 0); return T ? T.r : 1e-4; }
    if (this.of) {
      const e = s.bodies[this.of]; e.goal(view, out);
      if (view === 'sizes') { const a = spots[this.of] - NEAR / ARC; out.p.set(Math.sin(a) * ARC, 0, -Math.cos(a) * ARC); return this.km * KM; }
      if (view === 'distances') return 1e-4;
      out.p.x += Math.cos(this.angle) * this.o; out.p.z -= Math.sin(this.angle) * this.o; return this.s * s.boost;
    }
    if (view === 'sizes') {
      if (this.id === 'sun') { out.p.set(0, s.floorLocal() + this.km * KM, -(ARC + 2.7 + this.km * KM)); return this.km * KM; }
      const a = spots[this.id]; out.p.set(Math.sin(a) * ARC, 0, -Math.cos(a) * ARC); return this.km * KM;
    }
    if (view === 'distances') { const a = -this.fan * Math.PI / 180; const d = this.au * s.sc.au; out.p.set(Math.sin(a) * d, 0, -Math.cos(a) * d); return s.sc.q * ({ sun: .11, jupiter: .1, saturn: .075, uranus: .07, neptune: .07 }[this.id] || .035); }
    out.p.set(Math.cos(this.angle) * this.o, 0, -Math.sin(this.angle) * this.o); return this.s * (this.id === 'sun' ? 1 : s.boost);
  }
}

const X = V(1, 0, 0), Y = V(0, 1, 0), Q = new THREE.Quaternion();
export class Space {
  constructor(renderer) {
    this.renderer = renderer; this.scene = new THREE.Scene(); this.eye = { value: V() }; this.time = { value: 0 }; this.sphere = new THREE.SphereGeometry(1, 96, 64);
    // sys: موضع المجموعة في الغرفة ودورانها وحجمها
    this.sys = new THREE.Group(); this.scene.add(this.sys); this.sc = SCALES.hall; this.arc = ARC; this.size = this.sizeTo = 1; this.yaw = this.tilt = this.spin = 0; this.floor = -1.2; this.view = 'orbits'; this.k = 1; this.boost = 1; this.grow = 1; this.dark = this.darkTo = 1; this.starry = 1; this.focus = null; this.spot = V(); this.focusLight = V(0, .4, 1); this.focusR = .16; this.speed = 1; this.bodies = {}; this.named = true;
  }
  // الاتجاه: نحو المشاهد (yaw)، ثم ميل القرص (tilt، و90° يجعله على الحائط)، ثم دورانه حول نفسه (spin)
  orient() { this.sys.quaternion.setFromAxisAngle(Y, this.yaw).multiply(Q.setFromAxisAngle(X, this.tilt)).multiply(Q.setFromAxisAngle(Y, this.spin)); }
  // ما لا يصح رسمه لا يُرسم: القمر في عرض المسافات يبعد عن الأرض أقل من 3 ملم بمقياس القاعة، أي داخل كرتها
  absent(id) { return this.view === 'trio' ? !TRIO[id] : this.view === 'distances' && !!BODIES[id].of; }
  setScale(k) { this.sc = SCALES[k]; }
  floorLocal() { return (this.floor - this.sys.position.y) / this.size; }
  async load(onProgress) {
    const names = [...PLANETS.map(p => [p, p + '.jpg', 1]), ['moon', 'moon.jpg', 1], ['earth_x', 'earth_x.jpg'], ['ring', 'ring.png', 1], ...['earth', 'mars', 'mercury', 'moon'].map(p => [p + '_h', p + '_h.jpg'])], t = {}; let n = 0;
    const stars = fetch(url('stars.bin')).then(r => r.arrayBuffer());
    await Promise.all(names.map(([k, f, s]) => tex(f, s).then(x => { t[k] = x; onProgress(++n / names.length); }))); t.ring.wrapS = THREE.ClampToEdgeWrapping; this.t = t;
    for (const id of IDS) this.bodies[id] = new Body(id, this, t);
    this.buildOrbits(); this.buildSky(await stars); this.buildFloor(); this.buildRocks(); this.scatter();
  }
  buildOrbits() {
    const N = 256, ang = [], side = [], pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (const s of [-1, 1]) { ang.push(i / N * TAU); side.push(s); pos.push(0, 0, 0); }
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ang', new THREE.Float32BufferAttribute(ang, 1)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx);
    for (const id of [...PLANETS, 'moon']) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ORBIT_V, fragmentShader: ORBIT_F, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { rad: { value: 1 }, wide: { value: .0011 }, phase: { value: 0 }, alpha: { value: 0 }, eye: this.eye, color: { value: new THREE.Color(0xffc98a) } } }));
      m.frustumCulled = false; m.renderOrder = -2; this.sys.add(m); this.bodies[id].orbit = m;
    }
  }
  buildSky(buf) {
    const d = new Int16Array(buf), n = d.length / 4, pos = new Float32Array(n * 3), dat = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { pos.set([d[i * 4] / 32000 * 90, d[i * 4 + 1] / 32000 * 90, d[i * 4 + 2] / 32000 * 90], i * 3); dat.set([(d[i * 4 + 3] >> 5) / 100 - 2, (d[i * 4 + 3] & 31) / 31], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 2));
    this.sky = new THREE.Group(); this.sky.rotation.set(1.05, .4, .2); this.scene.add(this.sky);
    // درب التبانة على مستوى المجرة الحقيقي بين النجوم، مرسوم برمجيًا
    const ng = V(-.8677, .4560, .1981), gc = V(-.0548, -.4839, .8734);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(95, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { dark: { value: 1 }, band: { value: 1 }, map: { value: bake(this.renderer, SKY_BAKE, { ng: { value: ng }, gc: { value: gc } }, 1024) } },
      vertexShader: 'varying vec3 o;varying vec2 vUv;void main(){o=position;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 o;varying vec2 vUv;uniform float dark,band;uniform sampler2D map;
      void main(){vec3 m=texture2D(map,vUv).rgb;vec3 base=mix(vec3(.0075,.0035,.006),vec3(.003,.0025,.007),smoothstep(-.6,.7,normalize(o).y));float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
        gl_FragColor=vec4(base+m*m*.21*band,dark);${TAIL}
        gl_FragColor.rgb+=g/200.;}` })); this.dome.renderOrder = -20; this.dome.frustumCulled = false;
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { a: { value: 1 }, px: { value: 1 }, time: this.time },
      vertexShader: `attribute vec2 dat;uniform float px,time,a;varying vec4 c;void main(){float b=pow(2.512,-(dat.x-2.2)*.55);float tw=1.+.18*sin(time*(1.5+fract(dat.y*91.)*3.)+position.x*7.);
        c=vec4(mix(vec3(.72,.82,1.),vec3(1.,.72,.45),smoothstep(.12,.75,dat.y)),clamp(b*1.4*tw,.14,1.)*a);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(1.5+b*1.7,1.6,6.)*px;}`,
      fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.15,r));}' })); this.stars.renderOrder = -19; this.stars.frustumCulled = false;
    this.sky.add(this.dome, this.stars);
  }
  buildFloor() {                                            // دفء الشمس على أرض الغرفة
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff9a45, opacity: 0, toneMapped: false, ...LIGHT })); this.pool.renderOrder = -3; this.scene.add(this.pool);
  }
  buildRocks() {                                            // حزام الكويكبات بين المريخ والمشتري
    const n = 700, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xb79a80, transparent: true }), n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = .705 + (Math.random() + Math.random() - 1) * .035, s = .0009 + Math.random() ** 4 * .0028; o.position.set(Math.cos(a) * r, (Math.random() + Math.random() - 1) * .014, Math.sin(a) * r); o.rotation.set(a * 9, a * 5, 0); o.scale.set(s, s * .7, s * 1.2); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(.5 + Math.random() * .6)); }
    this.rocks = m; m.frustumCulled = false; this.sys.add(m);
  }
  scatter() { for (const b of Object.values(this.bodies)) { b.from.set(0, 0, 0); b.rFrom = .001; } this.k = 0; }      // تخرج الكواكب من الشمس
  setView(v) { if (v === this.view && this.k >= 1) return; for (const b of Object.values(this.bodies)) { b.from.copy(b.local); b.rFrom = b.r; } this.view = v; this.k = 0; }
  // نأخذ مواضع الكواكب الحالية في الغرفة قبل نقل المجموعة، فتطير منها إلى مواضعها الجديدة
  moveTo(p, yaw, v, { tilt = 0, spin = 0, size = 1 } = {}) {
    const w = {}; for (const id of IDS) w[id] = this.bodies[id].local.clone().applyMatrix4(this.sys.matrixWorld), w[id].r = this.bodies[id].r * this.size;
    this.sys.position.copy(p); Object.assign(this, { yaw, tilt, spin }); this.orient(); this.size = this.sizeTo = size; this.sys.scale.setScalar(size); this.sys.updateMatrixWorld(true); const inv = this.sys.matrixWorld.clone().invert();
    this.view = v; for (const id of IDS) { const b = this.bodies[id]; b.from.copy(w[id]).applyMatrix4(inv); b.rFrom = w[id].r / size; } this.k = 0;
  }
  // الدقة العالية للكوكب القريب وحده، حفاظًا على ذاكرة الهاتف
  async sharpen(id) {
    if (this.sharp === id) return; const old = this.sharp; this.sharp = id;
    if (old && old !== 'sun') { const u = this.bodies[old].u; for (const [k, base] of [['map', old], ['xmap', 'earth_x']]) if (u[k]?.value.userData.hi) { u[k].value.dispose(); u[k].value = this.t[base]; } }
    if (!id || id === 'sun') return;
    try {
      const got = await Promise.all([tex(`${id}_hi.jpg`, 1), id === 'earth' ? tex('earth_x_hi.jpg') : null]);
      if (this.sharp !== id) return got.forEach(t => t?.dispose()); const u = this.bodies[id].u;
      got.forEach((t, i) => { if (!t) return; t.userData.hi = true; this.renderer.initTexture(t); u[i ? 'xmap' : 'map'].value = t; });
    } catch (e) { console.warn('hi', id, e); }
  }
  setFocus(id, spot, light, r) { this.focus = id; if (id) { this.spot.copy(spot); this.focusLight.copy(light).normalize(); this.focusR = r; const b = this.bodies[id]; b.turnBy = b.tip = 0;
    if (b.of) { const d = this.eye.value.clone().sub(spot).applyQuaternion(this.sys.quaternion.clone().invert()); b.turnBy = Math.atan2(-d.z, d.x) - b.angle - Math.PI; }      // يقترب بوجهه الذي نراه من الأرض
    this.sharpen(id); } else this.sharpen(null); }

  update(dt, camera, tagOf) {
    const eye = this.eye.value.setFromMatrixPosition(camera.matrixWorld); this.time.value += dt; const calm = this.calm;
    this.k = Math.min(1, this.k + dt / (calm ? .01 : 1.9)); this.size = D(this.size, this.sizeTo, 8, dt); this.orient(); this.sys.scale.setScalar(this.size); this.sys.updateMatrixWorld(true);
    const v = this.view, foc = this.focus ? 1 : 0, out = { p: V() }, view = 2 / camera.projectionMatrix.elements[5], half = camera.projectionMatrix.elements[5];
    this.lab?.update(dt, v === 'trio');
    const sunW = V().setFromMatrixPosition(this.sys.matrixWorld), quat = this.sys.quaternion;
    this.dark = D(this.dark, this.darkTo, 3, dt); this.dome.material.uniforms.dark.value = this.dark; this.dome.material.uniforms.band.value = this.starry; this.stars.material.uniforms.a.value = Math.min(1, this.dark * 1.15) * this.starry; this.stars.material.uniforms.px.value = this.renderer.getPixelRatio() * .8;
    this.sky.position.copy(eye); this.sky.visible = this.dark > .01;
    IDS.forEach((id, i) => {
      const b = this.bodies[id], isSun = id === 'sun';
      if (b.year) b.angle += dt * this.speed * (foc ? .25 : 1) * TAU / 40 * (365.2 / b.year);
      if (b.of && v !== 'trio') b.angle += dt * (this.focus === id ? .04 : .42);                                             // أبطأ من الحقيقة كي تتبعه العين
      // سنة الأرض أربعون ثانية، والنسب بين الكواكب صحيحة
      const trio = v === 'trio', away = this.absent(id); if (trio && id === 'earth') { b.spin = this.lab.spin; b.turnBy = 0; } if (trio && b.of) { b.angle = this.lab.moon + Math.PI; b.turnBy = 0; }
      const R = b.goal(v, out), e = ease((this.k * 1.9 - i * .06) / 1.3); b.local.lerpVectors(b.from, out.p, e); b.r = THREE.MathUtils.lerp(b.rFrom, R, e);
      if (this.k < 1 && !isSun) b.local.y += Math.sin(e * Math.PI) * .12;
      b.f = D(b.f, this.focus === id ? 1 : 0, 4.2, dt); if (b.f < .002) b.f = 0; const f = ease(b.f);
      b.world.copy(b.local).applyMatrix4(this.sys.matrixWorld); b.radius = b.r * this.size;
      if (b.of) { const e = this.bodies[b.of], g = ease(e.f), d = e.radius * 2.05; if (g) { b.world.lerp(V(Math.cos(b.angle) * d, 0, -Math.sin(b.angle) * d).applyQuaternion(quat).add(e.world), g); b.radius = THREE.MathUtils.lerp(b.radius, e.radius * .2725, g); } }      // يصحب الأرض حين تقترب
      b.world.lerp(this.spot, f); b.radius = THREE.MathUtils.lerp(b.radius, this.focusR, f);
      b.root.position.copy(b.world); b.root.scale.setScalar(Math.max(b.radius, 1e-4)); b.root.quaternion.copy(quat);
      if (b.tip || b.f) b.root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(b.tipAxis || V(1, 0, 0), b.tip * f));
      if (!trio || (id !== 'earth' && !b.of)) b.spin += dt * .16 * b.turn * (calm ? .3 : 1); b.ball.rotation.y = (b.of ? b.angle + Math.PI : b.spin) + b.turnBy;                                  // للقمر وجه واحد نحو الأرض دائمًا
      b.root.updateMatrixWorld(true); b.dimmed = D(b.dimmed, foc && this.focus !== id && this.focus !== b.of ? .16 : 1, 4, dt);
      const u = b.u; u.dim.value = b.dimmed; u.C.value.copy(b.world); u.R.value = b.radius; u.rot.value.setFromMatrix4(b.ball.matrixWorld);
      if (isSun) { b.glows[0].scale.setScalar(5.2); b.glows[1].scale.setScalar(v === 'sizes' ? 4.2 : 9); for (const s of b.glows) s.material.opacity = s.userData.o * b.dimmed * (v === 'sizes' && f < .5 ? .55 : 1); }
      else {
        const toSun = sunW.clone().sub(b.world).normalize(), toEye = eye.clone().sub(b.world).normalize();
        if (v === 'sizes') toSun.copy(toEye).multiplyScalar(.75).add(V(0, .55, 0)).add(V(1, 0, 0).applyQuaternion(quat).multiplyScalar(.75)).normalize();
        if (trio) toSun.copy(this.lab.light);
        if (u.occ) { const o = this.bodies[id === 'earth' ? 'moon' : 'earth']; if (trio && this.k >= 1) u.occ.value.set(o.world.x, o.world.y, o.world.z, o.radius); else u.occ.value.w = 0; }
        u.L.value.copy(toSun).lerp(this.focusLight, f).normalize(); u.fill.value = THREE.MathUtils.lerp(v === 'sizes' ? .10 : trio ? .05 : .42, .05, f);
        // المدار
        const o = b.orbit.material.uniforms, want = trio ? (b.of ? TRIO.moon.d : .5) : v === 'orbits' ? b.o : b.of ? NEAR : b.au * this.sc.au; b.ringR = b.ringR ? D(b.ringR, want, 4, dt) : want;
        o.rad.value = b.ringR; if (b.of) { b.orbit.rotation.z = trio ? -TRIO.incline * this.lab.tilt : 0; b.orbit.position.x = this.bodies[b.of].local.x; b.orbit.position.z = this.bodies[b.of].local.z; } o.phase.value = v === 'orbits' || b.of ? b.angle : Math.atan2(-b.local.z, b.local.x) + .0001; b.orbit.position.y = v === 'distances' && !b.of ? D(b.orbit.position.y, this.floorLocal() + .01, 4, dt) : D(b.orbit.position.y, 0, 5, dt);
        o.alpha.value = D(o.alpha.value, v === 'sizes' || away || (trio && id === 'earth') || (b.of && foc) ? 0 : (foc ? .12 : v === 'orbits' ? .62 : .8) , 4, dt); o.wide.value = v === 'distances' ? .0024 : .0013; b.orbit.visible = o.alpha.value > .01;
        // نقطة ضوء كي تُرى الكواكب البعيدة
        const dist = eye.distanceTo(b.world), small = b.radius / dist * half; if (b.beacon) { b.beacon.position.copy(b.world); b.beacon.material.opacity = D(b.beacon.material.opacity, v === 'distances' && !foc ? THREE.MathUtils.smoothstep(.03 - small, 0, .02) * .9 : 0, 5, dt); b.beacon.scale.setScalar(dist * view * .055); b.beacon.visible = b.beacon.material.opacity > .01; }
        if (id === 'saturn') u.ringN.value.set(0, 1, 0).applyQuaternion(b.axis.getWorldQuaternion(new THREE.Quaternion()));
        if (id === 'earth') { u.cloud.value -= dt * .0011; }
      }
      // الاسم فوق الكوكب، بحجم ثابت على الشاشة
      const on = this.named && !away && !foc && !(b.of && eye.distanceTo(b.world) > 6) && !(v === 'distances' && b.au * this.sc.au / eye.distanceTo(b.world) < (b.au ? .05 : 0)) && this.k > .75 && !this.quiz, far = v === 'distances' && b.far; b.ta = D(b.ta, on ? 1 : 0, 6, dt);
      for (const [t, use] of [[b.tag, !far], [b.far, !!far]]) { if (!t) continue; t.visible = use && b.ta > .02; if (!t.visible) continue; const d = eye.distanceTo(b.world), h = d * view * .03 * (t.userData.tall || 1); t.position.copy(b.world); if (b.of) t.position.y -= b.radius + h * .3; else t.position.y += b.radius * (id === 'saturn' ? 1.35 : 1.12) + h * .35; if (((far && d > 3) || (v === 'sizes' && i < 6)) && !b.of) t.position.y += h * 1.2 * ((i > 3 ? i - 1 : i) % 2); t.scale.set(h * t.userData.aspect, h, 1); t.material.opacity = b.ta * (v === 'sizes' && isSun ? 0 : .92); }
    });
    this.rocks.rotation.y += dt * .035; this.rocks.material.opacity = D(this.rocks.material.opacity, v === 'orbits' ? (foc ? .15 : .9) * ease(this.k * 2 - 1) : 0, 6, dt); this.rocks.visible = this.rocks.material.opacity > .02;
    const low = THREE.MathUtils.clamp(1.4 - (sunW.y - this.floor) * .5, 0, 1) * (1 - .8 * Math.abs(Math.sin(this.tilt)));      // يخفت كلما ارتفعت المجموعة
    this.pool.visible = this.warm > 0; if (this.pool.visible) { this.pool.position.set(sunW.x, this.floor + .005, sunW.z); this.pool.scale.setScalar(1.5 * this.size); this.pool.material.opacity = D(this.pool.material.opacity, v === 'sizes' ? 0 : (foc ? .1 : .34) * this.warm * low, 3, dt); }
  }
}
