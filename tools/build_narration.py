"""يحوّل تسجيلات الراوي إلى ملفات الموقع، ويكتب text.json (النص الظاهر ومدة كل مقطع).

  python3 tools/build_narration.py <الحيوان> [مجلد التسجيلات]        مثل: camel أو elephant

اسم كل تسجيل: <الفئة>_<المقطع>.wav أو .mp3، مثل kids_hump.wav و school_intro.mp3.
يقبل تسجيلات أي برنامج (Supertonic أو ElevenLabs). المقاطع غير الموجودة في المجلد تبقى كما هي.
من دون مجلد يعيد كتابة text.json فقط. يحتاج إلى ffmpeg.
"""
import json, pathlib, re, subprocess, sys

HOME = pathlib.Path(__file__).resolve().parent.parent / 'animals' / sys.argv[1]
TEXT = json.loads((HOME / 'narration.json').read_text())
DIGITS = {'ستمئة': '600', 'مئة لتر': '100 لتر', 'عشر دقائق': '10 دقائق', 'أربع وثلاثين درجة': '34 درجة', 'إحدى وأربعين': '41'}

def sentences(t):
    for a, b in DIGITS.items(): t = t.replace(a, b)
    return [x.strip() for x in re.findall(r'[^.!؟]+[.!؟]+', t)]

src = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
length = {}
for level, clips in TEXT.items():
    out = HOME / 'audio' / level; out.mkdir(parents=True, exist_ok=True); length[level] = {}
    for name in clips:
        mp3 = out / f'{name}.mp3'
        rec = next((p for e in ('wav', 'mp3') if src and (p := src / f'{level}_{name}.{e}').exists()), None)
        if rec:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', rec, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ac', '1', '-ar', '44100', '-b:a', '80k', mp3], check=True)
        d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3], check=True, capture_output=True, text=True).stdout
        length[level][name] = round(float(d), 1)
text = {l: {k: sentences(t) for k, t in c.items()} for l, c in TEXT.items()}
(HOME / 'text.json').write_text(json.dumps({'TEXT': text, 'LEN': length}, ensure_ascii=False, indent=1) + '\n')
print(length)
