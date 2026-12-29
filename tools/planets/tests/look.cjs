// لقطات لكل العروض: node look.cjs <مجلد> [عرض] [ارتفاع]
const S = require('./helper.cjs'), [, , out, w = 390, h = 844] = process.argv;
S(async p => {
  const snap = async (n, s) => { await p.evaluate(s => app.run(s), s); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 }); };
  await p.addStyleTag({ content: '#unlock{display:none!important}' }); const wait = () => p.waitForTimeout(900);
  await snap('home', 6); await p.click('#kids');await p.click('#here'); await snap('orbits', 6);
  await p.evaluate(() => app.bring('earth')); await wait(); await snap('earth', 3);
  await p.evaluate(() => app.bring('saturn')); await wait(); await snap('saturn', 3);
  await p.evaluate(() => app.bring('jupiter')); await wait(); await snap('jupiter', 3);
  await p.evaluate(() => app.bring('mars')); await wait(); await snap('mars', 3);
  await p.evaluate(() => app.bring('sun')); await snap('sun', 3);
  await p.click('#home-planet'); await p.click('#sizes'); await snap('sizes', 5); await snap('sizes2', 11);
  await p.click('#distances'); await snap('dist', 4); await snap('dist2', 16);
}, { w: +w, h: +h, dpr: 1.5 }).then(() => 0);
