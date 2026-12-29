// الصفحة الرئيسية: غلاف واحد، عالم دائري من مجسمات الموسوعة على مسطرة المقياس، من كوكب إلى جزيء. لمس أي جزء يدخل موسوعته.
// s موضعنا على المسطرة: 0 الفلك، 1 الحيوانات، 2 الأحياء، 3 الكيمياء. قطع الغلاف في home/cover، وتصنعها tools/home/cover/build.cjs
import { QR } from '../share/qr.js?v=19';
import { SIGN } from '../share/sign.js?v=1';
import { ambient } from '../share/ambient.js?v=3';
import { welcome } from './welcome.js?v=4';
import { PARTS } from './cover.js?v=1';

// m: الحجم الحقيقي بالمتر، من الأكبر إلى الأصغر. tag: مكان الاسم على القرص بنصف قطره، وzoom: حيث تغوص الصورة، وparts: قطعه، وtopics: موضوعاته في القائمة
const SECTIONS = [
  { id: 'astro', name: 'موسوعة الفلك التفاعلية', short: 'الفلك', href: 'planets/', m: 12742000, size: '12,742 كم', what: 'الأرض', lead: 'كواكب أكبر من أن نحيط بها، تدور أمامك وبين يديك.', bg: '#0b060b', tag: [.02, -.52], zoom: [-.12, -.76], topics: [['', 'المدارات'], ['#sizes', 'الأحجام'], ['#distances', 'المسافات'], ['#trio', 'الأرض والقمر']], parts: /jupiter|saturn|earth|moon|mars|neptune/ },
  { id: 'animals', name: 'موسوعة الحيوانات التفاعلية', short: 'الحيوانات', href: 'animals/', m: 2.15, size: '2.15 م', what: 'الجمل', lead: 'حيوانات تتنفس وتلتفت إليك، وتقف أمامك بحجمها الحقيقي.', bg: '#3a1d2b', tag: [0, .17], zoom: [.2, -.05], topics: [['#camel', 'الجمل'], ['#elephant', 'الفيل'], ['#hummingbird', 'الطنّان'], ['#fennec', 'الفنك'], ['#lion', 'الأسد'], ['#giraffe', 'الزرافة'], ['#horse', 'الحصان'], ['#wolf', 'الذئب'], ['#seahorse', 'حصان البحر'], ['#chameleon', 'الحرباء']], parts: /giraffe|horse|elephant|wolf|camel|lion|hummingbird|chameleon/ },
  { id: 'biology', name: 'موسوعة الأحياء التفاعلية', short: 'الأحياء', href: 'biology/', m: 2e-5, size: '0.02 ملم', what: 'خلية', lead: 'قلب ينبض أمامك، وخلية لا تراها عينك تكبر حتى ترى ما بداخلها.', bg: '#3b0f20', tag: [0, .4], zoom: [-.33, .44], topics: [['#heart', 'القلب النابض'], ['#cell', 'الخلية']], parts: /heart|cell/ },
  { id: 'chemistry', name: 'موسوعة الكيمياء التفاعلية', short: 'الكيمياء', href: 'chemistry/', m: 2.8e-10, size: '0.28 نانومتر', what: 'جزيء ماء', lead: 'في كل قطرة ماء ما لا يُعدّ من هذا الجزيء. أمسك واحدًا وأدره.', bg: '#06282c', tag: [-.03, 1], zoom: [-.1, .8], topics: [['#water', 'جزيء الماء'], ['#salt', 'بلورة الملح']], parts: /water|salt/ },
];
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, N = SECTIONS.length, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TOP = 8, LOW = -10, pct = v => v * 50 + '%', world = $('world');                                   // TOP وLOW طرفا المسطرة: قوى العشرة بالمتر
let s = 0, shown = -1, tween = null, auto = !calm, way = 1, rest = 0, pause = 4, drag = null, leaving = false, hover = false, D = 1, look = 0, lookTo = 0;

