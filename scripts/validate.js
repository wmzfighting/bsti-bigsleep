// npm test：schema / 题数 / 人格全可达 / 对家引用 / 配图槽 / 彩蛋触发
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { score } from '../src/engine.js';
import { resolveScene, optionTargets } from '../src/router.js';
import { QR_URL, QR_SIZE, QR_QUIET, QR_BITS } from '../src/qr-url.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = async (f) => JSON.parse(await readFile(path.join(root, 'data', f), 'utf8'));
const questions = await load('questions.json');
const personalities = await load('personalities.json');
const config = await load('config.json');
const DATA = { questions, personalities, config };

let fail = 0;
const ok = (cond, msg) => {
  if (cond) console.log(`  ✓ ${msg}`);
  else {
    console.error(`  ✗ ${msg}`);
    fail++;
  }
};

const codes = new Set(personalities.map((p) => p.code));
ok(config.landing.examples.length > 0 && config.landing.examples.every(code =>
  personalities.some(p => p.code === code && !p.hidden && p.intro && p.cn)
), '首页首批人格与金句有效');

console.log('· 二维码');
ok(config.site && config.site.url === QR_URL, `site.url 与二维码地址一致（${QR_URL}）`);
ok(Number.isInteger(QR_SIZE) && QR_SIZE >= 21 && QR_BITS.length === QR_SIZE * QR_SIZE && /^[01]+$/.test(QR_BITS), `二维码矩阵 ${QR_SIZE}×${QR_SIZE}`);
ok(QR_QUIET === 4, '二维码静区 4 模块');
ok(existsSync(path.join(root, 'public', 'qr.png')), 'public/qr.png 存在');

console.log('· 学段');
ok(
  Array.isArray(config.quiz.stageChips) &&
    config.quiz.stageChips.length > 0 &&
    config.quiz.stageChips.every((c) => ['K12', 'college'].includes(config.quiz.stageToScene[c])),
  `学段 chip ${config.quiz.stageChips.join(' / ')} 均映射到 K12 / college`
);
ok(['小学', '初中', '高中', '大学', '硕博'].every((k) => config.quiz.stageToScene[k]), '旧学段 key 仍可解析（会话兼容）');
const regular = personalities.filter((p) => !p.hidden);
const hidden = personalities.filter((p) => p.hidden);
const LETTERS = 'ABCDEFGH';

console.log('· 题库');
ok(questions.length === 15, `题数 = 15（实际 ${questions.length}）`);
const byType = questions.reduce((m, q) => ((m[q.type] = (m[q.type] || 0) + 1), m), {});
ok(byType.hook === 1 && byType.identity === 1 && byType.scored === 12 && byType.blind === 1, `题型分布 ${JSON.stringify(byType)}`);
ok(questions[0].type === 'hook' && questions[1].type === 'identity' && questions[14].type === 'blind', 'Q1 开场 / Q2 身份 / Q15 盲选');
for (const q of questions) {
  if (q.type === 'identity') {
    ok(q.options.some((o) => o.followUp === 'stageChip'), `${q.id} 学生身份触发学段 chip`);
    continue;
  }
  ok(q.options.length >= 3, `${q.id} 选项数 ${q.options.length}`);
  for (const o of q.options) {
    ok(Array.isArray(o.targets) && o.targets.length >= 1 && o.targets.every((c) => codes.has(c)), `${q.id} 选项 targets 合法`);
    for (const [tag] of Object.entries(o.tags || {})) {
      ok((config.tagAffinity[tag] || []).length > 0, `${q.id} tag「${tag}」有亲和映射`);
    }
    for (const [scene, arr] of Object.entries(o.targetsByScene || {})) {
      ok(arr.every((c) => codes.has(c)), `${q.id} targetsByScene[${scene}] 合法`);
    }
  }
}

