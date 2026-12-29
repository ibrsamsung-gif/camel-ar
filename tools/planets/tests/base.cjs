// الأساس: المقاسات الثلاثة، وقفل الحجم، وفقدان التتبع، ووضع الكاميرا، والعرض المبسّط: node base.cjs <مجلد الصور>
const S = require('./helper.cjs'), out = process.argv[2], shot = (p, n) => p.screenshot({ path: `${out}/b_${n}.png` });
const flat = async () => {
  const { chromium } = require('playwright-core'), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [n, viewport] of [['phone', { width: 390, height: 844 }], ['desk', { width: 1280, height: 760 }]]) {
    const p = await b.newPage({ viewport }); p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
    await p.goto('http://127.0.0.1:8102/planets/'); await p.waitForSelector('#flat'); await p.click('[data-id=saturn]'); await p.click('#flat .main'); await p.waitForTimeout(1500); console.log('flat', n, await p.evaluate(() => [document.querySelector('#flat h2').textContent, document.getElementById('f-say').textContent, document.querySelector('#flat .main').textContent].join(' | '))); await shot(p, 'flat_' + n);
  }
  await b.close();
};
const cam = () => S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' });
  await p.click('#school');await p.click('#here'); await p.evaluate(() => app.run(3)); await shot(p, 'page'); await p.click('#go'); await p.waitForTimeout(1200); await p.evaluate(() => app.run(3)); await shot(p, 'carry');
  await p.click('#fix'); await p.evaluate(() => app.run(2)); await p.click('#more'); await p.evaluate(() => app.run(.2)); await shot(p, 'tools');
  const st = n => p.evaluate(n => [n, app.fit, 'size', app.space.sizeTo.toFixed(2), 'neptune', app.space.bodies.neptune.local.length().toFixed(2), document.getElementById('chip').textContent, document.getElementById('guide').textContent, app.playing?.name].join(' | '), n).then(console.log);
  await p.click('#lock'); await p.evaluate(() => app.zoom(1.5)); await st('locked'); await p.click('#lock'); await p.evaluate(() => { app.zoom(1.5); app.run(1); }); await st('unlocked');
  await p.click('#distances'); await p.evaluate(() => app.run(3)); await st('distances'); await shot(p, 'd_room'); await p.click('#space'); await p.evaluate(() => app.run(3)); await st('hall'); await p.click('#space'); await p.evaluate(() => app.run(3)); await st('table'); await shot(p, 'd_table');
  await p.click('#sizes'); await p.evaluate(() => app.run(3)); await st('sizes table'); await shot(p, 's_table'); await p.click('#orbits'); await p.evaluate(() => app.run(3)); await st('orbits table'); await shot(p, 'o_table');
  await p.evaluate(() => { for (let i = 0; i < 20; i++) app.track3(true, .1); for (let i = 0; i < 20; i++) app.track3(false, .1); app.run(.5); }); await st('lost ' + await p.evaluate(() => app.lost)); await shot(p, 'lost'); await p.evaluate(() => { app.track3(true, .1); app.run(.5); }); await st('found ' + await p.evaluate(() => app.lost));
  await p.click('#close'); await p.evaluate(() => app.run(1)); await st('page');
});
Promise.all([flat(), cam()]).catch(e => console.log(e.message));
