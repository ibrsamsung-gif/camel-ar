// يفحص قدرة المتصفح أولًا: العرض الثلاثي يحتاج إلى WebGL 2، ومن دونه يُفتح العرض المبسّط
const gl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const flat = why => import('./flat.js?v=10').then(m => m.start(why));
if (new URLSearchParams(location.search).has('flat') || !gl()) flat('webgl');
else import('./app.js?v=10').catch(e => { console.error(e); flat('load'); });
