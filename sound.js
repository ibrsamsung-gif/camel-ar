// الراوي: عنصر <audio> واحد، لأن iOS يكتم Web Audio حين يكون الهاتف على الصامت ولا يكتم هذا العنصر.
// صوت الحيوان وخطواته: Web Audio، ليأتي من مكانه في الغرفة.
const path = (id, f) => `animals/${id}/audio/${f}.mp3?v=23`;
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==';

export class Sound {
  constructor() {
    this.buf = {}; this.muted = false; this.url = {}; this.token = null; this.calls = new Set();
    this.el = new Audio(); this.el.preload = 'auto'; this.el.setAttribute('playsinline', '');
  }
  // لكل فئة صوتها. نحمّل المقاطع مسبقًا ليبدأ الراوي فور اللمس
  load(level, id, clips) {
    this.level = level;
    if (this.id !== id) { this.id = id; for (const k in this.url) if (this.url[k]) URL.revokeObjectURL(this.url[k]); this.url = {}; }
    const url = this.url;
    for (const f of clips) { const k = `${level}/${f}`; if (url[k] === undefined) { url[k] = ''; fetch(path(id, k)).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { if (url === this.url) url[k] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); }).catch(e => console.warn('audio', k, e)); } }
  }
  get on() { return this.ctx?.state === 'running'; }
  // أصوات الحيوان نفسه. تُحمّل فور اختياره لتكون جاهزة عند أول لمسة، وصوت السابق يسكت
  effects(id, { call = [], step = [] }) { this.fx = { id, names: [...call, ...step] }; this.buf = {}; this.fxReady = false; for (const c of this.calls) c.stop(); this.wake(); this.fetchFx(); }
  fetchFx() {
    const { id, names } = this.fx || { names: [] }, buf = this.buf; if (!this.ctx) return;
    Promise.all(names.map(f => fetch(path(id, f)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(d => { buf[f] = d; }).catch(e => console.warn('audio', f, e)))).then(() => { if (buf === this.buf) this.fxReady = true; });
  }
  // يجب أن يُستدعى من لمسة المستخدم
  start() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    if (!this.unlocked && !this.token) { this.el.src = SILENCE; this.el.play().then(() => { this.unlocked = true; }).catch(() => {}); }
    this.wake();
  }
  // قبل أول لمسة يبقى Web Audio متوقفًا في معظم المتصفحات، ويعمل فورًا إن سمح المتصفح، كالقادم من الصفحة الرئيسية
  wake() {
    if (this.ctx) { if (!this.on) this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 1; c.resume().catch(() => {});
    this.fx2 = c.createGain(); this.fx2.connect(this.out);                    // أصوات الحيوان تنخفض تحت الراوي
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) d[i] = l = l * .97 + (Math.random() * 2 - 1) * .06;
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .5;
    this.wind = c.createGain(); this.wind.gain.value = 0; s.connect(f).connect(this.wind).connect(this.out); s.start();
  }
  mute(m) { this.muted = m; this.el.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  duck(on) { if (on !== this.low && this.fx2) { this.low = on; this.fx2.gain.setTargetAtTime(on ? .22 : 1, this.ctx.currentTime, on ? .12 : .5); } }
  // تجميد كل الأصوات حين يضيع تتبّع المكان، ثم متابعتها من الموضع نفسه
  freeze(on) { if (on) { this.el.pause(); this.ctx?.suspend(); } else { this.ctx?.resume(); this.nudge(); } }
  setWind(v) { this.wind?.gain.setTargetAtTime(v, this.ctx.currentTime, .6); }
  // يعيد 'on' إن بدأ الصوت فعلًا، و'blocked' إن منعه المتصفح، وnull إن حلّ محله مقطع آخر
  async say(name) {
    const token = this.token = {};
    this.el.pause(); this.el.src = this.url[`${this.level}/${name}`] || path(this.id, `${this.level}/${name}`); this.el.muted = this.muted;
    try { await this.el.play(); return token === this.token ? 'on' : null; }
    catch (e) { if (token !== this.token) return null; console.warn('say', name, e.name); return 'blocked'; }
  }
  get time() { return this.el.currentTime; }
  get ended() { return this.el.ended; }
  // iOS قد يوقف الراوي عند تشغيل فيديو الكاميرا أو بعد مكالمة
  nudge() { if (this.token && this.el.paused && !this.el.ended) this.el.play().catch(() => {}); }
  hush() { this.token = null; this.el.pause(); }
  // near: بلا خفوت مع البعد، لشاشة البداية حيث الكاميرا بعيدة
  at(name, pos, vol = 1, near = false) {
    if (!this.buf[name]) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createPanner();
    s.buffer = this.buf[name]; g.gain.value = vol; p.panningModel = 'HRTF'; p.refDistance = 2; p.rolloffFactor = near ? 0 : .8;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    s.connect(g).connect(p).connect(this.fx2); s.start();
    if (/^call/.test(name)) { const c = { stop: () => { g.gain.setTargetAtTime(0, this.ctx.currentTime, .08); s.stop(this.ctx.currentTime + .4); } }; this.calls.add(c); s.onended = () => this.calls.delete(c); }
  }
  listen(cam) {
    if (!this.ctx) return; const l = this.ctx.listener, e = cam.matrixWorld.elements, v = [e[12], e[13], e[14]], f = [-e[8], -e[9], -e[10]], u = [e[4], e[5], e[6]];
    if (l.positionX) { ['X', 'Y', 'Z'].forEach((k, i) => { l['position' + k].value = v[i]; l['forward' + k].value = f[i]; l['up' + k].value = u[i]; }); } else { l.setPosition(...v); l.setOrientation(...f, ...u); }
  }
}
