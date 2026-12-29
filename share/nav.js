// شريط الموسوعة في أعلى كل قسم: الرئيسية والأقسام الأخرى. يظهر في شاشة البداية، ويختفي أثناء التجربة والواقع المعزز.
// لإضافة قسم: سطر هنا، وسطر في home/app.js
import './ambient.js?v=3';
try { if (sessionStorage.getItem('welcome-next')) import('../home/welcome.js?v=3').then(m => m.follow()); } catch {}   // دخل قبل أن يسمع الترحيب
import { SIGN } from './sign.js?v=1';
const SECTIONS = [['astro', 'planets/', 'الفلك'], ['animals', 'animals/', 'الحيوانات'], ['biology', 'biology/', 'الأحياء'], ['chemistry', 'chemistry/', 'الكيمياء']];
const PAGES = [['guide/', 'التعليمات'], ['rights/', 'الحقوق']];
const HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 4.5l8 7M6.5 10v9h11v-9"/></svg>';
const root = new URL('..', import.meta.url), here = SECTIONS.find(([, path]) => location.pathname.startsWith(new URL(path, root).pathname)), bar = document.createElement('nav');
bar.id = 'site'; bar.setAttribute('aria-label', 'أقسام الموسوعة العلمية');
const link = (href, html, label) => { const a = document.createElement('a'); a.href = new URL(href, root).href; a.innerHTML = html; if (label) a.setAttribute('aria-label', label); bar.append(a); return a; };
link(here ? './#' + here[0] : './', HOUSE + '<span>الموسوعة</span>', 'الصفحة الرئيسية للموسوعة').className = 'root';
for (const s of SECTIONS) { const a = link(s[1], s[2]); if (s === here) { a.setAttribute('aria-current', 'page'); a.onclick = e => e.preventDefault(); } }
for (const [path, name] of PAGES) { const a = link(path, name); a.classList.add('page'); if (location.pathname.startsWith(new URL(path, root).pathname)) a.setAttribute('aria-current', 'page'); }
document.body.append(bar);
document.fonts?.ready.then(() => bar.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
// الحاسوب: زر الصوت (share/ambient.js) في آخر الشريط. والهاتف: تحت زر الرمز
const wide = matchMedia('(min-width:800px)'), seat = () => (wide.matches ? bar : document.body).append(document.getElementById('hush-all')); seat(); wide.addEventListener?.('change', seat);

// داخل التجربة والواقع المعزز يختفي الشريط، فتبقى أيقونة البيت بجانب زر الرجوع في كل قسم
function house() {
  const close = document.querySelector('#top #close'); if (!close) return false;
  const a = document.createElement('a'); a.id = 'go-home'; a.href = bar.firstChild.href; a.setAttribute('aria-label', 'العودة إلى الصفحة الرئيسية'); a.innerHTML = HOUSE;
  a.addEventListener('beforexrselect', e => e.preventDefault()); close.after(a); return true;
}
if (!house()) { const o = new MutationObserver(() => { if (house()) o.disconnect(); }); o.observe(document.body, { childList: true, subtree: true }); }

// توقيع صاحب المشروع والمشرف: أسفل شاشة البداية فقط، ولا يظهر داخل التجربة ولا الواقع المعزز ولا الصور
const sign = document.createElement('p'); sign.id = 'sign'; sign.innerHTML = SIGN; document.body.append(sign);
