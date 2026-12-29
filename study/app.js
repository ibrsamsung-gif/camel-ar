// الاختبار القبلي والبعدي. كل شيء يُحفظ على هذا الجهاز وحده (localStorage)، ولا يُرسل شيء إلى أي خادم.
import { QUESTIONS, OPINION, TRUE_CM, lines } from './questions.js?v=2';

const KEY = 'study.v1', app = document.getElementById('app');
const LEVEL = { kids: 'الأطفال', school: 'الصفوف الأساسية' }, PHASE = { pre: 'القبلي', post: 'البعدي' };
let db = { dev: 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0], last: 0, list: [] };
try { db = JSON.parse(localStorage.getItem(KEY)) || db; } catch { /* نبدأ من جديد */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { return false; } };

const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); } e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const show = (...kids) => { app.replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0); };
const mix = a => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const num = (x, d = 1) => x == null ? '–' : String(+x.toFixed(d)).replace('-', '\u2212'), signed = x => x == null ? '–' : (x > 0 ? '\u200e+' : '\u200e') + num(x);

export const right = (p, phase) => p[phase].a.filter((v, i) => v === QUESTIONS[p.level][i].ok).length;
const miss = (p, phase) => Math.abs(p[phase].cm - TRUE_CM), whole = p => p.pre?.done && p.post?.done && p.obs?.length === TASKS.length;
// ورقة الملاحظة، ومؤشرات النجاح كما في القسم 8 من المقترح. لا تغيّرها هنا وحدها
const TASKS = ['عرض المجسم أمامه بالواقع المعزز', 'لمس أجزاء المجسم وسماع شرحها', 'أكمل أسئلة «اختبرني» في الموقع'], HOW = { 1: 'وحده', 0: 'بمساعدة أو لم يكملها' };
const GOAL = { size: 30, know: 2, tasks: 80 };


function home() {
  const done = db.list.filter(p => whole(p) && !p.trial).length;
  show(h('h1', {}, 'الاختبار القبلي والبعدي'),
    h('p', {}, 'هذه الصفحة للمشرف على الاختبار. سلّم الجهاز للطالب عند بدء الأسئلة فقط.'),
    h('div', { class: 'row' }, h('button', { class: 'main', onclick: add }, 'مشارك جديد'), h('button', { onclick: results, disabled: !done }, 'النتائج'), h('button', { onclick: csv, disabled: !db.list.length }, 'تنزيل ملف النتائج')),
    db.list.length ? h('div', { class: 'wide' }, h('table', {}, h('thead', {}, h('tr', {}, ['المشارك', 'المستوى', 'الخطوة التالية', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, [...db.list].reverse().map(p => h('tr', {}, h('td', {}, p.id), h('td', {}, LEVEL[p.level] + (p.trial ? '، تجريبية' : '')),
        h('td', {}, whole(p) ? 'اكتمل' : p.post?.done ? h('button', { onclick: () => last(p) }, 'المهمة الأخيرة') : p.pre?.done ? h('div', { class: 'row' }, h('button', { onclick: () => between(p) }, 'التجربة'), h('button', { onclick: () => begin(p, 'post') }, 'البعدي')) : h('button', { onclick: () => begin(p, 'pre') }, 'القبلي')),
        h('td', {}, h('button', { class: 'plain', onclick: () => drop(p), 'aria-label': 'حذف المشارك ' + p.id }, 'حذف'))))))) : h('p', { class: 'soft' }, 'لا يوجد مشاركون بعد.'),
    h('p', { class: 'note' }, 'النتائج محفوظة على هذا الجهاز وفي هذا المتصفح فقط. نزّل ملف النتائج في اليوم نفسه، لأن بعض المتصفحات تمحو المحفوظ بعد أيام.'));
}

function add() {
  let level = 'kids', trial = false; const ok = h('button', { class: 'main', disabled: true, onclick: () => {
    const p = { id: db.dev + String(++db.last).padStart(2, '0'), level, trial, day: new Date().toLocaleDateString('en-CA') };
    db.list.push(p); if (!save()) return broken(); begin(p, 'pre'); } }, 'ابدأ الاختبار القبلي');
  const ticks = ['موافقة ولي الأمر المكتوبة محفوظة لديّ (لمن هم دون 18 عامًا).', 'شرحت للطالب ما سنفعله، ووافق، ويعرف أنه يستطيع التوقف في أي وقت.'].map(t => h('label', { class: 'choice' }, h('input', { type: 'checkbox', onchange: () => { ok.disabled = !ticks.every(l => l.firstChild.checked); } }), h('span', {}, t)));
  show(h('h1', {}, 'مشارك جديد'),
    h('fieldset', {}, h('legend', {}, 'مستوى الأسئلة والشرح'), Object.entries(LEVEL).map(([k, t]) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'l', checked: k === level, onchange: () => { level = k; } }), t))),
    h('fieldset', {}, h('legend', {}, 'قبل البدء'), ticks),
    h('label', { class: 'choice' }, h('input', { type: 'checkbox', id: 'trial', onchange: e => { trial = e.target.checked; } }), h('span', {}, 'جلسة تجريبية لضبط الأسئلة والزمن، ولا تدخل في النتائج.')),
    h('p', { class: 'soft' }, 'لا تكتب اسم الطالب في أي مكان. يعطيه الجهاز رقمًا فقط.'),
    h('div', { class: 'row end' }, ok, h('button', { onclick: home }, 'رجوع')));
}

