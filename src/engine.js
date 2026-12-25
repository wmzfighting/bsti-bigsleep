// 计分引擎（纯函数，内容无关：只认 data 传入的 schema）
import { answerSeed, pickIndexForSeed, hashLabel } from './rng.js';
import { resolveScene, optionTargets } from './router.js';

// 统计所有题的作答里每个 tag 被选中的次数
export function countTags(answers, data) {
  const counts = {};
  for (const a of answers) {
    const q = data.questions.find((x) => x.id === a.q);
    if (!q || q.type === 'identity') continue;
    const opt = q.options['ABCDEFGH'.indexOf(a.opt)];
    if (!opt || !opt.tags) continue;
    for (const [tag, w] of Object.entries(opt.tags)) {
      counts[tag] = (counts[tag] || 0) + (Number(w) || 1);
    }
  }
  return counts;
}

// 结构化彩蛋条件判定器（通用递归，加彩蛋不改代码）
export function matchCondition(when, ctx) {
  if (!when) return false;
  const a = ctx.answers;
  const getAnswer = (qid) => (a.find((x) => x.q === qid) || {}).opt;
  if (when.all) return when.all.every((w) => matchCondition(w, ctx));
  if (when.any) return when.any.some((w) => matchCondition(w, ctx));
  if (when.tagCountAtLeast) {
    const { tag, count } = when.tagCountAtLeast;
    return (ctx.tagCounts[tag] || 0) >= count;
  }
  if (when.identityOption) {
    return getAnswer('q02') === when.identityOption;
  }
  if (when.answerSpeedLt !== undefined) {
    return typeof ctx.meta.speedSec === 'number' && ctx.meta.speedSec < when.answerSpeedLt;
  }
  if (when.localHourBetween) {
    const [from, to] = when.localHourBetween;
    const h = ctx.meta.hour;
    return h >= from && h < to;
  }
  if (when.qOption) {
    return getAnswer(when.qOption.q) === when.qOption.option;
  }
  return false;
}

/**
 * 计分引擎（纯函数）
 * @param answers [{ q, opt }] opt 为字母 A/B/C/D
 * @param meta { route, stage, scene, hour, speedSec }
 * @returns result
 */
