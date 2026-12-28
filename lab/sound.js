// الراوي في share/voice.js. والمؤثرات: نغمات مولّدة هنا، بلا ملفات.
import { Voice } from '../share/voice.js?v=30';
export class Sound extends Voice {
  constructor() {
    super(); try { this.muted = localStorage.getItem('muted') === '1'; } catch {}
    this.url = {};
    // تخفت الخلفية (share/ambient.js) ما دام الراوي يتكلم
    this.onvoice = on => dispatchEvent(new CustomEvent('sound-focus', { detail: { level: on ? 2 : 0 } }));
  }
  // dir: مجلد المقاطع، مثل chemistry/audio/water/kids
  load(dir, clips, v) {
    this.dir = dir; this.v = v;
    for (const f of clips) { const k = `${dir}/${f}`; if (this.url[k] === undefined) { this.url[k] = ''; fetch(`${k}.mp3?v=${v}`).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { this.url[k] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); }).catch(e => { delete this.url[k]; console.warn('audio', k, e); }); } }
  }
  start() {                                                 // يُستدعى من لمسة المستخدم
    this.prime(); if (this.ctx) return void this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(c.destination); c.resume();
  }
  mute(m) { this.muted = m; this.el.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  tone(f, { at = 0, len = .9, vol = .07, to = f, type = 'sine' } = {}) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + .1);
  }
  chime(notes = [523, 784], vol = .07) { notes.forEach((f, i) => this.tone(f, { at: i * .09, vol })); }
  say(name) { const k = `${this.dir}/${name}`; return this.speak(this.url[k] || `${k}.mp3?v=${this.v}`); }
}
