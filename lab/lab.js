// محرّك صفحات النماذج (الكيمياء والأحياء): الأوضاع والإيماءات والرواية والاختبار والواقع المعزز.
//
// lab({ title, lead, base, tint, models, text, len, v })
//   models  { id: { name, card, load: async lab => نموذج } }. الرابط المباشر لأي نموذج: #id
// والنموذج كائن فيه:
//   rise(v)                  صحيح إن كان المستخدم يدخل النموذج في هذا العرض، فيرتفع إلى مستوى عينه
//   group, radius            المجسم ونصف قطره بالأمتار (قد يتغير مع العرض)
//   views [{ id, label }]    الأزرار. setView(id) يبدّل، ويعيد اسم مقطع الشرح
//   parts { id: { label, at(v), r } }   نقاط اللمس. at تكتب الموضع بإحداثيات المجسم، وتعيد false لإخفائه
//   chip(level, size, ar)    [العنوان، السطر]، quiz { kids, school } أسئلة، slider اختياري
//   grab(ray) / drag(p) / drop()       اختياري: إمساك قطعة بالإصبع
//   update(dt, t), focus(id), onSlide(v), tap(ray)
import * as THREE from 'three';
import { Stage, V, damp as D, clamp, wrap } from './stage.js?v=14';
import { Sound } from './sound.js?v=14';
import { Photo, compose, renderOver, backCamera } from '../photo.js?v=31';
import { QR } from '../share/qr.js';
import { startScreen, glint } from '../share/start.js?v=1';
import * as slam from '../slam.js?v=30';

const PAGE = `<video id="cam" playsinline muted hidden></video><canvas id="feed" hidden></canvas><canvas id="view"></canvas>
<div id="ui"><div id="touch" role="application" aria-label="نموذج ثلاثي الأبعاد. اسحب لتديره، وقرّب بإصبعين، والمس أجزاءه"></div>
<div id="marks" hidden><svg aria-hidden="true"></svg></div>
<section id="home"><header><h1></h1><p id="lead"></p></header>
<div id="start"><div id="load" role="progressbar" aria-label="تحميل النموذج"><i></i><span>نجهّز المختبر…</span></div>
<div id="pick" role="radiogroup" aria-label="اختر النموذج" hidden></div>
<div id="levels" role="group" aria-label="اختر مستوى الشرح" hidden><button id="kids" class="main"><b>للأطفال</b><span>جمل قصيرة ولعب</span></button><button id="school" class="main"><b>للصفوف الأساسية</b><span>معلومات وأرقام</span></button></div></div></section>
<p id="note" role="status" hidden></p>
<section id="hud" hidden><div id="top"><button id="close" aria-label="رجوع">✕</button><output id="chip" hidden></output>
<button id="mute" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg><span>الصوت</span></button></div>
<p id="guide" role="status" hidden></p><button id="unlock" hidden>المس هنا لسماع الراوي</button>
<div id="cap" hidden><span id="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p id="say" aria-live="polite"></p><button id="again"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4"/></svg><span>إعادة</span></button></div>
<label id="slide" hidden><span></span><input type="range"><output></output></label>
<div id="answers" hidden></div>
<nav id="dock" hidden><button id="go">عرض بالواقع المعزز</button><button id="replay" hidden>أعد الصوت</button><span id="views" style="display:contents"></span><button id="quiz">اختبرني</button>
<button id="fix">ثبّته هنا</button><button id="snap" aria-pressed="false">على السطح</button><button id="lift">انقله</button><button id="names" aria-pressed="true">الأسماء</button></nav></section></div>`;

