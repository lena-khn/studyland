import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';
import { uid } from '@/lib/utils';
import type { SoundId } from '@/lib/audio';

export interface SoundPreset {
  id: string;
  name: string;
  volumes: Partial<Record<SoundId, number>>;
}

interface SoundState {
  volumes: Partial<Record<SoundId, number>>;
  master: number;
  muted: boolean;
  playing: boolean; // user explicitly started audio (browsers require a gesture)
  presets: SoundPreset[];
  setVolume: (id: SoundId, v: number) => void;
  setMaster: (v: number) => void;
  toggleMute: () => void;
  setPlaying: (p: boolean) => void;
  savePreset: (name: string) => void;
  loadPreset: (id: string) => void;
  deletePreset: (id: string) => void;
  silence: () => void;
}

export const BUILTIN_PRESETS: SoundPreset[] = [
  { id: 'rainy-window', name: 'Rainy café window', volumes: { rain: 0.5, cafe: 0.25 } },
  { id: 'rainy-study', name: 'Rainy study', volumes: { rain: 0.6, thunder: 0.25, fireplace: 0.2 } },
  { id: 'cozy-cafe', name: 'Cozy café', volumes: { cafe: 0.55, keyboard: 0.2, rain: 0.15 } },
  { id: 'seaside', name: 'Seaside', volumes: { ocean: 0.6, wind: 0.2, birds: 0.15 } },
  { id: 'deep-focus', name: 'Deep focus', volumes: { brown: 0.5 } },
  { id: 'starry-night', name: 'Starry night', volumes: { crickets: 0.55, wind: 0.12 } },
];

/** StudyLand Plus sound collections (ids listed in PLUS_CONTENT.sound). */
export const PLUS_PRESETS: SoundPreset[] = [
  { id: 'plus-tokyo-night', name: 'Tokyo night', volumes: { city: 0.5, rain: 0.45, keyboard: 0.12 } },
  { id: 'plus-greenhouse-mist', name: 'Greenhouse mist', volumes: { stream: 0.45, birds: 0.18, chimes: 0.25 } },
  { id: 'plus-library-hush', name: 'Library hush', volumes: { pages: 0.6, rain: 0.12 } },
  { id: 'plus-cabin-snow', name: 'Cabin in the snow', volumes: { fireplace: 0.5, wind: 0.3, chimes: 0.12 } },
  { id: 'plus-sea-cafe', name: 'Seaside café', volumes: { ocean: 0.45, cafe: 0.3, chimes: 0.15 } },
  { id: 'plus-train-rain', name: 'Night train', volumes: { train: 0.55, rain: 0.3 } },
];

export const useSound = create<SoundState>()(
  persist(
    (set, get) => ({
      volumes: {},
      master: 0.8,
      muted: false,
      playing: false,
      presets: [],
      setVolume: (id, v) => set({ volumes: { ...get().volumes, [id]: Math.max(0, Math.min(1, v)) }, playing: true }),
      setMaster: (v) => set({ master: Math.max(0, Math.min(1, v)) }),
      toggleMute: () => set({ muted: !get().muted }),
      setPlaying: (p) => set({ playing: p }),
      savePreset: (name) => set({ presets: [...get().presets, { id: uid('pre'), name: name.trim().slice(0, 30) || 'My mix', volumes: get().volumes }] }),
      loadPreset: (id) => {
        const p = [...BUILTIN_PRESETS, ...PLUS_PRESETS, ...get().presets].find((x) => x.id === id);
        if (p) set({ volumes: { ...p.volumes }, playing: true, muted: false });
      },
      deletePreset: (id) => set({ presets: get().presets.filter((p) => p.id !== id) }),
      silence: () => set({ volumes: {} }),
    }),
    {
      name: 'sl-sound',
      storage: createJSONStorage(() => idbStorage),
      // Restore the last mix, but never auto-play on load (needs a user gesture).
      partialize: (s) => ({ volumes: s.volumes, master: s.master, muted: s.muted, presets: s.presets }),
    },
  ),
);
