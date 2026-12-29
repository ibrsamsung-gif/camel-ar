import * as THREE from 'three';
import { loadAnimal } from './animal.js?v=32';
import { World } from './world.js?v=32';
import { Marks } from './marks.js?v=32';
import { Sound } from './sound.js?v=32';
import { Photo, compose, renderOver, backCamera } from './photo.js?v=32';
import * as slam from './slam.js?v=32';
import { QR } from './share/qr.js?v=32';
import { startScreen, glint } from './share/start.js?v=1';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const data = async f => { const r = await fetch(`animals/${f}?v=32`); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
const QUIZ = ['quiz', 'quiz2', 'quiz3'];                   // نصوص الأسئلة، وإجاباتها في quiz من ملف الحيوان

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
const camera = new THREE.PerspectiveCamera(38, 1, .05, 400);
const world = new World(renderer), { scene } = world, sound = new Sound();
let pet, cfg, SPOTS = {}, TEXT, LEN, mode = 'home', placed = false, playing = null, quiz = null, xrHit = null, session = null, stream = null, track = null, floor = 0, stall = 0, ruler = false, level = 'school', met = false;
const orbit = { yaw: .75, pitch: .04, dist: 6.2, tx: 0, ty: 1.15, tz: 0 }, orbitTo = { ...orbit };
const look = { yaw: 0, pitch: -.06, q: null, base: null };
const word = k => cfg.words?.[k] || { call: 'نادِه', small: 'صغّره', big: 'كبّره', real: 'حجمه الحقيقي', size: 'حجمه', go: 'عرض بالواقع المعزز' }[k];

const resize = () => {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  if (mode === 'camera') {                                 // نطابق زاوية عدسة الهاتف الخلفية: نحو 64 درجة للضلع الأطول
    const v = $('cam'), w = v.videoWidth || 720, h = v.videoHeight || 1280, f = Math.max(w, h) / 2 / Math.tan(THREE.MathUtils.degToRad(32));
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.min(h, w / camera.aspect) / 2 / f));
  } camera.updateProjectionMatrix();
};
addEventListener('resize', () => { shift = -1; resize(); }); resize();

/* ---------- النص المرافق والرواية ---------- */
const NAMES = { intro: 'المقدمة', win: 'النتيجة' };
let lastTold = null;
// الشريط السفلي: موجة متحركة والنص أثناء الكلام، ثم زر للإعادة بعد انتهائه
function caption(t) {
  if (!t && quiz) t = TEXT[level][QUIZ[quiz.i]].at(-1);     // السؤال يبقى مكتوبًا حتى يُجاب عنه
  if (t) { if ($('say').textContent !== t) $('say').textContent = t; } else $('say').textContent = '';
  $('say').hidden = !t; $('cap').hidden = !t && !lastTold;
  $('cap').classList.toggle('done', !t); $('replay').disabled = !lastTold;
  $('again').lastElementChild.textContent = t ? 'إعادة' : `أعد سماع: ${NAMES[lastTold] || SPOTS[lastTold]?.label || 'السؤال'}`;
}
function voice(v) { document.body.dataset.voice = v; $('unlock').hidden = v !== 'blocked'; }
function guide(t) { $('guide').textContent = t || ''; $('guide').hidden = !t; }
async function tell(name) {
  stopFx();
  stall = 0;
  const me = playing = { name, t: 0, len: LEN[level][name], started: false };
  pet.begin(name);
  if (mode === 'studio' && SPOTS[name]?.view !== undefined) orbitTo.yaw = orbit.yaw + wrap(SPOTS[name].view * (pet.flip[name] ? -1 : 1) - orbit.yaw);   // ندور لنرى الجزء من أفضل زاوية
  const parts = TEXT[level][name], total = parts.join('').length; let acc = 0;
  me.cues = parts.map(p => { const at = acc / total; acc += p.length; return { at, p }; });
  if (name !== 'wrong') lastTold = name;
  caption(parts[0]); voice('wait');
  const r = await sound.say(name);
  if (playing !== me || !r) return;
  me.live = r === 'on'; me.started = true; voice(r);
}
const showChip = t => { $('chip').hidden = false; $('chip').textContent = t; };
const ctx = { world, sound, calm, chip: showChip };
function stopFx() {
  playing = null; caption(''); voice('off');
  if (!pet) return;
  pet.end(ctx); $('chip').hidden = !ruler;
}
function runStory(dt) {
  sound.duck(!!playing?.live);
  if (!playing) return;
  if (playing.live) {                                     // التوقيت يتبع الصوت الفعلي
    const was = playing.t;
    if (sound.ended) playing.t = playing.len + 1; else { playing.t = Math.min(sound.time, playing.len - .01); if (sound.el.paused) sound.nudge(); }
    // بعض الهواتف توقف الصوت بصمت عند فتح الكاميرا: نكمل النص ونعرض زر التشغيل
    stall = playing.t > was ? 0 : stall + dt;
    if (stall > 2.5) { stall = 0; if (!sound.rescue(playing.t)) { playing.live = false; sound.hush(); voice('blocked'); } }
  } else if (playing.started) playing.t += dt;
  const k = playing.t / playing.len, n = playing.name;
  if (k < 1) caption(playing.cues.filter(c => c.at <= k + .001).pop().p);
  if (SPOTS[n]) pet.story(n, Math.min(1, k), playing.t, ctx);
  if (k >= 1) { stopFx(); onTold(n); }
}
let hinted = false;
function onTold(n) {
  if (n === 'intro') { met = true; if (mode === 'studio') setTimeout(glint, 500); }
  if (n === cfg.sounds.after && !pet.act) react();          // نسمعه بوضوح بعد أن يسكت الراوي
  if (n === 'intro' && !hinted && cfg.hint) { hinted = true; guide(mode === 'studio' ? `قرّب بإصبعين من ${cfg.hint} لتظهر نقاط أخرى` : `اقترب من ${cfg.hint} لتظهر نقاط أخرى`); setTimeout(() => /^(اقترب|قرّب)/.test($('guide').textContent) && guide(''), 6000); }
}

