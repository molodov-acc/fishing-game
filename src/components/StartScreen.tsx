import { Play, Volume2, VolumeX } from 'lucide-react';
import { playSfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';

export default function StartScreen({ onStart }: { onStart: () => void }) {
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const toggleSound = useGameStore((state) => state.toggleSound);

  return (
    <section className="relative h-full w-full overflow-hidden bg-slate-950">
      <img
        src="/assets/locations/start.jpeg"
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/45" />

      <div className="pointer-events-none relative z-10 flex h-full flex-col items-center justify-end px-6 pb-14 text-center md:pb-20">
        <h1 className="text-4xl font-black leading-tight text-white drop-shadow-lg md:text-6xl">
          Уютная рыбалка
        </h1>
        <p className="mt-3 max-w-md text-sm text-white/70 md:text-base">
          Забрасывайте поплавок, вываживайте рыбу и собирайте энциклопедию рекордов.
        </p>

        <div className="pointer-events-auto mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => {
              playSfx('ui');
              onStart();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-8 py-3 text-lg font-bold text-amber-950 shadow-xl shadow-amber-500/30 transition hover:bg-amber-300"
          >
            <Play size={20} />
            Играть
          </button>
          <button
            type="button"
            onClick={() => {
              toggleSound();
              playSfx('ui');
            }}
            aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-950/55 px-5 py-3 text-sm font-semibold text-white/85 backdrop-blur-md transition hover:bg-white/10 hover:text-white"
          >
            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
            {soundEnabled ? 'Звук вкл' : 'Звук выкл'}
          </button>
        </div>
      </div>
    </section>
  );
}