export async function lab(cfg) {
  document.body.insertAdjacentHTML('afterbegin', PAGE); document.body.dataset.mode = 'home';
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  document.querySelector('h1').textContent = cfg.title; $('lead').textContent = cfg.lead;
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local'); renderer.localClippingEnabled = true;
  const camera = new THREE.PerspectiveCamera(38, 1, .02, 100), stage = new Stage(renderer, cfg.tint), { scene } = stage, sound = new Sound();
  const root = new THREE.Group(); scene.add(root);          // root: مكان المجسم وحجمه في الغرفة
  let mode = 'home', level = 'school', model = null, id = '', view = '', placed = true, playing = null, lastTold = null, quiz = null, session = null, xrHit = null, stream = null, track = null, stall = 0, wait = 0, still = 0, floor = -1.4, focus = null, names = true, shot = null, busy = false;
  const models = {}, inPage = () => mode === 'home' || mode === 'studio', tall = () => innerWidth < innerHeight, rows = () => mode === 'studio' && innerWidth < 640;   // rows: زر الواقع المعزز في صف وحده تحت الشرح
  const orbit = { yaw: .4, pitch: .12, dist: 1.6, x: 0, y: 0, z: 0 }, orbitTo = { ...orbit }; let zoomed = 1, frameR = .3, spin = 0;
  const look = { q: null, base: null };

  const resize = () => {
    if (renderer.xr.isPresenting) return;
    renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = 38;
    if (mode === 'camera') { const v = $('cam'), w = v.videoWidth || 720, h = v.videoHeight || 1280, f = Math.max(w, h) / 2 / Math.tan(32 * Math.PI / 180); camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.min(h, w / camera.aspect) / 2 / f)); }
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  /* ---------- الراوي والنص المرافق ---------- */
  const ASK = ['quiz', 'quiz2', 'quiz3'], T = () => cfg.text[id][level];
  function caption(t) {
    if (!t && quiz && !quiz.done) t = T()[ASK[quiz.i]].at(-1);   // السؤال يبقى مكتوبًا حتى يُجاب عنه
    if ($('say').textContent !== (t || '')) $('say').textContent = t || ''; $('say').hidden = !t; $('cap').hidden = !t && !lastTold; $('cap').classList.toggle('done', !t); $('replay').disabled = !lastTold; document.body.style.setProperty('--cap', `${$('cap').offsetHeight}px`);
    $('again').lastElementChild.textContent = t ? 'إعادة' : 'أعد الشرح';
  }
  const voice = v => { document.body.dataset.voice = v; $('unlock').hidden = v !== 'blocked'; };
  let guideT = 0, noteT = 0;
  function guide(t, ms = 0) { if ($('guide').textContent !== (t || '')) $('guide').textContent = t || ''; $('guide').hidden = !t; clearTimeout(guideT); if (t && ms) guideT = setTimeout(guide, ms, ''); }
  function note(t) { $('note').textContent = t; $('note').hidden = !t; clearTimeout(noteT); if (t && !/^نجهّز/.test(t)) noteT = setTimeout(note, 12000, ''); }
  async function tell(name) {
    if (!T()[name]) return; const me = playing = { name, t: 0, len: cfg.len[id][level][name] || 5, started: false }; stall = 0;
    const parts = T()[name], total = parts.join('').length; let acc = 0; me.cues = parts.map(p => { const at = acc / total; acc += p.length; return { at, p }; });
    if (name !== 'wrong') lastTold = name; caption(parts[0]); voice('wait'); const r = await sound.say(name);
    if (playing !== me || !r) return; me.live = r === 'on'; me.started = true; voice(r);
  }
  function quiet() { sound.hush(); playing = null; caption(''); voice('off'); }
  function runStory(dt) {
    if (!playing) return;
    if (playing.live) {
      const was = playing.t; if (sound.ended) playing.t = playing.len + 1; else { playing.t = Math.min(sound.time, playing.len - .01); if (sound.el.paused) sound.nudge(); }
      stall = playing.t > was ? 0 : stall + dt; if (stall > 2.5) { stall = 0; if (!sound.rescue(playing.t)) { playing.live = false; sound.hush(); voice('blocked'); } }   // بعض الهواتف توقف الصوت بصمت عند فتح الكاميرا
    } else if (playing.started) playing.t += dt;
    const k = playing.t / playing.len; if (k < 1) return caption(playing.cues.filter(c => c.at <= k + .001).pop().p);
    const n = playing.name; playing = null; caption(''); voice('off'); if (n in model.parts && !quiz) setFocus(null); if (fresh && mode === 'studio' && !quiz) { fresh = false; setTimeout(glint, 500); }
  }

  /* ---------- النموذج والعروض ---------- */
  const api = { THREE, renderer, sound, tell, guide, quiet, chip: () => chip(), get level() { return level; }, get ar() { return !inPage(); }, get size() { return pose.size; }, buzz: ms => navigator.vibrate?.(ms), get quiz() { return !!quiz; }, slide: v => { $('slide').children[1].value = v; slid(false); }, camera, calm };
  async function choose(k) {
    if (busy || (k === id && model)) return; busy = true; const at = $('pick').querySelector(`[data-id=${k}]`); at?.setAttribute('aria-busy', true);
    try {
      const m = models[k] ||= await cfg.models[k].load(api); model?.group.removeFromParent(); model = m; id = k; root.add(m.group); buildMarks(); buildViews();
      for (const b of $('pick').children) b.setAttribute('aria-checked', b.dataset.id === k);
      view = m.views[0].id; m.setView(view, true); frameR = m.radius; zoomed = 1; qr.set(`${cfg.base}/#${k}`, cfg.models[k].name); start.set({ link: `${cfg.base}/#${k}`, line: cfg.models[k].line }); Object.assign(orbitTo, { yaw: m.yaw ?? .4, pitch: m.pitch ?? .12 }); history.replaceState(null, '', `${location.pathname}${location.search}#${k}`);
      document.documentElement.style.setProperty('--bar', m.slider?.bar || '');
    } finally { busy = false; at?.removeAttribute('aria-busy'); }
  }
  function buildViews() { $('views').replaceChildren(...model.views.map(v => { const b = document.createElement('button'); b.textContent = v.label; b.dataset.view = v.id; b.onclick = () => setView(v.id); b.addEventListener('beforexrselect', e => e.preventDefault()); return b; })); }
  function setView(v, say = true) {
    setFocus(null, false); view = v; zoomed = 1; spin = 0; const clip = model.setView(v), a = model.look?.[v] || [model.yaw ?? .4, model.pitch ?? .12]; orbitTo.yaw = orbit.yaw + wrap(a[0] - orbit.yaw); orbitTo.pitch = a[1]; dockFor(); chip(); guide('');
    if (say && !quiz) { if (clip) tell(clip); const g = model.guide?.(v, level, !inPage()); if (g) guide(g, 6500); }
    // نموذج ندخله: يرتفع إلى مستوى العين، ثم يعود إلى مكانه
    if (!inPage() && placed) { if (model.rise?.(v)) { low ??= pose.p.y; pose.p.y = Math.max(low, camera.getWorldPosition(V()).y - .35); } else if (low !== null) { pose.p.y = low; low = null; } }
  }
  let chipHtml = '';
  function chip() {
    if (quiz || mode === 'home' || carry || !model) return void ($('chip').hidden = true);
    const [b, t] = model.chip(level, pose.size, !inPage()), h = `${b}|${t}`; $('chip').hidden = false; if (h === chipHtml) return; chipHtml = h;
    const e = document.createElement('b'); e.textContent = b; $('chip').replaceChildren(...(b ? [e] : []), t || '');
  }
  function setFocus(k, say = true) {
    if (focus === k) { if (k && say) tell(k); return; } focus = k; model?.focus?.(k); for (const m of marks) m.el.classList.toggle('on', m.id === k);
    if (k && say) { sound.chime([440, 660], .05); api.buzz(12); tell(k); }
  }
  const slid = (user = true) => { const s = model.slider, v = +$('slide').children[1].value; $('slide').lastElementChild.textContent = s.show(v, level); model.onSlide(v, user); };

  /* ---------- أسماء الأجزاء ---------- */
  let marks = []; const svg = $('marks').querySelector('svg'), NS = 'http://www.w3.org/2000/svg';
  function buildMarks() {
    for (const m of marks) m.el.remove(); svg.replaceChildren();
    marks = Object.entries(model.parts).map(([k, p]) => {
      const el = document.createElement('button'), s = document.createElement('span'), line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'); s.textContent = p.label; el.append(s); dot.setAttribute('r', 5); svg.append(line, dot); $('marks').append(el);
      el.onclick = () => { if (!quiz) setFocus(k); }; el.addEventListener('beforexrselect', e => e.preventDefault()); return { id: k, p, el, line, dot, x: 0, y: 0, side: 0, on: false, w: 0 };
    });
  }
  const pv = V();
  const toPx = v => { v.project(camera); return v.z > 1 || v.z < -1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  function layMarks(dt) {
    const show = names && placed && !carry && !quiz && mode !== 'home' && !photo.view; $('marks').hidden = !show; if (!show) return;
    const c = toPx(root.localToWorld(pv.set(0, 0, 0))), top = 84, low = innerHeight - ($('hud').classList.contains('slid') ? 236 : 168) - (rows() ? 62 : 0), cols = { '-1': [], 1: [] };
    for (const m of marks) {
      const ok = c && m.p.at(pv) !== false, s = ok && toPx(model.group.localToWorld(pv)); m.was = m.on; m.on = !!s && s[0] > -20 && s[0] < innerWidth + 20 && s[1] > 40 && s[1] < innerHeight - 90; m.el.hidden = !m.on; m.line.style.display = m.dot.style.display = m.on ? '' : 'none'; if (!m.on) continue;
      m.s = s; m.w ||= m.el.offsetWidth; const dx = s[0] - c[0]; if (!m.side || !m.was || Math.abs(dx) > 26) m.side = dx < 0 ? -1 : 1; cols[m.side].push(m);
    }
    // إن ازدحم جانب، ننقل الأقرب إلى الوسط إلى الجانب الآخر
    for (const k of [-1, 1]) while (cols[k].length > cols[-k].length + 1) { cols[k].sort((a, b) => Math.abs(a.s[0] - c[0]) - Math.abs(b.s[0] - c[0])); const m = cols[k].shift(); m.side = -k; cols[-k].push(m); }
    const eye = camera.getWorldPosition(V()), R = model.radius * pose.size / Math.max(.2, eye.distanceTo(root.position)) * camera.projectionMatrix.elements[5] * innerHeight / 2;
    for (const k of [-1, 1]) {
      const col = cols[k].sort((a, b) => a.s[1] - b.s[1]); let y = top; const gap = Math.min(46, (low - top) / Math.max(1, col.length));
      col.forEach((m, i) => { m.ty = clamp(m.s[1] - 22, y, Math.max(y, low - (col.length - i) * gap)); y = m.ty + gap; const x = c[0] + k * (Math.min(R, innerWidth * .5) + 16); m.tx = k > 0 ? Math.min(x, innerWidth - m.w - 8) : Math.max(x - m.w, 8);
        const e = m.edge = (m.p.edge || 0) * pose.size / Math.max(.2, eye.distanceTo(root.position)) * camera.projectionMatrix.elements[5] * innerHeight / 2; if (m.tx < m.s[0] + e + 6 && m.tx + m.w > m.s[0] - e - 6) { const low = m.s[1] > c[1]; m.ty = m.s[1] - 22 + (low ? 1 : -1) * (e + 46); y = m.ty + gap; } });
    }
    for (const m of marks) if (m.on) {
      const a = m.was ? 1 - Math.exp(-9 * dt) : 1; m.x += (m.tx - m.x) * a; m.y += (m.ty - m.y) * a; m.el.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`;
      const over = m.x < m.s[0] && m.x + m.w > m.s[0], ex = over ? m.s[0] : m.side > 0 ? m.x : m.x + m.w, ey = over ? m.y + (m.y + 22 > m.s[1] ? 8 : 36) : m.y + 22, n = Math.hypot(ex - m.s[0], ey - m.s[1]) || 1, sx = m.s[0] + (ex - m.s[0]) / n * m.edge, sy = m.s[1] + (ey - m.s[1]) / n * m.edge;
      m.line.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`); m.dot.setAttribute('cx', sx.toFixed(1)); m.dot.setAttribute('cy', sy.toFixed(1));
    }
  }

  /* ---------- الاختبار ---------- */
  function ask() {
    const q = model.quiz[level][quiz.i], name = ASK[quiz.i]; quiz.q = q; quiz.done = false; if (q.view && view !== q.view) setView(q.view, false); model.quizzed?.(q);
    $('answers').hidden = !q.choices; if (q.choices) $('answers').replaceChildren(...q.choices.map((c, i) => { const b = document.createElement('button'); b.textContent = c; b.onclick = () => answer(i === q.right, b); b.addEventListener('beforexrselect', e => e.preventDefault()); return b; }));
    dockFor(); tell(name);
  }
  function answer(ok, b) {
    if (!quiz || quiz.done) return; if (!ok) { b?.classList.add('no'); sound.chime([330, 262], .05); return void tell('wrong'); }
    quiz.done = true; b?.classList.add('right'); sound.chime([523, 659, 784, 1047], .08); api.buzz(30); quiet(); if (quiz.q.tap) setFocus(quiz.q.tap, false); quiz.i++; const mine = quiz;
    setTimeout(() => { if (quiz !== mine) return; setFocus(null, false); if (quiz.i < 3) return ask(); endQuiz(); tell('win'); }, 1700);
  }
  function endQuiz() { if (!quiz) return; quiz = null; $('answers').hidden = true; dockFor(); chip(); }

  /* ---------- اللمس ---------- */
  const ray = new THREE.Raycaster(), aimAt = (x, y) => { ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera); return ray.ray; };
  function pick(x, y) {
    let best = null, score = 1; const eye = camera.getWorldPosition(V());
    for (const k in model.parts) { const p = model.parts[k]; if (p.at(pv) === false) continue; model.group.localToWorld(pv); const d = eye.distanceTo(pv), s = toPx(pv); if (!s) continue; const rad = (p.r || .03) * pose.size / d * camera.projectionMatrix.elements[5] * innerHeight / 2, q = Math.hypot(s[0] - x, s[1] - y) / (rad + 18); if (q < score) { score = q; best = k; } }
    return best;
  }
  function tap(x, y) {
    if (!placed) return; if (carry) return drop();
    if (quiz) { if (quiz.done || !quiz.q.tap) return; const k = pick(x, y); return k ? answer(k === quiz.q.tap) : void 0; }
    if (model.tap?.(aimAt(x, y))) return; const k = pick(x, y); if (k) setFocus(k); else if (focus) { setFocus(null); quiet(); }
  }
  const pts = new Map(), P = $('touch'); let moved = 0, down = [0, 0], pinch = null, first = null, kind = {}, hold = null;
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(b[0] - a[0], b[1] - a[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }, startTwo = () => { pinch = first = pts.size === 2 ? two() : null; kind = {}; };
  const letGo = () => { if (hold) { hold = null; model.drop(); } };
  P.addEventListener('pointerdown', e => {
    P.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size > 1) { letGo(); startTwo(); moved = 99; return; }
    moved = 0; down = [e.clientX, e.clientY]; if (placed && !carry && !quiz && mode !== 'home' && model.grab) { const r = aimAt(e.clientX, e.clientY), d = model.grab(r, camera); if (d) { hold = { d, x: e.clientX, y: e.clientY }; api.buzz(12); } }
  });
  P.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { moved = Math.max(moved, Math.hypot(e.clientX - down[0], e.clientY - down[1])); if (hold) { hold.x = e.clientX; hold.y = e.clientY; } else if (moved >= 14) turn(dx, dy); }
    else if (pts.size === 2 && pinch) { const n = two(), was = pinch; pinch = n; if (!kind.size && Math.abs(Math.log(n.d / first.d)) > .1) kind.size = true; if (!kind.move && Math.hypot(n.x - first.x, n.y - first.y) > 14) kind.move = true; if (kind.size) zoom(n.d / (was.d || n.d)); if (kind.move && !inPage()) shift(n.x - was.x, n.y - was.y); }
  });
  for (const ev of ['pointerup', 'pointercancel']) P.addEventListener(ev, e => { const had = pts.delete(e.pointerId), held = hold && moved >= 14; letGo(); startTwo(); if (ev === 'pointerup' && had && !pts.size && moved < 14 && !held) tap(e.clientX, e.clientY); });
  P.addEventListener('touchend', e => e.preventDefault(), { passive: false });   // وإلا نقل المتصفح النقرة إلى أقرب زر
  P.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .001)); }, { passive: false });
  const flat = () => { const e = camera.matrixWorld.elements, f = Math.abs(e[9]) > .8 ? V(e[4], 0, e[6]).multiplyScalar(e[9] > 0 ? 1 : -1) : V(-e[8], 0, -e[10]); return f.normalize(); };
  const Q = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
  function turn(dx, dy) {
    spin = 0; if (inPage()) { orbitTo.yaw -= dx * .008; orbitTo.pitch = clamp(orbitTo.pitch + dy * .006, -1.3, 1.4); return; }
    if (!placed) return; const f = flat(), q = Q(V(0, 1, 0), dx * .009).multiply(Q(V(-f.z, 0, f.x), dy * .007)); if (carry) carry.turn.premultiply(q); else pose.q.premultiply(q);
  }
  function shift(dx, dy) {                                  // بإصبعين: يمينًا ويسارًا وإلى أعلى وأسفل
    if (!placed || carry) return; const m = 2 * Math.max(.3, camera.getWorldPosition(V()).distanceTo(pose.p)) / camera.projectionMatrix.elements[5] / innerHeight, f = flat(); pose.p.addScaledVector(V(-f.z, 0, f.x), dx * m); pose.p.y = clamp(pose.p.y - dy * m, floor + .05, floor + 4);
  }
  function zoom(k) { if (inPage()) { zoomed = clamp(zoomed / k, .22, 2.2); spin = 0; } else if (placed) { pose.size = clamp(pose.size * k, .15, model.max || 6); chip(); } }

  /* ---------- وضع النموذج في الغرفة ---------- */
  // يتبع النموذج الهاتف حتى يلمس المستخدم الشاشة، فيثبت في الهواء أو على سطح
  const pose = { p: V(), q: new THREE.Quaternion(), size: 1 }; let carry = null, low = null;
  const WHERE = { wall: 'على الحائط', ceiling: 'تحت السقف', table: 'فوق السطح' };
  function aim() {
    const eye = camera.getWorldPosition(V()), fw = V(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), f = flat(), h = carry.hit, R = model.radius * pose.size; let p, yaw = Math.atan2(-f.x, -f.z);
    if (carry.on) { p = h.p.clone().addScaledVector(h.n, (model.rest ?? model.radius) * pose.size + .01); if (carry.on === 'wall') yaw = Math.atan2(h.n.x, h.n.z); }
    else { p = eye.addScaledVector(fw, h ? clamp(h.d - R, .35, carry.dist) : carry.dist); p.y = Math.max(p.y, floor + .2); }
    return { p, q: carry.turn.clone().multiply(Q(V(0, 1, 0), yaw)) };
  }
  function lift(begin) {
    carry = { dist: begin ? (model.reach || 1.1) : clamp(camera.getWorldPosition(V()).distanceTo(pose.p), .4, 3), turn: new THREE.Quaternion(), hit: null, seen: 0, on: '', said: null, snap: false };
    if (begin) { pose.size = model.start || 1; root.scale.setScalar(.001); placed = root.visible = true; const t = aim(); pose.p.copy(t.p); pose.q.copy(t.q); root.position.copy(t.p); root.quaternion.copy(t.q); } setFocus(null, false); $('snap').setAttribute('aria-pressed', false); chip(); dockFor(); api.buzz(15);
  }
  function follow(dt) {
    if (carry) {
      const h = carry.hit; carry.on = h && carry.snap && h.d < 3.2 ? Math.abs(h.n.y) < .3 ? 'wall' : h.n.y < -.7 ? 'ceiling' : h.n.y > .7 ? 'table' : '' : '';
      if (carry.said !== carry.on) { if (carry.on) api.buzz(20); carry.said = carry.on; guide(carry.on ? `سيثبت ${WHERE[carry.on]}. المس الشاشة لتثبيته` : 'وجّه هاتفك إلى أي مكان في الغرفة، ثم المس الشاشة لتثبيته'); }
      const t = aim(); pose.p.copy(t.p); pose.q.copy(t.q);
    }
    const a = 1 - Math.exp(-(carry ? 9 : 14) * dt); root.position.lerp(pose.p, a); root.quaternion.slerp(pose.q, a); root.scale.setScalar(D(root.scale.x, pose.size, 8, dt));
  }
  function drop() {
    if (!carry) return; carry = null; low = null; api.buzz(30); sound.chime([392, 523, 784], .06); chip(); dockFor(); const g = model.guide?.(view, level, true); guide(g || 'إصبع واحد يديره، وإصبعان يحرّكانه ويكبّرانه', 6000); tell(model.placed?.(view) || lastTold || 'intro');
  }
  $('fix').onclick = drop; $('lift').onclick = () => { if (placed && !carry) lift(); };
  $('snap').onclick = e => { if (!carry) return; carry.snap = !carry.snap; e.currentTarget.setAttribute('aria-pressed', carry.snap); };
  $('names').onclick = e => { names = !names; e.currentTarget.setAttribute('aria-pressed', names); };

  /* ---------- الأوضاع ---------- */
  function dockFor() {
    const page = mode === 'studio', own = !quiz && !carry, show = { go: page && own, replay: !page && !carry, quiz: own && page, fix: !!carry, snap: !!carry && !!xrHit, lift: own && !page, names: own && !page };
    for (const k in show) $(k).hidden = !show[k]; for (const b of $('views').children) { b.hidden = !own; b.setAttribute('aria-pressed', b.dataset.view === view); }
    $('dock').hidden = mode === 'home' || !placed || !!quiz; $('shot').hidden = !placed || !!carry || mode === 'home' || !!quiz;
    const s = own && placed && mode !== 'home' && model?.slider && model.slider.views.includes(view); $('slide').hidden = !s; $('hud').classList.toggle('slid', !!s); document.body.classList.toggle('quiz', !!quiz);
    if (s) { const i = $('slide').children[1], c = model.slider; $('slide').firstElementChild.textContent = c.label; i.setAttribute('aria-label', c.label); i.min = c.min; i.max = c.max; i.value = model.slide; $('slide').lastElementChild.textContent = c.show(model.slide, level); }
  }
  $('slide').children[1].oninput = () => slid();
  function setMode(m) { mode = m; document.body.dataset.mode = m; $('home').hidden = m !== 'home'; $('hud').hidden = m === 'home'; guide(''); stage.page.visible = inPage(); if (inPage()) { root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1); pose.size = 1; root.visible = true; } dockFor(); chip(); }
  function leaveAR() {
    photo.close(); shot = null; carry = null; letGo(); quiet(); lastTold = null; caption(''); endQuiz(); setFocus(null, false); if (isIOS && (track || stream)) sound.renew(); stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').hidden = true; $('cam').srcObject = null;
    if (track) { track.stop(); track = null; $('feed').hidden = true; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setAnimationLoop(tick); }
    placed = true; renderer.setClearAlpha(1); model.inAR?.(false); setMode('studio'); resize();
  }
  function toHome() { quiet(); lastTold = null; endQuiz(); setFocus(null, false); setMode('home'); note(''); view = model.views[0].id; model.setView(view, true); spin = 1; zoomed = 1; }
  function prepare(l) { level = document.body.dataset.level = l; sound.start(); sound.load(`${cfg.base}/audio/${id}/${l}`, Object.keys(T()), cfg.v); note(''); }
  let fresh = false;                                        // أول شرح في العرض: بعده يلمع زر الواقع المعزز
  function explore(l) { prepare(l); fresh = true; setMode('studio'); setView(model.views[0].id); if (isIOS) slam.preload().catch(e => console.warn(e)); }
  function enterAR(m) { placed = false; low = null; carry = null; wait = 0; endQuiz(); setFocus(null, false); setMode(m); root.visible = false; renderer.setClearAlpha(0); model.inAR?.(true); }
  // فتح الكاميرا والتتبّع يشغل الهاتف ثانية أو أكثر: نوقف رسم الصفحة حتى ينتهي، ونخبر المستخدم فورًا
  let opening = false;
  async function startXR() {
    let s; opening = true; note('نفتح الواقع المعزز…');
    try { s = await navigator.xr.requestSession('immersive-ar', { optionalFeatures: ['hit-test', 'dom-overlay', 'camera-access'], domOverlay: { root: $('ui') } }); } finally { opening = false; note(''); }
    session = s; enterAR('xr'); floor = -1.4; s.addEventListener('end', () => { session = null; xrHit = null; leaveAR(); });
    await renderer.xr.setSession(s); guide('وجّه هاتفك إلى مساحة خالية أمامك');
    try { const at = await s.requestReferenceSpace('viewer'); xrHit = await s.requestHitTestSource({ space: at, entityTypes: ['plane', 'point'] }).catch(() => s.requestHitTestSource({ space: at })); } catch { xrHit = null; } if (carry) dockFor();
  }
  function xrFrame(frame, dt) {
    if (!frame || !session) return; const ref = renderer.xr.getReferenceSpace(), at = frame.getViewerPose(ref); if (!at || at.emulatedPosition) return guide('حرّك هاتفك ببطء حتى يتعرّف على الغرفة', 1500);
    const e = xrHit && frame.getHitTestResults(xrHit)[0]?.getPose(ref)?.transform.matrix, o = at.transform.position; if (e && e[5] > .85 && e[13] < o.y - .7) { floor = session.ground ? Math.min(floor, e[13]) : e[13]; session.ground = true; }
    if (carry) { if (e) { const p = V(e[12], e[13], e[14]), n = V(e[4], e[5], e[6]), h = carry.hit, a = h && h.n.dot(n) > .6 ? 1 - Math.exp(-7 * dt) : 1; carry.hit = { p, d: p.distanceTo(V(o.x, o.y, o.z)), n: h ? h.n.lerp(n, a).normalize() : n }; carry.seen = 0; } else if ((carry.seen += dt) > .35) carry.hit = null; }
    if (!placed && (wait += dt) > 1) lift(true);
  }
  async function startSlam() {
    const askFor = E => typeof E !== 'undefined' && E.requestPermission ? E.requestPermission().catch(() => 'denied') : null, motion = [askFor(window.DeviceMotionEvent), askFor(window.DeviceOrientationEvent)]; $('go').disabled = true; note('نجهّز تتبّع الحركة…');
    try {
      if ((await Promise.all(motion)).includes('denied')) return note('يحتاج النموذج إلى إذن الحركة ليثبت في مكانه. أغلق الصفحة وافتحها من جديد، ثم اختر «سماح».'); $('feed').hidden = false;
      track = await slam.run($('feed'), {
        pose: r => { if (mode !== 'slam') return; camera.position.copy(r.position); camera.quaternion.copy(r.rotation); camera.projectionMatrix.fromArray(r.intrinsics); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); still = r.trackingStatus === 'NORMAL' ? still + 1 : 0; },
        draw: () => mode === 'slam' && tick(performance.now()), lost: () => { leaveAR(); note('توقف تتبّع الحركة. ابدأ من جديد.'); },
      });
      note(''); still = 0; renderer.setAnimationLoop(null); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); enterAR('slam'); sound.renew(); floor = 0; resize(); guide('حرّك هاتفك ببطء، ووجّهه إلى مساحة خالية أمامك');
    } catch (e) { $('feed').hidden = true; console.error(e); if (e.name === 'NotAllowedError') note('لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، ثم أعد المحاولة.'); else { note(''); await startCamera(); } } finally { $('go').disabled = false; }
  }
  async function startCamera() {                            // للأجهزة التي لا تتبّع المشي: يلتفت النموذج مع الهاتف فقط
    const motion = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : null;
    try { stream = await backCamera(); } catch (e) { return note(e.name === 'NotAllowedError' ? 'لم يُسمح باستخدام الكاميرا. اسمح بها من إعدادات المتصفح، أو افتح الرابط في Chrome أو Safari.' : 'لم نجد كاميرا على هذا الجهاز. يمكنك متابعة استكشاف النموذج هنا.'); }
    await motion; const v = $('cam'); v.srcObject = stream; v.hidden = false; v.play().catch(() => {}); look.q = look.base = null; enterAR('camera'); if (isIOS) sound.renew(); floor = 0; resize(); v.onloadedmetadata = resize; note('هذا الجهاز لا يتتبّع المشي، فيظهر النموذج فوق صورة الكاميرا.');
  }
  addEventListener('deviceorientation', e => {
    if (e.beta == null || mode !== 'camera') return; const r = Math.PI / 180, o = (screen.orientation?.angle ?? window.orientation ?? 0) * r, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta * r, e.alpha * r, -e.gamma * r, 'YXZ')).multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)).multiply(Q(V(0, 0, 1), -o));
    if (!look.base) { const f = V(0, 0, -1).applyQuaternion(q); look.base = Q(V(0, 1, 0), Math.atan2(f.x, -f.z)); } look.q = q.premultiply(look.base);
  });

  /* ---------- الأزرار ---------- */
  const openAR = $('go').onclick = async () => {
    sound.start(); quiet(); note(''); try { if (await navigator.xr?.isSessionSupported?.('immersive-ar').catch(() => false)) return await startXR(); await (isIOS ? startSlam() : startCamera()); }
    catch (e) { console.error(e); if (session) session.end(); note('تعذّر بدء الواقع المعزز على هذا الجهاز. يمكنك متابعة استكشاف النموذج هنا.'); }
  };
  const start = startScreen({ ar: async l => { if (!busy) { prepare(l); model.setView(view); await openAR(); if (mode === 'home') model.setView(view, true); } }, here: l => { if (!busy) explore(l); }, more: () => qr.open() });
  $('close').onclick = () => { if (quiz) { endQuiz(); setFocus(null, false); quiet(); } else if (session) session.end(); else if (mode === 'studio') toHome(); else leaveAR(); };
  // كتم واحد للراوي والخلفية، من هنا أو من زر شاشة البداية
  const muteTo = m => { sound.mute(m); $('mute').setAttribute('aria-pressed', m); $('mute').lastElementChild.textContent = m ? 'مكتوم' : 'الصوت'; };
  $('mute').onclick = () => dispatchEvent(new CustomEvent('sound-mute', { detail: { on: !sound.muted } }));
  addEventListener('sound-mute', e => muteTo(!!e.detail?.on)); muteTo(sound.muted);
  $('again').onclick = $('replay').onclick = $('unlock').onclick = () => { sound.start(); if (lastTold) tell(lastTold); };
  $('quiz').onclick = () => { setFocus(null, false); guide(''); quiz = { i: 0 }; chip(); ask(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.el.pause(); else sound.nudge(); });

  /* ---------- الإطار ---------- */
  let last = 0; const at = V(), up = V();
  const tick = (ms, frame) => { const t = ms / 1000, dt = Math.min(.05, Math.max(0, t - last)); last = t; if (!opening) step(dt, t, frame); };
  function step(dt, t, frame) {
    if (inPage() && model) {
      if (!calm && (mode === 'home' || spin)) orbitTo.yaw += dt * .16; frameR = D(frameR, model.radius, 2.6, dt);
      // نُبقي المجسم كله بين الشريط العلوي والأزرار. وعند لمس جزء تقترب الكاميرا منه
      const free = mode === 'home' ? (tall() ? .33 : .62) : ($('hud').classList.contains('slid') ? .54 : .62) - (rows() ? .07 : 0), tan = Math.tan(camera.fov * Math.PI / 360), fit = frameR / tan / Math.min(free, camera.aspect * .94);
      const p = focus && model.parts[focus], near = p && p.at(at) !== false ? 1 : 0; if (near) { model.group.localToWorld(at); at.multiplyScalar(.45); } else at.set(0, 0, 0);
      orbitTo.x = at.x; orbitTo.y = at.y; orbitTo.z = at.z; orbitTo.dist = fit * zoomed * (near ? .76 : 1); for (const k in orbit) orbit[k] = D(orbit[k], orbitTo[k], k === 'yaw' || k === 'pitch' ? 9 : 4, dt);
      const c = Math.cos(orbit.pitch), d = orbit.dist; camera.position.set(orbit.x + Math.sin(orbit.yaw) * c * d, orbit.y + Math.sin(orbit.pitch) * d, orbit.z + Math.cos(orbit.yaw) * c * d); camera.lookAt(orbit.x, orbit.y, orbit.z);
      camera.setViewOffset(innerWidth, innerHeight, mode === 'home' && !tall() ? innerWidth * (innerHeight < 480 ? .22 : .14) : 0, innerHeight * (mode === 'home' ? (tall() ? .115 : 0) : ($('hud').classList.contains('slid') ? .085 : .05) + (rows() ? .035 : 0)), innerWidth, innerHeight);
    } else { if (camera.view?.enabled) camera.clearViewOffset(); if (mode === 'camera') { camera.position.set(0, 1.4, 0); if (look.q) camera.quaternion.slerp(look.q, .5); else camera.quaternion.identity(); } }
    camera.updateMatrixWorld(); if (mode === 'xr') xrFrame(frame, dt);
    if (!placed && mode === 'slam') { wait += dt; if (still > 25 || wait > 6) lift(true); } if (!placed && mode === 'camera' && (wait += dt) > .8) lift(true);
    if (placed && !inPage()) follow(dt);
    if (model) { root.updateMatrixWorld(true); if (hold) { const r = aimAt(hold.x, hold.y); model.drag(model.group.worldToLocal(r.at(hold.d, V())), r); } model.update(dt, t); runStory(dt); }
    stage.update(dt, t, renderer); renderer.render(scene, camera); if (model) layMarks(dt);
    if (shot) { const s = shot; shot = null; try { s.ok(picture(frame)); } catch (e) { s.no(e); } }
  }
  function picture(frame) {
    if (mode === 'xr') { const v = frame?.getViewerPose(renderer.xr.getReferenceSpace())?.views[0], cam = v?.camera && renderer.xr.getCameraTexture(v.camera); if (!cam) return null; return renderOver(THREE, renderer, scene, renderer.xr.getCamera().cameras[0], cam, 1080, Math.round(1080 * v.camera.height / v.camera.width)); }
    renderer.render(scene, camera); return compose([...(mode === 'slam' ? [$('feed')] : mode === 'camera' ? [$('cam')] : []), renderer.domElement]);
  }
  // المتصفح يحجب صورة الكاميرا داخل الواقع المعزز: نغلقه ونفتح كاميرا الصفحة والنموذج أمام المستخدم
  async function plainPhoto() {
    if (mode !== 'xr' || !session) return false;
    await new Promise(ok => { session.addEventListener('end', () => setTimeout(ok, 300), { once: true }); session.end(); });
    await startCamera(); if (mode !== 'camera') return false; note('');
    for (let i = 0; i < 30 && !$('cam').videoWidth; i++) await new Promise(r => setTimeout(r, 100));
    for (let i = 0; i < 40 && !placed; i++) await new Promise(r => setTimeout(r, 100));
    if (carry) drop(); quiet(); guide(''); return placed;
  }
  const photo = new Photo({ root: $('ui'), plain: plainPhoto, name: cfg.base, grab: () => new Promise((ok, no) => { shot = { ok, no }; }), onCount: () => { photo.title = `أنا و${cfg.models[id].name}`; } });
  photo.button.id = 'shot'; photo.button.hidden = true; $('hud').append(photo.button);
  for (const b of document.querySelectorAll('#hud button, #slide')) b.addEventListener('beforexrselect', e => e.preventDefault());

  // رمز QR للرابط المباشر، في الهامش، ويختفي في الواقع المعزز
  const qr = new QR({ link: `${cfg.base}/`, title: cfg.title }); qr.el.id = 'qr'; $('ui').append(qr.el);

  /* ---------- البداية ---------- */
  for (const k in cfg.models) { const m = cfg.models[k], b = document.createElement('button'), i = new Image(), s = document.createElement('span'); b.dataset.id = k; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', false); i.src = `${cfg.base}/${k}.jpg?v=${cfg.v}`; i.alt = ''; s.textContent = m.name; b.append(i, s); b.onclick = () => choose(k).catch(fail); $('pick').append(b); }
  const fail = e => { console.error(e); $('load').hidden = false; $('load').querySelector('span').textContent = 'تعذّر تحميل النموذج. تحقق من الاتصال ثم أعد فتح الصفحة.'; };
  spin = 1; renderer.setAnimationLoop(tick);
  try {
    await Promise.all([document.fonts.load('600 44px Alexandria', 'الماء HO'), document.fonts.load('700 40px Ruqaa', 'الماء')]).catch(() => {}); $('load').firstElementChild.style.transform = 'scaleX(.6)';
    const want = location.hash.slice(1); await choose(want in cfg.models ? want : Object.keys(cfg.models)[0]); orbit.dist = model.radius * 6; $('load').hidden = true; $('levels').hidden = false; if (isIOS) slam.preload().catch(e => console.warn(e)); $('pick').hidden = Object.keys(cfg.models).length < 2;
    addEventListener('hashchange', () => { const k = location.hash.slice(1); if (k in cfg.models && k !== id) { if (mode !== 'home' && inPage()) toHome(); if (inPage()) choose(k).catch(fail); } });
  } catch (e) { fail(e); }
  if (new URLSearchParams(location.search).has('test')) window.app = { THREE, scene, root, renderer, camera, stage, step, tick, setView, setFocus, tap, turn, zoom, shift, drop, lift, choose, explore, photo, sound, pose, orbit, orbitTo, tell, get model() { return model; }, get mode() { return mode; }, get quiz() { return quiz; }, get playing() { return playing; }, get carry() { return carry; }, get marks() { return marks; } };
}
