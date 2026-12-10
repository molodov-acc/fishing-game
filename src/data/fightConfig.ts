/** Числовые константы вываживания. Весь баланс боя правится только здесь. */
export const FIGHT = {
  /** Стартовое натяжение (0..100) и прогресс (0..1) по качеству подсечки. */
  start: {
    perfect: [18, 0.4],
    good: [24, 0.32],
    late: [32, 0.26],
  },
  tension: {
    base: 22,
    perResistance: 18,
    /** Скорость сброса натяжения при отпущенной леске, %/с. */
    release: 50,
    /** Выше этого порога натяжение растёт медленнее («пощада»). */
    mercyAbove: 90,
    mercyMul: 0.85,
    wobble: 0.12,
  },
  progress: {
    base: 0.32,
    releaseBase: 0.01,
    releasePerResistance: 0.012,
    staminaDecay: 0.07,
    staminaBoost: 0.45,
  },
  /** Множитель скорости подмотки по зонам натяжения: <30 / 30–45 / 45–85 / >85. */
  zone: { rest: 0.5, weak: 0.85, green: 1.5, high: 1.1 },
  run: {
    intervalBase: 2.2,
    intervalWeight: 0.8,
    jitter: 0.4,
    telegraph: 0.65,
    durationBase: 0.6,
    durationWeight: 0.4,
    tensionMul: 2.0,
    progressMul: 0.25,
  },
  slack: { threshold: 15, grace: 1.2, escapePerSec: 0.18 },
  hookWindow: { base: 0.3, lateFrom: 0.8 },
  weightFactor: { base: 0.65, span: 0.7 },
} as const;
