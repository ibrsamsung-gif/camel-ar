import * as THREE from 'three';
import { Space, SCALES, metres } from './space.js?v=11';
import { BODIES, IDS, PLANETS, FACTS } from './data.js?v=11';
import { Trio, STAGES } from './trio.js?v=11';
import { Sound } from './sound.js?v=11';
import { TEXT, LEN } from './text.js?v=11';
import { Photo, compose, renderOver, backCamera } from '../photo.js?v=31';
import { QR } from '../share/qr.js';
import { startScreen, glint } from '../share/start.js?v=1';
import * as slam from '../slam.js?v=30';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const QUIZ = { kids: [['quiz', 'jupiter'], ['quiz2', 'mars'], ['quiz3', 'saturn']], school: [['quiz', 'venus'], ['quiz2', 'mercury'], ['quiz3', 'uranus']] };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
const camera = new THREE.PerspectiveCamera(45, 1, .04, 300), space = new Space(renderer), { scene } = space, sound = new Sound();
space.calm = calm; space.warm = 0;
let ready = false, mode = 'home', view = 'orbits', placed = false, playing = null, quiz = null, session = null, xrHit = null, stream = null, track = null, stall = 0, level = 'school', met = false, dark = false, fit = 'room', locked = false, tools = false, lost = false, lostT = 0, wait = 0, zone = -1;
const free = v => v === 'orbits' || v === 'trio';               // عرضان يُثبّتان في أي مكان، على الحائط أو في الهواء
const inPage = () => mode === 'home' || mode === 'studio', heard = new Set();
// كاميرا الصفحة: مدارية حول هدف، أو من عين المشاهد (first) في عرضي الأحجام والمسافات
const HOME = { yaw: .5, pitch: .2, dist: 2.6, tx: .34, ty: -.05, tz: .1 };
const orbit = { ...HOME }, orbitTo = { ...HOME }, first = { yaw: 0, pitch: 0, x: 0, y: 0, z: 0 }, firstTo = { ...first };
let eyes = 0, held = null, sweep = false, fov = 45;           // eyes: 0 مدارية، 1 من عين المشاهد
const look = { yaw: 0, pitch: -.06, q: null, base: null };
const tall = () => innerWidth < innerHeight;

const resize = () => {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  if (mode === 'camera') { const v = $('cam'), w = v.videoWidth || 720, h = v.videoHeight || 1280, f = Math.max(w, h) / 2 / Math.tan(THREE.MathUtils.degToRad(32)); camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.min(h, w / camera.aspect) / 2 / f)); }
  camera.updateProjectionMatrix();
};
addEventListener('resize', resize); resize();

/* ---------- الراوي والنص المرافق ---------- */
let lastTold = null;
const NAMES = { intro: 'المقدمة', sizes: 'الأحجام', distances: 'المسافات', distances2: 'المسافات', t_day: 'الليل والنهار', t_phases: 'أطوار القمر', t_solar: 'الكسوف', t_lunar: 'الخسوف', t_tilt: 'ميل المدار', t_1: 'التحدي', t_2: 'التحدي', t_3: 'التحدي', t_win: 'النتيجة', win: 'النتيجة' };
function caption(t) {
  $('say').textContent !== t && ($('say').textContent = t || ''); $('say').hidden = !t; $('cap').hidden = !t && !lastTold; $('cap').classList.toggle('done', !t); $('replay').disabled = !lastTold;
  $('again').lastElementChild.textContent = t ? 'إعادة' : `أعد سماع: ${NAMES[lastTold] || BODIES[lastTold]?.name || 'السؤال'}`;
}
function voice(v) { document.body.dataset.voice = v; $('unlock').hidden = v !== 'blocked'; }
let guideT = 0;
function guide(t, ms = 0) { if ($('guide').textContent !== (t || '')) $('guide').textContent = t || ''; $('guide').hidden = !t; clearTimeout(guideT); if (t && ms) guideT = setTimeout(guide, ms, ''); }
let noteT = 0;
function note(t) { $('note').textContent = t; $('note').hidden = !t; clearTimeout(noteT); if (t && !/^نجهّز/.test(t)) noteT = setTimeout(note, 12000, ''); }
async function tell(name) {
  const me = playing = { name, t: 0, len: LEN[level][name], started: false }; stall = 0;
  const parts = TEXT[level][name], total = parts.join('').length; let acc = 0;
  me.cues = parts.map(p => { const at = acc / total; acc += p.length; return { at, p }; });
  if (name !== 'wrong') lastTold = name;
  caption(parts[0]); voice('wait'); const r = await sound.say(name);
  if (playing !== me || !r) return; me.live = r === 'on'; me.started = true; voice(r);
}
function quiet() { sound.hush(); playing = null; caption(''); voice('off'); }
function runStory(dt) {
  if (!playing || lost) return;
  if (playing.live) {
    const was = playing.t;
    if (sound.ended) playing.t = playing.len + 1; else { playing.t = Math.min(sound.time, playing.len - .01); if (sound.el.paused) sound.nudge(); }
    stall = playing.t > was ? 0 : stall + dt;                // بعض الهواتف توقف الصوت بصمت عند فتح الكاميرا
    if (stall > 2.5) { stall = 0; if (!sound.rescue(playing.t)) { playing.live = false; sound.hush(); voice('blocked'); } }
  } else if (playing.started) playing.t += dt;
  const k = playing.t / playing.len; if (k < 1) return caption(playing.cues.filter(c => c.at <= k + .001).pop().p);
  const n = playing.name; playing = null; caption(''); voice('off');
  if (n === 'intro') { met = true; if (mode === 'studio') setTimeout(glint, 500); if (!space.focus) guide('المس أي كوكب ليقترب', 5000); }
}