/* ---------- العالم ---------- */
$('sign').innerHTML = SIGN; const hello = welcome();
const groups = { false: $('in'), true: $('out') };
for (const p of PARTS) {
  const i = new Image(), k = SECTIONS.findIndex(c => c.parts.test(p.id)); i.src = `home/cover/${p.id}.webp?v=1`; i.alt = ''; i.draggable = false; i.className = `p ${p.id.replace(/\d/, '')}`; i.dataset.k = k;
  Object.assign(i.style, { left: pct(p.x - p.w / 2 + 1), top: pct(p.y - p.h / 2 + 1), width: pct(p.w), height: pct(p.h), animationDelay: `${-(p.x + 1.3) * 3.1}s` }); groups[!!p.out].append(i);
}
SECTIONS.forEach((c, i) => {
  const a = document.createElement('a'); a.className = 'tag'; a.href = c.href; a.textContent = c.short; a.setAttribute('aria-label', 'ادخل ' + c.name); a.style.left = pct(c.tag[0] + 1); a.style.top = pct(c.tag[1] + 1); a.draggable = false;
  a.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); enter(i); }; a.onfocus = () => { if (a.matches(':focus-visible')) { hold(); go(i); } }; $('tags').append(a); c.el = a;
});
// حدود الطبقات كما رُسمت في tools/home/cover/world.html. نقطة خارج القرص تُحسب لأقرب قطعة تخرج عنه
const soil = x => .235 + .035 * x * x + .014 * Math.sin(x * 7 + 1), sea = x => .655 - .03 * x * x + .016 * Math.sin(x * 6 + 2.4), sky = -.4;
function at(px, py) {                                       // الأسماء أولًا: اللمس يمر عبرها كي يبدأ السحب من فوقها أيضًا
  const t = SECTIONS.findIndex(c => { const b = c.el.getBoundingClientRect(); return px > b.left - 10 && px < b.right + 10 && py > b.top - 7 && py < b.bottom + 7; }); if (t >= 0) return t;
  const r = world.getBoundingClientRect(), x = (px - r.left) / r.width * 2 - 1, y = (py - r.top) / r.height * 2 - 1;
  for (const p of [...PARTS].reverse()) { const k = SECTIONS.findIndex(c => c.parts.test(p.id)); if (Math.hypot((x - p.x) / p.w, (y - p.y) / p.h) < (p.out ? .46 : .4)) return k; }
  if (Math.hypot(x, y) > 1.02) return -1; return y < sky ? 0 : y < soil(x) ? 1 : y < sea(x) ? 2 : 3;
}

/* ---------- قوائم الموسوعات: على الحاسوب كلها تحت العنوان، وعلى الهاتف أربعة تبويبات تحت الدائرة وموضوعات المختار منها ---------- */
const tabs = () => getComputedStyle($('menu')).getPropertyValue('--tabs').trim() === '1', plainClick = e => !(e.ctrlKey || e.metaKey || e.shiftKey || e.button);
SECTIONS.forEach((c, i) => {
  const row = document.createElement('div'), link = (cls, text, hash, f) => { const a = document.createElement('a'); a.className = cls; a.href = c.href + hash; a.textContent = text; a.draggable = false; a.onclick = e => { if (plainClick(e)) { e.preventDefault(); f(a.href); } }; return a; };
  const head = link('head', c.short, '', () => { if (!tabs() || i === shown) return enter(i); hold(); go(i); hello.play(); }), list = document.createElement('div'); list.className = 'topics'; head.setAttribute('aria-label', c.name);
  list.append(...c.topics.map(([hash, name]) => link('', name, hash, url => enter(i, url)))); row.append(head, list); row.onpointerenter = e => { if (e.pointerType === 'mouse' && !tabs()) { hold(); hover = true; go(i); } }; row.onpointerleave = () => { hover = false; }; row.onfocusin = () => { if (row.querySelector(':focus-visible')) { hold(); go(i); } };
  $('menu').append(row); c.row = row;
});
$('menu').addEventListener('pointerdown', () => { if (tabs()) auto = false; }, { passive: true });   // من بدأ يختار من القائمة لا تتبدل تحت إصبعه

