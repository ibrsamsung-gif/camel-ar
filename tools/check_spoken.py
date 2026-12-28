"""يتأكد أن النص المشكول (narration_spoken.json) يطابق النص الظاهر (narration.json) بعد حذف التشكيل، ويعدّ حروفه."""
import json, pathlib, re, sys
D = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parent          # للكواكب: tools/planets
shown, spoken = (json.loads((D / f).read_text()) for f in ('narration.json', 'narration_spoken.json'))
bare = lambda t: re.sub('[\u064b-\u0652\u0670]', '', t)
bad = [f'{l}/{k}' for l in shown for k in shown[l] if bare(shown[l][k]) != bare(spoken[l].get(k, ''))]
print({l: sum(map(len, c.values())) for l, c in spoken.items()}, 'اختلاف: ' + ', '.join(bad) if bad else 'مطابق')
raise SystemExit(bool(bad))
