// العرض التقديمي. كل شريحة <section> في index.html:
//   data-world="0..3" وdata-at="س,ص,نصف القطر": مشهد حي خلفها (الفلك، الحيوانات، الأحياء، الكيمياء). data-paper خلفية فاتحة. data-steps عدد الضغطات فيها.
import { Worlds } from './worlds.js?v=2';
import { NOTES } from './notes.js?v=12';
import { makeDesk } from './desk.js?v=2';
import { sound } from './sound.js?v=1';
import { makeTouch } from './touch.js?v=1';
import { makeCover } from './cover.js?v=1';
import { makeVoices } from './voices.js?v=1';
import { SIGN } from '../share/sign.js?v=1';
import { qrSVG } from '../share/qr.js?v=19';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const slides = $$('section'), titles = slides.map(s => $('h1,h2', s).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()), steps = s => +(s.dataset.steps || 1), body = document.body;
let at = -1, step = 0, worlds = null, k = 1, ox = 0, oy = 0, win = 1, desk = null;

const code = (el, link) => qrSVG(link, { quiet: 3 }).then(s => { el.innerHTML = s; });
const again = el => { el.classList.remove('anim'); void el.offsetWidth; el.classList.add('anim'); };
const choose = (buttons, i, attr = 'aria-selected') => buttons.forEach((b, n) => b.setAttribute(attr, n === i));
$$('.sign').forEach(p => { p.innerHTML = SIGN; });

/* ---------- بطاقات تظهر مع الضغطات: الإضافة ---------- */
const cards = id => n => $$(`#${id} .card`).forEach((c, i) => c.classList.toggle('in', i < n));

/* ---------- الهاتف فوق الغرفة ---------- */
const lens = $('#lens'), phone = $('.phone', lens), inside = $('img', phone); let px = 0, py = 0, grab = null;
function move(x, y) { px = clamp(x, -500, 1200); py = clamp(y, 175, 480); phone.style.transform = `translate(${px}px,${py}px)`; inside.style.transform = `translate(${-165 - px - 20}px,${-py - 20}px)`; }
phone.onpointerdown = e => { lens.classList.remove('glide'); phone.setPointerCapture(e.pointerId); grab = [e.clientX / k / win - px, e.clientY / k / win - py]; }; phone.onpointermove = e => { if (grab) move(e.clientX / k / win - grab[0], e.clientY / k / win - grab[1]); }; phone.onpointerup = phone.onpointercancel = () => { grab = null; };

/* ---------- الخط والتصميم ---------- */
const LOOK = ['للرقعة حركة وميل، لكن الشرح الطويل بها يُتعب القارئ.', 'واضح ومريح، لكن العنوان فقد شخصيته العربية.', 'الرقعة Aref Ruqaa للعنوان، والإسكندرية Alexandria للشرح.'], lookB = $$('#type .tabs button');
function type(i) { choose(lookB, i); $('#type').dataset.look = i; $('#type .say').textContent = LOOK[i]; } lookB.forEach((b, i) => { b.onclick = () => go(at, i); });

/* شاشات الموسوعة: خطوات التجربة، ثم شاشة لكل عالم على العصا */
const onStick = e => (8 - e) / 18;                         // المسطرة من 10⁸ إلى 10⁻¹⁰ متر
const FRAMES = [
  ['الدخول', 'رمز QR أو رابط، دون تثبيت تطبيق.'],
  ['الاختيار', 'قسم من أربعة: الحيوانات، والفلك، والأحياء، والكيمياء. ثم الدرس.'],
  ['الاستكشاف', 'تدوير المجسم وتكبيره على الصفحة.'],
  ['الواقع المعزز', 'وضع المجسم في المكان الحقيقي عبر الكاميرا. هذه الشاشة تصوّر رقمي.'],
  ['التفاعل', 'لمس نقاط المعلومات، وسماع الشرح بالعربية.'],
  ['التقييم', 'أسئلة قصيرة يراجع بها المتعلم معلوماته.'],
];
FRAMES.forEach(([n], i) => { const li = document.createElement('li'); li.innerHTML = `<img src="talk/img/step-${i + 1}.jpg" alt=""><b>${n}</b>`; $('.frames').append(li); });
function story(n) { $$('.frames li').forEach((l, i) => { l.classList.toggle('in', i <= n); l.classList.toggle('now', i === n); }); $('#story .foot').textContent = FRAMES[n][1]; }

const WORLD = [['الفلك', 12742e3, 'الأرض · 12,742 كم', 'astro'], ['الحيوانات', 2.15, 'الجمل · 2.15 م', 'animals'], ['الأحياء', 2e-5, 'خلية · 0.02 ملم', 'biology'], ['الكيمياء', 2.8e-10, 'جزيء ماء · 0.28 نانومتر', 'chemistry']];
WORLD.forEach(([n, m, size, f], i) => {
  const g = document.createElement('figure'), x = 1420 * onStick(Math.log10(m)), c = clamp(x, 123, 1297); g.style.right = c + 'px'; g.style.setProperty('--m', c - x + 'px'); g.style.animationDelay = i * .12 + 's';
  g.innerHTML = `<img src="talk/img/phone-${f}.jpg" alt="شاشة ${n} على الهاتف"><figcaption><b>${n}</b><br>${size}</figcaption>`; $('#design .row').append(g);
});

