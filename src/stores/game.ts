import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';
import { wantsNotification } from '@/stores/settings';
import { allowanceOf, openLimit, usePlus, withinLimit } from '@/stores/plus';
import { uid } from '@/lib/utils';
import { emptyWallet, grant, spend, type RewardKind, type RewardResult, type Txn, type Wallet } from '@/game/economy';
import { ECONOMY, stepFromMinutes, unlockHours, unlockLabel } from '@/game/config';
import { CATALOG_BY_ID, LAND_UPGRADES, getItem, isOneTime } from '@/engine/catalog';
import { countRooms, placedCounts } from '@/engine/layout';
import { emptyHouse, starterPlots, type HouseLayout } from '@/engine/types';
import { canBuyBlocks, purchasedCount, quote, withBlocks, type BlockKey } from '@/engine/land';
import { DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { cloud } from '@/services/cloud';
import { setAnalyticsChild, track, trackOnce } from '@/services/analytics';
import { studiedTogether, type CompanionBook, type Pal } from '@/game/companions';
import { landLimitReason, roomLimitReason } from '@/game/access';

export type NotifType = 'session' | 'break' | 'deadline' | 'exam' | 'achievement' | 'friend' | 'unlock' | 'weekly' | 'system';
export interface Notif {
  id: string;
  type: NotifType;
  title: string;
  body?: string;
  at: number;
  read: boolean;
  link?: string;
  /** one notice per topic: a newer one replaces the older ("exam in 2 days" → "exam tomorrow") */
  topic?: string;
  /** the server's id for notices that came from other people; kept so one is never shown twice */
  sid?: string;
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
  companion: {
    kind: CompanionKind;
    name: string;
    accessory: string;
    /** StudyLand Plus coat (kept after Plus ends) */
    coat?: string;
    /** companions out beside the main one (up to two, with Plus) */
    pals?: Pal[];
    /** names you gave and minutes studied together, for every companion you've had out */
    book?: CompanionBook;
  };
  companionsOwned: CompanionKind[];
  accessoriesOwned: string[];
  wallet: Wallet;
  owned: Record<string, number>;
  house: HouseLayout;
  snapshots: HouseSnapshot[];
  achievements: Record<string, number>;
  notifications: Notif[];
  /** reminders already given, so deleting one doesn't bring it back */
  reminded: string[];
  lastToast: { id: string; text: string; points?: number } | null;

  // transient (not persisted)
  past: HouseLayout[];
  future: HouseLayout[];

  completeOnboarding: (p: { displayName: string; goals: string[]; avatar: AvatarConfig; companion: CompanionKind; plotId: number; ageGroup: 'child' | 'teen' | 'adult' }) => void;
  updateProfile: (p: Partial<Profile>) => void;
  setAvatar: (a: AvatarConfig) => void;
  setCompanion: (c: Partial<GameState['companion']>) => void;
  /** Make another adopted companion the main one; they keep the name you gave them. */
  chooseCompanion: (kind: CompanionKind) => void;
  /** Bring an adopted companion out beside the main one, or send them in for a rest. */
  togglePal: (kind: CompanionKind) => void;
  /** A counted focus session with whoever is out. */
  studiedWithCompanions: (minutes: number) => void;
  reward: (req: { key: string; kind: RewardKind; points: number; studyMin?: number; label: string; meta?: { minutes?: number } }) => RewardResult;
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
  /** Adds a notice unless its kind is switched off in Settings. Returns whether it was added. */
  notify: (n: Omit<Notif, 'id' | 'at' | 'read'> & { at?: number }) => boolean;
  markRead: (ids: string[]) => void;
  markAllRead: () => void;
  clearRead: () => void;
  markReminded: (key: string) => void;
  clearNotification: (id: string) => void;
  toast: (text: string, points?: number) => void;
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
  reminded: [] as string[],
  lastToast: null,
  past: [] as HouseLayout[],
  future: [] as HouseLayout[],
});

export const PLUS_REASON = 'Part of StudyLand Plus.';
/**
 * Can this item be used (bought, or placed beyond what you own)? Plus pieces you already own always
 * stay usable, with or without Plus; `need` is how many a layout wants, when that's known.
 */
