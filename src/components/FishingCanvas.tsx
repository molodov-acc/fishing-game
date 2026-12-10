import { useEffect, useRef, useState } from 'react';
import { drawImageCover, getImage, preloadImages } from '../assets/imageCache';
import { startLocationMusic, stopLocationMusic } from '../audio/music';
import { playSfx } from '../audio/sfx';
import {
  BOBBER_ANCHOR,
  BOBBER_HEIGHT,
  BOBBER_IMAGE,
  BOBBER_TOP_OFFSET,
  FISH_IMAGES,
  ROD_IMAGES,
  ROD_SPRITE_ANCHORS,
} from '../data/assets';
import type { RodSpriteAnchors } from '../data/assets';
import {
  BAITS_BY_ID,
  FISH_BY_ID,
  HOOKS_BY_ID,
  RODS_BY_ID,
} from '../data/gameData';
import { FIGHT } from '../data/fightConfig';
import { LOCATIONS_BY_ID } from '../data/locations';
import { createFightState, effectiveResistance, stepFight } from '../game/fight';
import type { FightState, HookQuality } from '../game/fight';
import { fightGear, gearStats } from '../game/gear';
import {
  TIME_EMOJI,
  TIME_LABEL,
  WEATHER_EMOJI,
  WEATHER_LABEL,
  activityMultiplier,
  globalActivity,
  timeOfDay,
  weatherFor,
} from '../game/environment';
import { useGameStore } from '../store/useGameStore';
import type {
  BaitId,
  CaughtFish,
  Fish,
  FloatState,
  Location,
  LocationId,
  TimeOfDay,
  Weather,
} from '../types/game';

const HORIZON_RATIO = 0.46;
const SHORE_RATIO = 0.88;
const CAST_DURATION = 0.55;
const CAUGHT_DURATION = 1.7;
/** Сколько секунд держится баннер «Клюнуло!» после поклёвки на блесну. */
const BITE_BANNER_DURATION = 1.8;

/** Скорость подмотки блесны: 1 — полностью вымотана (≈4 с удержания). */
const SPIN_RETRIEVE_SPEED = 0.26;
/** Пауза между попытками поклёвки на блесну, секунды. */
const SPIN_BITE_MIN = 1.2;
const SPIN_BITE_MAX = 2.4;

/** Рукоять удочки за правым нижним краем экрана. */
const ROD_BASE_X = 1.06;
const ROD_BASE_Y = 1.04;
/** Кончик удочки в спокойном состоянии. */
const ROD_TIP_X = 0.82;
const ROD_TIP_Y = 0.52;

interface Vec {
  x: number;
  y: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  alpha: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  life: number;
  radius: number;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  length: number;
}

interface HookedFish {
  fish: Fish;
  weight: number;
  resistance: number;
  fight: FightState;
}

interface Toast {
  text: string;
  kind: 'good' | 'warn';
  until: number;
}

interface CaughtAnimation {
  fish: Fish;
  age: number;
}

interface Scene {
  phase: FloatState;
  time: number;
  locationId: LocationId;
  dims: { w: number; h: number };
  horizon: number;
  shoreTop: number;
  rodTip: Vec;
  rodCtrl: Vec;
  rodBend: number;
  float: Vec;
  castFrom: Vec;
  castTarget: Vec;
  castT: number;
  waitLeft: number;
  biteLeft: number;
  biteWindow: number;
  /** Наживка, с которой сделан текущий заброс (блесна меняет механику). */
  baitId: BaitId | null;
  /** Прогресс подмотки блесны, 0..1. */
  spinProgress: number;
  /** Таймер до следующей попытки поклёвки на блесну. */
  spinBiteTimer: number;
  pending: { fish: Fish; weight: number } | null;
  hook: HookedFish | null;
  /** true — рыба слишком сильная для текущей снасти (поплавок дрожит сильнее). */
  overmatched: boolean;
  holdPoint: Vec;
  caught: CaughtAnimation | null;
  caughtTimer: number;
  holding: boolean;
  ripples: Ripple[];
  clouds: Cloud[];
  /** Игровые часы в секундах (для смены времени суток и погоды). */
  clock: number;
  /** Капли дождя (для погоды «дождь»). */
  rain: RainDrop[];
  splashTimer: number;
  reelTick: number;
  toast: Toast | null;
  /** Крупный баннер «Клюнуло!» после поклёвки на блесну — визуал как у «Подсекай!». */
  biteFlash: { name: string; until: number } | null;
}

interface UiState {
  phase: FloatState;
  tension: number;
  progress: number;
  holding: boolean;
  toast: { text: string; kind: 'good' | 'warn' } | null;
  /** Имя рыбы для баннера «Клюнуло!» на блесну. */
  bite: string | null;
  /** Фаза рывка (тизер/сам рывок) для баннера и дрожи. */
  run: 'telegraph' | 'run' | null;
  /** Запас сил рыбы, 0..100. */
  stamina: number;
  /** Контекстная подсказка внизу во время вываживания. */
  hint: string | null;
  /** Время суток и погода для чипа окружения. */
  timeOfDay: TimeOfDay;
  weather: Weather;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerpVec = (a: Vec, b: Vec, t: number): Vec => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const normalizeVec = (vec: Vec): Vec => {
  const length = Math.hypot(vec.x, vec.y) || 1;
  return { x: vec.x / length, y: vec.y / length };
};

/** Точка на квадратичной кривой Безье — по ней рисуется изогнутое удилище. */
function quadraticPoint(base: Vec, ctrl: Vec, tip: Vec, t: number): Vec {
  const mt = 1 - t;
  return {
    x: mt * mt * base.x + 2 * mt * t * ctrl.x + t * t * tip.x,
    y: mt * mt * base.y + 2 * mt * t * ctrl.y + t * t * tip.y,
  };
}

function rodBase(scene: Scene): Vec {
  return { x: scene.dims.w * ROD_BASE_X, y: scene.dims.h * ROD_BASE_Y };
}

function rodRestTip(scene: Scene, flex: number): Vec {
  return { x: scene.dims.w * ROD_TIP_X, y: scene.dims.h * ROD_TIP_Y + 8 * flex };
}

/** Гибкость текущего удилища: 0 — «кол», 1 — ивовый прут. */
function rodFlex(): number {
  const { equipment } = useGameStore.getState();
  return clamp(1 - RODS_BY_ID[equipment.rodId].stiffness, 0.05, 0.95);
}

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

/** Текущее время суток и погода для сцены. */
function environmentOf(scene: Scene): { period: TimeOfDay; weather: Weather } {
  const seed = useGameStore.getState().weatherSeed;
  return { period: timeOfDay(scene.clock), weather: weatherFor(scene.clock, seed) };
}

function createClouds(): Cloud[] {
  return Array.from({ length: 7 }, () => ({
    x: Math.random() * 1.2 - 0.1,
    y: 0.08 + Math.random() * 0.26,
    scale: 0.55 + Math.random() * 0.9,
    speed: 0.004 + Math.random() * 0.008,
    alpha: 0.35 + Math.random() * 0.35,
  }));
}

function createScene(): Scene {
  return {
    phase: 'idle',
    time: 0,
    locationId: useGameStore.getState().currentLocation,
    dims: { w: 0, h: 0 },
    horizon: 0,
    shoreTop: 0,
    rodTip: { x: 0, y: 0 },
    rodCtrl: { x: 0, y: 0 },
    rodBend: 0,
    float: { x: 0, y: 0 },
    castFrom: { x: 0, y: 0 },
    castTarget: { x: 0, y: 0 },
    castT: 0,
    waitLeft: 0,
    biteLeft: 0,
    biteWindow: 0,
    baitId: null,
    spinProgress: 0,
    spinBiteTimer: 0,
    pending: null,
    hook: null,
    overmatched: false,
    holdPoint: { x: 0, y: 0 },
    caught: null,
    caughtTimer: 0,
    holding: false,
    ripples: [],
    clouds: createClouds(),
    clock: useGameStore.getState().playTimeSec,
    rain: [],
    splashTimer: 0,
    reelTick: 0,
    toast: null,
    biteFlash: null,
  };
}

function spawnRipple(scene: Scene, position: Vec, radius: number, life: number) {
  scene.ripples.push({ x: position.x, y: position.y, age: 0, life, radius });
  if (scene.ripples.length > 60) {
    scene.ripples.splice(0, scene.ripples.length - 60);
  }
}

function resetFloat(scene: Scene) {
  scene.phase = 'idle';
  scene.pending = null;
  scene.hook = null;
  scene.overmatched = false;
  scene.caught = null;
  scene.caughtTimer = 0;
  scene.holding = false;
  scene.baitId = null;
  scene.spinProgress = 0;
  scene.spinBiteTimer = 0;
  scene.biteFlash = null;
}

function showToast(scene: Scene, text: string, kind: 'good' | 'warn', duration = 2.6) {
  scene.toast = { text, kind, until: scene.time + duration };
}

function pickFish(clock: number): { fish: Fish; weight: number } | null {
  const state = useGameStore.getState();
  const location = LOCATIONS_BY_ID[state.currentLocation];
  const bait = BAITS_BY_ID[state.equipment.baitId];
  const period = timeOfDay(clock);
  const weather = weatherFor(clock, state.weatherSeed);
  const pool = location.fishPool
    .map((id) => FISH_BY_ID[id])
    .filter((fish) => fish.baits.includes(bait.id));
  if (pool.length === 0) {
    return null;
  }
  const weights = pool.map((fish) => {
    const base =
      fish.favoriteBait === bait.id ? 3 + bait.biteBonus * 6 : 0.6 + bait.biteBonus * 0.4;
    return base * activityMultiplier(fish, period, weather);
  });
  const total = weights.reduce((sum, value) => sum + value, 0);
  let roll = Math.random() * total;
  let chosen = pool[0];
  for (let index = 0; index < pool.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) {
      chosen = pool[index];
      break;
    }
  }
  const rollWeight = Math.pow(Math.random(), 1.7);
  const rawWeight = chosen.minWeight + (chosen.maxWeight - chosen.minWeight) * rollWeight;
  const weight = Math.max(0.05, Math.round(rawWeight * 100) / 100);
  return { fish: chosen, weight };
}

