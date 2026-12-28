// العالم الأول: الأرض والقمر وثلاثة كواكب بعيدة. صور الأسطح من planets/img
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SUN = V(.78, .42, .46).normalize();
export const TAIL = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
const VERT = 'varying vec2 vUv;varying vec3 vN,vP;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';

const loader = new THREE.TextureLoader();
const tex = (f, srgb) => loader.loadAsync(`planets/img/${f}?v=1`).then(t => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });

const EARTH = `varying vec2 vUv;varying vec3 vN,vP;uniform sampler2D map,xmap;uniform vec3 L;uniform float cloud;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP),c=texture2D(map,vUv).rgb,x=texture2D(xmap,vUv).rgb;
  float nl=dot(n,L),nv=max(dot(n,v),0.),cl=smoothstep(.12,.95,texture2D(xmap,vUv+vec2(cloud,0.)).g),sh=smoothstep(.12,.95,texture2D(xmap,vUv+vec2(cloud+.003,.002)).g);
  c*=1.-.35*sh*(1.-cl);vec3 add=vec3(1.,.93,.8)*pow(max(dot(n,normalize(L+v)),0.),220.)*x.b*(1.-cl)*.28*smoothstep(0.,.2,nl);
  c=mix(c,vec3(.96),cl*.93);add+=vec3(1.,.62,.26)*x.r*smoothstep(.08,-.18,nl)*(1.-cl*.75)*2.6;
  vec3 col=c*(pow(max(nl,0.)*smoothstep(-.02,.1,nl),.85)*1.7+.018);
  col=mix(col,vec3(.32,.6,1.)*max(nl+.22,0.)*1.25,clamp(pow(1.-nv,2.6)*.95,0.,.92));
  gl_FragColor=vec4(col+add,1.);${TAIL}}`;
const AIR = `varying vec2 vUv;varying vec3 vN,vP;uniform vec3 L,air;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float k=clamp(-dot(n,v)*2.5,0.,1.);k*=k*k;gl_FragColor=vec4(air,k*.85*smoothstep(-.4,.55,dot(n,L)));${TAIL}}`;
const ROCK = `varying vec2 vUv;varying vec3 vN,vP;uniform sampler2D map;uniform vec3 L;uniform float relief;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float nl=dot(n,L),nv=max(dot(n,v),0.);vec3 c=texture2D(map,vUv).rgb;
  gl_FragColor=vec4(c*(pow(max(nl,0.),.85)*1.7+.03)+c*pow(1.-nv,3.)*max(nl+.2,0.)*.5,1.);${TAIL}}`;
const RING = `varying vec3 vN,vP;varying vec2 vUv;uniform sampler2D map;uniform vec3 L,C;uniform float R;
void main(){vec3 p=(vP-C)/R;vec4 t=texture2D(map,vec2((length(p)-1.11)/1.2227,.5));float b=dot(p,L),sh=b<0.?smoothstep(.97,1.04,length(p-b*L)):1.;gl_FragColor=vec4(t.rgb*(sh*1.2+.03),t.a*.95);${TAIL}}`;

