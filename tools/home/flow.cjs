// يفحص الغلاف: node tools/home/flow.cjs [العنوان]. الانتقال التلقائي، والمسطرة، والسحب، ودخول كل موسوعة باللمس، والرجوع. مسار المتصفح في CHROME
const { chromium } = require('playwright-core'), base = process.argv[2] || 'http://127.0.0.1:8102/'; let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, JSON.stringify(x)); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [w, h, m] of [[390, 844, 1], [360, 640, 1], [844, 390, 1], [1366, 700, 0]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!m, hasTouch: !!m }), p = await c.newPage(), at = `${w}x${h}`; p.on('pageerror', e => /ransition/.test(e.message) || ok('error', false, e.message));
    const home = async () => { await p.goto(base); await p.waitForSelector('body.ready'); }, name = () => p.evaluate(() => document.querySelector('.tag.on').textContent + ' ' + document.querySelector('#size').textContent), run = s => p.evaluate(s => { for (let i = 0; i < s * 20; i++) app.step(.05); }, s);
    await home(); await p.evaluate(() => app.stop()); const tour = []; for (let i = 0; i < 140; i++) { await run(.25); const n = (await name()).split(' ')[0]; if (tour.at(-1) !== n) tour.push(n); } ok(at + ' moves by itself', tour.slice(0, 7).join() === 'الفلك,الحيوانات,الأحياء,الكيمياء,الأحياء,الحيوانات,الفلك', tour);
    const g = await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), l = r('#ruler'), t = r('#hush-all'), a = [...document.querySelectorAll('.tag')].map(x => x.getBoundingClientRect()), s = r('#stick'); return { sign: r('#sign').bottom <= innerHeight + 1, world: r('#world').bottom <= innerHeight + 1, tags: a.every((x, i) => !i || x.top >= a[i - 1].bottom - 1), mute: l.right < t.left || l.top >= t.bottom || l.bottom <= t.top, stick: [s.x + 4, s.top, s.height] }; }); ok(at + ' nothing overlaps', g.sign && g.world && g.tags && g.mute, g);
    await p.mouse.click(g.stick[0], g.stick[1] + g.stick[2] * .97); await run(2); ok(at + ' ruler tap', /الكيمياء/.test(await name()), await name());
    if (h > 600) { const y = m ? h * .4 : 500, x = m ? 200 : 1000; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 90, { steps: 5 }); await p.mouse.up(); await run(2); ok(at + ' vertical drag', /الأحياء/.test(await name()), await name()); }
    for (const [q, path] of [['.saturn', 'planets'], ['.camel', 'animals'], ['.heart', 'biology'], ['.salt', 'chemistry'], ['.hummingbird', 'animals'], ['.tag:nth-child(3)', 'biology']]) {
      await home(); const r = await p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [Math.min(innerWidth - 4, r.x + r.width / 2), r.y + r.height / 2]; }, q); m ? await p.touchscreen.tap(...r) : await p.mouse.click(...r); await p.waitForURL(u => u.pathname.endsWith(`/${path}/`), { timeout: 15000, waitUntil: 'commit' }).catch(() => {}); ok(`${at} ${q} enters`, p.url().includes(`/${path}/`), p.url());
    }
    await p.goto(base + '#biology'); await p.waitForSelector('body.ready'); ok(at + ' back at its stop', /الأحياء/.test(await name())); await p.click('.qr'); ok(at + ' QR opens', await p.evaluate(() => !!document.querySelector('dialog[open]'))); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
