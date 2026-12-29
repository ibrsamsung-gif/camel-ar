"""يرسم توقيعي صاحب المشروع والمشرف من خط Noto Nastaliq Urdu (رخصة SIL OFL 1.1) مسارات متجهة، ويضيف تحت كل اسم جرّة قلم.
الاستعمال: pip install fonttools uharfbuzz brotli ثم python3 tools/build_signature.py <ملف الخط woff2>
يكتب share/sign.js. لتغيير اسم: عدّل NAMES وأعد التشغيل، ثم ارفع رقم sign.js في home/app.js وshare/nav.js وguide وrights."""
import io, math, pathlib, sys
import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
# جرّة القلم: من (س، ص) إلى (س، ص) كنسب من عرض الاسم، وانحناؤها، وأعرض نقطة فيها
NAMES = {'owner': ('إبراهيم خلف', (.80, .30, -.02, .10, .17, 34)), 'guide': ('د. بشار طاحينة', (.70, .16, .02, .08, .13, 30))}
font = TTFont(sys.argv[1]); buf = io.BytesIO(); font.flavor = None; font.save(buf); face = hb.Face(buf.getvalue()); hf = hb.Font(face); glyphs = font.getGlyphSet(); order = font.getGlyphOrder()

UPM = font['head'].unitsPerEm
def name(text):                                            # كلمة كلمة، لأن ملف الخط العربي بلا مسافة ولا نقطة لاتينية
    x, out, dots = 0, [], []
    for word in reversed(text.split()):
        if word.endswith('.'): dots.append((x + UPM * .09, UPM * .04)); x += UPM * .16
        b = hb.Buffer(); b.add_str(word.rstrip('.')); b.guess_segment_properties(); hb.shape(hf, b); y = 0
        for i, p in zip(b.glyph_infos, b.glyph_positions): out.append((order[i.codepoint], x + p.x_offset, y + p.y_offset)); x += p.x_advance; y += p.y_advance
        x += UPM * .16
    return out, dots
def swash(x0, y0, x1, y1, bend, thick):                    # خط يبدأ رفيعًا، يثقل في وسطه، وينتهي مدببًا
    cx, cy = [(x0, y0), (x0 * .62 + x1 * .38, y0 - bend * 1.15), (x0 * .3 + x1 * .7, y1 - bend * .55), (x1, y1)], []
    P = lambda t: tuple(sum(c * p[k] for c, p in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3), cx)) for k in (0, 1))
    up, down = [], []
    for i in range(41):
        t = i / 40; x, y = P(t); a, b = P(max(0, t - .01)), P(min(1, t + .01)); d = math.hypot(b[0] - a[0], b[1] - a[1]); w = thick * math.sin(math.pi * t ** .75) ** 1.2 / 2 + 1.5
        nx, ny = -(b[1] - a[1]) / d * w, (b[0] - a[0]) / d * w; up.append((x + nx, y + ny)); down.append((x - nx, y - ny))
    return up + down[::-1]

out = {}
for key, (text, (a, ya, b, yb, bend, thick)) in NAMES.items():
    g, dots = name(text); bp = BoundsPen(glyphs)
    for n, x, y in g: glyphs[n].draw(TransformPen(bp, (1, 0, 0, 1, x, y)))
    l, lo, r, hi = bp.bounds; w = r - l; line = swash(l + w * a, lo + w * ya * .3, l + w * b, lo + w * yb * .3, w * bend * .7, thick * w / 3000 * 1.6)
    lo = min(lo, min(y for _, y in line)); l = min(l, min(x for x, _ in line)); k = 100 / UPM; R = UPM * .05; pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    for n, x, y in g: glyphs[n].draw(TransformPen(pen, (k, 0, 0, -k, (x - l) * k, (hi - y) * k)))
    d = pen.getCommands() + 'M' + 'L'.join(f'{(x - l) * k:.1f} {(hi - y) * k:.1f}' for x, y in line) + 'Z'
    for x, y in dots: q = [(x + R, y + R * .2), (x + R * .1, y + R * 1.7), (x - R, y + R), (x - R * .1, y - R * .5)]; d += 'M' + 'L'.join(f'{(u - l) * k:.1f} {(hi - v) * k:.1f}' for u, v in q) + 'Z'
    out[key] = f'<svg viewBox="0 0 {(r - l) * k:.0f} {(hi - lo) * k:.0f}" style="height:{(hi - lo) / UPM:.2f}em" role="img" aria-label="{text}"><path d="{d}"/></svg>'; print(key, len(d), round((r - l) * k))
js = '// توقيع صاحب المشروع والمشرف. الملف مولّد من tools/build_signature.py فلا تعدّله باليد\n' + ''.join(f"const {k} = '{v}';\n" for k, v in out.items())
js += "export const SIGN = `<span class=\"owner\">${owner}</span><i></i><span class=\"guide\"><small>إشراف</small>${guide}</span>`;\n"
(pathlib.Path(__file__).resolve().parents[1] / 'share/sign.js').write_text(js)
