// سطح المكتب: الأيقونات والشريط والنوافذ. كل تطبيق يجمع شريحة أو أكثر، وapp.js يستدعي open() عند كل انتقال
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// [الاسم، الشرائح، لون البلاطة، الرسم]. الصنف m هو الجزء الذي يتحرك
export const APPS = [
  ['الغلاف', ['cover'], 'night', '<image class="m turn" href="talk/img/world.webp" x="1" y="1" width="62" height="62"/>'],
  ['المقدمة', ['intro'], 'wine', '<rect class="gold" x="22" y="14" width="20" height="36" rx="4"/><path class="m wave" d="M15 24q-5 8 0 16M49 24q5 8 0 16"/><path class="m wave w2" d="M9 19q-9 13 0 26M55 19q9 13 0 26"/>'],
  ['المشكلة', ['problem'], 'red', '<path class="fill" d="M32 20q-9-7-21-5v32q12-2 21 5 9-7 21-5V15q-12-2-21 5z"/><path class="ink" d="M32 20v32"/><path class="m page" d="M32 20q9-7 21-5v32q-12-2-21 5z"/>'],
  ['الأهداف', ['goals'], 'cream', '<circle class="red" cx="31" cy="33" r="20"/><circle class="fill" cx="31" cy="33" r="13"/><circle class="red" cx="31" cy="33" r="6"/><path class="m dart" d="M31 33 52 12M45 11v8h8"/>'],
  ['الإضافة', ['add'], 'gold', '<path class="m spin" d="M32 14v36M14 32h36"/><circle class="red m pop" cx="50" cy="15" r="5"/>'],
  ['المقياس', ['scale'], 'night', '<rect class="fill" x="26" y="8" width="12" height="48" rx="2"/><path class="red" d="M26 17.600h12v9.600H26zM26 36.800h12v9.600H26z"/><rect class="gold m slide" x="19" y="29" width="26" height="6" rx="3"/>'],
  ['الفئات', ['who'], 'green', '<g class="m bob"><circle class="fill" cx="40" cy="23" r="8"/><path class="fill" d="M26 51q0-16 14-16t14 16z"/></g><g class="m bob b2"><circle class="gold" cx="20" cy="33" r="6.500"/><path class="gold" d="M9 51q0-10 11-10t11 10z"/></g>'],
  ['التجربة', ['story'], 'sand', '<rect class="ink2" x="20" y="9" width="24" height="46" rx="5"/><path class="fill m pop" d="M28 24l12 8-12 8z"/>'],
  ['الهوية', ['type', 'colour', 'design'], 'cream', '<text class="m tilt" x="33" y="38" text-anchor="middle">ض</text><g class="m sw"><circle class="ink2" cx="18" cy="51" r="5"/><circle class="red" cx="32" cy="51" r="5"/><circle class="gold" cx="46" cy="51" r="5"/></g>'],
  ['الأدوات', ['tools'], 'term', '<path d="M14 22l10 9-10 9"/><path class="g m blink" d="M29 41h15"/>'],
  ['التقييم', ['measure'], 'gold', '<circle class="ink2" cx="23" cy="26" r="3.500"/><circle class="ink2" cx="41" cy="26" r="3.500"/><path class="m smile" d="M18 38q14 14 28 0"/>'],
  ['الخطة', ['plan'], 'wine', '<path class="fill" d="M10 52V42h11v-9h11v-9h11v28z"/><g class="m flag"><path d="M48 52V11"/><path class="red" d="M48 11l-13 5 13 6z"/></g>'],
  ['في الآخر', ['lens', 'voices', 'demo'], 'sand', '<g class="key"><path class="m shackle" d="M23 30v-8a9 9 0 0 1 18 0v8"/><rect class="gold" x="17" y="29" width="30" height="23" rx="5"/><circle class="ink2" cx="32" cy="40" r="3.500"/></g><image class="prize" href="talk/img/r-camel.webp" x="7" y="6" width="50" height="52"/>', 'الكشف'],
  ['الختام', ['end'], 'red', '<path class="fill" d="M10 14h44v29H34L22 54V43H10z"/><path class="m hush ink" d="M22 29h.1M32 29h.1M42 29h.1"/>'],
];
const tile = a => `<span class="tile-i ${a[2]}"><svg viewBox="0 0 64 64" aria-hidden="true">${a[3]}</svg></span>`;

