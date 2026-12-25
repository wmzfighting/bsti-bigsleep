// 结果卡 · 三款（A 档案 / B 海报 / C 鉴定书）
// 逻辑画布 600×800，输出 1200×1600；预览与导出共用同一张 Canvas。
// 抬头与首页统一：BSTI + 黑块「大睡人格测试」+ 编号 + zzz。
import { figureSrc } from './figures.js';
import { ensureCardFonts } from './fonts-embed.js';
import { QR_SIZE, QR_QUIET, QR_BITS } from './qr-url.js';
import SHARE_COPY from '../data/share-copy.json';

export const STYLES = {
  A: { key: 'A', label: '档案', name: '人格档案' },
  B: { key: 'B', label: '海报', name: '收藏海报' },
  C: { key: 'C', label: '鉴定书', name: '大睡人格鉴定书' }
};
export const STYLE_ORDER = ['A', 'B', 'C'];

export function hasV2(code) {
  return Object.prototype.hasOwnProperty.call(SHARE_COPY, code);
}

const W = 600;
const H = 800;
const SCALE = 2;

const F = {
  serif: '"Songti SC","BSTI Serif",serif',
  sans: '"PingFang SC","BSTI Sans",sans-serif',
  mono: 'Menlo,"BSTI Mono","BSTI Sans",monospace',
  georgia: 'Georgia,"BSTI Georgia",serif',
  black: '"Arial Black","BSTI Black",sans-serif'
};

const INK = '#211e18';
const RED = '#b63724';
const YELLOW_MARK = '#ffda48';
const ZZZ = '#5754bc';
const B_INK = '#252341';
const B_RED = '#aa321f';
const C_RED = '#a52f20';

let _mctx = null;
function measureCtx() {
  if (!_mctx) {
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 8;
    _mctx = c.getContext('2d');
  }
  return _mctx;
}

const _fm = new Map();
function fm(f) {
  const key = `${f.weight || 400}|${f.size}|${f.fam || F.sans}`;
  let v = _fm.get(key);
  if (!v) {
    const ctx = measureCtx();
    ctx.save();
    ctx.font = `${f.weight || 400} ${f.size}px ${f.fam || F.sans}`;
    const m = ctx.measureText('国Mg');
    ctx.restore();
    const a = m.fontBoundingBoxAscent || f.size * 0.88;
    const d = m.fontBoundingBoxDescent || f.size * 0.22;
    v = { a, d };
    _fm.set(key, v);
  }
  return v;
}

function setFont(ctx, f) {
  ctx.font = `${f.weight || 400} ${f.size}px ${f.fam || F.sans}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${f.ls || 0}px`;
  ctx.textBaseline = 'alphabetic';
}

function measure(ctx, text, f) {
  ctx.save();
  setFont(ctx, f);
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

function txt(ctx, text, x, baseline, f, color, align = 'left') {
  ctx.save();
  setFont(ctx, f);
  ctx.fillStyle = color || INK;
  ctx.textAlign = align;
  ctx.fillText(text, x, baseline);
  ctx.restore();
}

// 绝对定位块：top + 固定 line-height
function baseTop(top, lh, f) {
  const { a, d } = fm(f);
  return top + (lh - a - d) / 2 + a;
}
// 绝对定位块：top + normal 行高
function baseNormal(top, f) {
  return top + fm(f).a;
}
// flex 垂直居中：给定中心线
function baseCenter(cy, f) {
  const { a, d } = fm(f);
  return cy + (a - d) / 2;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r || 0, w / 2, h / 2);
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, rr);
  } else {
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}

// ---------- 通用部件 ----------

