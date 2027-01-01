// العرض التقديمي. كل شريحة <section> في index.html:
//   data-world="0..3" وdata-at="س,ص,نصف القطر": مشهد حي خلفها (الفلك، الحيوانات، الأحياء، الكيمياء). data-paper خلفية فاتحة. data-steps عدد الضغطات فيها.
import { Worlds, EXP } from './worlds.js?v=1';
import { NOTES } from './notes.js?v=6';
import { SIGN } from '../share/sign.js?v=1';
import { qrSVG } from '../share/qr.js?v=19';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const slides = $$('section'), titles = slides.map(s => $('h1,h2', s).innerText.replace(/\s+/g, ' ')), steps = s => +(s.dataset.steps || 1), body = document.body;
let at = -1, step = 0, worlds = null, k = 1, ox = 0, oy = 0;

const code = (el, link) => qrSVG(link, { quiet: 3 }).then(s => { el.innerHTML = s; });
const again = el => { el.classList.remove('anim'); void el.offsetWidth; el.classList.add('anim'); };
const choose = (buttons, i, attr = 'aria-selected') => buttons.forEach((b, n) => b.setAttribute(attr, n === i));
$$('.sign').forEach(p => { p.innerHTML = SIGN; });

/* ---------- كم يرتفع الجمل ---------- */
const guess = $('#guess'), line = $('.line', guess); let tall = 1.2;
function setTall(v) { tall = clamp(Math.round(v * 20) / 20, .5, 3); line.style.bottom = 110 + tall * 230 + 'px'; $('b', line).textContent = tall.toFixed(2) + ' م'; line.setAttribute('aria-valuenow', tall); line.setAttribute('aria-valuetext', tall.toFixed(2) + ' متر'); tell(); }
function tell() { const d = Math.round((2.15 - tall) * 100); $('.gap', guess).textContent = Math.abs(d) <= 5 ? 'قمة سنامه عند 2.15 م. أحسنتم التقدير!' : `قمة سنامه عند 2.15 م، ${d > 0 ? 'أعلى' : 'أقل'} من تقديركم بـ ${Math.abs(d)} سم.`; }
const lineY = e => setTall((790 - (e.clientY - oy) / k) / 230);
line.onpointerdown = e => { line.setPointerCapture(e.pointerId); line.held = true; lineY(e); }; line.onpointermove = e => { if (line.held) lineY(e); }; line.onpointerup = line.onpointercancel = () => { line.held = false; };
line.onkeydown = e => { const d = { ArrowUp: .05, ArrowDown: -.05 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); setTall(tall + d); } };
$('#reveal').onclick = () => go(at, 1); setTall(1.2);

/* ---------- بطاقات تظهر مع الضغطات: الإضافة، والفئتان ---------- */
const cards = id => n => $$(`#${id} .card`).forEach((c, i) => c.classList.toggle('in', i < n));

/* ---------- الهاتف فوق الغرفة ---------- */
const lens = $('#lens'), phone = $('.phone', lens), inside = $('img', phone); let px = 0, py = 0, grab = null;
function move(x, y) { px = clamp(x, -500, 1200); py = clamp(y, 175, 480); phone.style.transform = `translate(${px}px,${py}px)`; inside.style.transform = `translate(${-165 - px - 20}px,${-py - 20}px)`; }
phone.onpointerdown = e => { lens.classList.remove('glide'); phone.setPointerCapture(e.pointerId); grab = [e.clientX / k - px, e.clientY / k - py]; }; phone.onpointermove = e => { if (grab) move(e.clientX / k - grab[0], e.clientY / k - grab[1]); }; phone.onpointerup = phone.onpointercancel = () => { grab = null; };

