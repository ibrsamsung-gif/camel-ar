"""يقص تسجيلًا واحدًا طويلًا إلى مقاطع الحيوان عند الوقفات الطويلة.

  python3 tools/split_recording.py <الحيوان> join <مجلد>                       يكتب joined_kids.txt و joined_school.txt للتوليد
  python3 tools/split_recording.py <الحيوان> cut <kids|school> <ملف> <مجلد>    يقص التسجيل إلى kids_intro.wav وغيره

بهذا يكفي توليد واحد لكل فئة. بعد القص استمع إلى المقاطع، ثم شغّل build_narration.py. يحتاج إلى ffmpeg.
"""
import json, pathlib, re, subprocess, sys

HOME = pathlib.Path(__file__).resolve().parent.parent / 'animals' / sys.argv[1]      # للكواكب: ../tools/planets
TEXT = json.loads((HOME / 'narration_spoken.json').read_text())
if sys.argv[2] == 'join':
    out = pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
    for level, clips in TEXT.items(): (out / f'joined_{level}.txt').write_text('\n\n<break time="1.5s" />\n\n'.join(clips.values()))
    sys.exit()
level, src, out = sys.argv[3], sys.argv[4], pathlib.Path(sys.argv[5]); out.mkdir(parents=True, exist_ok=True)
names = list(TEXT[level])
def pauses(n):                                              # الوقفات بين المقاطع ثم الوقفات داخلها، عند عتبة صوت معينة
    log = subprocess.run(['ffmpeg', '-hide_banner', '-i', src, '-af', f'silencedetect=n={n}dB:d=0.7', '-f', 'null', '-'], capture_output=True, text=True).stderr
    g = sorted(((float(d), float(e)) for e, d in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', log)), reverse=True)
    return g[:len(names) - 1], g[len(names) - 1:]
# نفَس مسموع قد يقطع وقفة عند عتبة منخفضة، فنختار العتبة التي تفصل النوعين أوضح فصل
keep, rest = max((pauses(n) for n in (-38, -34, -30, -27)), key=lambda q: len(q[0]) == len(names) - 1 and q[0][-1][0] - (q[1][0][0] if q[1] else .7))
print(f'أقصر وقفة بين المقاطع {keep[-1][0]:.2f} ث، وأطول وقفة داخلها {rest[0][0] if rest else 0:.2f} ث')
keep = sorted((e - d, e) for d, e in keep)
total = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
for name, a, b in zip(names, [0] + [e - .12 for _, e in keep], [s + .3 for s, _ in keep] + [total]):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-to', str(b), '-i', src, '-af', f'afade=in:d=0.03,afade=out:st={b - a - .12}:d=0.12', out / f'{level}_{name}.wav'], check=True)
    print(name, round(b - a, 1))
