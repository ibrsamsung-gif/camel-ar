// مؤثرات العرض: كلها مولّدة هنا بالبرمجة، بلا ملفات ولا مصادر خارجية. سلّم خماسي واحد، فتنسجم مهما تتابعت
const D = 293.66, PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], hz = n => D * 2 ** ((PENTA[n % 10] + 12 * Math.floor(n / 10)) / 12);

// كل وصفة تكتب نغماتها في السياق c ابتداءً من الزمن t
export const RECIPES = {
  tap: k => k.wood(hz(5), 0, .16),
  pop: k => k.glide(320, 760, 0, .13, .2),
  step: (k, n = 0) => { k.wood(hz(3 + n % 6), 0, .22); k.wood(hz(5 + n % 6), .07, .12); },
  slide: k => { k.air(500, 1500, 0, .26, .12); k.wood(hz(4), .1, .16); },
  open: k => { k.air(300, 2400, 0, .4, .17); k.bell(hz(2), .12, .7, .13); k.bell(hz(5), .22, .9, .13); },
  close: k => { k.air(2000, 260, 0, .32, .14); k.bell(hz(4), .03, .4, .1); k.bell(hz(1), .13, .6, .11); },
  locked: k => { k.glide(150, 105, 0, .14, .42); k.glide(150, 100, .17, .18, .42); },
  unlock: k => { k.wood(1900, 0, .2); k.wood(1300, .07, .22); [0, 2, 3, 5, 7].forEach((n, i) => k.bell(hz(n), .2 + i * .1, 1.3, .13)); },
  reveal: k => { [-12, 0, 7, 16].forEach((s, i) => k.pad(D * 2 ** (s / 12), i * .12, 2.9, .075)); [5, 7, 8, 9, 10, 12].forEach((n, i) => k.bell(hz(n), .75 + i * .13, 1.5, .065)); },
  finale: k => { [-12, -5, 0, 4].forEach((s, i) => k.pad(D * 2 ** (s / 12), i * .16, 3, .08)); k.bell(hz(5), .7, 2, .1); k.bell(hz(7), .95, 2.2, .09); },
};

export function kit(c, out, t) {
  const env = (g, a, peak, len) => { const e = c.createGain(); e.gain.setValueAtTime(.0001, a); e.gain.exponentialRampToValueAtTime(peak, a + g); e.gain.exponentialRampToValueAtTime(.0001, a + len); e.connect(out); return e; };
  const osc = (f, a, len, to, type = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, a); o.connect(to); o.start(a); o.stop(a + len + .05); return o; };
  return {
    wood(f, d, g) { osc(f, t + d, .16, env(.003, t + d, g, .16)); osc(f * 3.9, t + d, .05, env(.002, t + d, g * .35, .05)); },
    bell(f, d, len, g) { osc(f, t + d, len, env(.006, t + d, g, len)); osc(f * 2, t + d, len * .6, env(.006, t + d, g * .3, len * .6)); osc(f * 4, t + d, len * .25, env(.004, t + d, g * .14, len * .25)); },
    glide(a, b, d, len, g) { osc(a, t + d, len, env(.008, t + d, g, len)).frequency.exponentialRampToValueAtTime(b, t + d + len); },
    pad(f, d, len, g) { for (const x of [.997, 1.003]) osc(f * x, t + d, len, env(len * .3, t + d, g, len), 'triangle'); },
    air(a, b, d, len, g) { const n = c.createBuffer(1, c.sampleRate * len, c.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = n; q.type = 'bandpass'; q.Q.value = 1.1; q.frequency.setValueAtTime(a, t + d); q.frequency.exponentialRampToValueAtTime(b, t + d + len); s.connect(q).connect(env(len * .4, t + d, g, len)); s.start(t + d); },
  };
}

let c = null, out = null, touched = false, last = 0, mute = false;
// المتصفح لا يسمح بالصوت قبل أول لمسة أو ضغطة، فتوقظه أي واحدة منها
function wake() { touched = true; if (!c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); out = c.createGain(); out.gain.value = .8; const q = c.createDynamicsCompressor(); q.threshold.value = -14; out.connect(q).connect(c.destination); } if (c.state !== 'running') c.resume().catch(() => {}); }
for (const e of ['pointerup', 'click', 'keydown', 'touchend']) addEventListener(e, wake, { capture: true, passive: true });

export const sound = {
  quiet: () => false,                                  // يضبطها app.js: صمت أثناء الراوي والموقع الحي
  log: [],
  play(name, n) { if (!touched || mute || this.quiet(name)) return; wake(); if (!c) return; const now = performance.now(); if (now - last < 60) return; last = now; this.log.push(name); RECIPES[name](kit(c, out, c.currentTime + .012), n); },
  get muted() { return mute; },
  toggle() { mute = !mute; if (out) out.gain.setTargetAtTime(mute ? 0 : .8, c.currentTime, .02); if (!mute) this.play('step', 2); return mute; },
};
