// انتقال الإلكترون، ثم البلورة والذوبان: node salt.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2];
S('chemistry#salt', async p => {
  const snap = async (n, s) => { await p.evaluate(s => app.run(s), s); await p.screenshot({ path: `${out}/s_${n}.jpg`, type: 'jpeg', quality: 90 }); };
  await snap('home', 3); await p.click('#school');await p.click('#here'); await snap('apart', 3);
  const [a, b] = await p.evaluate(() => { const m = app.model, f = v => { const q = m.group.localToWorld(v.clone()).project(app.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; }; return [f(m.e[0].p), f(m.cl.p)]; });
  await p.mouse.move(...a); await p.mouse.down(); for (let k = 1; k <= 10; k++) { await p.mouse.move(a[0] + (b[0] - a[0]) * k / 10, a[1] + (b[1] - a[1]) * k / 10); await p.evaluate(() => app.run(.1)); if (k === 5) await snap('drag', .03); } await p.mouse.up();
  await snap('ions', 1.2); await snap('pair', 2.6); await snap('growing', 2.6); await snap('grown', 4);
  await p.click('[data-view=crystal]'); await snap('crystal', 2); await p.evaluate(() => { const i = document.querySelector('#slide input'); i.value = 80; i.oninput(); }); await snap('open', 3);
  await p.click('[data-view=water]'); await snap('wet1', 1.5); await snap('wet2', 7); await snap('wet3', 16);
});
