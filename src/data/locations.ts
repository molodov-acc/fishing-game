import locationsJson from './locations.json';
import { LOCATION_IMAGES } from './assets';
import type { FishId, Location, LocationId, LocationPalette, BlockedArea } from '../types/game';

/**
 * Конфиг локаций лежит в `src/data/locations.json`.
 * JSON не поддерживает комментарии, поэтому схема описана здесь.
 *
 * Схема каждой записи:
 * {
 *   "id": string,             // уникальный id (используется как LocationId)
 *   "name": string,           // название
 *   "price": number,          // стоимость открытия (0 — бесплатно)
 *   "description": string,    // описание
 *   "fishPool": string[],     // id рыб (см. FISH_BY_ID), которые здесь водятся
 *   "background": string,     // необязательно: путь к фону (public/assets/...)
 *                             // или картинка из src/assets через LOCATION_IMAGES
 *   "horizonRatio": number,   // 0..1 — доля высоты, где начинается вода
 *   "shoreRatio": number,     // 0..1 — доля высоты, где начинается берег
 *   "effects": "light" | "none", // живые эффекты воды поверх фона
 *   "music": string,          // необязательно: путь к фоновой музыке (/assets/audio/music/...);
 *                             // если файла нет — играет процедурная тема локации
 *   "blockedAreas": number[][][], // необязательно: полигоны запрета заброса
 *                             // ([[ [u,v], ... ]]) в координатах фоновой картинки 0..1
 *   "palette": {              // процедурная палитра (используется, если нет картинки)
 *     "skyTop": string,
 *     "skyBottom": string,
 *     "hillFar": string,
 *     "hillNear": string,
 *     "waterTop": string,
 *     "waterBottom": string,
 *     "shore": string,
 *     "shoreDark": string
 *   }
 * }
 *
 * Чтобы добавить локацию — скопируйте запись и поменяйте id/name/fishPool/background/price.
 */

interface RawLocation {
  id: string;
  name: string;
  price: number;
  description: string;
  fishPool: string[];
  background?: string;
  foreground?: string | null;
  horizonRatio?: number;
  shoreRatio?: number;
  effects?: 'light' | 'none';
  blockedAreas?: number[][][];
  music?: string;
  palette: LocationPalette;
}

const rawLocations = locationsJson as RawLocation[];

export const LOCATIONS: Location[] = rawLocations.map((item) => {
  // Фон из `src/assets` (импортируется Vite) имеет приоритет над путём в JSON.
  const background = LOCATION_IMAGES[item.id] ?? item.background;

  return {
    id: item.id as LocationId,
    name: item.name,
    price: item.price,
    description: item.description,
    fishPool: item.fishPool as FishId[],
    palette: item.palette,
    music: item.music,
    visual: {
      background: background || undefined,
      foreground: item.foreground ?? undefined,
      horizonRatio: item.horizonRatio,
      shoreRatio: item.shoreRatio,
      effects: item.effects,
      blockedAreas: item.blockedAreas as BlockedArea[] | undefined,
    },
  };
});

export const LOCATIONS_BY_ID: Record<LocationId, Location> = Object.fromEntries(
  LOCATIONS.map((location) => [location.id, location] as const),
);
