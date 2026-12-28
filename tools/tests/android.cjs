const S=require('./helper.cjs');const fs=require('fs');const N='./node_modules/';
const iw=fs.readFileSync(N+'iwer/build/iwer.min.js','utf8'),sem=fs.readFileSync(N+'@iwer/sem/build/iwer-sem.min.js','utf8'),room=fs.readFileSync(N+'@iwer/sem/captures/living_room.json','utf8');
S(async p=>{

 console.log(await p.evaluate('window.semerr'));
 await p.evaluate(()=>{app.skip=false;app.renderer.setAnimationLoop(app.tick);xrd.position.set(0,1.6,0);const an=-.55;xrd.quaternion.set(Math.sin(an/2),0,0,Math.cos(an/2))});
 await p.click('#school');await p.click('#go');await p.waitForTimeout(13000);
 const st=()=>p.evaluate(()=>JSON.stringify({mode:app.mode,note:document.getElementById('note').textContent,g:document.getElementById('guide').textContent,ret:app.world.reticle.visible,rp:app.world.reticle.position.toArray().map(x=>+x.toFixed(2)),cp:app.camel.root.position.toArray().map(x=>+x.toFixed(2)),vis:app.camel.root.visible,cam:app.camera.position.toArray().map(x=>+x.toFixed(2)),chip:document.getElementById('chip').textContent,size:app.camel.size}));
 console.log(await p.evaluate(()=>{const s=xrd.sem;let n=0,b=null;s?.scene?.updateMatrixWorld?.(true);s?.scene?.traverse?.(o=>{if(o.isMesh)n++});return JSON.stringify([!!s,n,Object.keys(s||{}).slice(0,20),[...(s?.trackedPlanes||[])].length,xrd.position.toArray?.()||[xrd.position.x,xrd.position.y,xrd.position.z]])}));console.log(await st());await p.screenshot({path:'/tmp/x1.png'});
 await p.evaluate(()=>app.tap(innerWidth/2,innerHeight/2));await p.waitForTimeout(6000);
 await p.evaluate(()=>{document.getElementById('rule').click();const an=-.15;xrd.quaternion.set(Math.sin(an/2),0,0,Math.cos(an/2))});await p.waitForTimeout(3000);console.log(await st());await p.screenshot({path:'/tmp/x2.png'});
 await p.evaluate(()=>document.getElementById('shot').click());await p.waitForTimeout(4500);console.log('xr fallback',await p.evaluate(()=>document.querySelector('.ph-msg')?.textContent)); await p.evaluate(()=>app.renderer.xr.getSession().end());await p.waitForTimeout(1500);console.log(await st());
},{q:'?test',w:800,h:600,dpr:1,init:iw+';'+sem+`;(()=>{const X=window.IWER||window.iwer;const d=new X.XRDevice(X.metaQuest3,{stereoEnabled:false});d.installRuntime({forceInstall:true});const E=window.IWER_SEM||window.IwerSem||{};window.xrd=d;window.semk=Object.keys(window).filter(k=>/iwer|sem/i.test(k));try{d.installSEM(E.SyntheticEnvironmentModule);d.sem.loadEnvironment(${room})}catch(e){window.semerr=e.message}})()`}).catch(e=>console.log(e.message))
