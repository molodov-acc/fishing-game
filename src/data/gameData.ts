import type {
  Bait,
  BaitId,
  Fish,
  FishId,
  Line,
  LineId,
  Rod,
  RodId,
} from '../types/game';

export const FISH_BY_ID: Record<FishId, Fish> = {
  karas: {
    id: 'karas',
    name: 'Карась',
    emoji: '🐟',
    minWeight: 0.1,
    maxWeight: 1.2,
    pricePerKg: 40,
    favoriteBait: 'bread',
    baits: ['bread', 'worm'],
    resistance: 0.7,
    color: '#d9a441',
    description: 'Золотистый житель пруда, любит хлеб и тихую воду.',
  },
  plotva: {
    id: 'plotva',
    name: 'Плотва',
    emoji: '🐠',
    minWeight: 0.05,
    maxWeight: 0.6,
    pricePerKg: 55,
    favoriteBait: 'bread',
    baits: ['bread', 'worm'],
    resistance: 0.8,
    color: '#9fb3b8',
    description: 'Серебристая стайная рыбка, берёт осторожно.',
  },
  okun: {
    id: 'okun',
    name: 'Окунь',
    emoji: '🐡',
    minWeight: 0.1,
    maxWeight: 1.5,
    pricePerKg: 70,
    favoriteBait: 'worm',
    baits: ['worm', 'spinner'],
    resistance: 1,
    color: '#7d9c56',
    description: 'Полосатый боец, обожает червя и не сдаётся без борьбы.',
  },
  shchuka: {
    id: 'shchuka',
    name: 'Щука',
    emoji: '🦈',
    minWeight: 0.5,
    maxWeight: 6.5,
    pricePerKg: 130,
    favoriteBait: 'spinner',
    baits: ['spinner'],
    resistance: 1.7,
    color: '#5f7d4a',
    description: 'Хищница лесного озера. Выходит на блесну и мощно сопротивляется.',
  },
  karp: {
    id: 'karp',
    name: 'Карп',
    emoji: '🐟',
    minWeight: 1,
    maxWeight: 9,
    pricePerKg: 110,
    favoriteBait: 'bread',
    baits: ['bread', 'worm'],
    resistance: 1.9,
    color: '#b5793a',
    description: 'Тяжеловес глубины. Вываживать его — настоящее испытание.',
  },
  lesh: {
    id: 'lesh',
    name: 'Лещ',
    emoji: '🐠',
    minWeight: 0.4,
    maxWeight: 3.5,
    pricePerKg: 95,
    favoriteBait: 'worm',
    baits: ['worm', 'bread'],
    resistance: 1.3,
    color: '#8c9aa8',
    description: 'Широкий и упрямый. Хорошо идёт на червя в лесном озере.',
  },
};

export const FISH: Fish[] = Object.values(FISH_BY_ID);

export const RODS_BY_ID: Record<RodId, Rod> = {
  bamboo: {
    id: 'bamboo',
    name: 'Бамбуковая удочка',
    price: 0,
    maxLoad: 45,
    stiffness: 0.25,
    description: 'Гибкая классика: красиво гнётся под крупной рыбой.',
  },
  carbon: {
    id: 'carbon',
    name: 'Карбоновая удочка',
    price: 180,
    maxLoad: 75,
    stiffness: 0.6,
    description: 'Упругая и прочная — гнётся умеренно, справляется с крупной рыбой.',
  },
  pro: {
    id: 'pro',
    name: 'Профессиональная удочка',
    price: 450,
    maxLoad: 110,
    stiffness: 0.82,
    description: 'Жёсткий инструмент настоящего рыбака для трофеев.',
  },
};

export const RODS: Rod[] = Object.values(RODS_BY_ID);

export const LINES_BY_ID: Record<LineId, Line> = {
  line2lb: {
    id: 'line2lb',
    name: 'Леска 2 lb',
    price: 0,
    strength: 35,
    description: 'Тонкая и деликатная, для мелкой рыбы.',
  },
  line4lb: {
    id: 'line4lb',
    name: 'Леска 4 lb',
    price: 120,
    strength: 60,
    description: 'Универсальный баланс прочности и чувствительности.',
  },
  line6lb: {
    id: 'line6lb',
    name: 'Леска 6 lb',
    price: 320,
    strength: 95,
    description: 'Прочная плетёнка для вываживания трофеев.',
  },
};

export const LINES: Line[] = Object.values(LINES_BY_ID);

export const BAITS_BY_ID: Record<BaitId, Bait> = {
  bread: {
    id: 'bread',
    name: 'Хлеб',
    price: 0,
    packSize: 10,
    biteBonus: 0.15,
    emoji: '🍞',
    description: 'Простая и надёжная наживка для мирной рыбы.',
    reusable: false,
  },
  worm: {
    id: 'worm',
    name: 'Червь',
    price: 40,
    packSize: 10,
    biteBonus: 0.35,
    emoji: '🪱',
    description: 'Классика: окунь, лещ и карп не устоят.',
    reusable: false,
  },
  spinner: {
    id: 'spinner',
    name: 'Блесна',
    price: 90,
    packSize: 5,
    biteBonus: 0.55,
    emoji: '🪝',
    description: 'Соблазняет хищника — щуку и крупную рыбу.',
    reusable: true,
  },
};

export const BAITS: Bait[] = Object.values(BAITS_BY_ID);


