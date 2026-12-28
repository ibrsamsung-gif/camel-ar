import * as THREE from 'three';
import { loadCamel, SPOTS } from './camel.js';
import { World, label } from './world.js';
import { Sound } from './sound.js?v=5';
import { TEXT, LEN } from './text.js?v=5';
import { Photo, compose, renderOver } from './photo.js?v=5';
import * as slam from './slam.js?v=5';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const QUIZ = [['quiz', 'hump'], ['quiz2', 'nose'], ['quiz3', 'foot']];

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
const camera = new THREE.PerspectiveCamera(38, 1, .05, 400);
const world = new World(renderer), { scene } = world, sound = new Sound();
let camel, mode = 'home', placed = false, playing = null, quiz = null, xrHit = null, session = null, stream = null, track = null, floor = 0, stall = 0, ruler = false, level = 'school', met = false;
const orbit = { yaw: .75, pitch: .04, dist: 6.2, tx: 0, ty: 1.15, tz: 0 }, orbitTo = { ...orbit };
const look = { yaw: 0, pitch: -.06, q: null, base: null };
const marks = {};

const resize = () => {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  if (mode === 'camera') {                                 // نطابق زاوية عدسة الهاتف الخلفية: نحو 64 درجة للضلع الأطول
    const v = $('cam'), w = v.videoWidth || 720, h = v.videoHeight || 1280, f = Math.max(w, h) / 2 / Math.tan(THREE.MathUtils.degToRad(32));
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.min(h, w / camera.aspect) / 2 / f));
  } camera.updateProjectionMatrix();
};
addEventListener('resize', resize); resize();

/* ---------- النص المرافق والرواية ---------- */
const NAMES = { intro: 'المقدمة', win: 'النتيجة' };
let lastTold = null;
// الشريط السفلي: موجة متحركة والنص أثناء الكلام، ثم زر للإعادة بعد انتهائه
function caption(t) {
  if (t) { if ($('say').textContent !== t) $('say').textContent = t; } else $('say').textContent = '';
  $('say').hidden = !t; $('cap').hidden = !t && !lastTold;
  $('cap').classList.toggle('done', !t);
  $('again').lastElementChild.textContent = t ? 'إعادة' : `أعد سماع: ${NAMES[lastTold] || SPOTS[lastTold]?.label || 'السؤال'}`;
}
function voice(v) { document.body.dataset.voice = v; $('unlock').hidden = v !== 'blocked'; }
function guide(t) { $('guide').textContent = t || ''; $('guide').hidden = !t; }
async function tell(name) {
  stopFx();
  stall = 0;
  const me = playing = { name, t: 0, len: LEN[level][name], started: false };
  const parts = TEXT[level][name], total = parts.join('').length; let acc = 0;
  me.cues = parts.map(p => { const at = acc / total; acc += p.length; return { at, p }; });
  if (name !== 'wrong') lastTold = name;
  caption(parts[0]); voice('wait');
  const r = await sound.say(name);
  if (playing !== me || !r) return;
  me.live = r === 'on'; me.started = true; voice(r);
}
function stopFx() {
  playing = null; caption(''); voice('off');
  if (!camel) return;
  Object.assign(camel.fx, { jaw: 0, nostril: 0, ears: 0 }); world.sandTo = 0; sound.setWind(0);
  world.tank.visible = false; $('chip').hidden = !ruler;
}
function runStory(dt) {
  const u = camel.u, D = THREE.MathUtils.damp; let glow = 0, hump = 0, heat = 0;
  if (playing) {
    if (playing.live) {                                   // التوقيت يتبع الصوت الفعلي
      const was = playing.t;
      if (sound.ended) playing.t = playing.len + 1; else { playing.t = Math.min(sound.time, playing.len - .01); if (sound.el.paused) sound.nudge(); }
      // بعض الهواتف توقف الصوت بصمت عند فتح الكاميرا: نكمل النص ونعرض زر التشغيل
      stall = playing.t > was ? 0 : stall + dt;
      if (stall > 2.5) { stall = 0; playing.live = false; sound.hush(); voice('blocked'); }
    } else if (playing.started) playing.t += dt;
    const k = playing.t / playing.len, n = playing.name;
    if (k < 1) caption(playing.cues.filter(c => c.at <= k + .001).pop().p);
    if (SPOTS[n]) {
      const s = SPOTS[n]; u.uC.value.set(...s.glow); u.uR.value = s.r; u.uCol.value.set(0xff9a2e);
      glow = n === 'body' ? 0 : (.34 + .16 * Math.sin(playing.t * 4)) * (n === 'eye' ? Math.max(0, .5 - k * 2) : k < .45 || n === 'foot' ? 1 : .25);
    }
    if (n === 'hump' && k > .68) hump = 1;
    if (n === 'nose') { world.sandTo = calm ? .15 : k < .8 ? 1 : 0; sound.setWind(k < .8 ? .5 : 0); camel.fx.nostril = k > .3 ? 1 : 0; camel.fx.ears = 1; }
    if (n === 'mouth') {
      const w = world.tank; w.visible = true; w.scale.setScalar(camel.size);
      w.position.set(.75, 0, 1.75).multiplyScalar(camel.size).applyQuaternion(camel.root.quaternion).add(camel.root.position);
      world.water.scale.y = Math.max(.02, 1 - Math.max(0, k - .2) / .75); camel.fx.jaw = k > .2 && k < .95 ? .3 + .3 * Math.sin(playing.t * 9) : 0;
    }
    if (n === 'body') { heat = Math.sin(Math.min(1, k * 1.15) * Math.PI); const hot = THREE.MathUtils.smoothstep(k, .1, .5); $('chip').hidden = false; $('chip').textContent = `حرارة جسمه ${Math.round(34 + 7 * hot)}°`; u.uHeatCol.value.setRGB(.12 + .9 * hot, .35 - .15 * hot, .95 - .9 * hot); }
    if (k >= 1) { const was = n; stopFx(); onTold(was); }
  }
  u.uGlow.value = D(u.uGlow.value, glow, 5, dt); u.uHump.value = D(u.uHump.value, hump, 1.6, dt); u.uHeat.value = D(u.uHeat.value, heat * .85, 4, dt);
}
let hinted = false;
function onTold(n) {
  if (n === 'intro') met = true;
  if (n === 'intro' && !hinted) { hinted = true; guide(mode === 'studio' ? 'قرّب بإصبعين من رأسه لتظهر نقاط أخرى' : 'اقترب من رأسه لتظهر نقاط أخرى'); setTimeout(() => /^(اقترب|قرّب)/.test($('guide').textContent) && guide(''), 6000); }
}

