import type { Fish, TimeOfDay, Weather } from '../types/game';

/** Длина игровых суток в секундах (12 минут реального времени). */
export const DAY_LENGTH = 720;

/** Фаза суток по игровым часам (clock — накопленное время в секундах). */
export function timeOfDay(clock: number): TimeOfDay {
  const t = ((clock % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  if (t < 120) {
    return 'morning';
  }
  if (t < 480) {
    return 'day';
  }
  if (t < 600) {
    return 'evening';
  }
  return 'night';
}

/** Псевдослучайное число 0..1 из двух семян (детерминировано по «дню»). */
function hash(a: number, b: number): number {
  const value = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/** Погода на текущий «день», детерминированная по seed и номеру дня. */
export function weatherFor(clock: number, seed: number): Weather {
  const day = Math.floor(Math.max(clock, 0) / DAY_LENGTH);
  const roll = hash(seed, day);
  if (roll < 0.55) {
    return 'clear';
  }
  if (roll < 0.82) {
    return 'cloudy';
  }
  return 'rain';
}

/** Множитель шанса поклёвки конкретной рыбы по времени суток и погоде. */
export function activityMultiplier(fish: Fish, period: TimeOfDay, weather: Weather): number {
  let multiplier = 1;
  if (fish.activeTime?.includes(period)) {
    multiplier *= 1.35;
  }
  if (weather === 'rain') {
    multiplier *= 1.15;
  }
  return multiplier;
}

/** Общая «активность» водоёма: ускоряет/замедляет ожидание поклёвки. */
export function globalActivity(period: TimeOfDay, weather: Weather): number {
  const base: Record<TimeOfDay, number> = { morning: 1.15, day: 1, evening: 1.2, night: 0.8 };
  let multiplier = base[period];
  if (weather === 'rain') {
    multiplier *= 1.2;
  } else if (weather === 'cloudy') {
    multiplier *= 1.05;
  }
  return multiplier;
}

export const TIME_LABEL: Record<TimeOfDay, string> = {
  morning: 'Утро',
  day: 'День',
  evening: 'Вечер',
  night: 'Ночь',
};

export const TIME_EMOJI: Record<TimeOfDay, string> = {
  morning: '🌅',
  day: '☀️',
  evening: '🌇',
  night: '🌙',
};

export const WEATHER_LABEL: Record<Weather, string> = {
  clear: 'Ясно',
  cloudy: 'Облачно',
  rain: 'Дождь',
};

export const WEATHER_EMOJI: Record<Weather, string> = {
  clear: '🌤️',
  cloudy: '☁️',
  rain: '🌧️',
};