/* ---------- العروض ---------- */
const flat = () => { const e = camera.matrixWorld.elements, f = Math.abs(e[9]) > .8 ? V(e[4], 0, e[6]).multiplyScalar(e[9] > 0 ? 1 : -1) : V(-e[8], 0, -e[10]); return f.normalize(); };
// أين تقف المجموعة في الغرفة: المدارات أمامك، والأحجام قوس حولك، والمسافات تبدأ من شمس أمامك مباشرة
function anchor(v) {
  const eye = camera.getWorldPosition(V()), f = flat(), yaw = Math.atan2(-f.x, -f.z), table = fit === 'table', size = free(v) ? space.sc.size : v === 'sizes' ? space.sc.sizes : 1;
  const y = table ? -.45 : { sizes: -.18, distances: -.32 }[v] ?? -.42, d = table ? .85 : { sizes: 0, distances: .9 }[v] ?? space.sc.dist;
  let p = V(eye.x + f.x * d, Math.max(space.floor + .5, eye.y + y), eye.z + f.z * d), turn = yaw;
  let tilt = table && v === 'distances' ? .42 : 0;
  if (table && home && Math.abs(home.tilt) < .6 && eye.distanceTo(home.p) < 1.4) { tilt = 0; p = home.p.clone(); turn = home.yaw; }      // على الطاولة تبقى كل العروض في النقطة التي ثبّتها المستخدم
  if (table && v === 'sizes') p.add(V(0, 0, space.arc * size).applyAxisAngle(V(0, 1, 0), turn));
  return { p, yaw: turn, size, tilt };
}
function setView(v, say = true) {
  if (space.focus) release(); if (!inPage() && placed && free(view)) keep(); const same = v === view; view = space.quiz ? 'orbits' : v; zone = -1; space.named = true;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.id === view);
  if (inPage()) {
    space.moveTo(V(), 0, view); eyes = free(view) ? 0 : 1; space.floor = free(view) ? -1.2 : -1.25; sweep = !free(view) && !calm;
    if (view === 'sizes') Object.assign(firstTo, { yaw: -.72, pitch: .05, x: 0, y: .12, z: .1 }); else if (view === 'distances') Object.assign(firstTo, { yaw: .1, pitch: -.13, x: .3, y: .3, z: 1.9 }); else Object.assign(orbitTo, wide());
    if (eyes) { const c = camera.position; Object.assign(first, { x: c.x, y: c.y, z: c.z, yaw: first.yaw, pitch: first.pitch }); const d = V(0, 0, -1).applyQuaternion(camera.quaternion); first.yaw = Math.atan2(-d.x, -d.z); first.pitch = Math.asin(d.y); first.yaw = firstTo.yaw + wrap(first.yaw - firstTo.yaw); }
  } else if (free(view) && home) space.moveTo(home.p, home.yaw, view, same ? home : { ...home, spin: 0 }); else { const t = anchor(view); space.moveTo(t.p, t.yaw, view, t); }
  if (!inPage()) dockFor();
  chip(); if (view === 'trio') { if (say) lab.open('day'); } else if (say && !quiz) tell(clip(view));
  if (view === 'distances') guide(inPage() ? 'كل كرة تدل على مكان كوكبها. اسحب إلى الأسفل لتتقدم بينها' : mode === 'camera' ? 'التفت لترى الكواكب، والمس أيًّا منها ليقترب' : fit === 'hall' ? 'امشِ بحذر، وراقب بُعدك عن الشمس' : 'كل كرة تدل على مكان كوكبها. اقترب من الشمس لترى ما حولها', 6500); else if (view === 'sizes') guide(inPage() ? 'اسحب لتلتفت بين الكواكب' : 'التفت يمينًا ويسارًا لترى الكواكب كلها', 5500); else guide('');
}
// شرح المسافات يذكر الأمتار والخطوات، فلا يصح إلا في مقاس القاعة
const told = () => /^distances/.test(lastTold) ? clip('distances') : lastTold;            // إعادة السماع بعد تغيير المقاس
const clip = v => v === 'orbits' ? 'intro' : v === 'distances' && !inPage() && fit !== 'hall' ? 'distances2' : v;
// من جهة الشمس نرى ظل القمر على الأرض، واحمرار القمر في ظلها
const trioCam = () => { const yaw = { solar: -1, lunar: -.5, day: .12, phases: .3 }[lab.stage]; return tall() ? { yaw, pitch: .4, dist: lab.stage === 'solar' ? 2.7 : 3.6, tx: -.26, ty: lab.stage === 'solar' ? -.27 : -.36, tz: 0 } : { yaw, pitch: .4, dist: 2.1, tx: -.28, ty: -.21, tz: 0 }; };
const wide = () => view === 'trio' ? trioCam() : tall() ? { yaw: .5, pitch: .62, dist: 4.9, tx: 0, ty: -.12, tz: 0 } : { yaw: .5, pitch: .36, dist: 3.5, tx: 0, ty: -.1, tz: 0 };
let chipHtml = '';
function setChip(b, t) { const h = `${b}|${t}`; $('chip').hidden = false; if (h === chipHtml) return; chipHtml = h; const e = document.createElement('b'); e.textContent = b; $('chip').replaceChildren(...(b ? [e] : []), t); }
function chip() {
  if (quiz || carry) return void ($('chip').hidden = true);
  if (space.focus) return setChip(BODIES[space.focus].name, FACTS[level][space.focus]);
  if (view === 'trio') return setChip('', space.lab.tiltTo ? 'يميل مدار القمر 5° عن مدار الأرض' : lab.task ? 'تحدَّ نفسك' : STAGES[lab.stage]);
  if (view === 'orbits') return setChip('', level === 'kids' ? 'ترتيب الكواكب حول الشمس' : 'ترتيب الكواكب، وسرعة كل منها حول الشمس');
  if (view === 'sizes') return setChip('الأحجام الحقيقية', 'كلها مصغّرة بنسبة واحدة');
  if (space.sc === SCALES.table) return setChip('المسافات الحقيقية', level === 'school' ? `كل ${metres(space.sc.au)} = 150 مليون كم` : `كل ${metres(space.sc.au)} = بُعد الأرض عن الشمس`);
  const eye = camera.getWorldPosition(V()), s = space.sys.position, m = Math.hypot(eye.x - s.x, eye.z - s.z), d = m / space.sc.au, i = PLANETS.findIndex(p => BODIES[p].au > d), a = PLANETS[i < 0 ? 7 : i - 1], b = PLANETS[i];
  const where = i < 0 ? 'بعد نبتون' : i === 0 ? 'بين الشمس وعطارد' : `بين ${BODIES[a].name} و${BODIES[b].name}`;
  setChip(where, level === 'kids' ? `${metres(m)} من الشمس` : `من الشمس: ${Math.round(d * 149.6).toLocaleString('en')} مليون كم`);
  const z = i < 0 ? 8 : i; if (zone >= 0 && z !== zone && space.k >= 1) { const id = PLANETS[Math.max(z, zone) - 1]; guide(`عبرت مدار ${BODIES[id].name}`, 2200); sound.chime(z > zone ? [523, 784] : [784, 523]); navigator.vibrate?.(25); }
  zone = z;
}

