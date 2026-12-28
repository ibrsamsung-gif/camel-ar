// الراوي في share/voice.js. والمؤثرات: نغمات مولّدة هنا، بلا ملفات.
import { Voice } from '../share/voice.js?v=26';
const path = f => `planets/audio/${f}.mp3`;
export class Sound extends Voice {
  constructor() {
    super(); try { this.muted = localStorage.getItem('muted') === '1'; } catch {}
    this.url = {};
    // تخفت الخلفية (share/ambient.js) ما دام الراوي يتكلم
    this.onvoice = on => dispatchEvent(new CustomEvent('sound-focus', { detail: { level: on ? 2 : 0 } }));
  }
  load(level, clips) {
    this.level = level;
    for (const f of clips) { const k = `${level}/${f}`; if (this.url[k] === undefined) { this.url[k] = ''; fetch(path(k) + '?v=11').then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { this.url[k] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); }).catch(e => console.warn('audio', k, e)); } }
  }
  start() {                                                 // يُستدعى من لمسة المستخدم
    this.prime(); if (this.ctx) return void this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(c.destination); c.resume();
  }
  mute(m) { this.muted = m; this.el.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  chime(notes = [523, 784], vol = .07) {
    if (!this.ctx) return; const c = this.ctx;
    notes.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .09; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .9); o.connect(g).connect(this.out); o.start(t); o.stop(t + 1); });
  }
  say(name) { const k = `${this.level}/${name}`; return this.speak(this.url[k] || path(k)); }
}
