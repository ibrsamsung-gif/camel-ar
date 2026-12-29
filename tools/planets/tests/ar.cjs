// أندرويد بمحاكي iwer: node ar.cjs <مجلد الصور>. يحتاج إلى حزمتي iwer و@iwer/sem
const S = require('./helper.cjs'), fs = require('fs'), path = require('path'), out = process.argv[2], N = p => fs.readFileSync(path.join(process.env.NODE_PATH, p), 'utf8');
S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' });
  const st = n => p.evaluate(n => n + ' ' + JSON.stringify({ mode: app.mode, view: app.view, chip: document.getElementById('chip').textContent, note: document.getElementById('note').textContent, g: document.getElementById('guide').textContent, cam: app.camera.position.toArray().map(x => +x.toFixed(2)), sys: app.space.sys.position.toArray().map(x => +x.toFixed(2)), floor: +app.space.floor.toFixed(2) }), n).then(console.log);
  await p.evaluate(() => { app.renderer.setAnimationLoop(app.tick); xrd.position.set(0, 1.6, 0); });
  await p.click('#kids');await p.click('#ar-now'); await p.waitForTimeout(8000); await p.evaluate(() => app.drop()); await p.waitForTimeout(1500); await st('placed'); await p.screenshot({ path: out + '/ar1.png' });
  await p.evaluate(() => document.getElementById('sizes').click()); await p.waitForTimeout(6000); await st('sizes'); await p.screenshot({ path: out + '/ar2.png' });
  await p.evaluate(() => document.getElementById('distances').click()); await p.waitForTimeout(5000); await st('dist'); await p.evaluate(() => xrd.position.set(0, 1.6, -2)); await p.waitForTimeout(1500); await st('walked 2 m'); await p.screenshot({ path: out + '/ar3.png' });
  await p.evaluate(() => { app.bring('saturn'); }); await p.waitForTimeout(4000); await st('saturn'); await p.screenshot({ path: out + '/ar4.png' });
  await p.evaluate(() => app.renderer.xr.getSession().end()); await p.waitForTimeout(1500); await st('ended');
}, { w: 800, h: 600, dpr: 1, init: N('iwer/build/iwer.min.js') + ';' + N('@iwer/sem/build/iwer-sem.min.js') + `;(()=>{const X=window.IWER||window.iwer;const d=new X.XRDevice(X.metaQuest3,{stereoEnabled:false});d.installRuntime({forceInstall:true});const E=window.IWER_SEM||window.IwerSem||{};window.xrd=d;try{d.installSEM(E.SyntheticEnvironmentModule);d.sem.loadEnvironment(${N('@iwer/sem/captures/living_room.json')})}catch(e){console.error(e.message)}})()` }).catch(e => console.log(e.message));
