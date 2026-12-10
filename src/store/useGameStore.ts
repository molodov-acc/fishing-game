import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PersistOptions } from 'zustand/middleware';
import {
  BAITS_BY_ID,
  HOOKS_BY_ID,
  LINES_BY_ID,
  REELS_BY_ID,
  RODS_BY_ID,
} from '../data/gameData';
import { LOCATIONS_BY_ID } from '../data/locations';
import { evaluateAchievements } from '../game/achievements';
import type {
  AchievementContext,
  AchievementState,
  BaitId,
  CaughtFish,
  CatchRecord,
  Equipment,
  FishId,
  GameStats,
  HookId,
  Inventory,
  LineId,
  LocationId,
  ReelId,
  RodId,
  UnlockedAchievement,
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
  achievements: AchievementState;
  stats: GameStats;
  lastAchievement: UnlockedAchievement | null;
  playTimeSec: number;
  weatherSeed: number;

  buyRod: (id: RodId) => boolean;
  buyLine: (id: LineId) => boolean;
  buyReel: (id: ReelId) => boolean;
  buyHook: (id: HookId) => boolean;
  buyBait: (id: BaitId) => boolean;
  equipRod: (id: RodId) => boolean;
  equipLine: (id: LineId) => boolean;
  equipReel: (id: ReelId) => boolean;
  equipHook: (id: HookId) => boolean;
  equipBait: (id: BaitId) => boolean;
  consumeBait: () => boolean;
  unlockLocation: (id: LocationId) => boolean;
  setLocation: (id: LocationId) => void;
  addCatch: (item: CaughtFish) => void;
  dismissCatch: () => void;
  sellAll: () => number;
  toggleSound: () => void;
  bumpStat: (kind: keyof GameStats) => void;
  checkAchievements: () => void;
  dismissAchievement: () => void;
  syncPlayTime: (sec: number) => void;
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
  | 'achievements'
  | 'stats'
  | 'playTimeSec'
  | 'weatherSeed'
>;

const persistOptions: PersistOptions<GameState, PersistedGameState> = {
  name: 'cozy-fishing-save',
  version: 5,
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
    achievements: state.achievements,
    stats: state.stats,
    playTimeSec: state.playTimeSec,
    weatherSeed: state.weatherSeed,
  }),
  migrate: (persistedState, version) => {
    const persisted = persistedState as Record<string, unknown>;
    let migrated: Record<string, unknown> = persisted;

    // 1 → 2: появление inventory (rods/lines), equipment (rod/line/bait) и baitStock.
    if (version < 2) {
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
      const equippedBait = legacyEquipment?.baitId ?? 'bread';
      const equipment: Partial<Equipment> = {
        rodId: legacyEquipment?.rodId ?? 'bamboo',
        lineId: legacyEquipment?.lineId ?? 'line2lb',
        baitId: (baitStock[equippedBait] ?? 0) > 0 ? equippedBait : 'bread',
      };

      migrated = {
        ...persisted,
        inventory: {
          rods: legacyInventory?.rods ?? ['bamboo'],
          lines: legacyInventory?.lines ?? ['line2lb'],
        },
        equipment,
        baitStock,
        soundEnabled: true,
      };
    }

    // Нормализация: катушка и крючок должны быть всегда (защита от битых сейвов,
    // например записанных промежуточным HMR-состоянием без `reelId`/`hookId`).
    const inv = (migrated.inventory ?? {}) as Partial<Inventory>;
    const eq = (migrated.equipment ?? {}) as Partial<Equipment>;
    migrated = {
      ...migrated,
      inventory: {
        rods: inv.rods ?? ['bamboo'],
        lines: inv.lines ?? ['line2lb'],
        reels: inv.reels ?? ['reelBasic'],
        hooks: inv.hooks ?? ['hookStandard'],
      },
      equipment: {
        rodId: eq.rodId ?? 'bamboo',
        lineId: eq.lineId ?? 'line2lb',
        reelId: eq.reelId ?? 'reelBasic',
        hookId: eq.hookId ?? 'hookStandard',
        baitId: eq.baitId ?? 'bread',
      },
    };

    // 5: достижения, счётчики, игровые часы и семя погоды.
    const stats = (migrated.stats ?? {}) as Partial<GameStats>;
    const legacyRecords = (migrated.records ?? {}) as Record<string, { count?: number }>;
    const caughtFromRecords = Object.values(legacyRecords).reduce(
      (sum, item) => sum + (item?.count ?? 0),
      0,
    );
    migrated = {
      ...migrated,
      achievements: (migrated.achievements ?? {}) as AchievementState,
      stats: {
        totalCaught: stats.totalCaught ?? caughtFromRecords,
        totalEarned: stats.totalEarned ?? 0,
        perfectHooks: stats.perfectHooks ?? 0,
        snapped: stats.snapped ?? 0,
        escaped: stats.escaped ?? 0,
        recordsBroken: stats.recordsBroken ?? 0,
      },
      playTimeSec: typeof migrated.playTimeSec === 'number' ? migrated.playTimeSec : 0,
      weatherSeed:
        typeof migrated.weatherSeed === 'number'
          ? migrated.weatherSeed
          : Math.floor(Math.random() * 1_000_000),
    };

    return migrated as unknown as PersistedGameState;
  },
};

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      balance: 100,
      inventory: {
        rods: ['bamboo'],
        lines: ['line2lb'],
        reels: ['reelBasic'],
        hooks: ['hookStandard'],
      },
      equipment: {
        rodId: 'bamboo',
        lineId: 'line2lb',
        reelId: 'reelBasic',
        hookId: 'hookStandard',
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
      achievements: {},
      stats: {
        totalCaught: 0,
        totalEarned: 0,
        perfectHooks: 0,
        snapped: 0,
        escaped: 0,
        recordsBroken: 0,
      },
      lastAchievement: null,
      playTimeSec: 0,
      weatherSeed: Math.floor(Math.random() * 1_000_000),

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
        get().checkAchievements();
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
        get().checkAchievements();
        return true;
      },

      buyReel: (id) => {
        const { balance, inventory } = get();
        const reel = REELS_BY_ID[id];
        if (inventory.reels.includes(id) || balance < reel.price) {
          return false;
        }
        set({
          balance: balance - reel.price,
          inventory: { ...inventory, reels: [...inventory.reels, id] },
        });
        get().checkAchievements();
        return true;
      },

      buyHook: (id) => {
        const { balance, inventory } = get();
        const hook = HOOKS_BY_ID[id];
        if (inventory.hooks.includes(id) || balance < hook.price) {
          return false;
        }
        set({
          balance: balance - hook.price,
          inventory: { ...inventory, hooks: [...inventory.hooks, id] },
        });
        get().checkAchievements();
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

      equipReel: (id) => {
        const state = get();
        if (!state.inventory.reels.includes(id)) {
          return false;
        }
        set({ equipment: { ...state.equipment, reelId: id } });
        return true;
      },

      equipHook: (id) => {
        const state = get();
        if (!state.inventory.hooks.includes(id)) {
          return false;
        }
        set({ equipment: { ...state.equipment, hookId: id } });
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
        get().checkAchievements();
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
            stats: {
              ...state.stats,
              totalCaught: state.stats.totalCaught + 1,
              recordsBroken: state.stats.recordsBroken + (isRecord ? 1 : 0),
            },
          };
        });
        get().checkAchievements();
      },

      dismissCatch: () => set({ lastCatch: null }),

      sellAll: () => {
        const { keepnet, balance, stats } = get();
        const total = keepnet.reduce((sum, item) => sum + item.price, 0);
        if (total <= 0) {
          return 0;
        }
        set({
          balance: balance + total,
          keepnet: [],
          stats: { ...stats, totalEarned: stats.totalEarned + total },
        });
        get().checkAchievements();
        return total;
      },

      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),

      bumpStat: (kind) => {
        set((state) => ({ stats: { ...state.stats, [kind]: state.stats[kind] + 1 } }));
        get().checkAchievements();
      },

      checkAchievements: () => {
        const state = get();
        const context: AchievementContext = {
          balance: state.balance,
          inventory: state.inventory,
          unlockedLocations: state.unlockedLocations,
          records: state.records,
          stats: state.stats,
        };
        const newly = evaluateAchievements(context, state.achievements);
        if (newly.length === 0) {
          return;
        }
        const now = Date.now();
        const nextAchievements: AchievementState = { ...state.achievements };
        let reward = 0;
        let last: UnlockedAchievement = {
          id: newly[0].id,
          name: newly[0].name,
          icon: newly[0].icon,
          reward: newly[0].reward,
          unlockedAt: now,
        };
        for (const achievement of newly) {
          nextAchievements[achievement.id] = { unlockedAt: now };
          reward += achievement.reward;
          last = {
            id: achievement.id,
            name: achievement.name,
            icon: achievement.icon,
            reward: achievement.reward,
            unlockedAt: now,
          };
        }
        set({
          achievements: nextAchievements,
          balance: state.balance + reward,
          lastAchievement: last,
        });
      },

      dismissAchievement: () => set({ lastAchievement: null }),

      syncPlayTime: (sec) => set({ playTimeSec: sec }),
    }),
    persistOptions,
  ),
);
