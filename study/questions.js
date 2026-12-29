// أسئلة الاختبار القبلي والبعدي. الأسئلة نفسها قبل التجربة وبعدها، وكل إجابة واردة في شرح الموقع نفسه.
// ok رقم الإجابة الصحيحة في القائمة (يبدأ من 0). ترتيب الظهور يخلطه app.js. src مكان المعلومة في الموقع.
const at = f => new URL('img/' + f, import.meta.url).href;
const HUMP = 2.15;   // ارتفاع قمة السنام في مجسم الموقع بالمتر (animals/camel/animal.json)

const CHILD = '<circle cx="20" cy="13" r="12"/><path d="M12 28h16a8 8 0 0 1 8 8v24a3.500 3.500 0 0 1-7 0V42h-1v58a4.500 4.500 0 0 1-7.500 0V68h-1v32a4.500 4.500 0 0 1-7.500 0V42h-1v18a3.500 3.500 0 0 1-7 0V36a8 8 0 0 1 8-8z"/>';
// طفل ثابت الحجم وجمل يتغير: k ارتفاع السنام مقسومًا على طول الطفل
const beside = (k, h) => { const H = 210, c = h * k, w = c * 1347 / 1063, kid = h * .4, x = (330 - w - kid - 14) / 2;
  return `<svg class="tall" viewBox="0 0 330 ${H}" aria-hidden="true"><path d="M0 ${H - 5}H330" stroke="#c9b79f" stroke-width="2"/><image href="${at('sil.webp')}" x="${x}" y="${H - 5 - c}" width="${w}" height="${c}"/><svg x="${x + w + 14}" y="${H - 5 - h}" width="${kid}" height="${h}" viewBox="0 0 40 103" fill="#2b1420">${CHILD}</svg></svg>`; };
const pair = (j, e) => `<svg viewBox="0 0 330 160" aria-hidden="true"><rect width="330" height="160" rx="12" fill="#120810"/><image href="${at('jupiter.webp')}" x="${100 - j / 2}" y="${80 - j / 2}" width="${j}" height="${j}"/><image href="${at('earth.webp')}" x="${245 - e / 2}" y="${80 - e / 2}" width="${e}" height="${e}"/>${e < 20 ? `<circle cx="245" cy="80" r="${e / 2 + 9}" fill="none" stroke="#ffc266" stroke-width="2"/>` : ''}</svg>`;
const ball = f => `<svg viewBox="0 0 330 160" aria-hidden="true"><rect width="330" height="160" rx="12" fill="#120810"/><image href="${at(f)}" x="105" y="20" width="120" height="120"/></svg>`;
const draw = s => `<svg viewBox="0 0 330 130" aria-hidden="true">${s}</svg>`;
const DROP = draw('<path d="M165 12c22 32 36 50 36 70a36 36 0 0 1-72 0c0-20 14-38 36-70z" fill="#3d8fc6"/><path d="M146 84a19 19 0 0 0 15 19" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>');
const FAT = draw('<path d="M108 60 148 38h82l-38 22z" fill="#ffe49a"/><path d="M108 60h84v44h-84z" fill="#f6c94e"/><path d="M192 60l38-22v44l-38 22z" fill="#dda930"/>');
const BONE = draw('<path d="M131 48a13 13 0 1 0-20 13 13 13 0 1 0 20 13h68a13 13 0 1 0 20-13 13 13 0 1 0-20-13z" fill="#fffaf0" stroke="#8b7765" stroke-width="4" stroke-linejoin="round"/>');
const APPLE = draw('<path d="M165 42c-12-10-44-8-44 26 0 26 20 50 32 50 6 0 8-3 12-3s6 3 12 3c12 0 32-24 32-50 0-34-32-36-44-26z" fill="#c6362c"/><path d="M165 42c0-12 4-20 11-26" fill="none" stroke="#6b4226" stroke-width="5" stroke-linecap="round"/><path d="M176 28c6-12 18-14 26-12-2 12-14 18-26 12z" fill="#5f9a45"/>');
const LENTIL = draw('<ellipse cx="165" cy="72" rx="15" ry="11" fill="#b56a2b"/><ellipse cx="161" cy="68" rx="6" ry="3" fill="#e0a56a"/>');
const NONE = draw('<circle cx="165" cy="66" r="42" fill="none" stroke="#8b7765" stroke-width="3" stroke-dasharray="7 9" stroke-linecap="round"/>');

