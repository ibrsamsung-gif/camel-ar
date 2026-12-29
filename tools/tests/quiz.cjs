const S=require('./helper.cjs');const o={w:430,h:820,dpr:1};
S(async p=>{ // quiz flow + tap picking + mute + home, real clicks
 await p.click('#school');await p.click('#here');await p.evaluate(()=>app.run(2));await p.click('#quiz');
 const step=async id=>{await p.evaluate(()=>app.run(2));const xy=await p.evaluate(id=>{const v=app.marks.list[id].p.clone().project(app.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,app.marks.list[id].a]},id);await p.mouse.click(xy[0],xy[1]);await p.waitForTimeout(150);return [id,...xy.map(x=>+x.toFixed(2)),await p.evaluate(()=>[app.playing?.name,app.quiz?.i])]};
 console.log(JSON.stringify([await step('foot'),await step('hump'),await step('nose'),await step('foot')]));
 await p.click('#mute');await p.click('#close');console.log(await p.evaluate(()=>app.mode));
},o)
