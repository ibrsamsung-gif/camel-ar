// العرض التقديمي. كل شريحة <section> في index.html:
//   data-world="0..3" وdata-at="س,ص,نصف القطر": مشهد حي خلفها (الفلك، الحيوانات، الأحياء، الكيمياء). data-paper خلفية فاتحة. data-steps عدد الضغطات فيها.
import { Worlds } from './worlds.js?v=2';
import { NOTES } from './notes.js?v=7';
import { SIGN } from '../share/sign.js?v=1';
import { qrSVG } from '../share/qr.js?v=19';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const slides = $$('section'), titles = slides.map(s => $('h1,h2', s).innerText.replace(/\s+/g, ' ')), steps = s => +(s.dataset.steps || 1), body = document.body;
let at = -1, step = 0, worlds = null, k = 1, ox = 0, oy = 0;

const code = (el, link) => qrSVG(link, { quiet: 3 }).then(s => { el.innerHTML = s; });
const again = el => { el.classList.remove('anim'); void el.offsetWidth; el.classList.add('anim'); };
const choose = (buttons, i, attr = 'aria-selected') => buttons.forEach((b, n) => b.setAttribute(attr, n === i));
$$('.sign').forEach(p => { p.innerHTML = SIGN; });

/* ---------- بطاقات تظهر مع الضغطات: الإضافة ---------- */
const cards = id => n => $$(`#${id} .card`).forEach((c, i) => c.classList.toggle('in', i < n));

/* ---------- الهاتف فوق الغرفة ---------- */
const lens = $('#lens'), phone = $('.phone', lens), inside = $('img', phone); let px = 0, py = 0, grab = null;
function move(x, y) { px = clamp(x, -500, 1200); py = clamp(y, 175, 480); phone.style.transform = `translate(${px}px,${py}px)`; inside.style.transform = `translate(${-165 - px - 20}px,${-py - 20}px)`; }
phone.onpointerdown = e => { lens.classList.remove('glide'); phone.setPointerCapture(e.pointerId); grab = [e.clientX / k - px, e.clientY / k - py]; }; phone.onpointermove = e => { if (grab) move(e.clientX / k - grab[0], e.clientY / k - grab[1]); }; phone.onpointerup = phone.onpointercancel = () => { grab = null; };

/* ---------- الخط والتصميم ---------- */
const LOOK = ['للرقعة حركة وميل، لكن الشرح الطويل بها يُتعب القارئ.', 'واضح ومريح، لكن العنوان فقد شخصيته العربية.', 'خط للعين أولًا، وخط للقراءة بعده.'], lookB = $$('#type .tabs button');
function type(i) { choose(lookB, i); $('#type').dataset.look = i; $('#type .say').textContent = LOOK[i]; } lookB.forEach((b, i) => { b.onclick = () => go(at, i); });

/* رسوم الهاتف: خطوط بسيطة حتى لحظة الكشف */
const onStick = e => (8 - e) / 18;                         // المسطرة من 10⁸ إلى 10⁻¹⁰ متر
const BOX = '<path d="M100 130l52 28v62l-52 28-52-28v-62z"/><path d="M48 158l52 28 52-28M100 186v62"/>';
const FRAMES = [
  ['الدخول', 'رمز QR أو رابط، دون تثبيت تطبيق.', '<path d="M50 120h42v42H50zM108 120h42v42h-42zM50 178h42v42H50z"/><path class="g" d="M108 178h16v16h-16zM134 204h16v16h-16zM134 178h16M108 220h16"/>'],
  ['الاختيار', 'قسم من أربعة: الحيوانات، والفلك، والأحياء، والكيمياء. ثم الدرس.', '<rect x="38" y="110" width="56" height="66" rx="8"/><rect class="g" x="106" y="110" width="56" height="66" rx="8"/><rect x="38" y="190" width="56" height="66" rx="8"/><rect x="106" y="190" width="56" height="66" rx="8"/>'],
  ['الاستكشاف', 'تدوير المجسم وتكبيره على الصفحة.', BOX + '<path class="g" d="M38 276c34 24 90 24 124 0M162 276l-3 20M162 276l-20 2"/>'],
  ['الواقع المعزز', 'وضع المجسم في المكان الحقيقي عبر الكاميرا.', '<path d="M20 300l50-44h60l50 44"/>' + BOX + '<path class="g" d="M32 124v-22h22M168 124v-22h-22M32 262v22h22M168 262v22h-22"/>'],
  ['التفاعل', 'لمس نقاط المعلومات، وسماع الشرح بالعربية.', BOX + '<circle class="g f" cx="126" cy="206" r="9"/><circle class="g" cx="126" cy="206" r="19"/><path d="M76 292v16M88 284v32M100 276v48M112 284v32M124 292v16"/>'],
  ['التقييم', 'أسئلة قصيرة يراجع بها المتعلم معلوماته.', '<path d="M46 118h108M70 138h84"/><rect x="38" y="164" width="124" height="34" rx="8"/><rect class="g" x="38" y="210" width="124" height="34" rx="8"/><rect x="38" y="256" width="124" height="34" rx="8"/><path class="g" d="M52 226l8 8 14-15"/>'],
];
FRAMES.forEach(([n, , art]) => { const li = document.createElement('li'); li.innerHTML = `<svg viewBox="0 0 200 380" aria-hidden="true"><rect x="5" y="5" width="190" height="370" rx="30"/><path d="M80 24h40"/>${art}</svg><b>${n}</b>`; $('.frames').append(li); });
function story(n) { $$('.frames li').forEach((l, i) => { l.classList.toggle('in', i <= n); l.classList.toggle('now', i === n); }); $('#story .foot').textContent = FRAMES[n][1]; }

