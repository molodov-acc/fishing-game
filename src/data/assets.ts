import karasIcon from '../assets/karas.webp';
import karpIcon from '../assets/karp.webp';
import okunIcon from '../assets/okun.png';
import plotvaIcon from '../assets/plotva.webp';
import zhukaIcon from '../assets/zhuka.webp';
import type { BaitId, FishId, RodId } from '../types/game';

/** Картинки удочек: прозрачный PNG, кончик слева по центру, рукоять справа. */
export const ROD_IMAGES: Record<RodId, string> = {
  bamboo: '/assets/rods/bamboo.png',
  carbon: '/assets/rods/carbon.png',
  pro: '/assets/rods/pro.png',
};

/**
 * Иконки рыб лежат в `src/assets` и импортируются через Vite: при сборке он сам
 * скопирует и захэширует файлы, поэтому путь всегда актуальный.
 * Фон прозрачный, рыба нарисована головой влево.
 * Для рыбы без иконки здесь `undefined`: UI откатится на emoji, канвас — на процедурную рыбу.
 */
export const FISH_IMAGES: Partial<Record<FishId, string>> = {
  karas: karasIcon,
  plotva: plotvaIcon,
  okun: okunIcon,
  shchuka: zhukaIcon,
  karp: karpIcon,
};

/** Иконки наживок 64×64. */
export const BAIT_IMAGES: Record<BaitId, string> = {
  bread: '/assets/baits/bread.png',
  worm: '/assets/baits/worm.png',
  spinner: '/assets/baits/spinner.png',
};

/** Картинка поплавка: квадратный PNG, якорь по центру. */
export const BOBBER_IMAGE = '/assets/bobber/float.png';
