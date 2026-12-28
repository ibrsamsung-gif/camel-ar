// يخفف مجسمًا جاهزًا للهاتف: صور السطح إلى 2048 (أو المقاس الأخير: 3072 لذوات الجلد الظاهر بلا فرو)، وتبسيط ما لا يُرى تفصيله (العينان والأسنان واللسان)
// npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// node tools/slim_model.mjs in.glb out.glb '{"Eye":0.2,"Teeth":0.3}'     اسم الجزء: النسبة الباقية من مثلثاته، ثم المقاس
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weldPrimitive, simplifyPrimitive, reorder, prune } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp';
const [, , src, dst, parts = '{}', side = 2048] = process.argv, P = Object.entries(JSON.parse(parts)); await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), d = await io.read(src), root = d.getRoot();
for (const t of root.listTextures()) {
  const [w, h] = t.getSize(); if (Math.max(w, h) <= +side) continue;
  const web = t.getMimeType() === 'image/webp', s = sharp(Buffer.from(t.getImage())).resize(+side, +side, { fit: 'inside', kernel: 'lanczos3' }).sharpen({ sigma: .5, m1: .4, m2: .4 });
  t.setImage(await (web ? s.webp({ quality: 88, alphaQuality: 90, effort: 6 }) : s.jpeg({ quality: 88, mozjpeg: true })).toBuffer()); console.log(t.getName(), w, '=>', side);
}
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
  const name = m.getName() + ' ' + p.getMaterial()?.getName(), hit = P.find(([k]) => new RegExp(k, 'i').test(name)); if (!hit) continue;
  const a = p.getIndices().getCount() / 3; weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: hit[1], error: .01 }); console.log(name, a, '=>', p.getIndices().getCount() / 3);
}
// تقريب خفي: المواضع إلى نحو 0.1 ملم، واتجاهات خصل الفرو إلى 8 بتات. يصغّر الضغط كثيرًا ولا يُرى
const cut = (a, step) => { const v = a.getArray().slice(); for (let i = 0; i < v.length; i++) v[i] = Math.round(v[i] / step) * step; a.setArray(v); }, done = new Set();
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
  const x = p.getAttribute('POSITION'), n = p.getAttribute('NORMAL'), size = Math.max(...x.getMax([]).map((v, i) => v - x.getMin([])[i]));
  if (!done.has(x) && x.getArray() instanceof Float32Array && !p.listTargets().length) { done.add(x); cut(x, 2 ** Math.round(Math.log2(Math.max(size, .4) / 16000))); }
  if (p.getMaterial()?.getAlphaMode() === 'MASK' && n && !done.has(n) && n.getArray() instanceof Int16Array) { done.add(n); cut(n, 256); }
}
await d.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), reorder({ encoder: MeshoptEncoder }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, d);