export async function makeSpace(onProgress) {
  const files = [['earth', 'earth.jpg', 1], ['earth_x', 'earth_x.jpg'], ['moon', 'moon.jpg', 1], ['mars', 'mars.jpg', 1], ['jupiter', 'jupiter.jpg', 1], ['saturn', 'saturn.jpg', 1], ['ring', 'ring.png', 1]], t = {}; let n = 0;
  const stars = fetch('planets/img/stars.bin?v=1').then(r => r.arrayBuffer());
  await Promise.all(files.map(([k, f, s]) => tex(f, s).then(x => { t[k] = x; onProgress(++n / files.length); })));
  t.ring.wrapS = THREE.ClampToEdgeWrapping;

  const scene = new THREE.Scene(), L = { value: SUN }, cloud = { value: 0 }, geo = new THREE.SphereGeometry(1, 96, 64);
  const mat = (fragmentShader, uniforms, more) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: { L, ...uniforms }, ...more });
  const LIGHT = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const tilted = (deg, ...kids) => { const g = new THREE.Group(); g.rotation.z = -deg * Math.PI / 180; g.add(...kids); return g; };

  const earth = new THREE.Mesh(geo, mat(EARTH, { map: { value: t.earth }, xmap: { value: t.earth_x }, cloud }));
  const air = new THREE.Mesh(geo, mat(AIR, { air: { value: new THREE.Color(.3, .58, 1) } }, { side: THREE.BackSide, ...LIGHT })); air.scale.setScalar(1.075);
  const home = tilted(23.4, earth, air); scene.add(home);
  const rock = (k, r) => { const m = new THREE.Mesh(geo, mat(ROCK, { map: { value: t[k] } })); m.scale.setScalar(r); scene.add(m); return m; };
  const moon = rock('moon', .2), mars = rock('mars', .3), jupiter = rock('jupiter', 1.5), saturn = rock('saturn', .8);
  const C = { value: V() }, ring = new THREE.Mesh(new THREE.RingGeometry(1.11, 2.332, 160, 1).rotateX(-Math.PI / 2), mat(RING, { map: { value: t.ring }, C, R: { value: .8 } }, { side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  ring.scale.setScalar(.8); scene.add(ring);

  // السماء: درب تبانة خافت، ونجوم حقيقية المواضع
  const sky = new THREE.Group(); sky.rotation.set(1.05, .4, .2); scene.add(sky);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 o;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 d=normalize(o);float b=dot(d,vec3(-.8677,.4560,.1981)),t=n3(d*5.)*.6+n3(d*11.)*.4,lane=smoothstep(.25,.6,n3(d*8.+4.)+abs(b)*1.5);
        vec3 c=vec3(.016,.006,.011)+vec3(.13,.05,.05)*exp(-b*b*22.)*t*lane;gl_FragColor=vec4(c+(h(d*913.)-.5)/220.,1.);${TAIL}}` }));
  dome.renderOrder = -20;
  const d = new Int16Array(await stars), m = d.length / 4, pos = new Float32Array(m * 3), dat = new Float32Array(m * 2);
  for (let i = 0; i < m; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = d[i * 4 + j] / 32000 * 90; dat[i * 2] = (d[i * 4 + 3] >> 5) / 100 - 2; dat[i * 2 + 1] = (d[i * 4 + 3] & 31) / 31; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('dat', new THREE.BufferAttribute(dat, 2));
  const su = { px: { value: 1 }, time: { value: 0 } };
  const dots = new THREE.Points(sg, new THREE.ShaderMaterial({ ...LIGHT, uniforms: su,
    vertexShader: 'attribute vec2 dat;uniform float px,time;varying vec4 c;void main(){float b=pow(2.512,-(dat.x-2.2)*.55),w=1.+.2*sin(time*(1.5+fract(dat.y*91.)*3.)+position.x*7.);c=vec4(mix(vec3(.72,.82,1.),vec3(1.,.72,.45),smoothstep(.12,.75,dat.y)),clamp(b*1.4*w,.16,1.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(1.6+b*1.8,1.7,6.)*px;}',
    fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.15,r));}' }));
  dots.renderOrder = -19; dots.frustumCulled = false; sky.add(dome, dots);

  // يضع جسمًا بعيدًا عند موضع على الشاشة (من -1 إلى 1)، فيبقى ظاهرًا على الهاتف والحاسوب
  const at = (o, x, y, z, cam) => { const h = Math.tan(cam.fov * Math.PI / 360) * (world.dist + z); o.position.set(x * h * cam.aspect, y * h, -z); };
  const world = {
    scene, target: V(), aim: V(.1, .1, 0), fit: 1.16, dist: 6, lift: .12, yaw: -.7, dive: .28,
    update(dt, time, cam, px) {
      cloud.value += dt * .0016; earth.rotation.y += dt * .035; su.time.value = time; su.px.value = px * .8;
      for (const p of [mars, jupiter, saturn]) p.rotation.y += dt * .06;
      const a = time * .16 + 5.6; moon.position.set(Math.cos(a) * 1.62, .34 * Math.sin(a + .6), -Math.sin(a) * 1.62); moon.rotation.y = a + Math.PI;
      const wide = cam.aspect > 1;
      at(jupiter, wide ? -.62 : .98, wide ? -.72 : -.2, wide ? 11 : 15, cam); at(saturn, wide ? -.66 : .66, wide ? .62 : .52, wide ? 13 : 17, cam); at(mars, wide ? .1 : -.62, wide ? .8 : -.22, wide ? 8 : 11, cam);
      saturn.rotation.x = .42; saturn.rotation.z = -.38; ring.position.copy(saturn.position); ring.rotation.set(.42, 0, -.38); C.value.copy(saturn.position);
      sky.position.copy(cam.position);
    },
    spin(a) { home.rotation.y = a; },
  };
  return world;
}
