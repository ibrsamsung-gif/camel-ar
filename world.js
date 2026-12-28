// المشهد: صحراء الغروب للعرض ثلاثي الأبعاد، والإضاءة والظل وأدوات القياس لكل الأوضاع
import * as THREE from 'three';
import { Habitat, height, TIME, CLEAR } from './habitat.js?v=27';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
// التموج وميله معًا من حساب واحد، بدل ثلاثة
const SLOPE = `
vec3 vnd(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);float a=h21(i),b=h21(i+vec2(1,0)),c=h21(i+vec2(0,1)),e=h21(i+vec2(1,1)),k=a-b-c+e;return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,d*vec2(b-a+k*u.y,c-a+k*u.x));}
vec2 slope(vec2 p){vec2 q=p*.7,g=vec2(0.);float a=.5,w=0.,m=.7;for(int i=0;i<4;i++){vec3 n=vnd(q);w+=a*n.x;g+=a*m*n.yz;q=q*2.03+7.1;m*=2.03;a*=.5;}return .5*cos(p.x*9.+p.y*3.+w*5.)*(vec2(9.,3.)+5.*g);}`;
const SKY = { lo: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hi: { value: new THREE.Color() } }, WET = { value: 0 }, NIGHT = { value: 0 };   // WET: مشهد تحت الماء   // ألوان الأفق والوسط والأعلى
const DESERT = { sky: [[1, .46, .17], [.52, .13, .12], [.09, .035, .10]], ground: '#d9955a', dunes: 1, fog: '#e08a55', sun: '#ffb877' };
const SUN = new THREE.Vector3(-1.2, .34, .12).normalize();

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, wet: WET, night: NIGHT, t: TIME, ...SKY },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,lo,mid,hi;uniform float wet,night,t;${NOISE}
    void main(){vec3 n=normalize(d);float h=max(n.y,0.);
      vec3 c=mix(lo,mid,smoothstep(0.,.22,h));c=mix(c,hi,smoothstep(.10,.55,h));
      if(wet>.5){float a=atan(n.x,n.z)*7.,ray=pow(vn(vec2(a+t*.12,t*.18))*vn(vec2(a*1.9-t*.1,3.)),1.4);
        c+=vec3(.55,.9,.85)*ray*smoothstep(.02,.6,h)*.8;c+=vec3(.6,.95,.9)*pow(h,5.)*(.7+.6*vn(n.xz*14.+t*.6));gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return;}
      if(night>.5){                                          // قمر ونجوم
        vec3 md=normalize(vec3(-.74,.40,-.62));float m=max(dot(n,md),0.);
        vec2 g=vec2(atan(n.x,n.z)*46.,n.y*52.),q=floor(g);float k=h21(q),b=smoothstep(.09*k+.05,0.,length(fract(g)-.2-.6*vec2(h21(q+3.),h21(q+9.))));
        c+=vec3(.9,.95,1.1)*b*step(.72,k)*smoothstep(.06,.35,h)*(.6+.4*sin(t*1.7+k*60.))*1.3;
        c+=vec3(.55,.62,.8)*(pow(m,60.)*.25+pow(m,900.)*.5);float disc=smoothstep(.99935,.99955,m);
        c=mix(c,vec3(1.25,1.2,1.08)*(.8+.28*fbm(n.xy*60.)),disc);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return;}
      float s=max(dot(n,sun),0.);c+=vec3(1.,.62,.3)*(pow(s,10.)*.16+pow(s,120.)*.45);
      c=mix(c,vec3(1.5,1.2,.85),smoothstep(.9982,.9988,s));
      float band=smoothstep(.02,.12,h)*smoothstep(.5,.15,h);if(band>0.){float cl=fbm(vec2(atan(n.x,n.z)*3.,h*26.));c=mix(c,vec3(1.,.66,.45),smoothstep(.52,.8,cl)*band*.5);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}

function dunes() {
  const g = new THREE.PlaneGeometry(160, 160, 220, 220); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, height(p.getX(i), p.getZ(i)));
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xd9955a, roughness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { wet: WET, t: TIME });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float wet,t;${NOISE}
      float cau(vec2 p){vec2 q=p+.35*vec2(sin(p.y*1.7+t),cos(p.x*1.9-t*.8));float a=abs(sin(q.x*2.1+sin(q.y*1.6+t*.7))),b=abs(sin(q.y*2.3+sin(q.x*1.4-t*.6)));return pow(1.-min(a,b),5.);}   // شبكة الضوء على القاع
      ${SLOPE}`)
      .replace('#include <normal_fragment_maps>', `
        float fd=smoothstep(26.,3.,length(vW.xz-cameraPosition.xz));
        if(fd>.001){vec2 gr=slope(vW.xz)*.02*1.1*fd;vec3 wn=normalize(vec3(-gr.x,1.,-gr.y));
        normal=normalize(normal+(viewMatrix*vec4(wn-vec3(0.,1.,0.),0.)).xyz);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb*=.86+.2*fbm(vW.xz*1.3)+.12*(h21(floor(vW.xz*260.))-.5)*smoothstep(9.,1.,length(vW.xz-cameraPosition.xz));
        if(wet>.5)diffuseColor.rgb*=.75+1.1*cau(vW.xz*1.6)*smoothstep(16.,2.,length(vW.xz-cameraPosition.xz));`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// عشب بعيد عن الأقدام: خصل من ثلاث شفرات تتمايل مع الريح
function grass({ color, tip, n, h, from }, dy) {
  const v = [], up = [];
  for (let b = 0; b < 5; b++) { const a = b * 2.4, x = Math.cos(a) * .06, z = Math.sin(a) * .06, l = .7 + .3 * ((b * 7) % 5) / 4, dx = Math.cos(a + 1) * .012, dz = Math.sin(a + 1) * .012; v.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 3.2, l, z * 3.2); up.push(0, 0, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('up1', new THREE.Float32BufferAttribute(up, 1)); g.computeVertexNormals();
  const t = { value: 0 }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { t, tipC: { value: new THREE.Color(tip) }, lowC: { value: new THREE.Color(color) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float up1;varying float vUp;uniform float t;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp=up1;vec2 at=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);transformed.xz+=up1*vec2(sin(t*1.6+at.x*.7+at.y*.4),cos(t*1.2+at.y*.8))*.09;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;uniform vec3 tipC,lowC;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(lowC*.45,tipC*.8,vUp);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const mesh = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const r = from + (rnd() ** 1.7) * 26, a = rnd() * 6.283, k = h * (.55 + rnd() * .9) * Math.min(1, .35 + (r - from) / (from * .8)); o.position.set(Math.cos(a) * r, height(Math.cos(a) * r, Math.sin(a) * r) * dy, Math.sin(a) * r); o.rotation.y = rnd() * 6; o.scale.set(k * 1.2, k, k * 1.2); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
  mesh.frustumCulled = false; mesh.userData.t = t; return mesh;
}

export function label(text, { size = 44, bg = '#2b1420', fg = '#fff3df' } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), f = `600 ${size}px Alexandria, Tahoma, sans-serif`;
  x.font = f; const w = Math.ceil(x.measureText(text).width) + size * 1.2, h = size * 1.9;
  c.width = w; c.height = h; x.font = f; x.direction = /[؀-ۿ]/.test(text) ? 'rtl' : 'ltr'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, h, h * .32); x.fill();
  x.fillStyle = fg; x.fillText(text, w / 2, h * .54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false }));
  s.userData.aspect = w / h; s.renderOrder = 20; return s;
}

export class World {
  constructor(renderer) {
    this.scene = new THREE.Scene();
    const pm = this.pm = new THREE.PMREMGenerator(renderer);
    // بيئة الغروب
    const e1 = this.duskScene = new THREE.Scene(); e1.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMaterial()));
    const gr = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2), this.duskGround = new THREE.MeshBasicMaterial({ color: 0x9a5a35 })); gr.position.y = -1; e1.add(gr);
    // بيئة غرفة محايدة: سقف مضيء ونافذة
    const e2 = new THREE.Scene(); e2.background = new THREE.Color(.42, .41, .4);
    const box = (w, h, d, x, y, z, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) })); m.position.set(x, y, z); e2.add(m); };
    box(6, .1, 6, 0, 5, 0, 3.2); box(.1, 3, 3, 6, 2, 1, 3.5); box(.1, 3, 5, -6, 1.5, 0, .9); box(20, .1, 20, 0, -3, 0, .28);
    this.envRoom = pm.fromScene(e2, .04).texture;

    this.studio = new THREE.Group();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), skyMaterial());
    this.land = dunes(); this.land.renderOrder = .5; this.sky.renderOrder = .6;   // بعد كل ما يحجبهما، فلا يُحسب ما لا يُرى
    this.studio.add(this.sky, this.land); this.scene.add(this.studio);

    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .02;
    this.fill = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, .5);
    this.scene.add(this.sun, this.sun.target, this.fill);
    this.catcher = new THREE.Mesh(new THREE.CircleGeometry(6, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .42 }));
    this.catcher.receiveShadow = true; this.scene.add(this.catcher);

    this.buildReticle(); this.buildTank(); this.buildSand(); this.buildBubbles(); this.setRuler(null);
    this.setScene(null); this.setStudio(true);
  }

  // المكان في صفحة الاستكشاف: ألوان السماء والأرض وارتفاع التلال والعشب
  setScene(s) {
    s = { ...DESERT, ...s }; WET.value = s.water ? 1 : 0; NIGHT.value = s.night ? 1 : 0; const at = this.at = JSON.stringify(s);
    ['lo', 'mid', 'hi'].forEach((k, i) => { const c = s.sky[i]; Array.isArray(c) ? SKY[k].value.setRGB(...c) : SKY[k].value.set(c); });
    this.land.material.color.set(s.ground); this.land.scale.y = s.dunes; this.fogColor = s.fog; this.sunColor = s.sun; this.duskGround.color.set(s.ground).multiplyScalar(.7);
    this.envDusk?.dispose(); this.envDusk = this.pm.fromScene(this.duskScene, .02).texture;
    if (this.grass) { this.grass.removeFromParent(); this.grass.geometry.dispose(); this.grass.material.dispose(); this.grass.dispose(); this.grass = null; }
    if (s.grass) this.studio.add(this.grass = grass(s.grass, s.dunes));
    this.habitat?.dispose(); this.habitat = s.habitat ? new Habitat(s.habitat, s) : null; if (this.habitat) this.studio.add(this.habitat.group);
    this.power = s.power || 4.2; this.haze = s.haze || [22, 95]; this.bubbles.visible = false;
    if (this.on) this.setStudio(true);
  }

  setStudio(on) {
    this.on = on;
    this.studio.visible = on; this.catcher.visible = !on;
    this.scene.environment = on ? this.envDusk : this.envRoom;
    this.scene.environmentIntensity = on ? 1.15 : .85;
    this.scene.fog = on ? new THREE.Fog(this.fogColor, ...this.haze) : new THREE.Fog(this.fogColor, 1e5, 2e5);   // لا نحذف الضباب في الغرفة بل نبعده: حذفه يعيد بناء كل المواد لحظة ظهور الحيوان
    this.sun.color.set(on ? this.sunColor : 0xfff4e6); this.sun.intensity = on ? this.power : 2.4;
    this.sunDir = on ? new THREE.Vector3(-.8, .62, .55).normalize() : new THREE.Vector3(.35, 1, .45).normalize();
    this.fill.intensity = on ? .35 : .5;
  }

  // دقة الظل: 2048 على الأجهزة السريعة، و1024 حين يبطؤ العرض
  shade(size) { const s = this.sun.shadow; if (s.mapSize.x === size) return; s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }

  // فقاعات تصعد حول الحيوان البحري، على الصفحة وفي الغرفة
  buildBubbles() {
    const n = 46, p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = .25 + .75 * ((i * 37) % n) / n; p[i * 3] = Math.cos(a) * r; p[i * 3 + 2] = Math.sin(a) * r; p[i * 3 + 1] = ((i * 17) % n) / n; s[i] = ((i * 29) % n) / n; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: TIME, px: { value: 1 } },
      vertexShader: `attribute float seed;uniform float t,px;varying float a;void main(){vec3 p=position;float y=fract(p.y+t*(.05+seed*.07));p.y=y*2.;p.x+=sin(t*1.4+seed*30.)*.03;p.z+=cos(t*1.1+seed*50.)*.03;
        vec4 v=modelViewMatrix*vec4(p,1.);a=smoothstep(0.,.12,y)*smoothstep(1.,.8,y);gl_Position=projectionMatrix*v;gl_PointSize=px*(5.+seed*seed*17.)*projectionMatrix[1][1]/max(-v.z,.2);}`,
      fragmentShader: `varying float a;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float k=smoothstep(.5,.46,d)*(.12+.75*smoothstep(.3,.48,d))+smoothstep(.13,.05,length(q-vec2(-.17,-.17)))*.8;if(k*a<.01)discard;gl_FragColor=vec4(.86,1.,1.,k*a*.7);
        #include <colorspace_fragment>
        }` });
    const b = this.bubbles = new THREE.Points(g, m); b.frustumCulled = false; b.renderOrder = 5; b.visible = false; this.scene.add(b);
  }

  follow(root, size, hover = 0) {
    this.bubbles.position.copy(root.position); this.bubbles.visible = WET.value > .5; this.bubbles.material.uniforms.px.value = this.sandU.px.value;
    const r = Math.max(2.6 * Math.max(size, .2), hover * .85), s = this.sun.shadow.camera;
    this.sun.target.position.copy(root.position); this.sun.target.position.y += hover ? hover * .5 : r * .35;
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 8 * Math.max(1, size));
    if (Math.abs(s.right - r) > .02) { s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 16 * Math.max(1, size); s.updateProjectionMatrix(); this.sun.shadow.radius = 5; }
    this.catcher.position.copy(root.position); this.catcher.position.y += .002;
  }

  buildReticle() {
    // أثر الجمل الحقيقي على الأرض: 2.8 × 0.8 م
    const g = this.reticle = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffc266, transparent: true, opacity: .95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    g.add(new THREE.Mesh(new THREE.RingGeometry(.09, .115, 40).rotateX(-Math.PI / 2), m));
    const sh = (w, h, r) => { const s = new THREE.Shape(); s.absellipse(0, 0, w, h, 0, Math.PI * 2); if (r) { const k = new THREE.Path(); k.absellipse(0, 0, w - r, h - r, 0, Math.PI * 2, true); s.holes.push(k); } return new THREE.ShapeGeometry(s, 40).rotateX(-Math.PI / 2); };
    g.add(new THREE.Mesh(sh(.5, 1.4, .02), m));
    const f = m.clone(); f.opacity = .14; g.add(new THREE.Mesh(sh(.48, 1.38), f));
    const a = new THREE.Shape(); a.moveTo(-.12, 0); a.lineTo(.12, 0); a.lineTo(0, .2); const am = new THREE.Mesh(new THREE.ShapeGeometry(a).rotateX(Math.PI / 2), m); am.position.z = 1.5; g.add(am);
    g.visible = false; this.scene.add(g);
  }

  // عصا قياس بارتفاع الحيوان، مقسّمة إلى أرباع المتر
  setRuler(o) {
    if (this.ruler) { this.ruler.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); this.ruler.removeFromParent(); }
    const g = this.ruler = new THREE.Group(); g.visible = false; this.scene.add(g); if (!o) return;
    const a = new THREE.MeshStandardMaterial({ color: 0xfff3df, roughness: .6 }), b = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: .6 }), n = Math.ceil(o.h / .25) + 1;
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .25, .05), i % 2 ? a : b); m.position.y = i * .25 + .125; m.castShadow = true; g.add(m); }
    for (let y = 1; y < o.h; y++) { const l = label(`${y} م`, { bg: '#fff3df', fg: '#2b1420' }); l.scale.set(.11 * l.userData.aspect, .11, 1); l.position.set(0, y, 0); l.center.set(-.25, .5); g.add(l); }
    const line = new THREE.Mesh(new THREE.BoxGeometry(o.reach, .008, .008), new THREE.MeshBasicMaterial({ color: 0xffc266, toneMapped: false })); line.position.set(.025 - o.reach / 2, o.h, 0); g.add(line);
    const t = label(`${o.name} ${o.h.toFixed(2)} م`, { bg: '#ffc266', fg: '#2b1420' }); t.scale.set(.12 * t.userData.aspect, .12, 1); t.position.set(-.2, o.h + .16, 0); g.add(t);
  }

  buildTank() {
    // حوض شفاف يتسع لـ100 لتر فعلًا: 50 × 50 × 40 سم
    const g = this.tank = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .16, roughness: .05, depthWrite: false, side: THREE.DoubleSide });
    const w = new THREE.MeshStandardMaterial({ color: 0x3aa7c4, transparent: true, opacity: .72, roughness: .08 });
    const outer = new THREE.Mesh(new THREE.BoxGeometry(.52, .42, .52), glass); outer.position.y = .21; outer.castShadow = true; outer.renderOrder = 4;
    outer.add(new THREE.LineSegments(new THREE.EdgesGeometry(outer.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 })));
    const water = this.water = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .5).translate(0, .2, 0), w); water.position.y = .01; water.renderOrder = 3;
    const l = label('100 لتر', { bg: '#fff3df', fg: '#2b1420' }); l.scale.set(.13 * l.userData.aspect, .13, 1); l.position.y = .58;
    g.add(outer, water, l); g.visible = false; this.scene.add(g);
  }

  buildSand() {
    const n = 2600, p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 9; p[i * 3 + 1] = Math.random() ** 1.6 * 3; p[i * 3 + 2] = Math.random() * 9; s[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    this.sandU = { t: { value: 0 }, amt: { value: 0 }, c: { value: new THREE.Vector3() }, px: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.sandU, transparent: true, depthWrite: false,
      vertexShader: `attribute float seed;uniform float t,px,amt;uniform vec3 c;varying float a;
        void main(){vec3 p=position;p.x+=t*(4.+seed*4.);p.y+=sin(t*2.+seed*40.)*.18;p.z+=sin(t*1.3+seed*20.)*.5;
        p.xz=mod(p.xz-c.xz,9.)-4.5+c.xz;p.y+=c.y;vec4 v=viewMatrix*vec4(p,1.);
        float edge=length(p.xz-c.xz);a=smoothstep(4.5,3.,edge)*smoothstep(.15,.7,-v.z)*step(seed,amt*1.2);
        float puff=step(.93,seed);a*=mix(.75,.10,puff);
        gl_Position=projectionMatrix*v;gl_PointSize=px*mix(5.+seed*7.,520.,puff)/max(-v.z,.3);}`,
      fragmentShader: `varying float a;uniform float amt;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,.05,d)*a*amt;if(k<.004)discard;gl_FragColor=vec4(.93,.70,.44,k);
        #include <colorspace_fragment>
        }`,
    });
    this.sand = new THREE.Points(g, m); this.sand.frustumCulled = false; this.sand.visible = false; this.sand.renderOrder = 10; this.scene.add(this.sand); this.sandTo = 0;
  }

  // eye: موضع الكاميرا في صفحة الاستكشاف. ما بينها وبين الحيوان من نبات يشفّ
  update(dt, center, eye) {
    TIME.value += dt; CLEAR.value = eye && this.on ? eye.distanceTo(center) : 0; if (this.on) this.habitat?.update(TIME.value, this.sandU.px.value); if (this.grass) this.grass.userData.t.value += dt;
    this.sandU.t.value += dt; this.sandU.amt.value = THREE.MathUtils.damp(this.sandU.amt.value, this.sandTo, 1.8, dt);
    this.sandU.c.value.copy(center); this.sand.visible = this.sandU.amt.value > .01;
  }
}