const WORLD = [
  ['الفلك', 12742e3, 'الأرض · 12,742 كم', ['#0b060b', '#24121f'], '<ellipse cx="100" cy="170" rx="76" ry="26"/><circle class="s" cx="100" cy="170" r="30"/><circle class="s" cx="168" cy="160" r="8"/>'],
  ['الحيوانات', 2.15, 'حيوان · بالأمتار', ['#7a4553', '#e2a05c'], '<path d="M12 232q50-26 96-6t80-8"/><image href="talk/img/elephant.png" x="46" y="128" width="108" height="100"/>'],
  ['الأحياء', 2e-5, 'خلية · 0.02 ملم', ['#4a1b28', '#1c0a12'], '<circle cx="100" cy="176" r="56"/><circle class="s" cx="108" cy="182" r="20"/><circle class="s" cx="72" cy="158" r="7"/><circle class="s" cx="88" cy="208" r="6"/>'],
  ['الكيمياء', 2.8e-10, 'جزيء ماء · 0.28 نانومتر', ['#0f5c4c', '#06282c'], '<path d="M100 188L62 152M100 188l38-36"/><circle class="s" cx="100" cy="188" r="26"/><circle class="s" cx="60" cy="150" r="15"/><circle class="s" cx="140" cy="150" r="15"/>'],
];
WORLD.forEach(([n, m, size, [a, b], art], i) => {
  const g = document.createElement('figure'), x = 1420 * onStick(Math.log10(m)), c = clamp(x, 123, 1297); g.style.right = c + 'px'; g.style.setProperty('--m', c - x + 'px'); g.style.animationDelay = i * .12 + 's';
  g.innerHTML = `<svg viewBox="0 0 200 432" aria-hidden="true"><defs><linearGradient id="w${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect class="p" x="4" y="4" width="192" height="424" rx="28" fill="url(#w${i})"/><path class="t" d="M182 52h-96M182 72h-62"/>${art}<rect class="b" x="18" y="330" width="164" height="44" rx="12"/><rect x="18" y="384" width="164" height="26" rx="10"/></svg><figcaption><b>${n}</b><br>${size}</figcaption>`;
  $('#design .row').append(g);
});

