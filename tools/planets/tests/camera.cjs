// الكاميرا بلا تتبّع، والصورة، والاختبار، وكل مقاطع الفئتين: node camera.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2];
S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' });
  await p.click('#school');await p.click('#here'); await p.evaluate(() => app.run(3));
  await p.click('#quiz'); await p.evaluate(() => app.run(.5)); const at = id => p.evaluate(id => { const b = app.space.bodies[id].world.clone().project(app.camera); app.tap((b.x + 1) / 2 * innerWidth, (1 - b.y) / 2 * innerHeight); return app.playing?.name + ' ' + app.quiz?.i; }, id);
  console.log('wrong:', await at('saturn')); for (const id of ['venus', 'mercury', 'uranus']) { console.log(id, await at(id)); await p.evaluate(() => app.run(2)); await p.waitForTimeout(3300); await p.evaluate(() => app.run(2)); } console.log('end', await p.evaluate(() => [app.playing?.name, app.quiz, app.space.focus].join()));
  await p.click('#go'); await p.waitForTimeout(1200); await p.evaluate(() => app.run(4)); await p.screenshot({ path: out + '/cam0.png' }); await p.click('#fix'); await p.evaluate(() => app.run(3)); await p.screenshot({ path: out + '/cam1.png' });
  await p.evaluate(() => { app.bring('saturn'); app.run(3); }); await p.waitForTimeout(500);
  await p.click('#shot'); await p.waitForTimeout(2700); await p.evaluate(() => app.run(1 / 30)); await p.waitForSelector('.ph-view', { timeout: 5000 }); await p.waitForTimeout(800); await p.screenshot({ path: out + '/cam2.png' });
  const miss = await p.evaluate(async () => { const { TEXT, LEN } = await import('/planets/text.js?v=8'), bad = []; for (const l in TEXT) for (const n in TEXT[l]) { const r = await fetch(`/planets/audio/${l}/${n}.mp3`); if (!r.ok || !LEN[l][n]) bad.push(l + n); } return bad; }); console.log('missing audio:', miss.length);
}, {}).catch(e => console.log(e.message));
