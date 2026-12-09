import type { BaitId, FishId, RodId } from '../types/game';

/** Картинки удочек: прозрачный PNG, кончик слева по центру, рукоять справа. */
export const ROD_IMAGES: Record<RodId, string> = {
  bamboo: '/assets/rods/bamboo.png',
  carbon: '/assets/rods/carbon.png',
  pro: '/assets/rods/pro.png',
};

/** Картинки рыб: прозрачный PNG, рыба смотрит вправо. */
export const FISH_IMAGES: Record<FishId, string> = {
  karas: '/assets/fish/karas.png',
  plotva: '/assets/fish/plotva.png',
  okun: '/assets/fish/okun.png',
  shchuka: '/assets/fish/shchuka.png',
  karp: '/assets/fish/karp.png',
  lesh: '/assets/fish/lesh.png',
};

/** Иконки наживок 64×64. */
export const BAIT_IMAGES: Record<BaitId, string> = {
  bread: '/assets/baits/bread.png',
  worm: '/assets/baits/worm.png',
  spinner: '/assets/baits/spinner.png',
};

/** Картинка поплавка: квадратный PNG, якорь по центру. */
export const BOBBER_IMAGE = '/assets/bobber/float.png';
