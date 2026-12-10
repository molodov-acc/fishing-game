import { ArrowLeft, Coins, Lock } from 'lucide-react';
import { playSfx } from '../audio/sfx';
import { FISH_IMAGES } from '../data/assets';
import { FISH_BY_ID } from '../data/gameData';
import { LOCATIONS } from '../data/locations';
import { useGameStore } from '../store/useGameStore';
import SpriteIcon from './SpriteIcon';

export default function LocationSelect({
  onBack,
  onStart,
}: {
  onBack: () => void;
  onStart: () => void;
}) {
  const balance = useGameStore((state) => state.balance);
  const unlockedLocations = useGameStore((state) => state.unlockedLocations);
  const setLocation = useGameStore((state) => state.setLocation);
  const unlockLocation = useGameStore((state) => state.unlockLocation);

  const handleFish = (id: string) => {
    setLocation(id);
    playSfx('ui');
    onStart();
  };

  const handleUnlock = (id: string) => {
    if (unlockLocation(id)) {
      playSfx('coins');
      onStart();
    }
  };

  return (
    <section className="relative flex h-full w-full flex-col overflow-hidden bg-slate-950">
      <header className="flex items-center justify-between gap-3 p-3 md:p-4">
        <button
          type="button"
          onClick={() => {
            playSfx('ui');
            onBack();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/70 px-4 py-2 text-sm font-semibold text-white/80 backdrop-blur-md transition hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft size={16} />
          Назад
        </button>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/70 px-4 py-2 text-white shadow-lg backdrop-blur-md">
          <Coins className="h-5 w-5 text-amber-300" />
          <span className="text-base font-bold tabular-nums">{balance.toLocaleString('ru-RU')}</span>
          <span className="text-[11px] font-medium text-white/50">монет</span>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-10">
        <div className="mx-auto max-w-6xl">
          <h1 className="mt-2 text-2xl font-black text-white md:text-3xl">Выберите локацию</h1>
          <p className="mt-1 text-sm text-white/50">
            Открывайте новые водоёмы и ловите более редкую рыбу.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {LOCATIONS.map((location) => {
              const unlocked = unlockedLocations.includes(location.id);
              const affordable = balance >= location.price;
              return (
                <article
                  key={location.id}
                  className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-white/10 bg-slate-900 shadow-2xl"
                >
                  {location.visual.background ? (
                    <img
                      src={location.visual.background}
                      alt=""
                      draggable={false}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-slate-950/10" />

                  {!unlocked ? (
                    <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/60 px-3 py-1 text-xs font-semibold text-white/85 backdrop-blur-md">
                      <Lock size={13} className="text-amber-300" />
                      {location.price > 0 ? `${location.price} монет` : 'Закрыта'}
                    </div>
                  ) : null}

                  <div className="relative flex h-full flex-col justify-end p-5">
                    <h2 className="text-xl font-black text-white drop-shadow">{location.name}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                      {location.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {location.fishPool.map((fishId) => {
                        const fish = FISH_BY_ID[fishId];
                        return (
                          <span
                            key={fishId}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-950/55 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur-sm"
                          >
                            <SpriteIcon
                              src={FISH_IMAGES[fishId]}
                              alt=""
                              fallback={fish.emoji}
                              className="h-4 w-4 text-sm"
                            />
                            {fish.name}
                          </span>
                        );
                      })}
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleFish(location.id)}
                        className="mt-4 w-full rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
                      >
                        Рыбачить
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUnlock(location.id)}
                        disabled={!affordable}
                        className="mt-4 w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-amber-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35"
                      >
                        {affordable
                          ? `Открыть за ${location.price} монет`
                          : `Не хватает ${location.price - balance} монет`}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