function drawZzz(ctx, rightEdge, centerY, color) {
  const g = { fam: F.georgia, weight: 900 };
  const items = [
    { t: 'z', size: 17, rot: 0, dx: 0, dy: 0 },
    { t: 'z', size: 23, rot: 14, dx: 3, dy: -2 },
    { t: 'Z', size: 28, rot: 0, dx: 7, dy: -7 }
  ];
  const widths = [];
  const heights = [];
  items.forEach((it) => {
    const f = { ...g, size: it.size };
    widths.push(measure(ctx, it.t, f));
    const m = fm(f);
    heights.push(m.a + m.d);
  });
  const Hc = Math.max(...heights);
  const left = rightEdge - 54;
  const containerTop = centerY - Hc / 2;
  ctx.save();
  // 容器整体逆时针 8°（绕自身中心）
  ctx.translate(left + 27, centerY);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.translate(-(left + 27), -centerY);
  let ix = left;
  items.forEach((it, i) => {
    const f = { ...g, size: it.size };
    const w = widths[i];
    const h = heights[i];
    const boxLeft = ix;
    ix += w;
    const boxTop = containerTop + Hc - h; // align-items: end
    const icx = boxLeft + w / 2 + it.dx;
    const icy = boxTop + h / 2 + it.dy;
    ctx.save();
    ctx.translate(icx, icy);
    if (it.rot) ctx.rotate((it.rot * Math.PI) / 180);
    txt(ctx, it.t, -w / 2, -h / 2 + fm(f).a, f, color, 'left');
    ctx.restore();
  });
  ctx.restore();
}

function drawBrandLock(ctx, { x, centerY, brand, tagline, size, chipSize, chipH, color, chipBg, chipFg }) {
  const bf = { size, weight: 900, fam: F.serif };
  txt(ctx, brand, x, baseCenter(centerY, bf), bf, color, 'left');
  const bw = measure(ctx, brand, bf);
  const cf = { size: chipSize, weight: 700, fam: F.sans, ls: 0.6 };
  const padX = 6;
  const chipW = measure(ctx, tagline, cf) + padX * 2;
  const cx = x + bw + 10;
  ctx.fillStyle = chipBg;
  roundRect(ctx, cx, centerY - chipH / 2, chipW, chipH, 2);
  ctx.fill();
  txt(ctx, tagline, cx + padX, baseCenter(centerY, cf), cf, chipFg, 'left');
}

function drawHeader(ctx, o) {
  const { x, right, w, top, h, border, color, brand, tagline, brandSize, chipSize, chipH, chipBg, chipFg, small, centerY } = o;
  drawBrandLock(ctx, { x, centerY, brand, tagline, size: brandSize, chipSize, chipH, color, chipBg, chipFg });
  const sf = { size: 15, fam: F.mono };
  txt(ctx, small, right - 74, baseCenter(centerY, sf), sf, color, 'right');
  drawZzz(ctx, right, centerY, ZZZ);
  ctx.fillStyle = color;
  ctx.fillRect(x, top + h - border, w, border);
}

function fitCode(ctx, code, { maxSize, maxW, lsRatio, minSize = 30 }) {
  let size = maxSize;
  for (;;) {
    const f = { size, weight: 400, fam: F.black, ls: -size * lsRatio };
    if (measure(ctx, code, f) <= maxW || size <= minSize) return f;
    size -= 1;
  }
}

function drawStamp(ctx, text, cx, cy, sw, sh) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1;
  roundRect(ctx, -sw / 2 + 0.5, -sh / 2 + 0.5, sw - 1, sh - 1, 4);
  ctx.stroke();
  roundRect(ctx, -sw / 2 + 2, -sh / 2 + 2, sw - 4, sh - 4, 2.2);
  ctx.stroke();
  const f = { size: 17, weight: 900, fam: F.serif, ls: 1 };
  const { a, d } = fm(f);
  txt(ctx, text, 0, (a - d) / 2, f, RED, 'center');
  ctx.restore();
}

// 单行字号自适应：默认按原字号，超宽缩到 85%；仍超宽继续缩到放下并记入 QA（待精排）
function fitLine(ctx, text, f, maxW, minRatio, qa, label) {
  const base = f.size;
  const widthAt = (size, ls) => measure(ctx, text, { ...f, size, ls: ls == null ? f.ls || 0 : ls });
  let size = base;
  while (size > base * minRatio && widthAt(size) > maxW) size -= 0.5;
  if (widthAt(size) > maxW) {
    // 到 85% 仍差一点点：轻微收紧字距（不缩破 85%，也不裁切）
    const baseLs = f.ls || 0;
    for (let ls = -0.2; ls >= -1.6; ls -= 0.2) {
      if (widthAt(size, baseLs + ls) <= maxW) {
        if (qa) qa.push(`${label} 缩到 ${(size / base).toFixed(2)} 并收字距 ${ls.toFixed(1)}px（${text}）`);
        return { ...f, size, ls: baseLs + ls };
      }
    }
  }
  let harsh = false;
  while (size > 12 && widthAt(size) > maxW) {
    size -= 0.5;
    harsh = true;
  }
  if (qa) {
    if (harsh) qa.push(`${label} 超宽：缩到 ${(size / base).toFixed(2)} 仍待精排（${text}）`);
    else if (size < base) qa.push(`${label} 自动缩字 ${(size / base).toFixed(2)}（${text}）`);
  }
  return { ...f, size };
}

