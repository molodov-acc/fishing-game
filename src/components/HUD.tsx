import {
  Check,
  Coins,
  Fish,
  Store,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { playSfx } from '../audio/sfx';
import { BAIT_IMAGES, FISH_IMAGES } from '../data/assets';
import {
  BAITS,
  BAITS_BY_ID,
  FISH,
  FISH_BY_ID,
  LINES,
  LINES_BY_ID,
  RODS,
  RODS_BY_ID,
} from '../data/gameData';
import { LOCATIONS } from '../data/locations';
import { useGameStore } from '../store/useGameStore';
import type { Bait, LocationId } from '../types/game';
import SpriteIcon from './SpriteIcon';

type ModalKind = 'tackle' | 'shop' | 'keepnet' | null;

function ToolbarButton({
  icon: Icon,
  label,
  badge,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white md:px-3"
    >
      <Icon size={16} />
      <span className="hidden md:inline">{label}</span>
      {badge !== undefined && badge > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-amber-950">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40 first:mt-0">
      {children}
    </h3>
  );
}

function SimpleShopRow({
  name,
  description,
  price,
  owned,
  canAfford,
  onBuy,
}: {
  name: string;
  description: string;
  price: number;
  owned: boolean;
  canAfford: boolean;
  onBuy: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{name}</p>
        <p className="text-xs text-white/45">{description}</p>
      </div>
      {owned ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
          <Check size={13} /> Открыта
        </span>
      ) : (
        <button
          type="button"
          onClick={onBuy}
          disabled={!canAfford}
          className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-amber-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
        >
          {price} монет
        </button>
      )}
    </div>
  );
}

function GearShopRow({
  name,
  description,
  price,
  owned,
  equipped,
  canAfford,
  onBuy,
  onEquip,
}: {
  name: string;
  description: string;
  price: number;
  owned: boolean;
  equipped: boolean;
  canAfford: boolean;
  onBuy: () => void;
  onEquip: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{name}</p>
        <p className="text-xs text-white/45">{description}</p>
      </div>
      {!owned ? (
        <button
          type="button"
          onClick={onBuy}
          disabled={!canAfford}
          className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-amber-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
        >
          {price} монет
        </button>
      ) : equipped ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
          <Check size={13} /> Надето
        </span>
      ) : (
        <button
          type="button"
          onClick={onEquip}
          className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
        >
          Надеть
        </button>
      )}
    </div>
  );
}

function BaitShopRow({
  bait,
  stock,
  equipped,
  canAfford,
  onBuy,
  onEquip,
}: {
  bait: Bait;
  stock: number;
  equipped: boolean;
  canAfford: boolean;
  onBuy: () => void;
  onEquip: () => void;
}) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2.5">
      <div className="flex items-center gap-3">
        <SpriteIcon
          src={BAIT_IMAGES[bait.id]}
          alt={bait.name}
          fallback={bait.emoji}
          className="h-6 w-6 shrink-0 text-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{bait.name}</p>
          <p className="text-xs text-white/45">
            {bait.description} · +{Math.round(bait.biteBonus * 100)}% клёва
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={`text-sm font-bold tabular-nums ${stock > 0 ? 'text-white' : 'text-red-300'}`}
          >
            {stock} шт
          </p>
          <p className="text-[10px] text-white/35">в запасе</p>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={onBuy}
          disabled={!canAfford}
          className="flex-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-amber-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
        >
          Купить {bait.packSize} шт · {bait.price > 0 ? `${bait.price} монет` : 'бесплатно'}
        </button>
        {stock > 0 ? (
          equipped ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
              <Check size={13} /> Надето
            </span>
          ) : (
            <button
              type="button"
              onClick={onEquip}
              className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Надеть
            </button>
          )
        ) : null}
      </div>
    </div>
  );
}

