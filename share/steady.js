// يثبّت موضع الهاتف القادم من محرّك التتبّع على آيفون: قراءاته ترتجف قليلًا في كل إطار فيرتجف المجسم معها.
// نتوقع الموضع من سرعة الهاتف ثم نصحّحه بالقراءة: تنعيم قوي حين تكاد اليد تثبت، ويخفّ كلما أسرعت، فلا يتأخر المجسم عن صورة الكاميرا.
// القياس: tools/tests/steady.mjs
const rate = (hz, dt) => 1 - Math.exp(-2 * Math.PI * hz * dt);
const CALM = 1.1, WEAK = .6, MOVE = 14, TURN = 10, SPEED = 1.6;   // هرتز عند السكون، وعند ضعف التتبع، وزيادته لكل م/ث ولكل راديان/ث، وتنعيم السرعة نفسها

export class Steady {
  constructor() { this.reset(); }
  reset() { this.p = this.q = null; }
  // p: {x,y,z}، q: {x,y,z,w}، dt بالثواني، ok: التتبع سليم. يعيد الموضع المثبّت
  update(p, q, dt, ok = true) {
    // بداية، أو قفزة: المحرّك صحّح موضعه
    if (!this.p || dt > .5 || Math.hypot(p.x - this.p.x, p.y - this.p.y, p.z - this.p.z) > .4) { this.p = { ...xyz(p) }; this.q = { ...xyz(q), w: q.w }; this.was = { ...this.p }; this.wasQ = { ...this.q }; this.v = [0, 0, 0]; this.w = [0, 0, 0]; return { position: this.p, rotation: this.q }; }
    dt = Math.max(dt, .004); const a = this.p, b = this.q, k = rate(SPEED, dt), base = ok ? CALM : WEAK;
    // السرعة بإشارتها، فيلغي الارتجاف بعضه بعضًا وتبقى الحركة الحقيقية
    ['x', 'y', 'z'].forEach((c, i) => { this.v[i] += k * ((p[c] - this.was[c]) / dt - this.v[i]); });
    const o = this.wasQ, s = dot(o, q) < 0 ? -1 : 1, r = [o.w * q.x - o.x * q.w - o.y * q.z + o.z * q.y, o.w * q.y - o.y * q.w - o.z * q.x + o.x * q.z, o.w * q.z - o.z * q.w - o.x * q.y + o.y * q.x];
    r.forEach((x, i) => { this.w[i] += k * (2 * s * x / dt - this.w[i]); });
    const live = Math.min(1, Math.hypot(...this.v) / .05), spin = Math.min(1, Math.hypot(...this.w) / .06);   // لا نتوقع حركة من ارتجاف
    ['x', 'y', 'z'].forEach((c, i) => { a[c] += this.v[i] * dt * live; }); const [i, j, l] = this.w.map(x => x * dt * spin / 2), t = { ...b };
    b.x = t.x + t.w * i + t.y * l - t.z * j; b.y = t.y + t.w * j + t.z * i - t.x * l; b.z = t.z + t.w * l + t.x * j - t.y * i; b.w = t.w - t.x * i - t.y * j - t.z * l;
    const far = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z), turn = 2 * Math.acos(Math.min(1, Math.abs(dot(b, q))));
    const kp = rate(base + MOVE * Math.hypot(...this.v) + 400 * Math.max(0, far - .012), dt), kq = rate(base + TURN * Math.hypot(...this.w) + 700 * Math.max(0, turn - .009), dt);
    for (const c of ['x', 'y', 'z']) a[c] += kp * (p[c] - a[c]);
    const g = dot(b, q) < 0 ? -1 : 1; let n = 0; for (const c of ['x', 'y', 'z', 'w']) { b[c] += kq * (g * q[c] - b[c]); n += b[c] * b[c]; } n = Math.sqrt(n); for (const c in b) b[c] /= n;
    this.was = xyz(p); this.wasQ = { ...xyz(q), w: q.w };
    return { position: a, rotation: b };
  }
}
const xyz = v => ({ x: v.x, y: v.y, z: v.z }), dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