const CAMEL = { img: at('camel.webp'), w: 640, h: 800, at: [[575, 65], [95, 95], [170, 690]], tip: [[455, 175], [262, 92], [325, 735]], names: ['السنام', 'الأنف', 'القدم'] };
const CELL = { img: at('cell.webp'), w: 540, h: 510, at: [[250, 48], [425, 462], [488, 70]], tip: [[250, 190], [318, 378], [400, 195]], names: ['النواة', 'الميتوكندريا', 'جهاز غولجي'] };

export const lines = m => `<svg viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true">${m.at.map(([x, y], i) => { const [a, b] = m.tip[i]; return `<path d="M${x} ${y}L${a} ${b}" stroke="#2b1420" stroke-width="9" stroke-linecap="round"/><path d="M${x} ${y}L${a} ${b}" stroke="#ffc266" stroke-width="4"/><circle cx="${a}" cy="${b}" r="9" fill="#ffc266" stroke="#2b1420" stroke-width="3"/>`; }).join('')}</svg>`;
export const TRUE_CM = HUMP * 100;
export const QUESTIONS = {
  kids: [
    { ask: 'أي صورة تُظهر الجمل بحجمه الصحيح بجانب طفل؟', opts: [{ pic: beside(.8, 58) }, { pic: beside(1.79, 58) }, { pic: beside(3.4, 58) }], ok: 1, short: 'حجم الجمل بجانب طفل', src: 'الجمل بحجمه الحقيقي' },
    { ask: 'ماذا يوجد داخل سنام الجمل؟', opts: [{ pic: DROP, t: 'ماء' }, { pic: FAT, t: 'دهون' }, { pic: BONE, t: 'عظام' }], ok: 1, short: 'ما في السنام', src: 'الجمل: السنام' },
    { ask: 'هبّت الرياح وطار الرمل. ماذا يغلق الجمل؟', map: CAMEL, ok: 1, short: 'ما يغلقه الجمل', src: 'الجمل: الأنف' },
    { ask: 'ما الذي يساعد الجمل على المشي فوق الرمل؟', map: CAMEL, ok: 2, short: 'المشي على الرمل', src: 'الجمل: الخُفّ' },
    { ask: 'أي كوكب هو الأبعد عن الشمس؟', opts: [{ pic: ball('mars.webp'), t: 'المريخ' }, { pic: ball('earth.webp'), t: 'الأرض' }, { pic: ball('neptune.webp'), t: 'نبتون' }], ok: 2, short: 'أبعد كوكب', src: 'الكواكب: المسافات ونبتون' },
    { ask: 'أي صورة تُظهر المشتري والأرض بالحجم الصحيح؟', note: 'المشتري عن اليسار، والأرض الزرقاء عن اليمين', opts: [{ pic: pair(110, 110) }, { pic: pair(132, 12) }, { pic: pair(40, 130) }], ok: 1, short: 'حجم الأرض والمشتري', src: 'الكواكب: الأحجام' },
    { ask: 'كم حجم الخلية في أجسامنا؟', opts: [{ pic: APPLE, t: 'مثل التفاحة' }, { pic: LENTIL, t: 'مثل حبة العدس' }, { pic: NONE, t: 'أصغر من أن نراها بعيوننا' }], ok: 2, short: 'حجم الخلية', src: 'الخلية: المقدمة' },
    { ask: 'أين توجد تعليمات الخلية؟', map: CELL, ok: 0, short: 'تعليمات الخلية', src: 'الخلية: النواة' },
  ],
  school: [
    { ask: 'أي صورة تُظهر الجمل بحجمه الصحيح بجانب طالب طوله متر ونصف؟', opts: [{ pic: beside(.8, 74) }, { pic: beside(1.43, 74) }, { pic: beside(2.6, 74) }], ok: 1, short: 'حجم الجمل بجانب طالب', src: 'الجمل بحجمه الحقيقي' },
    { ask: 'ماذا يخزن الجمل في سنامه؟', opts: [{ t: 'ماء' }, { t: 'دهون' }, { t: 'أملاح' }], ok: 1, short: 'ما في السنام', src: 'الجمل: السنام' },
    { ask: 'كيف يحافظ الجمل على ماء جسمه في الحر؟', opts: [{ t: 'يستعمل ماءً مخزنًا في سنامه' }, { t: 'تتغير حرارة جسمه، فيتعرق أقل' }, { t: 'يتعرق كثيرًا، فيبرد جسمه' }], ok: 1, short: 'حفظ ماء الجسم', src: 'الجمل: حرارة الجسم' },
    { ask: 'لماذا لا يغوص خُفّ الجمل في الرمل؟', opts: [{ t: 'لأنه صلب، فيثبت فوق حبات الرمل' }, { t: 'لأنه صغير، فيلمس الرمل لمسًا خفيفًا' }, { t: 'لأنه عريض، فيوزع الوزن على مساحة أوسع' }], ok: 2, short: 'خُفّ الجمل', src: 'الجمل: الخُفّ' },
    { ask: 'لو وضعنا الأرض على بُعد متر واحد من الشمس، فأين نضع نبتون؟', opts: [{ t: 'على بُعد 8 أمتار' }, { t: 'على بُعد 30 مترًا' }, { t: 'على بُعد 300 متر' }], ok: 1, short: 'بُعد نبتون', src: 'الكواكب: المسافات' },
    { ask: 'أي صورة تُظهر المشتري والأرض بالحجم الصحيح؟', note: 'المشتري عن اليسار، والأرض الزرقاء عن اليمين', opts: [{ pic: pair(132, 44) }, { pic: pair(132, 12) }, { pic: pair(132, 4.4) }], ok: 1, short: 'حجم الأرض والمشتري', src: 'الكواكب: الأحجام' },
    { ask: 'أي جزء يزوّد الخلية بالطاقة؟', map: CELL, ok: 1, short: 'طاقة الخلية', src: 'الخلية: الميتوكندريا' },
    { ask: 'ما وظيفة الغشاء الخلوي؟', opts: [{ t: 'يحوّل الغذاء إلى طاقة' }, { t: 'يحفظ المادة الوراثية' }, { t: 'يتحكم في ما يدخل وما يخرج' }], ok: 2, short: 'وظيفة الغشاء', src: 'الخلية: الغشاء' },
  ],
};