export function makeDesk({ slides, titles, go, next, prev, sound }) {
  const dock = $('#dock'), menu = $('#menu'), appOf = id => APPS.findIndex(a => a[1].includes(id)), first = a => slides.findIndex(s => s.id === a[1][0]);
  let reached = 0, warned = -1e9, max = false, now = -1;
  const locked = i => i === 12 && !reached;
  const name = i => i === 12 && reached ? APPS[i][4] : APPS[i][0];

  /* الشريط السفلي */
  const icons = APPS.map((a, i) => {
    const b = document.createElement('button'); b.className = 'app' + (i === 12 ? ' secret' : ''); b.innerHTML = `${tile(a)}<span class="tip"></span><span class="run"><i></i></span>`;
    b.onclick = () => {
      if (locked(i) && performance.now() - warned > 6000) { sound.play('locked'); warned = performance.now(); act(b, 'no'); $('.tip', b).textContent = 'لم يحن وقته بعد'; setTimeout(label, 5900); return; }   // الضغطة الثانية تفتحه
      if (i === now && a[1].length > 1) { const p = a[1].indexOf(slides[cur].id); go(slides.findIndex(s => s.id === a[1][(p + 1) % a[1].length])); return; }
      act(b, 'hop'); go(first(a));
    };
    dock.append(b); return b;
  });
  const label = () => icons.forEach((b, i) => { $('.tip', b).textContent = name(i); b.setAttribute('aria-label', name(i)); }); label();
  const act = (b, c) => { b.classList.remove('hop', 'no'); void b.offsetWidth; b.classList.add(c); setTimeout(() => b.classList.remove(c), 700); };

  // التكبير بحسب قرب المؤشر أو الإصبع
  const swell = e => { if (e.pointerType === 'touch') return; const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k')) || 1; icons.forEach(b => { const r = b.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)) / (150 * u); b.style.setProperty('--g', still ? 1 : 1 + .62 * Math.max(0, 1 - d * d)); }); };
  const calm = () => icons.forEach(b => b.style.removeProperty('--g'));
  dock.addEventListener('pointermove', swell); dock.addEventListener('pointerleave', calm); dock.addEventListener('pointerup', e => e.pointerType !== 'mouse' && calm()); dock.addEventListener('pointercancel', calm);

  /* نظرة عامة: كل النوافذ */
  const tiles = slides.map((s, i) => { const li = document.createElement('li'), b = document.createElement('button'), a = appOf(s.id); b.innerHTML = `${tile(APPS[a])}<b></b>`; b.className = a === 12 ? 'secret' : ''; b.onclick = () => { menu.close(); go(i); }; li.append(b); $('ol', menu).append(li); return b; });
  const overview = () => { if (menu.open) { menu.close(); return; } sound.play('open'); tiles.forEach((b, i) => { const a = appOf(slides[i].id); $('b', b).textContent = reached || a < 12 ? titles[i] : APPS[a][0]; }); menu.showModal(); tiles[cur]?.focus(); };
  menu.onclick = e => { if (e.target === menu || e.target.tagName === 'OL') menu.close(); };

  /* أزرار النافذة */
  slides.forEach(s => {
    if (s.dataset.desk != null) return; const w = document.createElement('div'); w.className = 'win'; w.innerHTML = '<button aria-label="إغلاق النافذة"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg></button><button aria-label="تكبير النافذة"><svg viewBox="0 0 24 24"><path d="M7 7h10v10H7z"/></svg></button><button aria-label="تصغير النافذة"><svg viewBox="0 0 24 24"><path d="M7 16h10"/></svg></button>';
    const [x, m, h] = $$('button', w); x.onclick = h.onclick = () => go(0); m.onclick = big; s.append(w);
  });
  function big() { sound.play(max ? 'close' : 'open'); max = !max; document.body.classList.toggle('max', max); dispatchEvent(new Event('resize')); }

  const clock = () => { $('#clock').textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }; clock(); setInterval(clock, 5000);

  /* فتح نافذة من أيقونتها، وعودة السابقة إلى أيقونتها */
  let cur = 0; const base = s => s.dataset.desk != null ? 'none' : getComputedStyle(s).transform;
  const at = (i, k, ox, oy) => { const r = icons[i].getBoundingClientRect(), x = (r.left + r.width / 2 - ox) / k, y = (r.top + r.height / 2 - oy) / k; return `translate(${x - 800 * .05}px,${y - 450 * .05}px) scale(.05)`; };
  function open(i, old, k, ox, oy, n, total) {
    const s = slides[i], a = appOf(s.id), was = now, secret = a >= 12 && !reached; cur = i; now = a; if (a >= 12 && !reached) { reached = 1; document.body.classList.add('found'); label(); }
    icons.forEach((b, n) => { b.classList.toggle('now', n === a); b.classList.toggle('seen', b.classList.contains('seen') || n === a); });
    const g = APPS[a][1], part = (g.indexOf(s.id) + (n + 1) / total) / g.length; $('.run i', icons[a]).style.transform = `scaleX(${part})`;
    if (old) sound.play(s.id === 'lens' && n === 1 && old === s ? 'reveal' : old === s ? 'step' : secret ? 'unlock' : s.id === 'end' ? 'finale' : s.dataset.desk != null ? 'close' : was === a ? 'slide' : 'open', n);
    if (!old || old === s) return; if (was !== a) act(icons[a], 'hop'); if (still) return;
    const ease = 'cubic-bezier(.2,.9,.25,1)';
    if (was === a) { const dir = i > slides.indexOf(old) ? 1 : -1, t = base(s); s.animate([{ transform: `translateX(${-260 * dir}px) ${t === 'none' ? '' : t}`, opacity: 0 }, { transform: t, opacity: 1 }], { duration: 480, easing: ease }); return; }
    if (s.dataset.desk == null) s.animate([{ transform: at(a, k, ox, oy), opacity: .2, borderRadius: '200px' }, { opacity: 1, offset: .5 }, { transform: base(s), opacity: 1 }], { duration: 560, easing: ease });
    if (old.dataset.desk == null) old.animate([{ transform: base(old), opacity: 1 }, { transform: at(was, k, ox, oy), opacity: 0 }], { duration: 400, easing: 'cubic-bezier(.5,0,.8,.4)' });
  }
  $('#next').onclick = next; $('#prev').onclick = prev; $('#list').onclick = overview; $('#home').onclick = () => go(0);
  return { open, overview, big };
}