function drawName(ctx, { cn, stamp, top, size, ls, x, color, qa }) {
  const f = { size, weight: 900, fam: F.serif, ls };
  const m = fm(f);
  const lineH = m.a + m.d;
  const stampF = { size: 17, weight: 900, fam: F.serif, ls: 1 };
  const sw = measure(ctx, stamp, stampF) + 14 + 6;
  const sh = 17 + 10 + 6;
  const boxH = Math.max(lineH, sh);
  const cy = top + boxH / 2;
  txt(ctx, cn, x, baseCenter(cy, f), f, color, 'left');
  const nameW = measure(ctx, cn, f);
  const scx = x + nameW + 18 + sw / 2;
  if (qa) qa.push(`name 右缘 ${(x + nameW + 18 + sw).toFixed(1)}（${cn}）`);
  drawStamp(ctx, stamp, scx, cy, sw, sh);
}

function drawFigure(ctx, img, { x, y, w, rot = 0 }) {
  if (!img) return;
  const iw = img.naturalWidth || img.width || 510;
  const ih = img.naturalHeight || img.height || 405;
  const h = (w * ih) / iw;
  if (rot) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(img, x, y, w, h);
  }
}

function drawScoreLine(ctx, x, top, { pct, hits, total }, color) {
  const fN = { size: 17, fam: F.sans };
  const fB = { size: 17, weight: 700, fam: F.sans };
  const segs = [
    ['系统自评 ', fN],
    [`${pct}%`, fB],
    [`　·　命中 ${hits} / ${total} 题`, fN]
  ];
  const base = baseNormal(top, fN);
  let cx = x;
  segs.forEach(([t, f]) => {
    txt(ctx, t, cx, base, f, color, 'left');
    cx += measure(ctx, t, f);
  });
}

function drawSeal(ctx, pct) {
  const cx = 68 + 51;
  const cy = 259 + 51;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.strokeStyle = B_RED;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 51 - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  const f1 = { size: 17, weight: 700, fam: F.sans };
  const f2 = { size: 32, weight: 700, fam: F.georgia };
  const h1 = fm(f1).a + fm(f1).d;
  const h2 = fm(f2).a + fm(f2).d;
  const top = -(h1 + h2) / 2;
  txt(ctx, '系统自评', 0, baseCenter(top + h1 / 2, f1), f1, B_RED, 'center');
  txt(ctx, `${pct}%`, 0, baseCenter(top + h1 + h2 / 2, f2), f2, B_RED, 'center');
  ctx.restore();
}

function drawQuoteA(ctx, lines, top, x, color, qa) {
  const baseF = { weight: 900, fam: F.serif };
  const L = 36 * 1.32;
  let size = 36;
  const widthAt = (s) => Math.max(...lines.map((ln) => measure(ctx, ln, { ...baseF, size: s })));
  while (size > 36 * 0.85 && widthAt(size) > 536) size -= 0.5;
  let harsh = false;
  while (size > 12 && widthAt(size) > 536) {
    size -= 0.5;
    harsh = true;
  }
  if (qa && harsh) qa.push(`quoteA 超宽：缩到 ${(size / 36).toFixed(2)} 待精排`);
  else if (qa && size < 36) qa.push(`quoteA 自动缩字 ${(size / 36).toFixed(2)}`);
  const qf = { ...baseF, size };
  const lh = size * 1.32;
  txt(ctx, lines[0], x, baseTop(top, lh, qf), qf, color, 'left');
  const base2 = baseTop(top + lh, lh, qf);
  const m = fm(qf);
  const boxTop = base2 - m.a;
  const boxH = m.a + m.d;
  const w2 = measure(ctx, lines[1], qf);
  ctx.save();
  ctx.fillStyle = YELLOW_MARK;
  ctx.fillRect(x, boxTop + boxH * 0.63, w2, boxH * 0.3);
  ctx.restore();
  txt(ctx, lines[1], x, base2, qf, color, 'left');
}

