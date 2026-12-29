// الصفحة الرئيسية: أربعة عوالم على مسطرة واحدة، من كوكب إلى جزيء. s موضعنا عليها: 0 الفلك، 1 الحيوانات، 2 الأحياء، 3 الكيمياء
import * as THREE from 'three';
import { makeSpace } from './space.js?v=1';
import { QR } from '../share/qr.js?v=19';
import { SIGN } from '../share/sign.js?v=1';
import { ambient } from '../share/ambient.js?v=3';
import { welcome } from './welcome.js?v=3';

// لإضافة قسم: سطر هنا وفي share/nav.js، وعالمه في BUILD، وصورته في home/img. soon: true يعرضه «قريبًا». m: الحجم الحقيقي بالمتر، وترتيب الأقسام من الأكبر إلى الأصغر
const SECTIONS = [
  { id: 'astro', name: 'موسوعة الفلك التفاعلية', short: 'الفلك', href: 'planets/', m: 12742000, size: '12,742 كم', what: 'الأرض', lead: 'كواكب أكبر من أن نحيط بها، تدور هنا بين يديك وفي غرفتك.', bg: '#0b060b' },
  { id: 'animals', name: 'موسوعة الحيوانات التفاعلية', short: 'الحيوانات', href: 'animals/', m: 2.15, size: '2.15 م', what: 'الجمل', lead: 'حيوانات تتنفس وتلتفت إليك، وتقف في غرفتك بحجمها الحقيقي.', bg: '#3a1d2b' },
  { id: 'biology', name: 'موسوعة الأحياء التفاعلية', short: 'الأحياء', href: 'biology/', m: 2e-5, size: '0.02 ملم', what: 'خلية', lead: 'خلية لا تراها عينك، تكبر أمامك حتى ترى ما بداخلها.', bg: '#3b0f20' },
  { id: 'chemistry', name: 'موسوعة الكيمياء التفاعلية', short: 'الكيمياء', href: 'chemistry/', m: 2.8e-10, size: '0.28 نانومتر', what: 'جزيء ماء', lead: 'في كل قطرة ماء ما لا يُعدّ من هذا الجزيء. أمسك واحدًا وأدره.', bg: '#06282c' },
];
const BUILD = [null, () => import('./desert.js?v=11').then(m => m.makeDesert(renderer)), () => import('./small.js?v=1').then(m => m.makeCell()), () => import('./small.js?v=1').then(m => m.makeMolecule(renderer))];

const $ = id => document.getElementById(id), { clamp, damp, lerp, smoothstep } = THREE.MathUtils, N = SECTIONS.length, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TOP = 8, LOW = -10;                                   // طرفا المسطرة: قوى العشرة بالمتر
const worlds = [], yaw = SECTIONS.map(() => 0), spinV = SECTIONS.map(() => 0);
let s = 0, shown = -1, tween = null, wait = null, auto = !calm, way = 1, rest = 0, pause = 4, time = 0, drag = null, leaving = 0, stage = { x: 0, y: 0, r: 1 }, renderer, camera, veil;

