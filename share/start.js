// شاشة البداية في كل قسم: الواقع المعزز أولًا، ثم «استكشف هنا». والفئة مفتاح صغير فوقهما، ولا يتكلم الراوي قبل الاختيار.
//   const start = startScreen({ ar: level => …, here: level => …, more: () => … });
//   start.set({ line: 'الجمل أمامك بحجمه الحقيقي', link: '#camel' });
// على الحاسوب يظهر رمز QR مكان الزر، لأن الواقع المعزز يعمل على الهاتف. وأسماء العناصر في #levels: ‎#kids #school #ar-now #here‎
import { qrSVG } from './qr.js?v=31';
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="m12 7 4.500 2.500v5L12 17l-4.500-2.500v-5zM7.500 9.500 12 12l4.500-2.500M12 12v5"/></svg>';
const $ = id => document.getElementById(id), desk = matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)');

export function startScreen({ ar, here, more }) {
  let level = 'school', busy = false, now = {}; try { if (localStorage.getItem('level') === 'kids') level = 'kids'; } catch {}
  const seg = document.createElement('div'); seg.id = 'level'; seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'مستوى الشرح');
  for (const [id, name] of [['kids', 'للأطفال'], ['school', 'للصفوف الأساسية']]) { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = name; b.setAttribute('role', 'radio'); b.onclick = () => pick(id); seg.append(b); }
  const go = document.createElement('button'); go.type = 'button'; go.id = 'ar-now'; go.innerHTML = `${ICON}<i></i><b>عرض بالواقع المعزز</b><span></span>`;
  const stay = document.createElement('button'); stay.type = 'button'; stay.id = 'here'; stay.textContent = 'استكشف هنا';
  $('levels').replaceChildren(seg, go, stay); $('levels').removeAttribute('role'); $('levels').removeAttribute('aria-label');
  function pick(l) { level = l; try { localStorage.setItem('level', l); } catch {} for (const b of seg.children) b.setAttribute('aria-checked', b.id === l); }
  async function show() {
    go.classList.toggle('desk', desk.matches); go.lastElementChild.textContent = `${desk.matches ? 'امسح الرمز بهاتفك' : 'افتح الكاميرا'} وشاهد ${now.line || ''}`;
    if (!desk.matches || go.dataset.link === now.link) return; const link = now.link, svg = await qrSVG(link).catch(() => ''); if (link === now.link) { go.children[1].innerHTML = svg; go.dataset.link = link; }
  }
  go.onclick = async () => { if (desk.matches) return void more(level); if (busy) return; busy = go.disabled = true; try { await ar(level); } finally { busy = go.disabled = false; } };
  stay.onclick = () => { if (!busy) here(level); };
  desk.addEventListener?.('change', show); pick(level);
  return { set(v) { now = v; show(); } };
}
// لمعة واحدة على زر الواقع المعزز داخل العرض، حين ينهي الراوي المقدمة
export function glint() { const g = $('go'); g.classList.remove('glint'); void g.offsetWidth; g.classList.add('glint'); setTimeout(() => g.classList.remove('glint'), 2600); }
