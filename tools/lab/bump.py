"""يرفع رقم النسخة في قسمي الكيمياء والأحياء معًا: python3 tools/lab/bump.py 3"""
import pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
for d in ('lab', 'chemistry', 'biology'):
    for f in [*(ROOT / d).glob('*.js'), *(ROOT / d).glob('*.html')]:
        s = f.read_text(); n = re.sub(r"""((?:['"])(?:\.\./lab/|\./|lab/|chemistry/|biology/)[a-z]+\.(?:js|css|bin|json)\?v=)\d+""", rf'\g<1>{sys.argv[1]}', s); n = re.sub(r"( v: )\d+(, title)", rf'\g<1>{sys.argv[1]}\2', n)
        if n != s: f.write_text(n); print(f.relative_to(ROOT))