/* ---------- الواجهة ---------- */
$('sign').innerHTML = SIGN; const hello = welcome();
SECTIONS.forEach((c, i) => {
  const b = document.createElement('button'); b.innerHTML = `<img src="home/img/${c.id}.jpg?v=1" alt="" width="240" height="180"><span>${c.short}</span>`; b.setAttribute('aria-label', c.name);
  b.onclick = () => { hold(); if (i === shown && !tween && !c.soon) enter(); else go(i); }; $('cards').append(b); c.card = b;
  c.card.classList.toggle('soon', !!c.soon);
});
function show(i) {
  if (i === shown) return; shown = i; const c = SECTIONS[i];
  $('name').textContent = c.name; $('lead').textContent = c.lead;
  const e = $('enter'); e.classList.toggle('soon', !!c.soon); e.textContent = c.soon ? 'قريبًا' : 'ادخل ' + c.name.replace(' التفاعلية', '');
  if (c.soon) { e.removeAttribute('href'); e.setAttribute('aria-disabled', 'true'); } else { e.href = c.href; e.removeAttribute('aria-disabled'); }
  SECTIONS.forEach((x, k) => x.card.setAttribute('aria-current', k === i)); c.card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const p = $('about'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  document.querySelector('meta[name=theme-color]').content = c.bg; $('flat').style.backgroundImage = `url(home/img/${c.id}.jpg?v=1)`;
}
const UNITS = [[1e3, 'كم'], [1, 'م'], [1e-2, 'سم'], [1e-3, 'ملم'], [1e-6, 'ميكرومتر'], [0, 'نانومتر']];
function sizeText(m) { const [u, n] = UNITS.find(x => m >= x[0] * .999), v = m / (u || 1e-9); return `${v >= 100 ? Math.round(+v.toPrecision(3)).toLocaleString('en') : +v.toPrecision(2)} ${n}`; }
function scale() {
  const i = Math.min(N - 2, Math.floor(s)), f = s - i, near = Math.round(s), at = Math.abs(s - near) < .012, L = lerp(Math.log10(SECTIONS[i].m), Math.log10(SECTIONS[i + 1].m), f);
  $('mark').style.top = (TOP - L) / (TOP - LOW) * 100 + '%'; $('what').textContent = at ? SECTIONS[near].what : ''; $('size').textContent = at ? SECTIONS[near].size : sizeText(10 ** L);
}
for (let i = 0; i < TOP - LOW; i++) $('stick').append(document.createElement('i'));

// الانتقال التلقائي: 4 ثوانٍ عند كل محطة، نزولًا ثم صعودًا بلا توقف. أي لمسة تؤجله 8 ثوانٍ كي لا ينازع الزائر
const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
function hold() { rest = 0; pause = 8; $('about').setAttribute('aria-live', 'polite'); }
function stroll(dt) {
  if (!auto || leaving) return; if (drag || asking() || (mouse && $('panel').matches(':hover')) || $('panel').querySelector(':focus-visible')) { rest = 0; return; }
  rest += dt; if (rest < pause) return; const at = Math.round(s); if (at + way < 0 || at + way >= N) way = -way; if (!worlds[at + way]) return;
  rest = 0; pause = 4; $('about').setAttribute('aria-live', 'off'); go(at + way, 2.4);
}
function go(i, sec) {
  i = clamp(i, 0, N - 1); wait = null;
  if (renderer && !worlds[i]) { wait = i; show(i); $('enter').classList.toggle('load', true); return; }
  $('enter').classList.remove('load'); if (!renderer) { s = i; show(i); ambient.mix({ [SECTIONS[i].id]: 1 }); scale(); return; }
  const n = Math.abs(i - s); if (n < .001) { show(i); return; }
  tween = { from: s, to: i, t: 0, d: calm ? .35 : sec || .9 + 1.0 * n };
}
function enter() { const c = SECTIONS[shown]; if (c.soon || leaving) return; hello.leave(); if (!renderer || calm) { location.href = c.href; return; } leaving = .001; ambient.leave(); document.body.style.setProperty('--next', c.bg); document.body.classList.add('leave'); setTimeout(() => { location.href = c.href; }, 620); }
$('enter').onclick = e => { e.preventDefault(); hold(); enter(); };
addEventListener('pageshow', e => { if (e.persisted) { leaving = 0; document.body.classList.remove('leave'); } });
const qr = new QR({ link: '', title: 'الموسوعة العلمية التفاعلية' }), asking = () => !!document.querySelector('dialog[open]'); document.querySelector('main').append(qr.el); qr.el.addEventListener('click', hold);

/* ---------- اللمس: عموديًا نغوص في المقياس، وأفقيًا نُدير المجسم ---------- */
const touch = $('touch');
touch.onpointerdown = e => { hold(); touch.setPointerCapture(e.pointerId); if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, s, axis: 0, v: 0, at: e.timeStamp, lx: e.clientX, ly: e.clientY, i: Math.round(s) }; };
touch.onpointermove = e => {
  if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.axis) { if (Math.hypot(dx, dy) < 8) return; drag.axis = Math.abs(dy) > Math.abs(dx) * 1.1 ? 'y' : 'x'; if (drag.axis === 'y') { tween = wait = null; $('enter').classList.remove('load'); drag.y = e.clientY; drag.s = s; return; } }
  if (drag.axis === 'x') { const k = (e.clientX - drag.lx) * .0085; yaw[drag.i] += k; spinV[drag.i] = clamp(k * 1000 / Math.max(8, e.timeStamp - drag.at), -3, 3); }
  else { const h = innerHeight * .42; drag.v = lerp(drag.v, (drag.ly - e.clientY) / h, .5); s = clamp(drag.s - dy / h, 0, N - 1); }
  drag.lx = e.clientX; drag.ly = e.clientY; drag.at = e.timeStamp;
};
touch.onpointerup = touch.onpointercancel = e => { if (drag?.id !== e.pointerId) return; const d = drag; drag = null; hold(); if (d.axis === 'y') { const base = Math.round(d.s), m = s - d.s; go(Math.abs(m) > .16 || Math.abs(d.v) > .012 ? Math.round(clamp(Math.max(Math.abs(m), .51) * Math.sign(m || d.v) + base, 0, N - 1)) : base, .9); } };
// مؤشر القياس: السحب عليه يمرّ بين الأحجام، والنقر ينقل إلى أقرب محطة
const ruler = $('ruler'); let slide = null;
function sizeAt(y) {
  const r = $('stick').getBoundingClientRect(), L = TOP - (y - r.top) / r.height * (TOP - LOW), e = SECTIONS.map(c => Math.log10(c.m)); if (L >= e[0]) return 0;
  for (let i = 0; i < N - 1; i++) if (L >= e[i + 1]) return i + (e[i] - L) / (e[i] - e[i + 1]); return N - 1;
}
ruler.onpointerdown = e => { hold(); if (slide || drag) return; ruler.setPointerCapture(e.pointerId); slide = { id: e.pointerId, y: e.clientY, off: 0, on: false }; };
ruler.onpointermove = e => {
  if (slide?.id !== e.pointerId) return; hold(); if (!slide.on) { if (Math.abs(e.clientY - slide.y) < 6) return; slide.on = true; tween = wait = null; $('enter').classList.remove('load'); }
  s = sizeAt(e.clientY);
};
ruler.onpointerup = ruler.onpointercancel = e => { if (slide?.id !== e.pointerId) return; const d = slide; slide = null; hold(); go(Math.round(d.on ? s : sizeAt(e.clientY)), .9); };
let wheel = 0; addEventListener('wheel', e => { if (asking()) return; hold(); const n = performance.now(); if (tween || n - wheel < 500 || Math.abs(e.deltaY) < 8) return; wheel = n; go(Math.round(s) + Math.sign(e.deltaY)); }, { passive: true });
addEventListener('keydown', e => { const k = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (k && !asking()) { e.preventDefault(); hold(); go(Math.round(s) + k); } });

