// القلب من الخارج والداخل، وقياس النبض: node heart.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2];
S('biology#heart', async p => {
  const snap = async (n, s) => { await p.evaluate(s => app.run(s), s); await p.screenshot({ path: `${out}/h_${n}.jpg`, type: 'jpeg', quality: 90 }); };
  await snap('home', 2); await p.click('#school');await p.click('#here'); await snap('out', 2); await p.evaluate(() => { app.orbitTo.yaw += 1.6; }); await snap('left', 1.5); await p.evaluate(() => { app.orbitTo.yaw += 1.6; }); await snap('behind', 1.5);
  await p.click('[data-view=open]'); await snap('opening', .5); await snap('open', 3); const to = async x => { await p.evaluate(x => { const m = app.model; for (let i = 0; i < 90 && Math.abs(m.tc - x) > .02; i++) app.run(1 / 30); }, x); }; await to(.2); await snap('systole', 1 / 30); await to(.55); await snap('diastole', 1 / 30);
  await p.evaluate(() => app.setFocus('lv')); await snap('focus', 2);
  await p.click('[data-view=pulse]'); await p.evaluate(() => app.run(2)); for (let i = 0; i < 7; i++) { await p.mouse.click(195, 330); await p.waitForTimeout(560); } await snap('pulse', .2);
});