/* ---------- الكوكب القريب ---------- */
function bring(id) {
  const b = BODIES[id], from = space.focus; const eye = camera.getWorldPosition(V()), q = camera.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, -1).applyQuaternion(q), right = V(1, 0, 0).applyQuaternion(q); let spot, r;
  if (inPage()) {
    r = .16 * (b.big || 1); const f = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dist = Math.max(.32 / (tall() ? .70 : .62) / 2 / f / (tall() ? camera.aspect : 1), .5) + .16;
    if (from) { spot = space.spot.clone(); fw.copy(spot).sub(eye).normalize(); } else {
      spot = eye.clone().addScaledVector(fw, dist); held = { eyes, orbitTo: { ...orbitTo } };
      const a = eye.clone().sub(spot); Object.assign(orbit, { tx: spot.x, ty: spot.y, tz: spot.z, dist, yaw: Math.atan2(a.x, a.z), pitch: Math.asin(clamp(a.y / dist, -1, 1)) }); Object.assign(orbitTo, orbit, { pitch: clamp(orbit.pitch, -.3, .45), dist }); eyes = 0; sweep = false;
    }
  } else { const f = flat(); r = .2 * (b.big || 1); spot = from ? space.spot.clone() : V(eye.x, 0, eye.z).addScaledVector(f, .95).setY(Math.max(space.floor + .4, eye.y - .14 + clamp(fw.y, -.45, .45) * .6)); fw.copy(spot).sub(eye).normalize(); right.set(-f.z, 0, f.x); }
  // ضوء من الجانب، فيظهر النهار والليل معًا
  const light = right.multiplyScalar(-.86).add(V(0, .34, 0)).addScaledVector(fw, id === 'earth' ? -.28 : -.62);
  space.setFocus(id, spot, light, r); guide(''); dockFor(); chip(); sound.chime([440, 660, 880], .05); navigator.vibrate?.(15);
  if (!quiz) { tell(id); if (!heard.has('hint')) { heard.add('hint'); setTimeout(() => space.focus && guide(inPage() ? 'اسحب لتدور حوله، وقرّب بإصبعين' : 'امشِ حوله، أو لفّه بإصبعك', 4500), 1800); } }
}
function release(say) {
  if (!space.focus) return; space.setFocus(null); if (say !== false && playing && BODIES[playing.name]) quiet();
  if (held && inPage()) { eyes = held.eyes; if (eyes) { Object.assign(first, { x: camera.position.x, y: camera.position.y, z: camera.position.z }); const d = V(0, 0, -1).applyQuaternion(camera.quaternion); first.yaw = firstTo.yaw + wrap(Math.atan2(-d.x, -d.z) - firstTo.yaw); first.pitch = Math.asin(d.y); } else Object.assign(orbitTo, held.orbitTo, { yaw: orbit.yaw + wrap(held.orbitTo.yaw - orbit.yaw) }); }
  held = null; dockFor(); chip();
}
const hop = s => { const i = IDS.indexOf(space.focus); bring(IDS[(i + s + IDS.length) % IDS.length]); };

/* ---------- اللمس ---------- */
const eyeRay = new THREE.Raycaster();
function pick(px, py) {
  let best = null, score = 1; const e = camera.getWorldPosition(V());
  for (const id of IDS) {
    const b = space.bodies[id]; if (space.absent(id) && !space.focus) continue; if (space.focus && space.focus !== id && space.focus !== b.of) continue; const p = b.world.clone().project(camera); if (p.z > 1) continue;
    const d = Math.hypot((p.x + 1) / 2 * innerWidth - px, (1 - p.y) / 2 * innerHeight - py), rad = b.radius / e.distanceTo(b.world) * camera.projectionMatrix.elements[5] * innerHeight / 2;
    const s = d / (Math.max(rad, 8) + 26) + (id === 'sun' ? .25 : 0); if (s < score) { score = s; best = id; }
  }
  return best;
}
function tap(px, py) {
  if (lost && mode === 'slam') return found(true); if (!placed || lost) return; if (carry) return drop(); if (view === 'trio') return; const id = pick(px, py);
  if (quiz) {
    if (!id || quiz.done) return; const want = QUIZ[level][quiz.i][1];
    if (id !== want) return void tell('wrong');
    quiz.done = true; sound.chime([523, 659, 784, 1047], .08); quiet(); bring(id); quiz.i++;
    return void setTimeout(() => { if (!quiz) return; release(false); quiz.done = false; if (quiz.i < 3) tell(QUIZ[level][quiz.i][0]); else { quiz = null; space.quiz = false; tell('win'); chip(); dockFor(); } }, 3000);
  }
  if (id && id !== space.focus) bring(id); else if (id) tell(id); else if (space.focus) release();
}
const pts = new Map(); // في تجربة الأرض والقمر: اللمس على القمر يحرّكه، وعلى الأرض يديرها
let grab = '';
function grip(px, py) {
  const near = id => { const b = space.bodies[id], p = b.world.clone().project(camera), r = b.radius / camera.getWorldPosition(V()).distanceTo(b.world) * camera.projectionMatrix.elements[5] * innerHeight / 2; return Math.hypot((p.x + 1) / 2 * innerWidth - px, (1 - p.y) / 2 * innerHeight - py) - r; };
  return lab.lever === 'moon' ? (near('moon') < 34 ? 'moon' : '') : near('earth') < 12 ? 'earth' : '';
}
let moved = 0, down = [0, 0], axis = '', pinch = null, start = null, kind = {};
const T = $('touch'), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(b[0] - a[0], b[1] - a[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
const startTwo = () => { pinch = start = pts.size === 2 ? two() : null; kind = {}; };
T.addEventListener('pointerdown', e => { T.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) { moved = 0; down = [e.clientX, e.clientY]; axis = ''; grab = view === 'trio' && placed && !carry && !lost ? grip(e.clientX, e.clientY) : ''; } else { startTwo(); moved = 99; } });
T.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1) { moved = Math.max(moved, Math.hypot(e.clientX - down[0], e.clientY - down[1])); if (moved >= 14 || grab) { if (grab === 'moon') lab.drag(e.clientX, e.clientY, camera); else if (grab) lab.set(lab.hour + dx * .06); else drag(dx, dy); } }
  else if (pts.size === 2 && pinch) {
    const n = two(), was = pinch; pinch = n;
    if (!kind.size && Math.abs(Math.log(n.d / start.d)) > .12) kind.size = true;
    if (!kind.move && Math.hypot(n.x - start.x, n.y - start.y) > 14) kind.move = true;
    if (kind.size) zoom(n.d / (was.d || n.d)); if (kind.move && !inPage()) shift(n.x - was.x, n.y - was.y);
  }
});
function drag(dx, dy) {
  sweep = false;
  if (inPage()) {
    if (eyes) { firstTo.yaw += dx * .0035; if (view === 'distances') walk(dy * .009); else firstTo.pitch = clamp(firstTo.pitch + dy * .003, -.5, .6); }
    else { orbitTo.yaw -= dx * .006; orbitTo.pitch = clamp(orbitTo.pitch + dy * .005, space.focus ? -1.2 : -.1, 1.4); }
  } else if (space.focus) { const b = space.bodies[space.focus], f = flat(); b.turnBy += dx * .009; b.tip = clamp(b.tip + dy * .006, -1.2, 1.2); b.tipAxis = V(-f.z, 0, f.x); }
  else if (placed && !free(view)) space.yaw += dx * .007;
  else if (placed) {                                        // يمينًا ويسارًا تدور، وإلى أعلى وأسفل تميل. الاتجاه الأول يحكم الحركة كلها
    axis ||= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; settle = null;
    if (carry) { if (axis === 'x') carry.turn += dx * .007; else carry.lean += dy * .006; } else if (axis === 'x') space.spin += dx * .007; else space.tilt = clamp(space.tilt + dy * .006, -Math.PI / 2, Math.PI);
  }
}
function walk(m) { const f = V(-Math.sin(firstTo.yaw), 0, -Math.cos(firstTo.yaw)), d = Math.hypot(firstTo.x, firstTo.z); m *= 1 + d * .12; const x = firstTo.x + f.x * m, z = firstTo.z + f.z * m; if (Math.hypot(x, z) < 32) { firstTo.x = x; firstTo.z = z; } }
// بإصبعين: يمينًا ويسارًا وإلى أعلى وأسفل، فالكواكب معلّقة في الهواء
function shift(dx, dy) {
  if (!placed || carry) return; settle = null; const at = space.focus ? space.spot : space.sys.position, m = 2 * Math.max(.4, camera.getWorldPosition(V()).distanceTo(at)) / camera.projectionMatrix.elements[5] / innerHeight, f = flat();
  at.addScaledVector(V(-f.z, 0, f.x), dx * m); at.y = clamp(at.y - dy * m, space.floor + .15, space.floor + 5);
}
function zoom(k) {
  sweep = false; if (locked && !inPage() && !(carry && !carry.on)) return void guide('الحجم مثبّت. لتغييره افتح «أدوات»', 2500);
  if (inPage()) { if (eyes) { if (view === 'distances') walk((k - 1) * 3); else fov = clamp(fov / k, 16, 70); } else orbitTo.dist = clamp(orbitTo.dist / k, space.focus ? .3 : 1, space.focus ? 2.2 : 8); }
  else if (space.focus) space.focusR = clamp(space.focusR * k, .05, .8); else if (carry && !carry.on) carry.dist = clamp(carry.dist / k, .6, 6);
  else if (placed && view !== 'distances') { space.sizeTo = clamp(space.sizeTo * k, .12, 3); if (free(view)) sized = true; }
}
for (const ev of ['pointerup', 'pointercancel']) T.addEventListener(ev, e => { const had = pts.delete(e.pointerId); startTwo(); if (ev === 'pointerup' && had && !pts.size && moved < 14) tap(e.clientX, e.clientY); });
T.addEventListener('touchend', e => e.preventDefault(), { passive: false });   // وإلا نقل المتصفح النقرة إلى أقرب زر
T.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .001)); }, { passive: false });

