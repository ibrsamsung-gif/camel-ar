// سلاسة العرض: تقيس زمن الإطارات، وتخفف الجودة درجة صغيرة حين يبطؤ الجهاز، وتعيدها إن اتسع الوقت. مشترك بين أقسام الموقع
// const pace = new Pace(level => { ... });   ثم في كل إطار: pace.frame(ms)   وبعد تحميل أو انتقال: pace.rest()
const KEY = 'pace', N = 40;
export class Pace {
  // apply(level): من 0 (أعلى جودة) إلى max. slow: زمن الإطار بالمللي ثانية الذي نعدّه بطيئًا
  constructor(apply, { max = 4, slow = 21 } = {}) {
    Object.assign(this, { apply, max, slow, times: [], last: 0, quiet: 0, good: 0, fell: 0, first: 0, fixed: false });
    let l = 0; try { l = +sessionStorage.getItem(KEY) || 0; } catch { }
    this.level = Math.min(max, l); apply(this.level);
  }
  // يتجاهل ما بعد التحميل والانتقال، فتعثّره لا يدل على سرعة الجهاز
  rest(ms = 1500) { this.quiet = performance.now() + ms; this.times.length = 0; }
  // مشهد أو وضع جديد: نحكم عليه من جديد
  fresh(ms) { this.fixed = false; this.first = this.fell = this.good = 0; this.rest(ms); }
  frame(now) {
    const d = now - this.last; this.last = now; if (this.fixed) return;
    if (d <= 0 || d > 250 || now < this.quiet) { this.times.length = 0; return; }
    if (this.times.push(d) < N) return;
    const s = this.times.sort((a, b) => a - b), mid = s[N >> 1], late = s[Math.floor(N * .8)]; this.times = [];
    if (mid > this.slow || late > this.slow * 1.5) {
      this.good = 0; if (this.rose) { this.rose = false; this.fell++; }
      if (this.level < this.max) { this.first ||= mid; this.set(this.level + (mid > this.slow * 1.9 ? 2 : 1)); }
      // لم ينفع التخفيف: السرعة محدودة من الجهاز نفسه (توفير الطاقة، أو كاميرا بثلاثين إطارًا)، فنعيد الجودة كاملة
      else if (this.first && mid > this.first * .92) { this.fixed = true; this.set(0); }
    } else {
      this.good++; if (this.good > 6) this.rose = false;
      // نجرّب الصعود بعد نحو 12 ثانية من السلاسة، ولا نكرره إن فشل مرتين، كي لا تتذبذب الصورة
      if (this.level && this.fell < 2 && this.good * N * mid > 12000 * (1 + this.fell * 3)) { this.rose = true; this.set(this.level - 1); }
    }
  }
  set(l) { this.level = Math.max(0, Math.min(this.max, l)); this.good = 0; try { sessionStorage.setItem(KEY, this.level); } catch { } this.apply(this.level); this.rest(400); }
}
// دقة الرسم لكل درجة: لا تنزل على الهاتف تحت 1.2 حتى تبقى الصورة حادة
export const sharpness = (level, top = 2) => { const d = Math.min(devicePixelRatio || 1, top); return Math.max(Math.min(d, d > 1.5 ? 1.2 : .8), d * [1, .87, .76, .67, .6][level]); };