const drop = p => show(h('h1', {}, 'حذف المشارك ' + p.id), h('p', {}, 'تُحذف كل إجاباته من هذا الجهاز ولا يمكن استرجاعها.'), h('div', { class: 'row end' }, h('button', { class: 'main', onclick: () => { db.list = db.list.filter(x => x !== p); save(); home(); } }, 'احذف'), h('button', { onclick: home }, 'رجوع')));
const broken = () => show(h('h1', {}, 'تعذّر الحفظ'), h('p', {}, 'المتصفح يمنع الحفظ على هذا الجهاز. افتح الصفحة في نافذة عادية، لا خاصة، ثم حاول مرة أخرى.'), h('div', { class: 'row end' }, h('button', { onclick: () => location.reload() }, 'أعد المحاولة')));

// علامة الحائط أولًا، قبل أن يرى الطالب صور الأحجام
function begin(p, phase) {
  const r = p[phase] ||= { a: [], op: [] }; if (r.cm != null) return handOver(p, phase);
  const box = h('input', { id: 'cm', type: 'number', inputmode: 'numeric', min: 20, max: 600, 'aria-label': 'الارتفاع بالسنتيمتر', oninput: () => { go.disabled = !(box.value >= 20 && box.value <= 600); } });
  const go = h('button', { class: 'main', disabled: true, onclick: () => { r.cm = Math.round(+box.value); save(); handOver(p, phase); } }, 'التالي');
  show(h('h1', {}, `الاختبار ${PHASE[phase]}: علامة الحائط`), h('p', { class: 'soft' }, `المشارك ${p.id}`),
    h('ol', {}, ['يقف الطالب على بُعد مترين من الحائط.', 'اسأله: «لو وقف الجمل هنا، فإلى أين تصل قمة سنامه؟»', 'ارفع ورقة على الحائط ببطء من الأرض، حتى يقول «هنا».', 'قس الارتفاع من الأرض، واكتبه أنت.'].map(t => h('li', {}, t))),
    h('div', { class: 'row' }, box, h('b', {}, 'سنتيمترًا')), h('p', { class: 'note' }, phase === 'pre' ? 'لا تخبر الطالب بالارتفاع الصحيح، ولا بما قاله غيره.' : 'أزل علامة المرة الأولى قبل أن تسأله، ولا تذكّره بها.'),
    h('div', { class: 'row end' }, go, h('button', { onclick: home }, 'رجوع')));
}

const handOver = (p, phase) => show(h('h1', {}, 'سلّم الجهاز للطالب'),
  h('ul', {}, ['اقرأ له كل سؤال وكل اختيار بصوت واضح، بالكلمات نفسها للجميع.', 'لا تشرح ولا تلمّح. إن سأل فقل: «اختر ما تظنه صحيحًا».', '«لا أعرف» إجابة مقبولة.'].map(t => h('li', {}, t))),
  h('div', { class: 'row end' }, h('button', { class: 'main', onclick: () => ask(p, phase) }, 'ابدأ الأسئلة')));

