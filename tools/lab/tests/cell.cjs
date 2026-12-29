// الخلية الحيوانية، ثم داخلها، ثم النباتية: node cell.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2];
S('biology#cell', async p => {
  const snap = async (n, s) => { await p.evaluate(s => app.run(s), s); await p.screenshot({ path: `${out}/c_${n}.jpg`, type: 'jpeg', quality: 90 }); };
  await snap('home', 2); await p.click('#school');await p.click('#here'); await snap('whole', 3); await p.evaluate(() => { app.orbitTo.yaw += 2.6; }); await snap('behind', 2); await p.click('[data-view=whole]'); await p.evaluate(() => app.setFocus('mito')); await snap('mito', 2); await p.evaluate(() => app.setFocus('golgi')); await snap('golgi', 2);
  await p.click('[data-view=enter]'); await snap('enter', 4); await p.evaluate(() => { app.orbitTo.yaw += 1.5; }); await snap('enter2', 2); await p.click('[data-view=plant]'); await snap('morph', .7); await snap('plant', 4); await p.evaluate(() => app.setFocus('chloro')); await snap('chloro', 2);
});
