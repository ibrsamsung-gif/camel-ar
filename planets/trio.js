// تجربة الأرض والقمر والشمس: الطالب يحرّك الجرم، والدائرة تعرض ما يراه من يقف على الأرض
import * as THREE from 'three';
const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, wrap = a => ((a % TAU) + TAU) % TAU;
// المواضع بالمتر قبل تكبير المجموعة. الأحجام والمسافات للتوضيح، أما نسبة القمر إلى الأرض فصحيحة
export const TRIO = { sun: { x: -.9, r: .16 }, earth: { x: .1, r: .11 }, moon: { d: .32, r: .03 }, incline: 29 * Math.PI / 180, place: { lat: 32, lon: 35 } };
const UMBRA = .68, PENUMBRA = 1.25, SPOT = 2.1;            // حدود ظل الأرض عند القمر، وظل القمر على الأرض، بنصف قطر الجسم الحاجب
export const EDGES = { earth: [.75, SPOT], moon: [UMBRA, PENUMBRA] };
export const STAGES = { day: 'الليل والنهار', phases: 'أطوار القمر', solar: 'كسوف الشمس', lunar: 'خسوف القمر' };
const START = { day: { hour: 9 }, phases: { moon: .9 }, solar: { moon: TAU - .42, hour: 11 }, lunar: { moon: Math.PI - .55 } };
const PHASES = ['المحاق', 'هلال متزايد', 'التربيع الأول', 'أحدب متزايد', 'البدر', 'أحدب متناقص', 'التربيع الأخير', 'هلال متناقص'];
const TASKS = { kids: [['hour', s => s.sun < -.12, 'day'], ['moon', s => s.full, 'phases'], ['moon', s => s.solar > .35, 'solar']], school: [['moon', s => Math.abs(s.phase - Math.PI / 2) < .16, 'phases'], ['moon', s => s.solar > .35, 'solar'], ['moon', s => s.full && s.lunar === 0 && s.settled, 'lunar']] };