/* ---------- حمل المجموعة ووضعها في أي مكان ---------- */
// تتبع المجموعة اتجاه الهاتف حتى يلمس المستخدم الشاشة. home: آخر مكان ثُبّتت فيه، ونعود إليه بعد عرضي الأحجام والمسافات
let carry = null, settle = null, home = null, sized = false;
const RAD = Math.PI / 180, WHERE = { wall: 'على الحائط', ceiling: 'تحت السقف', table: 'فوق السطح' };
const keep = t => { home = { p: (t?.p || space.sys.position).clone(), yaw: t?.yaw ?? space.yaw, tilt: t?.tilt ?? space.tilt, spin: space.spin, size: space.sizeTo }; };
function aim() {
  const eye = camera.getWorldPosition(V()), fw = V(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), f = flat(), R = space.bodies.neptune.o * space.sizeTo, h = carry.on && carry.hit;
  let p, yaw = Math.atan2(-f.x, -f.z), tilt = carry.up ? 90 * RAD : clamp(28 * RAD + Math.asin(clamp(fw.y, -1, 1)), 0, 125 * RAD);      // يبقى وجه القرص نحو المشاهد مهما ارتفع
  if (h) {
    p = h.p.clone();
    if (carry.on === 'wall') { p.addScaledVector(h.n, space.bodies.sun.r * space.sizeTo + .05); yaw = Math.atan2(h.n.x, h.n.z); tilt = 90 * RAD; }
    else if (carry.on === 'ceiling') { p.y -= carry.up ? R + .05 : .3 + R * .4; if (!carry.up) tilt = -25 * RAD; }
    else { p.y += carry.up ? R + .05 : Math.max(.3, R * .4); if (!carry.up) tilt = 6 * RAD; }
  } else { p = eye.addScaledVector(fw, carry.hit ? Math.max(.6, Math.min(carry.dist, carry.hit.d - .3)) : carry.dist); p.y = Math.max(p.y, space.floor + .3); }
  return { p, yaw: yaw + carry.turn, tilt: tilt + carry.lean };
}
function lift(first) {
  const eye = camera.getWorldPosition(V()); settle = null;
  carry = { dist: first ? space.sc.dist : clamp(eye.distanceTo(space.sys.position), .8, 4), turn: 0, lean: 0, up: false, snap: true, hit: null, seen: 0, on: '', said: null };
  if (first) { sized = false; appear(); space.sizeTo = space.sc.size; const t = { ...aim(), size: space.sc.size }; space.moveTo(t.p, t.yaw, view, t); space.scatter(); }
  $('upright').setAttribute('aria-pressed', false); $('snap').setAttribute('aria-pressed', true); chip(); dockFor(); navigator.vibrate?.(15);
}
function glide(t, dt) { const s = space, a = 1 - Math.exp(-9 * dt); s.sys.position.lerp(t.p, a); s.yaw += wrap(t.yaw - s.yaw) * a; s.tilt += (t.tilt - s.tilt) * a; }
function follow(dt) {
  if (settle) { glide(settle, dt); if ((settle.t -= dt) < 0) settle = null; }
  if (!carry) return; const h = carry.hit; carry.on = '';
  if (h && carry.snap && h.d < 3.4) carry.on = Math.abs(h.n.y) < .3 ? 'wall' : h.n.y < -.7 ? 'ceiling' : h.n.y > .7 ? 'table' : '';
  if (!sized) space.sizeTo = space.sc.size * (carry.up || (carry.on && carry.on !== 'table') ? .75 : 1);
  if (carry.said !== carry.on) { if (carry.on) navigator.vibrate?.(20); carry.said = carry.on; guide(carry.on ? `ستثبت ${WHERE[carry.on]}. المس الشاشة لتثبيتها` : 'وجّه هاتفك إلى أي مكان في الغرفة، ثم المس الشاشة لتثبيتها'); }
  glide(aim(), dt);
}
function drop() {
  if (!carry || lost) return; const t = aim(); carry = null; settle = { ...t, t: .7 }; keep(t); guide(''); navigator.vibrate?.(30); sound.chime([392, 523, 784], .06); chip(); dockFor();
  guide('إصبع واحد يلفّها ويميلها، وإصبعان يحرّكانها ويكبّرانها', 5500); if (view === 'trio') { if (!lab.task) tell('t_' + lab.stage); } else if (!met) tell('intro');
}
$('fix').onclick = drop; $('lift').onclick = () => { if (placed && !carry) lift(); };
$('upright').onclick = e => { if (!carry) return; carry.up = !carry.up; carry.lean = 0; e.currentTarget.setAttribute('aria-pressed', carry.up); };
$('snap').onclick = e => { if (!carry) return; carry.snap = !carry.snap; e.currentTarget.setAttribute('aria-pressed', carry.snap); };

