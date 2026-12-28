// يشغّل صفحة الكواكب في Chrome، ويوقف حلقة الرسم، ويتقدم بالزمن يدويًا بالدالة run
const { chromium } = require('playwright-core');
module.exports = async (fn, { w = 390, h = 844, dpr = 1.5, init } = {}) => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 600))); p.on('pageerror', e => console.log('ERR', e.message)); p.on('requestfailed', r => !/blob:|data:/.test(r.url()) && console.log('FAIL', r.url())); p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url()));
  if (init) await p.addInitScript(init);
  await p.goto('http://127.0.0.1:8102/planets/?test'); await p.waitForFunction('window.app', null, { timeout: 45000 }).catch(() => console.log('no app'));
  await p.evaluate(() => { const a = window.app; a.renderer.setAnimationLoop(null); a.T = 5; const r = a.renderer.render.bind(a.renderer); a.renderer.render = (s, c) => { if (!a.skip) r(s, c); }; a.run = s => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) { a.skip = i < n - 1; a.T += 1 / 30; a.step(1 / 30, a.T); } a.skip = false; }; });
  try { await fn(p); } finally { await b.close(); }
};