console.log('· 人格');
ok(regular.length === 32, `常规人格 = 32（实际 ${regular.length}）`);
ok(hidden.length >= 2, `隐藏人格 ≥ 2（实际 ${hidden.length}）`);
for (const p of personalities) {
  ok(!!p.intro, `${p.code} 有 intro`);
  ok(Array.isArray(p.desc) && p.desc.length === 3, `${p.code} desc 三段`);
  ok(Array.isArray(p.descShort) && p.descShort.length === 3, `${p.code} descShort 三段`);
  ok(p.metrics.length >= 2 && p.metrics.length <= 3, `${p.code} 伪指标 2–3 个`);
  ok(codes.has(p.rivals.best) && codes.has(p.rivals.worst), `${p.code} 对家引用存在`);
  ok(typeof p.figure === 'string' && p.figure.endsWith('.png') && existsSync(path.join(root, 'public', p.figure)), `${p.code} 配图 PNG 存在（${p.figure}）`);
  for (const [scene, w] of Object.entries(p.weight || {})) {
    ok(['K12', 'college', 'worker', 'home', 'general'].includes(scene) && w > 0, `${p.code} weight.${scene} 合法`);
  }
}

console.log('· 分享短稿（v2 三款）');
const shareCopy = await load('share-copy.json');
const byCode = new Map(personalities.map((p) => [p.code, p]));
for (const [code, c] of Object.entries(shareCopy)) {
  const p = byCode.get(code);
  ok(!!p, `${code} 人格存在`);
  if (!p) continue;
  ok(Array.isArray(c.lines) && c.lines.length === 2 && c.lines.join('') === p.intro, `${code} lines 两行且合并等于 intro`);
  ok(Array.isArray(c.copy) && c.copy.length === 2 && c.copy.every((s) => typeof s === 'string' && s.trim()), `${code} copy 两行`);
  ok(Array.isArray(c.report) && c.report.length === 2 && c.report.every((s) => typeof s === 'string' && s.trim()), `${code} report 两行`);
  ok(typeof c.end === 'string' && c.end.trim().length > 0, `${code} 有 end`);
  ok(typeof c.review === 'string' && c.review.trim().length > 0, `${code} 有 review`);
  ok(
    Array.isArray(c.metricIdx) &&
      c.metricIdx.length === 2 &&
      new Set(c.metricIdx).size === 2 &&
      c.metricIdx.every((i) => Number.isInteger(i) && i >= 0 && i < p.metrics.length),
    `${code} 选用两个合法指标`
  );
}
console.log(`  已接入 v2 短稿：${Object.keys(shareCopy).length} / ${personalities.length}`);
ok(Object.keys(shareCopy).length === personalities.length, '全部人格都已接入 v2 短稿');

console.log('· 可达性（每个常规人格至少一个直接入口）');
for (const p of regular) {
  const hasEntry = questions.some((q) =>
    q.type === 'identity'
      ? false
      : q.options.some((o) => {
          const base = o.targets || [];
          const byScene = Object.values(o.targetsByScene || {}).flat();
          return base.includes(p.code) || byScene.includes(p.code);
        })
  );
  ok(hasEntry, `${p.code} 有入口`);
}
ok(hidden.every((h) => (config.eggs || []).some((e) => e.override === h.code)), '隐藏人格全部有彩蛋入口');
ok(codes.has(config.scoring.fallback), '兜底人格存在');

