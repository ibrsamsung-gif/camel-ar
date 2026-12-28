// الراوي المشترك بين الأقسام: عنصر <audio> واحد، لأن iOS يكتم Web Audio على الوضع الصامت ولا يكتم هذا العنصر.
// وإن علق العنصر أو منعه الهاتف (يحدث على آيفون بعد فتح الكاميرا) نكمل المقطع نفسه عبر Web Audio من الموضع نفسه.
// على الصنف الوارث أن يوفّر ctx وout
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==';
const after = (ms, v) => new Promise(ok => setTimeout(ok, ms, v));

export class Voice {
  constructor() {
    this.token = null; this.alt = null; this.muted = false; this.make();
    for (const e of ['touchend', 'pointerup', 'click']) addEventListener(e, () => { if (this.stale) this.start(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.ctx) this.ctx.resume().catch(() => {}); });
  }
  make() {
    const el = this.el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); el.muted = this.muted; this.unlocked = this.priming = false;
    el.addEventListener('playing', () => { if (el !== this.el) return; this.unlocked = true; if (this.alt) el.pause(); else if (this.token) this.onvoice?.(true); });
    for (const e of ['pause', 'ended']) el.addEventListener(e, () => { if (el === this.el && !this.alt) this.onvoice?.(false); });
  }
  // آيفون: فتح الكاميرا يغيّر جلسة الصوت في الهاتف، فقد تبقى المخارج القديمة صامتة وإن قالت إنها تعمل.
  // نستدعي renew() بعد فتح الكاميرا وبعد إغلاقها، فتُبنى المخارج من جديد مع أول لمسة، ويكمل الراوي من موضعه.
  renew() { this.stale = true; dispatchEvent(new CustomEvent('sound-renew')); }
  rebuild() {
    this.stale = false; const t = this.time, src = this.token && !this.ended ? this.src : null;
    try { if (navigator.audioSession) { navigator.audioSession.type = 'auto'; navigator.audioSession.type = 'playback'; } } catch {}
    const old = this.el, ctx = this.ctx; if (this.alt?.node) this.alt.node.onended = null; this.alt = null; this.make(); old.pause(); old.removeAttribute('src'); old.load();
    if (ctx) { this.ctx = null; ctx.close().catch(() => {}); }
    if (src) { this.el.src = src; if (t > .3) this.el.currentTime = t; this.el.play().catch(() => {}); }
  }
  // من لمسة المستخدم. لا نلمس العنصر بعد أن عمل مرة، ولا حين يتكلم
  prime() {
    if (this.stale) this.rebuild();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    if (!this.unlocked && !this.token && !this.priming) { const el = this.el, done = () => { if (el === this.el) this.priming = false; }; this.priming = true; el.src = SILENCE; el.play().then(done, done); }
  }
  // يعيد 'on' إن بدأ الصوت فعلًا، و'blocked' إن تعذّر بكل الطرق، وnull إن حلّ محله مقطع آخر
  async speak(src) {
    this.hush(); const token = this.token = {}, el = this.el; this.src = src; this.el.src = src; this.el.muted = this.muted;
    const r = await Promise.race([this.el.play().then(() => 'on', e => e.name), after(2000).then(() => this.el.readyState > 2 ? 'hang' : after(5000, 'hang'))]);   // جاهز ولم يبدأ: علق. لم يصل بعد: ننتظر الشبكة
    if (token !== this.token) return null; if (r === 'on' || el !== this.el) return 'on';   // بُني المخرج من جديد أثناء البدء: rebuild يكمل
    console.warn('say', src, r); return this.rescue(0) ? 'on' : 'blocked';
  }
  // يكمل المقطع عبر Web Audio من الثانية t. يعيد false إن لم يكن ذلك ممكنًا، أو جُرّب ولم ينفع
  rescue(t) {
    if (this.alt || !this.token || this.ctx?.state !== 'running') return false;
    const token = this.token, a = this.alt = { base: t }; this.el.pause();
    fetch(this.src).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(d => {
      if (token !== this.token || this.alt !== a) return; if (t >= d.duration - .05) { a.done = true; return; }
      const s = a.node = this.ctx.createBufferSource(); s.buffer = d; s.connect(this.out); s.onended = () => { if (this.alt === a) { a.done = true; this.onvoice?.(false); } };
      a.at = this.ctx.currentTime; s.start(0, t); this.onvoice?.(true);
    }).catch(e => console.warn('rescue', e));
    return true;
  }
  get speaking() { return !!this.token && !this.ended && (this.alt ? !!this.alt.node : !this.el.paused); }
  get time() { const a = this.alt; return a ? a.base + (a.at === undefined ? 0 : this.ctx.currentTime - a.at) : this.el.currentTime; }
  get ended() { return this.alt ? !!this.alt.done : this.el.ended; }
  // iOS قد يوقف الراوي عند تشغيل فيديو الكاميرا أو بعد مكالمة
  nudge() { if (this.token && !this.alt && this.el.paused && !this.el.ended) this.el.play().catch(() => {}); }
  hush() { const a = this.alt; this.token = this.alt = null; if (a?.node) { a.node.onended = null; a.node.stop(); this.onvoice?.(false); } this.el.pause(); }
}
