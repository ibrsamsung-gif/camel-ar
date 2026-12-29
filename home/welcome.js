// الترحيب: عند كل فتح للموقع من الصفحة الرئيسية، مرة واحدة، والجملة مكتوبة معه.
// يحاول لحظة الفتح. فإن منعه المتصفح تظهر الجملة وحدها، ثم يبدأ الصوت مع أول لمسة أو نقرة أو مفتاح في أي مكان.
// وإن كانت النقرة الأولى دخولًا إلى موسوعة، تبعه الصوت إليها (follow، من share/nav.js) ويسكت حين يختار الزائر.
// لا يُعدّ مسموعًا إلا بعد ثانية من صوت فعلي. ومن فتح موسوعة مباشرة أو برمز QR لا يسمعه فيها.
const TEXT = 'أهلًا وسهلًا بكم في الموسوعة العلمية التفاعلية', root = new URL('..', import.meta.url).href, VOICE = new URL('welcome.mp3?v=1', import.meta.url).href;
const store = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} } };
const muted = () => { try { return localStorage.getItem('muted') === '1'; } catch { return false; } }, focus = level => dispatchEvent(new CustomEvent('sound-focus', { detail: { level } }));
const TAPS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

function voice(over) {
  const a = new Audio(VOICE); a.preload = 'auto'; let on = false;
  const stop = () => { if (!on) return; on = false; if (a.currentTime > 1) store.set('welcomed', '1'); a.pause(); a.currentTime = 0; focus(0); over(); };
  a.onended = () => { store.set('welcomed', '1'); stop(); }; addEventListener('pagehide', stop);
  addEventListener('sound-mute', e => { if (e.detail?.on) stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { stop, get on() { return on; }, async play() { await a.play(); if (on) return; if (muted() || document.hidden) return a.pause(); on = true; focus(2); } };
}

export function welcome() {
  // فتح جديد أو إعادة تحميل: يُرحَّب من جديد. أما الرجوع من صفحة في الموقع فلا
  const how = performance.getEntriesByType?.('navigation')[0]?.type; if (how === 'reload' || (how !== 'back_forward' && !document.referrer.startsWith(root))) store.set('welcomed', null);
  store.set('welcome-next', null); if (store.get('welcomed')) return { play() {}, leave() {} };
  const line = document.createElement('p'); line.id = 'welcome'; line.setAttribute('role', 'status'); document.getElementById('head').append(line);
  let timer = 0; const hide = () => line.classList.remove('on'), show = sec => { line.textContent = TEXT; line.classList.add('on'); clearTimeout(timer); timer = setTimeout(hide, sec * 1000); };
  const v = voice(() => { clearTimeout(timer); timer = setTimeout(hide, 900); }), leaving = () => document.body.classList.contains('leave');
  const off = () => { for (const e of TAPS) removeEventListener(e, tap, true); };
  async function tap(e) {
    if (v.on || muted() || leaving() || e?.target.closest?.('a,#touch')) return;
    if (store.get('welcomed')) return off();
    try { await v.play(); if (v.on) { off(); if (leaving()) v.stop(); else show(7); } } catch { /* منعه المتصفح: ننتظر اللمسة التالية */ }
  }
  for (const e of TAPS) addEventListener(e, tap, { capture: true, passive: true });
  addEventListener('sound-mute', e => { if (e.detail?.on === false) setTimeout(tap); });
  show(6); if (!document.hidden) tap();
  // الدخول إلى موسوعة قبل سماعه: يُكمل هناك
  // لمس العالم قد يكون دخولًا إلى موسوعة، فتقرر الصفحة: play لغير الدخول
  return { play: () => { tap(); }, leave() { v.stop(); hide(); off(); if (!store.get('welcomed') && !muted()) store.set('welcome-next', Date.now()); } };
}

// داخل الموسوعة: نقرة الدخول تسمح للصوت في معظم متصفحات الحاسوب وأندرويد. وإن مُنع، بقي للرجوع إلى الصفحة الرئيسية
export function follow() {
  const at = +store.get('welcome-next'); store.set('welcome-next', null); if (!at || Date.now() - at > 20000 || muted()) return;
  const body = document.body, free = () => { delete body.dataset.greet; }, v = voice(free); body.dataset.greet = '1';                   // data-greet: نداء الحيوان ينتظر (app.js)
  addEventListener('click', e => { if (e.target.closest?.('#ar-now,#here,a')) { v.stop(); end(); } }, true); 
  // سفاري قد يمنعه في الصفحة الجديدة: أول لمسة على غير الأزرار تشغّله
  const again = e => { if (e.target.closest?.('button,a')) return; v.play().then(end, () => {}); }, end = () => { for (const n of ['touchend', 'click']) removeEventListener(n, again, true); if (!v.on) free(); };
  v.play().then(end, () => { free(); for (const n of ['touchend', 'click']) addEventListener(n, again, { capture: true, passive: true }); });
}
