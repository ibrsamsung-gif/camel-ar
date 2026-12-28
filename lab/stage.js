// خلفية الصفحة وإضاءة المختبر، وأدوات رسم مشتركة بين نماذج الكيمياء والأحياء
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ease = k => k * k * (3 - 2 * k);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// أرقام عشوائية ثابتة، فيبدو النموذج نفسه في كل مرة
export const random = (s = 7) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

let glow = null;
export function glowMap() {                                 // بقعة ضوء ناعمة
  if (glow) return glow; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#ffff'); g.addColorStop(.25, '#fff9'); g.addColorStop(.6, '#fff2'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return glow = new THREE.CanvasTexture(c);
}
export function letter(text, color = '#fff') {              // حرف الرمز الكيميائي، يواجه المشاهد دائمًا
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.font = `600 ${text.length > 2 ? 56 : 84}px Alexandria, Tahoma, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(text, 64, 70);
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.renderOrder = 6; return s;
}

export class Stage {
  constructor(renderer, tint) {
    const scene = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    // بيئة استوديو: مصباح علوي واسع ونافذتان، فتلمع السطوح وتظهر استدارتها
    const e = new THREE.Scene(); e.background = new THREE.Color(.17, .165, .18);
    const box = (w, h, d, x, y, z, r, g = r, b = r) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); m.position.set(x, y, z); e.add(m); };
    box(5, .1, 4, 0, 5.5, 1.5, 7, 6.6, 6); box(.1, 4, 2.2, -6, 2, 2, 5, 5.4, 6); box(.1, 5, 1.2, 6, 1.5, -1, 3.6, 2.6, 1.9); box(3, 1.4, .1, 0, 1, -7, 1.6); box(20, .1, 20, 0, -4, 0, .22, .17, .16);
    scene.environment = pm.fromScene(e, .02).texture; pm.dispose();
    const key = this.key = new THREE.DirectionalLight(0xfff1de, 1.7); key.position.set(-2, 4, 3); scene.add(key);
    // قبة الخلفية وذرات ضوء تسبح ببطء
    this.page = new THREE.Group(); scene.add(this.page);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { a: { value: new THREE.Color(tint[0]) }, b: { value: new THREE.Color(tint[1]) }, t: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 a,b;uniform float t;uniform vec2 res;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        void main(){vec2 p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);float r=length(p-vec2(.0,.06));
        float w=.5+.5*sin(p.x*2.1+t*.13+sin(p.y*2.7-t*.09)*1.3);
        vec3 c=mix(b,a,smoothstep(.05,1.15,r-.12*w));c+=(h(gl_FragCoord.xy)-.5)/180.;
        gl_FragColor=linearToOutputTexel(vec4(c,1.));}` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.page.add(this.dome);
    const n = 70, r = random(3), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (r() - .5) * 5; p[i * 3 + 1] = (r() - .5) * 5; p[i * 3 + 2] = (r() - .5) * 5; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: glowMap(), color: tint[2], size: .05, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); this.page.add(this.dust);
  }
  update(dt, t, renderer) { if (!this.page.visible) return; const u = this.dome.material.uniforms; u.t.value = t; renderer.getDrawingBufferSize(u.res.value); this.dust.rotation.y = t * .012; this.dust.position.y = Math.sin(t * .1) * .1; }
}
// فقاعة زجاجية: تشف من الوسط ويظهر حدّها. u.ar يزيد وضوحها فوق صورة الكاميرا
export function bubble(color, { rim = 2.2, base = .1, side = THREE.FrontSide, instanced = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, uniforms: { color: { value: new THREE.Color(color) }, ar: { value: 0 }, fade: { value: 1 } },
    vertexShader: `varying vec3 N;varying vec3 W;void main(){mat4 m=modelMatrix${instanced ? '*instanceMatrix' : ''};vec4 w=m*vec4(position,1.);W=w.xyz;N=mat3(m)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 color;uniform float ar,fade;varying vec3 N;varying vec3 W;
      void main(){vec3 n=normalize(N),v=normalize(cameraPosition-W);float f=pow(1.-abs(dot(n,v)),${rim.toFixed(2)});vec3 r=reflect(-v,n);
      float s=pow(max(0.,dot(r,normalize(vec3(-.45,.8,.45)))),60.)+.35*smoothstep(.93,.97,dot(r,normalize(vec3(.75,.35,.55))));
      vec3 c=mix(mix(color,vec3(1.),.35*f),color*.8,ar);gl_FragColor=linearToOutputTexel(vec4(c*(.6+.7*f)+s,clamp(${base.toFixed(2)}+.1*ar+.78*f+s,0.,1.)*fade));}`,
  });
}
