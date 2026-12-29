// حمل المجموعة وتثبيتها في الهواء وعلى الحائط والسقف، بالمحاكاة: node place.cjs <مجلد الصور>. iwer كما في ar.cjs
const S = require('./helper.cjs'), fs = require('fs'), path = require('path'), out = process.argv[2], N = p => fs.readFileSync(path.join(process.env.NODE_PATH, p), 'utf8');
S(async p => {
  await p.addStyleTag({ content: '#unlock{display:none!important}' });
  const st = n => p.evaluate(n => { const s = app.space, r = x => +x.toFixed(2), u = { x: 0, y: 1, z: 0 }; return n + ' ' + JSON.stringify({ on: app.carry && (app.carry.on || 'air'), hit: app.carry?.hit && [r(app.carry.hit.d), ...app.carry.hit.n.toArray().map(r)], sys: s.sys.position.toArray().map(r), up: s.sys.position.clone().set(0, 1, 0).applyQuaternion(s.sys.quaternion).toArray().map(r), size: r(s.size), g: document.getElementById('guide').textContent, dock: [...document.querySelectorAll('#dock button')].filter(b => !b.hidden).map(b => b.textContent).join(' '), play: app.playing?.name }); }, n).then(console.log);
  const face = (pitch, yaw = 0) => p.evaluate(([a, b]) => { const c = Math.cos, s = Math.sin; xrd.quaternion.set(s(a / 2) * c(b / 2), c(a / 2) * s(b / 2), -s(a / 2) * s(b / 2), c(a / 2) * c(b / 2)); }, [pitch, yaw]);
  const hit = id => p.evaluate(id => document.getElementById(id).click(), id); // طبقة المحاكي تحجب النقر
  const shot = n => p.screenshot({ path: `${out}/${n}.png` }), wait = ms => p.waitForTimeout(ms);
  await p.evaluate(() => { app.renderer.setAnimationLoop(app.tick); xrd.position.set(0, 1.6, 0); });
  await p.click('#kids');await p.click('#ar-now'); await wait(7000); await st('carry'); await shot('pl1');
  for (const [n, a, b] of [['right', 0, -1.57], ['left', 0, 1.57], ['back', 0, 3.14], ['ceiling', 1.35, 0], ['floor', -.9, 0]]) { await face(a, b); await wait(2500); await st(n); await shot('pl_' + n); }
  await face(.45, 0); await hit('snap'); await wait(2500); await st('high air'); await hit('fix'); await wait(1500); await st('dropped'); await face(.2, 0); await wait(1200); await shot('pl2');
  await p.evaluate(() => { app.drag(0, 60); app.drag(3, 60); app.shift(0, -80); }); await wait(800); await st('tilted and raised');
  await hit('sizes'); await wait(3500); await st('sizes'); await hit('orbits'); await wait(3000); await st('orbits again');
  await hit('lift'); await wait(800); await st('lifted'); await hit('upright'); await wait(2000); await st('upright'); await p.evaluate(() => app.drop()); await wait(500); await hit('quiz'); await wait(1500); await st('quiz');
  await p.evaluate(() => app.renderer.xr.getSession().end()); await wait(1500); await st('ended'); await shot('pl3');
}, { w: 800, h: 600, dpr: 1, init: N('iwer/build/iwer.min.js') + ';' + N('@iwer/sem/build/iwer-sem.min.js') + `;(()=>{const X=window.IWER||window.iwer;const d=new X.XRDevice(X.metaQuest3,{stereoEnabled:false});d.installRuntime({forceInstall:true});const E=window.IWER_SEM||window.IwerSem||{};window.xrd=d;try{d.installSEM(E.SyntheticEnvironmentModule);d.sem.loadEnvironment(${N('@iwer/sem/captures/living_room.json')})}catch(e){console.error(e.message)}})()` }).catch(e => console.log(e.message));