/* ---------- الواجهة ---------- */
function show(i) {
  if (i === shown) return; shown = i; const c = SECTIONS[i]; $('lead').textContent = c.lead; world.dataset.on = i;
  SECTIONS.forEach((x, k) => { x.el.classList.toggle('on', k === i); x.row.classList.toggle('on', k === i); }); c.row.lastChild.scrollLeft = 0; const p = $('lead'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
}
const UNITS = [[1e3, 'كم'], [1, 'م'], [1e-2, 'سم'], [1e-3, 'ملم'], [1e-6, 'ميكرومتر'], [0, 'نانومتر']];
function sizeText(m) { const [u, n] = UNITS.find(x => m >= x[0] * .999), v = m / (u || 1e-9); return `${v >= 100 ? Math.round(+v.toPrecision(3)).toLocaleString('en') : +v.toPrecision(2)} ${n}`; }
function scale() {
  const i = Math.min(N - 2, Math.floor(s)), f = s - i, near = Math.round(s), here = Math.abs(s - near) < .012, L = lerp(Math.log10(SECTIONS[i].m), Math.log10(SECTIONS[i + 1].m), f);
  $('mark').style.top = (TOP - L) / (TOP - LOW) * 100 + '%'; $('what').textContent = here ? SECTIONS[near].what : ''; $('size').textContent = here ? SECTIONS[near].size : sizeText(10 ** L);
}
for (let i = 0; i < TOP - LOW; i++) $('stick').append(document.createElement('i'));

// ينتقل المؤشر وحده كل 4 ثوانٍ، نزولًا ثم صعودًا بلا توقف. أي لمسة تؤجله 8 ثوانٍ كي لا ينازع الزائر
function hold() { rest = 0; pause = 8; $('lead').setAttribute('aria-live', 'polite'); }
function stroll(dt) {
  if (!auto || leaving) return; if (drag || slide || hover || asking() || document.querySelector('main :focus-visible')) { rest = 0; return; }
  rest += dt; if (rest < pause) return; const n = Math.round(s); if (n + way < 0 || n + way >= N) way = -way; rest = 0; pause = 4; $('lead').setAttribute('aria-live', 'off'); go(n + way, 1.6);
}
function go(i, sec) { i = clamp(i, 0, N - 1); const n = Math.abs(i - s); if (n < .001) { tween = null; return show(i); } tween = { from: s, to: i, t: 0, d: calm ? .2 : sec || .5 + .4 * n }; }
// الدخول: تغوص الصورة نحو الجزء، ثم تفتح موسوعته
function enter(i, url = SECTIONS[i].href) {
  if (leaving) return; leaving = true; const c = SECTIONS[i]; hold(); go(i, .35); hello.leave(); ambient.leave(); if (calm) { location.href = url; return; }
  document.body.style.setProperty('--next', c.bg); world.style.transformOrigin = `${pct(c.zoom[0] + 1)} ${pct(c.zoom[1] + 1)}`; const r = world.getBoundingClientRect(), x = r.left + r.width * (c.zoom[0] + 1) / 2, y = r.top + r.height * (c.zoom[1] + 1) / 2;
  world.style.transform = `translate(${innerWidth / 2 - x}px,${innerHeight / 2 - y}px) scale(3.2)`; document.body.classList.add('leave'); setTimeout(() => { location.href = url; }, 700);
}
function back() { leaving = false; world.style.transform = ''; document.body.classList.remove('leave'); }
addEventListener('pageshow', e => { if (e.persisted) back(); });
const qr = new QR({ link: '', title: 'الموسوعة العلمية التفاعلية' }), asking = () => !!document.querySelector('dialog[open]'); document.querySelector('main').append(qr.el); qr.el.addEventListener('click', hold);

/* ---------- اللمس: لمسة تدخل، والسحب عموديًا ينقل المؤشر، وأفقيًا يميل بالعالم ---------- */
const touch = $('touch'), fine = matchMedia('(hover:hover) and (pointer:fine)');
touch.onpointerdown = e => { hold(); if (drag || leaving) return; touch.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, s, look, axis: 0 }; };
touch.onpointermove = e => {
  if (!drag) { if (fine.matches && !leaving) { const k = at(e.clientX, e.clientY); touch.classList.toggle('hit', k >= 0); hover = k >= 0; lookTo = clamp((e.clientX / innerWidth - .4) * 1.4, -1, 1); if (hover && k !== (tween?.to ?? Math.round(s))) go(k); } return; }
  if (drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.axis) { if (Math.hypot(dx, dy) < 9) return; drag.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; tween = null; }
  if (drag.axis === 'x') lookTo = clamp(drag.look - dx / innerWidth * 2.4, -1, 1); else s = clamp(drag.s - dy / (innerHeight * .3), 0, N - 1);
};
touch.onpointerup = touch.onpointercancel = e => {
  if (drag?.id !== e.pointerId) return; const d = drag; drag = null; hold(); if (d.axis === 'y') { const base = Math.round(d.s), m = s - d.s; go(Math.abs(m) > .16 ? Math.round(clamp(Math.max(Math.abs(m), .51) * Math.sign(m) + base, 0, N - 1)) : base, .4); }
  if (d.axis === 'x' && !fine.matches) lookTo = 0; if (!d.axis && e.type === 'pointerup') { const k = at(e.clientX, e.clientY); if (k >= 0) return enter(k); } hello.play();
};
touch.onpointerleave = () => { hover = false; };
// مؤشر القياس: السحب عليه يمرّ بين الأحجام، والنقر ينقل إلى أقرب محطة
const ruler = $('ruler'); let slide = null;
function sizeAt(y) {
  const r = $('stick').getBoundingClientRect(), L = TOP - (y - r.top) / r.height * (TOP - LOW), e = SECTIONS.map(c => Math.log10(c.m)); if (L >= e[0]) return 0;
  for (let i = 0; i < N - 1; i++) if (L >= e[i + 1]) return i + (e[i] - L) / (e[i] - e[i + 1]); return N - 1;
}
ruler.onpointerdown = e => { hold(); if (slide || drag) return; ruler.setPointerCapture(e.pointerId); slide = { id: e.pointerId, y: e.clientY, on: false }; };
ruler.onpointermove = e => { if (slide?.id !== e.pointerId) return; hold(); if (!slide.on) { if (Math.abs(e.clientY - slide.y) < 6) return; slide.on = true; tween = null; } s = sizeAt(e.clientY); };
ruler.onpointerup = ruler.onpointercancel = e => { if (slide?.id !== e.pointerId) return; const d = slide; slide = null; hold(); go(Math.round(d.on ? s : sizeAt(e.clientY)), .4); };
let wheel = 0; addEventListener('wheel', e => { if (asking()) return; hold(); hover = false; const n = performance.now(); if (tween || n - wheel < 400 || Math.abs(e.deltaY) < 8) return; wheel = n; go(Math.round(s) + Math.sign(e.deltaY)); }, { passive: true });
addEventListener('keydown', e => { const k = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (k && !asking()) { e.preventDefault(); hold(); go(Math.round(s) + k); } });

