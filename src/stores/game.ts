import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';
import { usePlus } from '@/stores/plus';
import { uid } from '@/lib/utils';
import { emptyWallet, grant, spend, type RewardKind, type RewardResult, type Wallet } from '@/game/economy';
import { ECONOMY, levelFromXp } from '@/game/config';
import { CATALOG_BY_ID, LAND_UPGRADES, getItem, isOneTime } from '@/engine/catalog';
import { placedCounts } from '@/engine/layout';
import { emptyHouse, starterPlots, type HouseLayout } from '@/engine/types';
import { canBuyBlocks, quote, withBlocks, type BlockKey } from '@/engine/land';
import { DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { cloud } from '@/services/cloud';
import { isPlus } from '@/game/plans';

export type NotifType = 'session' | 'break' | 'deadline' | 'exam' | 'achievement' | 'friend' | 'unlock' | 'weekly' | 'system';
export interface Notif {
  id: string;
  type: NotifType;
  title: string;
  body?: string;
  at: number;
  read: boolean;
  link?: string;
}

export interface Profile {
  displayName: string;
  username: string;
  bio: string;
  createdAt: number;
  onboarded: boolean;
  tutorialStep: number; // 0..N, -1 = done
  goals: string[];
  plotId: number | null;
  ageGroup: 'child' | 'teen' | 'adult' | null; // used for community access rules
  favoriteItems: string[];
  /** Natural surroundings chosen during onboarding — purely cosmetic, identical build area. */
  landTheme?: 'meadow' | 'forest' | 'riverside' | 'blossom' | 'countryside';
}

export interface HouseSnapshot {
  at: number;
  label: string;
  house: HouseLayout;
}

interface GameState {
  profile: Profile;
  avatar: AvatarConfig;
  companion: { kind: CompanionKind; name: string; accessory: string; /** StudyLand Plus coat (kept after Plus ends) */ coat?: string };
  companionsOwned: CompanionKind[];
  accessoriesOwned: string[];
  wallet: Wallet;
  owned: Record<string, number>;
  house: HouseLayout;
  snapshots: HouseSnapshot[];
  achievements: Record<string, number>;
  notifications: Notif[];
  lastToast: { id: string; text: string; points?: number; xp?: number } | null;

  // transient (not persisted)
  past: HouseLayout[];
  future: HouseLayout[];

  completeOnboarding: (p: { displayName: string; goals: string[]; avatar: AvatarConfig; companion: CompanionKind; plotId: number; ageGroup: 'child' | 'teen' | 'adult' }) => void;
  updateProfile: (p: Partial<Profile>) => void;
  setAvatar: (a: AvatarConfig) => void;
  setCompanion: (c: Partial<GameState['companion']>) => void;
  reward: (req: { key: string; kind: RewardKind; points: number; xp: number; label: string; meta?: { minutes?: number } }) => RewardResult;
  buy: (itemId: string, qty?: number) => { ok: boolean; reason?: string };
  /** Buy one or more connected land blocks (Build Mode → Land). Validated locally and on the server. */
  buyLand: (blocks: BlockKey[]) => { ok: boolean; reason?: string; spent?: number };
  /** Blocks bought in the last few seconds — the scene plays a grass-growing animation on them. */
  freshLand: BlockKey[];
  buyCompanion: (kind: CompanionKind, price: number) => { ok: boolean; reason?: string };
  buyAccessory: (id: string, price: number) => { ok: boolean; reason?: string };
  commitHouse: (next: HouseLayout, opts?: { label?: string; skipHistory?: boolean }) => { ok: boolean; reason?: string; spent?: number };
  undo: () => void;
  redo: () => void;
  setPaint: (paintId: string) => { ok: boolean; reason?: string };
  /** Apply house-wide exterior choices (paint, wall material, roof colour, decorations). Everything must be owned. */
  setExterior: (patch: { paint?: string; facade?: string; roofColor?: string | null; decor?: string[] }) => { ok: boolean; reason?: string };
  unlockAchievement: (id: string, title: string, points: number) => void;
  notify: (n: Omit<Notif, 'id' | 'at' | 'read'>) => void;
  markAllRead: () => void;
  clearNotification: (id: string) => void;
  toast: (text: string, points?: number, xp?: number) => void;
  dismissToast: () => void;
  takeSnapshot: (label: string) => void;
  importState: (s: Partial<GameState>) => void;
  resetAll: () => void;
}

const initial = () => ({
  profile: {
    displayName: '',
    username: '',
    bio: '',
    createdAt: Date.now(),
    onboarded: false,
    tutorialStep: 0,
    goals: [],
    plotId: null,
    ageGroup: null,
    favoriteItems: [],
  } as Profile,
  avatar: DEFAULT_AVATAR,
  companion: { kind: 'cat' as CompanionKind, name: 'Mochi', accessory: 'none' },
  companionsOwned: [] as CompanionKind[],
  accessoriesOwned: [] as string[],
  wallet: emptyWallet(),
  owned: { 'paint-cream': 1, 'facade-siding': 1 } as Record<string, number>,
  house: emptyHouse(6),
  freshLand: [] as BlockKey[],
  snapshots: [] as HouseSnapshot[],
  achievements: {} as Record<string, number>,
  notifications: [] as Notif[],
  lastToast: null,
  past: [] as HouseLayout[],
  future: [] as HouseLayout[],
});

export const PLUS_REASON = 'Part of StudyLand Plus.';
/**
 * Can this item be used (bought, or placed beyond what you own)? Plus pieces you
 * already own always stay usable, with or without Plus.
 */
export function meetsRequirement(itemId: string, owned: Record<string, number>, xp: number): { ok: boolean; reason?: string; plus?: boolean } {
  const item = getItem(itemId);
  if (!item) return { ok: false, reason: 'Unknown item.' };
  if (item.plus && !usePlus.getState().ent.plus && !((owned[itemId] ?? 0) > 0)) return { ok: false, reason: PLUS_REASON, plus: true };
  const req = item.requires;
  if (req?.level && levelFromXp(xp) < req.level) return { ok: false, reason: `Unlocks at level ${req.level}.` };
  if (req?.upgrade && !owned[req.upgrade]) return { ok: false, reason: `Requires ${getItem(req.upgrade)?.name ?? req.upgrade}.` };
  return { ok: true };
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initial(),

      completeOnboarding: ({ displayName, goals, avatar, companion, plotId, ageGroup }) => {
        const s = get();
        const name = COMPANION_NAMES[companion];
        set({
          profile: { ...s.profile, displayName, goals, plotId, ageGroup, onboarded: true, tutorialStep: 0, createdAt: s.profile.createdAt || Date.now() },
          avatar,
          companion: { kind: companion, name, accessory: 'none' },
          companionsOwned: Array.from(new Set([...s.companionsOwned, companion])),
        });
        get().reward({ key: 'starter', kind: 'starter', points: ECONOMY.starterPoints, xp: 0, label: 'Welcome gift' });
        get().takeSnapshot('Empty land');
        get().notify({ type: 'system', title: 'Welcome to your land!', body: 'Finish a focus session to earn Study Points, then start building.', link: '/app' });
      },

      updateProfile: (p) => set({ profile: { ...get().profile, ...p } }),
      setAvatar: (a) => set({ avatar: a }),
      setCompanion: (c) => set({ companion: { ...get().companion, ...c } }),

      reward: (req) => {
        const res = grant(get().wallet, { key: req.key, kind: req.kind, points: req.points, xp: req.xp, label: req.label, id: uid('txn') });
        if (res.granted) {
          set({ wallet: res.wallet });
          if (res.points > 0 || res.xp > 0) get().toast(req.label, res.points, res.xp);
          if (res.levelUp) get().notify({ type: 'unlock', title: `You reached level ${res.levelUp}!`, body: 'New items may be unlocked in the shop.', link: '/app/shop' });
          cloud.reward(req).then((server) => server && set({ wallet: { ...get().wallet, points: server.points, xp: server.xp } }));
        }
        return res;
      },

      buy: (itemId, qty = 1) => {
        const s = get();
        const item = CATALOG_BY_ID[itemId];
        if (!item) return { ok: false, reason: 'Unknown item.' };
        // buying more Plus pieces needs Plus (the server checks this again)
        if (item.plus && !usePlus.getState().ent.plus) return { ok: false, reason: PLUS_REASON };
        const req = meetsRequirement(itemId, s.owned, s.wallet.xp);
        if (!req.ok) return req;
        if (item.retired) return { ok: false, reason: 'Land now grows block by block — open Build mode → Land.' };
        if (isOneTime(item) && s.owned[itemId]) return { ok: false, reason: 'Already unlocked.' };
        const q = isOneTime(item) ? 1 : Math.max(1, Math.min(50, Math.floor(qty)));
        const cost = item.price * q;
        const r = spend(s.wallet, cost, `${item.name}${q > 1 ? ` ×${q}` : ''}`, uid('txn'), uid('buy'));
        if (!r.ok) return r;
        let house = s.house;
        const land = LAND_UPGRADES.find((l) => l.id === itemId);
        if (land) house = { ...house, land: Math.max(house.land, land.size) };
        set({ wallet: r.wallet, owned: { ...s.owned, [itemId]: (s.owned[itemId] ?? 0) + q }, house });
        cloud.purchase(itemId, q).then((server) => server && set({ wallet: { ...get().wallet, points: server.points } }));
        return { ok: true };
      },

      buyLand: (blocks) => {
        const s = get();
        const chk = canBuyBlocks(s.house, blocks, s.wallet.xp);
        if (!chk.ok) return chk;
        const { total } = quote(s.house, blocks.length);
        const label = blocks.length === 1 ? 'Land expansion' : `Land expansion ×${blocks.length}`;
        const request = uid('land');
        const r = spend(s.wallet, total, label, uid('txn'), request);
        if (!r.ok) return r;
        const house = withBlocks(s.house, blocks);
        set({ wallet: r.wallet, house, freshLand: blocks });
        window.setTimeout(() => set({ freshLand: [] }), 2200);
        get().notify({ type: 'unlock', title: 'Your land grew!', body: `${blocks.length * 4} new tiles of fresh grass to build on.`, link: '/app/build' });
        cloud.buyLand(blocks).then((server) => {
          if (!server) return;
          set({ wallet: { ...get().wallet, points: server.points }, house: { ...get().house, plots: server.plots } });
        });
        return { ok: true, spent: total };
      },

      buyCompanion: (kind, price) => {
        const s = get();
        if (s.companionsOwned.includes(kind)) return { ok: false, reason: 'Already adopted.' };
        // Plus species need Plus to adopt (the server checks this again in purchase_item)
        if (isPlus('companion', kind) && !usePlus.getState().ent.plus) return { ok: false, reason: PLUS_REASON };
        const r = spend(s.wallet, price, `Adopted ${COMPANION_NAMES[kind]}`, uid('txn'), `companion:${kind}`);
        if (!r.ok) return r;
        set({ wallet: r.wallet, companionsOwned: [...s.companionsOwned, kind] });
        cloud.purchase(`companion-${kind}`, 1);
        return { ok: true };
      },

      buyAccessory: (id, price) => {
        const s = get();
        if (s.accessoriesOwned.includes(id)) return { ok: false, reason: 'Already owned.' };
        const r = spend(s.wallet, price, `Accessory: ${id}`, uid('txn'), `accessory:${id}`);
        if (!r.ok) return r;
        set({ wallet: r.wallet, accessoriesOwned: [...s.accessoriesOwned, id] });
        cloud.purchase(`accessory-${id}`, 1);
        return { ok: true };
      },

      /**
       * Applies a new layout. Any pieces the layout uses beyond what the player
       * owns are bought automatically (after the UI has shown the cost). Moving
       * or re-placing owned pieces never costs anything.
       */
      commitHouse: (next, opts) => {
        const s = get();
        const used = placedCounts(next);
        const missing: Array<[string, number]> = [];
        let cost = 0;
        for (const [id, n] of Object.entries(used)) {
          const have = s.owned[id] ?? 0;
          if (n > have) {
            const item = getItem(id);
            if (!item) return { ok: false, reason: 'Unknown item in layout.' };
            const req = meetsRequirement(id, s.owned, s.wallet.xp);
            if (!req.ok) return req;
            missing.push([id, n - have]);
            cost += item.price * (n - have);
          }
        }
        let wallet = s.wallet;
        const owned = { ...s.owned };
        if (cost > 0) {
          const r = spend(wallet, cost, opts?.label ?? 'Construction materials', uid('txn'), uid('build'));
          if (!r.ok) return r;
          wallet = r.wallet;
          missing.forEach(([id, n]) => (owned[id] = (owned[id] ?? 0) + n));
        }
        const firstBuild = Object.keys(s.house.floors).length === 0 && Object.keys(next.floors).length > 0;
        set({
          house: next,
          wallet,
          owned,
          past: opts?.skipHistory ? s.past : [...s.past.slice(-49), s.house],
          future: opts?.skipHistory ? s.future : [],
        });
        if (firstBuild) get().notify({ type: 'unlock', title: 'Your first floor tile!', body: 'Every great home starts with a single tile.' });
        missing.forEach(([id, n]) => cloud.purchase(id, n));
        cloud.saveHouse(next);
        return { ok: true, spent: cost };
      },

      undo: () => {
        const s = get();
        const prev = s.past[s.past.length - 1];
        if (!prev) return;
        // Undo never spends: pieces previously bought stay owned (available in inventory).
        set({ house: prev, past: s.past.slice(0, -1), future: [s.house, ...s.future].slice(0, 50) });
        cloud.saveHouse(prev);
      },
      redo: () => {
        const s = get();
        const next = s.future[0];
        if (!next) return;
        const r = get().commitHouse(next, { skipHistory: true, label: 'Redo' });
        if (r.ok) set({ past: [...s.past, s.house], future: s.future.slice(1) });
      },

      setPaint: (paintId) => {
        const s = get();
        if (!s.owned[paintId]) return { ok: false, reason: 'Unlock this paint in the shop first.' };
        const next = { ...s.house, paint: paintId };
        set({ house: next, past: [...s.past.slice(-49), s.house], future: [] });
        cloud.saveHouse(next);
        return { ok: true };
      },

      setExterior: (patch) => {
        const s = get();
        const free = (id: string) => getItem(id)?.price === 0;
        const ids = [patch.paint, patch.facade, patch.roofColor ?? undefined, ...(patch.decor ?? [])].filter((v): v is string => !!v);
        for (const id of ids) if (!s.owned[id] && !free(id)) return { ok: false, reason: `Unlock ${getItem(id)?.name ?? id} first.` };
        const next = { ...s.house };
        if (patch.paint) next.paint = patch.paint;
        if (patch.facade) next.facade = patch.facade === 'facade-siding' ? undefined : patch.facade;
        if (patch.roofColor !== undefined) next.roofColor = patch.roofColor ?? undefined;
        if (patch.decor) next.decor = patch.decor.length ? [...patch.decor] : undefined;
        set({ house: next, past: [...s.past.slice(-49), s.house], future: [] });
        cloud.saveHouse(next);
        return { ok: true };
      },

      unlockAchievement: (id, title, points) => {
        if (get().achievements[id]) return;
        set({ achievements: { ...get().achievements, [id]: Date.now() } });
        get().notify({ type: 'achievement', title: `Achievement unlocked: ${title}`, link: '/app/achievements' });
        if (points > 0) get().reward({ key: `ach:${id}`, kind: 'achievement', points, xp: 10, label: `Achievement · ${title}` });
        cloud.unlockAchievement(id);
      },

      notify: (n) => set({ notifications: [{ ...n, id: uid('n'), at: Date.now(), read: false }, ...get().notifications].slice(0, 200) }),
      markAllRead: () => set({ notifications: get().notifications.map((n) => ({ ...n, read: true })) }),
      clearNotification: (id) => set({ notifications: get().notifications.filter((n) => n.id !== id) }),
      toast: (text, points, xp) => set({ lastToast: { id: uid(), text, points, xp } }),
      dismissToast: () => set({ lastToast: null }),
      takeSnapshot: (label) => set({ snapshots: [...get().snapshots, { at: Date.now(), label, house: get().house }].slice(-30) }),
      importState: (s) => set(s),
      resetAll: () => set({ ...initial() }),
    }),
    {
      name: 'sl-game',
      version: 3,
      // v2: land became block-based. Existing square plots keep every tile they had.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<GameState>;
        if (version < 2 && p.house && !p.house.plots) p.house = { ...p.house, plots: starterPlots(p.house.land || 8) };
        // v3: separate exterior categories; everyone starts with lap siding
        if (version < 3 && p.owned && !p.owned['facade-siding']) p.owned = { ...p.owned, 'facade-siding': 1 };
        return p as GameState;
      },
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => {
        const { past, future, lastToast, freshLand, ...rest } = s;
        void freshLand;
        void past;
        void future;
        void lastToast;
        return rest;
      },
    },
  ),
);

export const COMPANION_NAMES: Record<CompanionKind, string> = {
  cat: 'Mochi',
  panda: 'Bao',
  llama: 'Lulu',
  capybara: 'Yuzu',
  frog: 'Mossy',
  hamster: 'Nibbles',
  bunny: 'Puff',
  penguin: 'Pip',
  bear: 'Bun',
  star: 'Twinkle',
  cloud: 'Nimbus',
  dog: 'Biscuit',
  fox: 'Maple',
  duckling: 'Sunny',
};

export const available = (owned: Record<string, number>, house: HouseLayout, id: string) => (owned[id] ?? 0) - (placedCounts(house)[id] ?? 0);
