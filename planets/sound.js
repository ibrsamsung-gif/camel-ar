// الراوي: عنصر <audio> واحد لأن iOS يكتم Web Audio على الوضع الصامت. والمؤثرات: نغمات مولّدة هنا، بلا ملفات.
const path = f => `planets/audio/${f}.mp3`;
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==';
export class Sound {
  constructor() {
    this.muted = false; try { this.muted = localStorage.getItem('muted') === '1'; } catch {}
    this.url = {}; this.token = null; this.el = new Audio(); this.el.preload = 'auto'; this.el.setAttribute('playsinline', '');
    // تخفت الخلفية (share/ambient.js) ما دام الراوي يتكلم
    const focus = level => dispatchEvent(new CustomEvent('sound-focus', { detail: { level } }));
    this.el.addEventListener('playing', () => { if (this.token) focus(2); }); for (const e of ['pause', 'ended']) this.el.addEventListener(e, () => focus(0));
  }
  load(level, clips) {
    this.level = level;
    for (const f of clips) { const k = `${level}/${f}`; if (this.url[k] === undefined) { this.url[k] = ''; fetch(path(k) + '?v=10').then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { this.url[k] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); }).catch(e => console.warn('audio', k, e)); } }
  }
  start() {                                                 // يُستدعى من لمسة المستخدم
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    if (!this.unlocked) { this.unlocked = true; this.el.src = SILENCE; this.el.play().catch(() => {}); }
    if (this.ctx) return void this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(c.destination); c.resume();
  }
  mute(m) { this.muted = m; this.el.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  chime(notes = [523, 784], vol = .07) {
    if (!this.ctx) return; const c = this.ctx;
    notes.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .09; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .9); o.connect(g).connect(this.out); o.start(t); o.stop(t + 1); });
  }
  async say(name) {
    const token = this.token = {}, k = `${this.level}/${name}`;
    this.el.pause(); this.el.src = this.url[k] || path(k); this.el.muted = this.muted;
    try { await this.el.play(); return token === this.token ? 'on' : null; }
    catch (e) { if (token !== this.token) return null; console.warn('say', name, e.name); return 'blocked'; }
  }
  get time() { return this.el.currentTime; }
  get ended() { return this.el.ended; }
  nudge() { if (this.token && this.el.paused && !this.el.ended) this.el.play().catch(() => {}); }
  hush() { this.token = null; this.el.pause(); }
}