/**
 * Гнёт удилище под нагрузкой. Прогиб зависит от натяжения лески, веса и силы
 * сопротивления рыбы, а гибкость берётся из снасти (`rod.stiffness`).
 * Кончик тянется к поплавку, а контрольная точка Безье выбирается на пересечении
 * касательных (в рукояти — естественное направление удилища, у кончика — леска),
 * поэтому дуга выглядит как у настоящей удочки, без излома посередине.
 */
function updateRod(scene: Scene, dt: number) {
  const { w, h } = scene.dims;
  if (w === 0 || h === 0) {
    return;
  }
  const flex = rodFlex();
  const base = rodBase(scene);
  const restTip = rodRestTip(scene, flex);

  let targetBend = 0;
  let pullTarget: Vec = { x: w * 0.4, y: h * 0.72 };

  if (scene.phase === 'reeling' && scene.hook) {
    const load = clamp((scene.hook.weight * scene.hook.resistance) / 5, 0.08, 1.5);
    targetBend = clamp((scene.hook.fight.tension / 100) * load, 0, 1);
    pullTarget = bobberPosition(scene);
  } else if (scene.phase === 'biting') {
    targetBend = 0.14;
    pullTarget = scene.float;
  } else if (scene.phase === 'spinning') {
    targetBend = 0.04 + scene.spinProgress * 0.05;
    pullTarget = bobberPosition(scene);
  } else if (scene.phase === 'waiting' || scene.phase === 'casting') {
    targetBend = 0.03;
    pullTarget = scene.float;
  } else if (scene.phase === 'caught') {
    targetBend = 0.06;
  }

  // Плавно: после поимки или обрыва удилище упруго выпрямляется.
  scene.rodBend = lerp(scene.rodBend, targetBend, clamp(dt * 9, 0, 1));

  const rodLength = Math.hypot(restTip.x - base.x, restTip.y - base.y) || 1;
  const shift = scene.rodBend * (26 + 96 * flex);
  // Мелкая дрожь кончика, пока рыба дёргается на крючке.
  const jitter =
    scene.phase === 'reeling' && scene.holding && scene.hook
      ? Math.sin(scene.time * 13 + scene.hook.fight.seed) * shift * 0.06
      : 0;
  const pull = normalizeVec({ x: pullTarget.x - restTip.x, y: pullTarget.y - restTip.y });
  const tip = {
    x: restTip.x + pull.x * (shift + jitter),
    y: restTip.y + pull.y * (shift + jitter) + shift * 0.18,
  };

  const handleDir = normalizeVec({ x: restTip.x - base.x, y: restTip.y - base.y });
  const tipDir = normalizeVec({ x: tip.x - restTip.x, y: tip.y - restTip.y });
  const denominator = handleDir.x * tipDir.y - handleDir.y * tipDir.x;

  let ctrl: Vec;
  if (Math.abs(denominator) < 1e-4) {
    ctrl = { x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2 };
  } else {
    const numerator = (tip.x - base.x) * tipDir.y - (tip.y - base.y) * tipDir.x;
    const along = clamp(numerator / denominator, rodLength * 0.15, rodLength * 1.35);
    ctrl = { x: base.x + handleDir.x * along, y: base.y + handleDir.y * along };
  }

  scene.rodTip = tip;
  scene.rodCtrl = ctrl;
}

/** Начинает вываживание: общий путь для поплавка (подсечка) и блесны (авто-подсечка). */
function beginFight(
  scene: Scene,
  pending: { fish: Fish; weight: number },
  position: Vec,
  quality: HookQuality,
) {
  scene.hook = {
    fish: pending.fish,
    weight: pending.weight,
    resistance: pending.fish.resistance,
    fight: createFightState(pending.fish, pending.weight, quality),
  };
  scene.holdPoint = { ...position };
  scene.pending = null;
  scene.phase = 'reeling';
  scene.holding = true;
  scene.reelTick = 0;
  spawnRipple(scene, position, 72, 0.8);
}

function hookFish(scene: Scene) {
  if (scene.phase !== 'biting' || !scene.pending) {
    return;
  }
  const pending = scene.pending;
  // Качество подсечки: чем раньше клик с начала поклёвки — тем лучше.
  const elapsed = scene.biteWindow > 0 ? 1 - scene.biteLeft / scene.biteWindow : 0;
  const hook = HOOKS_BY_ID[useGameStore.getState().equipment.hookId];
  const perfectWindow = FIGHT.hookWindow.base + hook.perfectBonus;
  const quality: HookQuality =
    elapsed < perfectWindow ? 'perfect' : elapsed < FIGHT.hookWindow.lateFrom ? 'good' : 'late';
  beginFight(scene, pending, scene.float, quality);
  playSfx('hook');
  if (quality === 'perfect') {
    useGameStore.getState().bumpStat('perfectHooks');
    showToast(scene, 'Точная подсечка!', 'good', 2);
  }
}

