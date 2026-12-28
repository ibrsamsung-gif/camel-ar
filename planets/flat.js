// العرض المبسّط: كواكب ثنائية الأبعاد مع الشرح نفسه، للأجهزة التي لا تدعم WebGL أو حين يفشل تحميل المشهد الثلاثي
import { BODIES, IDS, FACTS } from './data.js?v=10';
import { Sound } from './sound.js?v=10';
import { QR } from '../share/qr.js';
import { TEXT, LEN } from './text.js?v=10';

const WHY = { webgl: 'هذا الجهاز لا يدعم العرض الثلاثي ولا الواقع المعزز، فإليك عرضًا مبسّطًا بالشرح نفسه.', load: 'تعذّر تحميل المشهد الثلاثي، فإليك عرضًا مبسّطًا بالشرح نفسه.' };
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const globe = id => { const g = make('i', { className: `globe ${id}` }); if (id !== 'sun') g.style.setProperty('--map', `url(${new URL(`planets/img/${id}.jpg?v=1`, document.baseURI)})`); return make('span', { className: `ball ${id}` }, g); };

export function start(why) {
  const sound = new Sound(); let level = 'school', now = 'sun', timer = 0;
  document.getElementById('ui').hidden = document.getElementById('view').hidden = true;
  const big = make('div', { id: 'f-big' }), name = make('h2'), fact = make('p', { id: 'f-fact' }), say = make('p', { id: 'f-say' }), play = make('button', { className: 'main', textContent: 'استمع إلى الشرح' }), strip = make('nav', { id: 'f-strip' });
  const levels = make('div', { id: 'f-levels' }), chips = { kids: 'للأطفال', school: 'للصفوف الأساسية' };
  say.setAttribute('aria-live', 'polite');
  const hush = () => { clearInterval(timer); sound.hush(); play.textContent = 'استمع إلى الشرح'; };
  function show(id) {
    hush(); now = id; big.replaceChildren(globe(id)); name.textContent = BODIES[id].name; fact.textContent = FACTS[level][id]; say.textContent = TEXT[level][id].join(' ');
    for (const b of strip.children) b.setAttribute('aria-pressed', b.dataset.id === id);
    for (const b of levels.children) b.setAttribute('aria-pressed', b.dataset.level === level);
  }
  play.onclick = async () => {
    if (sound.token) return hush(); sound.start(); sound.level = level; play.textContent = 'إيقاف'; const parts = TEXT[level][now], total = parts.join('').length, len = LEN[level][now];
    if (await sound.say(now) !== 'on') return hush();
    timer = setInterval(() => { if (sound.ended) { hush(); say.textContent = parts.join(' '); return; } let acc = 0; const k = sound.time / len; say.textContent = parts.filter(p => { const at = acc / total; acc += p.length; return at <= k; }).pop() || parts[0]; }, 200);
  };
  for (const l in chips) { const b = make('button', { textContent: chips[l], onclick: () => { level = l; show(now); } }); b.dataset.level = l; levels.append(b); }
  for (const id of IDS) { const b = make('button', { onclick: () => show(id) }, globe(id), BODIES[id].name); b.dataset.id = id; strip.append(b); }
  document.body.append(make('main', { id: 'flat' }, make('header', {}, make('p', { id: 'section', textContent: 'موسوعة الفلك التفاعلية' }), make('h1', { textContent: 'المجموعة الشمسية' }), make('p', { id: 'f-why', textContent: WHY[why] })), levels, strip, make('section', {}, big, make('div', {}, name, fact, say, play))));
  document.querySelector('#flat header').append(new QR({ link: 'planets/', title: 'المجموعة الشمسية' }).el);
  const k = location.hash.slice(1); show(BODIES[k] ? k : 'sun');
}
