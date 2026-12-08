/**
 * Colour for the Focus scenes.
 *
 * One palette per time of day, built on atmospheric perspective: the further
 * away a layer is, the lighter, bluer and lower in contrast it gets. Greens are
 * sage, not grass-green; skies are dusty, not cyan. Accents (flowers, lamp
 * light, the sun) are the only saturated colours in a scene, so the eye lands
 * on them, then on the timer.
 */
import type { DayPhase } from '@/world/daynight';

export interface ScenePalette {
  /** sky gradient, top → horizon */
  sky: [string, string, string];
  sun: string;
  sunGlow: string;
  cloud: string;
  cloudShade: string;
  /** land, far → near */
  far: string;
  far2: string;
  mid: string;
  midLight: string;
  near: string;
  nearLight: string;
  fg: string;
  trunk: string;
  water: string;
  waterLight: string;
  bloom: [string, string, string];
  /** interiors */
  wall: string;
  wallShade: string;
  trim: string;
  floor: string;
  floorShade: string;
  wood: string;
  woodDark: string;
  fabric: string;
  glow: string;
  /** timer type & quiet UI on top of the scene */
  ink: string;
  inkSoft: string;
  /** 3D light rig */
  light: { key: string; keyI: number; fill: string; fillI: number; sky: string; ground: string; ambI: number; lamp: number };
  night: boolean;
}

export const PALETTES: Record<DayPhase, ScenePalette> = {
  morning: {
    sky: ['#c9d8dc', '#dfe6e1', '#f3eadb'],
    sun: '#fbe7bd',
    sunGlow: '#fff3d6',
    cloud: '#fbf8f1',
    cloudShade: '#e2e4df',
    far: '#c3cfcb',
    far2: '#b2c2ba',
    mid: '#9fb59f',
    midLight: '#b6c8ad',
    near: '#8aa587',
    nearLight: '#a2b993',
    fg: '#6e8c6e',
    trunk: '#8c7462',
    water: '#a9c2c6',
    waterLight: '#dfe9e6',
    bloom: ['#e8b9a8', '#f1dca2', '#ffffff'],
    wall: '#efe5d3',
    wallShade: '#e4d7c1',
    trim: '#f7f0e2',
    floor: '#d8c3a4',
    floorShade: '#c9b192',
    wood: '#c79f78',
    woodDark: '#a37c5a',
    fabric: '#b9c7b5',
    glow: '#ffe7b3',
    ink: '#2b3a32',
    inkSoft: 'rgba(43,58,50,.62)',
    light: { key: '#fff1dc', keyI: 1.7, fill: '#dfe8ff', fillI: 0.55, sky: '#f6efe2', ground: '#c9bba6', ambI: 0.75, lamp: 0 },
    night: false,
  },
  afternoon: {
    sky: ['#b9cfd6', '#d6e2e0', '#eee9dc'],
    sun: '#fff1cc',
    sunGlow: '#fff8e4',
    cloud: '#fdfbf6',
    cloudShade: '#dfe5e3',
    far: '#bccbc8',
    far2: '#a8bdb4',
    mid: '#93ad94',
    midLight: '#abc3a1',
    near: '#7f9e7c',
    nearLight: '#98b48b',
    fg: '#64846a',
    trunk: '#86705e',
    water: '#9dbcc3',
    waterLight: '#e3ede9',
    bloom: ['#e3a99b', '#efd28f', '#ffffff'],
    wall: '#f1e8d8',
    wallShade: '#e5dac6',
    trim: '#f9f3e7',
    floor: '#d6bf9e',
    floorShade: '#c6ad8b',
    wood: '#c49a71',
    woodDark: '#9f7755',
    fabric: '#b4c4b4',
    glow: '#ffe9b8',
    ink: '#26352d',
    inkSoft: 'rgba(38,53,45,.6)',
    light: { key: '#fff6e8', keyI: 1.85, fill: '#dce8ff', fillI: 0.6, sky: '#f4f1e8', ground: '#c4b9a3', ambI: 0.8, lamp: 0 },
    night: false,
  },
  sunset: {
    sky: ['#a9a6bd', '#d6b9b4', '#f1cfa9'],
    sun: '#f7c58f',
    sunGlow: '#fbdcb4',
    cloud: '#f5ddd0',
    cloudShade: '#cfb3b6',
    far: '#b6a8b4',
    far2: '#9f97a6',
    mid: '#8f977f',
    midLight: '#b0a985',
    near: '#73826a',
    nearLight: '#99987a',
    fg: '#56654f',
    trunk: '#7a5f52',
    water: '#b7a7b4',
    waterLight: '#f3d3b7',
    bloom: ['#e09b86', '#f0c983', '#fbeee0'],
    wall: '#ecdccb',
    wallShade: '#dfcab6',
    trim: '#f6eadc',
    floor: '#cfae8d',
    floorShade: '#bd9a79',
    wood: '#bd8f69',
    woodDark: '#966c4e',
    fabric: '#c2b2ae',
    glow: '#ffd59a',
    ink: '#33302f',
    inkSoft: 'rgba(51,48,47,.62)',
    light: { key: '#ffd7b0', keyI: 1.55, fill: '#c9c2ff', fillI: 0.5, sky: '#f1dccb', ground: '#b49a86', ambI: 0.7, lamp: 0.4 },
    night: false,
  },
  night: {
    sky: ['#1c2234', '#2a3148', '#3d4560'],
    sun: '#f3ead2',
    sunGlow: '#5c6488',
    cloud: '#3d4560',
    cloudShade: '#30374f',
    far: '#343c56',
    far2: '#2f3850',
    mid: '#2a3644',
    midLight: '#33414c',
    near: '#25313b',
    nearLight: '#2d3a42',
    fg: '#1b252c',
    trunk: '#2a2a30',
    water: '#2e3752',
    waterLight: '#59628a',
    bloom: ['#a98fa5', '#c9b885', '#d8d6e6'],
    wall: '#3a3646',
    wallShade: '#312e3d',
    trim: '#45404f',
    floor: '#3b3240',
    floorShade: '#322a37',
    wood: '#6d5650',
    woodDark: '#574440',
    fabric: '#4f5468',
    glow: '#ffc979',
    ink: '#f3ecdc',
    inkSoft: 'rgba(243,236,220,.62)',
    light: { key: '#a9b5e6', keyI: 0.55, fill: '#7d86b8', fillI: 0.35, sky: '#6a6f99', ground: '#2b2633', ambI: 0.55, lamp: 2.2 },
    night: true,
  },
};