/* ---------- الأوضاع ---------- */
function dockFor() {
  mark(); document.body.dataset.view = view;
  const f = !!space.focus && !quiz, page = mode === 'studio', own = !f && !quiz && !carry, trio = own && view === 'trio', main = own && !trio, show = { go: page, replay: !page && !carry, orbits: main, sizes: main, distances: main, trio: main, 's-day': trio, 's-phases': trio, 's-solar': trio, 's-lunar': trio, dare: trio, quiz: own && view === 'orbits', more: own && !page, fix: !!carry, fit: !!carry, upright: !!carry, snap: !!carry && !!xrHit, prev: f, 'home-planet': f, next: f };
  for (const k in show) $(k).hidden = !show[k]; $('lab').hidden = !trio || !placed || mode === 'home'; $('all').hidden = view !== 'trio'; for (const b of document.querySelectorAll('[data-stage]')) b.setAttribute('aria-pressed', !lab.task && b.dataset.stage === lab.stage); $('dare').setAttribute('aria-pressed', !!lab.task); const open = tools && show.more && placed;
  $('tools').hidden = !open; document.body.dataset.tools = open ? 'on' : 'off'; $('more').setAttribute('aria-pressed', open); $('lift').hidden = !free(view); $('back').hidden = free(view); for (const k of ['fit', 'space']) $(k).textContent = `المقاس: ${SCALES[fit].name}`; $('dock').hidden = mode === 'home' || !placed || (!!quiz && page); $('dock').classList.toggle('focus', f); const s = $('shot'); if (s) s.hidden = !placed || !!carry || mode === 'home';
}
function setMode(m) {
  mode = m; document.body.dataset.mode = m; $('badge').hidden = true; $('home').hidden = m !== 'home'; $('hud').hidden = m === 'home'; guide('');
  const page = inPage(); space.warm = page ? 0 : 1; space.starry = 1; space.darkTo = page ? 1 : dark ? .58 : 0; if (page) space.dark = 1; space.named = m !== 'home'; space.boost = page && tall() ? 1.3 : 1; if (!page) $('chip').hidden = true; dockFor();
}
function appear() { placed = true; for (const b of Object.values(space.bodies)) b.local.set(0, 0, 0), b.r = .001; showAll(true); }
function place() {
  if (free(view)) return lift(true);
  appear(); const t = anchor(view); space.moveTo(t.p, t.yaw, view, t); space.scatter(); guide(''); navigator.vibrate?.(30); sound.chime([392, 523, 784], .06); chip(); dockFor();
  tell(clip(view));
}
function showAll(on) { for (const b of Object.values(space.bodies)) b.root.visible = on; space.sys.visible = on; space.hiddenAll = !on; if (!on) { space.pool.visible = false; for (const b of Object.values(space.bodies)) { b.tag.visible = false; if (b.far) b.far.visible = false; if (b.beacon) b.beacon.visible = false; } } }
function endQuiz() { quiz = null; space.quiz = false; }
function leaveAR() {
  photo.close(); shot = null; carry = settle = home = null; quiet(); lastTold = null; caption(''); endQuiz(); space.setFocus(null); held = null;
  if (isIOS && (track || stream)) sound.renew(); stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').hidden = true; $('cam').srcObject = null;
  if (track) { track.stop(); track = null; $('feed').hidden = true; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setAnimationLoop(tick); }
  lost = false; document.body.removeAttribute('data-hush'); placed = true; showAll(true); camera.fov = 45; space.setScale('hall'); setMode('studio'); resize(); setView(view, false);
}
function toHome() { quiet(); lastTold = null; endQuiz(); if (space.focus) release(false); setMode('home'); note(''); setView('orbits', false); guide(''); Object.assign(orbitTo, homeCam()); $('chip').hidden = true; }
const homeCam = () => tall() ? { yaw: orbit.yaw, pitch: .46, dist: 3.5, tx: 0, ty: .02, tz: 0 } : { yaw: orbit.yaw, pitch: .3, dist: 2.7, tx: 0, ty: -.05, tz: 0 };
function prepare(l) { level = document.body.dataset.level = l; met = false; heard.clear(); sound.start(); sound.load(l, Object.keys(TEXT[l])); note(''); }
function explore(l) {
  prepare(l); placed = true; setMode('studio'); setView('orbits');
  if (isIOS) slam.preload().catch(e => console.warn(e));
}
function enterAR(m) { placed = lost = trust = false; lostT = 0; tools = false; space.setScale(fit); carry = settle = home = null; wait = 0; endQuiz(); space.setFocus(null); held = null; eyes = 0; setMode(m); showAll(false); $('badge').hidden = m !== 'camera'; renderer.setClearAlpha(0); }

