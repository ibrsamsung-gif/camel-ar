// يبدأ العرض ثلاثي الأبعاد، أو النسخة المصورة إن كان الجهاز لا يدعم WebGL 2 أو تعذّر تشغيله. ‎?flat‎ تفتح المصورة للتجربة
const can = () => { try { const c = document.createElement('canvas').getContext('webgl2'); c?.getExtension('WEBGL_lose_context')?.loseContext(); return !!c; } catch { return false; } };
const flat = () => import('./flat.js?v=25').then(m => m.start());
if (/[?&]flat\b/.test(location.search) || !can()) flat();
else import('./app.js?v=25').catch(e => { console.error(e); return flat(); });