/* ---------- نقاط اللمس ---------- */
const marks = new Marks(scene, () => ['top', 'go-home', 'chip', 'shot', 'dots', 'guide', 'unlock', 'cap', 'dock'].map(i => $(i)).filter(e => e && !e.hidden && e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
const marksOn = () => placed && pet && !pet.goal && mode !== 'home' && !((mode === 'studio' || mode === 'xr') && playing && SPOTS[playing.name]) && playing?.name !== 'win';
const pick = (x, y) => marks.pick(x, y);
const ray = new THREE.Raycaster();
function rayAt(px, py) { ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), camera); return ray.ray; }
function hitFloor(r) { return r.intersectPlane(new THREE.Plane(V(0, 1, 0), -floor), V()); }

function react() {
  if (due) return;                                         // ترحيبه عند فتح صفحته قادم بعد لحظة: greet
  pet.halt(); pet.react();
  if (cfg.react?.cues) return;                              // صوته يأتي مع حركة الفم: onCue
  const c = cfg.sounds.call; if (c.length) sound.at(c[Math.random() * c.length | 0], pet.middle(), 1, mode === 'home');
}

function tap(px, py) {
  if (!placed) {
    if (world.reticle.visible) { place(world.reticle.position, world.reticle.rotation.y); if (mode === 'slam') howTo(); }
    return;
  }
  const id = pick(px, py) || aimed; aimed = null;           // aimed: ما كان تحت الإصبع لحظة نزوله
  if (quiz && id) {
    if (id === cfg.quiz[quiz.i]) { quiz.i++; if (quiz.i < QUIZ.length) tell(QUIZ[quiz.i]); else { endQuiz(); react(); tell('win'); } }
    else tell('wrong');
    return;
  }
  if (quiz) return hint('المس إحدى النقاط المضيئة', 2500);
  if (id) return void tell(id);
  const r = rayAt(px, py);
  if (pet.hit(r)) return react();
  const f = hitFloor(r);
  if (f && mode !== 'studio' && f.distanceTo(pet.root.position) < 8) { stopIfSpot(); pet.walkTo(f, .15); }
}
function endQuiz() { quiz = null; $('quiz').textContent = 'اختبرني'; }
// حيوان كبير وقريب قد تخرج نقاطه كلها من الشاشة، أو تختبئ نقطة السؤال في الجهة الأخرى: نرشد بدل أن تضيع اللمسات
const SEEK = 'تراجع قليلًا أو لُفّه بإصبعك لترى نقاط الشرح', SEEKQ = 'لا ترى الجزء المطلوب؟ تراجع قليلًا أو لُفّه بإصبعك';
let seekT = 0;
function seek(dt) {
  const told = $('guide').textContent, mine = told === SEEK || told === SEEKQ, need = marksOn() && (quiz || !marks.off) && mode !== 'studio' && !marks.seen(quiz ? cfg.quiz[quiz.i] : '');
  if (!need) { seekT = 0; if (mine) guide(''); return; }
  if ((seekT += dt) > 3 && (mine || $('guide').hidden)) guide(quiz ? SEEKQ : SEEK);
}
const stopIfSpot = () => { if (playing && SPOTS[playing.name]) { sound.hush(); stopFx(); } };