// فتح الكاميرا والتتبّع يشغل الهاتف ثانية أو أكثر: نوقف رسم الصفحة حتى ينتهي، ونخبر المستخدم فورًا
let opening = false;
async function startXR() {
  let s; opening = true; note('نفتح الواقع المعزز…');
  try { s = await navigator.xr.requestSession('immersive-ar', { optionalFeatures: ['hit-test', 'dom-overlay', 'camera-access'], domOverlay: { root: $('ui') } }); } finally { opening = false; note(''); }
  session = s; enterAR('xr'); s.addEventListener('end', () => { session = null; xrHit = null; leaveAR(); });
  await renderer.xr.setSession(s); guide('وجّه هاتفك إلى مساحة خالية أمامك');
  // نقاط الجدار تكفي قبل أن يتعرّف الهاتف على سطحه كاملًا
  try { const at = await s.requestReferenceSpace('viewer'); xrHit = await s.requestHitTestSource({ space: at, entityTypes: ['plane', 'point'] }).catch(() => s.requestHitTestSource({ space: at })); } catch { xrHit = null; }
  if (carry) dockFor();
}
function xrFrame(frame, dt) {
  if (!frame || !session) return; const ref = renderer.xr.getReferenceSpace(), pose = frame.getViewerPose(ref); if (!pose || pose.emulatedPosition) { wait = 0; return track3(false, dt); } track3(true, dt);
  const e = xrHit && frame.getHitTestResults(xrHit)[0]?.getPose(ref)?.transform.matrix, y = pose.transform.position.y;
  if (e && e[5] > .85 && e[13] < y - .7) { space.floor = session.ground ? Math.min(space.floor, e[13]) : e[13]; session.ground = true; } else if (!session.ground && !placed) space.floor = y - 1.4;
  if (carry) {
    if (e) { const p = V(e[12], e[13], e[14]), n = V(e[4], e[5], e[6]), o = pose.transform.position, d = p.distanceTo(V(o.x, o.y, o.z)), h = carry.hit, a = h && h.n.dot(n) > .6 ? 1 - Math.exp(-7 * dt) : 1; carry.hit = { p, d, n: h ? h.n.lerp(n, a).normalize() : n }; carry.seen = 0; }
    else if ((carry.seen += dt) > .35) carry.hit = null;
  }
  if (!placed) { wait += dt; if (wait > 1) place(); }         // الكواكب معلّقة في الهواء، فلا ننتظر العثور على الأرض
}
// فقدان التتبع: نخفي المشهد ونوقف الشرح حتى يعرف الهاتف مكانه، فلا تنجرف الكواكب في الغرفة
let solid = 0, trust = false, run = 0;
// على آيفون لا يبقى المشهد مخفيًا: لمسة أو ست ثوانٍ تعيده وإن لم يعلن المحرّك عودة التتبع
function found(force) { trust = !!force; lost = false; lostT = 0; document.body.removeAttribute('data-hush'); showAll(true); sound.nudge(); navigator.vibrate?.(20); guide(carry ? '' : 'عاد التتبع. إن تغيّر المكان فافتح «أدوات»', 4000); if (carry) carry.said = null; }
function track3(ok, dt) {
  run = ok ? run + dt : 0; if (run > 3) trust = false;
  if (ok) { lostT = 0; solid = Math.min(1, solid + dt); if (lost) found(); return; }
  if (!placed) { if ((lostT += dt) > 2.5) guide('حرّك هاتفك ببطء يمينًا ويسارًا، ووجّهه إلى مكان مضيء فيه تفاصيل'); return; }
  if (lost) { if (mode === 'slam' && (lostT += dt) > 6) found(true); return; }
  if (solid < 1 || trust || (lostT += dt) < (mode === 'slam' ? 2 : .8)) return;      // لا نحكم بفقدان التتبع قبل أن يعمل ثانية كاملة
  lost = true; lostT = 0; document.body.setAttribute('data-hush', ''); showAll(false); sound.el.pause(); guide('فقد الهاتف مكانه. وجّهه ببطء إلى المكان الذي بدأت منه'); navigator.vibrate?.([30, 60, 30]);
}
let still = 0;
async function startSlam() {
  const ask = E => typeof E !== 'undefined' && E.requestPermission ? E.requestPermission().catch(() => 'denied') : null;
  const motion = [ask(window.DeviceMotionEvent), ask(window.DeviceOrientationEvent)];
  $('go').disabled = true; note('نجهّز تتبّع الحركة…');
  try {
    if ((await Promise.all(motion)).includes('denied')) return note('تحتاج الكواكب إلى إذن الحركة لتثبت في مكانها. أغلق الصفحة وافتحها من جديد، ثم اختر «سماح».');
    $('feed').hidden = false;
    track = await slam.run($('feed'), {
      pose: r => { if (mode !== 'slam') return; camera.position.copy(r.position); camera.quaternion.copy(r.rotation); camera.projectionMatrix.fromArray(r.intrinsics); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); still = r.trackingStatus === 'NORMAL' ? still + 1 : 0; },
      draw: () => mode === 'slam' && tick(performance.now()),
      lost: () => { leaveAR(); note('توقف تتبّع الحركة. ابدأ من جديد.'); },
    });
    note(''); still = 0; session = null; renderer.setAnimationLoop(null); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); enterAR('slam'); sound.renew(); met = false; space.floor = 0; resize(); guide('حرّك هاتفك ببطء، ووجّهه إلى مساحة خالية أمامك');
  } catch (e) {
    $('feed').hidden = true; console.error(e);
    if (e.name === 'NotAllowedError') note('لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، ثم أعد المحاولة.'); else { note(''); await startCamera(); }
  } finally { $('go').disabled = false; }
}
// للأجهزة التي لا تتبّع المشي: تلتفت الكواكب مع الهاتف فقط
async function startCamera() {
  const motion = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : null;
  try { stream = await backCamera(); }
  catch (e) { return note(e.name === 'NotAllowedError' ? 'لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، أو افتح الرابط في Chrome أو Safari.' : 'لم نجد كاميرا على هذا الجهاز. يمكنك متابعة استكشاف الكواكب هنا.'); }
  await motion; note('هاتفك لا يدعم تثبيت الأجسام في المكان. ستلتفت الكواكب معك، لكنها لا تبقى في مكانها إذا مشيت.'); const v = $('cam'); v.srcObject = stream; v.hidden = false; v.play().catch(() => {});
  look.q = look.base = null; look.yaw = 0; look.pitch = -.06; enterAR('camera'); if (isIOS) sound.renew(); space.floor = 0; resize(); v.onloadedmetadata = resize;
}
addEventListener('deviceorientation', e => {
  if (e.beta == null || mode !== 'camera') return; const r = Math.PI / 180, o = (screen.orientation?.angle ?? window.orientation ?? 0) * r;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta * r, e.alpha * r, -e.gamma * r, 'YXZ')).multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -o));
  if (!look.base) { const f = V(0, 0, -1).applyQuaternion(q); look.base = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, -f.z)); }
  look.q = q.premultiply(look.base);
});