/* ---------- نقاط اللمس ---------- */
function buildMarks() {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  const g = x.createRadialGradient(48, 48, 8, 48, 48, 46); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffe2ad'); g.addColorStop(.36, '#ffc26688'); g.addColorStop(1, '#ffc26600');
  x.fillStyle = g; x.fillRect(0, 0, 96, 96); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(48, 48, 26, 0, 7); x.stroke();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  for (const id in SPOTS) {
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false })), tag = label(SPOTS[id].label);
    dot.renderOrder = 18; tag.center.set(.5, -.35); scene.add(dot, tag); marks[id] = { dot, tag, a: 0, p: V() };
  }
}
function updateMarks(dt, t) {
  const on = placed && camel && !camel.goal && (mode !== 'home') && !(playing && SPOTS[playing.name]) && playing?.name !== 'win';
  const eye = camera.getWorldPosition(V());
  for (const id in marks) {
    const m = marks[id]; camel.spotWorld(id, m.p);
    const to = eye.clone().sub(m.p), d = to.length(), face = id === 'hump' ? .86 - Math.cos(Math.atan2(eye.x - camel.root.position.x, eye.z - camel.root.position.z) - camel.root.rotation.y) : to.normalize().dot(camel.spotNormal(id));
    m.a = THREE.MathUtils.damp(m.a, on && face > -.05 ? 1 : 0, 7, dt);
    const fov = 2 * d / camera.projectionMatrix.elements[5];            // ارتفاع المشهد عند هذه المسافة
    if (!quiz && fov > 3 * camel.size && (id === 'nose' || id === 'mouth')) { m.a = 0; }   // تفاصيل الوجه تظهر عند الاقتراب
    const s = fov * .05 * (1 + .1 * Math.sin(t * 3)) ;
    m.dot.position.copy(m.p); m.dot.scale.set(s, s, 1); m.dot.material.opacity = m.a; m.dot.visible = m.a > .02;
    const h = fov * .032; m.tag.position.copy(m.p); m.tag.scale.set(h * m.tag.userData.aspect, h, 1);
    m.tag.material.opacity = m.a * (quiz ? 0 : 1); m.tag.visible = m.dot.visible && !quiz;
  }
}
function pick(px, py) {
  let best = null, bd = 60;
  for (const id in marks) {
    if (marks[id].a < .4) continue;
    const p = marks[id].p.clone().project(camera); if (p.z > 1) continue;
    const d = Math.hypot((p.x + 1) / 2 * innerWidth - px, (1 - p.y) / 2 * innerHeight - py);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}
const ray = new THREE.Raycaster();
function rayAt(px, py) { ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), camera); return ray.ray; }
const bodyBox = new THREE.Box3();
function hitsBody(r) {
  const inv = camel.root.matrixWorld.clone().invert(), l = r.clone().applyMatrix4(inv);
  return !!l.intersectBox(bodyBox.set(V(-.45, 0, -.95), V(.45, 2.3, 1.9)), V());
}
function hitFloor(r) { return r.intersectPlane(new THREE.Plane(V(0, 1, 0), -floor), V()); }

