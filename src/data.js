// 数据入口：所有内容来自 data/*.json，构建时被 esbuild 打进单文件
import questions from '../data/questions.json';
import personalities from '../data/personalities.json';
import config from '../data/config.json';

export const DATA = { questions, personalities, config };

const byCode = new Map(personalities.map((p) => [p.code, p]));
export function getPersonality(code) {
  return byCode.get(code) || null;
}

export function letterOf(index) {
  return 'ABCDEFGH'[index];
}

