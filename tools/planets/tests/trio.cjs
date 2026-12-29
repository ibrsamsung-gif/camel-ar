// الأرض والقمر والشمس: المراحل والتحديات للفئتين، وعلى الحاسوب: node trio.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2];
const st = (p, n) => p.evaluate(n => [n, document.getElementById('state').textContent, document.getElementById('sub').textContent, document.getElementById('chip').textContent, document.getElementById('guide').textContent, app.playing?.name, app.lab.task ? 'task ' + app.lab.task.i : ''].join(' | '), n).then(console.log);
const go = (p, v) => p.evaluate(v => { app.lab.set(v); app.run(.7); }, v), shot = (p, n) => p.screenshot({ path: `${out}/t_${n}.png` });
const phone = () => S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' }); await p.evaluate(() => { location.hash = 'trio'; }); await p.click('#school');await p.click('#here'); await p.evaluate(() => app.run(4)); await st(p, 'day'); await shot(p, 'day');
  for (const h of [0, 6.8, 12, 18.5]) { await go(p, h); await st(p, 'hour ' + h); }
  await shot(p, 'dusk'); await p.click('#s-phases'); for (const d of [0, 3.7, 7.4, 11, 14.75, 18.4, 22.1, 26]) { await go(p, d / 29.5 * Math.PI * 2); await st(p, 'day ' + d); if (d === 7.4 || d === 3.7) await shot(p, 'ph' + d); }
  await p.click('#s-solar'); for (const a of [-.42, -.25, -.1, 0]) { await go(p, a); await st(p, 'solar ' + a); if (a === -.1) await shot(p, 'part'); } await shot(p, 'solar'); await p.evaluate(() => { app.orbitTo.dist = 1.3; app.orbitTo.tx = .02; app.orbitTo.ty = -.1; app.run(2); }); await shot(p, 'close'); await p.click('#tilt'); await p.evaluate(() => app.run(2)); await st(p, 'tilted'); await shot(p, 'tilt');
  await p.click('#s-lunar'); for (const a of [-.55, -.27, 0]) { await go(p, Math.PI + a); await st(p, 'lunar ' + a); if (a === -.27) await shot(p, 'lpart'); } await shot(p, 'lunar');
  const m = await p.evaluate(() => { const w = app.space.bodies.moon.world.clone().project(app.camera); return [(w.x + 1) / 2 * innerWidth, (1 - w.y) / 2 * innerHeight]; }); await p.mouse.move(...m); await p.mouse.down(); await p.mouse.move(m[0] - 60, m[1] + 30, { steps: 8 }); await p.mouse.up(); await p.evaluate(() => app.run(.2)); await st(p, 'dragged');
}).catch(e => console.log(e.message));
const dare = (level, answers) => S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' }); await p.click('#' + level); await p.click('#trio'); await p.evaluate(() => app.run(3)); await shot(p, 'wide_' + level); await p.click('#dare'); await p.evaluate(() => app.run(.3)); await st(p, level);
  for (const a of answers) { if (a.tilt) await p.click('#tilt'); await p.evaluate(v => { app.lab.set(v); app.run(1.6); }, a.v ?? a); await st(p, ' answered'); await p.waitForTimeout(2100); await p.evaluate(() => app.run(.3)); await st(p, ' then'); } await p.click('#close'); await p.evaluate(() => app.run(.2)); console.log(await p.evaluate(() => app.view));
}, { w: 1280, h: 720, dpr: 1 }).catch(e => console.log(e.message));
Promise.all([phone(), dare('kids', [0, Math.PI, 0]), dare('school', [Math.PI / 2, 0, { v: Math.PI, tilt: 1 }])]);
