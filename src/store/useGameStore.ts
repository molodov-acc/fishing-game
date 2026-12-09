import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistOptions } from 'zustand/middleware';
import {
  BAITS_BY_ID,
  LINES_BY_ID,
  RODS_BY_ID,
} from '../data/gameData';
import { LOCATIONS_BY_ID } from '../data/locations';
import type {
  BaitId,
  CaughtFish,
  CatchRecord,
  Equipment,
  FishId,
  Inventory,
  LineId,
  LocationId,
  RodId,
} from '../types/game';

export type BaitStock = Record<BaitId, number>;

export interface GameState {
  balance: number;
  inventory: Inventory;
  equipment: Equipment;
  baitStock: BaitStock;
  keepnet: CaughtFish[];
  records: Partial<Record<FishId, CatchRecord>>;
  currentLocation: LocationId;
  unlockedLocations: LocationId[];
  lastCatch: CaughtFish | null;
  soundEnabled: boolean;

  buyRod: (id: RodId) => boolean;
  buyLine: (id: LineId) => boolean;
  buyBait: (id: BaitId) => boolean;
  equipRod: (id: RodId) => boolean;
  equipLine: (id: LineId) => boolean;
  equipBait: (id: BaitId) => boolean;
  consumeBait: () => boolean;
  unlockLocation: (id: LocationId) => boolean;
  setLocation: (id: LocationId) => void;
  addCatch: (item: CaughtFish) => void;
  dismissCatch: () => void;
  sellAll: () => number;
  toggleSound: () => void;
}

type PersistedGameState = Pick<
  GameState,
  | 'balance'
  | 'inventory'
  | 'equipment'
  | 'baitStock'
  | 'keepnet'
  | 'records'
  | 'currentLocation'
  | 'unlockedLocations'
  | 'soundEnabled'
>;

const persistOptions: PersistOptions<GameState, PersistedGameState> = {
  name: 'cozy-fishing-save',
  version: 2,
  partialize: (state) => ({
    balance: state.balance,
    inventory: state.inventory,
    equipment: state.equipment,
    baitStock: state.baitStock,
    keepnet: state.keepnet,
    records: state.records,
    currentLocation: state.currentLocation,
    unlockedLocations: state.unlockedLocations,
    soundEnabled: state.soundEnabled,
  }),
  migrate: (persistedState, version) => {
    const persisted = persistedState as Record<string, unknown>;
    if (version >= 2) {
      return persisted as unknown as PersistedGameState;
    }

    const legacyInventory = persisted.inventory as
      | { rods?: RodId[]; lines?: LineId[]; baits?: BaitId[] }
      | undefined;
    const legacyEquipment = persisted.equipment as Partial<Equipment> | undefined;
    const ownedBaits = legacyInventory?.baits ?? ['bread'];
    const baitStock: BaitStock = {
      bread: 10,
      worm: ownedBaits.includes('worm') ? 10 : 0,
      spinner: ownedBaits.includes('spinner') ? 5 : 0,
    };
    const equipment: Equipment = {
      rodId: legacyEquipment?.rodId ?? 'bamboo',
      lineId: legacyEquipment?.lineId ?? 'line2lb',
      baitId: legacyEquipment?.baitId ?? 'bread',
    };
    if (baitStock[equipment.baitId] <= 0) {
      equipment.baitId = 'bread';
    }

    return {
      ...persisted,
      inventory: {
        rods: legacyInventory?.rods ?? ['bamboo'],
        lines: legacyInventory?.lines ?? ['line2lb'],
      },
      equipment,
      baitStock,
      soundEnabled: true,
    } as unknown as PersistedGameState;
  },
};

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      balance: 100,
      inventory: {
        rods: ['bamboo'],
        lines: ['line2lb'],
      },
      equipment: {
        rodId: 'bamboo',
        lineId: 'line2lb',
        baitId: 'bread',
      },
      baitStock: {
        bread: 10,
        worm: 0,
        spinner: 0,
      },
      keepnet: [],
      records: {},
      currentLocation: 'villagePond',
      unlockedLocations: ['villagePond'],
      lastCatch: null,
      soundEnabled: true,

      buyRod: (id) => {
        const { balance, inventory } = get();
        const rod = RODS_BY_ID[id];
        if (inventory.rods.includes(id) || balance < rod.price) {
          return false;
        }
        set({
          balance: balance - rod.price,
          inventory: { ...inventory, rods: [...inventory.rods, id] },
        });
        return true;
      },

      buyLine: (id) => {
        const { balance, inventory } = get();
        const line = LINES_BY_ID[id];
        if (inventory.lines.includes(id) || balance < line.price) {
          return false;
        }
        set({
          balance: balance - line.price,
          inventory: { ...inventory, lines: [...inventory.lines, id] },
        });
        return true;
      },

      buyBait: (id) => {
        const { balance, baitStock } = get();
        const bait = BAITS_BY_ID[id];
        if (balance < bait.price) {
          return false;
        }
        set({
          balance: balance - bait.price,
          baitStock: { ...baitStock, [id]: (baitStock[id] ?? 0) + bait.packSize },
        });
        return true;
      },

      equipRod: (id) => {
        const state = get();
        if (!state.inventory.rods.includes(id)) {
          return false;
        }
        set({ equipment: { ...state.equipment, rodId: id } });
        return true;
      },

      equipLine: (id) => {
        const state = get();
        if (!state.inventory.lines.includes(id)) {
          return false;
        }
        set({ equipment: { ...state.equipment, lineId: id } });
        return true;
      },

      equipBait: (id) => {
        const state = get();
        if ((state.baitStock[id] ?? 0) <= 0) {
          return false;
        }
        set({ equipment: { ...state.equipment, baitId: id } });
        return true;
      },

      consumeBait: () => {
        const state = get();
        const baitId = state.equipment.baitId;
        const available = state.baitStock[baitId] ?? 0;
        if (available <= 0) {
          return false;
        }
        set({ baitStock: { ...state.baitStock, [baitId]: available - 1 } });
        return true;
      },

      unlockLocation: (id) => {
        const state = get();
        const location = LOCATIONS_BY_ID[id];
        if (state.unlockedLocations.includes(id) || state.balance < location.price) {
          return false;
        }
        set({
          balance: state.balance - location.price,
          unlockedLocations: [...state.unlockedLocations, id],
          currentLocation: id,
        });
        return true;
      },

      setLocation: (id) => {
        if (!get().unlockedLocations.includes(id)) {
          return;
        }
        set({ currentLocation: id });
      },

      addCatch: (item) => {
        set((state) => {
          const previous = state.records[item.fishId];
          const isRecord = !previous || item.weight > previous.maxWeight;
          const stored: CaughtFish = { ...item, isRecord };
          const record: CatchRecord = previous
            ? {
                ...previous,
                maxWeight: Math.max(previous.maxWeight, item.weight),
                count: previous.count + 1,
              }
            : {
                fishId: item.fishId,
                maxWeight: item.weight,
                count: 1,
                firstCaughtAt: item.caughtAt,
              };
          return {
            keepnet: [stored, ...state.keepnet],
            records: { ...state.records, [item.fishId]: record },
            lastCatch: stored,
          };
        });
      },

      dismissCatch: () => set({ lastCatch: null }),

      sellAll: () => {
        const { keepnet, balance } = get();
        const total = keepnet.reduce((sum, item) => sum + item.price, 0);
        if (total <= 0) {
          return 0;
        }
        set({ balance: balance + total, keepnet: [] });
        return total;
      },

      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
    }),
    persistOptions,
  ),
);