/* ---------- الكشف: الموقع نفسه، الجمل فقط ---------- */
const screen = $('.screen');
function demo() {
  code($('#demo .code'), '#camel'); const f = document.createElement('iframe'); f.title = 'الموسوعة كما تظهر على الهاتف'; f.allow = 'autoplay; fullscreen'; f.src = 'animals/#camel';
  f.onload = () => { try { f.contentWindow.addEventListener('keydown', e => { if (['PageDown', 'PageUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) key(e); }); } catch { /* صفحة أخرى */ } }; screen.replaceChildren(f);
}
const upto = id => n => { $('#' + id).dataset.at = n; };

code($('#end .code'), '');
const enter = {
  add: cards('add'), type, story, intro: upto('intro'), problem: upto('problem'), goals: upto('goals'), scale: upto('scale'), who: upto('who'), plan: upto('plan'),
  lens(n, fresh) { if (fresh) { lens.classList.remove('glide'); move(-430, 260); void lens.offsetWidth; } if (n) { lens.classList.add('glide'); move(455, 215); } else if (!fresh) { lens.classList.add('glide'); move(-430, 260); } },
  demo(n, fresh) { if (fresh) demo(); },
};

/* ---------- التنقل ---------- */
function go(i, n = 0) {
  i = clamp(i, 0, slides.length - 1); const s = slides[i], fresh = i !== at, old = slides[at]; n = clamp(n, 0, steps(s) - 1); at = i; step = n;
  if (fresh) { old?.classList.remove('on'); s.classList.add('on'); if (old?.id === 'demo') screen.replaceChildren(); if (document.activeElement !== body) document.activeElement?.blur?.(); }
  const live = s.dataset.world != null; body.dataset.ground = live ? 'world' : 'paper' in s.dataset ? 'paper' : 'night';
  if (worlds) {
    const w = live ? +s.dataset.world : 0, was = worlds.mode; clearTimeout(worlds.rest);
    if (live) { const p = s.dataset.at.split(',').map(Number); worlds.place(...p); if (was !== 'world') worlds.at = { ...worlds.to }; worlds.mode = 'world'; worlds.go(w, was !== 'world'); }
    else worlds.rest = setTimeout(() => { worlds.mode = 'off'; }, 500);
  }
  enter[s.id]?.(n, fresh);
  $('#num').textContent = `${i + 1} / ${slides.length}`; history.replaceState(null, '', location.pathname + location.search + '#' + (i + 1) + (n ? '.' + n : '')); choose($$('#menu button'), i, 'aria-current'); notes();
}
const next = () => step < steps(slides[at]) - 1 ? go(at, step + 1) : at < slides.length - 1 && go(at + 1);
const prev = () => step ? go(at, step - 1) : at && go(at - 1, 99);
function key(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#menu').open) return; const onButton = e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter'); if (onButton) return;
  const f = { ArrowRight: next, ArrowDown: next, PageDown: next, ' ': next, Enter: next, ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev, Home: () => go(0), End: () => go(99), f: full, F: full, F5: full, n: openNotes, N: openNotes }[e.key] || { KeyF: full, KeyN: openNotes }[e.code];
  if (f) { e.preventDefault(); f(); }
}
addEventListener('keydown', key); $('#next').onclick = next; $('#prev').onclick = prev;
function full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } $('#full').onclick = full; $('#full').hidden = !document.documentElement.requestFullscreen;
titles.forEach((t, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = t; b.onclick = () => { $('#menu').close(); go(i); }; li.append(b); $('#menu ol').append(li); });
$('#list').onclick = () => $('#menu').showModal(); $('#menu').onclick = e => { if (e.target === $('#menu')) $('#menu').close(); };
let quiet; const wake = () => { body.classList.add('wake'); clearTimeout(quiet); quiet = setTimeout(() => body.classList.remove('wake'), 2600); }; for (const e of ['pointermove', 'pointerdown', 'touchend']) addEventListener(e, wake); wake();
// السحب: على المشهد الحي يدير المجسم، وعلى غيره ينقل بين الشرائح
let drag = null; const free = e => !e.target.closest('button,.phone,iframe,dialog,nav');
addEventListener('pointerdown', e => { if (free(e)) drag = { x: e.clientX, y: e.clientY, lx: e.clientX, t: e.timeStamp, live: slides[at].dataset.world != null && worlds }; });
addEventListener('pointermove', e => { if (!drag?.live) return; const i = Math.round(worlds.s), d = (e.clientX - drag.lx) * .0085; worlds.yaw[i] += d; worlds.spin[i] = clamp(d * 1000 / Math.max(8, e.timeStamp - drag.t), -3, 3); drag.lx = e.clientX; drag.t = e.timeStamp; });
addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.live) return; const x = e.clientX - d.x; if (Math.abs(x) > 70 && Math.abs(x) > Math.abs(e.clientY - d.y) * 1.5) (x > 0 ? next : prev)(); }); addEventListener('pointercancel', () => { drag = null; });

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
function fit() { k = Math.min(innerWidth / 1600, innerHeight / 900); ox = (innerWidth - 1600 * k) / 2; oy = (innerHeight - 900 * k) / 2; const r = $('#stage').style; r.setProperty('--k', k); r.setProperty('--x', ox + 'px'); r.setProperty('--y', oy + 'px'); worlds?.size(k, ox, oy); }
addEventListener('resize', fit); move(-430, 260); fit();
const [a, b] = location.hash.slice(1).split('.').map(Number); go((a || 1) - 1, b || 0);
addEventListener('hashchange', () => { const [a, b] = location.hash.slice(1).split('.').map(Number); if (a && (a - 1 !== at || (b || 0) !== step)) go(a - 1, b || 0); });
try { worlds = new Worlds($('#view')); } catch (e) { console.warn(e); worlds = null; body.classList.add('noweb'); }
if (worlds) {
  fit(); go(at, step); let last = 0;
  const tick = t => { const dt = Math.min(.05, Math.max(0, (t - last) / 1000 || .016)); last = t; worlds.step(dt); };
  worlds.load(() => worlds.renderer.setAnimationLoop(tick)); window.talk = { worlds, go, next, prev, tick };
}
