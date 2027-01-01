// الشاشة التفاعلية: أزرار كبيرة في الركنين السفليين، أثر للمس، وحماية من اللمس غير المقصود
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const ICON = {
  next: '<path d="m15 5-7 7 7 7"/>', prev: '<path d="m9 5 7 7-7 7"/>', list: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  big: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="loud" d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="hush" d="m16 9.500 5 5M21 9.500l-5 5"/>',
};
const NAME = { next: 'التالي', prev: 'السابق', list: 'كل النوافذ', big: 'تكبير النافذة', full: 'ملء الشاشة', mute: 'صوت المؤثرات' };
// ما يستجيب للمس داخل النوافذ
const THINGS = '.quad img,.places img,#who>img,.page .shape,#scale .shape,.frames li,#design figure,#colour .ex>*,#add .card,#plan li,#goals li';

export function makeTouch({ sound, act, k }) {
  const make = (side, list) => { const n = document.createElement('nav'); n.className = 'corner ' + side; n.setAttribute('aria-label', 'أزرار التنقل'); n.innerHTML = list.map(d => `<button data-do="${d}" aria-label="${NAME[d]}"><svg viewBox="0 0 24 24">${ICON[d]}</svg></button>`).join(''); document.body.append(n); };
  make('left', ['next', 'prev', 'mute', 'big']); make('right', ['next', 'prev', 'list', 'full']);
  const mark = () => document.body.classList.toggle('mute', sound.muted); mark();
  const todo = { ...act, mute: () => { sound.toggle(); mark(); } };
  $$('.corner button').forEach(b => { b.onclick = () => todo[b.dataset.do](); if (b.dataset.do === 'full') b.hidden = !document.documentElement.requestFullscreen; });

  // لمسة مزدوجة أو مرتجفة في المكان نفسه تُحسب مرة واحدة
  let was = null; addEventListener('click', e => { if (!e.detail) return; const now = { t: e.timeStamp, x: e.clientX, y: e.clientY }, twice = was && now.t - was.t < 420 && Math.hypot(now.x - was.x, now.y - was.y) < 60 * Math.max(1, k()); if (twice) { e.stopImmediatePropagation(); e.preventDefault(); return; } was = now; }, true);

  // المتصفح يُسقط أحيانًا ضغطة تأتي بعد سحب سريع أو وراحة اليد على الشاشة: إن لم تصل خلال 120 مللي ثانية أرسلناها نحن (والمكررة يسقطها ما فوقه)
  const held = new Map(); let owed = 0; addEventListener('click', () => clearTimeout(owed), true);
  addEventListener('pointerdown', e => { const b = e.pointerType !== 'mouse' && e.target.closest?.('button'); if (b) held.set(e.pointerId, [b, e.clientX, e.clientY]); }, true);
  addEventListener('pointercancel', e => held.delete(e.pointerId), true);
  addEventListener('pointerup', e => { const d = held.get(e.pointerId); held.delete(e.pointerId); if (!d || Math.hypot(e.clientX - d[1], e.clientY - d[2]) > 30 * Math.max(1, k())) return; clearTimeout(owed); owed = setTimeout(() => d[0].isConnected && d[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY })), 120); }, true);

  // أثر اللمس، والتفريق بين الإصبع والفأرة
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') document.body.classList.add('touch'); if (!e.isPrimary) return; const r = document.createElement('i'); r.className = 'touch-ring'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; ($('#menu').open ? $('#menu') : document.body).append(r); setTimeout(() => r.remove(), 650); }, true);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) document.body.classList.remove('touch'); }, true);
  addEventListener('click', e => { const el = e.target.closest?.(THINGS); if (!el) return; el.animate([{ scale: 1, rotate: '0deg' }, { scale: 1.13, rotate: '-3deg', offset: .35 }, { scale: .98, rotate: '1deg', offset: .7 }, { scale: 1, rotate: '0deg' }], { duration: 460, easing: 'ease-out' }); sound.play('pop'); });

  // لا تكبير بإصبعين، ولا قائمة ضغط مطوّل، ولا سحب صور
  for (const n of ['contextmenu', 'dragstart', 'selectstart', 'gesturestart']) addEventListener(n, e => e.preventDefault());
  addEventListener('wheel', e => e.ctrlKey && e.preventDefault(), { passive: false });
  // بعد لمس الموقع الحي يعود التركيز إلى العرض، فيبقى جهاز التقليب يعمل
  addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } }, 700));
}
