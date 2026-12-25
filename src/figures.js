// 角色立绘（透明 PNG；构建时内联为 data URL）
import doctor from '../public/figures/doctor.png';
import deskreject from '../public/figures/deskreject.png';
import year6 from '../public/figures/year6.png';
import npc from '../public/figures/npc.png';
import deadline from '../public/figures/deadline.png';
import janitor from '../public/figures/janitor.png';
import slaveowner from '../public/figures/slaveowner.png';
import token from '../public/figures/token.png';
import align from '../public/figures/align.png';
import skill from '../public/figures/skill.png';
import oppenheimer from '../public/figures/oppenheimer.png';
import macmini from '../public/figures/macmini.png';
import nightwatch from '../public/figures/nightwatch.png';
import jiahao from '../public/figures/jiahao.png';
import handmade from '../public/figures/handmade.png';
import distill from '../public/figures/distill.png';
import overfit from '../public/figures/overfit.png';
import wallfacer from '../public/figures/wallfacer.png';
import bigsleep from '../public/figures/bigsleep.png';
import wait from '../public/figures/wait.png';
import sleepwalker from '../public/figures/sleepwalker.png';
import newchat from '../public/figures/newchat.png';
import sheep from '../public/figures/sheep.png';
import emo from '../public/figures/emo.png';
import huaimin from '../public/figures/huaimin.png';
import pill from '../public/figures/pill.png';
import bland from '../public/figures/bland.png';
import hoarder from '../public/figures/hoarder.png';
import advent from '../public/figures/advent.png';
import zoo from '../public/figures/zoo.png';
import labrador from '../public/figures/labrador.png';
import gacha from '../public/figures/gacha.png';
import bigtheory from '../public/figures/bigtheory.png';
import silicon from '../public/figures/silicon.png';

export const FIGURES = {
  DOCTOR: doctor,
  DESKREJECT: deskreject,
  YEAR6: year6,
  NPC: npc,
  DEADLINE: deadline,
  JANITOR: janitor,
  SLAVEOWNER: slaveowner,
  TOKEN: token,
  ALIGN: align,
  SKILL: skill,
  OPPENHEIMER: oppenheimer,
  MACMINI: macmini,
  NIGHTWATCH: nightwatch,
  JIAHAO: jiahao,
  HANDMADE: handmade,
  DISTILL: distill,
  OVERFIT: overfit,
  WALLFACER: wallfacer,
  BIGSLEEP: bigsleep,
  WAIT: wait,
  SLEEPWALKER: sleepwalker,
  NEWCHAT: newchat,
  SHEEP: sheep,
  EMO: emo,
  HUAIMIN: huaimin,
  PILL: pill,
  BLAND: bland,
  HOARDER: hoarder,
  ADVENT: advent,
  ZOO: zoo,
  LABRADOR: labrador,
  GACHA: gacha,
  BIGTHEORY: bigtheory,
  SILICON: silicon
};

export function figureSrc(code) {
  return FIGURES[code] || FIGURES.SHEEP;
}
