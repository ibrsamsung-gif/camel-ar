// البناء بالسحب، ثم الثلج والماء والبخار: node water.cjs <مجلد الصور> [عرض] [ارتفاع]
const S = require('./helper.cjs'), [, , out, w = 390, h = 844] = process.argv;
S('chemistry#water', async p => {
  const snap = async (n, s) => { await p.evaluate(s => app.run(s), s); await p.screenshot({ path: `${out}/w_${n}.jpg`, type: 'jpeg', quality: 90 }); };
  await snap('home', 4); await p.click('#kids');await p.click('#here'); await snap('apart', 3);
  for (const i of [0, 1]) {
    const [a, b] = await p.evaluate(i => { const m = app.model, f = v => { const q = m.group.localToWorld(v.clone()).project(app.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; }; return [f(m.H[i].p), f(m.O.p)]; }, i);
    await p.mouse.move(...a); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(a[0] + (b[0] - a[0]) * k / 14, a[1] + (b[1] - a[1]) * k / 14); await p.evaluate(() => app.run(.1)); if (k === 7 && i) await snap('near', .1); } await p.mouse.up(); await p.waitForTimeout(600); await snap('bond' + i, 1.5);
  }
  await p.waitForTimeout(600); await snap('built', 2); await p.evaluate(() => app.setFocus('bond')); await snap('focus', 2);
  await p.click('[data-view=states]'); await snap('ice', 3);
  for (const [n, v] of [['liquid', 40], ['steam', 120], ['refreeze', -20]]) { await p.evaluate(v => { const i = document.querySelector('#slide input'); i.value = v; i.oninput(); }, v); await snap(n, n === 'refreeze' ? 9 : 5); console.log(n, await p.evaluate(() => app.model.mols.reduce((s, a) => s + a.p.length(), 0) / app.model.N), await p.evaluate(() => app.model.N)); }
}, { w: +w, h: +h });
