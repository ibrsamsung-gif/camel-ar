// الراوي والأصوات. صوت الجمل وخطواته يأتيان من مكانه في الغرفة
const FILES = ['intro', 'hump', 'eye', 'nose', 'foot', 'mouth', 'body', 'quiz', 'quiz2', 'quiz3', 'win', 'wrong', 'camel_1', 'camel_2', 'camel_step_1', 'camel_step_2'];

export class Sound {
  constructor() { this.buf = {}; this.muted = false; this.now = null; }
  // يجب أن يُستدعى من لمسة المستخدم
  start() {
    if (this.ctx) return this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.connect(c.destination); c.resume();
    this.ready = Promise.all(FILES.map(async f => {
      try { const b = await (await fetch(`assets/audio/${f}.mp3`)).arrayBuffer(); this.buf[f] = await new Promise((ok, no) => c.decodeAudioData(b, ok, no)); } catch (e) { console.warn('audio', f, e); }
    }));
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) d[i] = l = l * .97 + (Math.random() * 2 - 1) * .06;
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .5;
    this.wind = c.createGain(); this.wind.gain.value = 0; s.connect(f).connect(this.wind).connect(this.out); s.start();
  }
  mute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  setWind(v) { this.wind?.gain.setTargetAtTime(v, this.ctx.currentTime, .6); }
  async say(name) {
    this.hush(); if (!this.ctx) return null;
    const token = this.token = {}; await Promise.race([this.ready, new Promise(r => setTimeout(r, 6000))]);
    if (token !== this.token || !this.buf[name]) return null;
    const s = this.ctx.createBufferSource(); s.buffer = this.buf[name]; s.connect(this.out); s.start(); this.now = s; return this.buf[name].duration;
  }
  hush() { this.token = null; try { this.now?.stop(); } catch {} this.now = null; }
  at(name, pos, vol = 1) {
    if (!this.buf[name]) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createPanner();
    s.buffer = this.buf[name]; g.gain.value = vol; p.panningModel = 'HRTF'; p.refDistance = 2; p.rolloffFactor = .8;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    s.connect(g).connect(p).connect(this.out); s.start();
  }
  listen(cam) {
    if (!this.ctx) return; const l = this.ctx.listener, e = cam.matrixWorld.elements, v = [e[12], e[13], e[14]], f = [-e[8], -e[9], -e[10]], u = [e[4], e[5], e[6]];
    if (l.positionX) { ['X', 'Y', 'Z'].forEach((k, i) => { l['position' + k].value = v[i]; l['forward' + k].value = f[i]; l['up' + k].value = u[i]; }); } else { l.setPosition(...v); l.setOrientation(...f, ...u); }
  }
}
