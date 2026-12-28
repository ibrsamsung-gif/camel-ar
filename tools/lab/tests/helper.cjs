// يشغّل صفحة الكيمياء أو الأحياء في Chrome، ويوقف حلقة الرسم، ويتقدم بالزمن يدويًا بالدالة run
const { chromium } = require('playwright-core');
module.exports = async (page, fn, { w = 390, h = 844, dpr = 1.5, init, args = [] } = {}) => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...args] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 1200))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500))); p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url()));
  if (init) await p.addInitScript(init);
  const [dir, hash = ''] = page.split('#'); await p.goto(`http://127.0.0.1:8102/${dir}/?test${hash && '#' + hash}`); await p.waitForFunction('window.app', null, { timeout: 60000 }).catch(() => console.log('no app'));
  await p.addStyleTag({ content: '#unlock{display:none!important}' });
  await p.evaluate(() => { const a = window.app; a.renderer.setAnimationLoop(null); a.T = 5; const r = a.renderer.render.bind(a.renderer); a.renderer.render = (s, c) => { if (!a.skip) r(s, c); }; a.run = s => { const n = Math.max(1, Math.round(s * 30)); for (let i = 0; i < n; i++) { a.skip = i < n - 1; a.T += 1 / 30; a.step(1 / 30, a.T); } a.skip = false; }; });
  try { await fn(p); } catch (e) { console.log(e.message); } finally { await b.close(); }
};