function react() {
  camel.halt(); camel.fx.jaw = 1; camel.fx.ears = 1;
  sound.at(Math.random() < .5 ? 'camel_1' : 'camel_2', camel.bones.Head.getWorldPosition(V()), 1);
  setTimeout(() => { if (!playing || playing.name === 'intro') { camel.fx.jaw = 0; camel.fx.ears = 0; } }, 1900);
}

function tap(px, py) {
  if (!placed) {
    if (world.reticle.visible) { place(world.reticle.position, world.reticle.rotation.y); if (mode === 'slam') howTo(); }
    return;
  }
  const id = pick(px, py);
  if (quiz && id) {
    if (id === QUIZ[quiz.i][1]) { quiz.i++; if (quiz.i < QUIZ.length) tell(QUIZ[quiz.i][0]); else { react(); tell('win'); quiz = null; } }
    else tell('wrong');
    return;
  }
  if (id) return void tell(id);
  const r = rayAt(px, py);
  if (hitsBody(r)) return react();
  const f = hitFloor(r);
  if (f && mode !== 'studio' && f.distanceTo(camel.root.position) < 8) { stopIfSpot(); camel.walkTo(f, .15); }
}
const stopIfSpot = () => { if (playing && SPOTS[playing.name]) { sound.hush(); stopFx(); } };