console.log('· 随机模拟（5000 套答案）');
function rnd(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rnd(20261224);
const seen = new Set();
const counts = {};
const N = 5000;
for (let i = 0; i < N; i++) {
  const answers = [];
  let route = null;
  let stage = null;
  for (const q of questions) {
    if (q.type === 'identity') {
      const idx = Math.floor(r() * q.options.length);
      answers.push({ q: q.id, opt: LETTERS[idx] });
      route = q.options[idx].route;
      if (route === 'student') {
        const chips = config.quiz.stageChips;
        stage = chips[Math.floor(r() * chips.length)];
      }
      continue;
    }
    const idx = Math.floor(r() * q.options.length);
    answers.push({ q: q.id, opt: LETTERS[idx] });
  }
  const meta = { route, stage, scene: resolveScene(route, stage, config), hour: 14, speedSec: 60 + r() * 200 };
  const res = score(answers, meta, DATA);
  if (!res.hidden && (res.matchedQuestions.length !== res.hits || res.matchedQuestions.includes('q02'))) {
    throw new Error('报告引用与计分命中不一致');
  }
  seen.add(res.primary);
  counts[res.primary] = (counts[res.primary] || 0) + 1;
  // 重测一致
  if (i < 50) {
    const again = score(answers, meta, DATA);
    ok(again.primary === res.primary && again.pct === res.pct, `重测一致 ${res.primary}`);
  }
}
const missing = regular.filter((p) => !seen.has(p.code)).map((p) => p.code);
ok(missing.length === 0, `32 常规人格全部可被随机答案命中${missing.length ? '（缺：' + missing.join(',') + '）' : ''}`);
const hiddenSeen = hidden.filter((h) => seen.has(h.code)).map((h) => h.code);
console.log('  隐藏命中：', hiddenSeen.join(', ') || '（随机样本未触发，由下方定向用例验证）');
console.log('  分布：', Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${(v / N * 100).toFixed(1)}%`).join(' '));

console.log('· 定向彩蛋');
function answerFor(predicate) {
  const answers = [];
  let route = 'worker';
  let stage = null;
  for (const q of questions) {
    if (q.type === 'identity') {
      const idx = q.options.findIndex((o) => o.route === route);
      answers.push({ q: q.id, opt: LETTERS[idx] });
      continue;
    }
    let idx = q.options.findIndex((o) => predicate(q, o));
    if (idx < 0) idx = 0;
    answers.push({ q: q.id, opt: LETTERS[idx] });
  }
  return answers;
}
// 全选最躺平
const lieAnswers = [];
for (const q of questions) {
  if (q.type === 'identity') {
    lieAnswers.push({ q: q.id, opt: 'A' });
    continue;
  }
  let idx = q.options.findIndex((o) => o.tags && o.tags['躺']);
  if (idx < 0) idx = 0;
  lieAnswers.push({ q: q.id, opt: LETTERS[idx] });
}
const rLie = score(lieAnswers, { route: 'worker', stage: null, scene: 'worker', hour: 14, speedSec: 80 }, DATA);
ok(rLie.primary === 'BIGTHEORY', `全选最躺平 → BIGTHEORY（实际 ${rLie.primary}）`);
// 硅基卧底：Q2 D + 太快
const spyAnswers = questions.map((q) =>
  q.type === 'identity' ? { q: q.id, opt: 'D' } : { q: q.id, opt: 'A' }
);
const rSpy = score(spyAnswers, { route: 'general', stage: null, scene: 'general', hour: 14, speedSec: 20 }, DATA);
ok(rSpy.primary === 'SILICON', `Q2 选 D + 45 秒内 → SILICON（实际 ${rSpy.primary}）`);
// 凌晨徽章
const rNight = score(lieAnswers.slice(), { route: 'worker', stage: null, scene: 'worker', hour: 3, speedSec: 80 }, DATA);
ok(rNight.badges.some((b) => b.includes('凌晨')), '凌晨 0–5 点 → 时间徽章');
// AGI 元年：Q1 C + Q13 B
const jh = questions.map((q) => {
  if (q.id === 'q01') return { q: q.id, opt: 'C' };
  if (q.id === 'q13') return { q: q.id, opt: 'B' };
  if (q.type === 'identity') return { q: q.id, opt: 'A' };
  return { q: q.id, opt: 'C' };
});
const rJh = score(jh, { route: 'worker', stage: null, scene: 'worker', hour: 14, speedSec: 90 }, DATA);
ok(rJh.badges.some((b) => b.includes('AGI 元年')), 'Q1 C + 嘉豪拉满 → AGI 元年变体');
// 兜底
const q1only = [{ q: 'q01', opt: 'C' }];
const fb = score(q1only, { route: 'worker', stage: null, scene: 'worker', hour: 14, speedSec: 90 }, DATA);
ok(['JIAHAO', 'SHEEP'].includes(fb.primary), `少答/无命中可运行（结果 ${fb.primary}）`);

console.log(fail === 0 ? '\n全部通过 ✓' : `\n${fail} 项未通过 ✗`);
process.exit(fail === 0 ? 0 : 1);
