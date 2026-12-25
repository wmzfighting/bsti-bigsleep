// 结果卡 v2 后备字体（OFL 1.1 子集，见 public/fonts/OFL.txt）
// 系统字体（Songti SC / PingFang SC / Arial Black / Georgia / Menlo）缺失时兜底，
// 保证安卓 / 微信等设备上的字形与排版不跑版；Mac / iOS 外观不变。
import serif900 from '../public/fonts/bsti-serif-900.woff2';
import sans400 from '../public/fonts/bsti-sans-400.woff2';
import sans700 from '../public/fonts/bsti-sans-700.woff2';
import black400 from '../public/fonts/bsti-black-400.woff2';
import georgia700 from '../public/fonts/bsti-georgia-700.woff2';
import mono400 from '../public/fonts/bsti-mono-400.woff2';

export const FONT_FACES = [
  { family: 'BSTI Serif', weight: '900', data: serif900 },
  { family: 'BSTI Sans', weight: '400', data: sans400 },
  { family: 'BSTI Sans', weight: '700', data: sans700 },
  { family: 'BSTI Black', weight: '400', data: black400 },
  { family: 'BSTI Georgia', weight: '700', data: georgia700 },
  { family: 'BSTI Mono', weight: '400', data: mono400 }
];

let loadPromise = null;

// 等全部后备字体就绪后再让 Canvas 出图；不支持 FontFace 的环境直接放行
export function ensureCardFonts() {
  if (loadPromise) return loadPromise;
  if (typeof FontFace !== 'function' || typeof document === 'undefined' || !document.fonts) {
    loadPromise = Promise.resolve(false);
    return loadPromise;
  }
  loadPromise = Promise.all(
    FONT_FACES.map((f) => {
      try {
        const face = new FontFace(f.family, `url(${f.data})`, { weight: f.weight, style: 'normal' });
        document.fonts.add(face);
        return face.load().catch(() => null);
      } catch (e) {
        return Promise.resolve(null);
      }
    })
  ).then(() => true);
  return loadPromise;
}
