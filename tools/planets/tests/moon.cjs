// القمر في كل عرض، ولمسه من الأرض ومن المدارات: node moon.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2], shot = (p, n) => p.screenshot({ path: `${out}/mo_${n}.png` });
S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' });
  await p.click('#kids');await p.click('#here'); await p.evaluate(() => app.run(4)); await shot(p, 'orbits');
  const touch = id => p.evaluate(id => { const b = app.space.bodies[id].world.clone().project(app.camera); app.tap((b.x + 1) / 2 * innerWidth, (1 - b.y) / 2 * innerHeight); const r = [id, app.space.focus, app.playing?.name].join(' '); app.run(3); return r + ' | ' + document.getElementById('chip').textContent; }, id).then(console.log);
  await touch('moon'); await shot(p, 'moon'); await p.click('#prev'); await p.evaluate(() => app.run(3)); await shot(p, 'earth'); await touch('moon'); await p.click('#next'); console.log('next', await p.evaluate(() => app.space.focus)); await p.click('#home-planet'); await p.evaluate(() => app.run(2));
  for (const v of ['sizes']) { await p.click('#' + v); await p.evaluate(() => { app.run(3); app.drag(0, 0); const w = app.space.bodies.earth.world, c = app.camera.position, d = w.clone().sub(c); app.firstTo.yaw = Math.atan2(-d.x, -d.z); app.firstTo.pitch = Math.asin(d.y / d.length()); if (app.view === 'distances') { app.firstTo.x = w.x - d.x / d.length() * .6; app.firstTo.z = w.z - d.z / d.length() * .6; } app.run(3); }); await shot(p, v); await touch('moon'); await p.evaluate(() => { app.release(); app.run(2); }); }
}).catch(e => console.log(e.message));
