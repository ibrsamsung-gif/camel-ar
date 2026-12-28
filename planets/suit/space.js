// رائد الفضاء: مكانه على الصفحة هو المدار، والأرض تحته والنجوم حوله. في الغرفة لا يظهر إلا هو
import * as THREE from 'three';
import { Animal, V } from '../../animal.js?v=7';

const SUN = V(-.8, .62, .55).normalize(), img = f => `planets/img/${f}?v=1`;
const EARTH_F = `varying vec2 vUv;varying vec3 vN,vP;uniform sampler2D map,xmap;uniform vec3 L;uniform float t;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float nl=dot(n,L),nv=max(dot(n,v),0.),day=smoothstep(-.08,.3,nl);
  vec3 c=texture2D(map,vUv).rgb,x=texture2D(xmap,vUv).rgb;float cl=smoothstep(.12,.95,texture2D(xmap,vUv+vec2(t,0.)).g),sh=smoothstep(.12,.95,texture2D(xmap,vUv+vec2(t+.0016,.001)).g);
  c*=1.-.4*sh*(1.-cl);c+=vec3(1.,.93,.8)*pow(max(dot(n,normalize(L+v)),0.),90.)*x.b*(1.-cl)*.55;c=mix(c,vec3(.97),cl*.95);
  c=c*(day*1.35*max(nl,.12)+.01)+vec3(1.,.66,.3)*x.r*(1.-day)*(1.-cl*.7)*1.6;
  c=mix(c,vec3(.30,.58,1.)*(day*1.15+.02),clamp(pow(1.-nv,2.4)*.95,0.,.94));gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const AIR_F = `varying vec2 vUv;varying vec3 vN,vP;uniform vec3 L;void main(){vec3 n=normalize(vN);float k=clamp(-dot(n,normalize(cameraPosition-vP))*3.6,0.,1.);gl_FragColor=vec4(.28,.56,1.,k*k*k*smoothstep(-.3,.35,dot(n,L))*.95);
  #include <colorspace_fragment>
}`;
const VERT = 'varying vec2 vUv;varying vec3 vN,vP;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';

export default class Astronaut extends Animal {
  enter(world) {
    const g = this.place = new THREE.Group(), T = new THREE.TextureLoader(), tex = (f, s) => { const t = T.load(img(f)); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const u = this.sky = { map: { value: tex('earth_hi.jpg', 1) }, xmap: { value: tex('earth_x.jpg') }, L: { value: SUN }, t: { value: 0 } }, ball = new THREE.SphereGeometry(1, 128, 96);
    const earth = this.earth = new THREE.Mesh(ball, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: EARTH_F, uniforms: u })), air = new THREE.Mesh(ball, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AIR_F, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false }));
    earth.scale.setScalar(62); air.scale.setScalar(62 * 1.035); earth.position.set(-34, -61, -42); air.position.copy(earth.position); earth.rotation.set(-.5, 2.2, .3); g.add(earth, air);
    fetch(img('stars.bin')).then(r => r.arrayBuffer()).then(b => {
      const d = new Int16Array(b), n = d.length / 4, p = new Float32Array(n * 3), m = new Float32Array(n);
      for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) p[i * 3 + j] = d[i * 4 + j] / 32000 * 250; m[i] = (d[i * 4 + 3] >> 5) / 100 - 2; }
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(p, 3)); s.setAttribute('m', new THREE.BufferAttribute(m, 1));
      const stars = new THREE.Points(s, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: Math.min(devicePixelRatio, 2) * .8 } },
        vertexShader: 'attribute float m;uniform float px;varying float a;void main(){float b=pow(2.512,-(m-2.2)*.55);a=clamp(b*1.3,.12,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(1.4+b*1.6,1.5,5.5)*px;}',
        fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.93,.95,1.,a*smoothstep(1.,.15,r));}' })); stars.frustumCulled = false; g.add(stars);
    }).catch(e => console.warn('stars', e));
    const black = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.MeshBasicMaterial({ color: 0x03040a, side: THREE.BackSide, fog: false, toneMapped: false })); black.renderOrder = -1; g.add(black);
    world.studio.add(g);
  }
  update(dt, eye) { super.update(dt, eye); if (this.sky) this.sky.t.value += dt * .0006; }
  dispose() { this.place?.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.place?.removeFromParent(); for (const k of ['map', 'xmap']) this.sky?.[k].value.dispose(); super.dispose(); }
}