/* ---------- التجربة الحية ---------- */
const TRY = [['الجمل', 'animals/#camel', '#camel'], ['الكواكب', 'planets/', 'planets/'], ['القلب', 'biology/#heart', 'biology/#heart'], ['الماء', 'chemistry/#water', 'chemistry/#water']], screen = $('.screen');
TRY.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => demo(i); $('.pick').append(b); });
function demo(i) {
  choose($$('.pick button'), i, 'aria-pressed'); code($('#demo .code'), TRY[i][2]); screen.replaceChildren();
  const f = document.createElement('iframe'); f.title = 'الموسوعة كما تظهر على الهاتف'; f.allow = 'autoplay; fullscreen'; f.src = TRY[i][1];
  f.onload = () => { try { f.contentWindow.addEventListener('keydown', e => { if (['PageDown', 'PageUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) key(e); }); } catch { /* صفحة أخرى */ } }; screen.append(f);
}

/* ---------- الأجهزة ---------- */
const DEV = [
  ['Chrome', 'كل شيء. وعلى هاتف يدعم ARCore يثبت المجسم في الغرفة ونمشي حوله. وعلى غيره يظهر فوق صورة الكاميرا دون تثبيت.', 'نعم، على هاتف حقيقي.'],
  ['Safari', 'كل شيء، وتتبّع المكان بمحرّك 8th Wall داخل الصفحة نفسها.', 'نعم، على هاتف حقيقي. وخفّ اهتزاز المجسم بعد التحسين.'],
  ['أي متصفح حديث', 'الاستكشاف والشرح والاختبار على الصفحة. وللواقع المعزز رمز QR ينقل المشهد نفسه إلى الهاتف.', 'نعم. وهذا العرض يعمل عليه الآن.'],
  ['Chrome أو Safari', 'يُتوقع أن يعمل كالهاتف، لأنه يستخدم المتصفح نفسه.', 'لا، لم يُجرّب بعد.'],
  ['متصفح دون WebGL 2', 'نسخة خفيفة بالصور والنقاط والشرح الصوتي، للحيوانات والكواكب.', 'بالمحاكاة على حاسوب فقط.'],
], devB = $$('.shelf button');
function dev(i) { choose(devB, i); $$('.spec dd').forEach((d, n) => { d.textContent = DEV[i][n]; }); } devB.forEach((b, i) => { b.onclick = () => dev(i); }); dev(0);

/* ---------- الملصق ---------- */
const BR = [['الفلك', 'astro', 'planets/'], ['الحيوانات', 'animals', 'animals/'], ['الأحياء', 'biology', 'biology/'], ['الكيمياء', 'chemistry', 'chemistry/']];
BR.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => brand(i); $('.worldpick').append(b); });
const onStick = e => (8 - e) / 18;                         // المسطرة من 10⁸ إلى 10⁻¹⁰ متر
function brand(i) { choose($$('.worldpick button'), i, 'aria-pressed'); $('.poster>img').src = `talk/img/${BR[i][1]}.jpg`; $('.poster .mark').style.top = 30 + 640 * onStick(EXP[i]) + 'px'; code($('.poster .code'), BR[i][2]); } brand(1);

/* ---------- الخط والتصميم ---------- */
const LOOK = ['للرقعة حركة وميل، لكن الشرح الطويل بها يُتعب القارئ.', 'واضح ومريح، لكن العنوان فقد شخصيته العربية.', 'خط للعين أولًا، وخط للقراءة بعده.'], lookB = $$('#type .tabs button');
function type(i) { choose(lookB, i); $('#type').dataset.look = i; $('#type .say').textContent = LOOK[i]; } lookB.forEach((b, i) => { b.onclick = () => go(at, i); });
const SIZES = ['الأرض · 12,742 كم', 'الجمل · 2.15 م', 'خلية · 0.02 ملم', 'جزيء ماء · 0.28 نانومتر'];
BR.forEach(([n, f], i) => { const g = document.createElement('figure'); const x = 1420 * onStick(EXP[i]), c = clamp(x, 123, 1297); g.style.right = c + 'px'; g.style.setProperty('--m', c - x + 'px'); g.style.animationDelay = i * .12 + 's'; g.innerHTML = `<img src="talk/img/phone-${f}.jpg" alt="شاشة ${n} على الهاتف"><figcaption><b>${n}</b><br>${SIZES[i]}</figcaption>`; $('#design .row').append(g); });

/* ---------- الرسائل ---------- */
const MSG = [
  ['«الجمل أمامكم الآن، وبالعربية»', 'مقاطع قصيرة، وصورة الطفل مع المجسم إن شاركها الأهل.'],
  ['«درس جاهز برابط واحد، دون تطبيق أو تدريب»', 'مجموعات المعلمين، وزيارات مدرسية، ودليل قصير للمعلم.'],
  ['«ركن تفاعلي عربي لا يحتاج إلى أجهزة»', 'عرض مباشر، ولقاء تعريفي مع كل مؤسسة.'],
  ['«مشهد علمي يمشي حوله المذيع»', 'مقطع تجريبي جاهز للنشر.'],
], msgB = $$('#reach .tabs button');
function reach(i) { choose(msgB, i); const q = $('#reach blockquote'); q.textContent = MSG[i][0]; $('#reach .how span').textContent = MSG[i][1]; again(q); } msgB.forEach((b, i) => { b.onclick = () => go(at, i); });

/* ---------- المقياس ---------- */
const stops = $$('.stops button'), SPOT = [['الأرض', '12,742 كم'], ['الجمل', '2.15 م'], ['خلية', '0.02 ملم'], ['جزيء ماء', '0.28 نانومتر']]; stops.forEach((b, i) => { b.onclick = () => go(at, i); });
const UNITS = [[1e3, 'كم'], [1, 'م'], [1e-2, 'سم'], [1e-3, 'ملم'], [1e-6, 'ميكرومتر'], [0, 'نانومتر']];
const sizeText = m => { const [u, n] = UNITS.find(x => m >= x[0] * .999), v = m / (u || 1e-9); return `${v >= 100 ? Math.round(+v.toPrecision(3)).toLocaleString('en') : +v.toPrecision(2)} ${n}`; };
function scale(s) { const i = Math.min(2, Math.floor(s)), near = Math.round(s), on = Math.abs(s - near) < .012, L = EXP[i] + (EXP[i + 1] - EXP[i]) * (s - i); $('#mark').style.top = onStick(L) * 100 + '%'; $('#what').textContent = on ? SPOT[near][0] : ''; $('#size').textContent = on ? SPOT[near][1] : sizeText(10 ** L); }

code($('#end .code'), '');
const enter = {
  guess(n, fresh) { if (fresh) { guess.classList.remove('shown', 'asked'); worlds?.hide(); } if (n) { if (guess.classList.contains('asked')) return; guess.classList.add('asked'); const show = () => { if (slides[at] === guess && step) guess.classList.add('shown'); }; if (worlds?.flat && !fresh) worlds.enter(show); else { worlds?.stand(); show(); } } else { guess.classList.remove('shown', 'asked'); worlds?.hide(); if (worlds) worlds.walk = null; } },
  idea(n) { choose(stops, n, 'aria-current'); if (!worlds) scale(n); }, add: cards('add'), who: cards('who'), reach, type,
  lens(n, fresh) { if (fresh) { lens.classList.remove('glide'); move(-330, 260); void lens.offsetWidth; } if (n) { lens.classList.add('glide'); move(455, 215); } else if (!fresh) { lens.classList.add('glide'); move(-330, 260); } },
  demo() { demo(0); },
};

/* ---------- التنقل ---------- */
function go(i, n = 0) {
  i = clamp(i, 0, slides.length - 1); const s = slides[i], fresh = i !== at, old = slides[at]; n = clamp(n, 0, steps(s) - 1); at = i; step = n;
  if (fresh) { old?.classList.remove('on'); s.classList.add('on'); if (old?.id === 'demo') screen.replaceChildren(); if (document.activeElement !== body) document.activeElement?.blur?.(); }
  const live = s.dataset.world != null, isGuess = 'guess' in s.dataset; body.dataset.ground = live ? 'world' : isGuess ? 'guess' : 'paper' in s.dataset ? 'paper' : 'night';
  if (worlds) {
    const w = live ? +s.dataset.world + (s.id === 'idea' ? n : 0) : 0, was = worlds.mode; clearTimeout(worlds.rest);
    if (live) { const p = s.dataset.at.split(',').map(Number); worlds.place(...p); if (was !== 'world') worlds.at = { ...worlds.to }; worlds.mode = 'world'; worlds.go(w, was !== 'world'); }
    else if (isGuess) worlds.mode = 'guess'; else worlds.rest = setTimeout(() => { worlds.mode = 'off'; }, 500);
  }
  $('#ruler').classList.toggle('on', 'ruler' in s.dataset); enter[s.id]?.(n, fresh);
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
let drag = null; const free = e => !e.target.closest('button,.line,.phone,iframe,dialog,nav');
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
addEventListener('resize', fit); move(-330, 260); fit();
const [a, b] = location.hash.slice(1).split('.').map(Number); go((a || 1) - 1, b || 0);
addEventListener('hashchange', () => { const [a, b] = location.hash.slice(1).split('.').map(Number); if (a && (a - 1 !== at || (b || 0) !== step)) go(a - 1, b || 0); });
try { worlds = new Worlds($('#view')); } catch (e) { console.warn(e); worlds = null; body.classList.add('noweb'); }
if (worlds) {
  fit(); go(at, step); let last = 0;
  const tick = t => { const dt = Math.min(.05, Math.max(0, (t - last) / 1000 || .016)); last = t; worlds.step(dt); if (worlds.mode === 'world') scale(worlds.s); };
  worlds.load(() => worlds.renderer.setAnimationLoop(tick)); window.talk = { worlds, go, next, prev, tick };
}
