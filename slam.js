// تتبّع المشي في متصفح آيفون، وهو لا يدعم WebXR: محرّك 8th Wall (رخصته في vendor/xr8/LICENSE)
import { Steady } from './share/steady.js?v=30';
const EYE = 1.4;                                           // ارتفاع الهاتف المفترض عن الأرض، ومنه يُحسب الحجم
let ready = null;

export function preload() {
  return ready ??= new Promise((ok, no) => {
    addEventListener('xrloaded', async () => { try { await window.XR8.loadChunk('slam'); ok(window.XR8); } catch (e) { no(e); } }, { once: true });
    const s = document.createElement('script'); s.src = 'vendor/xr8/xr.js'; s.async = true; s.onerror = () => no(new Error('xr8 load')); document.head.append(s);
  });
}
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('xr8 timeout')), ms))]);

// يعرض الكاميرا على canvas، ويستدعي pose بموضع الهاتف ثم draw في كل إطار
export async function run(canvas, { pose, draw, lost }) {
  const XR8 = await within(preload(), 25000), C = XR8.XrController;
  const fit = () => {
    const r = Math.min(devicePixelRatio, 2); canvas.width = Math.round(innerWidth * r); canvas.height = Math.round(innerHeight * r);
    C.updateCameraProjectionMatrix({ origin: { x: 0, y: EYE, z: 0 }, facing: { w: 1, x: 0, y: 0, z: 0 }, cam: { pixelRectWidth: canvas.width, pixelRectHeight: canvas.height, nearClipPlane: .05, farClipPlane: 400 } });
  };
  let live = false, w = innerWidth, at = 0; const steady = new Steady(), recenter = () => { steady.reset(); C.recenter(); };
  const send = r => { const now = performance.now(), dt = (now - at) / 1000; at = now; pose({ ...r, ...steady.update(r.position, r.rotation, dt, r.trackingStatus === 'NORMAL') }); };
  const onResize = () => { fit(); if (innerWidth !== w) { w = innerWidth; recenter(); } };
  const stop = () => { removeEventListener('resize', onResize); try { XR8.stop(); } catch {} XR8.clearCameraPipelineModules(); };
  try {
    await within(new Promise((ok, no) => {
      C.configure({ scale: 'responsive' });
      XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), C.pipelineModule(), {
        name: 'camel',
        onStart: fit,
        onCameraStatusChange: ({ status }) => { if (status === 'failed') no(Object.assign(new Error('camera'), { name: 'NotAllowedError' })); },
        onException: e => { console.error(e); live ? lost(e) : no(e); },
        onUpdate: ({ processCpuResult: { reality: r } }) => { if (r?.rotation && Number.isFinite(r.intrinsics[0])) { send(r); if (!live) { live = true; ok(); } } },
        onRender: () => { if (live) draw(); },
      }]);
      addEventListener('resize', onResize);
      XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().ANY });
    }), 30000);
  } catch (e) { stop(); throw e; }
  return { stop, recenter };
}
