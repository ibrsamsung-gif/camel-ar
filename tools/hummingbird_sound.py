"""صوت الطنان مولّد بالحساب، فلا يحتاج إلى رخصة: طنين 50 خفقة في الثانية، مع زقزقات قصيرة.  python3 tools/hummingbird_sound.py"""
import pathlib, subprocess
import numpy as np
R = 44100; T = 1.7; t = np.arange(int(R * T)) / R; rng = np.random.default_rng(3)
f = 50 + 5 * np.sin(2 * np.pi * 1.3 * t); p = 2 * np.pi * np.cumsum(f) / R
hum = sum(np.sin(k * p + k) / k ** .8 for k in range(1, 14)); air = np.convolve(rng.normal(size=t.size), np.ones(18) / 18, 'same') * (.5 + .5 * np.sin(p)) ** 2
env = np.clip(t / .25, 0, 1) * np.clip((T - t) / .5, 0, 1); out = (hum * .12 + air * .9) * env
for at in (.35, .47, .55, .98, 1.08):                      # زقزقة: نغمة حادة تهبط بسرعة
    n = int(.045 * R); u = np.arange(n) / n; i = int(at * R); fr = 8200 - 2600 * u + 500 * np.sin(u * 40)
    out[i:i + n] += .35 * np.sin(2 * np.pi * np.cumsum(fr) / R) * np.sin(np.pi * u) ** 1.5
out = (out / np.abs(out).max() * .8 * 32767).astype('<i2').tobytes()
dst = pathlib.Path(__file__).resolve().parent.parent / 'animals/hummingbird/audio/call_1.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '80k', dst], input=out, check=True)
