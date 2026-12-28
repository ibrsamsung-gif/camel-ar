"""ينحت القلب بالحساب (دوال مسافة)، بلا أي مجسم خارجي، ويكتب biology/heart.bin و biology/heart.json.

  pip install numpy scikit-image trimesh fast-simplification shapely mapbox_earcut
  python3 tools/lab/heart/sculpt.py [حجم الخلية بالسنتيمتر=0.09]

الوحدة سنتيمتر. +X يسار صاحب القلب (يمين المشاهد)، و+Y إلى أعلى، و+Z إلى الأمام. الحجم الكلي للعضلة نحو 12 سم.
"""
import json, pathlib, sys
import numpy as np, trimesh, fast_simplification
from skimage.measure import marching_cubes

H = float(sys.argv[1]) if len(sys.argv) > 1 else .09
OUT = pathlib.Path(__file__).resolve().parents[3] / 'biology'
A = lambda *v: np.array(v, np.float32)
ln = lambda v: np.sqrt((v * v).sum(-1))

def cone(p, a, b, ra, rb):                                  # كبسولة يتغير نصف قطرها
    d = b - a; h = np.clip(((p - a) @ d) / (d @ d), 0, 1); return ln(p - a - h[..., None] * d) - (ra + (rb - ra) * h)
def ell(p, c, r, R=None):
    q = p - c
    if R is not None: q = q @ R
    k0 = ln(q / r); k1 = ln(q / (r * r)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def spline(pts, n=14):                                      # كاتمول-روم
    P = np.array([pts[0], *pts, pts[-1]], np.float32); out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-2]], np.float32)
def tube(p, path, r):
    r = np.broadcast_to(np.asarray(r, np.float32), len(path)); return np.minimum.reduce([cone(p, path[i], path[i + 1], r[i], r[i + 1]) for i in range(len(path) - 1)])
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
lerp = lambda a, b, n: np.linspace(a, b, n)

# ---- الأوعية ----
AO = spline([A(.1, .9, -.7), A(-.35, 2.6, -.2), A(-.85, 4.5, .05), A(-.45, 6.0, -.75), A(.75, 6.45, -1.9), A(1.55, 5.5, -3.0), A(1.7, 3.6, -3.9), A(1.6, 1.2, -4.7)], 7); rAO = np.interp(np.linspace(0, 1, len(AO)), [0, .12, .3, .7, 1], [1.5, 1.42, 1.32, 1.1, .98])
BR = [(spline([A(-.75, 5.7, -.5), A(-1.15, 7.0, -.5), A(-1.7, 8.3, -.4)], 6), .58), (spline([A(.05, 6.3, -1.1), A(.05, 7.4, -1.1), A(-.05, 8.5, -1.0)], 6), .38), (spline([A(.9, 6.4, -2.0), A(1.25, 7.4, -2.0), A(1.65, 8.4, -1.9)], 6), .42)]
PT = spline([A(.35, .9, 2.0), A(.75, 2.5, 1.85), A(1.1, 3.9, .95), A(1.25, 4.6, -.5)], 7); rPT = np.linspace(1.35, 1.12, len(PT))
PL = spline([A(1.2, 4.5, -.3), A(2.3, 4.95, -1.3), A(4.1, 5.0, -2.1)], 6); PR = spline([A(1.2, 4.4, -.4), A(.2, 4.35, -1.75), A(-1.6, 4.25, -2.0), A(-3.9, 4.35, -2.0)], 6)
SV = spline([A(-2.95, 1.6, -.9), A(-2.85, 3.6, -.75), A(-2.6, 7.3, -.75)], 6); IV = spline([A(-2.75, .4, -1.5), A(-2.6, -1.6, -1.9), A(-2.5, -3.6, -2.0)], 6)
PV = [spline([a, b], 4) for a, b in ((A(-.6, 2.7, -3.2), A(-3.5, 3.05, -3.5)), (A(-.6, 1.5, -3.4), A(-3.4, 1.0, -3.9)), (A(1.9, 2.7, -3.0), A(4.7, 3.2, -3.3)), (A(1.9, 1.5, -3.2), A(4.7, 1.2, -3.7)))]
LVa, LVb = A(.95, .5, -1.15), A(3.35, -5.1, 1.5); AX = (LVb - LVa) / np.linalg.norm(LVb - LVa)

