// الراوي المشترك بين الأقسام: عنصر <audio> واحد، لأن iOS يكتم Web Audio على الوضع الصامت ولا يكتم هذا العنصر.
// وإن علق العنصر أو منعه الهاتف (يحدث على آيفون بعد فتح الكاميرا) نكمل المقطع نفسه عبر Web Audio من الموضع نفسه.
// على الصنف الوارث أن يوفّر ctx وout
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==';
const after = (ms, v) => new Promise(ok => setTimeout(ok, ms, v));

export class Voice {
  constructor() {
    this.token = null; this.alt = null; this.muted = false;
    this.el = new Audio(); this.el.preload = 'auto'; this.el.setAttribute('playsinline', '');
    this.el.addEventListener('playing', () => { this.unlocked = true; if (this.alt) this.el.pause(); else if (this.token) this.onvoice?.(true); });
    for (const e of ['pause', 'ended']) this.el.addEventListener(e, () => { if (!this.alt) this.onvoice?.(false); });
  }
  // من لمسة المستخدم. لا نلمس العنصر بعد أن عمل مرة، ولا حين يتكلم
  prime() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    if (!this.unlocked && !this.token) { this.el.src = SILENCE; this.el.play().catch(() => {}); }
  }
  // يعيد 'on' إن بدأ الصوت فعلًا، و'blocked' إن تعذّر بكل الطرق، وnull إن حلّ محله مقطع آخر
  async speak(src) {
    this.hush(); const token = this.token = {}; this.src = src; this.el.src = src; this.el.muted = this.muted;
    const r = await Promise.race([this.el.play().then(() => 'on', e => e.name), after(src.startsWith('blob:') ? 1500 : 5000, 'hang')]);
    if (token !== this.token) return null; if (r === 'on') return r;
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
