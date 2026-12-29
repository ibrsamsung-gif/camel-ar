// زر التقاط صورة: عدّ تنازلي، ثم معاينة، ثم حفظ أو مشاركة. الصورة تبقى على الهاتف ولا تُرفع إلى أي مكان.
//
// const photo = new Photo({ root, grab, name, title, onCount });
//   root   العنصر الذي تُعرض فوقه الأزرار (نفس عنصر dom-overlay في WebXR)
//   grab   دالة تعيد Promise فيه canvas للصورة، أو null إن منع الجهاز صورة الكاميرا
//   plain  اختياري: حين يحجب المتصفح صورة الكاميرا داخل الواقع المعزز (بعض أجهزة أندرويد)، ينتقل إلى كاميرا الصفحة
//          والمجسم في مكانه نفسه، ويعيد true إن نجح. عندها نلتقط الصورة مباشرة بلا لقطة شاشة
//   name   اسم الملف، title العنوان المكتوب على الصورة، onCount(n) تُستدعى عند كل عدّة
// photo.button زر الالتقاط، ويضعه التطبيق حيث يشاء. photo.close() يغلق المعاينة.
const CSS = `
.ph-btn{display:grid;place-items:center;width:64px;height:64px;min-height:0;padding:0;border-radius:50%;background:#2b1420d9;border:3px solid #fff3df;color:#fff3df;cursor:pointer}
.ph-btn svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}
.ph-n{position:absolute;inset:0;display:grid;place-items:center;font:700 150px/1 Alexandria,sans-serif;color:#fff;text-shadow:0 4px 40px #000a;pointer-events:none;z-index:8}
.ph-msg{position:absolute;inset:auto 20px 40%;margin:auto;width:fit-content;max-width:330px;text-align:center;background:#fff3df;color:#2b1420;padding:14px 18px;border-radius:16px;font-weight:600;z-index:8}
.ph-flash{position:absolute;inset:0;background:#fff;pointer-events:none;z-index:9;animation:ph-f .5s forwards}@keyframes ph-f{to{opacity:0}}
.ph-view{position:absolute;inset:0;z-index:10;background:#2b1420f2;display:grid;grid-template-rows:1fr auto;gap:14px;padding:calc(16px + env(safe-area-inset-top,0px)) 16px calc(16px + env(safe-area-inset-bottom,0px));justify-items:center;pointer-events:auto}
.ph-view img{max-width:100%;max-height:100%;min-height:0;object-fit:contain;align-self:center;border:8px solid #fff3df;border-radius:10px;box-sizing:border-box;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto}
.ph-row{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;width:100%;max-width:440px}
.ph-row button,.ph-row a{font:600 16px/1.2 Alexandria,sans-serif;display:grid;place-items:center;min-height:56px;border:0;border-radius:14px;background:#fff3df24;color:#fff3df;text-decoration:none;cursor:pointer}
.ph-row .ph-main{background:#b8322a;color:#fff}
.ph-hide>*:not(.ph-n):not(.ph-msg){visibility:hidden!important}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
// الكاميرا الخلفية. بعد إغلاق الواقع المعزز يحتاج أندرويد لحظة قبل أن يحررها، فنعيد المحاولة
export async function backCamera() {
  for (let i = 0; ; i++) try { return await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
    catch (e) { if (i > 5 || !/NotReadable|Abort|TrackStart/.test(e.name)) throw e; await wait(500); }
}
const make = (tag, cls, props = {}) => Object.assign(document.createElement(tag), { className: cls }, props);

// يجمع طبقات (فيديو أو canvas) في صورة واحدة بمقاس الشاشة، مع قصّ الزائد من الأطراف
export function compose(layers, w = innerWidth, h = innerHeight) {
  const k = Math.min(devicePixelRatio || 1, 3), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d');
  for (const s of layers) {
    const sw = s.videoWidth || s.width, sh = s.videoHeight || s.height, z = Math.max(c.width / sw, c.height / sh);
    x.drawImage(s, (c.width - sw * z) / 2, (c.height - sh * z) / 2, sw * z, sh * z);
  }
  return c;
}

// أندرويد: داخل إطار WebXR نرسم صورة الكاميرا ثم المشهد في هدف خارجي ونقرأه. background قوام من renderer.xr.getCameraTexture
export function renderOver(THREE, renderer, scene, view, background, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); rt.isXRRenderTarget = true;   // ليخرج بألوان الشاشة نفسها
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: background } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);}' }));
  quad.frustumCulled = false;
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false; cam.matrix.copy(view.matrixWorld); cam.matrixWorld.copy(view.matrixWorld); cam.matrixWorldInverse.copy(view.matrixWorldInverse);
  cam.projectionMatrix.copy(view.projectionMatrix); cam.projectionMatrixInverse.copy(view.projectionMatrixInverse); cam.matrixWorldAutoUpdate = false;
  const old = renderer.getRenderTarget(), xr = renderer.xr.enabled, auto = renderer.autoClear, px = new Uint8Array(w * h * 4);
  try {
    renderer.xr.enabled = false; renderer.setRenderTarget(rt); renderer.autoClear = false; renderer.clear();
    renderer.render(quad, cam);
    // بعض الأجهزة تعطي صورة سوداء بدل الكاميرا: نتركها للطريق الآخر
    const peek = new Uint8Array(64 * 64 * 4); renderer.readRenderTargetPixels(rt, (w >> 1) - 32, (h >> 1) - 32, 64, 64, peek); if (!peek.some((v, i) => i % 4 < 3 && v > 5)) return null;
    renderer.clearDepth(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  } finally { renderer.setRenderTarget(old); renderer.xr.enabled = xr; renderer.autoClear = auto; rt.dispose(); quad.geometry.dispose(); quad.material.dispose(); }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), img = x.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  x.putImageData(img, 0, 0); return c;
}

let blocked = false;
export class Photo {
  constructor({ root, grab, plain = null, name = 'photo', title = '', onCount = () => {} }) {
    Object.assign(this, { root, grab, plain, name, title, onCount, busy: false });
    if (!document.getElementById('ph-css')) document.head.append(Object.assign(make('style', ''), { id: 'ph-css', textContent: CSS }));
    this.button = make('button', 'ph-btn', { type: 'button', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>', onclick: () => this.shoot() });
    this.button.setAttribute('aria-label', 'التقط صورة');
  }
  async shoot() {
    if (this.busy) return; this.busy = true; this.close();
    try {
      // عرفنا من صورة سابقة أن المتصفح يحجب الكاميرا، فننتقل قبل العد
      if (blocked && this.plain) await this.move();
      await this.count(); let pic = await this.take();
      if (!pic && this.plain && !blocked) { blocked = true; if (await this.move()) { await this.count(); pic = await this.take(); } }
      if (!pic) return await this.byHand();
      const flash = make('div', 'ph-flash'); this.root.append(flash); setTimeout(() => flash.remove(), 600);
      this.stamp(pic); this.show(await new Promise((ok, no) => pic.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', .92)));
    } catch (e) { console.error(e); await this.byHand(); } finally { this.root.querySelector('.ph-n')?.remove(); this.busy = false; }
  }
  async count() {
    const n = make('div', 'ph-n'); this.root.append(n);
    for (let i = 3; i > 0; i--) { n.textContent = i; this.onCount(i); await wait(800); }
    n.remove();
  }
  // صورة الكاميرا قد تغيب عن إطار وتحضر في الذي يليه، فنحاول نحو ثانية قبل أن نحكم
  async take() {
    for (const end = performance.now() + 1200; ;) { let c = null; try { c = await Promise.race([this.grab(), wait(4000)]); } catch (e) { console.warn('photo', e); } if (c || performance.now() > end) return c; }
  }
  async move() {
    const m = make('div', 'ph-msg', { textContent: 'نفتح كاميرا الصور…' }); this.root.append(m);
    try { return await this.plain(); } catch (e) { console.warn('photo', e); return false; } finally { m.remove(); }
  }
  // لا يتيح الجهاز صورة الكاميرا للصفحة: نخفي الأزرار ليلتقط المستخدم صورة للشاشة
  async byHand() {
    const m = make('div', 'ph-msg', { textContent: 'سنخفي الأزرار الآن. التقط صورة للشاشة بزرّي هاتفك.' }); this.root.append(m);
    await wait(3000); m.remove(); this.root.classList.add('ph-hide'); await wait(7000); this.root.classList.remove('ph-hide');
  }
  stamp(c) {
    if (!this.title) return; const x = c.getContext('2d'), s = Math.round(c.width * .05);
    x.font = `700 ${s}px Ruqaa, Alexandria, sans-serif`; x.textAlign = 'center'; x.direction = 'rtl'; x.fillStyle = '#fff3df'; x.shadowColor = '#000b'; x.shadowBlur = s * .5; x.fillText(this.title, c.width / 2, c.height - s);
  }
  show(blob) {
    const url = URL.createObjectURL(blob), file = new File([blob], `${this.name}.jpg`, { type: 'image/jpeg' });
    const v = this.view = make('div', 'ph-view'), row = make('div', 'ph-row'); v.url = url;
    const share = navigator.canShare?.({ files: [file] }), ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const send = () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') console.warn(e); });
    // على آيفون يُحفظ الملف في «الصور» من نافذة المشاركة. وعلى غيره ينزل مباشرة
    if (share && ios) row.append(make('button', 'ph-main', { textContent: 'حفظ أو مشاركة', onclick: send }));
    else { row.append(make('a', 'ph-main', { textContent: 'حفظ الصورة', href: url, download: file.name })); if (share) row.append(make('button', '', { textContent: 'مشاركة', onclick: send })); }
    row.append(make('button', '', { textContent: 'صورة أخرى', onclick: () => this.shoot() }), make('button', '', { textContent: 'رجوع', onclick: () => this.close() }));
    v.append(make('img', '', { src: url, alt: 'صورتك' }), row); this.root.append(v);
    for (const b of row.children) b.addEventListener('beforexrselect', e => e.preventDefault()); v.addEventListener('beforexrselect', e => e.preventDefault());
  }
  close() { if (!this.view) return; const u = this.view.url; this.view.remove(); this.view = null; setTimeout(() => URL.revokeObjectURL(u), 60000); }
}