export class Trio {
  constructor(space, ui) {
    this.space = space; this.ui = ui; this.stage = 'day'; this.moon = .9; this.hour = 9; this.tilt = this.tiltTo = 0; this.cones = 0; this.task = null; this.hold = 0; this.drawn = '';
    this.c = ui.eye.getContext('2d', { willReadFrequently: true });
    ui.move.oninput = () => { const k = ui.move.value / 1000; this.set(this.lever === 'hour' ? k * 24 : k * TAU - this.mid); };
    ui.tilt.onclick = () => { this.tiltTo = this.tiltTo ? 0 : 1; this.sync(); if (this.tiltTo && !this.task) ui.tell('t_tilt'); };

  }
  get mid() { return this.stage === 'solar' ? Math.PI : 0; }                     // في الكسوف يقع المحاق وسط المنزلق لا على طرفه
  get lever() { return this.task ? TASKS[this.ui.level()][this.task.i]?.[0] || 'moon' : this.stage === 'day' ? 'hour' : 'moon'; }
  build() {
    // العلامة على الأرض، ومخروطا الظل
    const { lat, lon } = TRIO.place, a = lat * Math.PI / 180, o = lon * Math.PI / 180, n = new THREE.Vector3(Math.cos(o) * Math.cos(a), Math.sin(a), -Math.sin(o) * Math.cos(a)), earth = this.space.bodies.earth;
    this.pin = new THREE.Group(); const red = new THREE.MeshBasicMaterial({ color: 0xff4a36, toneMapped: false }), head = new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 14), red), leg = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .16, 8), red); leg.position.y = .08; head.position.y = .19; this.pin.add(head, leg);
    this.pin.position.copy(n); this.pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); earth.ball.add(this.pin); this.normal = n;
    const cone = (r, len, end) => { const g = new THREE.CylinderGeometry(end, r, len, 48, 1, true).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x5d74c4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.renderOrder = -1; this.space.sys.add(m); return m; };
    this.shadeE = cone(TRIO.earth.r, .75, .035); this.shadeM = cone(TRIO.moon.r, TRIO.moon.d - TRIO.earth.r * 1.02, .012);
  }
  // صورة وجه القمر كما نراه من الأرض، إسقاطًا من الخريطة
  face(img) {
    this.build();
    const w = 512, h = 256, k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, N = this.ui.eye.width; this.lit = new Float32Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i + .5 - N / 2) / (N * .44), v = (N / 2 - j - .5) / (N * .44), q = u * u + v * v; if (q > 1) continue; const z = Math.sqrt(1 - q), lon = Math.atan2(u, z), lat = Math.asin(v), p = ((clamp(Math.round((.5 - lat / Math.PI) * h), 0, h - 1)) * w + clamp(Math.round((.5 + lon / TAU) * w), 0, w - 1)) * 4; this.lit.set([d[p], u, v, z], (j * N + i) * 4); }
  }
  open(stage) { this.task = null; this.go(stage); this.ui.tell('t_' + stage); }
  go(stage) { this.stage = stage; Object.assign(this, START[stage]); this.tiltTo = 0; this.ui.turn(); this.sync(); }
  challenge() { this.task = { i: 0, wait: 0 }; this.next(); }
  next() { const t = TASKS[this.ui.level()][this.task.i]; this.go(t[2]); if (t[2] === 'day') this.hour = 12; else this.moon = t[2] === 'phases' ? 5.2 : t[2] === 'solar' ? 2 : 1; this.sync(); this.hold = 0; this.ui.tell('t_' + (this.task.i + 1)); }
  set(v) { if (this.lever === 'hour') this.hour = ((v % 24) + 24) % 24; else this.moon = wrap(v); this.sync(); }
  sync() { const u = this.ui; u.move.value = Math.round((this.lever === 'hour' ? this.hour / 24 : wrap(this.moon + this.mid) / TAU) * 1000); u.move.setAttribute('aria-label', this.lever === 'hour' ? 'أدر الأرض' : 'حرّك القمر'); u.tilt.hidden = this.stage === 'day' || this.stage === 'phases'; u.tilt.setAttribute('aria-pressed', !!this.tiltTo); u.dock(); }
  // moon: الطور من المحاق، بالزاوية. موضعه حول الأرض من جهة الشمس
  moonAt(out, phase = this.moon) { const a = phase + Math.PI, i = TRIO.incline * this.tilt, c = Math.cos(a) * TRIO.moon.d; return out.set(TRIO.earth.x + c * Math.cos(i), -c * Math.sin(i), -Math.sin(a) * TRIO.moon.d); }
  get spin() { return (this.hour - 12) / 24 * TAU + Math.PI - TRIO.place.lon * Math.PI / 180; }
  state() {
    const p = this.moonAt(new THREE.Vector3()), q = Math.hypot(p.y, p.z), near = p.x < TRIO.earth.x, r = TRIO.moon.r, R = TRIO.earth.r, sep = near ? 2 * Math.max(0, (q - .014) / (r * SPOT - .014)) : 9;
    const sun = this.space.bodies.earth.ball.localToWorld(this.normal.clone()).sub(this.space.bodies.earth.world).normalize().dot(this.light);
    return { p, q, phase: this.moon, sun, sep, solar: near ? clamp(1 - sep / 2, 0, 1) : 0, touch: near && q < R + r, lunar: near ? 0 : clamp((R * UMBRA + r - q) / (2 * r), 0, 1), full: Math.abs(this.moon - Math.PI) < .22, settled: Math.abs(this.tilt - this.tiltTo) < .03 };
  }
  update(dt, on) {
    const s = this.space, D = THREE.MathUtils.damp; this.pin.visible = on && (this.stage === 'day'); this.tilt = D(this.tilt, this.tiltTo, 4, dt);
    const show = on && s.k >= 1 && (this.stage === 'solar' || this.stage === 'lunar'); this.cones = D(this.cones, show ? 1 : 0, 5, dt); this.shadeE.visible = this.shadeM.visible = this.cones > .02;
    this.light = new THREE.Vector3(-1, 0, 0).applyQuaternion(s.sys.quaternion); if (!on) return;
    if (this.stage !== 'day') this.hour = (this.hour + dt * .25) % 24;
    this.shadeE.position.set(TRIO.earth.x, 0, 0); this.moonAt(this.shadeM.position); this.shadeE.material.opacity = this.cones * .2; this.shadeM.material.opacity = this.cones * (this.shadeM.position.x < TRIO.earth.x ? .13 : .05);
    const t = this.state(); this.report(t);
    if (this.task && !this.task.done) {
      this.hold = TASKS[this.ui.level()][this.task.i][1](t) ? this.hold + dt : 0;
      if (this.hold > .9) { this.task.done = true; this.ui.cheer(); setTimeout(() => { if (!this.task) return; this.task.done = false; if (++this.task.i < 3) this.next(); else { this.task = null; this.ui.tell('t_win'); this.sync(); } }, 1900); }
    }
  }
  report(t) {
    const kids = this.ui.level() === 'kids', day = Math.round(this.moon / TAU * 29.5), i = Math.round(this.moon / (TAU / 8)) % 8, off = Math.abs(this.moon / (TAU / 8) - Math.round(this.moon / (TAU / 8)));
    const name = i % 2 === 0 && off > .32 ? PHASES[Math.floor(this.moon / (TAU / 8)) + (Math.floor(this.moon / (TAU / 8)) % 2 ? 0 : 1)] : PHASES[i]; let a, b;
    if (this.stage === 'day') { const h = Math.floor(this.hour), m = Math.floor((this.hour % 1) * 6) * 10; a = t.sun > .1 ? 'نهار عند العلامة' : t.sun < -.1 ? 'ليل عند العلامة' : this.hour < 12 ? 'شروق الشمس' : 'غروب الشمس'; b = kids ? 'أدر الأرض' : `الساعة نحو ${h}:${String(m).padStart(2, '0')}`; }
    else if (this.stage === 'solar') { a = t.sep <= .001 ? 'كسوف كلي' : t.sep < 2 ? 'كسوف جزئي' : t.touch ? 'الظل على الطرف' : t.full ? 'القمر خلف الأرض' : this.tilt > .5 && Math.cos(this.moon) > .95 ? 'الظل يخطئ الأرض' : 'لا كسوف'; b = 'كما نرى الشمس من الأرض'; }
    else if (this.stage === 'lunar') { a = t.lunar >= 1 ? 'خسوف كلي' : t.lunar > 0 ? 'خسوف جزئي' : t.full ? 'بدر بلا خسوف' : name; b = 'كما نرى القمر من الأرض'; }
    else { a = name; b = kids ? 'كما نرى القمر من الأرض' : `اليوم ${day} من 29.5 · كما يُرى من الأرض`; }
    if (this.ui.state.textContent !== a) this.ui.state.textContent = a; if (this.ui.sub.textContent !== b) this.ui.sub.textContent = b;
    const key = [this.stage, this.stage === 'day' ? t.sun.toFixed(2) + (this.hour < 12) : this.moon.toFixed(3), this.tilt.toFixed(2)].join(); if (key !== this.drawn) { this.drawn = key; this.draw(t); }
  }
  draw(t) {
    const c = this.c, N = this.ui.eye.width, h = N / 2; c.clearRect(0, 0, N, N);
    if (this.stage === 'day') {                             // السماء فوق العلامة
      const k = smooth(t.sun, -.15, .25), dusk = Math.max(0, 1 - Math.abs(t.sun) / .3), g = c.createLinearGradient(0, 0, 0, N), mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * k)); c.save(); c.beginPath(); c.arc(h, h, h, 0, TAU); c.clip();
      g.addColorStop(0, `rgb(${mix([10, 12, 34], [70, 148, 226])})`); g.addColorStop(.72, `rgb(${mix([28, 24, 58], [176, 217, 245]).map((v, i) => Math.round(v + ([255, 140, 70][i] - v) * dusk * .8))})`); c.fillStyle = g; c.fillRect(0, 0, N, N);
      if (k < .5) { c.fillStyle = `rgba(255,243,223,${1 - k * 2})`; for (let i = 0; i < 26; i++) { const x = (i * 67.3) % N, y = (i * 41.7) % (N * .66), r = .6 + i % 3 * .5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }
      const x = h + Math.cos(this.hour / 24 * TAU + Math.PI / 2) * -h * .72 * -1, y = N * .74 - t.sun * N * .72; c.fillStyle = '#ffd27a'; c.shadowColor = '#ffb347'; c.shadowBlur = 18; c.beginPath(); c.arc(x, y, N * .085, 0, TAU); c.fill(); c.shadowBlur = 0; c.fillStyle = k > .5 ? '#3d6b4a' : '#14202a'; c.beginPath(); c.ellipse(h, N * 1.02, N * .75, N * .27, 0, 0, TAU); c.fill(); c.restore(); return;
    }
    if (this.stage === 'solar') {
      const R = N * .27, out = t.sep >= 2, dark = t.solar; c.fillStyle = dark > .99 ? '#0a0d22' : `rgb(${[62, 122, 190].map(v => Math.round(v * (1 - dark * .7)))})`; c.beginPath(); c.arc(h, h, h, 0, TAU); c.fill(); c.save(); c.clip();
      const g = c.createRadialGradient(h, h, R * .9, h, h, R * 1.75); g.addColorStop(0, dark > .99 ? '#fff6e8e0' : '#ffd98a90'); g.addColorStop(1, '#fff6e800'); c.fillStyle = g; c.fillRect(0, 0, N, N); c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(h, h, R, 0, TAU); c.fill();
      if (!out) { const side = this.moon > Math.PI ? 1 : -1, l = Math.hypot(t.p.y, t.p.z) || 1; c.fillStyle = dark > .99 ? '#05060f' : '#1b2a4a'; c.beginPath(); c.arc(h + side * Math.abs(t.p.z) / l * t.sep * R, h - t.p.y / l * t.sep * R, R * 1.04, 0, TAU); c.fill(); }
      c.restore(); return;
    }
    const im = c.createImageData(N, N), o = im.data, L = this.lit, sx = Math.sin(this.moon), sz = -Math.cos(this.moon), r = TRIO.moon.r, R = TRIO.earth.r, back = t.p.x > TRIO.earth.x; if (!L) return;
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = i / N | 0, e = Math.hypot(x + .5 - h, y + .5 - h); o.set([10, 12, 30, 255 * clamp(h - e, 0, 1)], i * 4); const m = L[i * 4]; if (!m) continue;
      const u = L[i * 4 + 1], v = L[i * 4 + 2], z = L[i * 4 + 3]; let lum = clamp((u * sx + z * sz) * 5, 0, 1), red = 0;
      if (back) { const q = Math.hypot(t.p.y + v * r, t.p.z + u * r); red = 1 - smooth(q, R * UMBRA * .94, R * UMBRA * 1.04); lum *= .55 + .45 * smooth(q, R * UMBRA, R * PENUMBRA); }
      const w = m * 1.25 * lum, k = 1 - red; o[i * 4] = 10 + w * k + m * .62 * red * lum; o[i * 4 + 1] = 12 + w * .97 * k + m * .2 * red * lum; o[i * 4 + 2] = 20 + w * .9 * k + m * .1 * red * lum;
    }
    c.putImageData(im, 0, 0);
  }
  // سحب القمر بالإصبع: أقرب نقطة من مداره إلى موضع اللمس
  drag(px, py, camera) {
    const v = new THREE.Vector3(); let best = 1e9, at = this.moon; for (let i = -60; i <= 60; i++) { const a = this.moon + i * .012; this.moonAt(v, a).applyMatrix4(this.space.sys.matrixWorld).project(camera); const d = Math.hypot((v.x + 1) / 2 * innerWidth - px, (1 - v.y) / 2 * innerHeight - py) + Math.abs(i) * .05; if (d < best) { best = d; at = a; } } this.moon = wrap(at); this.sync();
  }
}