/* ---------- الرسم ---------- */
function layout() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; veil.size = null;
  const head = $('head').getBoundingClientRect(), pan = $('panel').getBoundingClientRect(), wide = pan.left > w * .4, m = 14;
  const box = wide ? [90, m * 3, pan.left - m, h - m * 3] : [54, head.bottom + 4, w, pan.top - 6];
  stage = { x: (box[0] + box[2]) / 2 - (wide ? 0 : 14), y: (box[1] + box[3]) / 2, r: Math.max(60, Math.min(box[2] - box[0], box[3] - box[1]) / 2) };
}
// d: ‎-1 لم نصل بعد، 0 أمامنا، 1 غصنا فيه
const tgt = new THREE.Vector3(), ease = k => k * k * (3 - 2 * k);
function aim(w, i, d, dt) {
  const h = innerHeight, tan = Math.tan(camera.fov * Math.PI / 360), base = h / 2 * w.fit * (w.orbit ? 1.62 : 1) / (stage.r * tan), into = clamp(d, 0, 1), out = clamp(-d, 0, 1);
  const dist = base * Math.exp(Math.log(w.dive) * ease(into) + Math.log(2.6) * ease(out)) * (1 - .35 * ease(leaving));
  tgt.copy(w.target).lerp(w.aim, ease(into)); const pitch = w.lift + (w.high || .25) * ease(out), a = w.orbit ? w.yaw - yaw[i] - .5 * out : 0;
  if (!w.orbit) w.spin(w.yaw + yaw[i] + .9 * out - .6 * into);
  camera.position.set(Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)).multiplyScalar(dist).add(tgt); if (w.orbit) camera.position.y = Math.max(.35, camera.position.y); camera.lookAt(tgt);
  camera.setViewOffset(innerWidth, h, innerWidth / 2 - stage.x, h / 2 - stage.y, innerWidth, h); camera.updateMatrixWorld(true); w.dist = dist;
  w.update(dt, time, camera, renderer.getPixelRatio()); w.scene.updateMatrixWorld(true);
}
function makeVeil() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, r: { value: 0 }, c: { value: new THREE.Vector2(.5, .5) }, asp: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform float r,asp;uniform vec2 c;void main(){vec2 p=(u-c)*vec2(min(asp,1.),1./max(asp,1.));if(asp>1.)p=(u-c)*vec2(1.,1./asp);else p=(u-c)*vec2(asp,1.);float g=atan(p.y,p.x),l=length(p)+.012*sin(g*5.+r*6.)+.009*sin(g*9.-r*8.);gl_FragColor=vec4(texture2D(a,u).rgb,smoothstep(r-.34,r+.03,l));}' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q); return { sc, m, cam: new THREE.Camera(), size: null };
}
function draw(dt) {
  let lo = Math.floor(s), hi = Math.min(N - 1, lo + 1); while (lo > 0 && !worlds[lo]) lo--; while (hi < N - 1 && !worlds[hi]) hi++;
  const f = hi > lo && worlds[hi] ? (s - lo) / (hi - lo) : 0, A = worlds[lo], B = worlds[hi], k = smoothstep(f, .2, .86);
  if (k < 1) { aim(A, lo, f, dt); renderer.render(A.scene, camera); }
  if (k > 0) {
    if (k < 1) {
      const v = renderer.getDrawingBufferSize(new THREE.Vector2()); if (!veil.size) { veil.m.uniforms.a.value?.dispose(); veil.m.uniforms.a.value = new THREE.FramebufferTexture(v.x, v.y); veil.size = v; }
      renderer.copyFramebufferToTexture(veil.m.uniforms.a.value);
    }
    aim(B, hi, f - 1, dt); renderer.render(B.scene, camera);
    if (k < 1) { const u = veil.m.uniforms, asp = innerWidth / innerHeight; u.asp.value = asp; u.c.value.set(stage.x / innerWidth, 1 - stage.y / innerHeight); u.r.value = k * (Math.hypot(Math.min(asp, 1), 1 / Math.max(asp, 1)) * .75 + .34); renderer.autoClear = false; renderer.render(veil.sc, veil.cam); renderer.autoClear = true; }
  }
}
// صوت القسم الذي نقف عنده، ويمتزج بصوت جاره أثناء الغوص
let heard = '', still = 0; function hum(dt) {
  const near = Math.round(s), k = s.toFixed(1); still = Math.abs(s - near) < .05 ? still + dt : 0; if (k === heard && !(still > .5 && still - dt <= .5)) return; heard = k;
  ambient.mix(Object.fromEntries(SECTIONS.map((c, i) => [c.id, still > .5 && i === near ? 1 : Math.max(0, .6 - Math.abs(i - s))])));
}
function step(dt, real = dt) {
  time += dt; if (leaving) leaving = Math.min(1, leaving + dt / .6);
  if (tween) { tween.t += dt / tween.d; const k = Math.min(1, tween.t), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; s = lerp(tween.from, tween.to, e); if (k >= 1) { s = tween.to; tween = null; rest = 0; } }
  else if (wait != null && worlds[wait]) go(wait);
  else stroll(real);
  if (!drag || drag.axis !== 'x') for (let i = 0; i < N; i++) { yaw[i] += spinV[i] * dt; spinV[i] = damp(spinV[i], 0, 3, dt); }
  if (wait == null) show(Math.round(s)); hum(dt); scale(); draw(dt);
}
let last = 0; function tick(t) { const real = Math.min(1.5, (t - last) / 1000 || .016); last = t; step(Math.min(.05, real), real); }   // الثواني الأربع حقيقية حتى على جهاز بطيء

