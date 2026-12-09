import type {
  Bait,
  BaitId,
  Fish,
  FishId,
  Line,
  LineId,
  Location,
  LocationId,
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
    description: 'Классика для спокойной рыбалки у пруда.',
  },
  carbon: {
    id: 'carbon',
    name: 'Карбоновая удочка',
    price: 180,
    maxLoad: 75,
    description: 'Легче и прочнее — справляется с крупной рыбой.',
  },
  pro: {
    id: 'pro',
    name: 'Профессиональная удочка',
    price: 450,
    maxLoad: 110,
    description: 'Инструмент настоящего рыбака для трофеев.',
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
    biteBonus: 0.15,
    emoji: '🍞',
    description: 'Простая и надёжная наживка для мирной рыбы.',
  },
  worm: {
    id: 'worm',
    name: 'Червь',
    price: 40,
    biteBonus: 0.35,
    emoji: '🪱',
    description: 'Классика: окунь, лещ и карп не устоят.',
  },
  spinner: {
    id: 'spinner',
    name: 'Блесна',
    price: 90,
    biteBonus: 0.55,
    emoji: '🪝',
    description: 'Соблазняет хищника — щуку и крупную рыбу.',
  },
};

export const BAITS: Bait[] = Object.values(BAITS_BY_ID);

export const LOCATIONS_BY_ID: Record<LocationId, Location> = {
  villagePond: {
    id: 'villagePond',
    name: 'Деревенский пруд',
    price: 0,
    description: 'Тихий пруд за околицей: тёплый берег, камыши и ленивые караси.',
    fishPool: ['karas', 'plotva', 'okun'],
    palette: {
      skyTop: '#9ed6f7',
      skyBottom: '#eaf7fd',
      hillFar: '#b7d8ad',
      hillNear: '#8fbf86',
      waterTop: '#8ecfdc',
      waterBottom: '#3b8fa4',
      shore: '#77a95e',
      shoreDark: '#3f6b3c',
    },
  },
  forestLake: {
    id: 'forestLake',
    name: 'Лесное озеро',
    price: 500,
    description: 'Глубокое озеро в чаще леса. Здесь водятся щука, карп и лещ.',
    fishPool: ['okun', 'shchuka', 'karp', 'lesh'],
    palette: {
      skyTop: '#8cc8e8',
      skyBottom: '#dff2fb',
      hillFar: '#7fa98c',
      hillNear: '#4f7a5c',
      waterTop: '#6fb3c2',
      waterBottom: '#235e72',
      shore: '#5d8a4f',
      shoreDark: '#2f5230',
    },
  },
};

export const LOCATIONS: Location[] = Object.values(LOCATIONS_BY_ID);