/* ---------- الإيماءات: إصبع يلفّ الجمل، وإصبعان يحرّكانه على الأرض أو يلفّانه أو يغيّران حجمه ---------- */
const pts = new Map(); let moved = 0, pinch = null, first = null, kind = {};
const T = $('touch');
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const two = () => { const [a, b] = [...pts.values()], x = b[0] - a[0], y = b[1] - a[1]; return { d: Math.hypot(x, y), a: Math.atan2(y, x), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
const startTwo = () => { pinch = first = pts.size === 2 ? two() : null; kind = {}; };
T.addEventListener('pointerdown', e => { T.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; else { startTwo(); moved = 99; } });
T.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1) {
    moved += Math.hypot(dx, dy); if (moved < 9) return;
    if (mode === 'studio' || mode === 'home') { orbitTo.yaw -= dx * .006; orbitTo.pitch = THREE.MathUtils.clamp(orbitTo.pitch + dy * .005, -.25, 1.45); }
    else if (placed) { camel.halt(); camel.root.rotation.y += dx * .009; }
  } else if (pts.size === 2 && pinch) {
    const n = two(), was = pinch, k = n.d / (was.d || n.d); pinch = n;
    if (mode === 'studio' || mode === 'home') return zoom(k);
    if (!placed) return;
    // كل حركة تبدأ بعد حد صغير، كي لا يتغير الحجم دون قصد أثناء التحريك
    if (!kind.size && Math.abs(Math.log(n.d / first.d)) > .14) kind.size = true;
    if (!kind.turn && Math.abs(wrap(n.a - first.a)) > .2) kind.turn = true;
    if (!kind.move && Math.hypot(n.x - first.x, n.y - first.y) > 14) kind.move = true;
    if (kind.size) zoom(k);
    if (kind.turn) { camel.halt(); camel.root.rotation.y -= wrap(n.a - was.a) * 1.4; }
    if (kind.move) slide(n.x - was.x, n.y - was.y);
  }
});
// نحرّك موضع القدمين على الشاشة بقدر حركة الإصبع، ثم نسقطه على الأرض، فلا يرتفع الجمل أبدًا
function slide(dx, dy) {
  camel.halt();
  const eye = camera.getWorldPosition(V()), root = camel.root.position, s = root.clone().project(camera), far = 9;
  const dir = V(root.x - eye.x, 0, root.z - eye.z), dist = dir.length();
  let to = null;
  if (s.z < 1 && Math.abs(s.y) < 6) {
    ray.setFromCamera(new THREE.Vector2(s.x + 2 * dx / innerWidth, s.y - 2 * dy / innerHeight), camera);
    to = hitFloor(ray.ray);
  }
  if (!to) {                                               // القدمان خلف الكاميرا أو فوق الأفق
    const m = 2 * Math.max(1, dist) / camera.projectionMatrix.elements[5] / innerHeight, right = V(1, 0, 0).transformDirection(camera.matrixWorld).setY(0).normalize();
    to = root.clone().addScaledVector(right, dx * m).addScaledVector(dir.normalize(), -dy * m);
  }
  // لا نسمح بقفزة كبيرة قرب الأفق، ولا بالابتعاد أكثر من تسعة أمتار
  const step = to.sub(root).setY(0).clampLength(0, .35), next = root.clone().add(step), off = next.clone().sub(eye).setY(0);
  if (off.length() > far && off.length() > dist) off.setLength(Math.max(far, dist));
  root.set(eye.x + off.x, floor, eye.z + off.z);
}
// يعيد الجمل إلى الأرض أمام المستخدم مهما كان اتجاه الهاتف
function inFront() {
  const eye = camera.getWorldPosition(V()), e = camera.matrixWorld.elements;
  const f = Math.abs(e[9]) > .8 ? V(e[4], 0, e[6]).multiplyScalar(e[9] > 0 ? 1 : -1) : V(-e[8], 0, -e[10]);
  const d = 1 + (mode === 'camera' ? 3.6 : 2.6) * camel.sizeTo;
  return { p: V(eye.x, floor, eye.z).addScaledVector(f.normalize(), d), yaw: Math.atan2(-f.x, -f.z) + 1.05 };
}
function bringBack() {
  if (!placed) return;
  if (track) {                                             // نبدأ التتبع من جديد، فيزول أي انزياح في ارتفاع الأرض
    track.recenter(); camera.position.set(0, 1.4, 0); camera.quaternion.identity(); camera.updateMatrixWorld();
  }
  const { p, yaw } = inFront(); stopIfSpot(); camel.halt(); camel.root.position.copy(p); camel.root.rotation.y = yaw; navigator.vibrate?.(20);
}
for (const ev of ['pointerup', 'pointercancel']) T.addEventListener(ev, e => { const had = pts.delete(e.pointerId); startTwo(); if (ev === 'pointerup' && had && !pts.size && moved < 9) tap(e.clientX, e.clientY); });
T.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .001)); }, { passive: false });
function zoom(k) {
  if (mode === 'studio') orbitTo.dist = THREE.MathUtils.clamp(orbitTo.dist / k, 1.4, 12);
  else if (placed && mode !== 'home') { camel.sizeTo = THREE.MathUtils.clamp(camel.sizeTo * k, .12, 1.3); sizeText(); }
}
function sizeText() { $('size').textContent = Math.abs(camel.sizeTo - 1) < .03 ? 'صغّره' : 'حجمه الحقيقي'; }

