// يفحص الترحيب الصوتي: node tools/home/welcome.cjs [العنوان]. يحتاج playwright-core، ومسار المتصفح في CHROME
const { chromium } = require('playwright-core'), base = process.argv[2] || 'http://127.0.0.1:8102/', out = process.argv[3]; let bad = 0;
const ok = (n, c, x) => { console.log(c ? 'ok  ' : 'FAIL', n, JSON.stringify(x ?? '')); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (path = '', { w = 390, h = 844, muted, from = b } = {}) => {
    const c = await from.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 }), p = await c.newPage(); p.on('pageerror', e => !/ransition/.test(e.message) && ok('page error', false, e.message));
    await p.addInitScript(m => { window.log = []; if (m) localStorage.setItem('muted', '1'); const P = Audio.prototype.play; HTMLMediaElement.prototype.play = function () { const r = P.call(this); if (/welcome/.test(this.src)) { window.hi = this; r.then(() => log.push('play'), e => log.push(e.name)); } return r; }; }, muted);
    await p.goto(base + path); await p.waitForFunction(() => document.querySelector('#cards button') && window.app, null, { timeout: 60000 }); return p;
  }, st = p => p.evaluate(() => ({ log, playing: !!window.hi && !hi.paused, text: document.querySelector('#welcome.on')?.textContent || '' }));
  let p = await open(), x = await st(p); ok('silent before a touch', !x.playing && !x.text, x);
  await p.touchscreen.tap(200, 300); await p.waitForTimeout(1500); x = await st(p); ok('first touch: voice and text', x.playing && x.text.startsWith('أهلًا'), x); if (out) await p.screenshot({ path: out + '/w1.jpg', type: 'jpeg' });
  await p.waitForTimeout(6500); x = await st(p); ok('ends and hides', !x.playing && !x.text, x); const was = x.log.length; await p.touchscreen.tap(200, 300); await p.waitForTimeout(600); x = await st(p); ok('no repeat', x.log.length === was && !x.playing, x);
  await p.reload(); await p.waitForFunction(() => window.app, null, { timeout: 60000 }); await p.touchscreen.tap(200, 300); await p.waitForTimeout(600); x = await st(p); ok('once a visit', !x.log.length, x); await p.context().close();
  p = await open(); await p.touchscreen.tap(200, 300); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('#hush-all').click()); await p.waitForTimeout(200); x = await st(p); ok('mute stops it', !x.playing, x); await p.context().close();
  p = await open('', { muted: true }); await p.touchscreen.tap(200, 300); await p.waitForTimeout(600); x = await st(p); ok('muted: text only', !x.log.length && !!x.text, x); await p.context().close();
  p = await open('#animals'); await p.touchscreen.tap(200, 300); await p.waitForTimeout(600); x = await st(p); ok('back from a section: none', !x.log.length && !x.text, x); await p.context().close();
  p = await open('', { w: 1366, h: 700 }); await p.mouse.click(400, 300); await p.waitForTimeout(1500); x = await st(p); ok('desktop', x.playing && !!x.text, x); if (out) await p.screenshot({ path: out + '/w2.jpg', type: 'jpeg' });
  await p.click('#enter'); await p.waitForURL(/planets/); await p.goBack(); await p.waitForTimeout(800); await p.mouse.click(400, 300); await p.waitForTimeout(600); x = await st(p); ok('return: none', !x.playing && !x.text, x);
  const free = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  p = await open('', { from: free }); x = await st(p); ok('plays at opening where allowed', x.log.includes('play'), x); await free.close();
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
