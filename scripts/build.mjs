// 单文件构建：把 data/*.json + src/* 打包成单文件（可直接双击打开 / 预览）
// 产物：dist/index.html（完整 demo，角色 PNG 以 data URL 内联）
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const license = await readFile(path.join(root, 'LICENSE'), 'utf8');
const icon = await readFile(path.join(root, 'public/figures/bigsleep.png'), 'base64');
const css = await readFile(path.join(root, 'src/style.css'), 'utf8');
const cfg = JSON.parse(await readFile(path.join(root, 'data/config.json'), 'utf8'));
const qrSrc = await readFile(path.join(root, 'src/qr-url.js'), 'utf8');
if (!qrSrc.includes(`QR_URL = ${JSON.stringify(cfg.site && cfg.site.url)}`)) {
  throw new Error('src/qr-url.js 与 data/config.json 的 site.url 不一致：先运行 npm run qr');
}
const fontLicense = (await readFile(path.join(root, 'public/fonts/OFL.txt'), 'utf8'))
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;');
await mkdir(path.join(root, 'dist'), { recursive: true });

async function bundle(entry, tplFile, outFile) {
  const tpl = await readFile(path.join(root, tplFile), 'utf8');
  const out = await build({
    entryPoints: [path.join(root, entry)],
    bundle: true,
    format: 'iife',
    write: false,
    target: ['es2019'],
    charset: 'utf8',
    legalComments: 'none',
    loader: { '.png': 'dataurl', '.woff2': 'dataurl' }
  });
  const js = out.outputFiles[0].text;
  const html = tpl
    .replace('/*__LICENSE__*/', () => license.replace(/&/g, '&amp;').replace(/</g, '&lt;'))
    .replace('__ICON__', icon)
    .split('/*__CSS__*/').join(css)
    .split('/*__JS__*/').join(js)
    .split('/*__FONT_LICENSE__*/').join(fontLicense);
  await writeFile(path.join(root, outFile), html, 'utf8');
  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`built ${outFile} (${kb} KB)`);
}

await bundle('src/main.js', 'src/index.html', 'dist/index.html');