/* ---------- الرابط المباشر ورمز QR ---------- */
// planets/#mars يفتح المريخ، وplanets/#sizes يفتح عرض الأحجام. الرمز في الهامش يتبع ما يراه المستخدم
const VIEWS = { orbits: 'المدارات', sizes: 'أحجام الكواكب', distances: 'المسافات', trio: 'الأرض والقمر والشمس' };
const qr = new QR({ link: 'planets/', title: 'المجموعة الشمسية' }); $('qrbox').append(qr.el);
function mark() {
  $('qrbox').hidden = !inPage(); if (!inPage()) return; const k = mode === 'home' ? '' : space.focus || (view === 'orbits' ? '' : view), title = BODIES[k]?.name || VIEWS[k] || 'المجموعة الشمسية';
  if (qr.link !== `planets/${k && '#' + k}`) qr.set(`planets/${k && '#' + k}`, title);
}
function direct() { const k = decodeURIComponent(location.hash.slice(1)); if (BODIES[k]) bring(k); else if (VIEWS[k] && k !== 'orbits') { setView(k); dockFor(); } }
addEventListener('hashchange', () => { if (mode === 'studio') direct(); });

/* ---------- الأزرار ---------- */
const openAR = $('go').onclick = async () => {
  sound.start(); quiet(); endQuiz(); note('');
  try { if (await navigator.xr?.isSessionSupported?.('immersive-ar').catch(() => false)) return await startXR(); await (isIOS ? startSlam() : startCamera()); }
  catch (e) { console.error(e); if (session) session.end(); note('تعذّر بدء الواقع المعزز على هذا الجهاز. يمكنك متابعة استكشاف الكواكب هنا.'); }
};
const board = startScreen({
  ar: async l => { prepare(l); const k = decodeURIComponent(location.hash.slice(1)); if (VIEWS[k]) setView(k, false); await openAR(); if (mode === 'home') setView('orbits', false); },   // رابط مثل ‎#trio‎ يفتح عرضه في الواقع المعزز مباشرة
  here: l => { explore(l); direct(); }, more: () => qr.open() });
board.set({ link: 'planets/', line: 'الكواكب أمامك' });
$('close').onclick = () => { if (quiz) { endQuiz(); if (space.focus) release(false); quiet(); chip(); dockFor(); } else if (space.focus) release(); else if (session) session.end(); else if (mode === 'studio' && view === 'trio') { lab.task = null; setView('orbits', false); quiet(); dockFor(); } else if (mode === 'studio') toHome(); else leaveAR(); };
// كتم واحد للراوي والخلفية، من هنا أو من زر شاشة البداية
const muteTo = m => { sound.mute(m); $('mute').setAttribute('aria-pressed', m); $('mute').lastElementChild.textContent = m ? 'مكتوم' : 'الصوت'; };
$('mute').onclick = () => dispatchEvent(new CustomEvent('sound-mute', { detail: { on: !sound.muted } }));
addEventListener('sound-mute', e => muteTo(!!e.detail?.on)); muteTo(sound.muted);
$('again').onclick = $('replay').onclick = $('unlock').onclick = () => { sound.start(); if (lastTold) tell(told()); };
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.el.pause(); else sound.nudge(); });
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => { setView(b.id); dockFor(); };
for (const b of document.querySelectorAll('[data-stage]')) b.onclick = () => { lab.open(b.dataset.stage); chip(); };
$('dare').onclick = () => { lab.challenge(); chip(); };
$('all').onclick = () => { lab.task = null; setView('orbits', false); };
$('quiz').onclick = () => { setView('orbits', false); quiz = { i: 0 }; space.quiz = true; chip(); dockFor(); guide(''); tell('quiz'); };
$('back').onclick = () => { if (!placed) return; if (track) { track.recenter(); home = null; camera.position.set(0, 1.4, 0); camera.quaternion.identity(); camera.updateMatrixWorld(); } const t = anchor(view); space.moveTo(t.p, t.yaw, view, t); zone = -1; navigator.vibrate?.(20); };
$('dark').onclick = e => { dark = !dark; space.darkTo = dark ? .58 : 0; e.currentTarget.setAttribute('aria-pressed', dark); };
$('more').onclick = () => { tools = !tools; dockFor(); };
$('lock').onclick = e => { locked = !locked; e.currentTarget.setAttribute('aria-pressed', locked); };
$('fit').onclick = $('space').onclick = () => {
  const all = Object.keys(SCALES); fit = all[(all.indexOf(fit) + 1) % all.length]; space.setScale(fit); sized = false; navigator.vibrate?.(15); if (home) home.size = space.sc.size;
  if (carry) carry.dist = space.sc.dist; else if (free(view)) { settle = null; space.sizeTo = space.sc.size; keep(); } else setView(view, false);
  if (/^distances/.test(playing?.name) && playing.name !== told()) tell(told());
  dockFor(); chip(); if (!carry) guide(view === 'distances' ? `نبتون الآن على بُعد ${metres(BODIES.neptune.au * space.sc.au)} من الشمس` : `مقاس ${{ table: 'الطاولة', room: 'الغرفة', hall: 'القاعة' }[fit]}`, 3000);
};
$('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1); $('home-planet').onclick = () => release();
for (const b of document.querySelectorAll('#hud button')) b.addEventListener('beforexrselect', e => e.preventDefault());

/* ---------- الإطار ---------- */
let last = 0, chipT = 0;
function tick(ms, frame) { const t = ms / 1000, gap = Math.max(0, t - last), dt = Math.min(.05, gap); last = t; if (!opening) step(dt, t, frame); }
function step(dt, t, frame) {
  if (inPage()) {
    if (mode === 'home' && !calm) orbitTo.yaw += dt * .035;
    for (const k in orbit) orbit[k] = D(orbit[k], orbitTo[k], space.focus ? 7 : 3.2, dt);
    if (sweep && space.k >= 1) { if (view === 'sizes') { firstTo.yaw += dt * .075; if (firstTo.yaw > .72) sweep = false; } else { firstTo.z -= dt * .26; if (firstTo.z < -2.3) sweep = false; } }
    for (const k in first) first[k] = D(first[k], firstTo[k], 3.4, dt);
    if (eyes) { camera.position.set(first.x, first.y, first.z); camera.quaternion.setFromEuler(new THREE.Euler(first.pitch, first.yaw, 0, 'YXZ')); }
    else { const c = Math.cos(orbit.pitch), d = orbit.dist; camera.position.set(orbit.tx + Math.sin(orbit.yaw) * c * d, orbit.ty + Math.sin(orbit.pitch) * d, orbit.tz + Math.cos(orbit.yaw) * c * d); camera.lookAt(orbit.tx, orbit.ty, orbit.tz); }
    // نرفع المشهد قليلًا فوق الأزرار
    const f = D(camera.fov, eyes ? (view === 'sizes' ? (fov === 45 ? (tall() ? 62 : 48) : fov) : 58) : 45, 5, dt); if (Math.abs(f - camera.fov) > .001) { camera.fov = f; }
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (mode === 'home' ? .03 : .055), innerWidth, innerHeight); if (!eyes) fov = 45;
  } else { if (camera.view?.enabled) camera.clearViewOffset(); if (mode === 'camera') { camera.position.set(0, 1.4, 0); if (look.q) camera.quaternion.slerp(look.q, .5); else camera.quaternion.setFromEuler(new THREE.Euler(look.pitch, look.yaw, 0, 'YXZ')); } }
  camera.updateMatrixWorld();
  if (mode === 'xr') xrFrame(frame, dt);
  if (mode === 'slam') track3(still > 0, dt);
  if (!placed && mode === 'slam') { wait += dt; if (still > 25 || wait > 12) place(); else if (wait > 4) guide('حرّك هاتفك ببطء يمينًا ويسارًا، ووجّهه إلى مكان مضيء فيه تفاصيل'); }
  if (!placed && mode === 'camera') { wait += dt; if (wait > 1.2) place(); }
  if (placed && !inPage() && !lost) follow(dt);
  if (ready && !lost) {
    const cam = camera; space.update(dt, cam); if (space.hiddenAll) showAll(false); runStory(dt);
    if (view === 'distances' && placed && mode !== 'home' && !space.focus && t - chipT > .15) { chipT = t; chip(); }
  }
  renderer.render(scene, camera);
  if (shot) { const s = shot; shot = null; try { s.ok(picture(frame)); } catch (e) { s.no(e); } }
}

