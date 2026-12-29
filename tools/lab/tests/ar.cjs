// أندرويد بمحاكي iwer: node ar.cjs <chemistry#water> <مجلد الصور> [أوامر جافاسكربت بعد التثبيت]. يحتاج إلى حزمتي iwer و@iwer/sem
const S = require('./helper.cjs'), fs = require('fs'), path = require('path'), [, , page, out, after] = process.argv, N = p => fs.readFileSync(path.join(process.env.NODE_PATH, p), 'utf8'), id = page.split('#')[1];
S(page, async p => {
  const st = n => p.evaluate(n => n + ' ' + JSON.stringify({ mode: app.mode, chip: document.getElementById('chip').textContent, g: document.getElementById('guide').textContent, on: app.carry && (app.carry.on || 'air'), pos: app.root.position.toArray().map(x => +x.toFixed(2)), size: +app.root.scale.x.toFixed(2), dock: [...document.querySelectorAll('#dock button')].filter(b => !b.hidden).map(b => b.textContent).join(' '), play: app.playing?.name }), n).then(console.log);
  const click = s => p.evaluate(s => document.querySelector(s).click(), s), shot = n => p.screenshot({ path: `${out}/ar_${id}_${n}.png` });
  await p.evaluate(() => { app.renderer.setAnimationLoop(app.tick); xrd.position.set(0, 1.6, 0); });
  await click('#kids'); await click('#ar-now'); await p.waitForTimeout(5000); await st('carry'); await shot('carry');
  await p.evaluate(() => { const a = -.7; xrd.quaternion.set(Math.sin(a / 2), 0, 0, Math.cos(a / 2)); }); await click('#snap'); await p.waitForTimeout(2500); await st('surface'); await click('#snap'); await p.evaluate(() => xrd.quaternion.set(0, 0, 0, 1)); await p.waitForTimeout(1500);
  await click('#fix'); await p.waitForTimeout(2000); await st('placed'); await shot('placed');
  if (after) { await p.evaluate(after); await p.waitForTimeout(5000); await st('after'); await shot('after'); }
  await p.evaluate(() => app.renderer.xr.getSession().end()); await p.waitForTimeout(1000); await st('ended');
}, { w: 800, h: 600, dpr: 1, init: N('iwer/build/iwer.min.js') + ';' + N('@iwer/sem/build/iwer-sem.min.js') + `;(()=>{const X=window.IWER||window.iwer;const d=new X.XRDevice(X.metaQuest3,{stereoEnabled:false});d.installRuntime({forceInstall:true});const E=window.IWER_SEM||window.IwerSem||{};window.xrd=d;try{d.installSEM(E.SyntheticEnvironmentModule);d.sem.loadEnvironment(${N('@iwer/sem/captures/living_room.json')})}catch(e){console.error(e.message)}})()` });
