import { useGameStore } from '../store/useGameStore';

export type SfxName =
  | 'cast'
  | 'splash'
  | 'bite'
  | 'hook'
  | 'reelTick'
  | 'snap'
  | 'catch'
  | 'coins'
  | 'ui'
  | 'run'
  | 'creak';

/** Если файлы существуют — используются вместо синтеза. */
const FILE_PATHS: Partial<Record<SfxName, string>> = {
  cast: '/assets/audio/cast.mp3',
  splash: '/assets/audio/splash.mp3',
  bite: '/assets/audio/bite.mp3',
  hook: '/assets/audio/hook.mp3',
  reelTick: '/assets/audio/reel.mp3',
  snap: '/assets/audio/snap.mp3',
  catch: '/assets/audio/catch.mp3',
  coins: '/assets/audio/coins.mp3',
  ui: '/assets/audio/ui.mp3',
};

let context: AudioContext | null = null;
let master: GainNode | null = null;
let filesRequested = false;
const buffers = new Map<SfxName, AudioBuffer>();

function loadFiles(ctx: AudioContext) {
  for (const [name, path] of Object.entries(FILE_PATHS) as Array<[SfxName, string]>) {
    void fetch(path)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .then((data) => (data ? ctx.decodeAudioData(data) : null))
      .then((buffer) => {
        if (buffer) {
          buffers.set(name, buffer);
        }
      })
      .catch(() => {
        /* файл необязателен — остаётся синтез */
      });
  }
}

/** Создаёт AudioContext после первого жеста пользователя (требование автоплея). */
export function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!context) {
    if (!window.AudioContext) {
      return null;
    }
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  }
  if (context.state === 'suspended') {
    void context.resume();
  }
  if (!filesRequested) {
    filesRequested = true;
    loadFiles(context);
  }
  return context;
}

/** Общий аудиовыход (контекст + мастер-гейн) для фоновой музыки. */
export function audioOutput(): { ctx: AudioContext; master: GainNode } | null {
  const ctx = ensureAudio();
  return ctx && master ? { ctx, master } : null;
}

let lastCreakAt = 0;

export function playSfx(name: SfxName) {
  if (!useGameStore.getState().soundEnabled) {
    return;
  }
  const ctx = ensureAudio();
  if (!ctx || !master) {
    return;
  }

  if (name === 'creak') {
    if (ctx.currentTime - lastCreakAt < 0.4) {
      return;
    }
    lastCreakAt = ctx.currentTime;
  }

  const buffer = buffers.get(name);
  if (buffer) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.85;
    source.buffer = buffer;
    source.connect(gain).connect(master);
    source.start();
    return;
  }

  synth[name](ctx, master);
}

function noiseSource(ctx: AudioContext, duration: number) {
  const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  return source;
}

interface BurstOptions {
  duration: number;
  gain: number;
  frequency: number;
  type?: BiquadFilterType;
  delay?: number;
}

function burst(ctx: AudioContext, out: GainNode, options: BurstOptions) {
  const { duration, gain, frequency, type = 'lowpass', delay = 0 } = options;
  const start = ctx.currentTime + delay;
  const source = noiseSource(ctx, duration);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(frequency, start);
  filter.Q.value = 0.8;
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(envelope).connect(out);
  source.start(start);
  source.stop(start + duration + 0.03);
}

interface BlipOptions {
  freq: number;
  to?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function blip(ctx: AudioContext, out: GainNode, options: BlipOptions) {
  const { freq, to = freq, duration, type = 'sine', gain = 0.15, delay = 0 } = options;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope).connect(out);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

type Synth = (ctx: AudioContext, out: GainNode) => void;

const synth: Record<SfxName, Synth> = {
  cast: (ctx, out) => {
    burst(ctx, out, { duration: 0.22, gain: 0.14, frequency: 1600, type: 'bandpass' });
    blip(ctx, out, { freq: 320, to: 170, duration: 0.18, gain: 0.07 });
  },
  splash: (ctx, out) => {
    // «Бульк» — резонансный тон, падающий по частоте (тело звука)
    blip(ctx, out, { freq: 600, to: 160, duration: 0.15, type: 'sine', gain: 0.22 });
    // Разбрызгивание — короткий шумовой всплеск в высоких частотах
    burst(ctx, out, { duration: 0.1, gain: 0.12, frequency: 2600, type: 'bandpass' });
    // Вторичный пузырёк
    blip(ctx, out, { freq: 340, to: 150, duration: 0.13, type: 'sine', gain: 0.1, delay: 0.04 });
    // Низкий хвост — «буль», уходящий в глубину
    blip(ctx, out, { freq: 200, to: 90, duration: 0.2, type: 'sine', gain: 0.12, delay: 0.02 });
  },
  bite: (ctx, out) => {
    blip(ctx, out, { freq: 620, to: 430, duration: 0.08, gain: 0.09 });
    blip(ctx, out, { freq: 820, to: 560, duration: 0.08, gain: 0.08, delay: 0.1 });
    burst(ctx, out, { duration: 0.1, gain: 0.05, frequency: 1600, delay: 0.04 });
  },
  hook: (ctx, out) => {
    blip(ctx, out, { freq: 360, to: 640, duration: 0.09, type: 'triangle', gain: 0.14 });
    burst(ctx, out, { duration: 0.12, gain: 0.07, frequency: 1100, delay: 0.02 });
  },
  reelTick: (ctx, out) => {
    burst(ctx, out, { duration: 0.03, gain: 0.055, frequency: 2600, type: 'highpass' });
  },
  snap: (ctx, out) => {
    burst(ctx, out, { duration: 0.16, gain: 0.28, frequency: 2600, type: 'highpass' });
    blip(ctx, out, { freq: 420, to: 70, duration: 0.3, type: 'sawtooth', gain: 0.1 });
  },
  catch: (ctx, out) => {
    [523, 659, 784, 1047].forEach((freq, index) => {
      blip(ctx, out, { freq, duration: 0.16, type: 'triangle', gain: 0.11, delay: index * 0.11 });
    });
  },
  coins: (ctx, out) => {
    blip(ctx, out, { freq: 880, to: 1320, duration: 0.12, gain: 0.09 });
    blip(ctx, out, { freq: 1320, duration: 0.16, gain: 0.07, delay: 0.1 });
  },
  ui: (ctx, out) => {
    blip(ctx, out, { freq: 520, to: 700, duration: 0.05, type: 'triangle', gain: 0.045 });
  },
  run: (ctx, out) => {
    blip(ctx, out, { freq: 300, to: 900, duration: 0.16, type: 'sawtooth', gain: 0.06 });
    blip(ctx, out, { freq: 450, to: 1200, duration: 0.12, type: 'triangle', gain: 0.05, delay: 0.05 });
  },
  creak: (ctx, out) => {
    burst(ctx, out, { duration: 0.12, gain: 0.06, frequency: 1800, type: 'bandpass' });
    blip(ctx, out, { freq: 1100, to: 700, duration: 0.1, type: 'sawtooth', gain: 0.04 });
  },
};