function drawQuoteB(ctx, lines, top, qa) {
  const f1 = fitLine(ctx, lines[0], { size: 34, weight: 900, fam: F.serif }, 536, 0.85, qa, 'quoteB-1');
  const f2 = fitLine(ctx, lines[1], { size: 46, weight: 900, fam: F.serif }, 536, 0.85, qa, 'quoteB-2');
  const L = f1.size * 1.32;
  txt(ctx, lines[0], 300, baseTop(top, L, f1), f1, B_INK, 'center');
  const m = fm(f2);
  const L2 = m.a + m.d;
  const base2 = baseTop(top + L, L2, f2);
  txt(ctx, lines[1], 300, base2, f2, '#af301e', 'center');
}

function drawQuoteC(ctx, lines, top, x, color, qa) {
  const baseF = { weight: 900, fam: F.serif };
  let size = 29;
  const widthAt = (s) => Math.max(...lines.map((ln) => measure(ctx, ln, { ...baseF, size: s })));
  while (size > 29 * 0.85 && widthAt(size) > 516) size -= 0.5;
  let harsh = false;
  while (size > 12 && widthAt(size) > 516) {
    size -= 0.5;
    harsh = true;
  }
  if (qa && harsh) qa.push(`quoteC 超宽：缩到 ${(size / 29).toFixed(2)} 待精排`);
  else if (qa && size < 29) qa.push(`quoteC 自动缩字 ${(size / 29).toFixed(2)}`);
  const qf = { ...baseF, size };
  const lh = size * 1.32;
  txt(ctx, lines[0], x, baseTop(top, lh, qf), qf, color, 'left');
  txt(ctx, lines[1], x, baseTop(top + lh, lh, qf), qf, color, 'left');
}

function drawCopy(ctx, lines, x, top, f, lh, color, maxW, qa, tag) {
  lines.forEach((ln, i) => {
    if (qa) {
      const w = measure(ctx, ln, f);
      if (w > maxW) qa.push(`${tag || 'copy'} 超宽 ${w.toFixed(0)}>${maxW}（${ln}）`);
    }
    txt(ctx, ln, x, baseTop(top + i * lh, lh, f), f, color, 'left');
  });
}

function drawStats(ctx, { x, w, top, h, metrics, color, qa }) {
  ctx.fillStyle = color;
  ctx.fillRect(x, top, w, 2);
  ctx.fillRect(x, top + h - 1, w, 1);
  const cy = top + (h + 1) / 2;
  const half = w / 2;
  const nameF = { size: 17, fam: F.sans };
  const lineOf = (f) => fm(f).a + fm(f).d;
  const cells = metrics.map((m, i) => {
    const padL = i === 1 ? 18 : 0;
    const padR = i === 0 ? 18 : 0;
    const cellL = x + i * half;
    const left = cellL + padL;
    const right = cellL + half - padR;
    const availW = right - left;
    const long = m.value.length > 4 || m.name.length > 5;
    const valF = { size: long ? 22 : 27, weight: 900, fam: F.serif };
    const nw = measure(ctx, m.name, nameF);
    const vw = measure(ctx, m.value, valF);
    if (nw + 10 + vw <= availW) {
      return { mode: 'row', left, right, nameF, valF, m };
    }
    // 放不下：名称在上、值在下，保持指标区高度
    if (qa) qa.push(`stats 改上下排（${m.name} / ${m.value}）`);
    const nf = { size: h <= 54 ? 14 : 15, fam: F.sans };
    let vs = long ? 22 : 27;
    while (vs > 12 && measure(ctx, m.value, { ...valF, size: vs }) > availW) vs -= 0.5;
    if (qa && vs < 16) qa.push(`stats 值过窄缩到 ${vs}（${m.value}）`);
    return { mode: 'col', left, right, nameF: nf, valF: { ...valF, size: vs }, m };
  });
  const stacked = cells.some((c) => c.mode === 'col');
  const divH = stacked ? Math.min(h - 6, 46) : Math.max(lineOf(nameF), ...cells.map((c) => lineOf(c.valF)));
  ctx.fillRect(x + half, cy - divH / 2, 1, divH);
  cells.forEach((c) => {
    if (c.mode === 'row') {
      txt(ctx, c.m.name, c.left, baseCenter(cy, c.nameF), c.nameF, color, 'left');
      txt(ctx, c.m.value, c.right, baseCenter(cy, c.valF), c.valF, color, 'right');
    } else {
      const yo = h <= 54 ? 11 : 13;
      txt(ctx, c.m.name, c.left, baseCenter(cy - yo, c.nameF), c.nameF, color, 'left');
      txt(ctx, c.m.value, c.left, baseCenter(cy + yo - 1, c.valF), c.valF, color, 'left');
    }
  });
}

