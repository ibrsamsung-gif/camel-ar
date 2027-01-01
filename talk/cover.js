// الغلاف المتحرك: رسم العالم نفسه من طبقاته (talk/img/cover، نسخة من home/cover). المواضع بنصف قطر القرص من مركزه: x، y، العرض، الارتفاع، نوع الحركة، العمق
const PARTS = [
  ['giraffe', -.36, -.28, .4086, .6276, 'neck', 2], ['horse', .62, -.07, .3057, .2581, 'breath', 3], ['elephant', -.66, -.085, .4429, .4076, 'breath', 4], ['wolf', -.08, -.02, .1943, .1981, 'breath', 4], ['camel', .2, -.055, .3819, .4476, 'breath', 5], ['lion', .56, .065, .2629, .2781, 'breath', 6],
  ['heart', -.33, .445, .441, .6038, 'beat', 3], ['cell', .33, .445, .5952, .5533, 'cell', 3], ['water', -.24, .8, .2419, .2152, 'swim', 4], ['water1', .02, .745, .1771, .1638, 'swim', 2], ['water2', .03, .9, .1819, .16, 'swim', 5], ['salt', .28, .8, .3695, .3686, 'rock', 3], 0,
  ['jupiter', -.77, -.63, .5933, .5933, 'float', 9], ['saturn', .66, -.76, 1.0086, .7876, 'tilt', 11], ['earth', -.12, -.76, .4638, .4638, 'float', 6], ['moon', .13, -.86, .0933, .0933, 'orbit', 6], ['mars', .27, -.6, .2438, .2438, 'float', 4], ['neptune', -.42, -.93, .2733, .2733, 'float', 5],
  ['hummingbird', .93, -.2, .5076, .4038, 'hover', 12], ['chameleon', -.93, .2, .4848, .4333, 'neck', 9], ['water3', .62, .93, .379, .3667, 'swim', 12], ['water4', -.6, .98, .321, .3143, 'swim', 10], ['water5', .33, 1.12, .1238, .1133, 'swim', 8],
];
const PLANETS = ['jupiter', 'earth', 'mars', 'neptune', 'moon'];

export function makeCover(cover, { sound }) {
  const plain = cover.querySelector('.world-art'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; if (still) return;
  const w = document.createElement('div'), img = n => `<img src="talk/img/cover/${n}.webp" alt="" draggable="false">`; w.className = 'world-live'; w.setAttribute('role', 'img'); w.setAttribute('aria-label', plain.alt);
  w.innerHTML = `<div class="flat">${img('disc')}</div>` + PARTS.map((p, i) => p ? `<div class="part" data-id="${p[0]}" style="left:${(p[1] - p[3] / 2 + 1) * 50}%;top:${(p[2] - p[4] / 2 + 1) * 50}%;width:${p[3] * 50}%;height:${p[4] * 50}%;--d:${p[6]};--i:${i}"><div class="m-${p[5]}">${img(p[0])}</div></div>` : `<div class="flat">${img('shade')}</div><div class="glint"></div>`).join('');
  plain.style.opacity = 0; const late = new Promise((_, no) => setTimeout(no, 9000));
  // تظهر الطبقات معًا بعد اكتمالها. وإن تعثر بعضها يبقى الرسم الثابت
  Promise.race([Promise.all([...w.querySelectorAll('img')].map(i => i.decode().catch(() => new Promise((ok, no) => { i.onload = ok; i.onerror = () => setTimeout(() => { i.onerror = no; i.src = i.src.split('?')[0] + '?r=1'; }, 800); i.src = i.src; })))), late]).then(() => { plain.replaceWith(w); cover.classList.add('live'); setTimeout(measure, 3500); }, () => { plain.style.opacity = ''; });

  // عمق خفيف يتبع الإصبع أو المؤشر
  const parts = () => w.querySelectorAll('.part'); let ask = 0;
  addEventListener('pointermove', e => { if (ask || !cover.classList.contains('on')) return; ask = requestAnimationFrame(() => { ask = 0; w.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); w.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3)); }); });
  w.addEventListener('click', e => { const p = e.target.closest('.part'); if (!p) return; const id = p.dataset.id, el = p.querySelector('img'); sound.play('pop');
    el.animate(PLANETS.includes(id) ? [{ rotate: '0deg', scale: 1 }, { scale: 1.16, offset: .4 }, { rotate: '360deg', scale: 1 }] : id === 'heart' ? [1, 1.16, .97, 1.12, 1].map(scale => ({ scale })) : /water|cell|salt|saturn/.test(id) ? [{ rotate: '0deg', scale: 1 }, { rotate: '-14deg', scale: 1.14 }, { rotate: '9deg', scale: .98 }, { rotate: '0deg', scale: 1 }] : [{ translate: '0 0' }, { translate: '0 -14%', scale: '1.05 1.08' }, { translate: '0 0', scale: '1.05 .94' }, { translate: '0 0', scale: 1 }], { duration: PLANETS.includes(id) ? 1300 : 720, easing: 'cubic-bezier(.3,.1,.3,1)' }); });

  // حاسوب بطيء: تُخفف الحركة ولا تُمس جودة الصور
  function measure() { if (!cover.classList.contains('on') || document.hidden) return; let n = 0; const t = performance.now(), f = now => { n++; if (now - t < 2000) requestAnimationFrame(f); else { w.dataset.fps = Math.round(n / (now - t) * 1000); if (w.dataset.fps < 38) cover.classList.add('calm'); } }; requestAnimationFrame(f); }
}