/* ---------- الإيماءات: إصبع يلفّ الحيوان، وإصبعان يحرّكانه على الأرض أو يلفّانه أو يغيّران حجمه ---------- */
const pts = new Map(), SLIP = 14; let moved = 0, down = [0, 0], aimed = null, pinch = null, first = null, kind = {};
const T = $('touch');
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const two = () => { const [a, b] = [...pts.values()], x = b[0] - a[0], y = b[1] - a[1]; return { d: Math.hypot(x, y), a: Math.atan2(y, x), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
const startTwo = () => { pinch = first = pts.size === 2 ? two() : null; kind = { lock: !!pet && pet.sizeTo === 1 }; };   // الحجم الحقيقي لا يتغير بالأصابع، بل بالزر وحده
T.addEventListener('pointerdown', e => { T.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) { moved = 0; down = [e.clientX, e.clientY]; aimed = placed && pet ? pick(...down) : null; } else { startTwo(); moved = 99; } });
T.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1) {
    moved = Math.max(moved, Math.hypot(e.clientX - down[0], e.clientY - down[1])); if (moved < SLIP) return;   // بُعد الإصبع عن موضع نزوله، لا مجموع ارتجافه
    if (mode === 'studio' || mode === 'home') { orbitTo.yaw -= dx * .006; orbitTo.pitch = THREE.MathUtils.clamp(orbitTo.pitch + dy * .005, -.25, 1.45); }
    else if (placed) { pet.halt(); pet.root.rotation.y += dx * .009; }
  } else if (pts.size === 2 && pinch) {
    const n = two(), was = pinch, k = n.d / (was.d || n.d); pinch = n;
    if (mode === 'studio' || mode === 'home') return zoom(k);
    if (!placed) return;
    // كل حركة تبدأ بعد حد صغير، كي لا يتغير الحجم دون قصد أثناء التحريك
    if (!kind.size && Math.abs(Math.log(n.d / first.d)) > .14) kind.size = true;
    if (kind.size && kind.lock) { if (!kind.told && Math.abs(Math.log(n.d / first.d)) > .3) { kind.told = true; hint(`الحجم مثبّت على الحقيقي. لتغييره المس «${$('size').textContent}» أولًا.`); } }
    if (!kind.turn && Math.abs(wrap(n.a - first.a)) > .2) kind.turn = true;
    if (!kind.move && Math.hypot(n.x - first.x, n.y - first.y) > 14) kind.move = true;
    if (kind.size && !kind.lock) zoom(k);
    if (kind.turn) { pet.halt(); pet.root.rotation.y -= wrap(n.a - was.a) * 1.4; }
    if (kind.move) slide(n.x - was.x, n.y - was.y);
  }
});
// نحرّك موضع القدمين على الشاشة بقدر حركة الإصبع، ثم نسقطه على الأرض، فلا يرتفع الحيوان أبدًا
function slide(dx, dy) {
  pet.halt();
  const eye = camera.getWorldPosition(V()), root = pet.root.position, s = root.clone().project(camera), far = 9;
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
// يعيد الحيوان إلى الأرض أمام المستخدم مهما كان اتجاه الهاتف
function inFront() {
  const eye = camera.getWorldPosition(V()), e = camera.matrixWorld.elements;
  const f = Math.abs(e[9]) > .8 ? V(e[4], 0, e[6]).multiplyScalar(e[9] > 0 ? 1 : -1) : V(-e[8], 0, -e[10]);
  const d = 1 + (mode === 'camera' ? 3.6 : 2.6) * pet.extTo;
  return { p: V(eye.x, floor, eye.z).addScaledVector(f.normalize(), d), yaw: Math.atan2(-f.x, -f.z) + 1.05 };
}
function bringBack() {
  if (!placed) return;
  if (track) {                                             // نبدأ التتبع من جديد، فيزول أي انزياح في ارتفاع الأرض
    track.recenter(); camera.position.set(0, 1.4, 0); camera.quaternion.identity(); camera.updateMatrixWorld();
  }
  const { p, yaw } = inFront(); stopIfSpot(); pet.halt(); pet.root.position.copy(p); pet.root.rotation.y = yaw; navigator.vibrate?.(20);
}
for (const ev of ['pointerup', 'pointercancel']) T.addEventListener(ev, e => { const had = pts.delete(e.pointerId); startTwo(); if (ev === 'pointerup' && had && !pts.size && moved < SLIP) tap(e.clientX, e.clientY); });
T.addEventListener('touchend', e => e.preventDefault(), { passive: false });   // وإلا نقل المتصفح النقرة إلى أقرب زر، فأغلق العرض أو غيّر الحجم
T.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .001)); }, { passive: false });
function zoom(k) {
  if (mode === 'studio') orbitTo.dist = THREE.MathUtils.clamp(orbitTo.dist / k, cfg.view.min, cfg.view.max);
  else if (placed && mode !== 'home') { pet.sizeTo = THREE.MathUtils.clamp(pet.sizeTo * k, cfg.sizes.min, cfg.sizes.max); sizeText(); }
}
// زر الحجم يبدّل بين الحجم الحقيقي والحجم الآخر: أصغر للحيوان الكبير، وأكبر للصغير
const isReal = () => Math.abs(pet.sizeTo - 1) < .03, other = () => cfg.sizes.alt || cfg.sizes.start;
function sizeText() { $('size').textContent = isReal() ? word(other() > 1 ? 'big' : 'small') : word('real'); }

/* ---------- الأوضاع ---------- */
function setMode(m) {
  trackingReset(); $('plain').hidden = m !== 'camera';
  mode = m; document.body.dataset.mode = m; $('home').hidden = m !== 'home'; if (m !== 'home') $('hear').hidden = true; $('hud').hidden = m === 'home';
  world.setStudio(m === 'home' || m === 'studio'); guide(''); $('dock').hidden = !(m === 'studio' || (placed && m !== 'home'));
  $('call').hidden = $('size').hidden = $('back').hidden = m === 'studio'; $('go').hidden = m !== 'studio'; $('replay').hidden = m === 'studio'; showShot();
}
const showShot = () => { for (const i of ['shot', 'dots']) if ($(i)) $(i).hidden = !placed || mode === 'home'; };
function place(p, yaw) {
  placed = true; floor = p.y; world.reticle.visible = false;
  const eye = camera.getWorldPosition(V()), away = V(p.x - eye.x, 0, p.z - eye.z), free = cfg.clear || 0;
  if (away.length() < free) p = p.clone().add(away.clone().setLength(free - away.length() || .01));   // كي لا يقف المشاهد داخل حيوان كبير
  pet.halt(); pet.root.position.copy(p); pet.root.rotation.y = yaw; pet.root.visible = true;
  pet.sizeTo = cfg.sizes.start; pet.size = cfg.sizes.start * .02; sizeText(); $('dock').hidden = false; guide(''); showShot();
  navigator.vibrate?.(30);
  if (mode === 'xr' && met) return react();                  // عرّفنا الراوي بالحيوان في الصفحة، فلا نكرره
  // آيفون: نسمع الحيوان أولًا ثم الشرح، ولو سمعناه في الصفحة
  if (mode !== 'xr' && cfg.sounds.call.length && !sound.muted) due = { at: performance.now(), then: () => (mode === 'slam' || mode === 'camera') && !playing && !quiz && tell('intro') };
  else tell('intro');
}
function leaveAR() {
  photo.close(); shot = null; due = null;
  sound.hush(); lastTold = null; endQuiz(); stopFx(); ruler = false; world.ruler.visible = false; $('rule').setAttribute('aria-pressed', false); world.reticle.visible = false; $('chip').hidden = true;
  if (isIOS && (track || stream)) sound.renew();
  stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').hidden = true; $('cam').srcObject = null;
  if (track) { track.stop(); track = null; $('feed').hidden = true; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setAnimationLoop(tick); }
  pet.halt(); pet.root.position.set(0, 0, 0); pet.root.rotation.y = 0; pet.root.visible = true; pet.size = pet.sizeTo = cfg.sizes.start; floor = 0; placed = true;
  Object.assign(orbitTo, { yaw: .75, pitch: .04, dist: near() }); camera.fov = 38; setMode('studio'); resize();
}
const near = () => innerWidth < innerHeight ? cfg.view.tall : cfg.view.wide;
function toHome() { leaveAR(); orbitTo.dist = cfg.view.home; setMode('home'); note(''); }
// الصفحة: استكشاف كامل للجمل. ومنها ينتقل الزر نفسه إلى الواقع المعزز، ثم يعود إليها
function prepare(l) { level = document.body.dataset.level = l; met = hinted = false; sound.start(); sound.load(l, pet.id, Object.keys(TEXT[l])); note(''); }
function explore(l) {
  prepare(l);
  placed = true; orbitTo.dist = near(); setMode('studio');
  if (due && !sound.muted && cfg.sounds.call.length) due = { at: performance.now(), then: () => mode === 'studio' && !playing && !met && tell('intro') };   // نسمع الحيوان أولًا، ثم الراوي
  else { due = null; tell('intro'); }
  if (isIOS) slam.preload().catch(e => console.warn(e));
}

