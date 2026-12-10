import { HOOKS_BY_ID, LINES_BY_ID, REELS_BY_ID, RODS_BY_ID } from '../data/gameData';
import type { Equipment } from '../types/game';
import type { FightGear } from './fight';

export interface GearStats {
  /** Мощность: суммарная нагрузка удочки и лески. */
  power: number;
  /** Контроль: скорость катушки с поправкой на фрикцион и удержание крючка. */
  control: number;
  /** Класс снасти для сводки в UI. */
  tier: 'Лёгкая' | 'Крепкая' | 'Трофейная';
}

/** Единая сводка характеристик экипировки для UI и логики. */
export function gearStats(equipment: Equipment): GearStats {
  const rod = RODS_BY_ID[equipment.rodId];
  const line = LINES_BY_ID[equipment.lineId];
  const reel = REELS_BY_ID[equipment.reelId];
  const hook = HOOKS_BY_ID[equipment.hookId];
  const power = (rod.maxLoad + line.strength) / 80;
  const control = (reel.ratio / reel.drag) * hook.grip;
  const tier: GearStats['tier'] = power < 1.3 ? 'Лёгкая' : power < 2.1 ? 'Крепкая' : 'Трофейная';
  return { power, control, tier };
}

/** Собирает числовые характеристики снасти для математики вываживания. */
export function fightGear(equipment: Equipment): FightGear {
  const line = LINES_BY_ID[equipment.lineId];
  const reel = REELS_BY_ID[equipment.reelId];
  const hook = HOOKS_BY_ID[equipment.hookId];
  return {
    power: gearStats(equipment).power,
    ratio: reel.ratio,
    drag: reel.drag,
    stretch: line.stretch,
    grip: hook.grip,
  };
}
