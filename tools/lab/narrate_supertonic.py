"""صوت الراوي المؤقت لقسمي الكيمياء والأحياء: Supertonic 3 عبر sherpa-onnx.

  pip install sherpa-onnx soundfile
  python3 tools/lab/narrate_supertonic.py <chemistry|biology> <مجلد النموذج> <مجلد الخرج> [نموذج] [مقطع,مقطع]

اسم كل ملف: <النموذج>_<الفئة>_<المقطع>.wav. مصدر النموذج الصوتي في tools/planets/narrate_supertonic.py.
"""
import json, pathlib, sys
import sherpa_onnx as so, soundfile as sf
from build_narration import plain

section, model, out = sys.argv[1], sys.argv[2].rstrip('/') + '/', pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
text = json.loads((pathlib.Path(__file__).resolve().parents[2] / section / 'narration.json').read_text())
tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=4, supertonic=so.OfflineTtsSupertonicModelConfig(
    duration_predictor=model + 'duration_predictor.int8.onnx', text_encoder=model + 'text_encoder.int8.onnx',
    vector_estimator=model + 'vector_estimator.int8.onnx', vocoder=model + 'vocoder.int8.onnx',
    tts_json=model + 'tts.json', unicode_indexer=model + 'unicode_indexer.bin', voice_style=model + 'voice.bin'))))
for m in [sys.argv[4]] if len(sys.argv) > 4 else text:
    for level, clips in text[m].items():
        for name, t in clips.items():
            if len(sys.argv) > 5 and name not in sys.argv[5].split(','): continue
            g = so.GenerationConfig(); g.sid = 6; g.speed = .92 if level == 'kids' else .95; g.num_steps = 16; g.extra = {'lang': 'ar'}
            a = tts.generate(plain(t), g); sf.write(out / f'{m}_{level}_{name}.wav', a.samples, a.sample_rate)
    print(m)