/* صوت الحيوان فور فتح صفحته. المتصفح يمنع الصوت قبل أول لمسة إن فُتحت الصفحة من رابط أو رمز QR،
   فيظهر تلميح صغير، وأول لمسة في أي مكان تُسمعه. الحيوان الصامت يتحرك فقط. */
let due = null;
function greet() {
  if (!due) return; if (document.body.dataset.greet && !due.then) { due.at = performance.now(); return; }   // الترحيب أولًا، ثم نداء الحيوان
  const t = (performance.now() - due.at) / 1000, loud = cfg.sounds.call.length && !sound.muted, late = due.then && t > 3, ok = !loud || (sound.on && sound.fxReady);
  $('hear').hidden = !(mode === 'home' && loud && !sound.on && t > .5);
  if (!ok && !late) return;
  const then = due.then; due = null;
  if (ok) react();
  if (then) setTimeout(then, ok ? 2800 : 0);
}
for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(ev, () => { if (!sound.on || !sound.unlocked || sound.stale) sound.start(); }, { capture: true, passive: true });
/* حال الصوت لبقية الموقع، لينخفض صوت الخلفية: 0 لا أحد يتكلم، 1 الحيوان، 2 الراوي، 3 المشهد متوقف */
let focus = 0;
function tellFocus() {
  const n = frozen ? 3 : playing?.live ? 2 : sound.calls.size ? 1 : 0;
  if (n !== focus) dispatchEvent(new CustomEvent('sound-focus', { detail: { level: focus = n } }));
}
// كتم واحد للموقع كله، يبقى محفوظًا
function setMute(m, say = true) {
  if (m === sound.muted) return;
  sound.mute(m); $('mute').setAttribute('aria-pressed', m); $('mute').lastElementChild.textContent = m ? 'مكتوم' : 'الصوت';
  if (say) { try { localStorage.setItem('muted', m ? 1 : 0); } catch {} dispatchEvent(new CustomEvent('sound-mute', { detail: { on: m } })); }
}
addEventListener('sound-mute', e => setMute(!!e.detail?.on, false));