/* ---------- الأوضاع ---------- */
function setMode(m) {
  mode = m; document.body.dataset.mode = m; $('home').hidden = m !== 'home'; $('hud').hidden = m === 'home';
  world.setStudio(m === 'home' || m === 'studio'); guide(''); $('dock').hidden = !(m === 'studio' || (placed && m !== 'home'));
  $('call').hidden = $('size').hidden = $('back').hidden = m === 'studio'; $('go').hidden = m !== 'studio'; showShot();
}
const showShot = () => { const b = $('shot'); if (b) b.hidden = !placed || mode === 'home'; };
function place(p, yaw) {
  placed = true; floor = p.y; world.reticle.visible = false;
  camel.halt(); camel.root.position.copy(p); camel.root.rotation.y = yaw; camel.root.visible = true;
  camel.size = .02; camel.sizeTo = 1; sizeText(); $('dock').hidden = false; guide(''); showShot();
  navigator.vibrate?.(30);
  if (met) react(); else tell('intro');                      // عرّفنا الراوي بالجمل في الصفحة، فلا نكرره
}
function leaveAR() {
  photo.close(); shot = null;
  sound.hush(); lastTold = null; stopFx(); quiz = null; ruler = false; world.ruler.visible = false; $('rule').setAttribute('aria-pressed', false); world.reticle.visible = false; $('chip').hidden = true;
  stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').hidden = true; $('cam').srcObject = null;
  if (track) { track.stop(); track = null; $('feed').hidden = true; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setAnimationLoop(tick); }
  camel.halt(); camel.root.position.set(0, 0, 0); camel.root.rotation.y = 0; camel.root.visible = true; camel.size = camel.sizeTo = 1; floor = 0; placed = true;
  Object.assign(orbitTo, { yaw: .75, pitch: .04, dist: near() }); camera.fov = 38; setMode('studio'); resize();
}
const near = () => innerWidth < innerHeight ? 6.6 : 4.6;
function toHome() { leaveAR(); orbitTo.dist = 6.2; setMode('home'); note(''); }
// الصفحة: استكشاف كامل للجمل. ومنها ينتقل الزر نفسه إلى الواقع المعزز، ثم يعود إليها
function explore(l) {
  level = document.body.dataset.level = l; met = hinted = false; sound.start(); sound.load(l); note('');
  placed = true; orbitTo.dist = near(); setMode('studio'); tell('intro');
  if (isIOS) slam.preload().catch(e => console.warn(e));
}

async function startXR() {
  const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation', 'camera-access'], domOverlay: { root: $('ui') } });
  session = s; placed = false; camel.root.visible = false; setMode('xr'); renderer.setClearAlpha(0);
  s.addEventListener('end', () => { session = null; xrHit = null; leaveAR(); });
  await renderer.xr.setSession(s);
  guide('حرّك هاتفك ببطء ووجّهه نحو الأرض');
  const viewer = await s.requestReferenceSpace('viewer'); xrHit = await s.requestHitTestSource({ space: viewer });
  s.requestLightProbe?.().then(p => { s.probe = p; }).catch(() => {});
}
function xrFrame(frame) {
  if (!frame || !session) return;
  const ref = renderer.xr.getReferenceSpace();
  if (!placed && xrHit) {
    const pose = frame.getHitTestResults(xrHit)[0]?.getPose(ref), e = pose?.transform.matrix;
    const now = performance.now(); session.t0 ??= now;
    // سطح أفقي فقط. وإن تأخر العثور عليه نقبل أي سطح أخفض من الهاتف بوضوح
    const flat = e && (e[5] > .85 || (now - session.t0 > 9000 && e[13] < camera.position.y - .7));
    world.reticle.visible = !!flat;
    if (flat) {
      world.reticle.position.set(e[12], e[13], e[14]);
      const c = camera.position; world.reticle.rotation.y = Math.atan2(c.x - e[12], c.z - e[14]) + .9;
      guide('يحتاج نحو 3 أمتار. المس الشاشة ليقف الجمل هنا');
    } else guide('حرّك هاتفك ببطء ووجّهه نحو الأرض');
  }
  const est = session.probe && frame.getLightEstimate?.(session.probe);
  if (est) {
    const d = est.primaryLightDirection, i = est.primaryLightIntensity, m = Math.max(i.x, i.y, i.z);
    if (d.y > .25) world.sunDir.lerp(V(d.x, d.y, d.z).normalize(), .04);
    if (m > 0) world.sun.color.lerp(new THREE.Color(.5 + .5 * i.x / m, .5 + .5 * i.y / m, .5 + .5 * i.z / m), .04);
  }
}