def vessels(p, g=0.):                                       # g موجب: التجويف
    e = 0 if g == 0 else 1
    ext = lambda P: np.vstack([P, P[-1] + (P[-1] - P[-2]) / np.linalg.norm(P[-1] - P[-2]) * 1.6]) if e else P
    R = lambda r: (np.append(r, r[-1]) if e else r) - g
    v = {'ao': tube(p, ext(AO), R(rAO)), 'pt': tube(p, PT, rPT - g), 'sv': tube(p, ext(SV), .98 - g), 'iv': tube(p, ext(IV), 1.08 - g)}
    for q, r in BR: v['ao'] = smin(v['ao'], tube(p, ext(q), r - g * .75), .25)
    v['pt'] = smin(v['pt'], smin(tube(p, ext(PL), .84 - g), tube(p, ext(PR), .88 - g), .2), .45)
    v['pv'] = np.minimum.reduce([tube(p, ext(q), .6 - g * .8) for q in PV]); return v
def caps(v, p):                                             # نهايات الأوعية مقصوصة بسطح مستوٍ
    for k, paths in (('ao', [AO] + [q for q, _ in BR]), ('pt', [PL, PR]), ('sv', [SV]), ('iv', [IV]), ('pv', PV)):
        for q in paths:
            n = q[-1] - q[-2]; n /= np.linalg.norm(n); near = ln(p - q[-1]) < 2.0; v[k] = np.where(near, np.maximum(v[k], (p - q[-1]) @ n), v[k])
    return v
def outer(p):
    lv = smin(cone(p, LVa, LVa + (LVb - LVa) * .5, 3.0, 2.55), cone(p, LVa + (LVb - LVa) * .5, LVb, 2.55, .95), .8)
    rv = smin(cone(p, A(-1.55, -.9, .75), A(2.1, -4.35, 1.65), 2.45, 1.15), cone(p, A(-.5, -.3, 1.7), A(.4, 1.4, 1.95), 1.95, 1.4), 1.1)
    ra = smin(ell(p, A(-3.0, .95, -.95), A(1.95, 2.5, 1.95)), smin(cone(p, A(-2.7, 2.2, .3), A(-1.35, 2.75, 1.25), 1.05, .62), ell(p, A(-1.15, 2.35, 1.4), A(.6, .5, .5)), .4), .6)
    la = smin(ell(p, A(.65, 2.05, -2.95), A(2.6, 1.75, 1.6)), smin(cone(p, A(2.5, 2.3, -1.9), A(3.05, 2.1, -.1), .95, .72), cone(p, A(3.05, 2.1, -.1), A(2.35, 1.9, .95), .68, .42), .4), .7)
    return {'lv': lv, 'rv': rv, 'ra': ra, 'la': la}
def noise(p, f, s=0):
    q = p * f + s; return (np.sin(q[..., 0] + 1.7 * np.sin(q[..., 1] * .9 + s)) * np.cos(q[..., 1] * 1.13 + 1.3 * np.sin(q[..., 2] * .8)) + np.sin(q[..., 2] * 1.21 + 1.1 * np.sin(q[..., 0] * .7))) * .5
def body(p, fine=True):
    o = outer(p); v = caps(vessels(p), p); m = smin(o['lv'], o['rv'], .55); at = smin(o['ra'], o['la'], .3); m2 = smin(m, at, .42)
    if fine: m2 = m2 + .035 * noise(p, 2.1) + .014 * noise(p, 6.0, 2)
    great = np.minimum(np.minimum(v['ao'], v['pt']), np.minimum(v['sv'], np.minimum(v['iv'], v['pv'])))
    d = smin(m2, smin(np.minimum(v['sv'], v['iv']), v['pv'], .1), .5); d = smin(d, v['pt'], .4); d = smin(d, v['ao'], .3); return d, o, v, m2, great