let opening = false;
async function startXR() {
  // فتح الكاميرا والتتبّع يشغل الهاتف ثانية أو أكثر: نوقف رسم الصفحة حتى ينتهي، ونخبر المستخدم فورًا
  opening = true; note('نفتح الواقع المعزز…');
  let s; try { s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation', 'camera-access'], domOverlay: { root: $('ui') } }); } finally { opening = false; note(''); }
  session = s; placed = false; pet.root.visible = false; setMode('xr'); renderer.setClearAlpha(0);
  s.addEventListener('end', () => { session = null; xrHit = null; leaveAR(); });
  await renderer.xr.setSession(s);
  guide('حرّك هاتفك ببطء ووجّهه نحو الأرض');
  const viewer = await s.requestReferenceSpace('viewer'); xrHit = await s.requestHitTestSource({ space: viewer });
  s.requestLightProbe?.().then(p => { s.probe = p; }).catch(() => {});
}
function xrFrame(frame, dt) {
  if (!frame || !session) return;
  const ref = renderer.xr.getReferenceSpace(), view = frame.getViewerPose(ref);
  watch(!view || view.emulatedPosition, dt);               // بلا موضع حقيقي للهاتف لا نعرف أين المجسم
  if (!placed && xrHit) {
    const pose = frame.getHitTestResults(xrHit)[0]?.getPose(ref), e = pose?.transform.matrix;
    const now = performance.now(); session.t0 ??= now;
    // سطح أفقي فقط. وإن تأخر العثور عليه نقبل أي سطح أخفض من الهاتف بوضوح
    const flat = e && (e[5] > .85 || (now - session.t0 > 9000 && e[13] < camera.position.y - .7));
    world.reticle.visible = !!flat;
    if (flat) {
      world.reticle.position.set(e[12], e[13], e[14]);
      const c = camera.position; world.reticle.rotation.y = Math.atan2(c.x - e[12], c.z - e[14]) + .9;
      guide(cfg.place);
    } else guide('حرّك هاتفك ببطء ووجّهه نحو الأرض');
  }
  const est = session.probe && frame.getLightEstimate?.(session.probe);
  if (est) {
    const d = est.primaryLightDirection, i = est.primaryLightIntensity, m = Math.max(i.x, i.y, i.z);
    if (d.y > .25) world.sunDir.lerp(V(d.x, d.y, d.z).normalize(), .04);
    if (m > 0) world.sun.color.lerp(new THREE.Color(.5 + .5 * i.x / m, .5 + .5 * i.y / m, .5 + .5 * i.z / m), .04);
  }
}

/* ضياع تتبّع المكان: نوقف المشهد والراوي ونرشد المستخدم، ثم نتابع من حيث توقفنا.
   بعض الهواتف لا تعود إلى الحالة «الطبيعية» أبدًا، فلا نجمّد أكثر من عشر ثوانٍ، ولا نجمّد قبل أن يستقر التتبع مرة. */
let lostT = 0, goodT = 0, run = 0, frozen = false, gaveUp = false;
const LOST = 'ضاع تتبّع المكان. أبطئ حركتك، ووجّه هاتفك نحو أرض مضاءة فيها تفاصيل.';
function watch(lost, dt) {
  if (lost) { lostT += dt; run = 0; } else { lostT = 0; goodT += dt; if ((run += dt) > 3) gaveUp = false; }
  if (!placed) { if (frozen) freeze(false); return; }
  if (!frozen && !gaveUp && goodT > 1 && lostT > (mode === 'slam' ? 2 : .8)) freeze(true);
  else if (frozen && (lostT === 0 || lostT > 10)) { gaveUp = lostT > 10; freeze(false); hint(gaveUp ? 'لم يعد التتبّع كما كان. المس «أمامي» لتضعه أمامك من جديد.' : 'عاد التتبّع. إن تغيّر مكانه فالمس «أمامي».', 6000); }
}
function freeze(on) { frozen = on; document.body.classList.toggle('lost', on); sound.freeze(on); guide(on ? LOST : ''); }
// أي لمسة تعيد المشهد والراوي فورًا، فلا تضيع لمسة نقطة أو زر أثناء ضعف التتبع
addEventListener('pointerdown', () => { if (frozen) { gaveUp = true; freeze(false); } }, { capture: true, passive: true });
const trackingReset = () => { if (frozen) freeze(false); lostT = goodT = 0; gaveUp = false; };

// آيفون: المحرّك يتتبع المشي، والأرض عند الارتفاع صفر
let still = 0;
async function startSlam() {
  const ask = E => typeof E !== 'undefined' && E.requestPermission ? E.requestPermission().catch(() => 'denied') : null;
  const motion = [ask(window.DeviceMotionEvent), ask(window.DeviceOrientationEvent)];   // قبل أي انتظار، ليقبلها Safari من اللمسة نفسها
  $('go').disabled = true; note('نجهّز تتبّع الحركة…');
  try {
    if ((await Promise.all(motion)).includes('denied')) return note('نحتاج إلى إذن الحركة لنثبّت المجسم في مكانه. أغلق الصفحة وافتحها من جديد، ثم اختر «سماح».');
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
    note(''); placed = false; still = 0; pet.root.visible = false; floor = 0; session = null; aimT = 0;
    renderer.setAnimationLoop(null); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); setMode('slam'); resize(); renderer.setClearAlpha(0); sound.renew();
  } catch (e) {
    $('feed').hidden = true; console.error(e);
    if (e.name === 'NotAllowedError') note('لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، ثم أعد المحاولة.');
    else { note(''); await startCamera(); }                 // لا يعمل المحرّك هنا: نعرض الحيوان من دون تتبّع المشي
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
  guide(cfg.place);
}

// وضع الكاميرا: للأجهزة التي لا تدعم WebXR. يلتفت المشهد مع الهاتف، لكنه لا يتتبع المشي
async function startCamera() {
  const ask = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission;
  const motion = ask ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : null;
  try { stream = await backCamera(); }
  catch (e) { note(e.name === 'NotAllowedError' ? 'لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، أو افتح الرابط في Chrome أو Safari.' : 'لم نجد كاميرا على هذا الجهاز. يمكنك متابعة الاستكشاف هنا.'); return; }
  await motion; look.asked = navigator.maxTouchPoints > 0;
  const v = $('cam'); v.srcObject = stream; v.hidden = false; v.play().catch(() => {});
  look.q = look.base = null; look.yaw = 0; look.pitch = -.06; placed = false; setMode('camera'); if (isIOS) sound.renew(); resize(); v.onloadedmetadata = resize; renderer.setClearAlpha(0);
  place(V(.1, 0, -1 - 3.6 * pet.extTo), 1.05); howTo();
  setTimeout(() => { if (mode === 'camera' && !look.q && look.asked) guide('هاتفك لا يشارك حركته مع المتصفح، فلن يثبت المجسم حين تديره. أغلق الصفحة وافتحها من جديد، ثم اختر «سماح».'); }, 7000);
}
addEventListener('deviceorientation', e => {
  if (e.beta == null || mode !== 'camera') return;
  const r = Math.PI / 180, o = (screen.orientation?.angle ?? window.orientation ?? 0) * r;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta * r, e.alpha * r, -e.gamma * r, 'YXZ'))
    .multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -o));
  if (!look.base) { const f = V(0, 0, -1).applyQuaternion(q); look.base = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, -f.z)); }
  look.q = q.premultiply(look.base);
});
function hint(t, ms = 5000) { guide(t); setTimeout(() => $('guide').textContent === t && guide(''), ms); }
const howTo = () => hint('لفّه بإصبع واحد، وحرّكه بإصبعين', 6000);
let noteT = 0;
function note(t) { $('note').textContent = t; $('note').hidden = !t; clearTimeout(noteT); if (t && !/^نجهّز/.test(t)) noteT = setTimeout(note, 12000, ''); }