function landFish(scene: Scene, hook: HookedFish) {
  const store = useGameStore.getState();
  const price = Math.max(1, Math.round(hook.weight * hook.fish.pricePerKg));
  const caught: CaughtFish = {
    id: `catch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fishId: hook.fish.id,
    name: hook.fish.name,
    weight: hook.weight,
    price,
    caughtAt: Date.now(),
    locationId: store.currentLocation,
  };
  store.addCatch(caught);
  playSfx('catch');
  scene.pending = null;
  scene.hook = null;
  scene.holding = false;
  scene.caught = { fish: hook.fish, age: 0 };
  scene.caughtTimer = CAUGHT_DURATION;
  scene.phase = 'caught';
  scene.toast = null;
  scene.biteFlash = null;
  spawnRipple(scene, scene.float, 90, 1.1);
}

function isSpinnerCast(scene: Scene): boolean {
  return scene.baitId === 'spinner';
}

/**
 * Точка на воде перед рыбаком: к ней подтягиваются и рыба при вываживании,
 * и блесна при подмотке.
 */
function nearShorePoint(scene: Scene): Vec {
  return { x: scene.dims.w * 0.72, y: scene.dims.h * 0.8 };
}

/**
 * Куда подтягивается блесна при подмотке: к берегу перед рыбаком, как при
 * вываживании, — тогда леска идёт от точки заброса к удилищу, а не вверх.
 */
function retrieveTarget(scene: Scene): Vec {
  const near = nearShorePoint(scene);
  return {
    x: clamp(near.x, scene.dims.w * 0.06, scene.dims.w * 0.94),
    y: clamp(near.y, scene.horizon + 26, scene.shoreTop - 26),
  };
}

function bobberPosition(scene: Scene): Vec {
  if (scene.phase === 'spinning') {
    return lerpVec(scene.float, retrieveTarget(scene), easeOutCubic(clamp(scene.spinProgress, 0, 1)));
  }
  if (scene.phase === 'reeling' && scene.hook) {
    const pull = easeOutCubic(Math.min(scene.hook.fight.progress, 1)) * 0.62;
    return lerpVec(scene.holdPoint, nearShorePoint(scene), pull);
  }
  return scene.float;
}

function update(scene: Scene, dt: number) {
  scene.time += dt;
  scene.clock += dt;

  const storeLocation = useGameStore.getState().currentLocation;
  if (storeLocation !== scene.locationId) {
    scene.locationId = storeLocation;
    resetFloat(scene);
  }

  for (const cloud of scene.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > 1.18) {
      cloud.x = -0.18;
    }
  }

  for (const ripple of scene.ripples) {
    ripple.age += dt;
  }
  if (scene.ripples.length > 0) {
    scene.ripples = scene.ripples.filter((ripple) => ripple.age < ripple.life);
  }

  // Дождь: капли падают и исчезают за нижней кромкой экрана.
  const { weather: weatherNow } = environmentOf(scene);
  if (weatherNow === 'rain') {
    const spawnCount = Math.min(4, Math.max(1, Math.round(dt * 90)));
    for (let index = 0; index < spawnCount; index += 1) {
      scene.rain.push({
        x: Math.random() * scene.dims.w,
        y: -20 - Math.random() * 40,
        speed: 520 + Math.random() * 260,
        length: 10 + Math.random() * 12,
      });
    }
    if (scene.rain.length > 220) {
      scene.rain.splice(0, scene.rain.length - 220);
    }
  }
  if (scene.rain.length > 0) {
    for (const drop of scene.rain) {
      drop.y += drop.speed * dt;
    }
    scene.rain = scene.rain.filter((drop) => drop.y < scene.dims.h + 24);
  }

  const { h } = scene.dims;
  const location = LOCATIONS_BY_ID[scene.locationId];
  scene.horizon = h * (location.visual.horizonRatio ?? HORIZON_RATIO);
  scene.shoreTop = h * (location.visual.shoreRatio ?? SHORE_RATIO);
  updateRod(scene, dt);

  if (scene.toast && scene.time >= scene.toast.until) {
    scene.toast = null;
  }

  if (scene.biteFlash && scene.time >= scene.biteFlash.until) {
    scene.biteFlash = null;
  }

  switch (scene.phase) {
    case 'idle':
      break;

    case 'casting': {
      scene.castT += dt / CAST_DURATION;
      const progress = Math.min(scene.castT, 1);
      const base = lerpVec(scene.castFrom, scene.castTarget, easeOutCubic(progress));
      scene.float = { x: base.x, y: base.y - Math.sin(Math.PI * progress) * 110 };
      if (progress >= 1) {
        scene.float = { ...scene.castTarget };
        scene.splashTimer = 1.2;
        playSfx('splash');
        spawnRipple(scene, scene.float, 60, 0.9);
        if (isSpinnerCast(scene)) {
          // Спиннинг: поплавка нет, игрок сразу подматывает блесну.
          scene.phase = 'spinning';
          scene.spinProgress = 0;
          scene.spinBiteTimer = randomBetween(SPIN_BITE_MIN, SPIN_BITE_MAX);
          showToast(scene, 'Блесна в воде — удерживайте ЛКМ или пробел, чтобы подматывать.', 'good', 2.6);
        } else {
          scene.phase = 'waiting';
          const env = environmentOf(scene);
          scene.waitLeft = randomBetween(3, 8) / globalActivity(env.period, env.weather);
        }
      }
      break;
    }

    case 'spinning': {
      const bait = BAITS_BY_ID[scene.baitId ?? 'spinner'];
      if (scene.holding) {
        scene.reelTick -= dt;
        if (scene.reelTick <= 0) {
          playSfx('reelTick');
          scene.reelTick = 0.13;
        }
        scene.spinProgress = Math.min(1, scene.spinProgress + dt * SPIN_RETRIEVE_SPEED);
        scene.splashTimer -= dt;
        if (scene.splashTimer <= 0) {
          spawnRipple(scene, bobberPosition(scene), randomBetween(14, 26), 0.5);
          scene.splashTimer = 0.22;
        }

        // Поклёвка на блесну случайна: рыба может взять приманку в любой момент подмотки.
        scene.spinBiteTimer -= dt;
        if (scene.spinBiteTimer <= 0) {
          const pending = pickFish(scene.clock);
          const env = environmentOf(scene);
          const biteChance = clamp(
            (0.3 + bait.biteBonus * 0.5) * globalActivity(env.period, env.weather),
            0.18,
            0.95,
          );
          if (pending && Math.random() < biteChance) {
            playSfx('bite');
            beginFight(scene, pending, bobberPosition(scene), 'good');
            playSfx('hook');
            // Как на поплавок: крупный баннер по центру вместо мелкого тоста.
            scene.biteFlash = {
              name: pending.fish.name.toLowerCase(),
              until: scene.time + BITE_BANNER_DURATION,
            };
          } else {
            scene.spinBiteTimer = randomBetween(SPIN_BITE_MIN, SPIN_BITE_MAX);
          }
        }
      } else {
        scene.reelTick = 0;
        scene.splashTimer = 0;
      }

      if (scene.phase === 'spinning' && scene.spinProgress >= 1) {
        resetFloat(scene);
        showToast(scene, 'Блесна вернулась пустой — рыба не позарилась. Попробуйте ещё раз.', 'warn', 3);
      }
      break;
    }

    case 'waiting': {
      scene.waitLeft -= dt;
      scene.splashTimer -= dt;
      if (scene.splashTimer <= 0) {
        spawnRipple(scene, scene.float, randomBetween(22, 34), 0.9);
        scene.splashTimer = randomBetween(0.9, 1.8);
      }
      if (scene.waitLeft <= 0) {
        const pending = pickFish(scene.clock);
        if (!pending) {
          resetFloat(scene);
          const bait = BAITS_BY_ID[useGameStore.getState().equipment.baitId];
          showToast(scene, `На «${bait.name}» здесь не клюёт — смените наживку.`, 'warn');
        } else {
          scene.pending = pending;
          scene.phase = 'biting';
          scene.biteWindow = randomBetween(2, 2.8);
          scene.biteLeft = scene.biteWindow;
          scene.splashTimer = 0.2;
          scene.overmatched =
            effectiveResistance(pending.fish, pending.weight) >
            gearStats(useGameStore.getState().equipment).power * 1.9;
          if (scene.overmatched) {
            showToast(scene, 'Слишком сильная рыба — снасть может не выдержать.', 'warn', 3);
          }
          playSfx('bite');
          spawnRipple(scene, scene.float, 48, 0.6);
        }
      }
      break;
    }

    case 'biting': {
      scene.biteLeft -= dt;
      scene.splashTimer -= dt;
      if (scene.splashTimer <= 0) {
        spawnRipple(scene, scene.float, randomBetween(30, 46), 0.5);
        scene.splashTimer = 0.16;
      }
      if (scene.biteLeft <= 0) {
        scene.pending = null;
        scene.phase = 'idle';
        showToast(scene, 'Поклёвка сорвалась — рыба ушла.', 'warn');
      }
      break;
    }

    case 'reeling': {
      const hooked = scene.hook;
      if (!hooked) {
        resetFloat(scene);
        break;
      }
      if (scene.holding) {
        scene.reelTick -= dt;
        if (scene.reelTick <= 0) {
          playSfx('reelTick');
          scene.reelTick = 0.12;
        }
      } else {
        scene.reelTick = 0;
      }

      const prevRunPhase = hooked.fight.runPhase;
      const event = stepFight(
        hooked.fight,
        dt,
        scene.holding,
        fightGear(useGameStore.getState().equipment),
      );

      if (hooked.fight.runPhase === 'telegraph' && prevRunPhase !== 'telegraph') {
        playSfx('run');
      }
      if (hooked.fight.tension > 90) {
        playSfx('creak');
      }

      if (scene.holding && Math.random() < dt * 6) {
        spawnRipple(scene, bobberPosition(scene), randomBetween(18, 34), 0.55);
      }

      if (event === 'snap') {
        playSfx('snap');
        useGameStore.getState().bumpStat('snapped');
        const bait = BAITS_BY_ID[useGameStore.getState().equipment.baitId];
        if (bait.reusable) {
          useGameStore.getState().consumeBait();
          showToast(scene, 'Леска не выдержала — обрыв! Блесна потеряна, рыба ушла.', 'warn', 3);
        } else {
          showToast(scene, 'Леска не выдержала — обрыв! Рыба ушла.', 'warn', 3);
        }
        resetFloat(scene);
      } else if (event === 'escape') {
        useGameStore.getState().bumpStat('escaped');
        resetFloat(scene);
        showToast(scene, 'Рыба сошла с крючка — попробуйте ещё раз.', 'warn', 3);
      } else if (event === 'slack') {
        useGameStore.getState().bumpStat('escaped');
        resetFloat(scene);
        showToast(scene, 'Крючок выпал — не давайте леске провисать.', 'warn', 3);
      } else if (event === 'land') {
        landFish(scene, hooked);
      }
      break;
    }

    case 'caught': {
      if (scene.caught) {
        scene.caught.age += dt;
      }
      scene.caughtTimer -= dt;
      if (scene.caughtTimer <= 0) {
        resetFloat(scene);
      }
      break;
    }

    default:
      break;
  }
}

/** Тонировка сцены по времени суток и погоде; ночью — звёзды, в дождь — капли. */
function drawEnvironmentOverlay(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { period, weather } = environmentOf(scene);
  const { w, h } = scene.dims;

  if (period === 'night') {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 26, 58, 0.42)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (let index = 0; index < 28; index += 1) {
      const sx = ((index * 0.61803398875) % 1) * w;
      const sy = ((index * 0.38196601125) % 1) * scene.horizon * 0.9;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(scene.time * 0.8 + index));
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (period === 'evening') {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 138, 59, 0.16)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (period === 'morning') {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 216, 150, 0.1)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (weather === 'cloudy') {
    ctx.save();
    ctx.fillStyle = 'rgba(120, 132, 146, 0.12)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (weather === 'rain') {
    ctx.save();
    ctx.fillStyle = 'rgba(72, 92, 112, 0.2)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(190, 214, 232, 0.55)';
    ctx.lineWidth = 1.4;
    for (const drop of scene.rain) {
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x, drop.y + drop.length);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawScene(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { w, h } = scene.dims;
  if (w === 0 || h === 0) {
    return;
  }
  const location = LOCATIONS_BY_ID[scene.locationId];
  const visual = location.visual;
  const background = visual.background ? getImage(visual.background) : null;

  ctx.clearRect(0, 0, w, h);
  if (background) {
    drawImageCover(ctx, background, w, h);
  } else {
    drawSky(ctx, scene, location);
    drawHills(ctx, scene, location);
    drawWaterBase(ctx, scene, location);
    drawShore(ctx, scene, location);
  }

  if (visual.effects !== 'none') {
    drawWaterOverlay(ctx, scene, Boolean(background));
  }
  drawRod(ctx, scene);
  drawLine(ctx, scene);
  drawUnderwaterFish(ctx, scene);
  if (isSpinnerCast(scene)) {
    drawSpinnerLure(ctx, scene);
  } else {
    drawFloat(ctx, scene);
  }
  drawCaughtFish(ctx, scene);
  drawRipples(ctx, scene);

  const foreground = visual.foreground ? getImage(visual.foreground) : null;
  if (foreground) {
    drawImageCover(ctx, foreground, w, h);
  }
  drawEnvironmentOverlay(ctx, scene);
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
) {
  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 34 * scale, y + 6 * scale, 28 * scale, 14 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 32 * scale, y + 7 * scale, 24 * scale, 13 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 8 * scale, y - 12 * scale, 24 * scale, 15 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w, h } = scene.dims;
  const gradient = ctx.createLinearGradient(0, 0, 0, scene.horizon);
  gradient.addColorStop(0, location.palette.skyTop);
  gradient.addColorStop(1, location.palette.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, scene.horizon + 2);

  const sunX = w * 0.76;
  const sunY = h * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 170);
  glow.addColorStop(0, 'rgba(255, 247, 214, 0.95)');
  glow.addColorStop(0.3, 'rgba(255, 238, 178, 0.4)');
  glow.addColorStop(1, 'rgba(255, 238, 178, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 250, 224, 0.98)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  for (const cloud of scene.clouds) {
    drawCloud(ctx, cloud.x * w, cloud.y * h, cloud.scale, cloud.alpha);
  }

  ctx.strokeStyle = 'rgba(50, 75, 90, 0.35)';
  ctx.lineWidth = 1.4;
  for (let index = 0; index < 3; index += 1) {
    const birdX = ((scene.time * (9 + index * 3) + index * 340) % (w + 240)) - 120;
    const birdY = h * (0.12 + index * 0.04) + Math.sin(scene.time * 1.3 + index) * 8;
    const wing = 5 + index;
    ctx.beginPath();
    ctx.moveTo(birdX - wing, birdY);
    ctx.quadraticCurveTo(birdX - wing / 2, birdY - wing * 0.7, birdX, birdY);
    ctx.quadraticCurveTo(birdX + wing / 2, birdY - wing * 0.7, birdX + wing, birdY);
    ctx.stroke();
  }
}

function drawHills(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w } = scene.dims;
  const horizon = scene.horizon;
  const hillHeight = scene.dims.h * 0.09;

  ctx.fillStyle = location.palette.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.18, horizon - hillHeight * 1.1, w * 0.4, horizon - hillHeight * 0.2);
  ctx.quadraticCurveTo(w * 0.58, horizon - hillHeight * 1.3, w * 0.78, horizon - hillHeight * 0.35);
  ctx.quadraticCurveTo(w * 0.9, horizon - hillHeight * 0.8, w, horizon - hillHeight * 0.15);
  ctx.lineTo(w, horizon);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = location.palette.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.22, horizon - hillHeight * 0.55, w * 0.46, horizon - hillHeight * 0.1);
  ctx.quadraticCurveTo(w * 0.68, horizon - hillHeight * 0.5, w * 0.86, horizon - hillHeight * 0.08);
  ctx.quadraticCurveTo(w * 0.94, horizon - hillHeight * 0.3, w, horizon);
  ctx.closePath();
  ctx.fill();
}

function drawWaterBase(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w, h } = scene.dims;
  const horizon = scene.horizon;
  const waterHeight = h - horizon;
  const gradient = ctx.createLinearGradient(0, horizon, 0, h);
  gradient.addColorStop(0, location.palette.waterTop);
  gradient.addColorStop(1, location.palette.waterBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, horizon, w, waterHeight);

  const sunX = w * 0.76;
  for (let index = 0; index < 26; index += 1) {
    const p = index / 25;
    const y = horizon + Math.pow(p, 1.35) * waterHeight * 0.7;
    const shimmer = 0.55 + 0.45 * Math.sin(scene.time * 2.1 + index * 1.9);
    const width = (10 + p * 62) * shimmer;
    ctx.fillStyle = `rgba(255, 244, 198, ${0.16 * (1 - p * 0.55)})`;
    const offsetX = Math.sin(scene.time * 1.3 + index * 2.2) * 16 * p;
    ctx.fillRect(sunX - width / 2 + offsetX, y, width, 1.6 + p * 2.2);
  }
}

function drawWaterOverlay(ctx: CanvasRenderingContext2D, scene: Scene, subtle: boolean) {
  const { w } = scene.dims;
  const horizon = scene.horizon;
  const bottom = scene.shoreTop;
  if (bottom <= horizon) {
    return;
  }

  const lines = subtle ? 9 : 15;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, w, bottom - horizon);
  ctx.clip();

  for (let index = 0; index < lines; index += 1) {
    const p = index / Math.max(1, lines - 1);
    const y = horizon + Math.pow(p, 1.7) * (bottom - horizon);
    const amplitude = 0.8 + p * 4.5;
    const alpha = subtle ? 0.03 + p * 0.05 : 0.05 + p * 0.1;
    ctx.strokeStyle = `rgba(236, 252, 255, ${alpha})`;
    ctx.lineWidth = 0.7 + p * 1.5;
    ctx.beginPath();
    let first = true;
    for (let x = -10; x <= w + 10; x += 16) {
      const wave = Math.sin(x * 0.012 + scene.time * (0.8 + p * 0.9) + index * 1.7) * amplitude;
      if (first) {
        ctx.moveTo(x, y + wave);
        first = false;
      } else {
        ctx.lineTo(x, y + wave);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawRipples(ctx: CanvasRenderingContext2D, scene: Scene) {
  for (const ripple of scene.ripples) {
    const progress = clamp(ripple.age / ripple.life, 0, 1);
    const radius = 3 + ripple.radius * easeOutCubic(progress);
    ctx.strokeStyle = `rgba(244, 255, 255, ${0.45 * (1 - progress)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ripple.x, ripple.y, radius, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShore(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w, h } = scene.dims;
  const top = scene.shoreTop;
  const edge = (x: number) => top + Math.sin(x * 0.009) * 9 + Math.sin(x * 0.026 + 1.4) * 6;

  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, edge(0));
  for (let x = 0; x <= w; x += 18) {
    ctx.lineTo(x, edge(x));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, top, 0, h);
  gradient.addColorStop(0, location.palette.shore);
  gradient.addColorStop(1, location.palette.shoreDark);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.strokeStyle = 'rgba(240, 255, 250, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 18) {
    if (x === 0) {
      ctx.moveTo(x, edge(x));
    } else {
      ctx.lineTo(x, edge(x));
    }
  }
  ctx.stroke();

  for (let x = 6; x < w; x += 11) {
    const baseY = edge(x) + 3;
    const height = 7 + ((x * 7) % 15);
    const sway = Math.sin(scene.time * 1.7 + x * 0.06) * 2.4;
    ctx.strokeStyle = 'rgba(56, 110, 58, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.5, baseY - height * 0.6, x + sway, baseY - height);
    ctx.stroke();
  }

  for (let x = 40; x < w; x += 97) {
    const y = edge(x) + 16 + ((x * 13) % 10);
    ctx.fillStyle = 'rgba(255, 245, 240, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawReeds(ctx, scene, w * 0.045, 1);
  drawReeds(ctx, scene, w * 0.955, -1);
}

function drawReeds(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  baseX: number,
  direction: number,
) {
  const { h } = scene.dims;
  const baseY = h * 1.01;

  for (let index = 0; index < 8; index += 1) {
    const offset = index * 13 * direction;
    const height = 110 + ((index * 37) % 70);
    const sway = Math.sin(scene.time * 1.1 + index * 1.6 + direction) * (7 + index);
    const startX = baseX + offset;
    const tipX = startX + direction * 10 + sway;
    const tipY = baseY - height;

    ctx.strokeStyle = index % 2 === 0 ? '#3c6b3d' : '#4d7d45';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    ctx.quadraticCurveTo(
      startX + direction * 4 + sway * 0.4,
      baseY - height * 0.55,
      tipX,
      tipY,
    );
    ctx.stroke();

    if (index % 3 === 0) {
      ctx.save();
      ctx.translate(tipX, tipY + 8);
      ctx.rotate(direction * 0.16 + sway * 0.01);
      ctx.fillStyle = '#7a4a2b';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * Рисует PNG удочки, совмещая кончик картинки с кончиком удилища в сцене,
 * а рукоять — с точкой за нижним правым краем экрана. В отличие от нарезки
 * горизонтальной текстуры, этот способ работает с диагональным артом:
 * удилище масштабируется и поворачивается вслед за вываживанием.
 */
function drawRodSprite(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  base: Vec,
  tip: Vec,
  anchors: RodSpriteAnchors,
) {
  const imageWidth = image.naturalWidth || image.width;
  const imageHeight = image.naturalHeight || image.height;
  if (!imageWidth || !imageHeight) {
    return;
  }
  const tipX = anchors.tip.x * imageWidth;
  const tipY = anchors.tip.y * imageHeight;
  const buttX = anchors.butt.x * imageWidth;
  const buttY = anchors.butt.y * imageHeight;
  const imageLength = Math.hypot(buttX - tipX, buttY - tipY);
  const sceneLength = Math.hypot(base.x - tip.x, base.y - tip.y);
  if (imageLength < 0.01 || sceneLength < 0.01) {
    return;
  }
  const scale = sceneLength / imageLength;
  const angle =
    Math.atan2(base.y - tip.y, base.x - tip.x) - Math.atan2(buttY - tipY, buttX - tipX);

  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.drawImage(image, -tipX, -tipY);
  ctx.restore();
}

function drawRod(ctx: CanvasRenderingContext2D, scene: Scene) {
  const base = rodBase(scene);
  const tip = scene.rodTip;
  const ctrl = scene.rodCtrl;

  const rodId = useGameStore.getState().equipment.rodId;
  const rodImage = getImage(ROD_IMAGES[rodId]);
  if (rodImage) {
    drawRodSprite(ctx, rodImage, base, tip, ROD_SPRITE_ANCHORS[rodId]);
    return;
  }

  ctx.save();
  ctx.lineCap = 'round';

  // Вся фурнитура (узлы, кольца, катушка, блики) едет по изогнутой кривой.
  const along = (t: number): Vec => quadraticPoint(base, ctrl, tip, t);
  const drawShaft = (stops: Array<[number, string]>, width: number) => {
    const gradient = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
    for (const [offset, color] of stops) {
      gradient.addColorStop(offset, color);
    }
    ctx.strokeStyle = gradient;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
    ctx.stroke();
  };
  const drawPerp = (t: number, half: number, style: string, width: number) => {
    const p = along(t);
    const next = along(Math.min(1, t + 0.02));
    const prev = along(Math.max(0, t - 0.02));
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * half, p.y + ny * half);
    ctx.lineTo(p.x - nx * half, p.y - ny * half);
    ctx.stroke();
  };
  const drawGuide = (t: number, radius: number, style: string, width: number) => {
    const p = along(t);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  };

  if (rodId === 'bamboo') {
    drawShaft(
      [
        [0, '#b98a3f'],
        [0.5, '#d3ad62'],
        [1, '#e7d28f'],
      ],
      10,
    );
    // Узлы бамбука
    for (let index = 1; index <= 4; index += 1) {
      drawPerp(index / 5, 5.2, 'rgba(94, 66, 32, 0.85)', 2);
    }
    ctx.fillStyle = '#fff3d1';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (rodId === 'carbon') {
    drawShaft(
      [
        [0, '#1a1d22'],
        [0.45, '#3a4148'],
        [1, '#12151a'],
      ],
      6,
    );
    // Блик
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y - 3, tip.x, tip.y);
    ctx.stroke();
    // Пропускные кольца
    for (let index = 1; index <= 5; index += 1) {
      drawGuide(index / 6, 2.4, '#7f8a94', 1.2);
    }
    // Катушка
    const reelPoint = along(0.42);
    ctx.fillStyle = '#0b0d10';
    ctx.beginPath();
    ctx.arc(reelPoint.x, reelPoint.y + 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a6670';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(reelPoint.x, reelPoint.y + 6, 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ec';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawShaft(
      [
        [0, '#0e1420'],
        [0.5, '#23406e'],
        [1, '#0b0f1a'],
      ],
      8,
    );
    // Красные акценты
    for (let index = 1; index <= 2; index += 1) {
      drawPerp(index / 3, 4.5, 'rgba(239, 68, 68, 0.9)', 2.4);
    }
    // Блик
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.3)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y - 2, tip.x, tip.y);
    ctx.stroke();
    // Золотая катушка
    const reelPoint = along(0.4);
    ctx.fillStyle = '#b8860b';
    ctx.beginPath();
    ctx.arc(reelPoint.x, reelPoint.y + 7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(reelPoint.x, reelPoint.y + 7, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLine(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase === 'idle') {
    return;
  }
  const start = scene.rodTip;
  const end = bobberPosition(scene);
  // У поплавка леска стыкуется с кончиком антенны, у блесны — уходит в воду.
  const lineEnd = isSpinnerCast(scene)
    ? { x: end.x, y: end.y + 1 }
    : { x: end.x, y: end.y - BOBBER_TOP_OFFSET };
  const distance = Math.hypot(lineEnd.x - start.x, lineEnd.y - start.y);
  let sag = Math.min(72, 16 + distance * 0.1);
  if (scene.phase === 'reeling' || scene.phase === 'spinning') {
    sag *= scene.holding ? 0.22 : 0.5;
  }
  if (scene.phase === 'casting') {
    sag = 6;
  }
  const midX = (start.x + lineEnd.x) / 2;
  const midY = (start.y + lineEnd.y) / 2 + sag;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(22, 50, 60, 0.24)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(start.x + 1, start.y + 2);
  ctx.quadraticCurveTo(midX, midY + 2, lineEnd.x, lineEnd.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(midX, midY, lineEnd.x, lineEnd.y);
  ctx.stroke();

  // При критическом натяжении леска «гудит»: красная вибрация вдоль нити.
  if (scene.phase === 'reeling' && scene.hook && scene.hook.fight.tension > 90) {
    const buzz = Math.sin(scene.time * 60) * 1.5;
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(start.x + buzz, start.y - buzz);
    ctx.quadraticCurveTo(midX - buzz, midY, lineEnd.x + buzz, lineEnd.y - buzz);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFishShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  rotation: number,
  scale: number,
  wiggle: number,
  flip = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation + Math.sin(wiggle) * 0.14);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-18, -8);
  ctx.lineTo(-18, 8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-3, -5);
  ctx.lineTo(3, -11);
  ctx.lineTo(7, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(6, -1.6, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFishSprite(
  ctx: CanvasRenderingContext2D,
  fish: Fish,
  x: number,
  y: number,
  rotation: number,
  scale: number,
  wiggle: number,
  flip = false,
) {
  const image = getImage(FISH_IMAGES[fish.id]);
  if (!image) {
    drawFishShape(ctx, x, y, fish.color, rotation, scale, wiggle, flip);
    return;
  }
  // Иконки рыб идут с прозрачными полями вокруг, поэтому рисуем их крупнее,
  // чтобы сама рыба получалась того же размера, что и процедурная.
  const height = 32 * scale;
  const width = ((image.naturalWidth || image.width) / (image.naturalHeight || image.height)) * height;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation + Math.sin(wiggle) * 0.12);
  if (flip) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function drawUnderwaterFish(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase !== 'reeling' || !scene.hook) {
    return;
  }
  const bobber = bobberPosition(scene);
  const dirX = scene.holdPoint.x - scene.rodTip.x;
  const dirY = scene.holdPoint.y - scene.rodTip.y;
  const length = Math.hypot(dirX, dirY) || 1;
  const distance = 20 + (1 - scene.hook.fight.progress) * 78;
  const fishX = bobber.x + (dirX / length) * distance;
  const fishY = Math.max(scene.horizon + 18, bobber.y + (dirY / length) * distance);

  ctx.save();
  ctx.globalAlpha = 0.42;
  // Спрайт не поворачиваем по направлению лески — иначе рыба встаёт вверх ногами.
  drawFishSprite(ctx, scene.hook.fish, fishX, fishY, -0.12, 1.05, scene.time * 9);
  ctx.restore();
}

/**
 * Блесна вместо поплавка: у спиннинга видна только точка входа лески в воду
 * и маленький серебристый лепесток, который дрожит при подмотке.
 */
function drawSpinnerLure(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase === 'idle') {
    return;
  }
  const base = bobberPosition(scene);
  const moving = scene.phase === 'spinning' && scene.holding;
  const wobble = moving ? Math.sin(scene.time * 18) : Math.sin(scene.time * 3.2);
  const x = base.x + (moving ? Math.sin(scene.time * 11) * 2.2 : 0);
  const y = base.y + (moving ? Math.cos(scene.time * 13) * 1.2 : Math.sin(scene.time * 2.4) * 0.8);

  ctx.save();
  // Точка входа лески в воду.
  ctx.fillStyle = 'rgba(10, 40, 50, 0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y, 2.6, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Лепесток блесны с бликом.
  ctx.translate(x, y - 1);
  ctx.rotate(wobble * 0.5);
  ctx.fillStyle = 'rgba(226, 236, 242, 0.9)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.4, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-0.8, -0.5, 1.1, 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (moving) {
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x - 6, y + 2, 10, 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFloat(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase === 'idle') {
    return;
  }
  const base = bobberPosition(scene);
  let dip = 0;
  let sway = 0;

  if (scene.phase === 'waiting') {
    dip = Math.sin(scene.time * 2.1) * 1.6;
    sway = Math.sin(scene.time * 1.3) * 1.2;
  } else if (scene.phase === 'biting') {
    const biteProgress = 1 - scene.biteLeft / scene.biteWindow;
    const shake = scene.overmatched ? 1.8 : 1;
    dip = biteProgress * 11 + Math.sin(scene.time * 22) * 2.6 * (0.4 + biteProgress) * shake;
    sway = Math.sin(scene.time * 17) * 2 * shake;
  } else if (scene.phase === 'reeling') {
    const fight = scene.hook?.fight;
    if (fight?.runPhase === 'telegraph') {
      // Тизер: поплавок предупреждающе дрожит.
      dip = Math.sin(scene.time * 30) * 3;
      sway = Math.sin(scene.time * 26) * 1.6;
    } else if (fight?.runPhase === 'run') {
      // Рывок: глубокое погружение поплавка.
      dip = 9 + Math.sin(scene.time * 18) * 2.4;
      sway = Math.sin(scene.time * 14) * 2.2;
    } else {
      dip = scene.holding ? Math.sin(scene.time * 24) * 1.8 : Math.sin(scene.time * 3);
      sway = scene.holding ? Math.sin(scene.time * 21) * 2.4 : 0;
    }
  }

  const x = base.x + sway;
  const y = base.y + dip;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 40, 50, 0.18)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 5, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const bobberImage = getImage(BOBBER_IMAGE);
  if (bobberImage) {
    const height = BOBBER_HEIGHT;
    const width =
      ((bobberImage.naturalWidth || bobberImage.width) /
        (bobberImage.naturalHeight || bobberImage.height)) *
      height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway * 0.03);
    // Якорь — ватерлиния: поплавок сидит на воде, антенна торчит над ней.
    ctx.drawImage(
      bobberImage,
      -BOBBER_ANCHOR.x * width,
      -BOBBER_ANCHOR.y * height,
      width,
      height,
    );
    ctx.restore();
  } else {
    ctx.strokeStyle = '#ff4d3d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 17);
    ctx.lineTo(x, y - 4);
    ctx.stroke();

    ctx.fillStyle = '#ff5a4a';
    ctx.beginPath();
    ctx.arc(x, y, 7, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8f4e9';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(90, 40, 30, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(x - 2.4, y - 2.6, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  if (scene.phase === 'biting') {
    const bubbleY = y - 36 - Math.sin(scene.time * 9) * 3;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, bubbleY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', x, bubbleY + 1);
  }

  // Критическое натяжение: красная пульсация вокруг поплавка.
  if (scene.phase === 'reeling' && scene.hook && scene.hook.fight.tension > 90) {
    const pulse = 0.5 + Math.sin(scene.time * 20) * 0.5;
    ctx.fillStyle = `rgba(255, 60, 50, ${0.2 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + pulse * 4, 7 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCaughtFish(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase !== 'caught' || !scene.caught) {
    return;
  }
  const progress = clamp(scene.caught.age / CAUGHT_DURATION, 0, 1);
  const bobber = bobberPosition(scene);
  const x = bobber.x + progress * 46;
  const y = bobber.y - Math.sin(Math.PI * Math.min(progress * 1.15, 1)) * 96;

  ctx.save();
  ctx.globalAlpha = progress > 0.85 ? Math.max(0, (1 - progress) / 0.15) : 1;
  // Иконка нарисована головой влево — отражаем, чтобы рыба летела головой вперёд.
  drawFishSprite(ctx, scene.caught.fish, x, y, -0.55 + progress * 0.3, 1.7, scene.time * 12, true);
  ctx.restore();
}

/** Переводит точку канваса в координаты фоновой картинки с учётом cover-масштаба. */
function screenToImageUv(scene: Scene, point: Vec): Vec | null {
  const location = LOCATIONS_BY_ID[scene.locationId];
  const image = location.visual.background ? getImage(location.visual.background) : null;
  if (!image) {
    return null;
  }
  const imageWidth = image.naturalWidth || image.width;
  const imageHeight = image.naturalHeight || image.height;
  if (!imageWidth || !imageHeight) {
    return null;
  }
  const scale = Math.max(scene.dims.w / imageWidth, scene.dims.h / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  const offsetX = (scene.dims.w - drawWidth) / 2;
  const offsetY = (scene.dims.h - drawHeight) / 2;
  return { x: (point.x - offsetX) / drawWidth, y: (point.y - offsetY) / drawHeight };
}

/** Классический ray-casting: лежит ли точка внутри полигона. */
function pointInPolygon(point: Vec, polygon: Array<[number, number]>): boolean {
  let inside = false;
  for (
    let index = 0, previous = polygon.length - 1;
    index < polygon.length;
    previous = index, index += 1
  ) {
    const [xi, yi] = polygon[index];
    const [xj, yj] = polygon[previous];
    const crosses = yi > point.y !== yj > point.y;
    if (crosses && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Запрещён ли заброс в точку (лодка и другие зоны из конфига локации). */
function isCastBlocked(scene: Scene, point: Vec): boolean {
  const areas = LOCATIONS_BY_ID[scene.locationId].visual.blockedAreas;
  if (!areas || areas.length === 0) {
    return false;
  }
  const uv = screenToImageUv(scene, point);
  if (!uv) {
    return false;
  }
  return areas.some((polygon) => pointInPolygon(uv, polygon));
}

export default function FishingCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ui, setUi] = useState<UiState>({
    phase: 'idle',
    tension: 0,
    progress: 0,
    holding: false,
    toast: null,
    bite: null,
    run: null,
    stamina: 100,
    hint: null,
    timeOfDay: 'day',
    weather: 'clear',
  });
  const equippedBaitId = useGameStore((state) => state.equipment.baitId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    const scene = createScene();
    let raf = 0;
    let lastFrame = performance.now();
    let lastEmit = 0;
    let lastKey = '';
    let lastPhaseKey = '';

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.dims = { w: width, h: height };
      const location = LOCATIONS_BY_ID[useGameStore.getState().currentLocation];
      scene.horizon = height * (location.visual.horizonRatio ?? HORIZON_RATIO);
      scene.shoreTop = height * (location.visual.shoreRatio ?? SHORE_RATIO);
      // Геометрию удилища пересчитает updateRod на ближайшем кадре.
      scene.rodBend = 0;
      resetFloat(scene);
    };

    const emitUi = () => {
      const toast = scene.toast;
      const bite = scene.biteFlash?.name ?? null;
      const fight = scene.hook?.fight;
      const tension = Math.round(fight?.tension ?? 0);
      const progress = Math.round(
        (scene.phase === 'spinning' ? scene.spinProgress : fight?.progress ?? 0) * 100,
      );
      const run: UiState['run'] =
        fight?.runPhase === 'run' ? 'run' : fight?.runPhase === 'telegraph' ? 'telegraph' : null;
      const stamina = Math.round((fight?.stamina ?? 1) * 100);
      const hint =
        run === 'run'
          ? 'Рывок! Отпустите леску!'
          : run === 'telegraph'
            ? 'Готовьтесь — рывок!'
            : scene.phase === 'reeling'
              ? scene.holding
                ? 'Тяните, но не порвите леску!'
                : 'Удерживайте ЛКМ или пробел, чтобы тянуть'
              : null;
      const env = environmentOf(scene);
      const key = `${scene.phase}|${scene.holding}|${tension}|${progress}|${run ?? ''}|${stamina}|${toast?.text ?? ''}|${toast?.kind ?? ''}|${bite ?? ''}|${env.period}|${env.weather}`;
      if (key === lastKey) {
        return;
      }
      lastKey = key;
      setUi({
        phase: scene.phase,
        tension,
        progress,
        holding: scene.holding,
        toast: toast ? { text: toast.text, kind: toast.kind } : null,
        bite,
        run,
        stamina,
        hint,
        timeOfDay: env.period,
        weather: env.weather,
      });
    };

    const frame = (now: number) => {
      const dt = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;
      update(scene, dt);
      drawScene(context, scene);

      const phaseKey = `${scene.phase}|${scene.holding}|${scene.hook?.fight.runPhase ?? ''}|${scene.toast?.text ?? ''}|${scene.toast?.kind ?? ''}|${scene.biteFlash?.name ?? ''}`;
      if (phaseKey !== lastPhaseKey) {
        lastPhaseKey = phaseKey;
        lastEmit = scene.time;
        emitUi();
      } else if (scene.time - lastEmit > 0.06) {
        lastEmit = scene.time;
        emitUi();
      }

      raf = requestAnimationFrame(frame);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }
      if (scene.phase === 'biting') {
        hookFish(scene);
        return;
      }
      if (scene.phase === 'reeling' || scene.phase === 'spinning') {
        scene.holding = true;
        return;
      }
      if (scene.phase !== 'idle') {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const waterTop = scene.horizon + 10;
      if (y < waterTop) {
        return;
      }

      const store = useGameStore.getState();
      const bait = BAITS_BY_ID[store.equipment.baitId];
      const target = {
        x: clamp(x, 50, scene.dims.w - 50),
        y: clamp(y, waterTop + 26, scene.shoreTop - 30),
      };

      // В лодку забрасывать нельзя — и наживку на такой клик не тратим.
      if (isCastBlocked(scene, target)) {
        showToast(scene, 'Там лодка — забросьте в воду рядом.', 'warn', 2.6);
        return;
      }

      if (bait.reusable) {
        if ((store.baitStock[bait.id] ?? 0) <= 0) {
          showToast(
            scene,
            `${bait.name}: приманка закончилась. Купите в магазине или смените приманку.`,
            'warn',
            3.4,
          );
          return;
        }
      } else if (!store.consumeBait()) {
        showToast(
          scene,
          `${bait.name}: наживка закончилась. Купите в магазине или смените наживку.`,
          'warn',
          3.4,
        );
        return;
      }
      playSfx('cast');

      scene.baitId = bait.id;
      scene.castFrom = { ...scene.rodTip };
      scene.castTarget = target;
      scene.float = { ...scene.rodTip };
      scene.castT = 0;
      scene.pending = null;
      scene.hook = null;
      scene.caught = null;
      scene.toast = null;
      scene.phase = 'casting';
    };

    const onPointerUp = () => {
      scene.holding = false;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (scene.phase === 'biting') {
        hookFish(scene);
      } else if (scene.phase === 'reeling' || scene.phase === 'spinning') {
        scene.holding = true;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        scene.holding = false;
      }
    };

    preloadImages([
      BOBBER_IMAGE,
      ...Object.values(FISH_IMAGES),
      ...Object.values(ROD_IMAGES),
      ...Object.values(LOCATIONS_BY_ID).flatMap((location) => [
        location.visual.background,
        location.visual.foreground,
      ]),
    ]);
    startLocationMusic(useGameStore.getState().currentLocation);
    resize();
    window.addEventListener('resize', resize);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    raf = requestAnimationFrame(frame);

    return () => {
      useGameStore.getState().syncPlayTime(scene.clock);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      stopLocationMusic();
    };
  }, []);

  const tensionColor =
    ui.tension >= 85 ? 'bg-red-500' : ui.tension >= 65 ? 'bg-amber-400' : 'bg-emerald-400';
  const tensionText =
    ui.tension >= 85 ? 'text-red-400' : ui.tension >= 65 ? 'text-amber-300' : 'text-emerald-300';

  return (
    <section className="absolute inset-0 overflow-hidden bg-slate-900">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />

      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
        <div className="rounded-full border border-white/15 bg-slate-950/50 px-3 py-1 text-[11px] font-semibold text-white/75 shadow-lg backdrop-blur-md">
          {TIME_EMOJI[ui.timeOfDay]} {TIME_LABEL[ui.timeOfDay]} · {WEATHER_EMOJI[ui.weather]}{' '}
          {WEATHER_LABEL[ui.weather]}
        </div>
      </div>

      {ui.phase === 'biting' || ui.bite ? (
        <div className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex justify-center">
          <div className="animate-bite rounded-2xl border border-amber-200/60 bg-amber-400/95 px-6 py-3 text-center shadow-2xl shadow-amber-500/40">
            <p className="text-2xl font-black tracking-wide text-amber-950 drop-shadow-sm">
              {ui.phase === 'biting' ? 'Подсекай!' : 'Клюнуло!'}
            </p>
            <p className="text-xs font-semibold text-amber-900/80">
              {ui.phase === 'biting'
                ? 'клик по воде или пробел'
                : `${ui.bite} на крючке — вываживайте!`}
            </p>
          </div>
        </div>
      ) : null}

      {ui.run ? (
        <div className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex justify-center">
          <div className="animate-bite rounded-2xl border border-red-300/60 bg-red-500/95 px-6 py-3 text-center shadow-2xl shadow-red-500/40">
            <p className="text-2xl font-black tracking-wide text-red-50 drop-shadow-sm">
              {ui.run === 'telegraph' ? 'Готовьтесь…' : 'Рывок!'}
            </p>
            <p className="text-xs font-semibold text-red-100/90">Отпустите леску!</p>
          </div>
        </div>
      ) : null}

      {ui.phase === 'reeling' ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950/60 px-5 py-4 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/55">
              <span>Натяжение лески</span>
              <span className={`tabular-nums ${tensionText}`}>{ui.tension}%</span>
            </div>
            <div className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="absolute inset-y-0 left-[45%] w-[40%] bg-emerald-400/25" />
              <div
                className={`h-full rounded-full transition-[width] duration-75 ${tensionColor}`}
                style={{ width: `${ui.tension}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/55">
              <span>Вываживание</span>
              <span className="tabular-nums text-sky-300">{ui.progress}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${ui.progress}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/55">
              <span>Силы рыбы</span>
              <span className="tabular-nums text-amber-300">{ui.stamina}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-amber-400 transition-[width] duration-150"
                style={{ width: `${ui.stamina}%` }}
              />
            </div>
            <p className="mt-3 text-center text-[11px] text-white/55">{ui.hint}</p>
          </div>
        </div>
      ) : null}

      {ui.phase === 'spinning' ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950/60 px-5 py-4 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/55">
              <span>Подмотка блесны</span>
              <span className="tabular-nums text-sky-300">{ui.progress}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${ui.progress}%` }}
              />
            </div>
            <p className="mt-3 text-center text-[11px] text-white/55">
              {ui.holding
                ? 'Подматывайте — поклёвка может случиться в любой момент!'
                : 'Удерживайте ЛКМ или пробел, чтобы подматывать блесну'}
            </p>
          </div>
        </div>
      ) : null}

      {(ui.phase === 'idle' || ui.phase === 'waiting') && !ui.toast ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div className="rounded-full border border-white/10 bg-slate-950/45 px-5 py-2 text-sm text-white/80 backdrop-blur-md">
            {ui.phase === 'idle'
              ? equippedBaitId === 'spinner'
                ? 'Кликните по воде, чтобы забросить блесну'
                : 'Кликните по воде, чтобы забросить поплавок'
              : 'Ждём поклёвку…'}
          </div>
        </div>
      ) : null}

      {ui.toast ? (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
          <div
            className={`animate-pop-in rounded-xl border px-4 py-2 text-sm font-medium shadow-lg backdrop-blur-md ${
              ui.toast.kind === 'good'
                ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                : 'border-amber-300/40 bg-amber-500/20 text-amber-100'
            }`}
          >
            {ui.toast.text}
          </div>
        </div>
      ) : null}
    </section>
  );
}
