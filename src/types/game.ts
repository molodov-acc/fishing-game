/** Идентификатор локации: обычная строка, чтобы новые локации добавлялись без правки типов. */
export type LocationId = string;

export type FishId = 'karas' | 'plotva' | 'okun' | 'shchuka' | 'karp' | 'lesh';

export type RodId = 'bamboo' | 'carbon' | 'pro';
export type LineId = 'line2lb' | 'line4lb' | 'line6lb';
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
  baitId: BaitId;
}

export interface Inventory {
  rods: RodId[];
  lines: LineId[];
}