function EquipRow({
  name,
  description,
  active,
  meta,
  disabled,
  onClick,
}: {
  name: string;
  description: string;
  active: boolean;
  meta?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'border-amber-300/60 bg-amber-400/10'
          : 'border-white/5 bg-white/[0.04] hover:bg-white/10'
      }`}
    >
      <span className="min-w-0">
        <span
          className={`block truncate text-sm font-semibold ${
            active ? 'text-amber-100' : 'text-white/85'
          }`}
        >
          {name}
        </span>
        <span className="block text-xs text-white/45">{description}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {meta ? <span className="text-xs font-semibold text-white/50">{meta}</span> : null}
        {active ? <Check size={16} className="text-amber-300" /> : null}
      </span>
    </button>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm"
      onPointerDown={onClose}
    >
      <div
        className="animate-pop-in flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-900/95 text-white shadow-2xl"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">{title}</h2>
            {subtitle ? <p className="text-xs text-white/45">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function ShopModal({ onClose }: { onClose: () => void }) {
  const balance = useGameStore((state) => state.balance);
  const inventory = useGameStore((state) => state.inventory);
  const equipment = useGameStore((state) => state.equipment);
  const baitStock = useGameStore((state) => state.baitStock);
  const unlockedLocations = useGameStore((state) => state.unlockedLocations);
  const buyRod = useGameStore((state) => state.buyRod);
  const buyLine = useGameStore((state) => state.buyLine);
  const buyBait = useGameStore((state) => state.buyBait);
  const equipRod = useGameStore((state) => state.equipRod);
  const equipLine = useGameStore((state) => state.equipLine);
  const equipBait = useGameStore((state) => state.equipBait);
  const unlockLocation = useGameStore((state) => state.unlockLocation);

  const handleBuyRod = (id: (typeof RODS)[number]['id']) => {
    if (buyRod(id)) {
      playSfx('coins');
    }
  };

  const handleBuyLine = (id: (typeof LINES)[number]['id']) => {
    if (buyLine(id)) {
      playSfx('coins');
    }
  };

  const handleBuyBait = (id: (typeof BAITS)[number]['id']) => {
    if (buyBait(id)) {
      playSfx('coins');
    }
  };

  const handleUnlock = (id: LocationId) => {
    if (unlockLocation(id)) {
      playSfx('coins');
    }
  };

  const handleEquipRod = (id: (typeof RODS)[number]['id']) => {
    if (equipRod(id)) {
      playSfx('ui');
    }
  };

  const handleEquipLine = (id: (typeof LINES)[number]['id']) => {
    if (equipLine(id)) {
      playSfx('ui');
    }
  };

  const handleEquipBait = (id: (typeof BAITS)[number]['id']) => {
    if (equipBait(id)) {
      playSfx('ui');
    }
  };

  return (
    <Modal
      title="Магазин"
      subtitle={`Баланс: ${balance.toLocaleString('ru-RU')} монет`}
      onClose={onClose}
    >
      <SectionLabel>Удочки</SectionLabel>
      <div className="space-y-2">
        {RODS.map((rod) => (
          <GearShopRow
            key={rod.id}
            name={rod.name}
            description={`${rod.description} · нагрузка ${rod.maxLoad}`}
            price={rod.price}
            owned={inventory.rods.includes(rod.id)}
            equipped={equipment.rodId === rod.id}
            canAfford={balance >= rod.price}
            onBuy={() => handleBuyRod(rod.id)}
            onEquip={() => handleEquipRod(rod.id)}
          />
        ))}
      </div>

      <SectionLabel>Лески</SectionLabel>
      <div className="space-y-2">
        {LINES.map((line) => (
          <GearShopRow
            key={line.id}
            name={line.name}
            description={`${line.description} · прочность ${line.strength}`}
            price={line.price}
            owned={inventory.lines.includes(line.id)}
            equipped={equipment.lineId === line.id}
            canAfford={balance >= line.price}
            onBuy={() => handleBuyLine(line.id)}
            onEquip={() => handleEquipLine(line.id)}
          />
        ))}
      </div>

      <SectionLabel>Наживки</SectionLabel>
      <div className="space-y-2">
        {BAITS.map((bait) => (
          <BaitShopRow
            key={bait.id}
            bait={bait}
            stock={baitStock[bait.id] ?? 0}
            equipped={equipment.baitId === bait.id}
            canAfford={balance >= bait.price}
            onBuy={() => handleBuyBait(bait.id)}
            onEquip={() => handleEquipBait(bait.id)}
          />
        ))}
      </div>

      <SectionLabel>Локации</SectionLabel>
      <div className="space-y-2">
        {LOCATIONS.map((location) => (
          <SimpleShopRow
            key={location.id}
            name={location.name}
            description={`Рыба: ${location.fishPool.map((id) => FISH_BY_ID[id].name).join(', ')}`}
            price={location.price}
            owned={unlockedLocations.includes(location.id)}
            canAfford={balance >= location.price}
            onBuy={() => handleUnlock(location.id)}
          />
        ))}
      </div>
    </Modal>
  );
}

function TackleModal({
  onClose,
  onOpenShop,
}: {
  onClose: () => void;
  onOpenShop: () => void;
}) {
  const inventory = useGameStore((state) => state.inventory);
  const equipment = useGameStore((state) => state.equipment);
  const baitStock = useGameStore((state) => state.baitStock);
  const equipRod = useGameStore((state) => state.equipRod);
  const equipLine = useGameStore((state) => state.equipLine);
  const equipBait = useGameStore((state) => state.equipBait);

  const rod = RODS_BY_ID[equipment.rodId];
  const line = LINES_BY_ID[equipment.lineId];
  const equippedBait = BAITS_BY_ID[equipment.baitId];
  const equippedStock = baitStock[equipment.baitId] ?? 0;
  const rating = Math.round((rod.maxLoad + line.strength) / 2);
  const tier = rating < 45 ? 'Лёгкая' : rating < 70 ? 'Крепкая' : 'Трофейная';

  const handleEquipRod = (id: (typeof RODS)[number]['id']) => {
    if (equipRod(id)) {
      playSfx('ui');
    }
  };

  const handleEquipLine = (id: (typeof LINES)[number]['id']) => {
    if (equipLine(id)) {
      playSfx('ui');
    }
  };

  const handleEquipBait = (id: (typeof BAITS)[number]['id']) => {
    if (equipBait(id)) {
      playSfx('ui');
    }
  };

  return (
    <Modal
      title="Снасти"
      subtitle="Покупка не надевает снасть — выберите её здесь"
      onClose={onClose}
    >
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
        <p className="text-[10px] uppercase tracking-wider text-white/40">Текущая снасть</p>
        <div className="mt-2 space-y-1 text-xs text-white/65">
          <p>
            Удочка: <span className="font-semibold text-white/90">{rod.name}</span> · нагрузка{' '}
            {rod.maxLoad}
          </p>
          <p>
            Леска: <span className="font-semibold text-white/90">{line.name}</span> · прочность{' '}
            {line.strength}
          </p>
          <p>
            Класс: <span className="font-semibold text-amber-300">{tier}</span> · мощность {rating}
          </p>
        </div>
      </div>

      {equippedStock === 0 ? (
        <div className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">
          Наживка «{equippedBait.name}» закончилась — заброс невозможен.
          <button
            type="button"
            onClick={onOpenShop}
            className="ml-2 rounded-lg bg-red-400/20 px-2 py-1 font-semibold text-red-100 transition hover:bg-red-400/30"
          >
            В магазин
          </button>
        </div>
      ) : null}

      <SectionLabel>Удочка</SectionLabel>
      <div className="space-y-2">
        {RODS.filter((item) => inventory.rods.includes(item.id)).map((item) => (
          <EquipRow
            key={item.id}
            name={item.name}
            description={`Макс. нагрузка: ${item.maxLoad}`}
            active={equipment.rodId === item.id}
            onClick={() => handleEquipRod(item.id)}
          />
        ))}
      </div>

      <SectionLabel>Леска</SectionLabel>
      <div className="space-y-2">
        {LINES.filter((item) => inventory.lines.includes(item.id)).map((item) => (
          <EquipRow
            key={item.id}
            name={item.name}
            description={`Прочность: ${item.strength}`}
            active={equipment.lineId === item.id}
            onClick={() => handleEquipLine(item.id)}
          />
        ))}
      </div>

      <SectionLabel>Наживка</SectionLabel>
      <div className="space-y-2">
        {BAITS.map((bait) => {
          const stock = baitStock[bait.id] ?? 0;
          return (
            <EquipRow
              key={bait.id}
              name={bait.name}
              description={`+${Math.round(bait.biteBonus * 100)}% клёва любимой рыбы`}
              active={equipment.baitId === bait.id}
              meta={`${stock} шт`}
              disabled={stock === 0}
              onClick={() => handleEquipBait(bait.id)}
            />
          );
        })}
      </div>

      <p className="mt-4 rounded-xl border border-white/5 bg-white/[0.03] p-3 text-xs leading-relaxed text-white/50">
        Любимая наживка повышает шанс поклёвки нужной рыбы. Прочная снасть позволяет держать
        сильную рыбу дольше и быстрее её подтягивать. Наживка расходуется на каждый заброс.
      </p>
    </Modal>
  );
}
function KeepnetModal({
  onClose,
  onSold,
}: {
  onClose: () => void;
  onSold: (message: string) => void;
}) {
  const keepnet = useGameStore((state) => state.keepnet);
  const records = useGameStore((state) => state.records);
  const sellAll = useGameStore((state) => state.sellAll);
  const [tab, setTab] = useState<'fish' | 'records'>('fish');

  const total = keepnet.reduce((sum, item) => sum + item.price, 0);

  const handleSell = () => {
    const count = keepnet.length;
    const earned = sellAll();
    if (earned > 0) {
      playSfx('coins');
      onSold(`Продано ${count} шт. на ${earned.toLocaleString('ru-RU')} монет`);
    }
  };

  const tabClass = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
      active ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white/80'
    }`;

  return (
    <Modal title="Садок" subtitle="Проданная рыба пополняет кошелёк" onClose={onClose}>
      <div className="mb-3 flex gap-1 rounded-xl bg-white/5 p-1">
        <button type="button" onClick={() => setTab('fish')} className={tabClass(tab === 'fish')}>
          <Fish size={15} />
          Садок
          {keepnet.length > 0 ? (
            <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">
              {keepnet.length}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => setTab('records')}
          className={tabClass(tab === 'records')}
        >
          <Trophy size={15} />
          Рекорды
        </button>
      </div>

      {tab === 'fish' ? (
        keepnet.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-white/40">
            Садок пуст. Забросьте поплавок и поймайте первую рыбу!
          </div>
        ) : (
          <div className="space-y-2">
            {keepnet.map((fish) => (
              <div
                key={fish.id}
                className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2.5"
              >
                <SpriteIcon
                  src={FISH_IMAGES[fish.fishId]}
                  alt={fish.name}
                  fallback={FISH_BY_ID[fish.fishId].emoji}
                  className="h-9 w-9 shrink-0 text-2xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{fish.name}</p>
                  <p className="text-xs text-white/45">
                    {fish.weight.toFixed(2)} кг
                    {fish.isRecord ? <span className="text-amber-300"> · рекорд</span> : null}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-amber-300">
                  {fish.price}
                </span>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-2">
          {FISH.map((fish) => {
            const record = records[fish.id];
            return (
              <div
                key={fish.id}
                className={`flex items-center gap-3 rounded-xl border border-white/5 px-3 py-2.5 ${
                  record ? 'bg-white/[0.04]' : 'bg-white/[0.02] opacity-50'
                }`}
              >
                <SpriteIcon
                  src={FISH_IMAGES[fish.id]}
                  alt={fish.name}
                  fallback={fish.emoji}
                  className="h-9 w-9 shrink-0 text-2xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{fish.name}</p>
                  <p className="text-xs text-white/45">
                    {record ? `Поймано: ${record.count}` : 'Ещё не поймана'}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] uppercase tracking-wider text-white/35">Рекорд</p>
                  <p className="text-sm font-bold tabular-nums text-amber-300">
                    {record ? `${record.maxWeight.toFixed(2)} кг` : '—'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'fish' ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/40">Всего в садке</p>
            <p className="text-sm font-semibold text-white">
              {keepnet.length} шт ·{' '}
              <span className="text-amber-300">{total.toLocaleString('ru-RU')} монет</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleSell}
            disabled={keepnet.length === 0}
            className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-amber-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35"
          >
            Продать всё
          </button>
        </div>
      ) : null}
    </Modal>
  );
}

export default function HUD() {
  const balance = useGameStore((state) => state.balance);
  const keepnet = useGameStore((state) => state.keepnet);
  const equipment = useGameStore((state) => state.equipment);
  const baitStock = useGameStore((state) => state.baitStock);
  const lastCatch = useGameStore((state) => state.lastCatch);
  const soundEnabled = useGameStore((state) => state.soundEnabled);
  const dismissCatch = useGameStore((state) => state.dismissCatch);
  const toggleSound = useGameStore((state) => state.toggleSound);

  const [modal, setModal] = useState<ModalKind>(null);
  const [saleNotice, setSaleNotice] = useState<string | null>(null);

  const equippedBait = BAITS_BY_ID[equipment.baitId];
  const equippedStock = baitStock[equipment.baitId] ?? 0;

  useEffect(() => {
    if (!lastCatch) {
      return;
    }
    const timer = window.setTimeout(() => dismissCatch(), 6000);
    return () => window.clearTimeout(timer);
  }, [lastCatch, dismissCatch]);

  useEffect(() => {
    if (!saleNotice) {
      return;
    }
    const timer = window.setTimeout(() => setSaleNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [saleNotice]);

  const chipClass =
    'inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/45 px-3 py-1 text-[11px] font-medium text-white/70 backdrop-blur-md';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <div className="flex items-start justify-between gap-2 p-3 md:p-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-950/55 px-4 py-2 text-white shadow-lg backdrop-blur-md">
          <Coins className="h-5 w-5 text-amber-300" />
          <span className="text-base font-bold tabular-nums md:text-lg">
            {balance.toLocaleString('ru-RU')}
          </span>
          <span className="text-[11px] font-medium text-white/50">монет</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/15 bg-slate-950/55 p-1 shadow-lg backdrop-blur-md">
          <ToolbarButton
            icon={Wrench}
            label="Снасти"
            onClick={() => {
              playSfx('ui');
              setModal('tackle');
            }}
          />
          <ToolbarButton
            icon={Store}
            label="Магазин"
            onClick={() => {
              playSfx('ui');
              setModal('shop');
            }}
          />
          <ToolbarButton
            icon={Fish}
            label="Садок"
            badge={keepnet.length}
            onClick={() => {
              playSfx('ui');
              setModal('keepnet');
            }}
          />
          <ToolbarButton
            icon={soundEnabled ? Volume2 : VolumeX}
            label={soundEnabled ? 'Звук' : 'Без звука'}
            onClick={() => {
              toggleSound();
              playSfx('ui');
            }}
          />
        </div>
      </div>

      <div className="absolute bottom-3 left-3 hidden items-center gap-1.5 sm:flex">
        <span className={chipClass}>{RODS_BY_ID[equipment.rodId].name}</span>
        <span className={chipClass}>{LINES_BY_ID[equipment.lineId].name}</span>
        <span
          className={`${chipClass} ${
            equippedStock === 0 ? 'border-red-400/40 bg-red-950/50 text-red-200' : ''
          }`}
        >
          <SpriteIcon
            src={BAIT_IMAGES[equipment.baitId]}
            alt={equippedBait.name}
            fallback={equippedBait.emoji}
            className="h-3.5 w-3.5 text-sm"
          />
          {equippedBait.name} ×{equippedStock}
        </span>
      </div>

      {saleNotice ? (
        <div className="animate-pop-in pointer-events-none absolute left-1/2 top-20 z-20 -translate-x-1/2 rounded-xl border border-emerald-300/40 bg-emerald-500/20 px-4 py-2 text-sm font-medium text-emerald-100 shadow-lg backdrop-blur-md">
          {saleNotice}
        </div>
      ) : null}

      {lastCatch ? (
        <div className="animate-pop-in pointer-events-auto absolute right-3 top-20 z-20 w-72 overflow-hidden rounded-2xl border border-amber-300/30 bg-slate-950/85 text-white shadow-2xl backdrop-blur-md md:right-4">
          <div className="h-1 w-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400" />
          <div className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15">
                <SpriteIcon
                  src={FISH_IMAGES[lastCatch.fishId]}
                  alt={lastCatch.name}
                  fallback={FISH_BY_ID[lastCatch.fishId].emoji}
                  className="h-11 w-11 text-2xl"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                  Поймана рыба!
                </p>
                <p className="truncate text-base font-bold">{lastCatch.name}</p>
                {lastCatch.isRecord ? (
                  <p className="text-[10px] font-semibold text-rose-300">
                    Новый рекорд энциклопедии
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-sm">
              <span className="text-white/60">Вес</span>
              <span className="font-semibold tabular-nums">{lastCatch.weight.toFixed(2)} кг</span>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-sm">
              <span className="text-white/60">Цена</span>
              <span className="font-semibold tabular-nums text-amber-300">
                {lastCatch.price} 🪙
              </span>
            </div>
            <button
              type="button"
              onClick={dismissCatch}
              className="mt-3 w-full rounded-xl bg-amber-400 py-2 text-sm font-bold text-amber-950 transition hover:bg-amber-300"
            >
              В садок
            </button>
          </div>
        </div>
      ) : null}

      {modal === 'shop' ? <ShopModal onClose={() => setModal(null)} /> : null}
      {modal === 'tackle' ? (
        <TackleModal onClose={() => setModal(null)} onOpenShop={() => setModal('shop')} />
      ) : null}
      {modal === 'keepnet' ? (
        <KeepnetModal onClose={() => setModal(null)} onSold={setSaleNotice} />
      ) : null}
    </div>
  );
}