/* ---------- الأزرار ---------- */
const alone = () => qr.open({ text: 'الواقع المعزز يحتاج هاتفًا يعرف مكانه حولك. امسح الرمز بهاتفك لتضع المجسم أمامك وتمشي حوله.', extra: ['جرّب بكاميرا الحاسوب، بلا تتبّع', startCamera] });
const openAR = $('go').onclick = async () => {
  sound.start(); sound.hush(); endQuiz(); stopFx(); note('');
  try {
    if (await navigator.xr?.isSessionSupported?.('immersive-ar').catch(() => false)) return await startXR();
    if (isIOS) return await startSlam();
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) return void alone();
    await startCamera();
  } catch (e) { console.error(e); if (session) session.end(); note('تعذّر بدء الواقع المعزز على هذا الجهاز. يمكنك متابعة الاستكشاف هنا.'); }
};
const start = startScreen({ ar: l => { prepare(l); due = null; return openAR(); }, here: explore, more: l => { prepare(l); due = null; alone(); } });
$('close').onclick = () => session ? session.end() : mode === 'studio' ? toHome() : leaveAR();
$('mute').onclick = () => setMute(!sound.muted);
try { setMute(localStorage.getItem('muted') === '1', false); } catch {}
$('again').onclick = () => { sound.start(); if (lastTold) tell(lastTold); };
$('unlock').onclick = $('replay').onclick = () => { sound.start(); if (lastTold) tell(lastTold); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.el.pause(); sound.ctx?.suspend(); } else if (!frozen) { sound.wake(); sound.nudge(); } });
$('call').onclick = () => { stopIfSpot(); const p = camera.getWorldPosition(V()); p.y = floor; if (cfg.sounds.call[0] && !cfg.react?.cues) sound.at(cfg.sounds.call[0], pet.middle(), .8); pet.walkTo(p, .5 + 2.6 * pet.extTo, () => react()); };
$('back').onclick = bringBack;
$('rule').onclick = e => { ruler = !ruler && !!cfg.ruler; e.currentTarget.setAttribute('aria-pressed', ruler); $('chip').hidden = !ruler; };
$('size').onclick = () => { pet.halt(); pet.sizeTo = isReal() ? other() : 1; sizeText(); };
$('quiz').onclick = () => { if (quiz) { endQuiz(); sound.hush(); return stopFx(); } quiz = { i: 0 }; $('quiz').textContent = 'أنهِ الاختبار'; pet.halt(); tell('quiz'); };
for (const b of document.querySelectorAll('#hud button')) b.addEventListener('beforexrselect', e => e.preventDefault());