export function score(answers, meta, data) {
  const cfg = data.config;
  const sc = cfg.scoring;
  const byCode = new Map(data.personalities.map((p) => [p.code, p]));
  const scene = meta.scene || resolveScene(meta.route, meta.stage, cfg);
  const tagCounts = countTags(answers, data);
  const scoredQs = data.questions.filter((q) => q.type !== 'identity');

  // 1) 彩蛋（override 优先于常规匹配；徽章类不覆盖，叠加）
  const badges = [];
  let override = null;
  let variantOf = null;
  let eggId = null;
  const ctx = { answers, meta, tagCounts };
  for (const egg of cfg.eggs || []) {
    if (!matchCondition(egg.when, ctx)) continue;
    if (egg.override) {
      if (!override) {
        override = egg.override;
        eggId = egg.id;
      }
      if (egg.badge) badges.push(egg.badge);
      continue;
    }
    if (egg.variantOf) {
      if (!variantOf) variantOf = egg.variantOf;
      if (egg.badge) badges.push(egg.badge);
      continue;
    }
    if (egg.badge) badges.push(egg.badge);
  }

  // 2) 累计命中分：直接指向（多入口有边际递减，避免通才淹没专才）+ tag 权重
  const directCounts = {};
  const tagScores = {};
  const bump = (obj, code, v) => {
    if (!byCode.has(code)) return;
    obj[code] = (obj[code] || 0) + v;
  };
  for (const a of answers) {
    const q = data.questions.find((x) => x.id === a.q);
    if (!q) continue;
    const opt = q.options['ABCDEFGH'.indexOf(a.opt)];
    if (!opt) continue;
    if (q.type === 'identity') {
      // 身份题上的加权（如选「本体是 Mac mini」→ MACMINI）
      if (opt.boost) bump(directCounts, opt.boost, 1);
      continue;
    }
    const targets = optionTargets(q, opt, scene);
    for (const code of targets) bump(directCounts, code, 1);
    for (const [tag, w] of Object.entries(opt.tags || {})) {
      for (const code of cfg.tagAffinity?.[tag] || []) bump(tagScores, code, sc.tagWeight * (Number(w) || 1));
    }
  }
  const repeat = sc.repeatFactor == null ? 0.35 : sc.repeatFactor;
  const hits = {};
  for (const code of new Set([...Object.keys(directCounts), ...Object.keys(tagScores)])) {
    const dc = directCounts[code] || 0;
    const directScore = dc > 0 ? sc.directHitWeight * (1 + repeat * (dc - 1)) : 0;
    hits[code] = directScore + (tagScores[code] || 0);
  }

  // 2.5) 专才加成：入口越少的人格，单次命中越金贵（避免多入口通才淹没冷门人格）
  const spec = sc.specificityFactor == null ? 0.45 : sc.specificityFactor;
  if (spec > 0) {
    const freq = {};
    for (const q of data.questions) {
      if (q.type === 'identity') continue;
      const codesInQ = new Set();
      for (const o of q.options) {
        for (const c of o.targets || []) codesInQ.add(c);
        for (const arr of Object.values(o.targetsByScene || {})) for (const c of arr) codesInQ.add(c);
      }
      for (const c of codesInQ) freq[c] = (freq[c] || 0) + 1;
    }
    const maxFreq = Math.max(1, ...Object.values(freq));
    for (const code of Object.keys(hits)) {
      const f = freq[code] || 1;
      hits[code] = Math.round(hits[code] * (1 + spec * (1 - f / maxFreq)) * 100) / 100;
    }
  }

  // 3) 身份 / 学段权重（只调权重，不硬过滤）
  let boostCode = null;
  const q2 = answers.find((x) => x.q === 'q02');
  if (q2) {
    const q2def = data.questions.find((x) => x.id === 'q02');
    const o = q2def.options['ABCDEFGH'.indexOf(q2.opt)];
    if (o && o.boost) boostCode = o.boost;
  }
  for (const code of Object.keys(hits)) {
    const p = byCode.get(code);
    let factor = 1;
    if (p && p.weight) {
      factor = p.weight[scene] ?? p.weight[meta.route] ?? 1;
    }
    if (code === boostCode) factor *= sc.boostFactor;
    hits[code] = Math.round(hits[code] * factor * 100) / 100;
  }

  // 4) topN + 答案哈希 seeded 随机
  const ranked = Object.entries(hits)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const topN = Math.max(1, sc.topN || 3);
  const top = ranked.slice(0, topN);
  const seed = answerSeed(answers);
  let primary;
  let pickReason = 'seeded';
  let fallback = false;
  let hidden = false;
  if (override) {
    primary = override;
    pickReason = 'egg';
    hidden = true;
  } else if (!top.length) {
    primary = sc.fallback;
    pickReason = 'fallback';
    fallback = true;
  } else {
    const idx = pickIndexForSeed(top.length, seed);
    primary = top[idx][0];
  }

  const primaryP = byCode.get(primary);

  // 5) 系统自评 %（纯话术）
  const topScore = ranked.length ? ranked[0][1] : 0;
  const myScore = hits[primary] || 0;
  const ratio = override ? 1 : topScore > 0 ? myScore / topScore : 0;
  let pct = Math.round(sc.matchBase + sc.matchSpan * ratio);
  pct = Math.max(sc.matchMin, Math.min(sc.matchMax, pct));
  if (override) pct = sc.matchMax;

  // 6) 命中题数（指向池或关联 tag 涉及主人格的题）
  const matchedQuestions = [];
  for (const a of answers) {
    const q = data.questions.find((x) => x.id === a.q);
    if (!q || q.type === 'identity') continue;
    const opt = q.options['ABCDEFGH'.indexOf(a.opt)];
    if (!opt) continue;
    const targets = optionTargets(q, opt, scene);
    let hit = targets.includes(primary);
    if (!hit) {
      for (const [tag] of Object.entries(opt.tags || {})) {
        if ((cfg.tagAffinity?.[tag] || []).includes(primary)) { hit = true; break; }
      }
    }
    if (hit) matchedQuestions.push(q.id);
  }

  // 隐藏款保留满格展示，报告只引用真实命中题。

  return {
    primary,
    personality: primaryP,
    pct,
    hits: override ? scoredQs.length : matchedQuestions.length,
    matchedQuestions,
    total: scoredQs.length,
    top: top.map(([code, v]) => ({ code, score: v })),
    scores: hits,
    badges,
    eggId,
    hidden: hidden || !!(primaryP && primaryP.hidden),
    variantOf: variantOf,
    variantApplied: !!(variantOf && variantOf === primary),
    fallback,
    scene,
    route: meta.route,
    stage: meta.stage || null,
    seed,
    seedLabel: hashLabel(seed),
    pickReason,
    answers: answers.slice()
  };
}