// آيفون: المحرّك يتتبع المشي، والأرض عند الارتفاع صفر
let still = 0;
async function startSlam() {
  const ask = E => typeof E !== 'undefined' && E.requestPermission ? E.requestPermission().catch(() => 'denied') : null;
  const motion = [ask(window.DeviceMotionEvent), ask(window.DeviceOrientationEvent)];   // قبل أي انتظار، ليقبلها Safari من اللمسة نفسها
  $('go').disabled = true; note('نجهّز تتبّع الحركة…');
  try {
    if ((await Promise.all(motion)).includes('denied')) return note('يحتاج الجمل إلى إذن الحركة ليثبت في مكانه. أغلق الصفحة وافتحها من جديد، ثم اختر «سماح».');
    $('feed').hidden = false;
    track = await slam.run($('feed'), {
      pose: r => {
        if (mode !== 'slam') return;
        camera.position.copy(r.position); camera.quaternion.copy(r.rotation);
        camera.projectionMatrix.fromArray(r.intrinsics); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        still = r.trackingStatus === 'NORMAL' ? still + 1 : 0;
      },
      draw: () => mode === 'slam' && tick(performance.now()),
      lost: () => { leaveAR(); note('توقف تتبّع الحركة. ابدأ من جديد.'); },
    });
    note(''); placed = false; still = 0; camel.root.visible = false; floor = 0; session = null; aimT = 0;
    renderer.setAnimationLoop(null); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); setMode('slam'); resize(); renderer.setClearAlpha(0);
  } catch (e) {
    $('feed').hidden = true; console.error(e);
    if (e.name === 'NotAllowedError') note('لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، ثم أعد المحاولة.');
    else { note(''); await startCamera(); }                 // لا يعمل المحرّك هنا: نعرض الجمل من دون تتبّع المشي
  } finally { $('go').disabled = false; }
}
let aimT = 0;
function aimSlam(dt) {
  aimT += dt;
  const c = camera.position, d = V(0, 0, -1).applyQuaternion(camera.quaternion), k = d.y < -.12 ? -c.y / d.y : 99, p = c.clone().addScaledVector(d, k);
  const seen = still > 10 || aimT > 6, ok = seen && Math.hypot(p.x - c.x, p.z - c.z) < 7;
  world.reticle.visible = ok;
  if (!ok) return guide(seen ? 'وجّه هاتفك نحو الأرض أمامك' : 'وجّه هاتفك نحو الأرض، وحرّكه ببطء يمينًا ويسارًا');
  world.reticle.position.set(p.x, 0, p.z); world.reticle.rotation.y = Math.atan2(c.x - p.x, c.z - p.z) + .9;
  guide('يحتاج نحو 3 أمتار. المس الشاشة ليقف الجمل هنا');
}

// وضع الكاميرا: للأجهزة التي لا تدعم WebXR. يلتفت المشهد مع الهاتف، لكنه لا يتتبع المشي
async function startCamera() {
  const ask = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission;
  const motion = ask ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : null;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }); }
  catch (e) { note(e.name === 'NotAllowedError' ? 'لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، أو افتح الرابط في Chrome أو Safari.' : 'لم نجد كاميرا على هذا الجهاز. يمكنك متابعة استكشاف الجمل هنا.'); return; }
  await motion;
  const v = $('cam'); v.srcObject = stream; v.hidden = false; v.play().catch(() => {});
  look.q = look.base = null; look.yaw = 0; look.pitch = -.06; placed = false; setMode('camera'); resize(); v.onloadedmetadata = resize; renderer.setClearAlpha(0);
  place(V(.1, 0, -4.6), 1.05); howTo();
  setTimeout(() => { if (mode === 'camera' && !look.q) guide('هاتفك لا يشارك حركته مع المتصفح، فلن يثبت الجمل حين تديره. أغلق الصفحة وافتحها من جديد، ثم اختر «سماح».'); }, 7000);
}
addEventListener('deviceorientation', e => {
  if (e.beta == null || mode !== 'camera') return;
  const r = Math.PI / 180, o = (screen.orientation?.angle ?? window.orientation ?? 0) * r;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta * r, e.alpha * r, -e.gamma * r, 'YXZ'))
    .multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -o));
  if (!look.base) { const f = V(0, 0, -1).applyQuaternion(q); look.base = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, -f.z)); }
  look.q = q.premultiply(look.base);
});
function howTo() { const t = 'لفّه بإصبع واحد، وحرّكه بإصبعين'; guide(t); setTimeout(() => $('guide').textContent === t && guide(''), 6000); }
let noteT = 0;
function note(t) { $('note').textContent = t; $('note').hidden = !t; clearTimeout(noteT); if (t && !/^نجهّز/.test(t)) noteT = setTimeout(note, 12000, ''); }

