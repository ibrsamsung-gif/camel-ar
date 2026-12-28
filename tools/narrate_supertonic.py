"""صوت الراوي المؤقت: Supertonic 3 عبر sherpa-onnx.

  pip install sherpa-onnx soundfile
  python3 tools/narrate_supertonic.py <الحيوان> <مجلد النموذج> <مجلد الخرج> [kids|school] [مقطع,مقطع]

النموذج: sherpa-onnx-supertonic-3-tts-int8-2026-05-11 من إصدارات k2-fsa/sherpa-onnx على GitHub.
"""
import json, pathlib, sys
import sherpa_onnx as so, soundfile as sf

animal = sys.argv.pop(1); model, out = sys.argv[1].rstrip('/') + '/', pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
text = json.loads((pathlib.Path(__file__).resolve().parent.parent / 'animals' / animal / 'narration.json').read_text())
tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=4, supertonic=so.OfflineTtsSupertonicModelConfig(
    duration_predictor=model + 'duration_predictor.int8.onnx', text_encoder=model + 'text_encoder.int8.onnx',
    vector_estimator=model + 'vector_estimator.int8.onnx', vocoder=model + 'vocoder.int8.onnx',
    tts_json=model + 'tts.json', unicode_indexer=model + 'unicode_indexer.bin', voice_style=model + 'voice.bin'))))
for level in [sys.argv[3]] if len(sys.argv) > 3 else text:
    for name in sys.argv[4].split(',') if len(sys.argv) > 4 else text[level]:
        g = so.GenerationConfig(); g.sid = 6; g.speed = .92 if level == 'kids' else .95; g.num_steps = 16; g.extra = {'lang': 'ar'}
        a = tts.generate(text[level][name], g); sf.write(out / f'{level}_{name}.wav', a.samples, a.sample_rate); print(level, name)
