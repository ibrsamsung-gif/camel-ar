// يفحص صوت الخلفية والكتم وأيقونة البيت في كل قسم. الاستعمال: node tools/home/sound.cjs <العنوان> [عرض ارتفاع بادئة_الصور قسم_واحد]
const { chromium } = require('playwright-core'); const [, , base = 'http://127.0.0.1:8102/', w = 390, h = 844, pre, only] = process.argv;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0; const ok = (n, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, more); };
  for (const [path, id] of [['', 'astro'], ['planets/', 'astro'], ['animals/', 'animals'], ['biology/', 'biology'], ['chemistry/', 'chemistry']].filter(x => !only || (x[0] || 'home').startsWith(only))) {
    const c = await b.newContext({ viewport: { width: +w, height: +h }, isMobile: w < 800, hasTouch: w < 800 }), p = await c.newPage(), files = [];
    p.on('pageerror', e => /Transition/.test(e.message) || ok(path + ' error', false, e.message)); p.on('request', r => /ambient\/\w+\.mp3/.test(r.url()) && files.push(r.url().match(/ambient\/(\w+)/)[1]));
    await p.addInitScript(() => {
      const A = AudioContext; window.ctxs = []; window.AudioContext = class extends A { constructor(...a) { super(...a); ctxs.push(this); } createGain() { const g = super.createGain(); (this.gains ??= []).push(g); return g; } };
      window.focusLog = []; addEventListener('sound-focus', e => focusLog.push(e.detail.level));
      window.bg = () => { const c = ctxs.find(c => c.onstatechange); return c ? { state: c.state, master: +c.gains[0].gain.value.toFixed(3), tracks: c.gains.slice(1).map(g => +g.gain.value.toFixed(2)) } : null; };
    });
    const name = path || 'home'; await p.goto(base + path); await p.waitForFunction(() => window.app || document.querySelector('#levels:not([hidden])'), null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2500); ok(name + ' silent before a touch', !files.length);
    if (pre) await p.screenshot({ path: `${pre}_${name.replace('/', '')}_1.jpg`, type: 'jpeg' });
    await p.mouse.click(+w / 2, 5); await p.waitForTimeout(path ? 5000 : 11000);   // الترحيب أولًا في الرئيسية
    let s = await p.evaluate(() => bg()); ok(name + ' plays its own sound', (path ? files.join() : files[0]) === id && s?.state === 'running' && s.master > .9 && Math.max(...s.tracks) > .2, JSON.stringify([files, s]));
    await p.click('#hush-all'); await p.waitForTimeout(1500); s = await p.evaluate(() => [bg(), localStorage.muted]); ok(name + ' mute', s[0].master < .02 && s[1] === '1', JSON.stringify(s));
    await p.click('#hush-all'); await p.waitForTimeout(2500); s = await p.evaluate(() => bg()); ok(name + ' unmute', s.master > .8, JSON.stringify(s));
    if (!path) { await p.evaluate(() => app.go(2)); await p.waitForFunction(() => bg().tracks.at(-1) > .3 && bg().tracks.length > 1 && bg().tracks[0] < .05, null, { timeout: 45000 }).catch(() => {}); s = await p.evaluate(() => bg()); ok('home follows the stop', files.includes('biology') && s.tracks[0] < .05 && s.tracks.at(-1) > .3, JSON.stringify([files, s])); await c.close(); continue; }
    await p.click('#school');await p.click('#here'); await p.waitForTimeout(6000); s = await p.evaluate(() => [bg(), focusLog, document.body.hasAttribute('data-hush')]); ok(name + ' lower under the narrator', s[0].master < .35, JSON.stringify(s));
    if (pre) await p.screenshot({ path: `${pre}_${name.replace('/', '')}_2.jpg`, type: 'jpeg' });
    await p.click('#mute'); await p.waitForTimeout(1200); s = await p.evaluate(() => [bg().master, document.querySelector('#hush-all').getAttribute('aria-pressed'), document.querySelector('#mute').innerText]); ok(name + ' one mute for all', s[0] < .02 && s[1] === 'true', JSON.stringify(s));
    await p.click('#go-home'); await p.waitForURL(u => u.pathname === new URL(base).pathname, { timeout: 15000 }).catch(() => {}); ok(name + ' house icon', p.url() === `${base}#${id}`, p.url()); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