function drawPair(ctx, { x, top, labels, best, worst, color, qa }) {
  const lf = { size: 16, fam: F.sans };
  const vBase = { size: 18, weight: 700, fam: F.sans };
  const lh = fm(lf).a + fm(lf).d;
  const cols = [
    [x, labels.best, best, 268 - 8],
    [x + 268 + 18, labels.worst, worst, 250]
  ];
  cols.forEach(([cx, label, val, maxW], i) => {
    const w = measure(ctx, val, vBase);
    let vf = vBase;
    if (w > maxW) {
      let sz = 18;
      while (sz > 13 && measure(ctx, val, { ...vBase, size: sz }) > maxW) sz -= 0.5;
      vf = { ...vBase, size: sz };
      if (qa) qa.push(`pair-${i} 超宽：${w.toFixed(0)}>${maxW}，缩到 ${sz}（${val}）`);
    }
    txt(ctx, label, cx, baseNormal(top, lf), lf, color, 'left');
    txt(ctx, val, cx, baseNormal(top + lh + 4, vf), vf, color, 'left');
  });
}

function drawFooter(ctx, { x, right, top, h, color, brand, disclaimer, qrMode }) {
  ctx.fillStyle = color;
  ctx.fillRect(x, top, 600 - 2 * x, 2);
  const cy = top + 61;
  const strongF = { size: 22, weight: 900, fam: F.serif };
  const pF = { size: 16, fam: F.sans };
  const sh = fm(strongF).a + fm(strongF).d;
  const ph = fm(pF).a + fm(pF).d;
  const gap = 8;
  const blockH = sh + gap + ph;
  const bTop = cy - blockH / 2;
  txt(ctx, brand, x, baseTop(bTop, sh, strongF), strongF, color, 'left');
  txt(ctx, disclaimer, x, baseTop(bTop + sh + gap, ph, pF), pF, color, 'left');

  if (qrMode !== 'qr') return;
  // 站点固定二维码：29×29 模块 + 4 模块静区，2.5 逻辑像素/模块（1200×1600 导出即 5px/模块，整数格）
  const M = 2.5;
  const qrPx = (QR_SIZE + QR_QUIET * 2) * M; // 92.5
  const qrX = right - qrPx;
  const qrY = Math.round(cy - qrPx / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX, qrY, qrPx, qrPx);
  ctx.fillStyle = color;
  const ox = qrX + QR_QUIET * M;
  const oy = qrY + QR_QUIET * M;
  for (let r = 0; r < QR_SIZE; r++) {
    const row = r * QR_SIZE;
    for (let c = 0; c < QR_SIZE; c++) {
      if (QR_BITS.charCodeAt(row + c) === 49) ctx.fillRect(ox + c * M, oy + r * M, M, M);
    }
  }

  const scanF = { size: 16, fam: F.sans };
  const lh = 25.6;
  const scanRight = qrX - 12;
  const scanTop = cy - lh;
  txt(ctx, '扫码测测', scanRight, baseTop(scanTop, lh, scanF), scanF, color, 'right');
  txt(ctx, '你的睡眠人格 →', scanRight, baseTop(scanTop + lh, lh, scanF), scanF, color, 'right');
}

// ---------- 三款布局 ----------