# ---- التجاويف: الأيسر والأيمن منفصلان بالحاجز ----
def cavity(p):
    v = vessels(p, .2); lv = cone(p, LVa + AX * -.1, LVa + AX * 4.7, 1.75, .55); lv = lv + .10 * noise(p, 4.2, 1) * np.clip((p - LVa) @ AX / 4, 0, 1)
    la = ell(p, A(.65, 2.05, -2.95), A(2.25, 1.42, 1.28)); mit = cone(p, A(1.0, 1.4, -2.2), A(1.35, -.4, -.75), 1.12, 1.0)
    out = cone(p, A(.95, -.7, -.35), A(.0, 1.5, -.55), .95, 1.02); left = smin(smin(lv, smin(la, mit, .25), .25), smin(out, v['ao'], .2), .25); left = np.minimum(left, smin(v['pv'], la, .3))
    rv = smin(cone(p, A(-1.6, -.95, .85), A(1.9, -4.1, 1.75), 1.98, .65), cone(p, A(-.5, -.3, 1.8), A(.4, 1.5, 1.97), 1.48, 1.12), .8); rv = rv + .11 * noise(p, 4.0, 3); rv = smax(rv, -(outer(p)['lv'] - .02), .3)
    ra = ell(p, A(-3.0, .95, -.95), A(1.68, 2.22, 1.68)); tri = cone(p, A(-2.5, .55, -.5), A(-1.55, -.6, .45), 1.22, 1.15)
    right = smin(smin(rv, smin(ra, tri, .25), .25), v['pt'], .25); right = np.minimum(right, smin(np.minimum(v['sv'], v['iv']), ra, .35)); right = smax(right, -(left - .3), .12); return left, right
def full(p):
    d, *_ = body(p); l, r = cavity(p); return smax(d, -np.minimum(l, r), .06)

def chunk(f, p, n=300000): return np.concatenate([f(p[i:i + n]) for i in range(0, len(p), n)])
def grad(f, p, e=.02):
    g = np.stack([chunk(f, p + A(*(e * np.eye(3)[i]))) - chunk(f, p - A(*(e * np.eye(3)[i]))) for i in range(3)], -1); return g / np.maximum(ln(g), 1e-6)[:, None]
muscle = lambda p: body(p)[3]
def cling(pts, lift):                                       # يلصق مسارًا بسطح القلب
    q = spline(pts, 12)
    for _ in range(12): q = q - grad(muscle, q, .05) * (muscle(q) - lift)[:, None]
    return q.astype(np.float32)

