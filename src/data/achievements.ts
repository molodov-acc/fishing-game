import { FISH, HOOKS, LINES, REELS, RODS } from './gameData';
import { LOCATIONS } from './locations';
import type { Achievement, AchievementContext, FishId } from '../types/game';

const caught = (ctx: AchievementContext, id: FishId): boolean =>
  (ctx.records[id]?.count ?? 0) > 0;

/**
 * Список достижений. Условия — чистые предикаты над снимком состояния,
 * поэтому проверяются вне UI и легко расширяются новыми записями.
 */
export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_catch',
    name: 'Первая поимка',
    description: 'Поймайте первую рыбу.',
    icon: '🎣',
    reward: 25,
    condition: (ctx) => ctx.stats.totalCaught >= 1,
  },
  {
    id: 'catch_karas',
    name: 'Золотистый',
    description: 'Поймайте карася.',
    icon: '🐟',
    reward: 15,
    condition: (ctx) => caught(ctx, 'karas'),
  },
  {
    id: 'catch_plotva',
    name: 'Серебристая',
    description: 'Поймайте плотву.',
    icon: '🐠',
    reward: 15,
    condition: (ctx) => caught(ctx, 'plotva'),
  },
  {
    id: 'catch_okun',
    name: 'Полосатый боец',
    description: 'Поймайте окуня.',
    icon: '🐡',
    reward: 15,
    condition: (ctx) => caught(ctx, 'okun'),
  },
  {
    id: 'catch_shchuka',
    name: 'Хищница',
    description: 'Поймайте щуку.',
    icon: '🦈',
    reward: 20,
    condition: (ctx) => caught(ctx, 'shchuka'),
  },
  {
    id: 'catch_karp',
    name: 'Тяжеловес',
    description: 'Поймайте карпа.',
    icon: '🎏',
    reward: 20,
    condition: (ctx) => caught(ctx, 'karp'),
  },
  {
    id: 'catch_lesh',
    name: 'Упрямый',
    description: 'Поймайте леща.',
    icon: '🐟',
    reward: 20,
    condition: (ctx) => caught(ctx, 'lesh'),
  },
  {
    id: 'ichthyologist',
    name: 'Ихтиолог',
    description: 'Поймайте все виды рыб.',
    icon: '📖',
    reward: 100,
    condition: (ctx) => FISH.every((fish) => caught(ctx, fish.id)),
  },
  {
    id: 'first_record',
    name: 'Личный рекорд',
    description: 'Побейте первый рекорд веса.',
    icon: '🏅',
    reward: 30,
    condition: (ctx) => ctx.stats.recordsBroken >= 1,
  },
  {
    id: 'catch_10',
    name: 'Десятка',
    description: 'Поймайте 10 рыб.',
    icon: '🔟',
    reward: 40,
    condition: (ctx) => ctx.stats.totalCaught >= 10,
  },
  {
    id: 'catch_50',
    name: 'Опытный рыбак',
    description: 'Поймайте 50 рыб.',
    icon: '🎣',
    reward: 120,
    condition: (ctx) => ctx.stats.totalCaught >= 50,
  },
  {
    id: 'catch_100',
    name: 'Мастер',
    description: 'Поймайте 100 рыб.',
    icon: '👑',
    reward: 250,
    condition: (ctx) => ctx.stats.totalCaught >= 100,
  },
  {
    id: 'earn_1000',
    name: 'Богатый улов',
    description: 'Заработайте 1000 монет с продаж.',
    icon: '💰',
    reward: 150,
    condition: (ctx) => ctx.stats.totalEarned >= 1000,
  },
  {
    id: 'gear_full',
    name: 'Полный арсенал',
    description: 'Купите все удочки, лески, катушки и крючки.',
    icon: '🧰',
    reward: 200,
    condition: (ctx) =>
      RODS.every((item) => ctx.inventory.rods.includes(item.id)) &&
      LINES.every((item) => ctx.inventory.lines.includes(item.id)) &&
      REELS.every((item) => ctx.inventory.reels.includes(item.id)) &&
      HOOKS.every((item) => ctx.inventory.hooks.includes(item.id)),
  },
  {
    id: 'locations_all',
    name: 'Везде свой',
    description: 'Откройте все локации.',
    icon: '🗺️',
    reward: 150,
    condition: (ctx) => ctx.unlockedLocations.length >= LOCATIONS.length,
  },
  {
    id: 'balance_1000',
    name: 'Кубышка',
    description: 'Накопите 1000 монет.',
    icon: '🪙',
    reward: 100,
    condition: (ctx) => ctx.balance >= 1000,
  },
  {
    id: 'perfect_10',
    name: 'Твёрдая рука',
    description: 'Сделайте 10 точных подсечек.',
    icon: '🎯',
    reward: 80,
    condition: (ctx) => ctx.stats.perfectHooks >= 10,
  },
];