function ask(p, phase) {
  const know = QUESTIONS[p.level], all = phase === 'post' ? [...know, ...OPINION] : know, r = p[phase], i = r.a.length + r.op.length;
  if (i >= all.length) { r.done = true; save(); return thanks(p, phase); }
  const q = all[i], fact = i < know.length; let pick = null;
  const next = h('button', { class: 'main', disabled: true, onclick: () => { if (fact) r.a.push(pick); else r.op.push(q.v[pick]); save(); ask(p, phase); } }, 'التالي');
  const press = (v, attrs, ...kids) => { const b = h('button', { 'aria-pressed': 'false', ...attrs, onclick: () => { pick = v; next.disabled = false; app.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b)); } }, ...kids); return b; };
  const none = fact ? press(-1, { class: 'opt none' }, 'لا أعرف') : null, idx = q.opts?.map((_, k) => k), pics = q.opts?.some(o => o.pic);
  const body = q.map
    ? [h('div', { class: 'map', style: `--r:${q.map.w / q.map.h}` }, h('img', { src: q.map.img, alt: '' }), h('div', { html: lines(q.map) }), q.map.at.map(([x, y], k) => press(k, { class: 'pin', style: `left:${x / q.map.w * 100}%;top:${y / q.map.h * 100}%`, 'aria-label': 'الرقم ' + (k + 1) }, String(k + 1)))), none]
    : h('div', { class: 'opts' + (pics ? ' pics' : '') + (q.opts.length === 5 ? ' faces' : '') }, (fact ? mix(idx) : idx).map((k, n) => press(k, { class: 'opt', 'data-k': k, html: q.opts[k].pic || null, 'aria-label': q.opts[k].t || 'الصورة ' + (n + 1) }, q.opts[k].t ? h('span', {}, q.opts[k].t) : null)), none);
  show(h('div', { id: 'dots', role: 'img', 'aria-label': `السؤال ${i + 1} من ${all.length}` }, all.map((_, k) => h('i', { class: k <= i ? 'on' : '' }))), h('h1', { class: 'ask' }, q.ask), q.note ? h('p', { class: 'soft' }, q.note) : null, ...[body].flat(), h('div', { class: 'row end' }, next));
}

const thanks = (p, phase) => show(h('h1', {}, 'شكرًا لكم!'), h('p', {}, 'انتهت الأسئلة. أعيدوا الجهاز إلى المشرف.'), h('div', { class: 'row end' }, h('button', { onclick: () => phase === 'pre' ? between(p) : last(p) }, 'للمشرف: متابعة')));

// المشرف يذكر المطلوب ولا يُري الطالب كيف يفعله، ثم يسجل ما رآه
const watch = (p, i, done) => h('fieldset', {}, h('legend', {}, TASKS[i]), h('div', { class: 'row' }, [1, 0].map(v => [v, HOW[v]]).map(([v, t]) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'o' + i, checked: p.obs?.[i] === +v, onchange: () => { (p.obs ||= [])[i] = +v; save(); done(); } }), t))));
const site = (path, t) => h('a', { class: 'btn', href: '../' + path, target: '_blank', rel: 'noopener' }, t);