/* ---------- المكان والحركة ---------- */
function layout() {
  const w = innerWidth, h = innerHeight, head = $('head').getBoundingClientRect(), pan = $('panel').getBoundingClientRect(), wide = pan.left > w * .4; let cx, cy;
  if (wide) { const l = h < 480 ? 74 : 110, r = pan.left - 16; D = Math.min((r - l) / 1.14, h / 1.2); cx = (l + r) / 2; cy = h * .505; }
  else { const t = head.bottom + 6, b = pan.top - 4; D = Math.min(w * .944, (b - t) / 1.12); cx = Math.min(w * .541, w - D / 2 + 6); cy = (t + b) / 2 - D * .02; }
  for (const e of [world, $('tags')]) Object.assign(e.style, { width: D + 'px', height: D + 'px', left: cx - D / 2 + 'px', top: cy - D / 2 + 'px' }); if (!wide) Object.assign(ruler.style, { top: Math.max(cy - D / 2, ($('hush-all')?.getBoundingClientRect().bottom || 176) + 12) + 'px', bottom: h - cy - D / 2 + 'px' }); else ruler.style.top = ruler.style.bottom = '';
}
let heard = '', still = 0; function hum(dt) {                 // صوت القسم الذي يقف عنده المؤشر، ويمتزج بصوت جاره بينهما
  const near = Math.round(s), k = s.toFixed(1); still = Math.abs(s - near) < .05 ? still + dt : 0; if (k === heard && !(still > .5 && still - dt <= .5)) return; heard = k;
  ambient.mix(Object.fromEntries(SECTIONS.map((c, i) => [c.id, still > .5 && i === near ? 1 : Math.max(0, .6 - Math.abs(i - s))])));
}
let drawn = '';
function step(dt) {
  if (tween) { tween.t += dt / tween.d; const k = Math.min(1, tween.t), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; s = lerp(tween.from, tween.to, e); if (k >= 1) { s = tween.to; tween = null; rest = 0; } } else stroll(dt);
  show(Math.round(s)); hum(dt); const m = s.toFixed(4); if (m !== drawn) { drawn = m; scale(); }
  if (!calm && Math.abs(lookTo - look) > .001) { look += (lookTo - look) * (1 - Math.exp(-5 * dt)); $('in').style.transform = `translateX(${-look * D * .012}px)`; $('out').style.transform = `translateX(${-look * D * .034}px)`; }
}
let last = 0, on = true; function tick(t) { if (!on) return; const dt = Math.min(1.5, (t - last) / 1000 || .016); last = t; step(dt); requestAnimationFrame(tick); }

// ‎./#animals‎: الرجوع من قسم يفتح الصفحة عند محطته
const from = Math.max(0, SECTIONS.findIndex(c => c.id === location.hash.slice(1))); if (from) { hold(); s = from; }
show(from); scale(); layout(); addEventListener('resize', layout); document.fonts.ready.then(layout);
window.app = { step, go, enter, at, stop: () => { on = false; }, get s() { return s; } }; requestAnimationFrame(tick);
Promise.all([...world.querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => document.body.classList.add('ready'));