# ---- مستوى الفتح: يمر بالحجرات الأربع ----
C = np.array([LVa + AX * 2.6, A(-.6, -1.9, 1.35), A(-3.0, .9, -.8), A(.75, 2.0, -2.6), LVa + AX * 4.5]); c0 = C.mean(0).astype(np.float32); N = np.linalg.svd(C - c0)[2][2]; N = (N * np.sign(N[2])).astype(np.float32)
if __name__ == '__main__':
    lo, hi = A(-5.6, -7, -6.2), A(5.6, 9, 4.3); n = np.ceil((hi - lo) / H).astype(int); ax = [lo[i] + np.arange(n[i]) * H for i in range(3)]; print(n, n.prod())
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3).astype(np.float32); D = chunk(full, G).reshape(n)
    V, F, _, _ = marching_cubes(D, 0); m = max(trimesh.Trimesh(V * H + lo, F[:, ::-1]).split(only_watertight=False), key=lambda q: len(q.faces))
    v, f = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces, target_count=110000); m = trimesh.Trimesh(v, f, process=False); m = trimesh.Trimesh(v, f[:, ::-1] if (m.face_normals * grad(full, v.astype(np.float32))[m.faces[:, 0]]).sum(1).mean() < 0 else f); layers = []; tag = {}
    def add(mesh, name, normals=None): tag[name] = [sum(len(l[2]) for l in layers) * 3, len(mesh.faces) * 3]; layers.append((np.asarray(mesh.vertices, np.float32), normals, np.asarray(mesh.faces), name))
    for name, s in (('back', -1), ('front', 1)):
        h = m.slice_plane(c0, N * s); add(h, name, grad(full, np.asarray(h.vertices, np.float32)))
        flat, T = m.section(plane_origin=c0, plane_normal=N).to_2D(to_2D=trimesh.geometry.plane_transform(c0, N)); vs, fs = [], []
        for poly in flat.polygons_full: x, y = trimesh.creation.triangulate_polygon(poly, engine='earcut'); fs.append(y + sum(map(len, vs))); vs.append(x)
        x = np.vstack(vs); y = np.vstack(fs); w = trimesh.transform_points(np.c_[x, np.zeros(len(x))], T); nn = np.cross(w[y[:, 1]] - w[y[:, 0]], w[y[:, 2]] - w[y[:, 0]]) @ N; y[nn * -s < 0] = y[nn * -s < 0][:, ::-1]
        add(trimesh.Trimesh(w, y, process=False), name + 'Cut', np.tile((-N * s).astype(np.float32), (len(w), 1)))
    # أوعية زجاجية تحل محل ما رفعه الغطاء منها، فيُرى الدم داخلها والأذين خلفها
    for name, keys, low in (('glassRed', ('ao',), 1.7), ('glassBlue', ('pt', 'sv'), 1.7)):
        def tubes(p): v = caps(vessels(p), p); y = p[..., 1]; return np.maximum(np.minimum.reduce([np.maximum(v[k], (3.0 if k == 'sv' else low) - y) for k in keys]), .02 - (p - c0) @ N)
        V, F, _, _ = marching_cubes(chunk(tubes, G).reshape(n), 0); t = trimesh.Trimesh(V * H + lo, F[:, ::-1]); v, f = fast_simplification.simplify(t.vertices.astype(np.float32), t.faces, target_count=12000); t = trimesh.Trimesh(v, f, process=False); g = grad(tubes, v.astype(np.float32)); c = t.triangles_center.astype(np.float32)
        side = grad(tubes, c); wall = (side @ N > -.97) & ~((side[:, 1] < -.97))                       # بلا سطح القص ولا القاعدة
        for q in ([BR[0][0], BR[1][0], BR[2][0]] if keys[0] == 'ao' else [PL, SV]): wall &= ~((ln(c - q[-1]) < 1.1) & (np.abs((c - q[-1]) @ ((q[-1] - q[-2]) / np.linalg.norm(q[-1] - q[-2]))) < .06))
        f = t.faces[wall]; ids, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); f = f[:, ::-1] if (t.face_normals[wall] * g[t.faces[wall][:, 0]]).sum(1).mean() < 0 else f; add(trimesh.Trimesh(v[ids], f, process=False), name, g[ids])
    # ---- الشرايين التاجية والأوردة على السطح ----
    def pipe(path, r0, r1, k=10):
        t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; u = np.cross(t, A(0, 0, 1)); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(t, u); r = np.linspace(r0, r1, len(path))[:, None, None]; a = np.linspace(0, 2 * np.pi, k, endpoint=False); ring = u[:, None] * np.cos(a)[None, :, None] + w[:, None] * np.sin(a)[None, :, None]; P = (path[:, None] + ring * r).reshape(-1, 3); f = []
        for i in range(len(path) - 1):
            for j in range(k): a0, a1, b0, b1 = i * k + j, i * k + (j + 1) % k, (i + 1) * k + j, (i + 1) * k + (j + 1) % k; f += [[a0, a1, b0], [a1, b1, b0]]
        return trimesh.Trimesh(P, f, process=False), ring.reshape(-1, 3).astype(np.float32)
    LAD = [A(1.75, 1.3, 1.3), A(1.75, .1, 2.6), A(2.1, -1.6, 2.9), A(2.75, -3.4, 2.7), A(3.2, -5.2, 2.2), A(3.1, -6.1, 1.3)]; RCA = [A(-.9, 1.6, 1.6), A(-2.0, 1.1, 1.9), A(-2.9, -.1, 1.6), A(-3.2, -1.5, .8), A(-2.7, -2.4, -.4), A(-1.3, -2.4, -1.8), A(.2, -2.6, -2.2)]
    red = [(LAD, .17, .07), (RCA, .17, .09), ([A(1.9, -.6, 2.8), A(2.9, -1.3, 2.3), A(3.8, -2.5, 1.5), A(4.2, -3.7, .9)], .11, .05), ([A(2.2, -2.0, 2.9), A(3.2, -2.9, 2.3), A(3.9, -4.1, 1.5)], .09, .04), ([A(1.9, -1.2, 2.9), A(.9, -2.0, 3.1), A(.3, -2.9, 3.0)], .08, .035), ([A(-2.95, -.4, 1.6), A(-1.7, -1.3, 2.9), A(-.7, -2.4, 3.2), A(.2, -3.6, 2.9)], .1, .04), ([A(-3.1, -1.6, .8), A(-1.8, -2.9, 1.5), A(-.2, -4.2, 1.7), A(1.2, -5.1, 1.7)], .1, .04), ([A(2.0, 1.2, 1.0), A(3.3, .7, .4), A(4.0, .1, -.9), A(3.6, -.4, -2.3), A(2.6, -1.4, -3.0)], .14, .07), ([A(3.95, .1, -.6), A(4.4, -1.4, -.3), A(4.5, -3.0, .2)], .1, .04)]
    blue = [([A(1.95, 1.0, 1.7), A(2.1, -.3, 2.6), A(2.45, -1.8, 2.8), A(3.0, -3.4, 2.6), A(3.4, -4.9, 2.1)], .14, .07), ([A(2.2, .8, 1.3), A(3.5, .4, .3), A(4.1, -.3, -1.0), A(3.5, -.8, -2.5), A(2.0, -1.0, -3.3)], .16, .2), ([A(-2.5, -.8, 1.9), A(-1.2, -1.9, 2.9), A(-.2, -3.2, 3.0)], .08, .04), ([A(4.3, -.7, -.9), A(4.3, -2.2, -.7), A(4.2, -3.8, .3)], .1, .05)]
    for name, L, lift in (('red', red, .05), ('blue', blue, .03)):
        P = [pipe(cling(q, lift), a, b) for q, a, b in L]; add(trimesh.util.concatenate([x[0] for x in P]), name, np.vstack([x[1] for x in P]))
    # ---- صفات الرؤوس ----
    p = np.vstack([l[0] for l in layers]); nrm = np.vstack([l[1] for l in layers]); off = np.cumsum([0] + [len(l[0]) for l in layers]); idx = np.vstack([l[2] + o for l, o in zip(layers, off)])
    d, o, v = chunk2 = (lambda: None, None, None); res = [body(p[i:i + 200000]) for i in range(0, len(p), 200000)]; cat = lambda f: np.concatenate([f(r) for r in res]); o = {k: cat(lambda r: r[1][k]) for k in ('lv', 'rv', 'ra', 'la')}; v = {k: cat(lambda r: r[2][k]) for k in ('ao', 'pt', 'sv', 'iv', 'pv')}
    cv = [cavity(p[i:i + 200000]) for i in range(0, len(p), 200000)]; L, Rr = np.concatenate([c[0] for c in cv]), np.concatenate([c[1] for c in cv]); inside = np.clip(1 - np.minimum(np.abs(L), np.abs(Rr)) / .12, 0, 1) * (np.concatenate([r[0] for r in res]) < -.1)
    soft = lambda D, k: {n: w for n, w in zip(D, (lambda E: E / E.sum(0))(np.exp(-np.stack([np.maximum(x, -.6) for x in D.values()]) * k)))}
    al = soft({**o, **v}, 9.); mv = np.clip(al['lv'] + al['rv'], 0, 1); ma = np.clip(al['ra'] + al['la'], 0, 1)
    colors = {'lv': A(.52, .115, .095), 'rv': A(.56, .13, .10), 'ra': A(.60, .20, .16), 'la': A(.60, .20, .17), 'ao': A(.74, .16, .12), 'pt': A(.17, .25, .52), 'sv': A(.18, .26, .50), 'iv': A(.17, .25, .48), 'pv': A(.66, .19, .16)}
    col = sum(al[k][:, None] * c for k, c in colors.items())
    # دهون صفراء في الأخاديد: حيث يلتقي البطينان، وبين الأذينين والبطينين
    groove = np.exp(-(np.abs(o['lv'] - o['rv']) / .5) ** 2) * mv + np.exp(-(np.abs(np.minimum(o['lv'], o['rv']) - np.minimum(o['ra'], o['la'])) / .55) ** 2) * (mv + ma); fat = np.clip(groove * (.75 + .6 * noise(p, 2.6, 4)) + .35 * noise(p, 1.7, 8) - .35, 0, 1) * (1 - inside); fat = fat * np.clip(1 - (al['ao'] + al['pt'] + al['sv'] + al['iv'] + al['pv']) * 1.4, 0, 1)
    col = col * (1 - .8 * fat[:, None]) + A(.86, .60, .27) * .8 * fat[:, None]; col *= (1 + .10 * noise(p, 5.0, 6))[:, None]
    lin = L < Rr; endo = np.where(lin[:, None], A(.72, .20, .16), A(.50, .19, .24)); ves = np.clip(al['ao'] + al['pt'] + al['sv'] + al['iv'] + al['pv'], 0, 1); col = col * (1 - inside[:, None] * (1 - .55 * ves[:, None])) + endo * (inside * (1 - .55 * ves))[:, None]
    kind = np.zeros(len(p))
    for (P, _, _, name), a, b in zip(layers, off, off[1:]):
        if name.endswith('Cut'): c = np.where((mv + ma)[a:b, None] > .5, A(.55, .13, .10), A(.78, .42, .36)); col[a:b] = c; inside[a:b] = np.clip(1 - np.minimum(np.abs(L[a:b]), np.abs(Rr[a:b])) / .12, 0, 1); kind[a:b] = 1
        if name == 'red': col[a:b] = A(.72, .07, .05)
        if name == 'blue': col[a:b] = A(.17, .20, .42)
        if name in ('red', 'blue'): inside[a:b] = 0; kind[a:b] = .5
    left = np.clip(.5 + (o['rv'] - o['lv']) * .8, 0, 1)
    q = lambda x, s: np.clip(np.round(x * s), -s if x.min() < 0 else 0, s); S = 9.5
    buf = [q(p / S, 32767).astype('<i2').tobytes(), q(nrm, 127).astype('i1').tobytes(), q(np.clip(col, 0, 1) ** (1 / 2.2), 255).astype('u1').tobytes(), q(np.stack([mv, ma, inside, kind], -1), 255).astype('u1').tobytes(), idx.astype('<u4').tobytes()]
    pad = [b + b'\0' * (-len(b) % 4) for b in buf]; (OUT / 'heart.bin').write_bytes(b''.join(pad))
    ends = [{'p': (P[-1]).tolist(), 'k': k} for k, P in (('ao', AO), ('pt', PL), ('pt', PR), ('sv', SV), ('iv', IV))]
    (OUT / 'heart.json').write_text(json.dumps({'n': len(p), 'i': int(idx.size), 'scale': S, 'groups': tag, 'plane': [*map(float, N), float(c0 @ N)], 'axis': [LVa.tolist(), LVb.tolist()], 'paths': {k: np.round(P, 3).tolist() for k, P in dict(ao=AO, pt=PT, pl=PL, pr=PR, sv=SV, iv=IV, pv0=PV[0], pv1=PV[1], pv2=PV[2], pv3=PV[3], b0=BR[0][0], b1=BR[1][0], b2=BR[2][0]).items()}}))
    print('verts', len(p), 'tris', len(idx), 'bytes', sum(map(len, pad)), tag)
