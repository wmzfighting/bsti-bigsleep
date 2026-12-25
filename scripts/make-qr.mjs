// 生成结果卡二维码矩阵与公开二维码图：node scripts/make-qr.mjs
// URL 唯一来源：data/config.json 的 site.url；改地址后重跑本脚本，再 npm run build。
import QRCode from 'qrcode';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'data/config.json'), 'utf8'));
const url = cfg.site && cfg.site.url;
if (!url) throw new Error('data/config.json site.url is empty');

const qr = QRCode.create(url, { errorCorrectionLevel: 'Q' });
const size = qr.modules.size;
const bits = Array.from(qr.modules.data, (v) => (v ? '1' : '0')).join('');
const js = `// 自动生成，勿手改：node scripts/make-qr.mjs（源头 data/config.json site.url）
export const QR_URL = ${JSON.stringify(url)};
export const QR_SIZE = ${size};
export const QR_QUIET = 4;
export const QR_BITS = '${bits}';
`;
await writeFile(path.join(root, 'src/qr-url.js'), js, 'utf8');

await mkdir(path.join(root, 'public'), { recursive: true });
await QRCode.toFile(path.join(root, 'public/qr.png'), url, {
  errorCorrectionLevel: 'Q',
  margin: 4,
  width: 768,
  color: { dark: '#1a1712ff', light: '#fffdf7ff' }
});
console.log(`QR ${size}x${size} -> src/qr-url.js, public/qr.png (${url})`);