function between(p) {
  const go = h('button', { class: 'main', disabled: true, onclick: () => begin(p, 'post') }, 'ابدأ الاختبار البعدي'), done = () => { go.disabled = p.obs?.[0] == null || p.obs?.[1] == null; };
  done();
  show(h('h1', {}, 'التجربة'), h('p', { class: 'soft' }, `المشارك ${p.id}، مستوى ${LEVEL[p.level]}`),
    h('p', {}, `سلّم الهاتف للطالب، وقل له ما المطلوب من دون أن تريه كيف. يختار «${p.level === 'kids' ? 'للأطفال' : 'للصفوف الأساسية'}»، ثم «عرض بالواقع المعزز» في كل محطة:`),
    h('ol', {}, ['الجمل بحجمه الحقيقي: المقدمة، ثم السنام، والأنف، والخُفّ، وحرارة الجسم. يقف الطالب بجانبه.', 'الكواكب: «الأحجام»، ثم «المسافات»، ثم نبتون.', 'الخلية: المقدمة، ثم النواة، والميتوكندريا، والغشاء.'].map(t => h('li', {}, t))),
    h('div', { class: 'row' }, site('animals/#camel', 'الجمل'), site('planets/#sizes', 'الكواكب'), site('biology/#cell', 'الخلية')),
    h('p', { class: 'note' }, 'استعمل هاتف أندرويد، لأن قياس الحجم مبني عليه. أخلِ المكان من العوائق قبل المشي، ولا تفتح «اختبرني» الآن، فأسئلته قريبة من أسئلتنا.'),
    h('h2', {}, 'ورقة الملاحظة: كيف أنجزها؟'), watch(p, 0, done), watch(p, 1, done),
    h('div', { class: 'row end' }, go, h('button', { onclick: home }, 'القائمة')));
}

function last(p) {
  const end = h('button', { class: 'main', disabled: true, onclick: home }, 'إنهاء الجلسة'), done = () => { end.disabled = !whole(p); }; done();
  show(h('h1', {}, 'المهمة الأخيرة'), h('p', { class: 'soft' }, `المشارك ${p.id}`),
    h('p', {}, 'افتح الجمل، واطلب من الطالب أن يختار «استكشف هنا»، ثم «اختبرني»، ويجيب عن الأسئلة الثلاثة وحده.'), h('div', { class: 'row' }, site('animals/#camel', 'الجمل')),
    h('h2', {}, 'ورقة الملاحظة: كيف أنجزها؟'), watch(p, 2, done), h('div', { class: 'row end' }, end, h('button', { onclick: home }, 'القائمة')));
}

