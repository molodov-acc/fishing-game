import { LOCATIONS_BY_ID } from '../data/locations';
import { useGameStore } from '../store/useGameStore';
import type { LocationId } from '../types/game';
import { audioOutput } from './sfx';

/**
 * Фоновая музыка локаций.
 *
 * Если в `locations.json` у локации указан путь `music` — играет зацикленный файл.
 * Иначе включается процедурная тема из `THEMES`: медленные пады, редкие «капли»
 * мелодии и тихий водяной шум. Темы отличаются ладом, темпом и тембром, поэтому
 * каждое озеро звучит по-своему. Всё синтезируется через Web Audio API — файлов
 * и лишних зависимостей не требуется.
 */

interface MusicTheme {
  /** Длительность одной доли, секунды. */
  beat: number;
  /** Сколько долей в одной фразе (аккорд + мелодия). */
  phraseBeats: number;
  /** Корневая нота, Гц. */
  root: number;
  /** Лад: полутоны от корня. */
  scale: number[];
  /** Последовательность аккордов: полутоны от корня. */
  progression: number[];
  /** Тембры пада и мелодии. */
  padWave: OscillatorType;
  leadWave: OscillatorType;
  /** Ступени лада (индексы в `scale`), из которых собирается аккорд пада. */
  chordDegrees: [number, number, number];
  /** Шанс ноты мелодии на каждую долю. */
  melodyChance: number;
  /** Уровень «водяного» шума. */
  noiseLevel: number;
}

const THEMES: Record<string, MusicTheme> = {
  // Тёплый мажорный пентатоник — уютный деревенский пруд.
  villagePond: {
    beat: 0.9,
    phraseBeats: 8,
    root: 261.63,
    scale: [0, 2, 4, 7, 9],
    progression: [0, 5, 3, 4],
    padWave: 'sine',
    leadWave: 'triangle',
    chordDegrees: [0, 2, 4],
    melodyChance: 0.34,
    noiseLevel: 0.05,
  },
  // Дорийский минор — тихое лесное озеро.
  forestLake: {
    beat: 1.05,
    phraseBeats: 8,
    root: 220,
    scale: [0, 2, 3, 5, 7, 9, 10],
    progression: [0, 3, 5, 4],
    padWave: 'sine',
    leadWave: 'sine',
    chordDegrees: [0, 2, 4],
    melodyChance: 0.28,
    noiseLevel: 0.07,
  },
  // Разреженный лидийский лад — глухое озеро и старая лодка.
  wildLake: {
    beat: 1.25,
    phraseBeats: 8,
    root: 174.61,
    scale: [0, 2, 4, 6, 7, 9, 11],
    progression: [0, 4, 2, 5],
    padWave: 'triangle',
    leadWave: 'sine',
    chordDegrees: [0, 2, 4],
    melodyChance: 0.22,
    noiseLevel: 0.04,
  },
};

const FALLBACK_THEME = THEMES.villagePond;
const MUSIC_LEVEL = 0.9;
const FADE_SECONDS = 0.7;

interface ActiveMusic {
  locationId: LocationId;
  gain: GainNode;
  nodes: Set<AudioScheduledSourceNode>;
  timer: number | null;
  chordIndex: number;
}

const fileCache = new Map<string, AudioBuffer>();
let active: ActiveMusic | null = null;
let storeSubscribed = false;
let gestureBound = false;

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

const semitone = (base: number, step: number) => base * Math.pow(2, step / 12);

function targetVolume() {
  return useGameStore.getState().soundEnabled ? MUSIC_LEVEL : 0;
}

function track(current: ActiveMusic, node: AudioScheduledSourceNode) {
  current.nodes.add(node);
  node.onended = () => current.nodes.delete(node);
}

function playPad(
  ctx: AudioContext,
  out: GainNode,
  freq: number,
  start: number,
  duration: number,
  wave: OscillatorType,
): OscillatorNode {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const envelope = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  osc.detune.setValueAtTime(randomBetween(-5, 5), start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(2400, freq * 3.4), start);
  filter.Q.value = 0.4;

  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(0.05, start + Math.min(2.4, duration * 0.35));
  envelope.gain.linearRampToValueAtTime(0.0001, start + duration);

  osc.connect(filter).connect(envelope).connect(out);
  osc.start(start);
  osc.stop(start + duration + 0.05);
  return osc;
}

function playPluck(
  ctx: AudioContext,
  out: GainNode,
  freq: number,
  start: number,
  wave: OscillatorType,
  level: number,
  length: number,
): OscillatorNode {
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + 0.03);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);

  osc.connect(envelope).connect(out);
  osc.start(start);
  osc.stop(start + length + 0.05);
  return osc;
}

/** Тихий «водяной» шум: сглаженный белый шум в нижних частотах. */
function createWaterTexture(ctx: AudioContext, out: GainNode, level: number) {
  if (level <= 0) {
    return null;
  }
  const seconds = 4;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let index = 0; index < data.length; index += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[index] = last * 3;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;

  const gain = ctx.createGain();
  gain.gain.value = level;

  source.connect(filter).connect(gain).connect(out);
  source.start();
  return source;
}