async function start() {
  // ‎./#animals‎: الرجوع من قسم يفتح الصفحة عند محطته
  const from = Math.max(0, SECTIONS.findIndex(c => c.id === location.hash.slice(1))); if (from) { hold(); s = from; }
  show(from); scale();
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) { renderer = null; document.body.classList.add('noweb'); return; }        // بلا رسم ثلاثي الأبعاد: صور ثابتة وروابط تعمل
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  camera = new THREE.PerspectiveCamera(34, 1, .02, 400); veil = makeVeil(); layout(); addEventListener('resize', layout); document.fonts.ready.then(layout);
  try { worlds[0] = await makeSpace(() => {}); } catch (e) { console.warn(e); renderer = null; document.body.classList.add('noweb'); return; }
  if (from) try { const w = await BUILD[from](); await warm(w); worlds[from] = w; } catch (e) { console.warn('world', from, e); s = 0; show(0); }
  layout(); window.app = { step, go, stop: () => renderer.setAnimationLoop(null), look: v => { stage = v; }, set: v => { tween = null; auto = false; s = v; }, worlds, yaw, renderer }; renderer.setAnimationLoop(tick); document.body.classList.add('ready');
  for (const i of [2, 3, 1]) if (!worlds[i]) try { await new Promise(r => setTimeout(r, 350)); const w = await BUILD[i](); await warm(w, i); worlds[i] = w; } catch (e) { console.warn('world', i, e); }
}
// نجهّز المظلِّلات مسبقًا كي لا تتوقف الحركة عند أول انتقال
async function warm(w) { try { await renderer.compileAsync(w.scene, camera); } catch (e) { /* يُجهَّز عند أول رسم */ } }
start();