/* ---------- الأزرار ---------- */
$('go').onclick = async () => {
  sound.start(); sound.hush(); stopFx(); quiz = null; note('');
  try {
    if (await navigator.xr?.isSessionSupported?.('immersive-ar').catch(() => false)) return await startXR();
    await (isIOS ? startSlam() : startCamera());
  } catch (e) { console.error(e); if (session) session.end(); note('تعذّر بدء الواقع المعزز على هذا الجهاز. يمكنك متابعة استكشاف الجمل هنا.'); }
};
for (const l of ['kids', 'school']) $(l).onclick = () => explore(l);
$('close').onclick = () => session ? session.end() : mode === 'studio' ? toHome() : leaveAR();
$('mute').onclick = e => { const m = !sound.muted; sound.mute(m); e.currentTarget.setAttribute('aria-pressed', m); e.currentTarget.lastElementChild.textContent = m ? 'مكتوم' : 'الصوت'; };
$('again').onclick = () => { sound.start(); if (lastTold) tell(lastTold); };
$('unlock').onclick = () => { sound.start(); if (lastTold) tell(lastTold); };
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.el.pause(); else sound.nudge(); });
$('call').onclick = () => { stopIfSpot(); const p = camera.getWorldPosition(V()); p.y = floor; sound.at('camel_1', camel.root.position, .8); camel.walkTo(p, .5 + 2.6 * camel.sizeTo, () => react()); };
$('back').onclick = bringBack;
$('rule').onclick = e => { ruler = !ruler; e.currentTarget.setAttribute('aria-pressed', ruler); $('chip').hidden = !ruler; };
$('size').onclick = () => { camel.halt(); camel.sizeTo = Math.abs(camel.sizeTo - 1) < .03 ? .2 : 1; sizeText(); };
$('quiz').onclick = () => { quiz = { i: 0 }; camel.halt(); tell('quiz'); };
for (const b of document.querySelectorAll('#hud button')) b.addEventListener('beforexrselect', e => e.preventDefault());

