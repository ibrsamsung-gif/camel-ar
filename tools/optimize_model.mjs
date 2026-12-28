// npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// node tools/optimize_model.mjs in.glb out.glb "Idle|Walk" '{"basecolor":[4096,80],"normal":[2048,85]}'   اسم الصورة: [العرض، الجودة]
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions';import {textureCompress,resample,dedup,prune,reorder,quantize,meshopt} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import sharp from 'sharp';
const [,,src,dst,keep,sizes]=process.argv;await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read(src),S=JSON.parse(sizes);
for(const a of d.getRoot().listAnimations())if(!new RegExp(keep).test(a.getName()))a.dispose();
await d.transform(dedup(),prune(),resample({ready:MeshoptEncoder.ready}));
// صور الفرو والشعر تحتاج إلى الشفافية، فتُحفظ WebP. وطبقة sheen تُحذف لأنها ثقيلة على الهواتف
const soft=new Set(d.getRoot().listMaterials().filter(m=>m.getAlphaMode()!=='OPAQUE').map(m=>m.getBaseColorTexture()));
for(const m of d.getRoot().listMaterials())m.setExtension('KHR_materials_sheen',null);
for(const t of d.getRoot().listTextures()){const k=Object.keys(S).find(k=>new RegExp(k,'i').test(t.getName()||'')),[w,q]=S[k]||[1024,80];if(soft.has(t)){const b=await sharp(Buffer.from(t.getImage())).resize(w,w,{fit:'inside'}).webp({quality:q,alphaQuality:90,effort:6}).toBuffer();t.setImage(b).setMimeType('image/webp');d.createExtension(EXTTextureWebP).setRequired(true);console.log(t.getName(),w,b.length,'webp');continue}
const b=await sharp(Buffer.from(t.getImage())).removeAlpha().resize(w,w,{fit:'inside'}).jpeg({quality:q,mozjpeg:true,chromaSubsampling:/base/i.test(t.getName())?'4:2:0':'4:4:4'}).toBuffer();t.setImage(b).setMimeType('image/jpeg');console.log(t.getName(),w,b.length)}
await d.transform(reorder({encoder:MeshoptEncoder}),quantize({pattern:/^(NORMAL|TEXCOORD|JOINTS|WEIGHTS|COLOR)(_\d)?$/,quantizeNormal:10,quantizeColor:8,quantizeTexcoord:14}));
const {EXTMeshoptCompression}=await import('@gltf-transform/extensions');d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(dst,d);