function startTheme(ctx: AudioContext, current: ActiveMusic, theme: MusicTheme) {
  const texture = createWaterTexture(ctx, current.gain, theme.noiseLevel);
  if (texture) {
    track(current, texture);
  }

  const schedulePhrase = () => {
    if (active !== current) {
      return;
    }
    const phraseLength = theme.beat * theme.phraseBeats;
    const start = ctx.currentTime + 0.08;
    const chordRoot = theme.progression[current.chordIndex % theme.progression.length];
    current.chordIndex += 1;

    // Пад: аккорд на всю фразу с медленной атакой и затуханием.
    for (const degree of theme.chordDegrees) {
      const octave = degree >= theme.scale.length ? 12 : 0;
      const steps = chordRoot + theme.scale[degree % theme.scale.length] + octave;
      track(
        current,
        playPad(ctx, current.gain, semitone(theme.root, steps), start, phraseLength * 1.06, theme.padWave),
      );
    }

    // Низкий «бас» в начале фразы.
    track(
      current,
      playPluck(
        ctx,
        current.gain,
        semitone(theme.root, chordRoot - 12),
        start,
        theme.leadWave,
        0.06,
        phraseLength,
      ),
    );

    // Редкие капли мелодии по долям фразы.
    for (let beat = 0; beat < theme.phraseBeats; beat += 1) {
      if (Math.random() > theme.melodyChance) {
        continue;
      }
      const note = theme.scale[Math.floor(Math.random() * theme.scale.length)] + 12;
      const when = start + beat * theme.beat + randomBetween(-0.06, 0.06);
      track(
        current,
        playPluck(
          ctx,
          current.gain,
          semitone(theme.root, chordRoot + note),
          when,
          theme.leadWave,
          0.045,
          1.5,
        ),
      );
    }

    current.timer = window.setTimeout(schedulePhrase, Math.max(400, phraseLength * 1000 - 120));
  };

  schedulePhrase();
}

async function startFileTrack(ctx: AudioContext, current: ActiveMusic, path: string) {
  try {
    let buffer = fileCache.get(path);
    if (!buffer) {
      const response = await fetch(path);
      if (!response.ok) {
        throw new Error(`no music file: ${path}`);
      }
      buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      fileCache.set(path, buffer);
    }
    if (active !== current) {
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(current.gain);
    source.start();
    track(current, source);
  } catch {
    // Файла нет или он битый — остаётся процедурная тема локации.
    if (active === current) {
      startTheme(ctx, current, THEMES[current.locationId] ?? FALLBACK_THEME);
    }
  }
}

function teardown(target: ActiveMusic) {
  if (target.timer !== null) {
    window.clearTimeout(target.timer);
    target.timer = null;
  }
  for (const node of target.nodes) {
    try {
      node.stop();
    } catch {
      // узел уже остановлен — ничего не делаем
    }
    node.disconnect();
  }
  target.nodes.clear();
  target.gain.disconnect();
}

function fadeOut(target: ActiveMusic) {
  const ctx = target.gain.context;
  const now = ctx.currentTime;
  target.gain.gain.cancelScheduledValues(now);
  target.gain.gain.setValueAtTime(Math.max(0.0001, target.gain.gain.value), now);
  target.gain.gain.linearRampToValueAtTime(0.0001, now + FADE_SECONDS);
  window.setTimeout(() => teardown(target), FADE_SECONDS * 1000 + 120);
}

function applySoundState() {
  if (!active) {
    return;
  }
  const ctx = active.gain.context;
  const now = ctx.currentTime;
  active.gain.gain.cancelScheduledValues(now);
  active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value), now);
  active.gain.gain.linearRampToValueAtTime(targetVolume(), now + 0.35);
}

function subscribeStore() {
  if (storeSubscribed) {
    return;
  }
  storeSubscribed = true;
  useGameStore.subscribe((state, previous) => {
    if (state.soundEnabled !== previous.soundEnabled) {
      applySoundState();
    }
    if (state.currentLocation !== previous.currentLocation && active) {
      startLocationMusic(state.currentLocation);
    }
  });
}

/** Контекст мог создаться до жеста пользователя — резюмируем по первому клику. */
function bindGestureResume(ctx: AudioContext) {
  if (gestureBound) {
    return;
  }
  gestureBound = true;
  const resume = () => {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
  };
  window.addEventListener('pointerdown', resume, { passive: true });
  window.addEventListener('keydown', resume);
}

/** Включает музыку локации (или переключает её, если играет другая). */
export function startLocationMusic(locationId: LocationId) {
  const output = audioOutput();
  if (!output) {
    return;
  }
  const { ctx, master } = output;

  if (active && active.locationId === locationId) {
    applySoundState();
    return;
  }

  if (active) {
    fadeOut(active);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.connect(master);

  const current: ActiveMusic = {
    locationId,
    gain,
    nodes: new Set(),
    timer: null,
    chordIndex: 0,
  };
  active = current;

  gain.gain.linearRampToValueAtTime(targetVolume(), ctx.currentTime + FADE_SECONDS);

  const file = LOCATIONS_BY_ID[locationId]?.music;
  if (file) {
    void startFileTrack(ctx, current, file);
  } else {
    startTheme(ctx, current, THEMES[locationId] ?? FALLBACK_THEME);
  }

  subscribeStore();
  bindGestureResume(ctx);
}

/** Плавно выключает музыку (при выходе из игрового экрана). */
export function stopLocationMusic() {
  if (!active) {
    return;
  }
  const target = active;
  active = null;
  fadeOut(target);
}



