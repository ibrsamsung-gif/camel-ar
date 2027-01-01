// شريحة الصوتين: مقطع «السنام» نفسه بصوت الأطفال وبصوت المرحلة الأساسية. التسجيلان من animals/camel/audio بجودتهما الأصلية (الأول مقصوص عند نهاية جملة)
// الأسطر: [بداية الجملة بالثواني، نصها]. والموجة شدة الصوت الحقيقية في المقطع
const VOICES = [
  { file: 'kids', who: 'للأطفال', voice: 'صوت امرأة', lines: [[0, 'هذا سنام الجمل.'], [2.7, 'هل فيه ماء؟'], [4.2, 'كلّا!'], [5.3, 'بل فيه دهون، تعطي الجمل طاقة حين لا يجد طعامًا.']],
    wave: [3, 90, 75, 73, 19, 3, 73, 88, 63, 67, 87, 18, 1, 2, 69, 50, 65, 58, 49, 3, 1, 59, 100, 98, 24, 1, 25, 43, 74, 88, 64, 76, 94, 23, 2, 37, 87, 56, 68, 89, 37, 52, 57, 46, 1, 45, 93, 75, 43, 57, 45, 80, 87, 53, 1, 0] },
  { file: 'school', who: 'للمرحلة الأساسية', voice: 'صوت رجل', lines: [[0, 'يظن كثيرون أن السنام خزان ماء.'], [2.45, 'لكنه في الحقيقة مخزن دهون،'], [5, 'يعيش عليها الجمل حين يقل الطعام.'], [7.6, 'وإذا طال الجوع،'], [8.95, 'صغر السنام ومال إلى أحد الجانبين.']],
    wave: [75, 82, 66, 96, 85, 68, 82, 73, 68, 55, 6, 1, 67, 82, 80, 56, 57, 65, 78, 70, 79, 87, 50, 2, 50, 67, 95, 63, 91, 63, 91, 71, 69, 81, 56, 1, 59, 68, 77, 63, 83, 8, 0, 55, 100, 51, 88, 92, 94, 77, 56, 62, 73, 49, 4, 0] },
];

export function makeVoices(box) {
  const cards = VOICES.map((v, i) => {
    const b = document.createElement('button'), a = new Audio('talk/audio/' + v.file + '.mp3'); a.preload = 'auto'; b.className = 'voice ' + v.file; b.setAttribute('aria-label', `استمع: ${v.who}، ${v.voice}`);
    b.innerHTML = `<span class="play"><svg viewBox="0 0 24 24"><path class="go" d="M8 5.500v13l11-6.500z"/><path class="halt" d="M7 6h3.500v12H7zM13.500 6H17v12h-3.500z"/></svg></span><b>${v.who}</b><small>${v.voice}</small><span class="wave">${v.wave.map(h => `<i style="height:${Math.max(7, h)}%"></i>`).join('')}</span><span class="say">${v.lines.map(l => `<span>${l[1]}</span>`).join(' ')}</span>`;
    const bars = [...b.querySelectorAll('i')], lines = [...b.querySelectorAll('.say span')];
    const paint = () => { const t = a.currentTime, on = !a.paused, p = t / (a.duration || 12) * bars.length; bars.forEach((x, n) => { x.classList.toggle('past', n < p); x.classList.toggle('beat', on && Math.abs(n - p) < 3); }); lines.forEach((l, n) => l.classList.toggle('now', on && t >= v.lines[n][0] && !(t >= v.lines[n + 1]?.[0]))); b.classList.toggle('on', on); if (on) requestAnimationFrame(paint); };
    a.onplay = paint; a.onpause = paint; a.onended = () => { a.currentTime = 0; paint(); };
    b.onclick = () => a.paused ? play(i) : stop(); box.append(b); return { a, paint };
  });
  const stop = () => cards.forEach(c => { c.a.pause(); c.a.currentTime = 0; c.paint(); });
  const play = i => { stop(); cards[i].a.play().catch(() => {}); };
  return { play, stop, get on() { return cards.some(c => !c.a.paused); } };
}
