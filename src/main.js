import { DATA, getPersonality, letterOf } from './data.js';
import { resolveScene, questionText, optionLabel } from './router.js';
import { score } from './engine.js';
import { STYLES, STYLE_ORDER, renderCardV2 } from './share-v2.js';
import { figureSrc } from './figures.js';
import { esc } from './utils.js';

const cfg = DATA.config;
const Q = DATA.questions;
const root = document.getElementById('app');
const STORE_KEY = 'bsti:v1';
const IS_TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const REDUCED_MOTION = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  screen: 'landing', // landing | quiz | stage | scoring | result | method
  qi: 0,
  answers: {}, // qid -> letter
  route: null,
  stage: null,
  startedAt: 0,
  finishedAt: 0,
  meta: null, // { route, stage, scene, hour, speedSec }，用于刷新后重算结果
  result: null,
  showFull: true,
  busy: false,
  navLock: false,
  style: 'A', // 结果卡款式：A 档案 / B 海报 / C 鉴定书
  methodFrom: 'landing',
  resultScroll: 0,
  timers: [],
  cleanups: []
};
const cardJobs = new Map(); // 结果卡缓存：结果 + 款式 + 二维码目标

// ---------- 通用 ----------
function toast(msg) {
  const old = document.getElementById('toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'toast';
  el.setAttribute('role', 'status');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

function clearTimers() {
  state.timers.forEach((t) => clearTimeout(t));
  state.timers = [];
  state.cleanups.forEach((fn) => {
    try {
      fn();
    } catch (e) {}
  });
  state.cleanups = [];
}

// ---------- 本地进度（只存本机 sessionStorage，不上传） ----------
function saveState() {
  try {
    const empty = state.screen === 'landing' && !state.result && !Object.keys(state.answers).length;
    if (empty) {
      sessionStorage.removeItem(STORE_KEY);
      return;
    }
    sessionStorage.setItem(
      STORE_KEY,
      JSON.stringify({
        screen: state.screen,
        qi: state.qi,
        answers: state.answers,
        route: state.route,
        stage: state.stage,
        startedAt: state.startedAt,
        finishedAt: state.finishedAt,
        meta: state.meta,
        style: state.style,
        showFull: state.showFull,
        methodFrom: state.methodFrom
      })
    );
  } catch (e) {}
}

function rebuildResult() {
  if (!state.meta) return false;
  const answers = Q.filter((q) => state.answers[q.id]).map((q) => ({ q: q.id, opt: state.answers[q.id] }));
  if (!answers.length) return false;
  const res = score(answers, state.meta, DATA);
  res.durationSec = Math.max(1, Math.round(state.meta.speedSec || 1));
  state.result = res;
  return true;
}

function loadState() {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    if (!s || !s.screen) return false;
    if (s.answers && typeof s.answers === 'object') state.answers = s.answers;
    state.route = s.route || null;
    state.stage = s.stage || null;
    state.qi = Math.min(Math.max(0, s.qi | 0), Q.length - 1);
    state.startedAt = s.startedAt || 0;
    state.finishedAt = s.finishedAt || 0;
    state.style = STYLES[s.style] ? s.style : 'A';
    state.showFull = s.showFull !== false;
    state.methodFrom = s.methodFrom === 'result' ? 'result' : 'landing';
    state.meta = s.meta || null;
    if (s.screen === 'result' || s.screen === 'scoring' || (s.screen === 'method' && state.methodFrom === 'result')) {
      if (!rebuildResult()) return false;
      state.screen = s.screen === 'method' ? 'method' : 'result';
    } else if (s.screen === 'quiz' || s.screen === 'stage') {
      state.screen = s.screen;
    } else if (s.screen === 'method') {
      state.screen = 'method';
    } else {
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

// ---------- 浏览器返回键（history） ----------
function histEntry(extra) {
  return Object.assign({ bsti: true, screen: state.screen, qi: state.qi, from: state.methodFrom }, extra || {});
}
function pushHist(extra) {
  try {
    history.pushState(histEntry(extra), '', location.href);
  } catch (e) {}
}
function replaceHist(extra) {
  try {
    history.replaceState(histEntry(extra), '', location.href);
  } catch (e) {}
}

function go(screen, opts = {}) {
  state.screen = screen;
  render();
  window.scrollTo({ top: opts.scroll === undefined ? 0 : opts.scroll, behavior: 'auto' });
  if (!opts.noHist) {
    if (opts.replace) replaceHist(opts.extra);
    else pushHist(opts.extra);
  }
}

function backFromMethod() {
  if (history.state && history.state.bsti && history.state.screen === 'method') {
    history.back();
    return;
  }
  if (state.methodFrom === 'result' && state.result) {
    go('result', { scroll: state.resultScroll, replace: true });
  } else {
    go('landing', { replace: true });
  }
}

function applyHist(s) {
  if (!s || !s.bsti) {
    state.screen = 'landing';
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    replaceHist();
    return;
  }
  state.busy = false;
  // 重测后，旧答卷的历史记录不能跳过新一轮的题目。
  if ((s.screen === 'quiz' && Q.slice(0, s.qi).some(q => !state.answers[q.id])) ||
      (s.screen === 'stage' && state.route !== 'student')) {
    go('landing', { replace: true });
    return;
  }
  if (s.screen === 'landing') {
    state.screen = 'landing';
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  if (s.screen === 'quiz') {
    state.screen = 'quiz';
    state.qi = Math.min(Math.max(0, s.qi | 0), Q.length - 1);
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  if (s.screen === 'stage') {
    state.screen = 'stage';
    state.qi = 1;
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  if (s.screen === 'method') {
    state.screen = 'method';
    state.methodFrom = s.from === 'result' ? 'result' : 'landing';
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  // result（含 scoring 回退/刷新后只剩结果的情况）
  if (!state.result && !rebuildResult()) {
    state.screen = 'landing';
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    replaceHist();
    return;
  }
  state.screen = 'result';
  render();
  window.scrollTo({ top: state.resultScroll || 0, behavior: 'auto' });
}

// ---------- 渲染入口 ----------
function render() {
  clearTimers();
  state.navLock = false;
  if (state.screen === 'landing') renderLanding();
  else if (state.screen === 'quiz') renderQuiz();
  else if (state.screen === 'stage') renderStage();
  else if (state.screen === 'scoring') renderScoring();
  else if (state.screen === 'result') renderResult();
  else if (state.screen === 'method') renderMethod();
  saveState();
}

// ---------- 落地页 ----------
const examples = [...new Set([...cfg.landing.examples, ...DATA.personalities.map(p => p.code)])];
let exampleCode = examples[0];
let remaining = examples.slice(1);
function renderLanding() {
  const L = cfg.landing;
  const sample = () => {
    const p = getPersonality(exampleCode);
    return `<img src="${figureSrc(p.code)}" width="510" height="405" alt="">
      <div><strong>${esc(p.cn)}</strong><span>${esc(p.code)}</span>
      <blockquote>${esc(p.intro)}</blockquote></div>`;
  };
  root.innerHTML = `
  <main class="landing fade-in">
    <div class="sheet landing-sheet">
      <header class="masthead">
        <div class="masthead-left">
          <span class="mast-name">${esc(cfg.brand.code)}</span>
          <span class="mast-code">${esc(cfg.brand.tagline)}</span>
        </div>
        <span class="mast-sleep" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>
      </header>
      <div class="mast-rule"></div>
      <h1 class="landing-h1">${esc(L.headline[0])}<br><em>${esc(L.headline[1])}</em></h1>
      <div class="specimen" aria-live="polite" aria-atomic="true">${sample()}</div>
      <button class="link-btn" id="btnNext" aria-label="换一个人格示例">${esc(L.next)} ↻</button>
      <button class="btn-primary" id="btnStart">${esc(L.cta)}<span class="btn-arrow">→</span></button>
      <div class="landing-foot">${esc(L.footnote)}</div>
      <button class="link-btn" id="btnMethod">${esc(L.methodLink)}</button>
    </div>
  </main>`;

  document.getElementById('btnNext').addEventListener('click', () => {
    // 每轮看完所有人格再重新抽，跨轮也不连续出现同一个。
    if (!remaining.length) {
      remaining = examples.filter(code => code !== exampleCode);
      const last = exampleCode;
      exampleCode = remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0];
      remaining.push(last);
    } else {
      exampleCode = remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0];
    }
    root.querySelector('.specimen').innerHTML = sample();
  });
  document.getElementById('btnStart').addEventListener('click', startQuiz);
  document.getElementById('btnMethod').addEventListener('click', () => {
    state.methodFrom = 'landing';
    go('method', { extra: { from: 'landing' } });
  });
}

function startQuiz() {
  state.qi = 0;
  state.answers = {};
  state.route = null;
  state.stage = null;
  state.meta = null;
  state.result = null;
  state.startedAt = Date.now();
  state.finishedAt = 0;
  state.busy = false;
  state.showFull = true;
  state.style = 'A';
  state.resultScroll = 0;
  state.methodFrom = 'landing';
  cardJobs.clear();
  go('quiz');
}

// ---------- 答题 ----------
function sceneNow() {
  return state.route ? resolveScene(state.route, state.stage, cfg) : 'general';
}

function topbar(showProgress = true) {
  const total = Q.length;
  const cur = Math.min(state.qi + 1, total);
  const pct = showProgress ? Math.round((state.qi / total) * 100) : 0;
  return `
    <div class="topbar">
      <div class="topbar-brand">
        <span class="tb-name">${esc(cfg.brand.tagline)}</span>
        <span class="tb-code">${esc(cfg.brand.code)}</span>
      </div>
      <span class="tb-counter">${showProgress ? esc(cfg.quiz.progress.replace('{i}', cur).replace('{n}', total)) : ''}</span>
    </div>
    <div class="progress" role="progressbar" aria-label="答题进度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${showProgress ? state.qi : 0}"><i style="width:${pct}%"></i></div>`;
}

function renderQuiz() {
  const q = Q[state.qi];
  const scene = sceneNow();
  const text = questionText(q, scene);
  const selectedLetter = state.answers[q.id] || null;
  const typeLabel = cfg.quiz.typeLabels[q.type] || '计分题';
  const isLast = state.qi === Q.length - 1;
  // 身份题说明
  let hint = '';
  if (q.type === 'identity') hint = cfg.quiz.identityHint;

  root.innerHTML = `
  <div class="quiz fade-in">
    ${topbar(true)}
    <div class="q-card">
      <div class="q-meta">
        <span class="q-tag">${esc(typeLabel)}</span>
        <span class="q-id">Q${String(state.qi + 1).padStart(2, '0')}</span>
      </div>
      <h2 class="q-text">${esc(text)}</h2>
      <div class="options" id="options">
        ${q.options
          .map((o, i) => {
            const letter = letterOf(i);
            const label = optionLabel(q, o, scene);
            let active = false;
            if (q.type === 'identity') active = state.route === o.route;
            else active = selectedLetter === letter;
            return `<button class="option ${active ? 'selected' : ''}" data-idx="${i}" style="--stagger:${i * 45}ms">
              <span class="letter">${letter}</span>
              <span class="otext">${esc(label)}</span>
              <span class="ocheck">✓</span>
            </button>`;
          })
          .join('')}
      </div>
      ${hint ? `<p class="q-hint q-hint-line">${esc(hint)}</p>` : ''}
      <div class="q-foot">
        <button class="link-btn q-back" id="btnBack">← ${state.qi === 0 ? '返回首页' : esc(cfg.quiz.backLabel)}</button>
      </div>
    </div>
    <div class="quiz-progress-note">${isLast ? '最后一题，选完就出结果。' : ''}</div>
  </div>`;

  root.querySelectorAll('.option').forEach((btn) => {
    btn.addEventListener('click', () => onChoose(q, Number(btn.dataset.idx), btn));
  });
  const back = document.getElementById('btnBack');
  if (back) back.addEventListener('click', goBack);
}

function onChoose(q, idx, btnEl) {
  if (state.busy) return;
  state.busy = true;
  btnEl.classList.add('selected');
  state.timers.push(
    setTimeout(
      () => {
        state.busy = false;
        const opt = q.options[idx];
        const letter = letterOf(idx);
        state.answers[q.id] = letter;
        if (q.type === 'identity') {
          state.route = opt.route;
          if (opt.route !== 'student') state.stage = null;
          if (opt.followUp === 'stageChip') {
            state.stage = null;
            go('stage');
            return;
          }
        }
        advance();
      },
      REDUCED_MOTION() ? 30 : 190
    )
  );
}

function advance(opts = {}) {
  state.screen = 'quiz';
  state.qi += 1;
  if (state.qi >= Q.length) {
    finishQuiz();
    return;
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (opts.replace) replaceHist();
  else pushHist();
}

function goBack() {
  if (state.busy || state.navLock) return;
  if (state.qi === 0) {
    go('landing', { replace: true });
    return;
  }
  state.navLock = true;
  state.timers.push(setTimeout(() => (state.navLock = false), 320));
  if (history.state && history.state.bsti) {
    history.back();
    return;
  }
  if (state.qi > 0) {
    state.qi -= 1;
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    replaceHist();
  } else {
    go('landing', { replace: true });
  }
}

function renderStage() {
  const chips = cfg.quiz.stageChips;
  root.innerHTML = `
  <div class="quiz fade-in">
    ${topbar(true)}
    <div class="q-card">
      <div class="q-meta">
        <span class="q-tag">身份登记 · 学段</span>
        <span class="q-id">Q02+</span>
      </div>
      <h2 class="q-text">${esc(cfg.quiz.stageTitle)}</h2>
      <p class="q-sub">${esc(cfg.quiz.stageSub)}</p>
      <div class="chips" id="chips">
        ${chips
          .map((c, i) => `<button class="chip" data-stage="${esc(c)}" style="--stagger:${i * 40}ms">${esc(c)}</button>`)
          .join('')}
      </div>
      <p class="q-hint q-hint-line">${esc(cfg.quiz.stageHint)}</p>
      <div class="q-foot">
        <button class="link-btn q-back" id="btnStageBack">← ${esc(cfg.quiz.stageBack)}</button>
      </div>
    </div>
  </div>`;

  root.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.busy) return;
      state.busy = true;
      state.stage = btn.dataset.stage;
      btn.classList.add('selected');
      state.timers.push(
        setTimeout(() => {
          state.busy = false;
          advance({ replace: true });
        }, REDUCED_MOTION() ? 20 : 90)
      );
    });
  });
  document.getElementById('btnStageBack').addEventListener('click', goBack);
}

// ---------- 伪跑分 ----------
function buildLogLines(res) {
  const L = cfg.scoringLog;
  const out = [];
  L.base.forEach((line, i) => {
    out.push({ t: line, cls: 'sys' });
    if (i === 2) {
      const route = res.route;
      const idLine =
        route === 'student' && res.scene === 'K12'
          ? L.identityLines.K12
          : route === 'student'
            ? L.identityLines.student
            : L.identityLines[route] || L.identityLines.general;
      if (idLine) out.push({ t: idLine, cls: 'hot' });
      if (state.answers['q14'] === 'A') out.push({ t: L.distillLine, cls: 'hot' });
      const h = new Date().getHours();
      if (h >= 0 && h < 5) out.push({ t: L.lateNightLine.replace('{hour}', h), cls: 'hot' });
    }
  });
  return out;
}

function finishQuiz() {
  if (Q.some(q => !state.answers[q.id]) || !state.route || (state.route === 'student' && !state.stage)) {
    toast(cfg.quiz.unfinishedToast);
    const missing = Q.findIndex(q => !state.answers[q.id]);
    state.qi = missing < 0 ? 1 : missing;
    go('quiz', { replace: true });
    return;
  }
  state.finishedAt = Date.now();
  const answers = Q.filter((q) => state.answers[q.id]).map((q) => ({ q: q.id, opt: state.answers[q.id] }));
  const meta = {
    route: state.route,
    stage: state.stage,
    scene: sceneNow(),
    hour: new Date().getHours(),
    speedSec: (state.finishedAt - state.startedAt) / 1000
  };
  state.meta = meta;
  state.result = score(answers, meta, DATA);
  state.result.durationSec = Math.max(1, Math.round(meta.speedSec));
  state.resultScroll = 0;
  go('scoring');
}

function renderScoring() {
  const res = state.result;
  const lines = buildLogLines(res);
  const reduce = REDUCED_MOTION();
  const dur = reduce ? 500 : cfg.scoringLog.durationMs || 2800;
  root.innerHTML = `
  <div class="scoring fade-in" id="scoring">
    <div class="score-head">
      <span class="score-title">BSTI · 枕头值班室</span>
      <span class="score-dots"><i></i><i></i><i></i></span>
    </div>
    <div class="terminal" id="terminal">
      ${lines.map((l, i) => `<div class="t-line ${l.cls}" data-i="${i}" style="visibility:hidden"><span class="t-prompt">${l.cls === 'hot' ? '!' : '>'}</span> ${esc(l.t)}</div>`).join('')}
      <div class="t-cursor" id="tCursor">▌</div>
    </div>
    <div class="score-tip">正在传唤你的枕头作证…</div>
    <button type="button" class="score-skip" id="btnSkipScoring">跳过等待 →</button>
  </div>`;

  let skipped = false;
  const goResult = () => {
    if (skipped) return;
    skipped = true;
    clearTimers();
    go('result', { replace: true });
  };
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') goResult();
  };
  document.addEventListener('click', goResult);
  document.addEventListener('keydown', onKey);
  state.cleanups.push(() => {
    document.removeEventListener('click', goResult);
    document.removeEventListener('keydown', onKey);
  });
  const term = document.getElementById('terminal');
  if (reduce) {
    term.querySelectorAll('.t-line').forEach((el) => (el.style.visibility = 'visible'));
    state.timers.push(setTimeout(goResult, dur));
    return;
  }
  const step = Math.max(160, Math.floor(dur / (lines.length + 1)));
  lines.forEach((l, i) => {
    const t = setTimeout(() => {
      const el = term.querySelector(`.t-line[data-i="${i}"]`);
      if (el) el.style.visibility = 'visible';
    }, 120 + i * step);
    state.timers.push(t);
  });
  state.timers.push(setTimeout(goResult, 120 + lines.length * step + 420));
}

// ---------- 结果 ----------
function buildFullReport(res) {
  const p = res.personality;
  const r = cfg.result;
  const best = getPersonality(p.rivals && p.rivals.best);
  const worst = getPersonality(p.rivals && p.rivals.worst);
  const identityName = r.identityNames[res.route] || res.route;
  const stageTxt = res.stage ? ` / ${res.stage}` : '';
  const sceneName = { K12: '中小学', college: '大学 / 硕博线', worker: '打工线', home: '家里蹲线', general: '通用线' }[res.scene] || res.scene;

  const answerRows = Q.map((q, i) => {
    const letter = state.answers[q.id];
    if (!letter) return '';
    const opt = q.options['ABCDEFGH'.indexOf(letter)];
    const label = q.type === 'identity' ? opt.label : optionLabel(q, opt, res.scene);
    const qText = q.type === 'identity' ? q.text : questionText(q, res.scene);
    const matched = res.matchedQuestions.includes(q.id);
    return `<div class="answer-row"><span class="a-q">${matched ? '<mark>命中</mark> ' : ''}Q${i + 1} · ${esc(qText)}</span><span class="a-a"><b>${letter}</b> ${esc(label)}</span></div>`;
  }).join('');

  const evidence = Q.find(q => res.matchedQuestions.includes(q.id));
  let clue = '';
  if (res.hidden) {
    clue = '你抽中了隐藏款，命中数按彩蛋规则直接盖满。';
  } else if (evidence) {
    const opt = evidence.options['ABCDEFGH'.indexOf(state.answers[evidence.id])];
    clue = `第 ${Q.indexOf(evidence) + 1} 题，你选了「${optionLabel(evidence, opt, res.scene)}」`;
  }

  const pool = res.top.length
    ? res.top.map((t) => { const pp = getPersonality(t.code); return `${t.code}${pp && pp.cn ? `（${pp.cn}）` : ''} ${t.score}`; }).join(' ／ ')
    : '无（命中分过低，触发兜底）';

  return `
  <section class="full-section">
    ${clue ? `<div class="full-h">枕头的证词</div><p class="full-p">${esc(clue)}</p>` : ''}
    <div class="full-h">${esc(r.fullTitle)}</div>
    ${(p.desc || []).map((d) => `<p class="full-p">${esc(d)}</p>`).join('')}
    <div class="full-meta">
      <span>系统自评：${res.pct}%（话术）</span>
      <span>命中：${res.hits}/${res.total} 题</span>
      <span>答卷编号：#${res.seedLabel}</span>
      <span>用时：${res.durationSec || '—'} 秒</span>
    </div>
  </section>

  <section class="full-section">
    <div class="full-h">${esc(r.sectionMetrics)}</div>
    ${(p.metrics || [])
      .map(
        (m) =>
          `<div class="kv"><span>${esc(m.name)}</span><b>${esc(m.value)}${m.note ? ` · ${esc(m.note)}` : ''}</b></div>`
      )
      .join('')}
  </section>

  <section class="full-section">
    <div class="full-h">睡眠搭子档案</div>
    <div class="rival-cards">
      <div class="rival-card">
        <div class="rc-rival-label">${esc(r.rivalBest)}</div>
        <div class="rival-code">${best ? esc(`${best.code} · ${best.cn || ''}`) : '—'}</div>
        <div class="rival-intro">${best ? `“${esc(best.intro)}”` : ''}</div>
      </div>
      <div class="rival-card">
        <div class="rc-rival-label">${esc(r.rivalWorst)}</div>
        <div class="rival-code">${worst ? esc(`${worst.code} · ${worst.cn || ''}`) : '—'}</div>
        <div class="rival-intro">${worst ? `“${esc(worst.intro)}”` : ''}</div>
      </div>
    </div>
  </section>

  <section class="full-section">
    <div class="full-h">这次是怎么选出来的</div>
    <div class="kv"><span>碳基身份</span><b>${esc(identityName + stageTxt)}</b></div>
    <div class="kv"><span>答题场景</span><b>${esc(sceneName)}</b></div>
    <div class="kv"><span>入围人格</span><b>${esc(pool)}</b></div>
    <div class="kv"><span>判定方式</span><b>${
      res.pickReason === 'egg'
        ? '隐藏彩蛋优先'
        : res.pickReason === 'fallback'
          ? '系统强制兜底'
          : '按答卷抽签'
    }${res.variantApplied ? ' · 变体命中' : ''}</b></div>
    <div class="kv"><span>机器备注</span><b>${esc((res.badges || []).join(' ') || '无')}</b></div>
  </section>

  <section class="full-section">
    <div class="full-h">${esc(r.fullAnswerLabel)}</div>
    <div class="answers">${answerRows}</div>
  </section>`;
}

function renderResult() {
  const res = state.result;
  const styleNow = state.style;
  const leftTop = `你的大睡人格 · #${esc(res.seedLabel)}`;
  root.innerHTML = `
  <div class="result-wrap fade-in">
    <div class="result-topline">
      <span>${leftTop}</span>
      <span>${esc(cfg.brand.code)} · ${esc(cfg.brand.tagline)}</span>
    </div>
    <div class="style-picker" role="group" aria-label="结果卡款式">
      ${STYLE_ORDER.map(
        (k) => `<button type="button" class="style-btn" data-style="${k}" aria-pressed="${k === styleNow}">${STYLES[k].label}</button>`
      ).join('')}
    </div>
    <div class="card-viewport" id="cardViewport">
      <div class="card-loading">结果卡生成中…</div>
    </div>
    ${IS_TOUCH ? `<div class="card-tip">长按卡片可直接保存图片</div>` : ''}
    <div class="result-actions">
      <button class="btn-primary btn-save" id="btnSave"><span id="btnSaveLabel">保存${STYLES[styleNow].label}</span><span class="btn-arrow">↓</span></button>
      <button class="btn-ghost" id="btnRetake">${esc(cfg.result.btnRetake)}</button>
      <button class="btn-ghost" id="btnCopy" ${location.protocol === 'file:' ? 'hidden' : ''}>复制测试链接</button>
    </div>
    <button class="btn-toggle-full" id="btnToggleFull" aria-controls="fullReport" aria-expanded="${state.showFull}">${esc(state.showFull ? cfg.result.btnFold : cfg.result.btnFull)} <span>${state.showFull ? '↑' : '↓'}</span></button>
    <div class="full-report" id="fullReport" ${state.showFull ? '' : 'hidden'}>
      ${buildFullReport(res)}
      <div class="full-method-link"><button class="link-btn" id="btnMethod2">${esc(cfg.result.btnMethod)} →</button></div>
    </div>
    <div class="credit-line">${esc(cfg.site.footer)}</div>
  </div>`;

  root.querySelectorAll('.style-btn').forEach((b) => b.addEventListener('click', () => pickStyle(b.dataset.style)));
  drawCardV2();
  document.getElementById('btnSave').addEventListener('click', onSaveV2);
  document.getElementById('btnRetake').addEventListener('click', confirmRetake);
  document.getElementById('btnCopy').addEventListener('click', copyLink);
  document.getElementById('btnToggleFull').addEventListener('click', () => {
    state.showFull = !state.showFull;
    const toggle = document.getElementById('btnToggleFull');
    document.getElementById('fullReport').hidden = !state.showFull;
    toggle.setAttribute('aria-expanded', String(state.showFull));
    toggle.textContent = state.showFull ? cfg.result.btnFold + ' ↑' : cfg.result.btnFull + ' ↓';
    saveState();
  });
  document.getElementById('btnMethod2').addEventListener('click', () => {
    state.methodFrom = 'result';
    state.resultScroll = window.scrollY;
    go('method', { extra: { from: 'result' } });
  });
}

// 结果卡缓存：同结果 + 同款式只画一次；预览与保存共用同一张渲染结果。
// 站点地址来自 data/config.json 的 site.url，对应二维码矩阵由 scripts/make-qr.mjs 生成。
function v2QrMode() {
  return cfg.site && cfg.site.url ? 'qr' : 'none';
}

function getCardCanvas(res, style) {
  const key = [res.personality.code, style, res.pct, res.hits, res.total, res.seedLabel, res.hidden ? 'h' : '', v2QrMode()].join('|');
  let job = cardJobs.get(key);
  if (!job) {
    job = renderCardV2(res, DATA, style, { qrMode: v2QrMode() });
    cardJobs.set(key, job);
    job.catch(() => { if (cardJobs.get(key) === job) cardJobs.delete(key); });
  }
  return job;
}

function canvasPng(canvas) {
  if (!canvas._png) {
    try {
      canvas._png = canvas.toDataURL('image/png');
    } catch (e) {
      canvas._png = '';
    }
  }
  if (!canvas._png || canvas._png === 'data:,') throw new Error('PNG export failed');
  return canvas._png;
}

let cardSeq = 0;
async function drawCardV2() {
  const res = state.result;
  if (!res) return;
  const style = state.style;
  const seq = ++cardSeq;
  try {
    const canvas = await getCardCanvas(res, style);
    if (seq !== cardSeq || state.screen !== 'result' || state.style !== style) return;
    const vp = document.getElementById('cardViewport');
    if (!vp) return;
    const url = canvasPng(canvas);
    const img = document.createElement('img');
    img.className = 'card-canvas';
    img.id = 'cardImg';
    img.width = canvas.width;
    img.height = canvas.height;
    img.alt = `${res.personality.cn || res.personality.code} · ${STYLES[style].name}结果卡`;
    img.src = url;
    vp.replaceChildren(img);
  } catch (e) {
    if (seq !== cardSeq || state.screen !== 'result') return;
    const vp = document.getElementById('cardViewport');
    vp.innerHTML = '<button class="btn-ghost">结果卡生成失败，点此重试</button>';
    vp.firstChild.addEventListener('click', drawCardV2, { once: true });
  }
}

function pickStyle(k) {
  if (!STYLES[k] || state.style === k) return;
  state.style = k;
  root.querySelectorAll('.style-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === k)));
  const label = document.getElementById('btnSaveLabel');
  if (label) label.textContent = `保存${STYLES[k].label}`;
  const vp = document.getElementById('cardViewport');
  if (vp) vp.innerHTML = '<div class="card-loading">结果卡生成中…</div>';
  drawCardV2();
  saveState();
}

async function onSaveV2() {
  const res = state.result;
  const style = state.style;
  try {
    const canvas = await getCardCanvas(res, style);
    if (state.screen === 'result' && state.result === res && state.style === style) {
      showShareModal(canvasPng(canvas), res, style);
    }
  } catch (e) {
    toast('生成图片失败，可直接截图保存');
  }
}

function lockBody(locked) {
  document.body.classList.toggle('modal-open', locked);
}

function showShareModal(url, res, style) {
  const old = document.getElementById('shareModal');
  if (old) old.remove();
  const fileName = `BSTI-${res.personality.code}-${STYLES[style].label}.png`;
  const title = `${res.personality.code} · ${STYLES[style].name}`;
  const tip = IS_TOUCH ? cfg.result.toastSavedTouch : cfg.result.toastSavedDesktop;
  const actions = IS_TOUCH
    ? `<a class="modal-dl-link" download="${esc(fileName)}" href="${url}">存不下？点这里下载原图</a>`
    : `<div class="modal-actions">
        <a class="btn-primary btn-save modal-dl" download="${esc(fileName)}" href="${url}"><span>下载 PNG</span><span class="btn-arrow">↓</span></a>
      </div>`;
  const modal = document.createElement('dialog');
  modal.setAttribute('aria-label', '保存结果卡');
  modal.id = 'shareModal';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-inner">
      <div class="modal-head">
        <span>结果卡已生成 · ${esc(title)}</span>
        <button class="modal-close" id="modalClose" aria-label="关闭">✕</button>
      </div>
      <img src="${url}" alt="BSTI 结果卡" />
      <div class="modal-tip">${esc(tip)}</div>
      ${actions}
    </div>`;
  document.body.appendChild(modal);
  lockBody(true);
  const close = () => {
    if (modal.open) modal.close();
    modal.remove();
    lockBody(false);
  };
  modal.addEventListener('close', () => {
    modal.remove();
    lockBody(false);
  }, { once: true });
  if (typeof modal.showModal === 'function') modal.showModal();
  else modal.setAttribute('open', '');
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  modal.querySelector('#modalClose').addEventListener('click', close);
}

function confirmRetake() {
  const old = document.getElementById('retakeModal');
  if (old) old.remove();
  const modal = document.createElement('dialog');
  modal.setAttribute('aria-label', '再测一次');
  modal.id = 'retakeModal';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-inner confirm-inner">
      <div class="confirm-title">要再测一次吗？</div>
      <p class="confirm-text">这次的结果和已选的款式会被清掉，重新从第 1 题开始。</p>
      <div class="confirm-actions">
        <button type="button" class="btn-ghost" id="retakeCancel" autofocus>继续看这张卡</button>
        <button type="button" class="btn-ghost btn-danger" id="retakeOk">重新开始</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  lockBody(true);
  const close = () => {
    if (modal.open) modal.close();
    modal.remove();
    lockBody(false);
  };
  modal.addEventListener('close', () => {
    modal.remove();
    lockBody(false);
  }, { once: true });
  if (typeof modal.showModal === 'function') modal.showModal();
  else modal.setAttribute('open', '');
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  modal.querySelector('#retakeCancel').addEventListener('click', close);
  modal.querySelector('#retakeOk').addEventListener('click', () => {
    close();
    startQuiz();
  });
}

async function copyLink() {
  try {
    if (location.protocol === 'file:') {
      toast('本地预览没有公开链接，可以保存图片分享。');
      return;
    }
    const entry = new URL(location.pathname, location.origin);
    await navigator.clipboard.writeText(entry.href);
    toast(cfg.result.toastCopied);
  } catch (e) {
    toast('复制失败，请手动复制地址栏链接');
  }
}

// ---------- 方法论 ----------
function renderMethod() {
  const m = cfg.method;
  root.innerHTML = `
  <div class="method fade-in">
    <div class="method-bar">
      <button class="link-btn" id="btnMethodBack">← 返回</button>
      <span class="method-bar-title">玩法与免责 · 纯属娱乐</span>
    </div>
    <div class="sheet method-sheet">
      <div class="doc-code">BS/Zzz—2026</div>
      <h1 class="method-title">${esc(m.title)}</h1>
      <div class="method-sub">${esc(m.subtitle)}</div>
      <div class="mast-rule"></div>
      ${m.sections
        .map(
          (s) => `<section class="method-sec">
            <h2>${esc(s.heading)}</h2>
            ${s.body.map((p) => `<p>${esc(p)}</p>`).join('')}
          </section>`
        )
        .join('')}
    </div>
    <button class="btn-ghost method-back-bottom" id="btnMethodBack2">← 返回</button>
    <div class="credit-line">${esc(cfg.site.footer)}</div>
  </div>`;

  document.getElementById('btnMethodBack').addEventListener('click', backFromMethod);
  document.getElementById('btnMethodBack2').addEventListener('click', backFromMethod);
}

// 公开构建不含开发预览入口；内部样张与全量 QA 留在开发仓库。

// 启动
window.addEventListener('popstate', (ev) => applyHist(ev.state));

try {
  // 页面滚动位置由我们自己按屏幕恢复，避免浏览器自动回滚覆盖
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
} catch (e) {}
const restored = loadState();
try {
  history.replaceState(histEntry(), '', location.href);
} catch (e) {}
render();
if (restored && state.screen === 'result') window.scrollTo({ top: 0, behavior: 'auto' });
