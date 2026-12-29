// يصنع قطع الغلاف home/cover/*.webp وhome/cover.js من صور المجسمات المقصوصة.
// 1) شغّل خادم الموقع على 8102. 2) node cut.cjs وnode bg.cjs يلتقطان المجسمات من أقسامها إلى /tmp/cov. 3) node build.cjs <المجلد الذي فيه cov>
const { chromium } = require('playwright-core'), fs = require('fs'), path = require('path'), http = require('http');
const src = process.argv[2] || '/tmp', root = path.join(__dirname, '../../..'), out = path.join(root, 'home/cover');
const srv = http.createServer((q, r) => { const u = q.url.slice(1), f = u === 'world.html' ? path.join(__dirname, u) : path.join(src, path.normalize(u)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, u.endsWith('html') ? { 'content-type': 'text/html' } : {}); r.end(d); }); }).listen(8199, '127.0.0.1');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto('http://127.0.0.1:8199/world.html');
  const { parts, files } = await p.evaluate(() => make(true)); fs.mkdirSync(out, { recursive: true }); let sum = 0;
  for (const k in files) { const d = Buffer.from(files[k].split(',')[1], 'base64'); sum += d.length; fs.writeFileSync(`${out}/${k}.webp`, d); }
  const n = v => +v.toFixed(4); fs.writeFileSync(path.join(root, 'home/cover.js'), `// من tools/home/cover/build.cjs. المواضع بنصف قطر القرص من مركزه. out: قطعة تخرج عن الدائرة\nexport const PARTS = [\n${parts.map(a => `  { id: '${a.id}', x: ${n(a.x)}, y: ${n(a.y)}, w: ${n(a.w)}, h: ${n(a.h)}${a.out ? ', out: true' : ''} },`).join('\n')}\n];\n`);
  console.log(parts.length, 'parts', Math.round(sum / 1024), 'KB'); await b.close(); srv.close();
})();