/* ---------- الكشف: الموقع نفسه، الجمل فقط ---------- */
const screen = $('.screen');
function demo() {
  code($('#demo .code'), '#camel'); const f = document.createElement('iframe'); f.title = 'الموسوعة كما تظهر على الهاتف'; f.allow = 'autoplay; fullscreen'; f.src = 'animals/#camel';
  f.onload = () => { try { f.contentWindow.addEventListener('keydown', e => { if (['PageDown', 'PageUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) key(e); }); } catch { /* صفحة أخرى */ } }; screen.replaceChildren(f);
}
const voices = makeVoices($('#voices .duo'));
const upto = id => n => { $('#' + id).dataset.at = n; };

code($('#end .code'), '');
const enter = {
  add: cards('add'), type, story, intro: upto('intro'), problem: upto('problem'), goals: upto('goals'), scale: upto('scale'), who: upto('who'), plan: upto('plan'),
  lens(n, fresh) { if (fresh) { lens.classList.remove('glide'); move(-430, 260); void lens.offsetWidth; } if (n) { lens.classList.add('glide'); move(455, 215); } else if (!fresh) { lens.classList.add('glide'); move(-430, 260); } },
  voices(n, fresh) { if (fresh) return; if (n) voices.play(n - 1); else voices.stop(); },
  demo(n, fresh) { if (fresh) demo(); },
};

/* ---------- التنقل ---------- */
function go(i, n = 0) {
  i = clamp(i, 0, slides.length - 1); const s = slides[i], fresh = i !== at, old = slides[at]; n = clamp(n, 0, steps(s) - 1); at = i; step = n;
  if (fresh) { old?.classList.remove('on'); s.classList.add('on'); if (old?.id === 'demo') screen.replaceChildren(); voices.stop(); if (document.activeElement !== body) document.activeElement?.blur?.(); }
  const live = s.dataset.world != null; body.dataset.ground = live ? 'world' : 'night'; body.toggleAttribute('data-win', !('desk' in s.dataset));
  if (worlds) {
    const w = live ? +s.dataset.world : 0, was = worlds.mode; clearTimeout(worlds.rest);
    if (live) { const p = s.dataset.at.split(',').map(Number); worlds.place(...p); if (was !== 'world') worlds.at = { ...worlds.to }; worlds.mode = 'world'; worlds.go(w, was !== 'world'); }
    else worlds.rest = setTimeout(() => { worlds.mode = 'off'; }, 500);
  }
  desk?.open(i, fresh ? old : s, k, ox, oy, n, steps(s)); enter[s.id]?.(n, fresh);
  $('#num').textContent = `${i + 1} / ${slides.length}`; history.replaceState(null, '', location.pathname + location.search + '#' + (i + 1) + (n ? '.' + n : '')); choose($$('#menu button'), i, 'aria-current'); notes();
}
const next = () => step < steps(slides[at]) - 1 ? go(at, step + 1) : at < slides.length - 1 && go(at + 1);
const prev = () => step ? go(at, step - 1) : at && go(at - 1, 99);
function key(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#menu').open) return; const onButton = e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter'); if (onButton) return;
  const f = { ArrowRight: next, ArrowDown: next, PageDown: next, ' ': next, Enter: next, ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev, Home: () => go(0), End: () => go(99), f: full, F: full, F5: full, n: openNotes, N: openNotes, s: hush, S: hush, m: desk.big, M: desk.big, o: desk.overview, O: desk.overview }[e.key] || { KeyF: full, KeyN: openNotes, KeyS: hush, KeyM: desk.big, KeyO: desk.overview }[e.code];
  if (f) { e.preventDefault(); f(); }
}
sound.quiet = () => voices.on || slides[at]?.id === 'demo';   // لا مؤثر فوق الراوي ولا فوق الموقع الحي
const hush = () => $('.corner [data-do=mute]').click();
desk = makeDesk({ slides, titles, go, next, prev, sound }); addEventListener('keydown', key);
function full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } $('#full').onclick = full; $('#full').hidden = !document.documentElement.requestFullscreen;
makeTouch({ sound, k: () => k, act: { next, prev, full, list: desk.overview, big: desk.big } });
makeCover($('#cover'), { sound });
// السحب: على المشهد الحي يدير المجسم، وعلى غيره ينقل بين الشرائح
let drag = null; const free = e => !e.target.closest('button,.phone,iframe,dialog,nav,header');
addEventListener('pointerdown', e => { if (!e.isPrimary) { drag = null; return; } if (free(e)) drag = { x: e.clientX, y: e.clientY, lx: e.clientX, t: e.timeStamp, live: slides[at].dataset.world != null && worlds }; });
addEventListener('pointermove', e => { if (!drag?.live) return; const i = Math.round(worlds.s), d = (e.clientX - drag.lx) * .0085; worlds.yaw[i] += d; worlds.spin[i] = clamp(d * 1000 / Math.max(8, e.timeStamp - drag.t), -3, 3); drag.lx = e.clientX; drag.t = e.timeStamp; });
addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.live) return; const x = e.clientX - d.x; if (Math.abs(x) > 80 * Math.max(1, k) && Math.abs(x) > Math.abs(e.clientY - d.y) * 1.5) (x > 0 ? next : prev)(); }); addEventListener('pointercancel', () => { drag = null; });

/* ---------- نافذة ملاحظات المتحدث ---------- */
let pad = null, since = 0;
function openNotes() {
  if (pad && !pad.closed) { pad.focus(); return; } pad = open('', 'talk-notes', 'width=720,height=620'); if (!pad) return; since = Date.now(); const d = pad.document;
  d.documentElement.lang = 'ar'; d.documentElement.dir = 'rtl'; d.title = 'ملاحظات المتحدث';
  d.head.innerHTML = '<style>body{margin:0;padding:28px;background:#2b1420;color:#fff3df;font:24px/1.8 Tahoma,sans-serif}header{display:flex;justify-content:space-between;color:#ffc266;font-size:20px}h1{font-size:30px;margin:14px 0}#p{white-space:pre-line}footer{margin-top:26px;opacity:.75;font-size:18px}button{font:600 18px Tahoma;padding:10px 24px;border:0;border-radius:10px;background:#fff3df;color:#2b1420;margin-left:10px}</style>';
  d.body.innerHTML = '<header><span id="n"></span><span id="t"></span></header><h1></h1><div id="p"></div><footer></footer><p><button id="b">السابق</button><button id="f">التالي</button></p>';
  d.getElementById('f').onclick = next; d.getElementById('b').onclick = prev; pad.addEventListener('keydown', key); notes();
}
function notes() { if (!pad || pad.closed) return; const d = pad.document; d.getElementById('n').textContent = `${at + 1} / ${slides.length}`; d.querySelector('h1').textContent = titles[at]; d.getElementById('p').textContent = NOTES[slides[at].id || (at ? '' : 'cover')] || ''; d.querySelector('footer').textContent = titles[at + 1] ? 'بعدها: ' + titles[at + 1] : 'آخر شريحة'; }
setInterval(() => { if (pad && !pad.closed) { const s = (Date.now() - since) / 1000 | 0; pad.document.getElementById('t').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; } }, 1000);
$('#notes').onclick = openNotes; addEventListener('pagehide', () => pad?.close());

/* ---------- البداية ---------- */
function fit() { k = Math.min(innerWidth / 1600, innerHeight / 900); ox = (innerWidth - 1600 * k) / 2; oy = (innerHeight - 900 * k) / 2; const r = document.documentElement.style, H = innerHeight / k, big = body.classList.contains('max'), room = H - (big ? 0 : 148); win = Math.min(1, room / 900); r.setProperty('--s', win); r.setProperty('--wx', (1600 - 1600 * win) / 2 + 'px'); r.setProperty('--wy', (big ? 0 : 48) + (room - 900 * win) / 2 - oy / k + 'px'); r.setProperty('--k', k); r.setProperty('--x', ox + 'px'); r.setProperty('--y', oy + 'px'); worlds?.size(k, ox, oy); }
addEventListener('resize', fit); move(-430, 260); fit();
const [a, b] = location.hash.slice(1).split('.').map(Number); go((a || 1) - 1, b || 0);
addEventListener('hashchange', () => { const [a, b] = location.hash.slice(1).split('.').map(Number); if (a && (a - 1 !== at || (b || 0) !== step)) go(a - 1, b || 0); });
try { worlds = new Worlds($('#view')); } catch (e) { console.warn(e); worlds = null; body.classList.add('noweb'); }
if (worlds) {
  fit(); go(at, step); let last = 0;
  const tick = t => { const dt = Math.min(.05, Math.max(0, (t - last) / 1000 || .016)); last = t; worlds.step(dt); };
  worlds.load(() => worlds.renderer.setAnimationLoop(tick)); window.talk = { sound, worlds, go, next, prev, tick };
}

// صورة تعثر تحميلها (شبكة ضعيفة أو انشغال الخادم): أعد طلبها حتى 4 مرات
const reload = i => { const n = +(i.dataset.retry || 0); if (n < 4) { i.dataset.retry = n + 1; setTimeout(() => { i.src = i.src.split('?')[0] + '?r=' + (n + 1); }, 1200 * (n + 1)); } };
addEventListener('error', e => e.target.tagName === 'IMG' && reload(e.target), true); document.querySelectorAll('img').forEach(i => i.complete && !i.naturalWidth && i.src && reload(i));
