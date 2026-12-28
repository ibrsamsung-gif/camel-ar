// يقيس تثبيت share/steady.js: ارتجاف المجسم على الشاشة قبل المرشّح وبعده، وتأخره عن الكاميرا. node steady.mjs
import { readFileSync } from 'fs';
const { Steady } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../../share/steady.js', import.meta.url), 'utf8')));
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
const PX = 844 / 2 * 1.6;                                        // بكسل لكل راديان تقريبًا على شاشة آيفون
const CASES = { 'يد شبه ثابتة': t => [.004 * Math.sin(2.1 * t), .006 * Math.sin(3.3 * t)], 'لفّ بطيء': t => [.05 * t, .15 * t], 'لفّ عادي': t => [.25 * Math.sin(t), .6 * Math.sin(1.1 * t)], 'مشي حوله': t => [.8 * t + .015 * Math.sin(12 * t), .3 * t + .008 * Math.sin(12 * t)], 'لفّة ثم توقف': t => [0, .7 * Math.min(Math.max(t - 3, 0), 1)] };
for (const fps of [60, 30]) for (const [n, f] of Object.entries(CASES)) {
  const s = new Steady(), raw = [], out = [];
  for (let i = 0; i < fps * 12; i++) {
    const t = i / fps, [x, a] = f(t), nx = x + .0015 * gauss(), na = a + .0018 * gauss(), r = s.update({ x: nx, y: 1.4, z: 0 }, { x: 0, y: Math.sin(na / 2), z: 0, w: Math.cos(na / 2) }, 1 / fps);
    if (t < 1) continue; const e = (X, A) => (A - a + (X - x) / 2) * PX; raw.push(e(nx, na)); out.push(e(r.position.x, 2 * Math.atan2(r.rotation.y, r.rotation.w)));   // المجسم على بعد مترين
  }
  const shake = v => Math.sqrt(v.slice(1).reduce((q, x, i) => q + (x - v[i]) ** 2, 0) / v.length), lag = v => Math.sqrt(v.reduce((q, x) => q + x * x, 0) / v.length);
  console.log(fps, n, '| ارتجاف بين الإطارات px', shake(raw).toFixed(2), '←', shake(out).toFixed(2), '| خطأ الموضع px', lag(raw).toFixed(2), '←', lag(out).toFixed(2), '| أقصاه', Math.max(...out.map(Math.abs)).toFixed(1));
}
{ // دوران حول محور مائل بسرعة ثابتة بلا تشويش: يجب ألا يتأخر
  const s = new Steady(), ax = [.6, .48, .64]; let e = 0;
  for (let i = 0; i < 240; i++) { const a = i / 60 * .8, q = { x: ax[0] * Math.sin(a / 2), y: ax[1] * Math.sin(a / 2), z: ax[2] * Math.sin(a / 2), w: Math.cos(a / 2) }, r = s.update({ x: a, y: 0, z: 0 }, q, 1 / 60); if (i > 120) e = Math.max(e, 2 * Math.acos(Math.min(1, Math.abs(r.rotation.x * q.x + r.rotation.y * q.y + r.rotation.z * q.z + r.rotation.w * q.w))), Math.abs(r.position.x - a)); }
  console.log('سرعة ثابتة بلا تشويش، أقصى خطأ', e.toFixed(5)); if (e > .001) process.exit(1);
}
