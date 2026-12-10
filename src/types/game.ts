/** Идентификатор локации: обычная строка, чтобы новые локации добавлялись без правки типов. */
export type LocationId = string;

export type FishId = 'karas' | 'plotva' | 'okun' | 'shchuka' | 'karp' | 'lesh';

export type RodId = 'bamboo' | 'carbon' | 'pro';
export type LineId = 'line2lb' | 'line4lb' | 'line6lb';
export type ReelId = 'reelBasic' | 'reelFast' | 'reelDrag';
export type HookId = 'hookStandard' | 'hookWide' | 'hookForged';
export type BaitId = 'bread' | 'worm' | 'spinner';

/**
 * Состояния снасти: покой, полёт заброса, ожидание поплавка, подмотка блесны,
 * поклёвка, вываживание, трофей.
 */
export type FloatState =
  | 'idle'
  | 'casting'
  | 'waiting'
  | 'spinning'
  | 'biting'
  | 'reeling'
  | 'caught';

/** Полигон запрета заброса в нормированных координатах фоновой картинки (0..1). */
export type BlockedArea = Array<[number, number]>;

/** Фаза суток для визуала и активности рыбы. */
export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night';

/** Погода: влияет на визуал и клёв. */
export type Weather = 'clear' | 'cloudy' | 'rain';

export interface Fish {
  id: FishId;
  name: string;
  emoji: string;
  /** Минимальный вес, кг */
  minWeight: number;
  /** Максимальный вес, кг */
  maxWeight: number;
  /** Цена за килограмм, монет */
  pricePerKg: number;
  favoriteBait: BaitId;
  /** Наживки, на которые эта рыба реально клюёт (совместимость «рыба ↔ наживка») */
  baits: BaitId[];
  /** Коэффициент сопротивления: чем выше, тем сильнее рыба тянет леску */
  resistance: number;
  color: string;
  /** Время суток, когда рыба активнее (повышает шанс поклёвки). */
  activeTime?: TimeOfDay[];
  description: string;
}

export interface LocationPalette {
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  waterTop: string;
  waterBottom: string;
  shore: string;
  shoreDark: string;
}

export interface LocationVisual {
  /** Путь к фоновой картинке локации (public/assets/...) */
  background?: string;
  /** Необязательный передний план с прозрачностью */
  foreground?: string;
  /** Доля высоты, где начинается вода (0..1) */
  horizonRatio?: number;
  /** Доля высоты, где начинается берег (0..1) */
  shoreRatio?: number;
  /** Живые эффекты воды поверх фона */
  effects?: 'light' | 'none';
  /** Зоны, куда нельзя забрасывать (лодка и т.п.), в координатах фона 0..1 */
  blockedAreas?: BlockedArea[];
}

export interface Location {
  id: LocationId;
  name: string;
  price: number;
  description: string;
  fishPool: FishId[];
  palette: LocationPalette;
  visual: LocationVisual;
  /** Необязательный путь к фоновой музыке (/assets/audio/music/...), иначе синтез */
  music?: string;
}

export interface Rod {
  id: RodId;
  name: string;
  price: number;
  /** Максимальная нагрузка удочки */
  maxLoad: number;
  /** Жёсткость удилища, 0..1: чем выше, тем меньше гнётся под весом рыбы */
  stiffness: number;
  description: string;
}

export interface Line {
  id: LineId;
  name: string;
  price: number;
  /** Прочность лески */
  strength: number;
  /** Амортизация: во сколько раз леска гасит рывки (выше — лучше держит рывок). */
  stretch: number;
  description: string;
}

export interface Reel {
  id: ReelId;
  name: string;
  price: number;
  /** Передаточное число: выше — быстрее подмотка. */
  ratio: number;
  /** Нагрузка фрикциона: ниже — сильнее сглаживает натяжение. */
  drag: number;
  emoji: string;
  description: string;
}

export interface Hook {
  id: HookId;
  name: string;
  price: number;
  /** Удержание крючка: выше — надёжнее держит рыбу. */
  grip: number;
  /** Бонус к окну точной подсечки (доля окна поклёвки). */
  perfectBonus: number;
  emoji: string;
  description: string;
}

export interface Bait {
  id: BaitId;
  name: string;
  /** Цена упаковки наживки, монет */
  price: number;
  /** Сколько штук в упаковке */
  packSize: number;
  /** Бонус к шансу поклёвки любимой рыбы */
  biteBonus: number;
  emoji: string;
  description: string;
  /** true — многоразовая приманка (блесна): тратится только при обрыве лески */
  reusable: boolean;
}

export interface CaughtFish {
  id: string;
  fishId: FishId;
  name: string;
  weight: number;
  /** Итоговая цена экземпляра, монет */
  price: number;
  caughtAt: number;
  locationId: LocationId;
  isRecord?: boolean;
}

export interface CatchRecord {
  fishId: FishId;
  maxWeight: number;
  count: number;
  firstCaughtAt: number;
}

export interface Equipment {
  rodId: RodId;
  lineId: LineId;
  reelId: ReelId;
  hookId: HookId;
  baitId: BaitId;
}

export interface Inventory {
  rods: RodId[];
  lines: LineId[];
  reels: ReelId[];
  hooks: HookId[];
}

/** Счётчики достижений, которые нельзя вывести из текущего состояния. */
export interface GameStats {
  /** Всего поймано рыбы. */
  totalCaught: number;
  /** Заработано с продаж, монет. */
  totalEarned: number;
  /** Точных подсечек. */
  perfectHooks: number;
  /** Обрывов лески. */
  snapped: number;
  /** Сходов рыбы. */
  escaped: number;
  /** Побитых рекордов. */
  recordsBroken: number;
}

/** Снимок состояния для проверки ачивок (чистые предикаты). */
export interface AchievementContext {
  balance: number;
  inventory: Inventory;
  unlockedLocations: LocationId[];
  records: Partial<Record<FishId, CatchRecord>>;
  stats: GameStats;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  /** emoji-иконка. */
  icon: string;
  /** Награда в монетах. */
  reward: number;
  condition: (ctx: AchievementContext) => boolean;
}

/** Полученные ачивки: id → время разблокировки. */
export type AchievementState = Record<string, { unlockedAt: number }>;

/** Данные для баннера о только что полученной ачивке. */
export interface UnlockedAchievement {
  id: string;
  name: string;
  icon: string;
  reward: number;
  unlockedAt: number;
}