/* ---------- الإطار ---------- */
let last = 0, chipT = 0;
function tick(ms, frame) {
  const t = ms / 1000, dt = Math.min(.05, Math.max(0, t - last)); last = t; step(dt, t, frame);
}
function step(dt, t, frame) {
  if (mode === 'home' || mode === 'studio') {
    for (const k in orbit) orbit[k] = THREE.MathUtils.damp(orbit[k], orbitTo[k], 6, dt);
    if (mode === 'home' && !calm) orbitTo.yaw += dt * .02 * Math.cos(t * .12);
    // على شاشة عمودية يبتعد المشهد ليظهر الجمل كاملًا
    const portrait = camera.aspect < 1, far = mode === 'home' && portrait ? 1.42 : 1, foc = playing && mode === 'studio' && SPOTS[playing.name] && !/body|mouth/.test(playing.name) ? camel.spotWorld(playing.name) : null;
    orbitTo.tx = foc ? foc.x : 0; orbitTo.ty = foc ? Math.max(.5, foc.y - .1) : 1.15; orbitTo.tz = foc ? foc.z : portrait ? .15 : .1;
    const d = orbit.dist * far * (foc ? { hump: .55, foot: .42, eye: .3, nose: .34 }[playing.name] : 1), cp = Math.cos(orbit.pitch);
    camera.position.set(orbit.tx + Math.sin(orbit.yaw) * cp * d, Math.max(.12, orbit.ty + Math.sin(orbit.pitch) * d), orbit.tz + Math.cos(orbit.yaw) * cp * d);
    camera.lookAt(orbit.tx, orbit.ty - (mode === 'studio' && portrait ? d * .06 : 0), orbit.tz);
  } else if (mode === 'camera') {
    camera.position.set(0, 1.5, 0);
    if (look.q) camera.quaternion.slerp(look.q, .5); else camera.quaternion.setFromEuler(new THREE.Euler(look.pitch, look.yaw, 0, 'YXZ'));
  }
  camera.updateMatrixWorld();
  if (mode === 'xr') xrFrame(frame);
  if (mode === 'slam' && !placed) aimSlam(dt);
  if (placed && camel && mode !== 'home' && mode !== 'studio') { camel.root.position.y = floor; }
  if (camel?.root.visible) {
    const eye = camera.getWorldPosition(V());
    camel.update(dt, eye); runStory(dt); updateMarks(dt, t); world.follow(camel.root, camel.size);
    world.ruler.visible = ruler; if (ruler) { world.ruler.scale.setScalar(camel.size); world.ruler.position.set(.85, 0, 0).multiplyScalar(camel.size).applyQuaternion(camel.root.quaternion).add(camel.root.position); world.ruler.rotation.y = camel.root.rotation.y; }
    if (ruler && playing?.name !== 'body' && t - chipT > .25) { chipT = t; $('chip').textContent = measure(eye); }
    world.update(dt, mode !== 'home' && mode !== 'studio' ? V(eye.x, floor, eye.z) : V(orbit.tx, 0, orbit.tz)); sound.listen(camera);
  } else for (const id in marks) marks[id].dot.visible = marks[id].tag.visible = false;
  renderer.render(scene, camera);
  if (shot) { const s = shot; shot = null; try { s.ok(picture(frame)); } catch (e) { s.no(e); } }
}
// الصورة تُؤخذ داخل الإطار نفسه، بعد إخفاء النقاط والأسماء
let shot = null;
function picture(frame) {
  const hide = [world.ruler, world.reticle, ...Object.values(marks).flatMap(m => [m.dot, m.tag])].filter(o => o.visible);
  for (const o of hide) o.visible = false;
  try {
    if (mode === 'xr') {                                   // أندرويد: صورة الكاميرا متاحة إن سمح بها المتصفح
      const v = frame?.getViewerPose(renderer.xr.getReferenceSpace())?.views[0], tex = v?.camera && renderer.xr.getCameraTexture(v.camera);
      if (!tex) return null;
      const eye = renderer.xr.getCamera().cameras[0], w = 1080, h = Math.round(w * v.camera.height / v.camera.width);
      return renderOver(THREE, renderer, scene, eye, tex, w, h);
    }
    renderer.render(scene, camera);
    return compose([...(mode === 'slam' ? [$('feed')] : mode === 'camera' ? [$('cam')] : []), renderer.domElement]);
  } finally { for (const o of hide) o.visible = true; }
}
const photo = new Photo({ root: $('ui'), name: 'camel', title: 'أنا والجمل العربي', grab: () => new Promise((ok, no) => { shot = { ok, no }; }),
  onCount: n => { if (n === 1 && !playing && camel) react(); } });
photo.button.id = 'shot'; $('hud').append(photo.button);
photo.button.addEventListener('beforexrselect', e => e.preventDefault());
function measure(eye) {
  if (mode !== 'xr' && mode !== 'slam') return 'قمة السنام: 2.15 م';
  const d = Math.hypot(eye.x - camel.root.position.x, eye.z - camel.root.position.z), up = Math.round((2.15 * camel.size - (eye.y - floor)) * 100);
  return `بعدك عنه ${d.toFixed(1)} م. ${up >= 0 ? `سنامه أعلى من هاتفك بـ ${up} سم` : `هاتفك أعلى من سنامه بـ ${-up} سم`}`;
}

/* ---------- البداية ---------- */
renderer.setAnimationLoop(tick);
try {
  await Promise.all([document.fonts.load('600 44px Alexandria', 'السنام 2'), document.fonts.load('700 40px Ruqaa', 'الجمل')]).catch(() => {});
  camel = await loadCamel('assets/camel.glb', k => { $('load').firstElementChild.style.transform = `scaleX(${k})`; });
  camel.onStep = i => sound.at(i % 2 ? 'camel_step_1' : 'camel_step_2', camel.root.position, .7 * camel.size);
  scene.add(camel.root); buildMarks(); placed = true;
  $('load').hidden = true; $('levels').hidden = false;
} catch (e) { console.error(e); $('load').querySelector('span').textContent = 'تعذّر تحميل الجمل. تحقق من الاتصال ثم أعد فتح الصفحة.'; }
if (new URLSearchParams(location.search).has('test')) window.app = { renderOver, photo, THREE, tick, renderer, camera, world, camel, marks, orbit, orbitTo, step, tell, tap, setMode, place, look, bringBack, get mode() { return mode; }, sound, get playing() { return playing; }, get quiz() { return quiz; } };
