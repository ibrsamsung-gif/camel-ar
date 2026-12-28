"""يصنع حلقات صوت الخلفية لكل موسوعة من تسجيلات حقيقية. المصادر والتراخيص في CREDITS.md
الاستعمال: python3 tools/build_ambient.py <مجلد فيه ملفات mp3 باسم رقم التسجيل في freesound، مثل 395066.mp3>
كل ملف فيه PAD ثانية زائدة قبل الحلقة وبعدها، والمتصفح يدور بين PAD و(الطول - PAD)، فلا يُسمع الوصل مهما أضاف ضغط mp3 من صمت."""
import pathlib, subprocess, sys
import numpy as np
SR, PAD = 44100, .25
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parents[1] / 'share/ambient'

def read(n, ch, af='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src / f'{n}.mp3', '-af', af, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)

def steady(x, sec):                                         # أهدأ مقطع تغيّرًا: أقل فرق بين أعلى الثواني وأخفضها
    n = len(x) // SR; db = 10 * np.log10((x[:n * SR] ** 2).mean(1).reshape(n, SR).mean(1) + 1e-12); sec = int(sec)
    i = min(range(1, n - sec), key=lambda i: np.percentile(db[i:i + sec], 95) - np.percentile(db[i:i + sec], 10)); return i * SR

def loop(x, a, n, fade):                                    # يمزج ما بعد النهاية في البداية
    f = int(fade * SR); y = x[a:a + n].copy(); t = np.linspace(0, np.pi / 2, f)[:, None]; y[:f] = y[:f] * np.sin(t) + x[a + n:a + n + f] * np.cos(t); return y

def save(name, y, rate, lufs):
    p = int(PAD * SR); y = np.concatenate([y[-p:], y, y[:p]]).astype(np.float32); ch = y.shape[1]; raw = ['-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-']
    log = subprocess.run(['ffmpeg', '-hide_banner', *raw, '-af', 'ebur128', '-f', 'null', '-'], input=y.tobytes(), capture_output=True).stderr.decode()
    gain = lufs - float(log.rsplit('I:', 1)[1].split()[0]); gain = min(gain, -1.5 - 20 * np.log10(np.abs(y).max()) + 4)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *raw, '-af', f'volume={gain}dB,alimiter=limit=.84:level=0', '-b:a', rate, out / f'{name}.mp3'], input=y.tobytes(), check=True); print(name, len(y) / SR, 'gain', round(gain, 1))

x = read(395066, 1, 'highpass=f=60,lowpass=f=6000'); save('astro', loop(x, steady(x, 44), 40 * SR, 4), '80k', -20)
x = read(70308, 2, 'highpass=f=150'); save('animals', loop(x, steady(x, 44), 40 * SR, 4), '112k', -20)
x = read(504930, 2, 'highpass=f=70,afftdn=nr=6:nf=-55'); save('chemistry', loop(x, steady(x, 34), 30 * SR, 4), '112k', -20)

# القلب: التسجيل كله تحت 60 هرتز ولا تسمعه سماعة الهاتف، فنضيف توافقياته (نغماته المضاعفة) فوقه، والإيقاع يبقى كما هو
x = read(571204, 1, 'highpass=f=25,lowpass=f=400')[:, 0]; x /= np.abs(x).max()
def band(v, lo, hi): S = np.fft.rfft(v); f = np.fft.rfftfreq(len(v), 1 / SR); return np.fft.irfft(S / (1 + (lo / np.maximum(f, 1)) ** 8) / (1 + (f / hi) ** 8), len(v))
env = np.convolve(np.abs(x), np.ones(2205) / 2205, 'same'); y = .55 * x + 1.3 * band(np.tanh(6 * x) * env * 2, 85, 420)
step = 441; e = env[::step] / env.max(); best = (9, 0, 0)     # نقطتا قص في سكون بين نبضتين، وما بعدهما متشابه
for a in range(50, 400):
    if e[a:a + 12].max() > np.percentile(e, 35): continue
    for n in range(1300, min(2000, len(e) - a - 160)): d = np.abs(e[a:a + 150] - e[a + n:a + n + 150]).mean(); best = min(best, (d, a, n))
print('heart', best, 'median', np.median(e)); save('biology', loop(y[:, None], best[1] * step, best[2] * step, .1), '80k', -20)
