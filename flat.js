// النسخة المصورة: لمن لا يدعم جهازه العرض ثلاثي الأبعاد. الصور والنقاط من animals/<id>/flat.jpg وflat.json، والنصوص والأصوات نفسها
const $ = id => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const get = async f => { const r = await fetch(`animals/${f}?v=23`); if (!r.ok) throw new Error(f); return r.json(); };

export async function start() {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'flat.css?v=23' }));
  document.body.dataset.mode = 'flat'; $('view').remove(); $('ui').remove();
  const voice = new Audio(), call = new Audio(), pic = make('div', { id: 'pic' }), name = make('h1'), say = make('p', { id: 'fsay' }), parts = make('div', { id: 'parts' }), pick = make('div', { id: 'fpick' }), levels = make('div', { id: 'flev' }), box = make('main', { id: 'flat' });
  say.setAttribute('aria-live', 'polite');
  const why = make('p', { id: 'why', textContent: 'جهازك أو متصفحك لا يدعم العرض ثلاثي الأبعاد، فهذه نسخة بالصور والشرح الصوتي. لتجربة الواقع المعزز افتح الصفحة على هاتف أحدث، في Chrome أو Safari.' });
  const qrBox = make('div', { id: 'fqr' });
  box.append(why, make('div', { id: 'fmain' }, pic, make('section', {}, name, levels, say, parts)), pick, qrBox); document.body.append(box);
  let level = 'school', cfg, text, id, now = 'intro', qr = null;
  import('./share/qr.js?v=23').then(m => { qr = new m.QR({ link: '#' + id, title: cfg?.name }); qrBox.append(qr.el); }).catch(() => {});

  const tell = (key, play = true) => {
    now = key; say.textContent = text.TEXT[level][key].join(' ');
    for (const b of box.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', b.dataset.key === key);
    voice.pause(); turn++; if (play) { voice.src = `animals/${id}/audio/${level}/${key}.mp3?v=23`; voice.play().catch(() => {}); }
  };
  for (const [l, t] of [['kids', 'للأطفال'], ['school', 'للصفوف الأساسية']]) {
    const b = make('button', { textContent: t }); b.dataset.level = l; levels.append(b);
    b.onclick = () => { level = l; mark(); tell(now); };
  }
  // صوت الحيوان فور فتح صفحته، ثم الراوي. وإن منعه المتصفح فمع أول لمسة
  let turn = 0, waiting = false;
  const focus = level => dispatchEvent(new CustomEvent('sound-focus', { detail: { level } }));
  voice.onplaying = () => { call.volume = .2; focus(2); }; voice.onpause = voice.onended = () => focus(0);
  call.onplaying = () => { if (voice.paused) focus(1); }; call.onended = () => { if (voice.paused) focus(0); };
  const silence = on => { voice.muted = call.muted = on; }; addEventListener('sound-mute', e => silence(!!e.detail?.on)); try { silence(localStorage.getItem('muted') === '1'); } catch {}
  const greet = then => {
    const me = ++turn, f = cfg.sounds.call[0]; waiting = false; call.pause(); call.volume = 1; if (!f) return then?.();
    call.src = `animals/${id}/audio/${f}.mp3?v=23`;
    call.play().then(() => { if (then) setTimeout(() => { if (me === turn && voice.paused) then(); }, 3000); }).catch(e => { if (me === turn && e.name === 'NotAllowedError') waiting = true; });
  };
  addEventListener('click', e => { if (!waiting) return; waiting = false; if (!e.target.closest('button,a')) greet(); });
  const mark = () => { for (const b of levels.children) b.setAttribute('aria-pressed', b.dataset.level === level); };
  const choose = async (next, play) => {
    const [c, t, f] = await Promise.all([get(`${next}/animal.json`), get(`${next}/text.json`), get(`${next}/flat.json`)]);
    id = next; cfg = c; text = t; name.textContent = c.name; document.title = c.name; history.replaceState(null, '', location.pathname + location.search + '#' + id); qr?.set('#' + id, c.name);
    pic.replaceChildren(make('img', { src: `animals/${id}/flat.jpg?v=23`, alt: c.name }));
    parts.replaceChildren(make('button', { textContent: 'تعرّف إليه' })); parts.firstChild.dataset.key = 'intro'; parts.firstChild.onclick = () => tell('intro');
    if (c.words?.size === 'حجمها') parts.firstChild.textContent = 'تعرّف إليها';
    for (const [k, s] of Object.entries(c.spots)) {
      if (!text.TEXT[level][k]) continue;
      const b = make('button', { textContent: s.label }); b.dataset.key = k; b.onclick = () => tell(k); parts.append(b);
      if (f[k]) { const d = make('button', { className: 'dot' }); d.dataset.key = k; d.setAttribute('aria-label', s.label); d.style.left = f[k][0] + '%'; d.style.top = f[k][1] + '%'; d.onclick = () => tell(k); pic.append(d); }
    }
    for (const b of pick.children) b.setAttribute('aria-pressed', b.dataset.id === id);
    mark(); tell('intro', false); greet(play && (() => tell('intro')));
  };
  try {
    const list = await get('list.json');
    for (const i of list) { const c = await get(`${i}/animal.json`), b = make('button', {}, make('img', { src: `animals/${i}/card.jpg?v=23`, alt: '' }), make('span', { textContent: c.short })); b.dataset.id = i; b.onclick = () => choose(i, true); pick.append(b); }
    const want = decodeURIComponent(location.hash.slice(1)); await choose(list.includes(want) ? want : list[0], false);
  } catch (e) { console.error(e); say.textContent = 'تعذّر التحميل. تحقق من الاتصال ثم أعد فتح الصفحة.'; }
}