export function meetsRequirement(itemId: string, owned: Record<string, number>, studyMin: number, need = 1): { ok: boolean; reason?: string; plus?: boolean } {
  const item = getItem(itemId);
  if (!item) return { ok: false, reason: 'Unknown item.' };
  if (item.plus && !usePlus.getState().ent.plus && !((owned[itemId] ?? 0) >= need)) return { ok: false, reason: PLUS_REASON, plus: true };
  const req = item.requires;
  if (req?.level && stepFromMinutes(studyMin) < req.level) return { ok: false, reason: `${unlockLabel(req.level)}.` };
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
        // signed in? the server needs these too (age group decides community access and who may buy Plus)
        void cloud.saveProfile({ display_name: displayName, avatar, companion: { kind: companion, name, accessory: 'none' }, age_group: ageGroup, plot_id: plotId });
        get().reward({ key: 'starter', kind: 'starter', points: ECONOMY.starterPoints, label: 'Welcome gift' });
        setAnalyticsChild(ageGroup === 'child');
        track('onboarding-finished');
        track('companion-chosen', { feature: companion });
        get().takeSnapshot('Empty land');
        get().notify({ type: 'system', title: 'Welcome to your land!', body: 'Finish a focus session to earn Study Points, then start building.', link: '/app' });
      },

      updateProfile: (p) => set({ profile: { ...get().profile, ...p } }),
      setAvatar: (a) => set({ avatar: a }),
      setCompanion: (c) => {
        const companion = { ...get().companion, ...c };
        // a new name is remembered, so switching companions never loses it
        if (c.name) companion.book = { ...companion.book, [companion.kind]: [c.name, companion.book?.[companion.kind]?.[1] ?? 0] };
        set({ companion });
        void cloud.saveProfile({ companion });
      },

      chooseCompanion: (kind) => {
        const { companion: c, companionsOwned } = get();
        if (kind === c.kind || !companionsOwned.includes(kind)) return;
        const pal = c.pals?.find((p) => p.kind === kind);
        const name = c.book?.[kind]?.[0] ?? pal?.name ?? COMPANION_NAMES[kind];
        // if they were already out, the two simply swap places
        const pals = (c.pals ?? []).map((p) => (p.kind === kind ? { kind: c.kind, name: c.name, accessory: c.accessory, ...(c.coat ? { coat: c.coat } : {}) } : p));
        const book = { ...c.book, [c.kind]: [c.name, c.book?.[c.kind]?.[1] ?? 0], [kind]: [name, c.book?.[kind]?.[1] ?? 0] } as CompanionBook;
        const companion = { kind, name, accessory: pal?.accessory ?? c.accessory, coat: pal ? pal.coat : c.coat, pals, book };
        set({ companion });
        void cloud.saveProfile({ companion });
      },
      togglePal: (kind) => {
        const { companion: c, companionsOwned } = get();
        const out = c.pals ?? [];
        const on = out.some((p) => p.kind === kind);
        if (!on && (kind === c.kind || !companionsOwned.includes(kind) || out.length + 2 > allowanceOf('active-companions').limit)) return;
        const pals = on ? out.filter((p) => p.kind !== kind) : [...out, { kind, name: c.book?.[kind]?.[0] ?? COMPANION_NAMES[kind], accessory: 'none' }];
        const companion = { ...c, pals };
        set({ companion });
        void cloud.saveProfile({ companion });
      },
      studiedWithCompanions: (minutes) => {
        const c = get().companion;
        const { book, reached } = studiedTogether(c.book ?? {}, [{ kind: c.kind, name: c.name }, ...(c.pals ?? [])], minutes);
        const companion = { ...c, book };
        set({ companion });
        void cloud.saveProfile({ companion });
        for (const r of reached) get().notify({ type: 'unlock', title: `A new photo with ${r.name}`, body: r.title, link: '/app/companions' });
      },

      reward: (req) => {
        const res = grant(get().wallet, { key: req.key, kind: req.kind, points: req.points, studyMin: req.studyMin, label: req.label, id: uid('txn') });
        if (res.granted) {
          set({ wallet: res.wallet });
          if (res.points > 0) get().toast(req.label, res.points);
          if (res.points > 0 && req.kind === 'focus') trackOnce('first-reward');
          if (res.unlocked) get().notify({ type: 'unlock', title: 'New pieces unlocked', body: `${unlockHours(res.unlocked)} hours of focus. Have a look in Build.`, link: '/app/build' });
          // the server keeps counted study minutes in its `xp` column
          cloud.reward(req).then((server) => server && set({ wallet: { ...get().wallet, points: server.points, studyMin: server.xp } }));
        }
        return res;
      },

      buy: (itemId, qty = 1) => {
        const s = get();
        const item = CATALOG_BY_ID[itemId];
        if (!item) return { ok: false, reason: 'Unknown item.' };
        // buying more Plus pieces needs Plus (the server checks this again)
        if (item.plus && !usePlus.getState().ent.plus) return { ok: false, reason: PLUS_REASON };
        const req = meetsRequirement(itemId, s.owned, s.wallet.studyMin);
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
        const chk = canBuyBlocks(s.house, blocks, s.wallet.studyMin);
        if (!chk.ok) return chk;
        if (!withinLimit('land-blocks', purchasedCount(s.house) + blocks.length)) return { ok: false, reason: landLimitReason() };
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
        // your starter is yours for good; everyone after that is adopted with Plus (purchase_item checks again)
        if (!usePlus.getState().ent.plus) return { ok: false, reason: PLUS_REASON };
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
        // a new room past the Free limit; houses that already have more keep them (save_house checks again)
        const cap = allowanceOf('house-rooms');
        if (!cap.unlimited) {
          const rooms = countRooms(next);
          if (rooms > cap.limit && rooms > countRooms(s.house)) {
            openLimit('house-rooms');
            return { ok: false, reason: roomLimitReason() };
          }
        }
        const used = placedCounts(next);
        const missing: Array<[string, number]> = [];
        let cost = 0;
        for (const [id, n] of Object.entries(used)) {
          const have = s.owned[id] ?? 0;
          if (n > have) {
            const item = getItem(id);
            if (!item) return { ok: false, reason: 'Unknown item in layout.' };
            const req = meetsRequirement(id, s.owned, s.wallet.studyMin, n);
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
        if (missing.length) trackOnce('first-decoration');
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
        if (points > 0) get().reward({ key: `ach:${id}`, kind: 'achievement', points, label: `Achievement · ${title}` });
        cloud.unlockAchievement(id);
      },

      notify: (n) => {
        if (!wantsNotification(n.type)) return false;
        const list = get().notifications;
        if (n.sid && list.some((x) => x.sid === n.sid)) return false;
        const rest = n.topic ? list.filter((x) => x.topic !== n.topic) : list;
        set({ notifications: [{ ...n, id: uid('n'), at: n.at ?? Date.now(), read: false }, ...rest].slice(0, 200) });
        return true;
      },
      markRead: (ids) => set({ notifications: get().notifications.map((n) => (ids.includes(n.id) && !n.read ? { ...n, read: true } : n)) }),
      clearRead: () => set({ notifications: get().notifications.filter((n) => !n.read) }),
      markReminded: (key) => set({ reminded: [...get().reminded.filter((k) => k !== key), key].slice(-200) }),
      markAllRead: () => set({ notifications: get().notifications.map((n) => ({ ...n, read: true })) }),
      clearNotification: (id) => set({ notifications: get().notifications.filter((n) => n.id !== id) }),
      toast: (text, points) => set({ lastToast: { id: uid(), text, points } }),
      dismissToast: () => set({ lastToast: null }),
      takeSnapshot: (label) => set({ snapshots: [...get().snapshots, { at: Date.now(), label, house: get().house }].slice(-30) }),
      importState: (s) => set(s),
      resetAll: () => set({ ...initial() }),
    }),
    {
      name: 'sl-game',
      version: 5,
      // v2: land became block-based. Existing square plots keep every tile they had.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<GameState>;
        if (version < 2 && p.house && !p.house.plots) p.house = { ...p.house, plots: starterPlots(p.house.land || 8) };
        // v3: separate exterior categories; everyone starts with lap siding
        if (version < 3 && p.owned && !p.owned['facade-siding']) p.owned = { ...p.owned, 'facade-siding': 1 };
        // v4: XP became hours studied. Minutes are rebuilt from the session history on start (see engine.ts).
        if (version < 4 && p.wallet) {
          const { xp, ...w } = p.wallet as typeof p.wallet & { xp?: number };
          void xp;
          p.wallet = { ...w, studyMin: 0, txns: (w.txns ?? []).map(({ xp: _x, ...t }: Txn & { xp?: number }) => (void _x, t)) };
        }
        // v5: reminders used to carry their own key in the text ("… (remind:ev-1:2)")
        if (version < 5 && p.notifications)
          p.notifications = p.notifications.map((n) => {
            const m = n.body?.match(/\s*\(remind:(.+):\d+\)/);
            return m ? { ...n, body: n.body!.replace(m[0], ''), topic: `remind:${m[1]}` } : n;
          });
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