const face = (m, e = '') => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#ffc266" stroke="#2b1420" stroke-width="3"/><circle cx="22" cy="26" r="3.600" fill="#2b1420"/><circle cx="42" cy="26" r="3.600" fill="#2b1420"/><path d="${m}" fill="${e || 'none'}" stroke="#2b1420" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FACES = [['سيئ جدًا', 'M18 48c6-11 22-11 28 0'], ['سيئ', 'M20 45c6-5 18-5 24 0'], ['عادي', 'M20 42h24'], ['جيد', 'M20 39c6 7 18 7 24 0'], ['رائع', 'M17 37h30c-1 18-29 18-30 0z', '#fff']].map(([t, m, e]) => ({ t, pic: face(m, e) }));
// رأي الطالب بعد التجربة، لا يدخل في درجة المعرفة. v قيمة كل اختيار
export const OPINION = [
  { ask: 'كيف كانت التجربة؟', opts: FACES, v: [1, 2, 3, 4, 5], max: 5, short: 'رأيه في التجربة' },
  { ask: 'كيف كان استخدامها؟', opts: [['صعب جدًا', 0], ['صعب', 1], ['متوسط', 2], ['سهل', 3], ['سهل جدًا', 4]].map(([t, i]) => ({ t, pic: FACES[i].pic })), v: [1, 2, 3, 4, 5], max: 5, short: 'سهولة الاستخدام' },
  { ask: 'هل تريدون أن تجربوها مرة أخرى؟', opts: [{ t: 'لا' }, { t: 'ربما' }, { t: 'نعم' }], v: [1, 2, 3], max: 3, short: 'الرغبة في التكرار' },
];
