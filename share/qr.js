// رمز QR لأي صفحة أو عرض في الموقع: صغير في الهامش، ويكبر عند لمسه.
//
//   import { QR } from './share/qr.js';
//   const qr = new QR({ link: '#camel', title: 'الجمل العربي' });
//   someElement.append(qr.el);                    // المكان تختاره الصفحة بتنسيقها
//   qr.set('#lion', 'الأسد الأفريقي');             // حين يتبدل العرض
//
// link نسبة إلى جذر الموقع: '' للصفحة الرئيسية، و'#lion' للأسد، و'planets/' للكواكب.
// على الحاسوب يظهر الرمز نفسه في الهامش ليُمسح بالهاتف، وعلى الهاتف زر صغير يفتحه.
// الألوان من متغيرات CSS على العنصر: ‎--qr-paper‎ و‎--qr-ink‎ و‎--qr-glass‎.
export const SITE = 'https://ibrsamsung-gif.github.io/camel-ar/';
const here = new URL('.', import.meta.url);
const make = (tag, cls, props = {}) => Object.assign(document.createElement(tag), { className: cls }, props);

// الرمز رسمًا متجهًا: وحداته الداكنة في مسار واحد، وحوله الهامش الأبيض الذي تحتاجه الكاميرا
export async function qrSVG(link, { quiet = 4, ink = 'currentColor' } = {}) {
  const { qrcode } = await import('../vendor/qrcode/qrcode.js'), q = qrcode(0, 'M');
  q.addData(new URL(link, SITE).href); q.make();
  const n = q.getModuleCount(), size = n + quiet * 2; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0, w; x < n; x += w || 1) { for (w = 0; x + w < n && q.isDark(y, x + w); w++); if (w) d += `M${x + quiet} ${y + quiet}h${w}v1h-${w}z`; }
  return `<svg class="qr-code" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" aria-hidden="true"><path fill="${ink}" stroke="none" d="${d}"/></svg>`;
}

export class QR {
  constructor({ link = '', title = '', label = 'رمز QR' } = {}) {
    if (!document.getElementById('qr-css')) document.head.append(Object.assign(document.createElement('link'), { id: 'qr-css', rel: 'stylesheet', href: new URL('qr.css', here).href }));
    this.el = make('button', 'qr', { type: 'button' });
    this.el.innerHTML = '<span class="qr-paper"></span><svg class="qr-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM20 14v2.5M14 20h2.5M20 20h-.01"/></svg><span class="qr-label"></span>';
    this.el.lastElementChild.textContent = label;
    this.el.onclick = () => this.open();
    this.set(link, title);
  }
  async set(link, title = '') {
    this.link = link; this.title = title; this.el.setAttribute('aria-label', `رمز QR: ${title}`);
    const svg = await qrSVG(link).catch(e => (console.warn('qr', e), ''));
    if (this.link === link) this.el.firstElementChild.innerHTML = svg;
  }
  // text: جملة بدل المعتادة. extra: [نص، دالة] زر إضافي
  async open({ text = 'وجّه كاميرا هاتف آخر نحو الرمز ليفتح هذا العرض مباشرة.', extra } = {}) {
    const url = new URL(this.link, SITE).href, d = make('dialog', 'qr-card');
    d.style.cssText = ['--qr-paper', '--qr-ink', '--qr-glass'].map(k => [k, getComputedStyle(this.el).getPropertyValue(k)]).filter(([, v]) => v).map(a => a.join(':')).join(';');
    d.setAttribute('aria-label', `رمز QR: ${this.title}`);
    const name = make('h2', '', { textContent: this.title }), code = make('div', 'qr-big'), how = make('p', '', { textContent: text }), row = make('div', 'qr-row');
    const send = make('button', '', { type: 'button', textContent: navigator.share ? 'أرسل الرابط' : 'انسخ الرابط' }), shut = make('button', '', { type: 'button', textContent: 'إغلاق' });
    const print = make('a', '', { href: new URL('stickers.html', here).href + '#' + encodeURIComponent(this.link.replace(/^#/, '')), target: '_blank', textContent: 'اطبع الملصق' });
    send.onclick = async () => {
      try { if (navigator.share) await navigator.share({ title: this.title, url }); else { await navigator.clipboard.writeText(url); send.textContent = 'نُسخ الرابط'; } }
      catch (e) { if (e.name !== 'AbortError') send.textContent = 'تعذّر، صوّر الرمز'; }
    };
    shut.onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); }; d.onclose = () => d.remove();
    row.append(send, print, shut);
    if (extra) { const b = make('button', 'qr-extra', { type: 'button', textContent: extra[0] }); b.onclick = () => { d.close(); extra[1](); }; row.append(b); } d.append(name, code, how, row); document.body.append(d); d.showModal();
    code.innerHTML = await qrSVG(this.link).catch(() => '');
  }
}