/* ---------- الإطار ---------- */
let last = 0, chipT = 0, shift = 0;
function tick(ms, frame) {
  const t = ms / 1000, dt = Math.min(.05, Math.max(0, t - last)); last = t; if (opening) return;
  step(dt, t, frame);
}
function step(dt, t, frame) {
  tellFocus();
  if (!pet) { camera.position.set(4, 1.4, 4); camera.lookAt(0, 1.3, 0); return renderer.render(scene, camera); }
  if (mode === 'home' || mode === 'studio') {
    for (const k in orbit) orbit[k] = THREE.MathUtils.damp(orbit[k], orbitTo[k], 6, dt);
    if (mode === 'home' && !calm) orbitTo.yaw += dt * .02 * Math.cos(t * .12);
    // على شاشة عمودية يبتعد المشهد ليظهر الحيوان كاملًا
    const portrait = camera.aspect < 1, far = mode === 'home' && portrait ? 1.42 : 1, foc = playing && mode === 'studio' && SPOTS[playing.name]?.zoom ? pet.spotWorld(playing.name) : null, aim = foc && SPOTS[playing.name].aim;
    if (aim) foc.add(V(...aim).multiplyScalar(pet.size).applyQuaternion(pet.root.quaternion));   // aim: نوسّط ما أمام الجزء، مثل الذبابة أمام اللسان
    orbitTo.tx = foc ? foc.x : 0; orbitTo.ty = foc ? Math.max(Math.min(.5, cfg.view.y * .45), foc.y - .1 * pet.ext) : cfg.view.y; orbitTo.tz = foc ? foc.z : cfg.view.z ?? (portrait ? .15 : .1);
    if (foc && cfg.view.pull) { const c = cfg.view.pull; orbitTo.tx *= 1 - c; orbitTo.ty += (cfg.view.y - orbitTo.ty) * c * .5; orbitTo.tz += ((cfg.view.z || 0) - orbitTo.tz) * c; }
    const d = orbit.dist * far * (foc ? SPOTS[playing.name].zoom : 1), cp = Math.cos(orbit.pitch);
    camera.position.set(orbit.tx + Math.sin(orbit.yaw) * cp * d, Math.max(.12, orbit.ty + Math.sin(orbit.pitch) * d), orbit.tz + Math.cos(orbit.yaw) * cp * d);
    camera.lookAt(orbit.tx, orbit.ty - (portrait ? d * (mode === 'studio' ? .06 : .085) : 0), orbit.tz);
  } else if (mode === 'camera') {
    camera.position.set(0, 1.5, 0);
    if (look.q) camera.quaternion.slerp(look.q, .5); else camera.quaternion.setFromEuler(new THREE.Euler(look.pitch, look.yaw, 0, 'YXZ'));
  }
  // على الشاشة العريضة يقف الحيوان في المساحة الفارغة بجانب القائمة، لا خلفها
  const side = mode === 'home' && innerWidth >= 800 ? Math.min(250, innerWidth * .2) : 0;
  if (side !== shift) { shift = side; if (side) camera.setViewOffset(innerWidth, innerHeight, side, 0, innerWidth, innerHeight); else camera.clearViewOffset(); }
  camera.updateMatrixWorld();
  if (mode === 'xr') xrFrame(frame, dt); else if (mode === 'slam') watch(still === 0, dt);
  if (mode === 'slam' && !placed) aimSlam(dt);
  if (frozen) dt = 0;
  if (placed && pet && mode !== 'home' && mode !== 'studio') { pet.root.position.y = floor; }
  if (pet?.root.visible) {
    const eye = camera.getWorldPosition(V());
    greet(); pet.update(dt, eye); if (!frozen) runStory(dt); marks.update(dt, camera, { on: marksOn(), quiz: !!quiz, busy: SPOTS[playing?.name] ? playing.name : '' }); seek(dt); world.follow(pet.root, pet.ext, cfg.hover);
    world.ruler.visible = ruler; if (ruler) { world.ruler.scale.setScalar(pet.size); world.ruler.position.set(cfg.ruler.x, 0, cfg.ruler.z || 0).multiplyScalar(pet.size).applyQuaternion(pet.root.quaternion).add(pet.root.position); world.ruler.rotation.y = pet.root.rotation.y; }
    if (ruler && !SPOTS[playing?.name] && t - chipT > .25) { chipT = t; showChip(measure(eye)); }
    if (cfg.real && mode !== 'home' && !ruler) showChip(isReal() ? `حجمه الحقيقي: ${cfg.real}` : `${pet.sizeTo > 1 ? 'مكبّر' : 'مصغّر'} ×${+pet.sizeTo.toFixed(1)}. الحقيقي ${cfg.real}`);
    world.update(dt, mode !== 'home' && mode !== 'studio' ? V(eye.x, floor, eye.z) : V(orbit.tx, orbit.ty, orbit.tz), eye); sound.listen(camera);
  } else { marks.hide(); world.bubbles.visible = false; }
  renderer.render(scene, camera);
  if (shot) { const s = shot; shot = null; try { s.ok(picture(frame)); } catch (e) { s.no(e); } }
}
// الصورة تُؤخذ داخل الإطار نفسه، بعد إخفاء النقاط والأسماء
let shot = null;
function picture(frame) {
  const hide = [world.ruler, world.reticle, ...marks.objects].filter(o => o.visible);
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
// المتصفح يحجب صورة الكاميرا داخل الواقع المعزز: نغلقه ونفتح كاميرا الصفحة، والحيوان في موضعه نفسه أمام المستخدم
async function plainPhoto() {
  if (mode !== 'xr' || !session) return false;
  const eye = camera.getWorldPosition(V()), f = camera.getWorldDirection(V()), turn = Math.atan2(f.x, f.z) + Math.PI, r = pet.root;
  const at = r.position.clone().sub(eye).applyAxisAngle(V(0, 1, 0), -turn), yaw = r.rotation.y - turn, size = pet.size;
  await new Promise(ok => { session.addEventListener('end', () => setTimeout(ok, 300), { once: true }); session.end(); });
  await startCamera(); if (mode !== 'camera') return false;
  due = null; sound.hush(); stopFx(); guide(''); floor = 1.5 + at.y; r.position.set(at.x, floor, at.z); r.rotation.y = yaw; pet.size = pet.sizeTo = size; sizeText();
  for (let i = 0; i < 30 && !$('cam').videoWidth; i++) await new Promise(r => setTimeout(r, 100));
  return true;
}
const photo = new Photo({ root: $('ui'), plain: plainPhoto, grab: () => new Promise((ok, no) => { shot = { ok, no }; }),
  onCount: n => { if (n === 1 && !playing && pet) react(); } });
photo.button.id = 'shot'; $('hud').append(photo.button);
photo.button.addEventListener('beforexrselect', e => e.preventDefault());
$('dots').onclick = e => { marks.dim(!marks.off); e.currentTarget.setAttribute('aria-pressed', !marks.off); e.currentTarget.lastElementChild.textContent = marks.off ? 'أظهر النقاط' : 'أخفِ النقاط'; };
function measure(eye) {
  if (mode !== 'xr' && mode !== 'slam') return `${cfg.ruler.name}: ${cfg.ruler.h.toFixed(2)} م`;
  const d = Math.hypot(eye.x - pet.root.position.x, eye.z - pet.root.position.z), up = Math.round((cfg.ruler.h * pet.size - (eye.y - floor)) * 100);
  return `بعدك عنه ${d.toFixed(1)} م. ${up >= 0 ? `${cfg.ruler.own} أعلى من هاتفك بـ ${up} سم` : `هاتفك أعلى من ${cfg.ruler.own} بـ ${-up} سم`}`;
}

const qr = new QR(); qr.el.id = 'qr'; $('ui').append(qr.el);

/* ---------- البداية واختيار الحيوان ---------- */
let turn = 0;
// نرفع الصور ونبني المواد خلف شريط التحميل، صورة في كل إطار، ومعها مواد الواقع المعزز. فلا يتعثر أول ظهور ولا لحظة وضع الحيوان في الغرفة
async function warm(pet) {
  const maps = new Set(), rest = () => new Promise(r => setTimeout(r, 0));
  pet.model.traverse(o => { if (o.isMesh) for (const v of Object.values(o.material)) if (v?.isTexture) maps.add(v); });
  for (const t of maps) { renderer.initTexture(t); await rest(); }
  await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 6000))]).catch(e => console.warn(e));
}
// يبدّل الحيوان المعروض: بياناته ونصوصه ومجسمه ومكانه. لا شيء هنا يخص حيوانًا بعينه
async function choose(id) {
  const me = ++turn, L = $('load'), bar = L.firstElementChild;
  for (const b of $('pick').children) { b.setAttribute('aria-checked', b.dataset.id === id); if (b.dataset.id === id) b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  L.hidden = false; $('levels').hidden = true; due = null; $('hear').hidden = true; bar.style.transform = 'scaleX(0)'; L.lastElementChild.textContent = 'لحظة…';
  try {
    const [c, text] = await Promise.all([data(`${id}/animal.json`), data(`${id}/text.json`)]);
    if (me !== turn) return;
    $('name').textContent = c.name; $('lead').textContent = c.lead; $('credit').textContent = c.credit; document.title = `${c.name} بالواقع المعزز`; L.lastElementChild.textContent = `يصل ${c.the}…`;
    const next = await loadAnimal(id, c, k => { if (me === turn) bar.style.transform = `scaleX(${k})`; });
    if (me !== turn) return next.dispose();
    pet?.dispose(); pet = next; cfg = c; SPOTS = c.spots; TEXT = text.TEXT; LEN = text.LEN; lastTold = playing = null;
    pet.onCue = n => sound.at(n, pet.middle(), 1, mode === 'home');
    pet.onStep = i => { const s = cfg.sounds.step; if (s.length) sound.at(s[i % s.length], pet.root.position, .7 * Math.min(1, pet.size)); };
    qr.set('#' + id, c.name); start.set({ link: '#' + id, line: `${c.the} أمامك${c.sizes.start === 1 ? ' ب' + word('real') : ''}` }); photo.name = id; photo.title = c.photo; $('rule').hidden = !c.ruler; $('call').textContent = word('call'); $('go').textContent = word('go');
    world.setScene(c.scene); world.setRuler(c.ruler); world.reticle.scale.setScalar(c.print); sound.effects(id, c.sounds);
    pet.root.visible = false; scene.add(pet.root); marks.build(pet); placed = true;
    await warm(pet); if (me !== turn) return; pet.root.visible = true;
    Object.assign(orbitTo, { yaw: .75, pitch: .04, dist: c.view.home, ty: c.view.y }); Object.assign(orbit, orbitTo, { dist: c.view.home * 1.25 });
    L.hidden = true; $('levels').hidden = false; if (isIOS) slam.preload().catch(e => console.warn(e)); due = { at: performance.now() }; history.replaceState(null, '', location.pathname + location.search + (id === list[0] ? '' : '#' + id));   // المسار كامل، لأن <base> يرد '#' وحدها إلى الجذر
  } catch (e) { console.error(e); if (me === turn) L.lastElementChild.textContent = 'تعذّر التحميل. تحقق من الاتصال ثم أعد فتح الصفحة.'; }
}
let list = [];
renderer.setAnimationLoop(tick);
try {
  await Promise.all([document.fonts.load('600 44px Alexandria', 'السنام 2'), document.fonts.load('700 40px Ruqaa', 'الجمل')]).catch(() => {});
  list = await data('list.json');
  const cards = await Promise.all(list.map(async id => [id, await data(`${id}/animal.json`)]));
  for (const [id, c] of cards) {
    const b = document.createElement('button'), i = new Image(), s = document.createElement('span');
    b.dataset.id = id; b.setAttribute('role', 'radio'); i.src = `animals/${id}/card.jpg?v=32`; i.alt = ''; s.textContent = c.short; b.append(i, s);
    b.onclick = () => { if (b.getAttribute('aria-checked') !== 'true') choose(id); }; $('pick').append(b);
  }
  const want = decodeURIComponent(location.hash.slice(1));
  if (/[?&]preview\b/.test(location.search) && /^[a-z]+$/.test(want) && !list.includes(want)) list.push(want);   // معاينة حيوان قبل ظهوره للزوار
  await choose(list.includes(want) ? want : list[0]);
  addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.slice(1)) || list[0]; if (mode === 'home' && list.includes(id) && id !== pet?.id) choose(id); });   // مُسح رمز آخر والصفحة مفتوحة
} catch (e) { console.error(e); $('load').lastElementChild.textContent = 'تعذّر التحميل. تحقق من الاتصال ثم أعد فتح الصفحة.'; }
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });   // نفدت ذاكرة الرسوم: نعيد الصفحة بدل شاشة سوداء
// ?log: حال التتبع والصوت مكتوبة على الشاشة، لتشخيص هاتف لا نملكه
if (new URLSearchParams(location.search).has('log')) {
  const p = document.createElement('pre'); p.dir = 'ltr'; p.style.cssText = 'position:fixed;left:8px;top:35%;z-index:9;margin:0;padding:6px 8px;font:11px/1.5 monospace;color:#fff;background:#000a;pointer-events:none'; $('ui').append(p);
  let hit = '-'; const was = marks.pick.bind(marks); marks.pick = (x, y) => { const r = was(x, y); hit = r ?? 'none'; return r; };
  setInterval(() => { p.textContent = `v30 ${mode} ok:${still} lost:${lostT.toFixed(1)}${frozen ? ' FROZEN' : ''}${gaveUp ? ' GAVEUP' : ''}\nctx:${sound.ctx?.state} el:${sound.el.paused ? 'paused' : 'playing'} ${sound.time.toFixed(1)}s ${sound.alt ? 'ALT' : ''} ${sound.el.error?.code ?? ''}\nsay:${playing?.name ?? '-'} ${document.body.dataset.voice} quiz:${quiz ? quiz.i : '-'}\ntouch:${hit} moved:${moved.toFixed(0)} mute:${sound.muted}`; }, 250);
}
if (new URLSearchParams(location.search).has('test')) window.app = { renderOver, photo, THREE, tick, renderer, camera, world, orbit, orbitTo, step, tell, tap, setMode, place, look, bringBack, choose, explore, sound, get pet() { return pet; }, marks, get cfg() { return cfg; }, get mode() { return mode; }, get frozen() { return frozen; }, get due() { return due; }, watch, react, get playing() { return playing; }, get quiz() { return quiz; } };