function drawCardA(ctx, m, img, opts, qa) {
  const X = 32;
  const Wc = 536;
  ctx.fillStyle = '#fbf7eb';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f5e3a7';
  ctx.fillRect(0, 0, W, 264);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 264, W, 2);

  drawHeader(ctx, {
    x: X, right: 568, w: Wc, top: 15, h: 47, border: 3, color: INK,
    brand: m.brand.code, tagline: m.brand.tagline,
    brandSize: 23, chipSize: 13, chipH: 21, chipBg: INK, chipFg: '#fbf7eb',
    small: `№ ${m.seed}`,
    centerY: 33
  });

  const cf = fitCode(ctx, m.code, { maxSize: 72, maxW: 330, lsRatio: 0.05 });
  if (qa && cf.size < 72) qa.push(`codeA 缩到 ${cf.size}px`);
  txt(ctx, m.code, X - 3, baseTop(80, 76, cf), cf, INK, 'left');

  drawName(ctx, { cn: m.cn, stamp: m.stamp, top: 159, size: 33, ls: 2, x: X, color: INK, qa });
  drawScoreLine(ctx, X, 217, m, INK);
  drawFigure(ctx, img, { x: 352, y: 69, w: 244 });
  drawQuoteA(ctx, m.lines, 280, X, INK, qa);
  drawCopy(ctx, m.copy, X, 393, { size: 20, fam: F.sans }, 31, INK, 536, qa, 'copyA');
  drawStats(ctx, { x: X, w: Wc, top: 478, h: 68, metrics: m.metrics, color: INK, qa });
  drawPair(ctx, { x: X, top: 563, labels: m.labels, best: m.rvBest, worst: m.rvWorst, color: INK, qa });
  const ef = { size: 21, weight: 900, fam: F.serif };
  if (qa && measure(ctx, m.end, ef) > 536) qa.push(`endA 超宽（${m.end}）`);
  txt(ctx, m.end, X, baseNormal(631, ef), ef, INK, 'left');
  drawFooter(ctx, {
    x: X, right: 568, top: 673, h: 108, color: INK,
    brand: `${m.brand.code} · ${m.brand.tagline}`, disclaimer: '睡眠性格测试 · 纯属娱乐', qrMode: opts.qrMode
  });
}

function drawCardB(ctx, m, img, opts, qa) {
  const X = 32;
  const Wc = 536;
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f6df92';
  ctx.fillRect(0, 0, W, 395);

  drawHeader(ctx, {
    x: X, right: 568, w: Wc, top: 15, h: 47, border: 2, color: B_INK,
    brand: m.brand.code, tagline: m.brand.tagline,
    brandSize: 23, chipSize: 13, chipH: 21, chipBg: B_INK, chipFg: '#fffaf0',
    small: `№ ${m.seed}`,
    centerY: 33.5
  });

  const cf = fitCode(ctx, m.code, { maxSize: 120, maxW: 536, lsRatio: 0.06 });
  if (qa && cf.size < 120) qa.push(`codeB 缩到 ${cf.size}px`);
  txt(ctx, m.code, X - 3, baseTop(62, 116, cf), cf, B_INK, 'left');

  drawName(ctx, { cn: m.cn, stamp: m.stamp, top: 190, size: 31, ls: 1, x: X, color: B_INK, qa });
  drawSeal(ctx, m.pct);
  drawFigure(ctx, img, { x: 262, y: 168, w: 330, rot: -3 });
  drawQuoteB(ctx, m.lines, 430, qa);
  drawStats(ctx, { x: X, w: Wc, top: 551, h: 68, metrics: m.metrics, color: B_INK, qa });
  const ef = { size: 21, weight: 900, fam: F.serif };
  if (qa && measure(ctx, m.end, ef) > 536) qa.push(`endB 超宽（${m.end}）`);
  txt(ctx, m.end, 300, baseNormal(632, ef), ef, B_INK, 'center');
  drawFooter(ctx, {
    x: X, right: 568, top: 673, h: 108, color: B_INK,
    brand: `${m.brand.code} · ${m.brand.tagline}`, disclaimer: '睡眠性格测试 · 纯属娱乐', qrMode: opts.qrMode
  });
}

