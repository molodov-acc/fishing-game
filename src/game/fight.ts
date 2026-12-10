import { FIGHT } from '../data/fightConfig';

export type HookQuality = 'perfect' | 'good' | 'late';

/** Числовые характеристики снасти, которые влияют на математику вываживания. */
export interface FightGear {
  /** Мощность: выше — медленнее растёт натяжение. */
  power: number;
  /** Передаточное число катушки: выше — быстрее подмотка. */
  ratio: number;
  /** Нагрузка фрикциона: ниже — сильнее сглаживает натяжение. */
  drag: number;
  /** Амортизация лески: выше — лучше гасит рывок. */
  stretch: number;
  /** Удержание крючка: выше — надёжнее держит и меньше сход по слабине. */
  grip: number;
}

/** Минимальный контракт рыбы, нужный бою (совместим с доменным типом Fish). */
export interface FightFish {
  resistance: number;
  minWeight: number;
  maxWeight: number;
}

export interface FightState {
  tension: number;
  progress: number;
  /** Запас сил рыбы, 1 → 0: усталая рыба подтягивается быстрее. */
  stamina: number;
  /** Эффективное сопротивление с учётом веса. */
  rEff: number;
  /** Вес, нормированный внутри видового диапазона 0..1. */
  normWeight: number;
  time: number;
  seed: number;
  runPhase: 'idle' | 'telegraph' | 'run';
  runLeft: number;
  nextRunIn: number;
  slackTime: number;
  quality: HookQuality;
}

/** Событие, завершающее вываживание (null — бой продолжается). */
export type FightEvent = 'snap' | 'escape' | 'slack' | 'land' | null;

type Random = () => number;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Эффективное сопротивление рыбы с учётом её веса внутри видового диапазона. */
export function effectiveResistance(fish: FightFish, weight: number): number {
  const span = Math.max(fish.maxWeight - fish.minWeight, 0.001);
  const normWeight = clamp((weight - fish.minWeight) / span, 0, 1);
  return fish.resistance * (FIGHT.weightFactor.base + normWeight * FIGHT.weightFactor.span);
}

export function createFightState(
  fish: FightFish,
  weight: number,
  quality: HookQuality,
  random: Random = Math.random,
): FightState {
  const span = Math.max(fish.maxWeight - fish.minWeight, 0.001);
  const normWeight = clamp((weight - fish.minWeight) / span, 0, 1);
  const [tension, progress] = FIGHT.start[quality];
  return {
    tension,
    progress,
    stamina: 1,
    rEff: effectiveResistance(fish, weight),
    normWeight,
    time: 0,
    seed: random() * 10,
    runPhase: 'idle',
    runLeft: 0,
    nextRunIn: FIGHT.run.intervalBase + random() * FIGHT.run.intervalWeight,
    slackTime: 0,
    quality,
  };
}

export function stepFight(
  state: FightState,
  dt: number,
  holding: boolean,
  gear: FightGear,
  random: Random = Math.random,
): FightEvent {
  state.time += dt;

  // Планирование рывков: ожидание → телеграф (предупреждение) → сам рывок.
  if (state.runPhase === 'idle') {
    state.nextRunIn -= dt;
    if (state.nextRunIn <= 0) {
      state.runPhase = 'telegraph';
      state.runLeft = FIGHT.run.telegraph;
    }
  } else if (state.runPhase === 'telegraph') {
    state.runLeft -= dt;
    if (state.runLeft <= 0) {
      state.runPhase = 'run';
      state.runLeft = FIGHT.run.durationBase + random() * FIGHT.run.durationWeight;
    }
  } else {
    state.runLeft -= dt;
    if (state.runLeft <= 0) {
      state.runPhase = 'idle';
      state.nextRunIn =
        FIGHT.run.intervalBase +
        random() * FIGHT.run.intervalWeight +
        (random() - 0.5) * FIGHT.run.jitter;
    }
  }

  const inRun = state.runPhase === 'run';

  // Зона натяжения влияет на скорость подмотки: 45–85% — оптимальная «зелёная» зона.
  const zoneMul =
    state.tension < 30
      ? FIGHT.zone.rest
      : state.tension < 45
        ? FIGHT.zone.weak
        : state.tension < 85
          ? FIGHT.zone.green
          : FIGHT.zone.high;

  // Натяжение.
  if (holding) {
    const wobble = 1 + Math.sin(state.time * 5.4 + state.seed) * FIGHT.tension.wobble;
    let growth = (FIGHT.tension.base + state.rEff * FIGHT.tension.perResistance) * wobble;
    growth /= gear.power * gear.drag;
    if (inRun) {
      // Рывок резко натягивает леску; амортизация (stretch) гасит этот бросок.
      growth *= FIGHT.run.tensionMul / gear.stretch;
    }
    // «Пощада» выше 90%: натяжение растёт медленнее, давая шанс отпустить.
    if (state.tension > FIGHT.tension.mercyAbove) {
      growth *= FIGHT.tension.mercyMul;
    }
    state.tension += growth * dt;
  } else {
    state.tension -= FIGHT.tension.release * dt;
  }
  state.tension = clamp(state.tension, 0, 100);

  // Прогресс: усталая рыба (низкая stamina) подтягивается быстрее.
  const staminaBoost = 1 + FIGHT.progress.staminaBoost * (1 - state.stamina);
  if (holding) {
    let gain = (FIGHT.progress.base / state.rEff) * gear.ratio * gear.grip * zoneMul * staminaBoost;
    if (inRun) {
      gain *= FIGHT.run.progressMul;
    }
    state.progress += gain * dt;
    state.stamina = Math.max(0, state.stamina - FIGHT.progress.staminaDecay * dt);
  } else {
    state.progress -=
      (FIGHT.progress.releaseBase + state.rEff * FIGHT.progress.releasePerResistance) * dt;
  }

  // Слабина: провисшая леска даёт рыбе сойти с крючка.
  if (state.tension < FIGHT.slack.threshold) {
    state.slackTime += dt;
  } else {
    state.slackTime = 0;
  }

  if (state.tension >= 100) {
    return 'snap';
  }
  if (state.slackTime > FIGHT.slack.grace && random() < (FIGHT.slack.escapePerSec * dt) / gear.grip) {
    return 'slack';
  }
  if (state.progress <= 0) {
    return 'escape';
  }
  if (state.progress >= 1) {
    return 'land';
  }
  return null;
}
