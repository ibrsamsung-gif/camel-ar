// node shot.cjs out w h s1,s2,...  [dpr]
const {chromium}=require('playwright-core');const [,,out,w,h,list,dpr=1]=process.argv;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+dpr});p.on('console',m=>['error','warning'].includes(m.type())&&console.log(m.type(),m.text().slice(0,2500)));p.on('pageerror',e=>console.log('ERR',e.stack));
await p.goto('http://127.0.0.1:8102/home/');await p.waitForFunction('window.app',null,{timeout:40000});await p.evaluate(()=>app.stop());
await p.waitForFunction('[0,1,2,3].every(i=>app.worlds[i])',null,{timeout:60000}).catch(()=>console.log('worlds missing'));
for(const v of list.split(',')){const t=Date.now();await p.evaluate(v=>{app.set(+v);for(let i=0;i<2;i++)app.step(.033)},v);await p.waitForTimeout(900);await p.screenshot({path:`/tmp/${out}_${v}.jpg`,type:'jpeg',quality:88,timeout:60000});console.log(v,Date.now()-t)}
await b.close()})()
