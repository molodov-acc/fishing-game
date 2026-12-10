import bambooRod from '../assets/bambook-stick.png';
import carbonRod from '../assets/carbon-stick.png';
import floatBobber from '../assets/float.png';
import karasIcon from '../assets/karas.webp';
import karpIcon from '../assets/karp.webp';
import lakeBackground from '../assets/lake.jpeg';
import leshIcon from '../assets/lesh.png';
import okunIcon from '../assets/okun.png';
import plotvaIcon from '../assets/plotva.webp';
import proRod from '../assets/super-stick.png';
import zhukaIcon from '../assets/zhuka.webp';
import type { BaitId, FishId, LocationId, RodId } from '../types/game';

/**
 * Картинки удочек: прозрачный PNG 1344×756, удилище нарисовано по диагонали
 * от кончика в левой верхней части к рукояти в правом нижнем углу.
 */
export const ROD_IMAGES: Record<RodId, string> = {
  bamboo: bambooRod,
  carbon: carbonRod,
  pro: proRod,
};

export interface RodSpriteAnchor {
  x: number;
  y: number;
}

export interface RodSpriteAnchors {
  /** Точка кончика удилища в долях от ширины/высоты картинки (0..1). */
  tip: RodSpriteAnchor;
  /** Точка на рукояти, уходящей за нижний край картинки. */
  butt: RodSpriteAnchor;
}

/**
 * Якоря для отрисовки PNG-удочек на канвасе: игра совмещает кончик картинки
 * с кончиком удилища в сцене, а рукоять — с точкой за нижним правым краем экрана.
 * Если заменить арт удочки, поправьте эти точки.
 */
export const ROD_SPRITE_ANCHORS: Record<RodId, RodSpriteAnchors> = {
  bamboo: {
    tip: { x: 0.502, y: 0.115 },
    butt: { x: 0.905, y: 1 },
  },
  carbon: {
    tip: { x: 0.502, y: 0.136 },
    butt: { x: 0.885, y: 1 },
  },
  pro: {
    tip: { x: 0.502, y: 0.132 },
    butt: { x: 0.905, y: 1 },
  },
};

/**
 * Фоны локаций, которые лежат в `src/assets` и импортируются через Vite.
 * Запись здесь имеет приоритет над полем `background` в `locations.json`.
 */
export const LOCATION_IMAGES: Partial<Record<LocationId, string>> = {
  wildLake: lakeBackground,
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
  lesh: leshIcon,
};

/** Иконки наживок 64×64. */
export const BAIT_IMAGES: Record<BaitId, string> = {
  bread: '/assets/baits/bread.png',
  worm: '/assets/baits/worm.png',
  spinner: '/assets/baits/spinner.png',
};

/**
 * Картинка поплавка из `src/assets`: квадратный PNG с прозрачностью,
 * поплавок нарисован по центру вертикально (антенна сверху, колечко снизу).
 */
export const BOBBER_IMAGE = floatBobber;

/** Якорь поплавка в долях картинки: точка, которая «сидит» на воде. */
export const BOBBER_ANCHOR = { x: 0.5, y: 0.62 };

/** Высота отрисовки поплавка на канвасе, CSS-пиксели. */
export const BOBBER_HEIGHT = 52;

/** Смещение кончика антенны над ватерлинией — к нему стыкуется леска. */
export const BOBBER_TOP_OFFSET = (BOBBER_ANCHOR.y - 0.1) * BOBBER_HEIGHT;
