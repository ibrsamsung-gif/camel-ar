// يفحص الترحيب الصوتي: node tools/home/welcome.cjs [العنوان] [مجلد الصور]. يحتاج playwright-core، ومسار المتصفح في CHROME
const { chromium } = require('playwright-core'), base = process.argv[2] || 'http://127.0.0.1:8102/', out = process.argv[3]; let bad = 0;
const ok = (n, c, x) => { console.log(c ? 'ok  ' : 'FAIL', n, JSON.stringify(x ?? '')); if (!c) bad++; };
(async () => {
  const run = (...more) => chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...more] }), b = await run();
  const ready = p => p.waitForFunction(() => window.app || document.querySelector('#levels:not([hidden])'), null, { timeout: 60000 }).catch(() => ok('page ready', false));
  const open = async (path = '', { w = 1366, h = 700, muted, from = b } = {}) => {
    const c = await from.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 }), p = await c.newPage(); p.on('pageerror', e => !/ransition/.test(e.message) && ok('page error', false, e.message));
    await p.addInitScript(m => { window.log = []; if (m && !sessionStorage.t) { sessionStorage.t = 1; localStorage.setItem('muted', '1'); } const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { const r = P.call(this); if (/welcome/.test(this.src)) { window.hi = this; r.then(() => log.push('play'), e => log.push(e.name)); } return r; }; }, muted);
    await p.goto(base + path); await ready(p); return p;
  }, st = p => p.evaluate(() => ({ log, playing: !!window.hi && !hi.paused, text: !!document.querySelector('#welcome.on'), idle: document.querySelector('#hush-all').hasAttribute('data-idle'), muted: localStorage.muted || '0' })), wait = (p, s) => p.waitForTimeout(s * 1000);
  let p = await open(), x = await st(p); ok('blocked at opening: icon off', !x.playing && x.idle, x);
  await p.mouse.click(1100, 140); await wait(p, 1.5); x = await st(p); ok('first click: voice and text', x.playing && x.text && !x.idle, x); if (out) await p.screenshot({ path: out + '/w2.jpg', type: 'jpeg' });
  await wait(p, 6); x = await st(p); ok('ends and hides', !x.playing && !x.text, x); const was = x.log.length; await p.mouse.click(1100, 140); await wait(p, .6); x = await st(p); ok('no repeat', x.log.length === was, x);
  await p.click('.tag', { force: true }); await p.waitForURL(/planets/); await ready(p); await wait(p, 1); x = await st(p); ok('heard: section stays quiet', !x.log.length, x);
  await p.goBack(); await wait(p, 2); await p.mouse.click(1100, 140); await wait(p, .6); x = await st(p); ok('return: no repeat', !x.playing, x);
  await p.goto('about:blank'); await p.goto(base); await ready(p); await p.mouse.click(1100, 140); await wait(p, 1); x = await st(p); ok('new opening greets again', x.playing, x); await p.context().close();
  p = await open(); await p.click('#hush-all'); await wait(p, 1.2); x = await st(p); ok('speaker click turns sound on', x.playing && x.muted === '0' && !x.idle, x); await p.click('#hush-all'); await wait(p, .3); x = await st(p); ok('second click mutes', !x.playing && x.muted === '1', x); await p.context().close();
  for (const id of ['animals', 'astro']) {
    p = await open(); await p.mouse.click(...await p.evaluate(i => { const r = document.querySelector(i ? '.camel' : '.earth').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id === 'animals')); await p.waitForURL(u => !u.pathname.endsWith('/camel-ar/') && u.pathname.length > 1); await p.waitForFunction(() => window.log?.length, null, { timeout: 15000 }).catch(() => {}); await wait(p, .5); x = await st(p); ok(id + ': enter first, voice follows', x.playing, x);
    await ready(p); await p.click('#here'); await wait(p, .3); x = await st(p); ok(id + ': choosing stops it', !x.playing, x); await p.context().close();
  }
  p = await open('', { muted: true }); await p.mouse.click(1100, 140); await wait(p, .6); x = await st(p); ok('muted: no voice', !x.log.length, x); await p.click('#hush-all'); await wait(p, 1); x = await st(p); ok('unmute greets', x.playing, x); await p.context().close();
  p = await open('animals/#lion'); await p.mouse.click(300, 300); await wait(p, .6); x = await st(p); ok('QR to an animal: none', !x.log.length, x); await p.context().close();
  p = await open('', { w: 390, h: 844 }); await p.touchscreen.tap(200, 575); await wait(p, 1.5); x = await st(p); ok('phone: first touch', x.playing && x.text, x); if (out) await p.screenshot({ path: out + '/w1.jpg', type: 'jpeg' });
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), q = await c.newPage();   // سفاري: الصوت ممنوع في الصفحة الجديدة حتى تُلمس
    await q.addInitScript(() => { window.log = []; const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (/welcome/.test(this.src)) { window.hi = this; if (/planets/.test(location.pathname) && !window.touched) { log.push('blocked'); return Promise.reject(new DOMException('', 'NotAllowedError')); } } return P.call(this); }; for (const n of ['touchstart', 'click']) addEventListener(n, () => { window.touched = true; }, true); });
    await q.goto(base); await ready(q); await q.tap('.tag', { force: true }); await q.waitForURL(/planets/); await ready(q); await wait(q, 1); x = await st(q); ok('blocked in the section', x.log.length > 0 && !x.playing, x); await q.touchscreen.tap(200, 350); await wait(q, .8); x = await st(q); ok('first touch there plays it', x.playing, x); await c.close(); }
  const free = await run('--autoplay-policy=no-user-gesture-required'); p = await open('', { from: free }); x = await st(p); ok('plays at opening where allowed', x.log.includes('play'), x); await free.close();
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
