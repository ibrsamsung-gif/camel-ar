"""يبني صور أسطح الكواكب في planets/img من الأصول العامة. الاستخدام: python3 build_textures.py <مجلد الأصول>
الأصول (كلها ملكية عامة، والروابط في CREDITS.md): eday.jpg enight.jpg clouds.jpg emask.jpg eh.jpg mars.jpg marsh.png merc.jpg merch.png moon.jpg moonh.png jup.jpg stars.csv
الزهرة وزحل وأورانوس ونبتون وحلقات زحل مرسومة هنا برمجيًا، لأنه لا خرائط عامة عالية الدقة لها.
"""
import sys, csv, pathlib, numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
S = pathlib.Path(sys.argv[1]); O = pathlib.Path(__file__).resolve().parents[2] / 'planets/img'; O.mkdir(parents=True, exist_ok=True)
L = Image.LANCZOS
def save(im, name, hi, q=86):
    for tag, w in (('', 1024), ('_hi', hi)):
        im.resize((w, w // 2), L).save(O / f'{name}{tag}.jpg', quality=q, subsampling=0 if tag == '' else 2, optimize=True)
def adj(im, gain=(1, 1, 1), gamma=1., sat=1.):
    a = (np.asarray(im.convert('RGB'), np.float32) / 255) ** gamma * np.float32(gain); m = a.mean(2, keepdims=True)
    return Image.fromarray((np.clip(m + (a - m) * sat, 0, 1) * 255).astype(np.uint8))
def gray16(p, w=2048):
    a = np.asarray(Image.open(S / p)); a = a[..., 0] if a.ndim == 3 else a; a = a.astype(np.float32); lo, hi = np.percentile(a, [.1, 99.9])
    return Image.fromarray((np.clip((a - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8)).resize((w, w // 2), L)

# ---------- الصخرية، من خرائط ناسا ----------
save(adj(Image.open(S / 'eday.jpg').resize((4096, 2048), L), gamma=.86, sat=1.06), 'earth', 4096, 85)
n = np.asarray(Image.open(S / 'enight.jpg').convert('RGB').resize((4096, 2048), L), np.float32) / 255
lights = np.clip((n[..., 0] - n[..., 2] * .8 - .03) * 2.2, 0, 1) ** .8                # الأضواء صفراء والأرض زرقاء في الأصل
cl = np.asarray(Image.open(S / 'clouds.jpg').convert('L').resize((4096, 2048), L), np.float32) / 255
sea = 1 - np.clip((np.asarray(Image.open(S / 'emask.jpg').convert('L').resize((4096, 2048), L), np.float32) / 255 - .8) / .15, 0, 1)
pack = Image.fromarray((np.dstack([lights, cl, sea]) * 255).astype(np.uint8))
pack.resize((1024, 512), L).save(O / 'earth_x.jpg', quality=88, subsampling=0); pack.save(O / 'earth_x_hi.jpg', quality=78, subsampling=0, optimize=True)
a = np.asarray(Image.open(S / 'mars.jpg').convert('RGB'), np.float32) / 255; ice = np.clip((a.min(2, keepdims=True) - .45) / .2, 0, 1)
a[..., 2] = np.minimum(a[..., 2], a[..., 1] * .80) * (1 - ice[..., 0]) + a[..., 2] * ice[..., 0]; a[..., 0] = np.maximum(a[..., 0], a[..., 1] * 1.22)      # المناطق الداكنة بنية لا زرقاء
save(adj(Image.fromarray((a * 255).astype(np.uint8)), (1.2, .98, .84), .86, .98), 'mars', 4096, 84)
a = np.asarray(adj(Image.open(S / 'merc.jpg'), (1.05, 1.0, .95), .9, .38), np.float32); hole = a.max(2) < 14                       # فجوات القطبين
m = Image.fromarray((hole * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(8)); m = np.asarray(m, np.float32)[..., None] / 255
relief = np.asarray(gray16('merch.png', 4096), np.float32)[..., None] / 255; base = np.float32([118, 112, 106]) * (.7 + .6 * relief)
save(Image.fromarray(np.clip(a * (1 - m) + base * m, 0, 255).astype(np.uint8)), 'mercury', 4096, 80)
save(adj(Image.open(S / 'jup.jpg'), (1.04, 1.0, .95), 1.12, 1.25), 'jupiter', 4096, 88)
save(adj(Image.open(S / 'moon.jpg'), gamma=1.25), 'moon', 2048, 86)
for src, name in (('eh.jpg', 'earth'), ('marsh.png', 'mars'), ('merch.png', 'mercury'), ('moonh.png', 'moon')): gray16(src).save(O / f'{name}_h.jpg', quality=88)

# ---------- الغازية والزهرة: ضجيج متصل على الكرة، يُسحب مع خطوط العرض ----------
W, H = 2048, 1024; rng = np.random.default_rng(7)
lat = (0.5 - (np.arange(H) + .5) / H)[:, None] * np.pi; lon = ((np.arange(W) + .5) / W)[None] * 2 * np.pi
def noise(fx, fy, seed):                                      # ضجيج دوري في الطول
    r = np.random.default_rng(seed); g = r.random((fy + 3, fx)).astype(np.float32); x = np.arange(W) / W * fx; y = np.arange(H) / H * fy
    def at(xx, yy):
        xi = np.floor(xx).astype(int); yi = np.floor(yy).astype(int); u = xx - xi; v = yy - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
        a = g[np.clip(yi, 0, fy + 1), xi % fx]; b = g[np.clip(yi, 0, fy + 1), (xi + 1) % fx]; c = g[np.clip(yi + 1, 0, fy + 2), xi % fx]; d = g[np.clip(yi + 1, 0, fy + 2), (xi + 1) % fx]
        return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
    return at
def fbm(fx, fy, seed, dx=0., dy=0., oct=5):
    s = 0; a = .5
    for i in range(oct):
        k = 2 ** i; s = s + a * noise(fx * k, fy * k, seed + i)((np.arange(W)[None] / W + dx) * fx * k, (np.arange(H)[:, None] / H + dy) * fy * k); a *= .5
    return s
def ramp(t, stops):
    p = [s[0] for s in stops]; return np.dstack([np.interp(t, p, [s[1][i] for s in stops]) for i in range(3)])
def out(a, name, q=90): save(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), name, 2048, q)

deg = np.degrees(lat) * np.ones((1, W))
def bands(seed, n, amp):                                      # خطوط عرض متباينة السمك
    r = np.random.default_rng(seed); y = np.linspace(-90, 90, 720); s = np.zeros(720)
    for _ in range(n): s += r.normal() * np.exp(-((y - r.uniform(-85, 85)) / r.uniform(.8, 5)) ** 2)
    return lambda d: np.interp(d, y, s) * amp
w1 = fbm(6, 24, 11) - .5; w2 = fbm(14, 60, 31, dx=w1 * .03, dy=w1 * .012) - .5
# زحل: ذهبي باهت، أحزمة ناعمة، وشمال أميل إلى الأزرق الرمادي
d = deg + w2 * 1.6; c = ramp(d, [(-90, (150, 132, 104)), (-60, (196, 172, 128)), (-35, (214, 188, 140)), (-15, (228, 204, 154)), (0, (243, 224, 180)), (12, (232, 205, 150)), (30, (214, 184, 132)), (50, (201, 176, 132)), (70, (172, 160, 134)), (90, (128, 130, 124))])
b = bands(5, 70, .035)(d); fine = bands(9, 260, .014)(d); hexa = np.exp(-((deg - 77.5 - .9 * np.cos(6 * lon)) / 1.1) ** 2)
out(c * (1 + b + fine + w2 * .05)[..., None] * (1 - .22 * hexa)[..., None], 'saturn')
# نبتون: أزرق شاحب كما صُحّحت ألوانه عام 2024، مع غيوم بيضاء خفيفة
d = deg + w1 * 5; c = ramp(d, [(-90, (92, 142, 176)), (-60, (112, 166, 200)), (-30, (98, 156, 200)), (0, (112, 170, 208)), (35, (96, 152, 196)), (90, (84, 134, 172))])
st = np.clip(fbm(5, 70, 51, dx=w1 * .05) - .60, 0, 1) * 5 * (np.exp(-((deg + 28) / 7) ** 2) + .8 * np.exp(-((deg - 30) / 6) ** 2) + .5 * np.exp(-((deg + 68) / 5) ** 2))
spot = np.exp(-(((np.degrees(lon) - 215) / 11) ** 2 + ((deg + 21) / 5.5) ** 2) ** 1.6)
out(c * (1 + bands(3, 40, .03)(d) + w2 * .07)[..., None] * (1 - .20 * spot)[..., None] + st[..., None] * 95, 'neptune')
# أورانوس: شبه أملس، وقطبه أفتح
d = deg + w1 * 3; c = ramp(d, [(-90, (150, 200, 208)), (-30, (148, 204, 212)), (20, (160, 212, 218)), (55, (190, 226, 228)), (90, (208, 234, 234))])
out(c * (1 + bands(13, 36, .012)(d) + w2 * .018)[..., None], 'uranus', 93)
# الزهرة: غيوم كريمية تنجرف على شكل حرف Y
yy = np.abs(np.degrees(lat)) / 90; sh = .32 * yy ** 1.2; a1 = fbm(3, 7, 71, dx=sh, dy=w1 * .05) - .5; a2 = fbm(5, 34, 81, dx=sh * 1.1 + a1 * .06, dy=a1 * .09) - .5
t = np.clip(.52 + a1 * 1.0 + a2 * .75, 0, 1); c = ramp(t, [(0, (176, 128, 72)), (.35, (212, 170, 108)), (.6, (234, 204, 150)), (1, (252, 238, 206))])
pol = np.clip((yy - .72) / .28, 0, 1)[..., None] * .5; out(c * (1 - pol) + np.float32([240, 216, 170]) * pol, 'venus')

# حلقات زحل: حدود الحلقات D C B A وفجوتا كاسيني وإنكي من عقدة الحلقات في نظام بيانات ناسا. النسيج الدقيق داخلها تقريبي
N = 2048; km = np.linspace(66900, 140600, N); r = np.random.default_rng(3)
def rough(n, s): v = np.interp(np.linspace(0, n, N), np.arange(n + 1), r.normal(size=n + 1)); return v * s
op = np.zeros(N); f = rough(40, .5) + rough(160, .5) + rough(600, .4)
def ring(a, b, o, v): m = (km >= a) & (km < b); op[m] = np.clip(o + f[m] * v, .0, 1)
ring(66900, 74510, .035, .02); ring(74658, 91975, .20, .07); ring(91975, 99000, .78, .12); ring(99000, 117507, .95, .07); ring(117507, 122340, .13, .06); ring(122340, 136780, .66, .06)
op[np.abs(km - 133589) < 210] = .02; op[np.abs(km - 136505) < 60] = .1; op[np.abs(km - 117900) < 200] = .02; op[np.abs(km - 140180) < 90] = .25
op = np.convolve(np.pad(op, 1, mode='edge'), [.25, .5, .25], 'valid')
tone = np.interp(km, [66900, 80000, 92000, 105000, 117507, 122340, 136780], [.55, .60, .80, 1, .97, .78, .84]) * (1 + f * .05)
rgb = np.float32([232, 211, 176])[None] * tone[:, None]
Image.fromarray(np.column_stack([np.clip(rgb, 0, 255), op * 255]).astype(np.uint8).reshape(1, N, 4).repeat(4, 0)).save(O / 'ring.png')

# نجوم حقيقية: المواقع والسطوع واللون من فهرس يال للنجوم الساطعة
rows = [(float(x['ra']), float(x['dec']), float(x['mag']), float(x['ci'] or .5)) for x in csv.DictReader(open(S / 'stars.csv'))]
ra_h = max(x[0] for x in rows) <= 24.01; out_ = np.zeros((len(rows), 4), np.int16)
for i, (ra, de, m, ci) in enumerate(rows):
    a = np.radians(ra * (15 if ra_h else 1)); q = np.radians(de); out_[i] = [int(np.cos(q) * np.cos(a) * 32000), int(np.sin(q) * 32000), int(-np.cos(q) * np.sin(a) * 32000), int(np.clip(m + 2, 0, 9.9) * 100) * 32 + int(np.clip((ci + .4) / 2.4 * 31, 0, 31))]
out_.tofile(O / 'stars.bin'); print(len(rows), 'stars')
