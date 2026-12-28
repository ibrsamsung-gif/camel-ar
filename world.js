// المشهد: صحراء الغروب للعرض ثلاثي الأبعاد، والإضاءة والظل وأدوات القياس لكل الأوضاع
import * as THREE from 'three';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const SUN = new THREE.Vector3(-1.2, .34, .12).normalize();

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;${NOISE}
    void main(){vec3 n=normalize(d);float h=max(n.y,0.);
      vec3 lo=vec3(1.0,.46,.17),mid=vec3(.52,.13,.12),hi=vec3(.09,.035,.10);
      vec3 c=mix(lo,mid,smoothstep(0.,.22,h));c=mix(c,hi,smoothstep(.10,.55,h));
      float s=max(dot(n,sun),0.);c+=vec3(1.,.62,.3)*(pow(s,10.)*.16+pow(s,120.)*.45);
      c=mix(c,vec3(1.5,1.2,.85),smoothstep(.9982,.9988,s));
      float cl=fbm(vec2(atan(n.x,n.z)*3.,h*26.));c=mix(c,vec3(1.,.66,.45),smoothstep(.52,.8,cl)*smoothstep(.02,.12,h)*smoothstep(.5,.15,h)*.5);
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
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), k = THREE.MathUtils.smoothstep(r, 7, 40);
    const a = Math.sin(x * .09 + Math.sin(z * .05) * 1.6), b = Math.sin(z * .11 + x * .04 + 1);
    p.setY(i, k * ((1 - Math.abs(a)) * 4.2 + b * 1.6 - .6) + Math.sin(x * .7 + z * .3) * .015);
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xd9955a, roughness: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${NOISE}
      float rip(vec2 p){float w=fbm(p*.7)*5.;return sin(p.x*9.+p.y*3.+w)*.5+.5;}`)
      .replace('#include <normal_fragment_maps>', `
        float fd=smoothstep(26.,3.,length(vW.xz-cameraPosition.xz));vec2 e=vec2(.02,0.);
        float r0=rip(vW.xz),gx=rip(vW.xz+e.xy)-r0,gz=rip(vW.xz+e.yx)-r0;
        vec3 wn=normalize(vec3(-gx*1.1*fd,1.,-gz*1.1*fd));
        normal=normalize(normal+(viewMatrix*vec4(wn-vec3(0.,1.,0.),0.)).xyz);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb*=.86+.2*fbm(vW.xz*1.3)+.12*(h21(floor(vW.xz*260.))-.5)*smoothstep(9.,1.,length(vW.xz-cameraPosition.xz));`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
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
    const pm = new THREE.PMREMGenerator(renderer);
    // بيئة الغروب
    const e1 = new THREE.Scene(); e1.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMaterial()));
    const gr = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9a5a35 })); gr.position.y = -1; e1.add(gr);
    this.envDusk = pm.fromScene(e1, .02).texture;
    // بيئة غرفة محايدة: سقف مضيء ونافذة
    const e2 = new THREE.Scene(); e2.background = new THREE.Color(.42, .41, .4);
    const box = (w, h, d, x, y, z, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) })); m.position.set(x, y, z); e2.add(m); };
    box(6, .1, 6, 0, 5, 0, 3.2); box(.1, 3, 3, 6, 2, 1, 3.5); box(.1, 3, 5, -6, 1.5, 0, .9); box(20, .1, 20, 0, -3, 0, .28);
    this.envRoom = pm.fromScene(e2, .04).texture; pm.dispose();

    this.studio = new THREE.Group();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), skyMaterial());
    this.studio.add(this.sky, dunes()); this.scene.add(this.studio);

    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .02;
    this.fill = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, .5);
    this.scene.add(this.sun, this.sun.target, this.fill);
    this.catcher = new THREE.Mesh(new THREE.CircleGeometry(6, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .42 }));
    this.catcher.receiveShadow = true; this.scene.add(this.catcher);

    this.buildReticle(); this.buildRuler(); this.buildTank(); this.buildSand();
    this.setStudio(true);
  }

  setStudio(on) {
    this.studio.visible = on; this.catcher.visible = !on;
    this.scene.environment = on ? this.envDusk : this.envRoom;
    this.scene.environmentIntensity = on ? 1.15 : .85;
    this.scene.fog = on ? new THREE.Fog(0xe08a55, 22, 95) : null;
    this.sun.color.set(on ? 0xffb877 : 0xfff4e6); this.sun.intensity = on ? 4.2 : 2.4;
    this.sunDir = on ? new THREE.Vector3(-.8, .62, .55).normalize() : new THREE.Vector3(.35, 1, .45).normalize();
    this.fill.intensity = on ? .35 : .5;
  }

  follow(root, size) {
    const r = 2.6 * Math.max(size, .2), s = this.sun.shadow.camera;
    this.sun.target.position.copy(root.position); this.sun.target.position.y += r * .35;
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 8);
    if (Math.abs(s.right - r) > .02) { s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 16; s.updateProjectionMatrix(); this.sun.shadow.radius = 5; }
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

  buildRuler() {
    const g = this.ruler = new THREE.Group();
    const a = new THREE.MeshStandardMaterial({ color: 0xfff3df, roughness: .6 }), b = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: .6 });
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .25, .05), i % 2 ? a : b); m.position.y = i * .25 + .125; m.castShadow = true; g.add(m); }
    for (const [t, y] of [['1 م', 1], ['2 م', 2]]) { const l = label(t, { bg: '#fff3df', fg: '#2b1420' }); l.scale.set(.11 * l.userData.aspect, .11, 1); l.position.set(0, y, 0); l.center.set(-.25, .5); g.add(l); }
    const line = new THREE.Mesh(new THREE.BoxGeometry(1.15, .008, .008), new THREE.MeshBasicMaterial({ color: 0xffc266, toneMapped: false })); line.position.set(-.55, 2.15, 0); g.add(line);
    const t = label('قمة السنام 2.15 م', { bg: '#ffc266', fg: '#2b1420' }); t.scale.set(.12 * t.userData.aspect, .12, 1); t.position.set(-.2, 2.31, 0); g.add(t);
    g.visible = false; this.scene.add(g);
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

  update(dt, center) {
    this.sandU.t.value += dt; this.sandU.amt.value = THREE.MathUtils.damp(this.sandU.amt.value, this.sandTo, 1.8, dt);
    this.sandU.c.value.copy(center); this.sand.visible = this.sandU.amt.value > .01;
  }
}
