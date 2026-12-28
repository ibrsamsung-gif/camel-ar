"""يحوّل تسجيلات الراوي إلى ملفات الموقع، ويكتب text.js (النص الظاهر ومدة كل مقطع).

  python3 tools/lab/build_narration.py <chemistry|biology> [مجلد التسجيلات]

المصدر الوحيد للنص هو <القسم>/narration.json، وهو مشكول كاملًا وجاهز للتسجيل. النص الظاهر على الشاشة يُشتق منه بحذف التشكيل.
اسم كل تسجيل: <النموذج>_<الفئة>_<المقطع>.wav أو .mp3، مثل water_kids_intro.wav. ما لا يوجد في المجلد يبقى كما هو. يحتاج إلى ffmpeg.
"""
import json, pathlib, re, subprocess, sys

def plain(t): return re.sub('[\u064b-\u0652\u0670]', lambda m: m[0] if m[0] == '\u064b' else '', t)
def sentences(t): return [x.strip() for x in re.findall(r'[^.!؟]+[.!؟]+', plain(t))]

if __name__ == '__main__':
    root = pathlib.Path(__file__).resolve().parents[2] / sys.argv[1]; src = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
    data = json.loads((root / 'narration.json').read_text()); text, length = {}, {}
    for m, levels in data.items():
        for level, clips in levels.items():
            out = root / 'audio' / m / level; out.mkdir(parents=True, exist_ok=True); L = length.setdefault(m, {}).setdefault(level, {}); text.setdefault(m, {})[level] = {k: sentences(t) for k, t in clips.items()}
            for name in clips:
                mp3 = out / f'{name}.mp3'; rec = next((p for e in ('wav', 'mp3') if src and (p := src / f'{m}_{level}_{name}.{e}').exists()), None)
                if rec: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', rec, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ac', '1', '-ar', '44100', '-b:a', '80k', mp3], check=True)
                if not mp3.exists(): print('ناقص:', mp3); continue
                L[name] = round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3], check=True, capture_output=True, text=True).stdout), 1)
    (root / 'text.js').write_text(f'// ملف مولّد من narration.json بالأمر tools/lab/build_narration.py. لا تعدّله يدويًا\nexport const TEXT = {json.dumps(text, ensure_ascii=False, indent=1)};\nexport const LEN = {json.dumps(length)};\n')
    print({m: {l: sum(map(len, c.values())) for l, c in v.items()} for m, v in data.items()}, 'حرفًا مشكولًا')
