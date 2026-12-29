// صوت الخلفية: لكل موسوعة تسجيل حقيقي يعبّر عنها، خافت، ويبدأ مع أول لمسة لأن المتصفحات تمنع الصوت قبلها.
// أحداث window المشتركة مع بقية الأصوات:
//   sound-focus {level}: 0 عادي، 1 حيوان يصوّت، 2 الراوي يتكلم، 3 توقّف مؤقت
//   sound-mute  {on}: كتم واحد لكل أصوات الموقع، يُحفظ في localStorage باسم muted
// وسِمة data-hush على body تُسكت الخلفية ما دام المشهد له صوته الخاص (القلب النابض مثلًا).
const V = 1, PAD = .25, TRACKS = { astro: ['planets/', .3], animals: ['animals/', .4], biology: ['biology/', .5], chemistry: ['chemistry/', .34] }, LEVELS = [1, .3, .15, 0];
const root = new URL('..', import.meta.url), body = document.body, here = Object.keys(TRACKS).find(k => location.pathname.startsWith(new URL(TRACKS[k][0], root).pathname));
const Ctx = window.AudioContext || window.webkitAudioContext, tracks = {};
let ctx, master, level = 0, muted = false, leaving = false, mix = here ? { [here]: 1 } : {}, rest = 0;
try { muted = localStorage.getItem('muted') === '1'; } catch {}

const glide = (g, to, sec) => { const t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, sec / 3); };
const loud = () => muted || leaving || document.hidden || body.classList.contains('lost') || body.hasAttribute('data-hush') ? 0 : LEVELS[level] ?? 1;

async function load(id) {
  const t = tracks[id] = { gain: ctx.createGain() }; t.gain.gain.value = 0; t.gain.connect(master);
  try {
    const r = await fetch(new URL(`share/ambient/${id}.mp3?v=${V}`, root)); if (!r.ok) throw r.status; const data = await r.arrayBuffer();
    const buffer = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no)), s = ctx.createBufferSource();
    s.buffer = buffer; s.loop = true; s.loopStart = PAD; s.loopEnd = buffer.duration - PAD; s.connect(t.gain); s.start(0, PAD); t.on = true; blend();
  } catch (e) { console.warn('ambient', id, e); }
}
function blend() {
  if (!ctx || ctx.state !== 'running' || muted) return;
  for (const id in TRACKS) { const w = mix[id] || 0; if (w > .6 && !tracks[id]) load(id); if (tracks[id]?.on) glide(tracks[id].gain.gain, w * TRACKS[id][1], 1.2); }
}
function apply() {
  if (!ctx) return; const to = loud(); clearTimeout(rest);
  if (to && ctx.state !== 'running') ctx.resume().catch(() => {});
  glide(master.gain, to, to < master.gain.value ? .3 : 1);
  if (muted || document.hidden) rest = setTimeout(() => ctx.suspend().catch(() => {}), document.hidden ? 0 : 500);
}
function wake() {
  if (muted || !Ctx) return;
  if (stale && ctx) { ctx.onstatechange = null; ctx.close().catch(() => {}); ctx = null; for (const id in tracks) delete tracks[id]; } stale = false;
  if (!ctx) { ctx = new Ctx(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); ctx.onstatechange = () => { paint(); if (ctx.state === 'running') { blend(); apply(); } }; blend(); apply(); }
  else if (ctx.state !== 'running') apply();
}

export const ambient = {
  // الصفحة الرئيسية تمزج أصوات الأقسام حسب موضع الرحلة: {astro: .4, animals: .6}
  mix(m) { mix = m; blend(); },
  leave() { leaving = true; apply(); },
};

for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
// بعد فتح الكاميرا على آيفون يُبنى المخرج من جديد مع أول لمسة، كما في share/voice.js
let stale = false; addEventListener('sound-renew', () => { stale = true; });
addEventListener('sound-focus', e => { const l = e.detail?.level ?? 0; if (l !== level) { level = l; apply(); } });
document.addEventListener('visibilitychange', apply);
addEventListener('pageshow', e => { if (e.persisted) { leaving = false; try { set(localStorage.getItem('muted') === '1'); } catch {} apply(); } });
new MutationObserver(apply).observe(body, { attributes: true, attributeFilter: ['class', 'data-hush'] });

/* ---------- زر الصوت في الصفحة الرئيسية وشاشة بداية كل قسم. داخل التجربة زر الصوت الموجود يرسل الحدث نفسه ---------- */
const hear = document.createElement('button'); hear.id = 'hush-all'; hear.type = 'button';
hear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path class="on" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="m16 9.5 5 5m0-5-5 5"/></svg>';
// قبل أول لمسة الصوت ممنوع من المتصفح: الأيقونة مشطوبة، والضغط عليها يشغّل الصوت ولا يكتمه
const idle = () => !muted && ctx?.state !== 'running'; let waking = false;
const paint = () => { hear.toggleAttribute('data-idle', idle()); hear.setAttribute('aria-pressed', muted); hear.setAttribute('aria-label', muted || idle() ? 'تشغيل الصوت' : 'كتم الصوت'); };
function set(on) { if (on === muted) return; muted = on; try { localStorage.setItem('muted', on ? '1' : '0'); } catch {} paint(); if (!on) wake(); apply(); blend(); }
addEventListener('sound-mute', e => set(!!e.detail?.on));
for (const e of ['pointerdown', 'keydown']) hear.addEventListener(e, () => { waking = idle(); }, { capture: true });
hear.onclick = () => { if (waking) { waking = false; return; } dispatchEvent(new CustomEvent('sound-mute', { detail: { on: !muted } })); };
paint(); body.append(hear);
// القادم من صفحة أخرى في الموقع: يبدأ صوت القسم وحده. كروم وإيدج وأندرويد يسمحون به بعد أي نقرة سابقة، وحيث يُمنع (سفاري عادةً) يبدأ مع أول لمسة
if (document.referrer.startsWith(root.href) || navigator.userActivation?.hasBeenActive || navigator.getAutoplayPolicy?.('audiocontext') === 'allowed') wake();
