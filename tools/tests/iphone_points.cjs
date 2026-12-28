// آيفون بالمحاكاة: يضع الحيوان ويلمس كل نقاطه ثم يكمل «اختبرني». node iphone_points.cjs camel,wolf kids,school (الخادم على 8102، ولقطة كاميرا ثابتة في /tmp/still.mjpeg)
const {chromium,devices}=require('playwright-core');const ids=process.argv[2].split(','),lvs=(process.argv[3]||'kids,school').split(',');
(async()=>{for(const id of ids)for(const lv of lvs){const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture=/tmp/still.mjpeg']});
const c=await b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,deviceScaleFactor:1});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.stack.slice(0,500)));
await p.addInitScript(()=>{const g=9.81,P=-.3;setInterval(()=>{const e=new Event('devicemotion');Object.assign(e,{accelerationIncludingGravity:{x:0,y:-g*Math.cos(P),z:g*Math.sin(P)},acceleration:{x:0,y:0,z:0},rotationRate:{alpha:0,beta:0,gamma:0},interval:1/60});window.dispatchEvent(e);const o=new Event('deviceorientation');Object.assign(o,{alpha:0,beta:90+P*57.3,gamma:0});window.dispatchEvent(o)},16)});
const cdp=await c.newCDPSession(p);
const tap=async(x,y)=>{const T=(t,x,y)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:t==='touchEnd'?[]:[{x,y}]});await T('touchStart',x,y);for(const [a,q] of [[3,2],[-3,1],[4,-3],[1,1]])await T('touchMove',x+a,y+q);await T('touchEnd')};
const out=[];try{
await p.goto('http://127.0.0.1:8102/animals/?test&log#'+id);await p.waitForFunction('window.app',null,{timeout:60000});await p.waitForTimeout(1500);
await p.tap('#'+lv);await p.waitForTimeout(1500);await p.tap('#go');await p.waitForFunction("app.mode=='slam'||app.mode=='camera'",null,{timeout:90000});await p.waitForFunction("app.world.reticle.visible",null,{timeout:40000}).catch(()=>{});
for(let i=0;i<30&&!(await p.evaluate(()=>app.pet.root.visible));i++){await p.touchscreen.tap(195,300);await p.waitForTimeout(1200)}
await p.evaluate(()=>{XR8.pause();app.renderer.render=()=>{app.scene?.updateMatrixWorld?.();app.pet.root.updateMatrixWorld(true)};const c=app.camera,V=app.THREE.Vector3;window.cam={p:c.position.clone(),q:c.quaternion.clone()};const go=()=>{c.position.copy(cam.p);c.quaternion.copy(cam.q);app.tick(performance.now());setTimeout(go,30)};go()});await p.waitForTimeout(1500);
out.push('AR='+await p.evaluate(()=>app.mode+' intro:'+app.playing?.name+' t'+app.sound.time.toFixed(1)+' '+document.body.dataset.voice));
// كما يفعل المستخدم: يلفّه ويبتعد حتى تظهر النقطة
// كما يمشي المستخدم حوله ويوجّه الهاتف إلى الجزء
const find=id=>p.evaluate(async id=>{const s=app.marks.list[id],w=ms=>new Promise(r=>setTimeout(r,ms)),V=app.THREE.Vector3,pet=app.pet,o=new app.THREE.Object3D(),ok=()=>s.a>.6&&[[0,0],[16,16],[-16,-16],[16,-16],[-16,16]].every(([x,y])=>document.elementFromPoint(s.sx+x,s.sy+y)?.id==='touch');pet.halt();
for(const d of [2.2,1.3,3.4])for(let k=0;k<8;k++){const a=k*Math.PI/4+.2,r=pet.root.position,t=pet.spotWorld(id,new V());const e=new V(r.x+Math.sin(a)*d*pet.ext,1.4*Math.min(1,Math.max(.15,pet.ext)),r.z+Math.cos(a)*d*pet.ext);const M=new app.THREE.Matrix4().lookAt(e,t.lerp(pet.middle(),.4),new V(0,1,0));cam.p.copy(e);cam.q.setFromRotationMatrix(M);await w(450);if(ok()){await w(150);if(ok())return{x:s.sx,y:s.sy,d,k}}}return null},id);
const spots=await p.evaluate(()=>Object.keys(app.marks.list));let bad=[];
for(const s of spots){const m=await find(s);if(!m){bad.push(s+':unseen');continue}await tap(m.x,m.y);await p.waitForTimeout(1800);const r=await p.evaluate(()=>[app.playing?.name,app.sound.time,document.body.dataset.voice,document.getElementById('say').textContent.length]);if(r[0]!==s||r[1]<.3||r[2]!=='on'||!r[3])bad.push(s+':'+r.join('/')+JSON.stringify(m)+await p.evaluate(()=>[document.querySelector('pre').textContent.split('touch')[1],app.mode,location.href.slice(-40)]))}
out.push(`points ${spots.length-bad.length}/${spots.length} ${bad.join(' ')}`);
await p.evaluate(()=>document.getElementById('quiz').click());await p.waitForTimeout(1500);const q=[];q.push(await p.evaluate(()=>app.playing?.name+' '+document.body.dataset.voice));
if(process.env.SHOT)await p.screenshot({path:`/tmp/q_${id}.png`});
const cfg=await p.evaluate(id=>fetch(`../animals/${id}/animal.json`).then(r=>r.json()).then(c=>c.quiz),id);
for(const w of cfg){const m=await find(w);if(!m){q.push(w+':unseen');break}await tap(m.x,m.y);await p.waitForTimeout(1500);q.push(await p.evaluate(()=>app.playing?.name))}
out.push('quiz '+q.join('>'))}catch(e){out.push('FAIL '+e.message.slice(0,200))}
console.log(id,lv,out.join(' | '),er.slice(0,3).join(';'));await b.close()}})()
