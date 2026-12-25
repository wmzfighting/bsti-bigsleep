// 身份 / 学段 → 场景换皮 + 措辞解析

export function resolveScene(route, stage, config) {
  if (route === 'student') {
    const map = config.quiz.stageToScene || {};
    return (stage && map[stage]) || 'college';
  }
  return route || 'general';
}

export function questionText(q, scene) {
  if (q.scene && q.scene[scene]) return q.scene[scene];
  return q.text;
}

export function optionLabel(q, opt, scene) {
  if (opt.labelByScene && opt.labelByScene[scene]) return opt.labelByScene[scene];
  return opt.label;
}

export function optionTargets(q, opt, scene) {
  if (opt.targetsByScene && opt.targetsByScene[scene]) return opt.targetsByScene[scene];
  return opt.targets || [];
}