function drawCardC(ctx, m, img, opts, qa) {
  const X = 42;
  const Wc = 516;
  const right = 558;
  ctx.fillStyle = '#faf6e9';
  ctx.fillRect(0, 0, W, H);

  // 5px double 外框，inset 14
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5 / 3;
  ctx.strokeRect(14 + 5 / 6, 14 + 5 / 6, W - 28 - 5 / 3, H - 28 - 5 / 3);
  ctx.strokeRect(14 + 5 * 5 / 6, 14 + 5 * 5 / 6, W - 28 - 5 * 5 / 3, H - 28 - 5 * 5 / 3);
  ctx.restore();

  drawHeader(ctx, {
    x: X, right, w: Wc, top: 29, h: 47, border: 1, color: INK,
    brand: m.brand.code, tagline: m.brand.tagline,
    brandSize: 19, chipSize: 11, chipH: 18, chipBg: INK, chipFg: '#faf6e9',
    small: `№ ${m.seed}`,
    centerY: 48
  });

  const tf = { size: 40, weight: 900, fam: F.serif, ls: 6 };
  txt(ctx, '大睡人格鉴定书', 300, baseNormal(88, tf), tf, C_RED, 'center');
  const enf = { size: 14, weight: 700, fam: F.georgia, ls: 3 };
  txt(ctx, 'BIG SLEEP TYPE INDICATOR', 300, baseNormal(147, enf), enf, INK, 'center');

  ctx.fillStyle = INK;
  ctx.fillRect(X, 179, Wc, 2);
  ctx.fillRect(X, 348, Wc, 2);

  const lf = { size: 19, weight: 900, fam: F.serif };
  txt(ctx, '受测者自述', X, baseNormal(365, lf), lf, C_RED, 'left');

  const cf = fitCode(ctx, m.code, { maxSize: 52, maxW: 300, lsRatio: 0.05 });
  if (qa && cf.size < 52) qa.push(`codeC 缩到 ${cf.size}px`);
  txt(ctx, m.code, X - 3, baseTop(191, 54, cf), cf, INK, 'left');

  drawName(ctx, { cn: m.cn, stamp: m.stamp, top: 250, size: 27, ls: 2, x: X, color: INK, qa });
  drawScoreLine(ctx, X, 304, m, INK);
  drawFigure(ctx, img, { x: 366, y: 181, w: 206 });
  drawQuoteC(ctx, m.lines, 399, X, INK, qa);
  drawCopy(ctx, m.report, X, 490, { size: 18, fam: F.sans }, 18 * 1.55, INK, 516, qa, 'reportC');
  drawStats(ctx, { x: X, w: Wc, top: 559, h: 54, metrics: m.metrics, color: INK, qa });
  const ef = { size: 19, weight: 900, fam: F.serif };
  const et = `鉴定结论　${m.review}`;
  if (qa && measure(ctx, et, ef) > 516) qa.push(`评审意见 超宽（${et}）`);
  txt(ctx, et, X, baseNormal(624, ef), ef, INK, 'left');
  drawFooter(ctx, {
    x: X, right, top: 661, h: 108, color: INK,
    brand: `${m.brand.code} · ${m.brand.tagline}`, disclaimer: '纯属娱乐 · 不具鉴定效力', qrMode: opts.qrMode
  });
}

// ---------- 数据与图片 ----------

function buildModel(res, data, copy) {
  const r = data.config.result;
  const p = res.personality;
  const byCode = new Map(data.personalities.map((x) => [x.code, x]));
  const best = p.rivals ? byCode.get(p.rivals.best) : null;
  const worst = p.rivals ? byCode.get(p.rivals.worst) : null;
  const idx = Array.isArray(copy.metricIdx) ? copy.metricIdx : [0, 1];
  const metrics = idx.map((i) => (p.metrics || [])[i]).filter(Boolean);
  return {
    code: p.code,
    cn: p.cn || '',
    pct: res.pct,
    hits: res.hits,
    total: res.total,
    seed: res.seedLabel,
    stamp: res.hidden ? '隐藏款' : r.stamp,
    lines: copy.lines,
    copy: copy.copy,
    report: copy.report,
    end: copy.end,
    review: copy.review,
    metrics,
    rvBest: best ? `${best.code} · ${best.cn || ''}` : '—',
    rvWorst: worst ? `${worst.code} · ${worst.cn || ''}` : '—',
    labels: { best: r.rivalBest, worst: r.rivalWorst },
    brand: data.config.brand
  };
}

const imgCache = new Map();
function loadFigure(code) {
  const src = figureSrc(code);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('figure load fail: ' + code));
    img.src = src;
  });
  imgCache.set(src, p);
  return p;
}

export async function renderCardV2(res, data, style = 'A', opts = {}) {
  // 先等内嵌后备字体就绪再量字宽，避免字体晚到导致度量缓存错位
  try {
    await ensureCardFonts();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  } catch (e) {}
  const code = res.personality.code;
  const copy = SHARE_COPY[code];
  if (!copy) throw new Error('no share copy: ' + code);
  const options = { qrMode: opts.qrMode || 'none' };
  let img = null;
  try {
    img = await loadFigure(code);
  } catch (e) {
    img = null;
  }
  const m = buildModel(res, data, copy);
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(SCALE, SCALE);
  if (style === 'B') drawCardB(ctx, m, img, options, opts.qa);
  else if (style === 'C') drawCardC(ctx, m, img, options, opts.qa);
  else drawCardA(ctx, m, img, options, opts.qa);
  ctx.restore();
  return canvas;
}