const table = (head, rows) => h('div', { class: 'wide' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(t => h('th', {}, t)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(t => h('td', {}, t)))))));
// المؤشرات الثلاثة التي تُحسب هنا. PSSUQ وفحص فتح الواقع المعزز على الورق
function marks(ps) {
  const a = mean(ps.map(p => miss(p, 'pre'))), b = mean(ps.map(p => miss(p, 'post')));
  return { a, b, size: a ? (a - b) / a * 100 : null, know: mean(ps.map(p => right(p, 'post') - right(p, 'pre'))), tasks: ps.length ? ps.filter(p => p.obs.every(v => v === 1)).length / ps.length * 100 : null };
}
function results() {
  const all = db.list.filter(p => whole(p) && !p.trial), m = marks(all), by = Object.keys(LEVEL).map(l => [LEVEL[l], all.filter(p => p.level === l)]).filter(x => x[1].length), parts = by.length > 1 ? [...by, ['الجميع', all]] : by, avg = (ps, f) => mean(ps.map(f));
  const met = (v, goal) => v == null ? '–' : v >= goal - 1e-9 ? 'تحقق' : 'لم يتحقق', pct = v => v == null ? '–' : num(v, 0) + '%';
  show(h('h1', {}, 'النتائج'), h('p', {}, `عدد المشاركين الذين أكملوا الجلسة: ${all.length}. لا تُحسب الجلسات التجريبية ولا غير المكتملة، والأرقام من هذا الجهاز فقط.`),
    h('h2', {}, 'مؤشرات النجاح'), table(['المعيار', 'النتيجة', 'المؤشر', ''], [
      ['إدراك الحجم: انخفاض متوسط الخطأ', pct(m.size), '30% على الأقل', met(m.size, GOAL.size)],
      ['المعرفة: زيادة الإجابات الصحيحة', signed(m.know), 'إجابتان في المتوسط', met(m.know, GOAL.know)],
      ['التفاعل: أكملوا المهام الثلاث دون مساعدة', pct(m.tasks), '80% من المشاركين', met(m.tasks, GOAL.tasks)]]),
    h('p', { class: 'soft' }, 'سهولة الاستخدام للبالغين (PSSUQ) وفحص فتح الواقع المعزز يُحسبان من ورقتيهما في ملف Word.'),
    h('h2', {}, 'المعرفة: متوسط الدرجة من 8'), table(['المستوى', 'العدد', 'قبل', 'بعد', 'الفرق', 'تحسّن', 'تراجع'], parts.map(([n, ps]) => { const d = ps.map(p => right(p, 'post') - right(p, 'pre')); return [n, ps.length, num(avg(ps, p => right(p, 'pre'))), num(avg(ps, p => right(p, 'post'))), signed(mean(d)), d.filter(v => v > 0).length, d.filter(v => v < 0).length]; })),
    h('h2', {}, 'إدراك الحجم: متوسط الخطأ بالسنتيمتر'), h('p', { class: 'soft' }, `الفرق بين علامة الحائط وارتفاع السنام الصحيح (${TRUE_CM} سم). الأقل أفضل.`), table(['المستوى', 'قبل', 'بعد', 'الانخفاض'], parts.map(([n, ps]) => { const x = marks(ps); return [n, num(x.a), num(x.b), pct(x.size)]; })),
    h('h2', {}, 'التفاعل: أنجزها وحده'), table(['المهمة', 'العدد'], TASKS.map((t, i) => [t, `${all.filter(p => p.obs[i] === 1).length} من ${all.length}`])),
    h('h2', {}, 'رأي الطلاب بعد التجربة'), table(['المستوى', ...OPINION.map(o => `${o.short} (من ${o.max})`)], parts.map(([n, ps]) => [n, ...OPINION.map((_, i) => num(avg(ps, p => p.post.op[i])))])),
    Object.keys(LEVEL).map(l => { const ps = all.filter(p => p.level === l); return ps.length ? [h('h2', {}, `الإجابات الصحيحة لكل سؤال: ${LEVEL[l]}`), table(['السؤال', 'قبل', 'بعد'], QUESTIONS[l].map((q, i) => [q.short, ...['pre', 'post'].map(f => `${ps.filter(p => p[f].a[i] === q.ok).length} من ${ps.length}`)]))] : null; }).flat(),
    h('p', { class: 'note' }, 'العينة صغيرة ودون مجموعة مقارنة، فالنتائج مؤشرات أولية: تبيّن هل تحسّن الطلاب، ولا تثبت أن الواقع المعزز وحده هو السبب.'),
    h('div', { class: 'row end' }, h('button', { class: 'main', onclick: csv }, 'تنزيل ملف النتائج'), h('button', { onclick: home }, 'رجوع')));
}

function csv() {
  const Q = [...Array(8).keys()], word = (p, i, v) => v == null ? '' : v < 0 ? 'لا أعرف' : v === QUESTIONS[p.level][i].ok ? 'صحيح' : 'خطأ';
  const head = ['المشارك', 'التاريخ', 'المستوى', 'جلسة تجريبية', 'الحائط قبل (سم)', 'الحائط بعد (سم)', 'خطأ الحجم قبل', 'خطأ الحجم بعد', 'الدرجة قبل', 'الدرجة بعد', 'فرق الدرجة', ...Q.map(i => `س${i + 1} قبل`), ...Q.map(i => `س${i + 1} بعد`), ...TASKS, ...OPINION.map(o => `${o.short} (من ${o.max})`)];
  const rows = db.list.map(p => { const a = p.pre?.done, b = p.post?.done; return [p.id, p.day, LEVEL[p.level], p.trial ? 'نعم' : 'لا', p.pre?.cm, p.post?.cm, p.pre?.cm != null ? miss(p, 'pre') : '', p.post?.cm != null ? miss(p, 'post') : '', a ? right(p, 'pre') : '', b ? right(p, 'post') : '', a && b ? right(p, 'post') - right(p, 'pre') : '', ...Q.map(i => word(p, i, p.pre?.a[i])), ...Q.map(i => word(p, i, p.post?.a[i])), ...TASKS.map((_, i) => HOW[p.obs?.[i]]), ...OPINION.map((_, i) => p.post?.op[i])]; });
  const text = '\ufeff' + [head, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: `نتائج-الاختبار-${db.dev}.csv` }); document.body.append(a); a.click(); a.remove();
}
home();
