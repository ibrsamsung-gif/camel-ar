const S=require('./helper.cjs');const d=k=>`document.getElementById('${k}')`;
const run=(lv,n)=>S(async p=>{await p.screenshot({path:'/tmp/n0.png'});await p.click('#'+lv);await p.waitForTimeout(800);await p.evaluate(()=>app.run(1.5));
const st=t=>p.evaluate(t=>[t,app.mode,document.body.dataset.voice,document.getElementById('say').textContent,document.getElementById('note').textContent,[...document.querySelectorAll('#dock button')].filter(b=>b.offsetParent).map(b=>b.textContent).join('/'),app.camera.position.toArray().map(x=>x.toFixed(2)).join()].join(' | '),t).then(console.log);await st(lv);await p.screenshot({path:`/tmp/n${n}.png`});
await p.mouse.move(180,200);await p.mouse.down();for(let i=1;i<=12;i++)await p.mouse.move(180,200+i*18);await p.mouse.up();await p.evaluate(()=>app.run(2));await st('up');await p.screenshot({path:`/tmp/n${n+1}.png`});
await p.click('#go');await p.waitForFunction("app.mode=='camera'",null,{timeout:9000});await p.evaluate(()=>app.run(1));await st('ar');
await p.click('#close');await p.evaluate(()=>app.run(1));await st('back to page');await p.click('#close');await st('home')},{w:360,h:740,dpr:1}).catch(e=>console.log(e.message));
Promise.all([run('kids',1),run('school',3)]);
