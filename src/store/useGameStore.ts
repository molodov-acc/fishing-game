import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistOptions } from 'zustand/middleware';
import {
  BAITS_BY_ID,
  LINES_BY_ID,
  LOCATIONS_BY_ID,
  RODS_BY_ID,
} from '../data/gameData';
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

export interface GameState {
  balance: number;
  inventory: Inventory;
  equipment: Equipment;
  keepnet: CaughtFish[];
  records: Partial<Record<FishId, CatchRecord>>;
  currentLocation: LocationId;
  unlockedLocations: LocationId[];
  lastCatch: CaughtFish | null;

  buyRod: (id: RodId) => boolean;
  buyLine: (id: LineId) => boolean;
  buyBait: (id: BaitId) => boolean;
  equipRod: (id: RodId) => boolean;
  equipLine: (id: LineId) => boolean;
  equipBait: (id: BaitId) => boolean;
  unlockLocation: (id: LocationId) => boolean;
  setLocation: (id: LocationId) => void;
  addCatch: (item: CaughtFish) => void;
  dismissCatch: () => void;
  sellAll: () => number;
}

type PersistedGameState = Pick<
  GameState,
  | 'balance'
  | 'inventory'
  | 'equipment'
  | 'keepnet'
  | 'records'
  | 'currentLocation'
  | 'unlockedLocations'
>;

const persistOptions: PersistOptions<GameState, PersistedGameState> = {
  name: 'cozy-fishing-save',
  version: 1,
  partialize: (state) => ({
    balance: state.balance,
    inventory: state.inventory,
    equipment: state.equipment,
    keepnet: state.keepnet,
    records: state.records,
    currentLocation: state.currentLocation,
    unlockedLocations: state.unlockedLocations,
  }),
};

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      balance: 100,
      inventory: {
        rods: ['bamboo'],
        lines: ['line2lb'],
        baits: ['bread'],
      },
      equipment: {
        rodId: 'bamboo',
        lineId: 'line2lb',
        baitId: 'bread',
      },
      keepnet: [],
      records: {},
      currentLocation: 'villagePond',
      unlockedLocations: ['villagePond'],
      lastCatch: null,

      buyRod: (id) => {
        const { balance, inventory, equipment } = get();
        const rod = RODS_BY_ID[id];
        if (inventory.rods.includes(id) || balance < rod.price) {
          return false;
        }
        set({
          balance: balance - rod.price,
          inventory: { ...inventory, rods: [...inventory.rods, id] },
          equipment: { ...equipment, rodId: id },
        });
        return true;
      },

      buyLine: (id) => {
        const { balance, inventory, equipment } = get();
        const line = LINES_BY_ID[id];
        if (inventory.lines.includes(id) || balance < line.price) {
          return false;
        }
        set({
          balance: balance - line.price,
          inventory: { ...inventory, lines: [...inventory.lines, id] },
          equipment: { ...equipment, lineId: id },
        });
        return true;
      },

      buyBait: (id) => {
        const { balance, inventory, equipment } = get();
        const bait = BAITS_BY_ID[id];
        if (inventory.baits.includes(id) || balance < bait.price) {
          return false;
        }
        set({
          balance: balance - bait.price,
          inventory: { ...inventory, baits: [...inventory.baits, id] },
          equipment: { ...equipment, baitId: id },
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
        if (!state.inventory.baits.includes(id)) {
          return false;
        }
        set({ equipment: { ...state.equipment, baitId: id } });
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
    }),
    persistOptions,
  ),
);
