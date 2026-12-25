// 可复现随机：答案序列哈希做种子（同一套答案重测一致）

export function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// answers: [{ q, opt }] → 32 位种子
export function answerSeed(answers) {
  const s = answers.map((a) => `${a.q}:${a.opt}`).join('|');
  return xmur3(s)();
}

export function pickIndexForSeed(len, seed) {
  const r = mulberry32(seed);
  return Math.floor(r() * len) % len;
}

export function hashLabel(seed) {
  return (seed >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
}