/* ---------- الصورة ---------- */
let shot = null;
function picture(frame) {
  const hide = Object.values(space.bodies).flatMap(b => [b.tag, b.far]).filter(o => o?.visible && view !== 'distances'); for (const o of hide) o.visible = false;
  const veil = space.dome.material.uniforms.dark, was = veil.value; if (!inPage()) veil.value = Math.min(was, .16);      // وجه الطفل مضيء في الصورة
  try {
    if (mode === 'xr') {
      const v = frame?.getViewerPose(renderer.xr.getReferenceSpace())?.views[0], cam = v?.camera && renderer.xr.getCameraTexture(v.camera); if (!cam) return null;
      const w = 1080; return renderOver(THREE, renderer, scene, renderer.xr.getCamera().cameras[0], cam, w, Math.round(w * v.camera.height / v.camera.width));
    }
    renderer.render(scene, camera); return compose([...(mode === 'slam' ? [$('feed')] : mode === 'camera' ? [$('cam')] : []), renderer.domElement]);
  } finally { for (const o of hide) o.visible = true; veil.value = was; }
}
// المتصفح يحجب صورة الكاميرا داخل الواقع المعزز: نغلقه ونفتح كاميرا الصفحة والمشهد أمام المستخدم
async function plainPhoto() {
  if (mode !== 'xr' || !session) return false;
  await new Promise(ok => { session.addEventListener('end', () => setTimeout(ok, 300), { once: true }); session.end(); });
  await startCamera(); if (mode !== 'camera') return false; note('');
  for (let i = 0; i < 30 && !$('cam').videoWidth; i++) await new Promise(r => setTimeout(r, 100));
  for (let i = 0; i < 40 && !placed; i++) await new Promise(r => setTimeout(r, 100));
  if (carry) drop(); quiet(); guide(''); return placed;
}
const photo = new Photo({ root: $('ui'), plain: plainPhoto, name: 'planets', grab: () => new Promise((ok, no) => { shot = { ok, no }; }), onCount: () => { photo.title = space.focus ? `أنا و${BODIES[space.focus].name}` : view === 'trio' ? 'أنا والأرض والقمر' : 'أنا والمجموعة الشمسية'; } });
photo.button.id = 'shot'; photo.button.hidden = true; $('hud').append(photo.button); photo.button.addEventListener('beforexrselect', e => e.preventDefault());

/* ---------- الأرض والقمر والشمس ---------- */
const lab = space.lab = new Trio(space, { eye: $('eye'), state: $('state'), sub: $('sub'), move: $('move'), tilt: $('tilt'), level: () => level, tell, turn: () => { if (inPage() && view === 'trio') Object.assign(orbitTo, wide()); }, dock: () => { if (mode !== 'home') { dockFor(); chip(); } },
  cheer: () => { quiet(); sound.chime([523, 659, 784, 1047], .08); navigator.vibrate?.([20, 40, 20]); guide('أحسنتم!', 1800); } });

/* ---------- البداية ---------- */
renderer.setAnimationLoop(tick); Object.assign(orbit, homeCam(), { yaw: .2 }); Object.assign(orbitTo, homeCam());
try {
  await Promise.all([document.fonts.load('600 44px Alexandria', 'الأرض 2'), document.fonts.load('700 40px Ruqaa', 'زحل')]).catch(() => {});
  await space.load(k => { $('load').firstElementChild.style.transform = `scaleX(${k})`; }); lab.face(space.t.moon.image); ready = placed = true; setMode('home');
  $('load').hidden = true; $('levels').hidden = false; if (isIOS) slam.preload().catch(e => console.warn(e));
} catch (e) { console.error(e); (await import('./flat.js?v=11')).start('load'); }
if (new URLSearchParams(location.search).has('test')) window.app = { THREE, space, renderer, camera, step, tick, bring, release, setView, tap, orbit, orbitTo, first, firstTo, photo, sound, lab, explore, lift, drop, drag, shift, zoom, track3, get lost() { return lost; }, get fit() { return fit; }, get carry() { return carry; }, get mode() { return mode; }, get view() { return view; }, get quiz() { return quiz; }, get playing() { return playing; } };
